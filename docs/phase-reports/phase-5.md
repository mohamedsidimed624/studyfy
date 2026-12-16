# Phase 5 Completion Report: Execution & Adaptive Engine

**Objective:** close the loop. Check-in → Today → log → replan preview → the student accepts or rejects. Wellbeing rules stay in force throughout (no cramming, a lighter day on low energy, a neutral fresh start after days away).

**Git commit:** `f6fc9f8` (Phase 5 adaptive loop: check-in, session log, replan preview, Today, demo mode).

## Features implemented
### Daily check-in (5.1)
- Three optional taps: time for study today, energy, focus.
- Saved per day, for yesterday up to 6 days ahead.
- Low energy or less time gives a lighter today in the next plan.
- The copy says the taps are "not a score or a measurement".

### Session log (5.2)
- **Done**, **Partly** (minutes) or **Didn't happen**, with an optional neutral reason:
  - it felt too big;
  - low energy;
  - something came up;
  - hard to get started;
  - ran out of time.
- Optional "this finishes the whole task".
- One log per block; logging again replaces it, and it can be cleared.
- "Not logged" is derived, never stored, and neutral.
- Logs are refused for:
  - breaks;
  - future days;
  - blocks of a replaced plan version.

### Adaptation engine (5.3, pure Java)
- **Reason → action rules:**
  - too big → blocks of 25 min or less;
  - hard to start → a 10-minute first step;
  - low energy → a lighter day;
  - any miss → the work is placed again.
  - Only the latest report per task counts.
- The replan is an ordinary planner run, so the **no-cram** guarantees hold.
- An explained diff, task by task, sorted into: lighter day, moved, shorter blocks, starts small, added, not planned this week, taken out.

### Replan preview / apply / reject (5.4)
- The preview is stored as a PROPOSED plan run; the active plan is untouched.
- Apply is idempotent and refused with `409 PREVIEW_OUTDATED` if anything changed since the preview.
- Reject keeps the plan, and the same replan is not offered again until something else changes.
- Every decision is recorded as an `adaptation_event`.
- Progress alone (done logs) never marks the plan out of date.

### Diff UI (5.5)
- The "Update your plan?" dialog shows:
  - **What changed** (triggers);
  - grouped before → after rows, each with its reasons;
  - a note when the week is still tight;
  - **Keep my current plan** / **Use the updated plan**.
- A returning student gets "Welcome back — a fresh plan from today".
- An outdated preview refreshes itself.
- The Plan page's stale banner uses the same dialog.

### Today screen (5.6)
- At most 5 steps in time order, with breaks between them; extras sit under "More, if you want".
- A suggested **10-minute first step** on a hard task's first block, or the student's own first step and if-then cue.
- **Split into steps** for big tasks, or ones that felt too big.
- Log or change each step, and "Why now?" on each.
- Progress bar, and **"You've done enough for today"** at 90 % or when all of today's plan is done.
- Protected rest days and evenings; "Earlier today" shows work logged on a replaced version.

### Demo mode (5.7)
- "Try it with a demo week" works on empty accounts only. It loads a made-up student with goals, 5 open tasks and 3 finished ones with logged time, so calibration shows.
- A **demo banner** on every screen says the data is made up.
- **Simulated time** (+3 hours, next morning, real time, start over) for demo accounts only.
- Off in production unless `DEMO_ENABLED=true`.

### Loop integration tests (5.8)
- Plan → too-big miss → preview → apply → no re-nag, plus outdated preview, reject, welcome back and privacy. See Tests below.

### Explain-back #2 material (5.9)
- [ADAPTATION_WALKTHROUGH.md](../ADAPTATION_WALKTHROUGH.md).

## Fixes found by reviewing real output (browser run)
- **Logging an old block.** After a replan the Today list could briefly show the previous version, and the server accepted a log on it, because it only checked that the plan had been accepted. Fixed in two places:
  - the server only accepts logs for blocks of the **current** version (`BLOCK_NOT_IN_CURRENT_PLAN`);
  - the UI keeps a mutation pending until fresh data is on screen.
  - New test added.
- **Unnecessary "update" prompts.** Doing the rescheduled work flipped an internal flag and marked the plan out of date again. The fingerprint now counts reported misses instead. New test added.
- **"Due today."** in a preview read on another day. It now names the date: "Due Mon 14 Dec — planned on the due day itself."
- **Repeated suggestions.** The first step and "Split into steps" repeated on every block of a task; they now appear on its first block only.
- **Mobile title squeezed** between time and duration; it now wraps to its own line.
- **Demo "next morning"** landed at 08:59; it now lands at 09:00.
- **Duplicate demo flag.** A second flag on the profile duplicated the existing `app_user.is_demo`; it was removed, leaving one source of truth.

