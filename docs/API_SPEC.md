# Studyfy — API Specification

Base path `/api`. JSON. Auth: `Authorization: Bearer <jwt>` (HS256, 24 h) unless noted. An endpoint is marked ✅ only once it is implemented **and** covered by an automated test (named in the last column).

## Error shape (all errors)
```json
{ "status": 400, "error": "VALIDATION_FAILED", "message": "…", "fieldErrors": [{ "field": "email", "message": "…" }], "timestamp": "…" }
```
| Situation | Status · `error` |
|---|---|
| Bean validation failed | 400 `VALIDATION_FAILED` (with `fieldErrors`) |
| Unreadable JSON / bad enum | 400 `MALFORMED_REQUEST` |
| Business rule (e.g. split rules, rest/study day conflict, bad time zone) | 400 with a specific code (`CANNOT_SPLIT`, `SPLIT_ESTIMATE_MISMATCH`, `REST_DAY_CONFLICT`, `INVALID_TIMEZONE`, …) |
| No/invalid token | 401 `UNAUTHORIZED` · wrong credentials 401 `INVALID_CREDENTIALS` |
| Another user's row, or a row that does not exist | 404 `NOT_FOUND` (ownership never leaks existence) |
| Unique/foreign-key conflict | 409 `CONFLICT` · email taken 409 `EMAIL_TAKEN` |
| Unknown `/api/...` path | 401 without a token, 404 with one (never the web app) |
| Anything else | 500 `INTERNAL_ERROR` (no stack traces) |

