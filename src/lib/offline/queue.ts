// IndexedDB-backed offline buffer for note captures.
// When the user is offline (or the write fails for any reason), the capture
// page drops the payload here. A background flusher replays queued items
// whenever the browser regains connectivity.

const DB_NAME = "asphodel-offline";
const DB_VERSION = 1;
const STORE_NAME = "capture-queue";

export interface QueuedCapture {
  id: string;
  raw_content: string;
  thread_parent_id: string | null;
  created_at: string;
  attempts: number;
}

type QueuedCaptureInput = Omit<QueuedCapture, "id" | "attempts" | "created_at"> & {
  id?: string;
  created_at?: string;
};

function isBrowser() {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function tx<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T> | Promise<T>
): Promise<T> {
  return openDB().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, mode);
        const store = transaction.objectStore(STORE_NAME);
        const result = run(store);

        transaction.oncomplete = () => {
          db.close();
        };
        transaction.onerror = () => {
          db.close();
          reject(transaction.error);
        };

        if (result instanceof IDBRequest) {
          result.onsuccess = () => resolve(result.result as T);
          result.onerror = () => reject(result.error);
        } else {
          result.then(resolve, reject);
        }
      })
  );
}

function randomId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `cap_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function enqueueCapture(input: QueuedCaptureInput) {
  if (!isBrowser()) return null;

  const record: QueuedCapture = {
    id: input.id ?? randomId(),
    raw_content: input.raw_content,
    thread_parent_id: input.thread_parent_id ?? null,
    created_at: input.created_at ?? new Date().toISOString(),
    attempts: 0,
  };

  await tx("readwrite", (store) => store.put(record));
  return record;
}

export async function listQueuedCaptures(): Promise<QueuedCapture[]> {
  if (!isBrowser()) return [];
  return tx<QueuedCapture[]>("readonly", (store) => store.getAll());
}

export async function removeQueuedCapture(id: string) {
  if (!isBrowser()) return;
  await tx("readwrite", (store) => store.delete(id));
}

export async function markAttempt(id: string) {
  if (!isBrowser()) return;
  await tx("readwrite", (store) => {
    const getReq = store.get(id);
    return new Promise<void>((resolve, reject) => {
      getReq.onsuccess = () => {
        const existing = getReq.result as QueuedCapture | undefined;
        if (!existing) {
          resolve();
          return;
        }
        const putReq = store.put({ ...existing, attempts: existing.attempts + 1 });
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => reject(putReq.error);
      };
      getReq.onerror = () => reject(getReq.error);
    }) as unknown as IDBRequest<void>;
  });
}

export async function queueSize() {
  if (!isBrowser()) return 0;
  const items = await listQueuedCaptures();
  return items.length;
}

export interface FlushResult {
  flushed: number;
  failed: number;
}

type FlushSender = (item: QueuedCapture) => Promise<boolean>;

// Walks the queue once and attempts to send each item. The caller provides
// the send function so this module stays decoupled from the fetch layer and
// can be unit-tested without network mocks.
export async function flushCaptureQueue(send: FlushSender): Promise<FlushResult> {
  if (!isBrowser()) return { flushed: 0, failed: 0 };

  const items = await listQueuedCaptures();
  let flushed = 0;
  let failed = 0;

  for (const item of items) {
    try {
      const ok = await send(item);
      if (ok) {
        await removeQueuedCapture(item.id);
        flushed += 1;
      } else {
        await markAttempt(item.id);
        failed += 1;
      }
    } catch {
      await markAttempt(item.id);
      failed += 1;
    }
  }

  return { flushed, failed };
}
