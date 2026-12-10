# Studyfy — Architecture

Status: decisions fixed in Phase 0; updated as code lands. Guiding rule: **thin vertical slices, minimal backend, no abstraction without a second use.**

## 1. Stack
| Layer | Choice | Notes |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite + Tailwind | React Router, TanStack Query, React Hook Form + Zod, Recharts (P1 charts), a few Radix primitives for a11y-critical widgets |
| Backend | Spring Boot **4.0.10** / Java 21, **single-module Maven monolith** | controller → service → repository; Maven wrapper (no global Maven needed). Boot 4 instead of the planned 3.x because Initializr no longer offers 3.x and 3.5 is past OSS support; the programming model is the same |
| Database | PostgreSQL 16 | Flyway SQL migrations; JPA **flat entities with plain-ID foreign keys**, `ddl-auto=validate`, `open-in-view=false`; `JdbcClient` fallback if JPA blocks progress |
| Auth | BCrypt password hashes + HS256 JWT (secret from env), Spring Security | No OAuth, no refresh tokens. JWT encode/decode via Spring Security's built-in Nimbus support to avoid an extra dependency (decided at task 2.3) |
| Tests | JUnit 5 (+ property-style tests on the engine), a few Spring integration tests, **one Playwright journey** | Integration tests run against a real Postgres (Compose) |
| Runtime | Dev: Vite (5173) → proxy → Spring (8080) → Postgres (host port **5433**). Prod: **one container** serving the Vite build from Spring + managed Postgres; `docker compose up` fallback | Host port 5433 because a local PostgreSQL service on the owner's machine already uses 5432 |

## 2. Repository layout
```
backend/            Spring Boot app (com.studyfy.*)
frontend/           Vite + React + TS app
docs/               Specs, plan, board, phase reports
scripts/            Small dev scripts (board generator, etc.)
docker-compose.yml  Postgres for dev/test
```

## 3. Backend packages (planned)
```
com.studyfy
  common/    error shape, config, clock, validation helpers
  auth/      register / login / me, JWT, security config
  profile/   student profile + assessment + consent
  goal/      goals
  task/      tasks + split
  plan/      plan generation/persistence endpoints (calls engine)
  checkin/   daily check-ins
  session/   session logs
  adapt/     replan preview/apply endpoints (calls engine)
  engine/    PURE JAVA — no Spring imports. Deterministic.
    calibration/ capacity/ priority/ feasibility/ scheduler/ explain/ adapt/
```
Engine rules: no framework imports, no `LocalDate.now()` (the date/clock is an input), no randomness, no I/O. This makes it property-testable and explainable.

## 4. Data flow (core loop)
```
Profile + Goals + Tasks + history ─▶ [Feasibility] ─▶ verdict + options
                                  └▶ [Scheduler] ─▶ plan_block rows (+ reason codes)
Check-in (energy/time) ─▶ today's capacity
Session log (done/actual/reason) ─▶ calibration inputs, observed stats
Miss/change ─▶ [Adaptation] ─▶ replan PREVIEW (moved/split/deferred + reasons)
                              └▶ student accepts ─▶ new plan_version + adaptation_event
```

## 5. Key decisions
| # | Decision | Why |
|---|---|---|
| D1 | Deterministic engine, no LLM in the core loop | Explainability, testability, no PII exposure; P2 LLM helper off by default |
| D2 | Reason codes persisted with every block/change | "Why here?" and test coverage on explanations |
| D3 | Replans are *previews* until accepted | The student stays in control; preview ≠ apply, apply idempotent |
| D4 | Plan versions (`plan_version`, `status`) rather than mutating rows | Diff view and auditability |
| D5 | Clock/date injected into engine and services | Determinism; makes "simulate-day" demo possible |
| D6 | JWT in memory/localStorage with short expiry (24 h), no refresh tokens | Minimal scope; risk noted in the security section |
| D7 | Demo data is labelled and separate from real accounts | Consent and honesty rules |

## 6. Security and privacy (baseline)
BCrypt hashing · validation on every input (Bean Validation) · uniform error shape (no stack traces) · ownership checks on every resource (user A cannot read or modify B) · CORS limited to the known origin · no secrets in repo (`.env.example` only) · no personal data in logs · export + delete account · fake-data notice on the hosted demo.

## 7. Operational notes
- Local PostgreSQL 18 service already runs on the dev machine (5432): **never use it for this project**; Compose maps its own Postgres to 5433.
- Docker Desktop must be running for Compose and integration tests.
- No global Maven: use `./mvnw` from the generated wrapper.
