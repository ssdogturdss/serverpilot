import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

// ---------------------------------------------------------------------------
// CORS configuration
// ---------------------------------------------------------------------------
// CORS_ORIGIN accepts a comma-separated list of allowed origins.
// In development (NODE_ENV !== "production") it falls back to allowing all
// origins so local front-ends work without extra configuration.
// In production an explicit CORS_ORIGIN is required.
// ---------------------------------------------------------------------------
const isDevelopment = process.env.NODE_ENV !== "production";

let corsOptions: cors.CorsOptions;

if (process.env.CORS_ORIGIN) {
  const allowedOrigins = process.env.CORS_ORIGIN.split(",").map((o) =>
    o.trim(),
  );
  corsOptions = {
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
  };
} else if (isDevelopment) {
  // Development fallback: allow all origins
  corsOptions = { origin: true, credentials: true };
} else {
  throw new Error(
    "CORS_ORIGIN environment variable is required in production. " +
      "Provide a comma-separated list of allowed origins " +
      "(e.g. CORS_ORIGIN=https://app.example.com).",
  );
}

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

export default app;
