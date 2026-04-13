import { spawn } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";

const rootDir = process.cwd();
const port = process.env.PORT || "3000";
const host = process.env.HOST || "127.0.0.1";
const baseUrl = `http://${host}:${port}`;

const nextBin = path.join(rootDir, "node_modules", "next", "dist", "bin", "next");
const electronCli = path.join(rootDir, "node_modules", "electron", "cli.js");

function spawnProcess(name, command, args, extraEnv = {}) {
  const env = {
    ...process.env,
    ...extraEnv,
  };

  if (Object.prototype.hasOwnProperty.call(extraEnv, "ELECTRON_RUN_AS_NODE")) {
    if (extraEnv.ELECTRON_RUN_AS_NODE === undefined) {
      delete env.ELECTRON_RUN_AS_NODE;
    }
  }

  const child = spawn(command, args, {
    cwd: rootDir,
    env,
    stdio: "inherit",
  });

  child.on("error", (error) => {
    console.error(`[desktop] Failed to start ${name}: ${error.message}`);
  });

  return child;
}

async function waitForServer(url) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(2000),
        redirect: "manual",
      });

      if (response.ok || response.status === 307 || response.status === 308) {
        return;
      }
    } catch {}

    await delay(1000);
  }

  throw new Error(`Timed out waiting for ${url}`);
}

function waitForExit(child, name) {
  return new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }

      const details = signal
        ? `signal ${signal}`
        : `exit code ${code ?? "unknown"}`;
      reject(new Error(`[desktop] ${name} exited before startup with ${details}`));
    });
  });
}

console.log(`[desktop] Starting desktop shell against ${baseUrl}`);
const nextProcess = spawnProcess(
  "Next.js production server",
  process.execPath,
  [nextBin, "start", "-p", port, "-H", host]
);
let shuttingDown = false;

function shutdown(signal = "SIGTERM") {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  nextProcess.kill(signal);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

try {
  console.log(`[desktop] Starting Next.js production server on ${baseUrl}`);
  await Promise.race([
    waitForServer(baseUrl),
    waitForExit(nextProcess, "Next.js production server"),
  ]);
  console.log("[desktop] Next.js production server is ready");

  console.log("[desktop] Launching Electron");
  const electronProcess = spawnProcess(
    "Electron",
    process.execPath,
    [electronCli, path.join(rootDir, "electron")],
    {
      ELECTRON_START_URL: baseUrl,
      ELECTRON_RUN_AS_NODE: undefined,
      PORT: port,
    }
  );
  console.log("[desktop] Electron launched");

  electronProcess.on("exit", (code) => {
    shutdown();
    process.exit(code ?? 0);
  });

  const [code] = await once(nextProcess, "exit");
  process.exit(code ?? 0);
} catch (error) {
  shutdown();
  console.error(
    error instanceof Error ? error.message : "Desktop launcher failed."
  );
  process.exit(1);
}
