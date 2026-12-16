# Phase 2 Completion Report — Architecture & Foundation

**Objective:** an alive, authenticated, deployable skeleton.

## Features implemented
- Spring Boot 4.0.10 / Java 21 monolith (Maven wrapper) and Vite 7 + React 18 + TypeScript + Tailwind v4 frontend.
- Compose PostgreSQL 16 on host port 5433 with `studyfy` and `studyfy_test` databases; Flyway V1 (`app_user`).
- Auth: register / login / me, BCrypt, HS256 JWT (Nimbus, 24 h), validation, one JSON error shape, timing-safe login.
- Auth UI: login, register, route guards, token handling, 401 → sign-in.
- **Production container:** multi-stage `Dockerfile` (Node build → Maven package with the SPA inside the jar → JRE, non-root user), `prod` profile with every secret from the environment, `docker compose --profile full up` as a judge/offline fallback. The SPA is served by `SpaConfig`: real files as themselves, missing files 404, unknown `/api` paths stay API errors, client routes get `index.html`.

## Files
`backend/` (pom, `application*.properties`, `auth/`, `common/`, `V1__app_user.sql`), `frontend/` (scaffold, `lib/api.ts`, `lib/auth.tsx`, `pages/AuthPages.tsx`, `App.tsx`), `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `docker/postgres-init.sql`, `.env.example`.

## Database changes
V1 `app_user`.

## APIs
`GET /api/health`, `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` (see API_SPEC.md).

## Tests and checks
| Check | Result |
|---|---|
| `AuthIntegrationTest` (7) | Pass |
| `SpaRoutingIntegrationTest` (4) | Pass |
| `scripts/smoke-auth.mjs` (browser) | Pass |
| Container: image built, started against compose Postgres with the `prod` profile | Pass. JS served as `text/javascript`, deep links → app, missing file → 404, `/api/*` without token → JSON 401 |
| Full Phase 3 browser journey **inside the production container** (`BASE_URL=http://localhost:8081 node scripts/smoke-phase3.mjs`) | 18/18 |
| Prod profile with the development JWT secret | Refuses to start (exit 1, "the development secret is not allowed in production") |

The container smoke test found a real defect: the first SPA fallback forwarded `/assets/*.js` to `index.html`, so a hosted build would not have loaded. Fixed with `SpaConfig` and covered by `SpaRoutingIntegrationTest`.

## Acceptance criteria
| Criterion | Status |
|---|---|
| Register → login → protected call works | ✅ (tests + browser) |
| Migration applies on a clean DB | ✅ |
| Bad input → 400 shape; wrong password → 401 | ✅ |
| **2.5 Hosted URL** shows login and `/me` works | ⛔ **Not done — needs a hosting account** (see below). The deployable artifact is ready and verified locally |
| 2.6 Docs match code | ✅ ARCHITECTURE, API_SPEC, DATABASE_SCHEMA updated; AI_USAGE drafted |

## Known issues / remaining
- **Hosting (2.5):** I cannot create accounts or enter payment details. The image needs a container host (e.g. Render, Railway, Fly.io) plus a managed PostgreSQL, with three secrets: `DB_URL`/`DB_USER`/`DB_PASSWORD` and a random `JWT_SECRET` (≥ 32 bytes). **Owner input required.**
- The dev machine is memory-constrained (VirtualBox VM ~6 GB + Docker VM ~4.8 GB committed), so builds and test runs are run one JVM at a time with capped heaps.

## Git commits
`e3d3fb1`, `9cdd50b` (auth UI), `819bbc6` (container), `e4ce3b1` (SPA routing fix).

**Ready for next phase: yes** (hosting continues in parallel once an account exists).