## Endpoints
| Area | Method + path | Purpose | Phase | Status · test |
|---|---|---|---|---|
| Health | GET `/api/health` | Liveness (no auth) | 2 | ✅ smoke |
| Auth | POST `/api/auth/register` | Create account → `{token, user}` 201 (no auth) | 2 | ✅ `AuthIntegrationTest` |
| Auth | POST `/api/auth/login` | `{token, user}` (no auth) | 2 | ✅ `AuthIntegrationTest` |
| Auth | GET `/api/auth/me` | Current user | 2 | ✅ `AuthIntegrationTest` |
| Profile | GET · PATCH `/api/profile` | Self-reported answers, limits, consent. PATCH is partial: `null` = unchanged; `clearNoStudyAfter` clears the evening limit; days stored Mon→Sun | 3 | ✅ `ProfileIntegrationTest` |
| Account | GET `/api/account/export` · DELETE `/api/account` | JSON export of everything (incl. plans, check-ins, logs, replan decisions, review answers) · delete account and all rows (204) | 3 | ✅ `OwnershipAndAccountIntegrationTest`, `PlanIntegrationTest` |
| Goals | GET · POST `/api/goals` · PUT · DELETE `/api/goals/{id}` | "What matters this term" (TERM/MONTH/WEEK, importance 1–5) | 3 | ✅ `GoalTaskIntegrationTest` |
| Tasks | GET · POST `/api/tasks` · PUT · DELETE `/api/tasks/{id}` | Tasks and steps (status TODO/DONE/SPLIT/ARCHIVED). Responses include `firstEstimateMin` (read-only: the estimate before any time was logged) | 3 | ✅ `GoalTaskIntegrationTest`, `AdaptLoopIntegrationTest` |
| Tasks | POST `/api/tasks/{id}/split` | 2–6 steps; total estimate preserved exactly | 3 | ✅ `GoalTaskIntegrationTest`, `SplitDistributionTest` |
| Plan | GET `/api/plan` | `{plan, stale}` — latest stored plan (or `null`) and whether tasks/limits/date changed since | 4 | ✅ `PlanIntegrationTest` |
| Plan | POST `/api/plan/generate` | Build a plan version from current inputs. **Idempotent:** unchanged inputs return the same version. A concurrent duplicate returns the saved plan | 4 | ✅ `PlanIntegrationTest` |
| Check-in | PUT · GET `/api/checkins/{date}` | `{availableMin 0–960?, energy 1–3?, focus 1–3?}` for yesterday … 6 days ahead (else 400 `CHECKIN_DATE_OUT_OF_RANGE`); PUT replaces the day's check-in; GET 404 when none | 5 | ✅ `TrackingIntegrationTest` |
| Sessions | POST `/api/sessions` | `{blockId, outcome DONE/PARTIAL/MISSED, actualMin?, reason?, finishesTask?}` — one log per block (re-logging replaces). DONE defaults actual = planned; PARTIAL needs `actualMin`; reason only for PARTIAL/MISSED. Refused: breaks (`CANNOT_LOG_BREAK`), future days (`BLOCK_NOT_STARTED`), blocks of a replaced plan version (409 `BLOCK_NOT_IN_CURRENT_PLAN`) | 5 | ✅ `TrackingIntegrationTest`, `AdaptLoopIntegrationTest` |
| Sessions | DELETE `/api/sessions/{blockId}` | Clear a log (block back to PLANNED), 204 | 5 | ✅ `TrackingIntegrationTest` |
| Today | GET `/api/today` | Today's steps (≤ 5 work blocks + breaks; rest under `later`), first step on a task's first block, split suggestion, check-in, planned/done minutes, `enough` (≥ 90 % or all done), day status, `stale`, `planCoversToday`, `noStudyAfter` | 5 | ✅ `TrackingIntegrationTest` |
| Adapt | POST `/api/adapt/preview` | Replan **preview**: stores a PROPOSED run next to the active plan (active plan untouched) → `{proposalId, basedOnVersion, upToDate, noChanges, welcomeBack, triggers[], changes[], proposal: PlanView}`. 409 `NO_PLAN_YET` without a plan | 5 | ✅ `AdaptLoopIntegrationTest` |
| Adapt | POST `/api/adapt/{id}/apply` | Make the proposal the active plan (next version) and record ACCEPTED. **Idempotent**; 409 `PREVIEW_OUTDATED` if the plan or inputs changed since the preview | 5 | ✅ `AdaptLoopIntegrationTest` |
| Adapt | POST `/api/adapt/{id}/reject` | Keep the current plan, record REJECTED (204). The same replan is not offered again (`stale` stays false) until something else changes | 5 | ✅ `AdaptLoopIntegrationTest` |
| Demo | GET `/api/demo` · POST `/api/demo/seed` · POST `/api/demo/clock` | Demo mode (`studyfy.demo.enabled`, off in prod unless `DEMO_ENABLED=true`; 404 when off). Seed fills an **empty** account with a labelled demo week (409 `DEMO_NEEDS_EMPTY_ACCOUNT` otherwise; on a demo account it starts over). Clock `{advance: NEXT_MORNING / PLUS_3_HOURS / RESET}` moves a demo account's simulated time (≤ 14 days; 409 `NOT_A_DEMO_ACCOUNT` for real accounts) | 5 | ✅ `DemoIntegrationTest` |
| Review (P1) | GET `/api/review/week` | The 7 days before today from the student's own plans and logs: planned vs logged per day (planned = the plan version that applied at that moment), not-logged time kept separate, outcomes by time of day, rest days kept free, days above the daily limit, estimate accuracy per task type, and **at most one suggestion** (`suggestion` null when the logs show no clear pattern or one was answered in the last 7 days) | 6 | ✅ `ReviewIntegrationTest`, `ObservedStatsTest`, `SuggestionsTest` |
| Review (P1) | POST `/api/review/decision` | `{kind, toValue, choice: ACCEPT/KEEP}` for the suggestion currently shown → the refreshed review. ACCEPT changes that one profile setting (the plan then changes only through a previewed replan); KEEP changes nothing. 409 `SUGGESTION_CHANGED` if it no longer matches, 409 `SUGGESTION_ALREADY_ANSWERED` within 7 days of an answer | 6 | ✅ `ReviewIntegrationTest` |
| Review (P1) | GET `/api/review/noticed` | "What Studyfy has noticed" for the profile: what the student said (session length, time of day, weekly hours) next to what their logs show over the 28 days before today, plus estimate accuracy per task type. Each observed value is `null` until there is enough logging for it. Read-only: it never changes a setting | 6 | ✅ `ReviewIntegrationTest`, `NoticedTest` |

Changes from the original contract: apply/reject take the proposal id in the path (`/api/adapt/{id}/apply`) so a stale preview can be detected; "simulate-day" became `/api/demo/clock`; "not logged" is never sent by the client — it is derived for blocks that ended without a log; the profile uses PATCH (partial saves) instead of PUT; export lives at `/api/account/export`; feasibility is part of the plan response instead of a separate `GET /api/plan/feasibility`; `GET /api/plan` returns the current 7-day plan rather than taking `from`/`to`.

