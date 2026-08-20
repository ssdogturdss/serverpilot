import app from "./app";
import { logger } from "./lib/logger";

// ---------------------------------------------------------------------------
// PORT — optional, defaults to 3000
// ---------------------------------------------------------------------------
const rawPort = process.env.PORT ?? "3000";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(
    `Invalid PORT value: "${rawPort}". PORT must be a positive integer.`,
  );
}

// ---------------------------------------------------------------------------
// HOST — optional, defaults to "0.0.0.0" (listen on all interfaces)
// ---------------------------------------------------------------------------
const host = process.env.HOST ?? "0.0.0.0";

app.listen(port, host, (err?: Error) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ host, port }, "Server listening");
});
