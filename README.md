# ServerPilot [![Continuous Integration](https://github.com/ssdogturdss/serverpilot/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ssdogturdss/serverpilot/actions/workflows/ci.yml)

ServerPilot is an Expo mobile/web control center for Ubuntu servers. Its Express API connects to configured hosts over SSH and provides server metrics, terminal commands, file browsing, Docker operations, Git actions, process/network/log views, and an optional OpenRouter-powered assistant.

> **Security notice:** this version intentionally has **no application login or API authentication**. Anyone who can reach the API can operate any server whose credentials are supplied through the client. Deploy it only on a private network, behind a VPN, or behind a reverse proxy that enforces your own access control.

## Requirements

- Node.js 24
- pnpm 10.26 or newer (`corepack enable`)
- PostgreSQL 15+ for local development, or Docker Desktop/Engine for the Compose setup
- An OpenRouter API key only if you want to enable the AI assistant

## Repository layout

- `artifacts/server-pilot` — Expo Router mobile and web client
- `artifacts/api-server` — Express SSH proxy API
- `lib/db` — Drizzle schema and committed PostgreSQL migrations
- `lib/api-spec` — OpenAPI source and generated API client contract
- `docker-compose.yml` — PostgreSQL, migrations, and production API development stack

## Installation

```bash
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
cp artifacts/server-pilot/.env.example artifacts/server-pilot/.env
```

Set `DATABASE_URL` and `EXPO_PUBLIC_API_URL` for your environment. For physical devices, the API URL must use a reachable LAN hostname/IP rather than `localhost`.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes for API/migrations | PostgreSQL connection string |
| `HOST` | No | API bind address; defaults to `0.0.0.0` |
| `PORT` | No | API port; defaults to `3000` |
| `NODE_ENV` | No | Use `production` for deployed API services |
| `CORS_ORIGIN` | Required in production | Comma-separated browser origins allowed to call the API |
| `EXPO_PUBLIC_API_URL` | Yes for Expo | Public API origin baked into the mobile/web bundle |
| `OPENROUTER_API_KEY` | Optional | Enables ServerPilot AI |
| `OPENROUTER_BASE_URL` | Optional | OpenRouter-compatible API base; defaults to the official OpenRouter endpoint |

`OPENROUTER_API_KEY` is optional: all non-AI functionality and `/api/healthz` remain available without it. The AI message endpoint returns HTTP 503 with configuration instructions until a key is provided.

## Repository publishing access

Publish repository files with a fine-grained GitHub personal access token that is limited to the `ssdogturdss/serverpilot` repository. It needs only these repository permissions:

- **Contents:** Read and write
- **Workflows:** Read and write

Store that token as `FINE_GITHUB_API_KEY`. Do not use a broad, account-wide GitHub token for publishing this repository.

## Development

Start PostgreSQL and migrate the schema:

```bash
pnpm db:migrate
```

Run the API:

```bash
pnpm dev:api
```

In a separate shell, run the Expo client:

```bash
pnpm dev:mobile
```

The web build requires `EXPO_PUBLIC_API_URL`; native Expo development uses the same variable.

## Production build and startup

```bash
pnpm build
NODE_ENV=production CORS_ORIGIN=https://app.example.com DATABASE_URL=... pnpm start
```

The health endpoint is `GET /api/healthz`. It returns `200` only when PostgreSQL is reachable.

## Database migrations

Versioned Drizzle migrations are committed under `lib/db/drizzle`.

```bash
pnpm db:generate  # generate a new migration after editing schema files
pnpm db:migrate   # apply committed migrations
```

Back up production data before applying a new migration. `pnpm --filter @workspace/db run push` remains available only for disposable development databases; use `db:migrate` for shared/staging/production environments.

## Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

Compose starts PostgreSQL, runs the migration job exactly once, then starts the API at `http://localhost:3000`. Data persists in the `postgres-data` volume. Stop with `docker compose down`; add `-v` only when you intentionally want to delete local database data.

To build only the production API image:

```bash
docker build -t serverpilot:latest .
docker run --rm -p 3000:3000 --env-file .env serverpilot:latest
```

## Quality checks

```bash
pnpm typecheck
pnpm lint
pnpm build
pnpm test
```

`pnpm test` starts the built API, checks its database-backed health endpoint, and stops it. It requires `DATABASE_URL` and a migrated database.

## Deployment

Run the API container on a private network or put it behind an authenticated reverse proxy/VPN. Set `NODE_ENV=production`, an explicit `CORS_ORIGIN`, a managed `DATABASE_URL`, and optional OpenRouter credentials. The service listens on `HOST`/`PORT` and does not require any Replit service, URL, filesystem path, or environment variable.

## CI

GitHub Actions installs from the lockfile, provisions PostgreSQL, applies migrations, runs type checking/linting/build/smoke tests, and verifies the Docker image builds. Pull requests and pushes to `main` run the same checks.

## Troubleshooting

- **`EXPO_PUBLIC_API_URL is not set`** — create `artifacts/server-pilot/.env` from its example or export the variable before starting Expo.
- **Health endpoint returns 503** — confirm PostgreSQL is running, the connection string is correct, and `pnpm db:migrate` completed.
- **AI returns 503** — add `OPENROUTER_API_KEY` to the API environment and restart it.
- **Browser requests are blocked by CORS** — set `CORS_ORIGIN` to the exact web origin, including protocol and port.