## Plan response (`PlanView`)
```json
{
  "version": 2, "generatedAt": "2026-12-14T08:00:00Z", "startDate": "2026-12-14", "horizonDays": 7,
  "verdict": "ON_TRACK | TIGHT | OVERCOMMITTED", "requiredMin": 390, "availableMin": 720,
  "checks":  [{ "due": "2026-12-17", "requiredMin": 240, "availableMin": 480, "taskIds": [7], "verdict": "ON_TRACK" }],
  "options": [{ "type": "DEFER_LOWER_IMPORTANCE | REDUCE_SCOPE | USE_SPARE_DAY | ASK_FOR_EXTENSION | KEEP_AS_IS", "text": "…", "taskIds": [9], "minutesFreed": 200 }],
  "days":    [{ "date": "2026-12-14", "capacityMin": 120, "plannedMin": 90, "status": "STUDY | REST_DAY | NOT_A_STUDY_DAY | NO_TIME_TODAY", "lowEnergy": false }],
  "blocks":  [{ "id": 51, "taskId": 7, "title": "Statistics problem set 5", "date": "2026-12-14", "start": "09:00:00", "end": "09:50:00",
                "minutes": 50, "kind": "WORK | REVIEW | BREAK", "status": "PLANNED",
                "reasons": [{ "code": "DUE_DATE", "text": "Due Thu 17 Dec — this leaves 3 days of margin." }] }],
  "unscheduled": [{ "taskId": 9, "title": "…", "minutes": 660, "reason": "OVER_CAPACITY | NO_ROOM_THIS_WEEK | ESTIMATE_USED_UP", "text": "…" }],
  "ratios":  { "READING": 1.0 },
  "limits":  { "studyDays": ["MONDAY"], "restDays": ["SUNDAY"], "weeklyMinutes": 720, "maxMinutesPerDay": 180,
               "sessionLengthMin": 50, "preferredWindow": "MORNING", "noStudyAfter": "21:00:00" }
}
```
Guarantees (tested): no block on a rest day or non-study day, none after `noStudyAfter`, none before "now" on the first day, no day above its capacity or the daily maximum, every block has ≥ 1 reason with text, an overcommitted plan returns a verdict and ≥ 2 options instead of overbooking.

## Replan preview (`POST /api/adapt/preview`)
```json
{
  "proposalId": 88, "basedOnVersion": 2, "upToDate": false, "noChanges": false, "welcomeBack": false,
  "triggers": ["NEW_DAY | MISS_REPORTED | LOW_ENERGY | NOT_LOGGED | TASK_FINISHED | NEW_WORK | SETTINGS_CHANGED | PLAN_INPUTS_CHANGED"],
  "changes": [{ "kind": "LIGHTER_DAY | MOVED | NEW_LENGTH | MORE_TIME | SHORTER_BLOCKS | STARTER_ADDED | ADDED | DEFERRED | REMOVED",
                "taskId": 7, "title": "Statistics problem set 5", "fromDate": "2026-12-14", "fromStart": "09:00:00",
                "toDate": "2026-12-15", "toStart": "09:00:00", "fromMinutes": null, "minutes": 40,
                "reasons": [{ "code": "SHORTER_BLOCKS_AFTER_TOO_BIG", "text": "You said this felt too big, so …" }] }],
  "proposal": { "...": "PlanView, version = basedOnVersion + 1" }
}
```
Change kinds for a task whose blocks differ: `MOVED` when its first changed block starts at another time; `NEW_LENGTH` when it starts at the same time but is longer or shorter (`fromMinutes` → `minutes`; the only kind that sets `fromMinutes`); `MORE_TIME` when its current blocks stay as they are and more are added after them (`minutes` = the extra time, starting `toDate`/`toStart`). A `MOVED` change never shows the same start on both sides (tested).

Guarantees (tested): the proposal respects every plan guarantee above (no-cram); preview never changes the active plan; every change has ≥ 1 reason with text; preview copy never says "missed", "failed" or "behind".

Triggers say why, as the student would: `MISS_REPORTED` only when a "didn't happen / partly done" log arrived after the current plan was made (each plan version stores how many it already handled); `SETTINGS_CHANGED` when the profile limits differ from the ones the current plan used; `NEW_WORK` only for tasks the current plan never had (a task that did not fit before is not new). A shorter session length shows as `SHORTER_BLOCKS` with the session-length reason first.

