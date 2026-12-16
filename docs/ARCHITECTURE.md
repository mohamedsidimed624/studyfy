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
Dockerfile          Production image: Node build → Maven package (SPA inside the jar) → JRE, non-root
docker-compose.yml  Postgres for dev/test; `--profile full` adds the app container and its own database (offline/judge fallback)
design/             Mockups and screenshots used as visual evidence
```

## 3. Backend packages (✅ = exists)
```
com.studyfy
  common/    ✅ error shape + handler, health, injected Clock, SpaConfig (serves the built SPA)
  auth/      ✅ register / login / me, JWT, security config, CurrentUser
  profile/   ✅ student profile + assessment + consent
  goal/      ✅ goals
  task/      ✅ tasks + split
  account/   ✅ export (modules contribute via AccountExportExtras) + delete
  plan/      ✅ PlanInputs (stored data → engine request, in the student's time zone, incl. logs, check-ins and
             reason → action rules), PlanService (versions, idempotent generate, stale flag), UserClock
             (per-student "now"; demo accounts may run ahead), PlanController, PlanExport
  tracking/  ✅ check-ins and session logs (CheckInService, SessionService, TrackingController, TrackingExport)
  adapt/     ✅ replan preview / apply / reject (PROPOSED plan runs, adaptation events)
  today/     ✅ Today view: capped steps, first steps, breaks, "enough for today"
  demo/      ✅ labelled demo week (incl. a logged past week as plan version 1) + simulated time
             (only when studyfy.demo.enabled)
  review/    ✅ weekly review (P1): ReviewService (loads plans and logs, applies an accepted suggestion to the
             profile; read-only "noticed" view for the profile), ReviewController, ReviewDecision, ReviewExport
  insight/   ✅ PURE JAVA — ObservedStats (planned vs logged by the version in force, not-logged kept apart,
             time of day, rest kept, daily-limit breaches, estimate accuracy) and Suggestions (≤ 1, never more work),
             Noticed (stated vs observed for the profile, shown only with enough logging)
  engine/    ✅ PURE JAVA — no Spring imports. Deterministic. One flat package:
             PlanModel, Calibration, CapacityModel, Priority, FeasibilityAnalyzer, Scheduler, Explainer, FirstSteps,
             Adaptation (reason → action rules + explained diff)
```
Engine rules: no framework imports, no `LocalDate.now()` (the date/clock is an input), no randomness, no I/O. This makes it property-testable and explainable. Step-by-step explanations: [ENGINE_WALKTHROUGH.md](ENGINE_WALKTHROUGH.md) (planner) and [ADAPTATION_WALKTHROUGH.md](ADAPTATION_WALKTHROUGH.md) (check-in → log → replan).

## 4. Data flow (core loop)
```
Profile + Goals + Tasks + history ─▶ [Feasibility] ─▶ verdict + options
                                  └▶ [Scheduler] ─▶ plan_run (version, input hash, summary) + plan_block rows (+ reason codes)
