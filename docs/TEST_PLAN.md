# Studyfy — Test Plan

Principle: tests prove the **wellbeing invariants and the core loop**, not coverage for its own sake. A feature is "done" only when it is implemented **and** verified by running it.

## 1. Layers
| Layer | Tooling | What it covers | Run |
|---|---|---|---|
| Engine unit + property tests | JUnit 5 (pure Java, no Spring, no DB) | Calibration, capacity, priority, feasibility, scheduler, explanations, adaptation | `cd backend && ./mvnw test` |
| API integration tests | Spring Boot Test + real Postgres (Compose, port 5433) | Auth, validation, ownership, CRUD, split invariant, delete cascade, plan persistence, replan preview/apply | `cd backend && ./mvnw verify` |
| Frontend checks | `tsc` + Vite build + a few unit tests for pure helpers | Type safety, build success, first-step / enough-for-today helpers, the study-session state machine (focus → pause → break → finished, minutes done, restore from storage) | `cd frontend && npm run build && npm test` |
| End-to-end | Playwright (headless Chromium), `frontend/e2e/journey.spec.ts` and `session-focus-choice.spec.ts` | Main journey through the real UI: register → onboard (goal, limits, task) → first plan (verdict, "Why here?") → Today (≤ 5 steps, first step) → block didn't happen ("too big") → replan preview (active plan unchanged, no guilt words) → accept → shorter blocks. Date-independent (fixed-offset time zone where it is mid-morning). And a regression test for the study session's focus choices: on a demo study-day morning, the real session page with the step planned at 40 min, then at exactly 25 min (only that length is changed, in the browser's copy of `/api/today`). The 25 min choice is found by role and name (`scripts/session-choices.mjs`, also used by `smoke-session`) as "25 min" and as "25 min (as planned)", exactly one radio each time, chosen, and the focus timer starts at 25:00 | start API + Vite (or the container with `BASE_URL`), then `cd frontend && npm run e2e`. Last run 2026-12-14: **2/2**, each 10 times in a row, and 2/2 against the production container (5.9) |
| Browser smoke scripts | Playwright scripts with screenshots, `frontend/scripts/smoke-*.mjs` | Phase 3 screens (18 checks), Plan (17), Today + replan on a demo account with simulated time (22), weekly review: numbers, suggestion keep/accept → previewed update, chart hover/focus/table views, mobile, empty state (28), "What Studyfy has noticed" (20), the judge path through the UI only: sign up → consent → Explore a demo week → tomorrow → "too big" → replan → accept → Why here? → Review → Profile, timed (13, or 14 when the demo's Today starts empty), the study session with a simulated clock: lengths are the student's choice, countdown, pause stops the clock, break prompt announced, Resume from Today, minutes pre-filled in the log, session cleared, phone width (18), Today on the demo's rest day at 7 widths: the rest band, no check-in (also not in the Notes column), no steps or session, focus never under the phone tab bar, axe (34). The scripts that test study-day controls (today, judge, session, `reflow-320`, the audit's demo week) first move the demo clock with "Next morning" to a study day: past the rest day, and to the next morning after 15:00 where they need steps. They use `scripts/demo-day.mjs`, and each prints the day it used. `smoke-profile` is the exception: on a demo created on a Sunday its "noticed" check still fails (a known baseline issue) | `node scripts/smoke-today.mjs <screenshotDir>` |
| Accessibility + responsive audit | `frontend/scripts/a11y-audit.mjs` (axe-core) and `reflow-320.mjs` | 36 screens and dialogs at 1280 / 768 / 360 px (including study session setup, focus, paused, break, finished, and Review's two charts switched to Table and back): WCAG 2.2 A/AA rules, no sideways scroll, keyboard and focus return, reduced motion; 320 px reflow | `node scripts/a11y-audit.mjs <dir> [viewport]` |
| Synthetic loop simulation (P2, 7.8) | JUnit, `SyntheticLoopSimulationTest` (pure Java) | 200 made-up students × 21 days through the real composition (adjust → plan → diff), plus a control run with exact estimates: I1, I2, I5, I20 and "never called finished" on every plan and update; deterministic. Its descriptive numbers are synthetic and only meaningful under the assumed model ([SIMULATION.md](SIMULATION.md)) | `cd backend && ./mvnw test -Dtest=SyntheticLoopSimulationTest` |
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
| I11 | Replan preview does not change the active plan; apply is idempotent; an outdated preview is refused | 5.4 (`AdaptLoopIntegrationTest`) |
| I14 | Logs are accepted only for blocks of the current plan version; progress alone never marks the plan stale | 5.2, 5.4 (`AdaptLoopIntegrationTest`, `TrackingIntegrationTest`) |
| I15 | Simulated time applies only to demo accounts; seeding never overwrites a real account with data | 5.7 (`DemoIntegrationTest`) |
| I16 | Review counts: a past slot's "planned" comes from the plan version in force then (replaced blocks not double-counted); logged blocks always count; not-logged time is separate and never "missed" | 6.2 (`ObservedStatsTest`) |
| I17 | At most one review suggestion; it never adds work (fewer hours, shorter blocks or another time of day only), needs a clear pattern, and changes nothing until accepted; an accepted setting reaches the plan only through a previewed replan | 6.3 (`SuggestionsTest`, `ReviewIntegrationTest`) |
| I18 | A replan preview names a miss only when one was reported after the current plan was made; a settings change is named as such | 6.3 (`ReviewIntegrationTest`, `AdaptLoopIntegrationTest`) |
| I19 | "What Studyfy has noticed" shows an observed value only with enough logging (3 sessions; 3 logged blocks at a time of day; a full week), otherwise `null` with what is still needed; the best time of day says how many times were compared; it never changes a setting | 6.4 (`NoticedTest`, `ReviewIntegrationTest`, `smoke-profile.mjs`) |
| I20 | No open task is dropped silently: it gets time, or it is listed with why it got none (doesn't fit, no room this week, or **its estimate is used up**: logged time reached the calibrated estimate but it isn't marked finished). A replan never calls such a task finished | 7.1 (`SchedulerPropertyTest`, `SchedulerScenarioTest`, `AdaptationTest`, `AdaptLoopIntegrationTest`) |
| I12 | User A cannot read or modify user B's data | 3.6 |
| I13 | Deleting an account removes all rows for that user | 3.8 |

## 3. Today screen acceptance tests (5.6)
Capped list size · first-step template per task type · split keeps estimate · enough-for-today flips at >= 90% of planned minutes · nothing shown inside protected time · copy contains none of the banned terms (see copy checklist).

## 4. Copy checklist (6.1)
Full checklist and the latest scan: [COPY_AUDIT.md](COPY_AUDIT.md). In short: no diagnosis, no clinical terms (stress level, anxiety, burnout, depression), no streaks/points/leaderboards, no guilt wording ("you failed", "you missed"), neutral "not logged", no "optimal" break claims, no efficacy claims.

## 5. Evidence rules for the pilot and demo
Only real observations; report actual n; no statistics; demo account is labelled demo data.

## 6. Results log
Test results are recorded in each phase report under `docs/phase-reports/` with the command and the outcome.
