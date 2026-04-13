import { inngest } from "./client";
import { createClient } from "@supabase/supabase-js";
import {
  analyzeNoteContent,
  createWeeklyDigest,
  embedText,
} from "@/lib/ai/server";

interface InngestStep {
  sleep(id: string, duration: string): Promise<void>;
  run<T>(id: string, fn: () => Promise<T> | T): Promise<T>;
}

interface AnalyzeNoteEvent {
  event: { data: { note_id: string; user_id: string } };
  step: InngestStep;
}

interface WeeklyPatternEvent {
  step: InngestStep;
}

interface AgingNotesEvent {
  step: InngestStep;
}

interface NoteFetchResult {
  raw_content: string | null;
  distilled_content: string | null;
  last_edited_at: string;
}

interface SoulMatchRow {
  note_id: string;
  similarity: number;
}

interface ActiveUserRow {
  user_id: string;
}

interface DigestNoteRow {
  id: string;
  raw_content: string | null;
  distilled_content: string | null;
  type_tag: string | null;
}

function getClients() {
  return {
    supabase: createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    ),
  };
}

// =============================================================================
// analyzeNote: 3-min debounced first pass — embed, type-tag, surface, soul
// =============================================================================
export const analyzeNote = inngest.createFunction(
  {
    id: "analyze-note",
    throttle: { key: "event.data.note_id", limit: 1, period: "3m" },
    triggers: [{ event: "note/updated" }],
  },
  async ({ event, step }: AnalyzeNoteEvent) => {
    const { note_id, user_id } = event.data;
    const { supabase } = getClients();

    await step.sleep("wait-for-idle", "3m");

    const note = await step.run<NoteFetchResult | null>("fetch-note", async () => {
      const { data } = await supabase
        .from("notes")
        .select("raw_content, distilled_content, last_edited_at")
        .eq("id", note_id)
        .single();
      return data;
    });

    const rawContent = note?.raw_content ?? note?.distilled_content;
    if (!rawContent) return;

    // 1. Embed
    const embedding = await step.run<number[] | null>("embed", async () => {
      try {
        return await embedText(rawContent);
      } catch {
        return null;
      }
    });

    if (embedding) {
      await step.run("store-embedding", async () => {
        await supabase
          .from("notes")
          .update({ embedding })
          .eq("id", note_id);
      });
    }

    // 2. Type tag + potential surface observation
    const result = await step.run("ai-first-pass", async () =>
      analyzeNoteContent(rawContent)
    );

    await step.run("update-type-tag", async () => {
      await supabase
        .from("notes")
        .update({ type_tag: result.type_tag })
        .eq("id", note_id);
    });

    if (result.surface_text && result.confidence > 0.75 && result.type_tag !== "feeling") {
      await step.run("insert-surface", async () => {
        await supabase.from("surfaces").insert({
          note_id,
          user_id,
          surface_text: result.surface_text,
          surface_type: "standard",
          confidence: result.confidence,
        });
      });
    }

    // 3. Soul surfacing — only when we have an embedding
    if (embedding) {
      const soul = await step.run<SoulMatchRow | null>("find-soul", async () => {
        const { data, error } = await supabase.rpc("find_soul_match", {
          p_user_id: user_id,
          p_embedding: embedding,
          p_exclude_id: note_id,
          p_min_similarity: 0.86,
        });
        if (error) return null;
        const rows = (data ?? []) as SoulMatchRow[];
        return rows[0] ?? null;
      });

      if (soul) {
        await step.run("insert-soul-surface", async () => {
          await supabase.from("surfaces").insert({
            note_id,
            user_id,
            source_note_id: soul.note_id,
            surface_type: "soul",
            surface_text:
              "Something you wrote weeks ago brushes against this — the field remembers.",
            confidence: soul.similarity,
          });

          await supabase.from("note_connections").insert({
            note_a_id: note_id,
            note_b_id: soul.note_id,
            similarity_score: soul.similarity,
            connection_type: "soul",
          });
        });
      }
    }
  }
);

// =============================================================================
// weeklyPattern: Sunday 22:00 UTC — per-user digest of last 14 days
// =============================================================================
export const weeklyPattern = inngest.createFunction(
  {
    id: "weekly-pattern",
    triggers: [{ cron: "0 22 * * 0" }],
  },
  async ({ step }: WeeklyPatternEvent) => {
    const { supabase } = getClients();

    const users = await step.run<string[]>("get-active-users", async () => {
      const twoWeeksAgo = new Date(
        Date.now() - 14 * 24 * 60 * 60 * 1000
      ).toISOString();
      const { data } = await supabase
        .from("notes")
        .select("user_id")
        .gte("created_at", twoWeeksAgo)
        .not("raw_content", "is", null);

      const rows = (data ?? []) as ActiveUserRow[];
      return [...new Set(rows.map((row) => row.user_id))];
    });

    for (const userId of users) {
      await step.run(`digest-${userId}`, async () => {
        const twoWeeksAgo = new Date(
          Date.now() - 14 * 24 * 60 * 60 * 1000
        ).toISOString();

        const { data: notes } = await supabase
          .from("notes")
          .select("id, raw_content, distilled_content, type_tag")
          .eq("user_id", userId)
          .gte("created_at", twoWeeksAgo)
          .order("created_at", { ascending: false })
          .limit(50);

        const digestNotes = (notes ?? []) as DigestNoteRow[];
        if (digestNotes.length < 5) return;

        const notesSummary = digestNotes
          .map(
            (n) =>
              `[id:${n.id}] [${n.type_tag || "untagged"}] ${
                n.distilled_content || n.raw_content
              }`
          )
          .join("\n---\n");

        const result = await createWeeklyDigest(notesSummary);

        await supabase.from("weekly_digests").insert({
          user_id: userId,
          week_start: new Date().toISOString(),
          theme_text: result.theme_text,
          evidence_note_ids: result.evidence_note_ids || [],
          open_question: result.open_question,
        });
      });
    }
  }
);

// =============================================================================
// agingNotes: daily 03:00 UTC — warn at 30d, auto-distill at 37d
// =============================================================================
export const agingNotes = inngest.createFunction(
  {
    id: "aging-notes",
    triggers: [{ cron: "0 3 * * *" }],
  },
  async ({ step }: AgingNotesEvent) => {
    const { supabase } = getClients();

    // Warn at 30d
    await step.run("warn-at-30d", async () => {
      const thirtyDaysAgo = new Date(
        Date.now() - 30 * 24 * 60 * 60 * 1000
      ).toISOString();
      await supabase
        .from("notes")
        .update({ aging_warned_at: new Date().toISOString() })
        .lt("last_edited_at", thirtyDaysAgo)
        .is("aging_warned_at", null)
        .is("archived_at", null)
        .is("cleared_at", null)
        .eq("aging_dismissed", false);
    });

    // Auto-distill at 37d: fetch candidates and archive them with a
    // background distillation. We don't re-run the distill here to keep
    // this cron cheap — the note lands in archive with raw_content intact
    // so the user can still see it.
    await step.run("auto-archive-at-37d", async () => {
      const thirtySevenDaysAgo = new Date(
        Date.now() - 37 * 24 * 60 * 60 * 1000
      ).toISOString();
      await supabase
        .from("notes")
        .update({ archived_at: new Date().toISOString() })
        .lt("last_edited_at", thirtySevenDaysAgo)
        .is("archived_at", null)
        .is("cleared_at", null)
        .eq("aging_dismissed", false);
    });
  }
);