Check-in (time/energy/focus) ─▶ today's capacity (lighter day when energy is low)
Session log (done/partly/didn't happen + reason) ─▶ progress, calibration, reason → action rules
Any change (new day, miss, check-in, task) ─▶ plan is "stale" ─▶ [Adaptation] replan PREVIEW
      = PROPOSED plan_run + explained diff (lighter day / moved / shorter blocks / starts small / added / deferred)
            ├▶ student accepts ─▶ proposal becomes the ACTIVE version + adaptation_event ACCEPTED
            └▶ student keeps plan ─▶ proposal deleted + adaptation_event REJECTED (not re-offered for the same inputs)
Weekly review (P1): plans + logs of the last 7 days ─▶ [ObservedStats] ─▶ [Suggestions] ─▶ at most one suggestion
            ├▶ accept ─▶ one profile setting changes ─▶ plan is "stale" ─▶ the usual previewed replan
            └▶ keep ─▶ nothing changes; review_decision KEPT (no new suggestion for 7 days)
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
| D8 | A plan version stores its own summary (verdict, options, day loads, limits used) and a fingerprint of its inputs | A stored plan is shown exactly as generated; generation is idempotent; the UI can say "your tasks changed — update plan" instead of silently replanning |
| D9 | The first plan is generated automatically; replacing an existing plan always needs the student's click | Nothing in an existing plan moves without the student asking (same principle as D3) |
| D11 | A replan preview is stored as a PROPOSED plan run; apply promotes it only if the active version and the input fingerprint are unchanged | The student accepts exactly what they saw; apply is idempotent; a stale preview is refused (409) instead of silently differing |
| D12 | "Not logged" is derived, never stored, and treated as neutral | Returning after days away is a fresh start, not a list of failures (no guilt copy) |
| D13 | Demo accounts use `app_user.is_demo` + a per-account clock offset; real accounts always use real time; off in production unless `DEMO_ENABLED=true` | Lets the video and judges see several days of adaptation in minutes without ever touching real data |
| D14 | Each plan version stores `planned_from`; the review takes "planned" for a past slot from the version in force then | A replan replaces the plan from a moment; counting every version's blocks would double-count, counting only the latest would drop the past |
| D15 | Review charts are plain HTML/CSS bars and meters with a table view, not a chart library | Two small charts don't justify a dependency; every value is also text (accessible, readable on a phone); colours validated with the dataviz palette checker |
| D16 | A replan names a miss as its cause only if the miss count went up since the current plan (`plan_run.reported_misses`) | Inferring it from block reasons blamed old, already-handled misses (found in the review → accept → preview flow) |
| D17 | The study session (6.6) is client-only: a pure state machine (`frontend/src/lib/session.ts`) kept in the tab's `sessionStorage`; only the student's own log reaches the API | No new table or endpoint for a P1 timer; a running timer is not personal data worth storing; reloading or leaving resumes it, closing the tab ends it |
| D18 | Tasks keep their first estimate (`first_estimate_min`, V8); calibration and the review compare logged time with it. An open task whose estimate is used up is listed (`ESTIMATE_USED_UP`) rather than given invented time or dropped | A raised estimate otherwise erased the underestimate, and a used-up task vanished and was called finished. Both were found by the synthetic loop simulation (7.8, test-only) |
| D10 | The SPA is served from the Spring jar by a resource resolver (real files first, 404 for missing files, `index.html` for client routes) | One container to deploy; a controller-based fallback swallowed `/assets/*.js` in the container test |

## 6. Security and privacy (baseline)
BCrypt hashing · validation on every input (Bean Validation) · uniform error shape (no stack traces) · ownership checks on every resource (user A cannot read or modify B) · CORS limited to the known origin · no secrets in repo (`.env.example` only) · no personal data in logs · export + delete account · fake-data notice on the hosted demo.

## 7. Operational notes
- Local PostgreSQL 18 service already runs on the dev machine (5432): **never use it for this project**; Compose maps its own Postgres to 5433.
- Docker Desktop must be running for Compose and integration tests.
- No global Maven: use `./mvnw` from the generated wrapper.
- On a memory-constrained machine, run one JVM at a time with capped heaps, e.g. `MAVEN_OPTS="-Xmx256m" ./mvnw test -DargLine="-Xmx400m"` and `java -Xmx320m -jar target/studyfy-0.0.1-SNAPSHOT.jar`.
- Browser checks: `node frontend/scripts/smoke-phase3.mjs <dir>`, `smoke-plan.mjs <dir>`, `smoke-today.mjs <dir>` (Phase 5 loop on a demo account) and `smoke-review.mjs <dir>` (weekly review, keep and accept) and `smoke-profile.mjs <dir>` ("What Studyfy has noticed") and `smoke-judge.mjs <dir>` (the judge path from sign-up, UI only) and `smoke-session.mjs <dir>` (study session with a simulated clock) against running servers; accessibility and responsive audit: `a11y-audit.mjs <dir> [viewport]` and `reflow-320.mjs`; `BASE_URL=http://localhost:8081` targets the production container.