## Weekly review (`GET /api/review/week`)
```json
{
  "from": "2026-12-07", "to": "2026-12-13", "hasData": true,
  "plannedMin": 520, "loggedMin": 390, "notLoggedMin": 45,
  "counts": { "done": 7, "partial": 3, "missed": 1, "notLogged": 1 },
  "restDays": 1, "restDaysKept": 1, "daysOverMax": 0, "maxMinutesPerDay": 180, "avgSessionMin": 43,
  "days": [{ "date": "2026-12-07", "kind": "STUDY | REST_DAY | OFF", "plannedMin": 90, "loggedMin": 115,
            "notLoggedMin": 0, "counts": { "done": 2, "partial": 0, "missed": 0, "notLogged": 0 }, "overMax": false }],
  "byTime": [{ "time": "MORNING | AFTERNOON | EVENING", "counts": { "...": "as above" } }],
  "estimates": [{ "type": "READING", "tasks": 2, "estimateMin": 120, "actualMin": 165,
                 "observedRatio": 1.38, "plannerRatio": 1.15 }],
  "suggestion": { "kind": "SESSION_LENGTH | PREFERRED_TIME | WEEKLY_HOURS", "fromValue": "50", "toValue": "35",
                  "title": "Try 35-minute study blocks?", "detail": "In these 7 days, 4 of 11 logged blocks …" },
  "lastDecision": { "kind": "SESSION_LENGTH", "fromValue": "50", "toValue": "35", "decision": "ACCEPTED | KEPT",
                    "decidedOn": "2026-12-14", "nextSuggestionOn": "2026-12-21" }
}
```
Suggestion rules (first that applies; thresholds in `Suggestions.java`, all tested): **shorter blocks** when ≥ 4 blocks were logged and ≥ 3 of them, and at least a third, were partly done or felt too big (suggested = 80 % of their planned length, rounded down to 5, never below 25); **another time of day** when a time with ≥ 3 logged blocks finished at least 25 points more of them than the preferred time (also ≥ 3 logged); **fewer weekly hours** when ≥ 5 blocks were logged, under 60 % of planned minutes were logged and under 30 % are unknown. Suggestions never add work. Counts are behavioural (what the student logged), not measures of health or wellbeing.

## What Studyfy has noticed (`GET /api/review/noticed`)
```json
{
  "from": "2026-11-16", "to": "2026-12-13", "hasData": true,
  "statedSessionMin": 50, "avgSessionMin": 39, "sessions": 10,
  "statedTime": "MORNING", "bestTime": "MORNING", "bestTimeDone": 7, "bestTimeLogged": 7, "timesCompared": 2,
  "statedWeeklyHours": 14, "loggedMinPerWeek": 390, "daysCovered": 7,
  "estimates": [{ "type": "READING", "tasks": 2, "estimateMin": 120, "actualMin": 165,
                 "observedRatio": 1.38, "plannerRatio": 1.15 }]
}
```
`stated*` values are the student's own answers (self-reported). The observed values need a minimum amount of logging, otherwise they are `null` and the UI says what is still needed: `avgSessionMin` needs 3 sessions with logged time; `bestTime` is the time of day with the largest share of logged blocks done, among times with ≥ 3 logged blocks (`timesCompared` says how many qualified: with 1, nothing was compared and the UI says so; ties go to the time with more logs); `loggedMinPerWeek` is logged minutes × 7 ÷ days since the first day with a plan or a log in the window, and needs 7 such days. Blocks nobody logged are not counted. `estimates` covers every finished task (observed ratio next to the ratio the planner now uses). Thresholds are in `Noticed.java`.

## Today (`GET /api/today`)
```json
{
  "date": "2026-12-14", "now": "09:00:00", "dayStatus": "STUDY", "checkIn": { "day": "2026-12-14", "availableMin": 60, "energy": 1, "focus": 2 },
  "items": [{ "blockId": 51, "taskId": 7, "title": "…", "start": "09:00:00", "end": "09:40:00", "minutes": 40, "kind": "WORK",
              "status": "PLANNED | DONE | PARTIAL | MISSED", "taskType": "PROBLEM_SET", "due": "2026-12-15",
              "firstStep": "Attempt problem 1 only.", "firstStepSuggested": true, "hard": true, "canSplit": true, "suggestSplit": true,
              "lastBlockForTask": false, "ifThenCue": null, "actualMin": null, "missReason": null, "reasons": [] }],
  "later": [], "doneEarlier": [{ "title": "…", "outcome": "DONE", "plannedMin": 40, "actualMin": 40 }],
  "plannedMin": 140, "doneMin": 40, "enough": false, "hasPlan": true, "planCoversToday": true, "stale": false,
  "planVersion": 3, "noStudyAfter": "21:00:00"
}
```