## Files
- **Backend, new:** `tracking/*` (CheckIn, SessionLog, AdaptationEvent, repositories, CheckInService, SessionService, TrackingController, TrackingDtos, TrackingExport), `adapt/*` (AdaptService, AdaptController, AdaptDtos), `today/*`, `demo/*`, `engine/Adaptation.java`, `plan/UserClock.java`.
- **Backend, changed:** `plan/PlanInputs`, `PlanService`, `PlanRun`, `PlanRunRepository`, `PlanExport`, `engine/PlanModel`, `Scheduler`, `Explainer`, `auth/AppUser`, `profile/StudentProfile`.
- **Migrations:** `V4__checkin_session_adaptation.sql`, `V5__demo.sql`.
- **Tests:** `engine/AdaptationTest`, `tracking/TrackingIntegrationTest`, `adapt/AdaptLoopIntegrationTest`, `demo/DemoIntegrationTest`, `support/StudentApiTestBase`.
- **Frontend:** `pages/TodayPage.tsx`, `features/CheckInCard.tsx`, `LogDialog.tsx`, `ReplanDialog.tsx`, `DemoBar.tsx`, `pages/PlanPage.tsx` (preview dialog, block status), `components/AppShell.tsx`, `lib/types.ts`, `lib/queries.ts`, `scripts/smoke-today.mjs`, `scripts/smoke-plan.mjs`.
- **Docs:** `ADAPTATION_WALKTHROUGH.md`, `API_SPEC.md`, `DATABASE_SCHEMA.md`, `ARCHITECTURE.md`, `ENGINE_WALKTHROUGH.md`, `PROGRESS.md`, this report.

## Database changes
- **V4:**
  - `plan_run` gains `state` ACTIVE/PROPOSED, `based_on_version` and `proposal_changes_json`, with partial unique indexes;
  - new tables `check_in`, `session_log`, `adaptation_event` (including `input_hash`).
- **V5:** `student_profile.clock_offset_min`.

## APIs
- `PUT/GET /api/checkins/{day}`
- `POST /api/sessions`, `DELETE /api/sessions/{blockId}`
- `GET /api/today`
- `POST /api/adapt/preview`, `/api/adapt/{id}/apply`, `/api/adapt/{id}/reject`
- `GET /api/demo`, `POST /api/demo/seed`, `POST /api/demo/clock`

All are documented in API_SPEC.md.

## Tests and results
| Test | Result |
|---|---|
| `AdaptationTest`: 6 scenarios + 200 random weeks (no-cram, rules, neutral not-logged, every change explained, banned words) | 206/206 |
| `TrackingIntegrationTest` (7): check-in range/validation; low energy → lighter today; logging without staleness; finishing a task; invalid logs and ownership; Today cap/first step/enough; rest day; export and delete | 7/7 |
| `AdaptLoopIntegrationTest` (5): too-big → shorter blocks, no cram, preview ≠ apply, idempotent apply, no re-nag, old-version log refused; outdated preview; reject respected; welcome back with no guilt words; proposals private | 5/5 |
| `DemoIntegrationTest` (3): seed + calibration history + start over; simulated time for demo accounts only; real accounts never overwritten | 3/3 |
| Whole backend suite (after the last fix) | **989/989** |
| Frontend unit + `npm run build` (`tsc -b`) | 7/7, build OK |
| Browser `smoke-today.mjs` | **20/20**, no console errors |
| Browser `smoke-plan.mjs` (now through the preview dialog) | **14/14**, no console errors |
| Browser `smoke-phase3.mjs` (regression) | **18/18**, no console errors |

The `smoke-today.mjs` run covers:
- demo seed from an empty Today;
- the check-in;
- at most 5 steps;
- a first step;
- the protected evening;
- the lighter-day preview, accepted;
- today within the hour available;
- a new day;
- a "too big" log, leading to the shorter-blocks preview;
- keeping the plan is respected;
- logging done.

## Visual evidence
`design/screenshots/phase5/`:
- Today (desktop and mobile);
- lighter-day preview;
- log dialog;
- shorter-blocks preview;
- Today after logging;
- `regression/` (Plan and Phase 3 screens, including the plan's replan preview).

## Acceptance criteria
| Criterion | Status |
|---|---|
| 5.1 Energy/time change alters today's capacity | ✅ `lowEnergyAndLessTimeShrinkTodayInTheNextPlan`, browser (40 min ≤ 60) |
| 5.2 Logs feed calibration and progress | ✅ (progress, calibration from finished tasks; demo shows READING ratio > 1) |
| 5.3 Replan load ≤ cap; overflow listed as deferred with reason | ✅ property test + integration |
| 5.4 Preview ≠ apply; apply idempotent | ✅ |
| 5.5 Student decides; reasons visible | ✅ browser |
| 5.6 Today acceptance: capped list, split, 10-min first step, breaks, protected rest, "enough" at ≥ 90 %, no clinical copy | ✅ |
| 5.7 Adaptation demoable in 2 minutes | ✅ (demo seed + next morning + one log + preview) |
| 5.8 Loop tests green in one command | ✅ `./mvnw test` |
| **5.9 Explain-back #2** | ⏳ **Needs the owner:** read ADAPTATION_WALKTHROUGH.md and restate reason → action |

## Known issues / limits
- After a replan, the Plan week view starts on the replan day. Earlier days of the replaced version are not shown there; Today lists today's earlier work under "Earlier today".
- Plan "options" are still explanatory text. A student acts on them in What matters, and the change then arrives as a previewed replan.
- The "hard task" rule for first steps is deterministic (long, or important and effortful) and not personalised yet.
- Demo mode is on in development. For the hosted judge sandbox it needs `DEMO_ENABLED=true`, which is an owner decision at deploy time.

## Remaining tasks
- Phase 6: 6.1 copy audit (P0); P1 items only if time allows.
- Phase 7: e2e Playwright journey, accessibility and responsive passes, pilot.
- Phase 8: deploy and submission.
- Owner: 4.10 and 5.9 explain-backs, hosting account.

**Ready for next phase: yes.**
