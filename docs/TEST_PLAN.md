# Studyfy — Test Plan

Principle: tests prove the **wellbeing invariants and the core loop**, not coverage for its own sake. A feature is "done" only when it is implemented **and** verified by running it.

## 1. Layers
| Layer | Tooling | What it covers | Run |
|---|---|---|---|
| Engine unit + property tests | JUnit 5 (pure Java, no Spring, no DB) | Calibration, capacity, priority, feasibility, scheduler, explanations, adaptation | `cd backend && ./mvnw test` |
| API integration tests | Spring Boot Test + real Postgres (Compose, port 5433) | Auth, validation, ownership, CRUD, split invariant, delete cascade, plan persistence, replan preview/apply | `cd backend && ./mvnw verify` |
| Frontend checks | `tsc` + Vite build + a few unit tests for pure helpers | Type safety, build success, first-step / enough-for-today helpers | `cd frontend && npm run build && npm test` |
| End-to-end | Playwright (headless Chromium) | Main journey: register → onboard → goal → tasks → plan → check-in → Today → miss → replan diff → accept | `cd frontend && npx playwright test` |
| Manual | Checklists | Accessibility (keyboard, contrast, labels, reduced motion), responsive >= 360 px, copy audit, pilot observations | per task |

## 2. Invariants (engine, must hold under randomised inputs)
| ID | Invariant | Tested in |
|---|---|---|
| I1 | Planned minutes on any day <= min(max hours/day, capacity for that day) | 4.3, 4.6 |
| I2 | Nothing is scheduled on protected rest days or protected evenings | 4.3, 4.6 |
| I3 | Overcommitted input ⇒ verdict `OVERCOMMITTED` + >= 2 options, never an overbooked plan | 4.5 |
| I4 | Same input ⇒ same plan (determinism) | 4.6 |
| I5 | Every block, move, split and deferral carries >= 1 reason code | 4.7 |
| I6 | Calibration: with few samples ratio ≈ 1; ratio always within [0.8, 2.0] | 4.2 |
| I7 | Splitting a task preserves the total estimate | 3.5 |
| I8 | **No-cram:** after any replan, load per day <= cap; overflow appears as `DEFERRED` with a reason | 5.3 |
| I9 | Low energy never *increases* a day's capacity | 5.1, 5.3 |
| I10 | "Not logged" blocks are never labelled "missed" in the data or UI copy | 5.3, 6.1 |
| I11 | Replan preview does not change stored state; apply is idempotent | 5.4 |
| I12 | User A cannot read or modify user B's data | 3.6 |
| I13 | Deleting an account removes all rows for that user | 3.8 |

## 3. Today screen acceptance tests (5.6)
Capped list size · first-step template per task type · split keeps estimate · enough-for-today flips at >= 90% of planned minutes · nothing shown inside protected time · copy contains none of the banned terms (see copy checklist).

## 4. Copy checklist (6.1)
No diagnosis, no clinical terms (stress level, anxiety, burnout, depression), no streaks/points/leaderboards, no guilt wording ("you failed", "you missed"), neutral "not logged", no "optimal" break claims, no efficacy claims.

## 5. Evidence rules for the pilot and demo
Only real observations; report actual n; no statistics; demo account is labelled demo data.

## 6. Results log
Test results are recorded in each phase report under `docs/phase-reports/` with the command and the outcome.
