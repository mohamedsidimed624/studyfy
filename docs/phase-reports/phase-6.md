# Phase 6 Report: Insights & Wellbeing (P0 copy audit; P1 weekly review and charts)

**Objective:** reflection with wellbeing-safe language. The student sees what actually happened over the last 7 days, compared only with their own plan and limits. At most one change is suggested, and nothing changes until they accept it.

**Gate (plan §8, Phase 6):** M4 met and 5.8 green on 2026-12-10, and the P0 Phase 7 essentials are scheduled (7.2 and 7.3 are done). P1 work therefore did not touch the protected buffer. Order followed the plan's value order: 6.3 needs 6.2, then 6.5.

**Git commits:** `964db10` (6.2, 6.3, 6.5: weekly review, observed stats, two charts); 6.4 in the following commit "Phase 6 P1: What Studyfy has noticed on the profile".

## Features implemented
### 6.1 Copy audit (P0), done earlier
[COPY_AUDIT.md](../COPY_AUDIT.md). It was rerun for the review screens; one caption was reworded.

### 6.2 Observed-stats service (pure Java, `insight/ObservedStats`)
- **Planned vs logged per day.** "Planned" for a past time slot comes from the plan version in force at that moment. Each plan version now stores `planned_from`, so a mid-day replan is not double-counted. Every logged block counts on its day, whichever version it came from.
- **Not logged** is kept separate: shown as unknown, never as missed.
- **Outcomes by time of day**, using the block's planned start: morning before 12:00, afternoon until 17:00, evening after.
- **Rest days kept free:** nothing planned or logged on them.
- **Days above the daily limit:** from logged minutes.
- **Average logged session length.**
- **Blocks that "struggled":** partly done, or the student said the block felt too big.
- **Estimate accuracy per task type:** observed ratio next to the ratio the planner now uses (shrunk, from `Calibration`).

### 6.3 Weekly review API and UI
- **API.** `GET /api/review/week` covers the 7 days before today. `POST /api/review/decision` takes `{kind, toValue, choice: ACCEPT|KEEP}`. It is refused if the suggestion changed (409 `SUGGESTION_CHANGED`) or was already answered within 7 days (409 `SUGGESTION_ALREADY_ANSWERED`).
- **Suggestions (`insight/Suggestions`).** Fixed, tested rules. The first one that applies wins:
  1. Shorter blocks.
  2. Another time of day.
  3. Fewer weekly hours.

  Each needs a clear pattern in the logs, and **none ever adds work**.
- **Accepting** changes one profile setting. The plan is then out of date and changes only through the usual previewed replan. **Keeping** records the answer and changes nothing. No new suggestion is offered for 7 days after an answer.
- **UI (`/review`, new "Review" nav item):**
  - Four numbers: logged of planned, not logged, rest days kept free, and the daily limit.
  - The suggestion card, or a note on the answer given.
  - Two charts and "How long your tasks took".
  - Header: "Nothing here is a score."
  - After accepting, "See the update" opens the replan preview directly.
- **Export and delete.** The export includes `reviewDecisions`. Deleting the account removes them (FK cascade, tested).

### 6.4 "What Studyfy has noticed" on the profile
- **API.** `GET /api/review/noticed` covers the 28 days before today. It is read-only and never changes a setting.
- **Rules (`insight/Noticed`, pure Java).** Each observed value appears only with enough logging, otherwise it is `null`:
  - session length needs 3 sessions with logged time;
  - best time of day needs 3 logged blocks at that time; the response says how many times of day were compared;
  - time each week needs 7 days since the first day with a plan or a log.
- **UI (Profile).** The placeholder card is replaced by three rows: what the student said (Self-reported) next to what their logs show (Observed).
  - With too little logging, a row says what is still needed (for example "3 study sessions … 1 so far").
  - If only one time of day has enough logs, it says "Nothing to compare them with yet" instead of calling it the best.
  - A "How long your tasks take" list tags each type's logged-vs-estimated ratio as Observed and the ratio the planner uses as System-estimated.
  - The section links to the weekly review, the only place a change is suggested.
- **Found by reviewing the design before shipping:** the first version would have called a time of day "the highest share" even when it was the only one with enough logs. `timesCompared` was added so the copy can be exact.

### 6.5 Two charts (HTML/CSS, no chart library)
Built following the dataviz procedure: form first, then colour, then validation.
- **Planned and logged time, day by day.** A bullet bar per day: a light planned bar with a marked end, and a thin logged bar on top with a 2px surface ring. Values are printed. Hovering, focusing or tapping a row shows that day's outcome breakdown. Rest days say "Rest day · kept free".
- **Blocks done, by time of day.** Meters (done of logged blocks) with the rest of the breakdown as text.
- **Both:**
  - a Chart/Table toggle with a real `<table>`;
  - captions stating the counting rules;
  - no status colours, and no colour-only meaning.
