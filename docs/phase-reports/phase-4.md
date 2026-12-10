# Phase 4 Completion Report — Intelligent Planning Engine

**Objective:** a deterministic, explainable, wellbeing-constrained planner with feasibility analysis, exposed through an API and a readable plan screen.

## Features implemented
- **Engine (pure Java, no Spring):** estimate calibration with shrinkage; capacity per day (rest days 0, daily maximum, protected evening, low-energy factor, nothing in the past); priority (critical ratio × importance); feasibility per deadline with on track / tight / overcommitted and options; placement in even, session-sized pieces on the least-loaded day with due-day margin; breaks; spaced review for exam prep; plain-language explanations for every block. Walkthrough: [ENGINE_WALKTHROUGH.md](../ENGINE_WALKTHROUGH.md).
- **Plan API:** versioned plans (`plan_run` + `plan_block`). Generation is idempotent on unchanged inputs; a stale flag is raised when tasks, limits or the date change; a concurrent duplicate request is handled; plans are included in the export and removed with the account.
- **Plan screen:**
  - verdict banner with "By deadline" details and "Ways to make room";
  - Week view: load meter per day, today highlighted, rest days and protected evenings hatched, "Why here?" on every block;
  - Day view with times and breaks;
  - a "Not planned this week" list (overflow shown, never crammed);
  - a "How your profile shaped this plan" panel;
  - first plan made automatically; afterwards nothing changes until the student clicks **Update plan**.

## Fixes found by reviewing real output
- The defer option could offer to move a lone 5/5 task "as the least important work". It now only offers work that matters less than the top task in the crunch (new scenario test).
- 60 minutes of work could become 50 + a 10-minute sliver. Work is now cut into even pieces (new scenario test).

## Files
`backend/.../engine/*`, `backend/.../plan/*`, `common/ClockConfig.java`, `V3__plan.sql`, tests `engine/*`, `plan/PlanIntegrationTest`, `support/MutableClock`; `frontend/src/pages/PlanPage.tsx`, `lib/types.ts`, `lib/queries.ts`, `scripts/smoke-plan.mjs`; `docs/ENGINE_WALKTHROUGH.md`.

## Database changes
V3 `plan_run`, `plan_block` (design note in DATABASE_SCHEMA.md).

## APIs
`GET /api/plan`, `POST /api/plan/generate` (response documented in API_SPEC.md).

## Tests and results
| Test | Result |
|---|---|
| Engine: `SchedulerPropertyTest` (300 random weeks: caps, rest, windows, no overlaps, due dates, overflow consistency, banned words, determinism), `SchedulerScenarioTest` (23), `CapacityModelTest` (207), `CalibrationTest` (6), `PriorityTest` (3) | 539/539 |
| `PlanIntegrationTest` (5): limits honoured end to end at a pinned time, every block explained, idempotent + stale, overcommitted verdict and options with no day over capacity, privacy/export/delete, auth required | 5/5 |
| Whole backend suite | **768/768** |
| Browser `smoke-plan.mjs`: auto first plan, week with meters, rest day and protected evening, "Why here?", day view, mobile, stale → update, overcommitted verdict + options + not-planned list, no meter over capacity | **13/13**, no console errors |

## Visual evidence
`design/screenshots/phase4/`: week (desktop + mobile), day, "Why here?" dialog, overcommitted week.

## Acceptance criteria
| Criterion | Status |
|---|---|
| ≥ 25 engine tests incl. properties; no block outside caps/windows/rest; deterministic | ✅ (539) |
| Overcommitted ⇒ verdict + options, no overbooked plan | ✅ |
| Every block has ≥ 1 reason | ✅ (property + integration) |
| Plan API generate/get, idempotent | ✅ |
| Seed data → readable plan in the UI | ✅ |
| **4.10 Explain-back #1** | ⏳ **Needs the owner:** read ENGINE_WALKTHROUGH.md and restate steps 1–6 |

## Known issues / limits
- Options are explanatory text plus a link to What matters. One-click options arrive with the Phase 5 replan preview, so that every change is previewed and accepted.
- Weekly hours are spread evenly over study days, so a day can sit below its daily maximum even in a crunch. This is deliberate (declared weekly capacity is respected), and the "use a spare day" or extension options cover the crunch.

## Git commits
`507f67f` (engine), `479e362` (Plan API), this commit (Plan UI and engine fixes).

**Ready for next phase: yes.**
