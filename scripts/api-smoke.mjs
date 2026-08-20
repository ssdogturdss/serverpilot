import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is required for the API smoke test. Start PostgreSQL, run `pnpm db:migrate`, then retry.",
  );
}

const entrypoint = "artifacts/api-server/dist/index.mjs";
if (!existsSync(entrypoint)) {
  throw new Error("API bundle missing. Run `pnpm build` before `pnpm test`.");
}

const port = "3910";
const server = spawn(process.execPath, ["--enable-source-maps", entrypoint], {
  env: {
    ...process.env,
    NODE_ENV: "development",
    HOST: "127.0.0.1",
    PORT: port,
  },
  stdio: ["ignore", "pipe", "pipe"],
});

let output = "";
server.stdout.on("data", (chunk) => {
  output += chunk.toString();
});
server.stderr.on("data", (chunk) => {
  output += chunk.toString();
});

try {
  let response;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      response = await fetch(`http://127.0.0.1:${port}/api/healthz`);
      if (response.ok) break;
    } catch {
      // The server is still starting.
    }
    await sleep(250);
  }

  if (!response?.ok) {
    throw new Error(`Health endpoint did not become ready.\n${output}`);
  }

  const health = await response.json();
  if (health.status !== "ok" || health.database !== "ok") {
    throw new Error(`Unexpected health response: ${JSON.stringify(health)}`);
  }

  console.log("API smoke test passed.");
} finally {
  server.kill("SIGTERM");
}