- **Colours:** new tokens `chart-logged` (#2A7A4F), `chart-planned`, `chart-marker` and `chart-track`. The brand sage failed the palette checker's chroma floor (it reads as grey in a chart). The chosen green passes it, at 5.17:1 on the surface. See DESIGN_SYSTEM.md.

### Demo week now has a past
`POST /api/demo/seed` now also stores a made-up, logged past week as plan version 1. The current plan is version 2.
- The week has 12 blocks on six study days, and Sunday is kept free.
- Readings ran 1.4× their estimates.
- Evening blocks were often only partly done or felt too big.
- One block was not logged.

The review therefore shows real numbers in the demo and offers "Try 35-minute study blocks?". The seed was checked to leave the current plan up to date (not stale).

## Fixes found by reviewing real output (browser run)
| Found | Fix |
|---|---|
| After accepting a suggestion, the replan preview said **"You told Studyfy a block didn't go as planned"**. That was false: the cause was the setting. Triggers were inferred from block reasons, which also matched last week's misses the current plan had already handled | Each plan version stores `reported_misses` (V7). A miss trigger now fires only when the count has gone up. A new `SETTINGS_CHANGED` trigger fires when the profile limits differ from the ones the current plan used. `NEW_WORK` now fires only for tasks the current plan never had |
| The same preview showed Statistics as **"Moved 18:45 → 18:45"** | A lower session length now produces `SHORTER_BLOCKS` with the session-length reason first (new `AdaptationTest` case) |
| The time-of-day breakdown started in the wrong grid column; the meters were squeezed in the narrow card | Rows reworked to stack: label and value, then the meter, then the breakdown |
| "Studyfy now plans problem set at 1.02×" | Plural task-type wording |
| The day tooltip appeared only on keyboard focus, not on tap | It now shows on any focus (tap, Tab) and on hover |

## Files
- **Backend:**
  - `insight/ObservedStats.java`, `insight/Suggestions.java`, `insight/Noticed.java` (6.4);
  - `review/ReviewService.java`, `ReviewController.java`, `ReviewDtos.java`, `ReviewDecision.java`, `ReviewDecisionRepository.java`, `ReviewExport.java`;
  - changes in `plan/PlanRun`, `PlanInputs` (`plannedFrom()`, `reportedMisses`, shared `calibrationHistory`), `PlanService`, `PlanBlockRepository`, `adapt/AdaptService`, `AdaptDtos`, `engine/Adaptation` (diff), `demo/DemoService` (past week), `tracking/SessionLogRepository`.
- **Migrations:** `V6__weekly_review.sql`, `V7__plan_run_reported_misses.sql`.
- **Backend tests:** `insight/ObservedStatsTest` (12), `insight/SuggestionsTest` (10), `insight/NoticedTest` (5), `review/ReviewIntegrationTest` (7), a new `AdaptationTest` case, and an updated `DemoIntegrationTest`.
- **Frontend:**
  - `pages/ReviewPage.tsx`, `features/ReviewCharts.tsx`, `features/NoticedSection.tsx` (on `pages/ProfilePage.tsx`);
  - review types and queries;
  - the `SETTINGS_CHANGED` label;
  - chart tokens in `index.css`;
  - the route and nav item.
- **Browser checks:** `frontend/scripts/smoke-review.mjs` (28 checks), `frontend/scripts/smoke-profile.mjs` (20 checks).
- **Docs:** API_SPEC, DATABASE_SCHEMA, ARCHITECTURE (D14–D16), TEST_PLAN (I16–I18), DESIGN_SYSTEM (chart tokens), COPY_AUDIT, PROGRESS, board.

## Database changes
- **V6:**
  - `plan_run.planned_from` (backfilled from `start_date`);
  - new table `review_decision`.
- **V7:** `plan_run.reported_misses` (nullable; older rows fall back to reading reasons).

Both were applied to the dev database. The production image applies them to a fresh database (checked in Phase 7 for V1–V5, and rechecked below).

## APIs
`GET /api/review/week`, `POST /api/review/decision` and `GET /api/review/noticed`; see API_SPEC.md for the JSON and the suggestion thresholds. The replan preview's trigger list gains `SETTINGS_CHANGED`.

## Tests and results
| Suite | Command | Result |
|---|---|---|
| Backend, all | `./mvnw test` | **1018/1018** at `964db10` (was 989): ObservedStats 12, Suggestions 10, ReviewIntegration 6, AdaptationTest +1 (207). **1024/1024** after 6.4 (Noticed 5, ReviewIntegration 7) |
| Frontend unit + build | `npm test`, `npm run build`, `tsc -b` | 7/7, build OK (rerun after 6.4). Vitest had been picking up the Playwright spec (one failing *file*, all tests passing); it is now limited to `src/` |
| Browser: `smoke-review.mjs` | dev servers | **28/28** (numbers, suggestion, hover/focus/table, keep, accept → preview → apply, mobile, empty state, no console errors); rerun after 6.4: 28/28 |
| Browser: `smoke-profile.mjs` | dev servers | **20/20** (stated vs observed numbers and tags, estimates, editing a setting updates the comparison, empty state for a new account, 360 px with no sideways scroll, no console errors) |
| Browser regression | `smoke-today` / `smoke-plan` / `smoke-phase3` | 20/20, 14/14, 18/18 (the demo now starts at plan version 2) |
| E2E | `npm run e2e` | 1/1 |
| Copy scan | COPY_AUDIT.md word list | pass |

## Visual evidence
`design/screenshots/phase6/`:
- `review-desktop.png`, `review-table.png`, `review-mobile.png`;
- `review-accept-preview.png` (the preview after accepting a suggestion: "You changed a setting…", Moved 3 · Shorter blocks 2);
- `profile-noticed-desktop.png`, `profile-noticed-mobile.png` (6.4);
- `regression/` (Today, Plan and Phase 3 screens).

## Acceptance criteria
| Criterion | Status |
|---|---|
| 6.2 matches hand-computed fixtures | ✅ `ObservedStatsTest`: every expected number is worked out in comments (a mid-day replan, a log on a replaced block, a log without a block, future blocks, rest day, daily limit) |
| 6.3 planned vs actual, estimate accuracy, rest honoured, one suggestion accept/reject; never auto-applied | ✅ `ReviewIntegrationTest` (keep changes nothing; accept changes one setting and the plan only via preview) and browser |
| 6.5 two charts with accessible labels and a table fallback | ✅ browser: table views, focusable rows with labels, `role="meter"` with value text |
| 6.4 stated vs observed on the profile, shown with source tags | ✅ `NoticedTest` (thresholds, ties, nothing compared), `ReviewIntegrationTest` (demo numbers, empty account) and `smoke-profile.mjs` (tags: Self-reported, Observed, System-estimated) |
| 6.6 study session screen + break prompt (conditional) | ✅ built after M4, 5.8 and the P0 Phase 7 checks were green; see the addendum below |

## Known issues / limits
- The review always covers the 7 days before today. There is no picker for earlier weeks.
- "Rest days kept free" and "the daily limit" reflect what was planned and logged. Studyfy cannot know about study that was never logged, and the UI says the numbers come "from what you logged".
- The thresholds are design choices, not validated research values. They are documented and tested, and they only ever propose a lighter or better-placed week.

## Addendum: 6.6 study session + break prompt (2026-12-10)
Built once M4, 5.8, the Phase 7 P0 checks and Phase 8.2–8.4 were done, with the reserve untouched by it.

**What was built**
- `frontend/src/lib/session.ts`: a pure state machine (ready → focus ⇄ paused → break → finished). It holds the focus time done, the minutes to log (rounded, at least 1 once started), the clock text, and validated restore from storage. A session that is in progress turns Today's **Start** into **Resume**.
- `frontend/src/pages/SessionPage.tsx` at `/session/:blockId`. The student picks the focus length (as planned, 25, 45 or 50 min) and the break length (5, 10 or 15 min, or the break the plan has next). Then: countdown, Pause/Resume, stop early, break prompt, "Log this block" with the minutes pre-filled, back to Today.
- `LogDialog` takes optional `suggestedMin` and `onSaved`; nothing else in the log changed.
- Client-only by design (ARCHITECTURE D17). No new table, endpoint or dependency.

**Tests**
| Check | Result |
|---|---|
| `session.test.ts` (10: focus counting, pause, time up → break at the right moment, stop early, finish, minutes, clock text, restore, in-progress) + `format.test.ts` | 17 / 17 |
| `tsc -b`, production build | OK |
| `smoke-session.mjs` (simulated clock: 25:00 → 15:00 after 10 min, pause stops the clock, time up → break prompt announced, Resume from Today keeps the break, break over, log pre-filled with 25, saved → Today shows done, session cleared, phone no sideways scroll) | 18 / 18, no console errors |
| Regressions with the new Today button: smoke today 20, judge 14, plan 14, review 28, phase3 18; e2e | all pass; 1 / 1 |
| a11y audit with the five session screens (setup, focus, paused, break, finished) | desktop 43/43, tablet 36/36, mobile 36/36: 105 scans, 0 violations, 0 notes |
| 320 px reflow | pages 10/10 (3 session screens), dialogs 3/3 |

**Defect found in self-review:** on Today, the `useNavigate` hook sat after the early return for break rows. It caused no error, because a row never changes kind, but it broke the rules of hooks. It now runs first. `sessionInProgress` moved from the page into `lib/session.ts`, so Today no longer imports a page module.

**Screens:** `design/screenshots/phase6/session-setup.png`, `session-focus.png`, `session-paused.png`, `session-break.png`, `session-focus-mobile.png`, `today-start-session-mobile.png`. Copy: [COPY_AUDIT](../COPY_AUDIT.md) "Study session copy".

**Limits:** no notifications or sound, so the prompt is seen only on the page or in the tab title. Closing the tab ends the session, and the timer counts real time, not demo time.

## Remaining tasks
- Phase 7: 7.4 accessibility pass, 7.5 responsive pass, 7.6 pilot prep. Owner items: 7.7 pilot, explain-backs.
- Phase 8.

**Ready for next step: yes.**
