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
| Account | GET `/api/account/export` · DELETE `/api/account` | JSON export of everything (incl. plans) · delete account and all rows (204) | 3 | ✅ `OwnershipAndAccountIntegrationTest`, `PlanIntegrationTest` |
| Goals | GET · POST `/api/goals` · PUT · DELETE `/api/goals/{id}` | "What matters this term" (TERM/MONTH/WEEK, importance 1–5) | 3 | ✅ `GoalTaskIntegrationTest` |
| Tasks | GET · POST `/api/tasks` · PUT · DELETE `/api/tasks/{id}` | Tasks and steps (status TODO/DONE/SPLIT/ARCHIVED) | 3 | ✅ `GoalTaskIntegrationTest` |
| Tasks | POST `/api/tasks/{id}/split` | 2–6 steps; total estimate preserved exactly | 3 | ✅ `GoalTaskIntegrationTest`, `SplitDistributionTest` |
| Plan | GET `/api/plan` | `{plan, stale}` — latest stored plan (or `null`) and whether tasks/limits/date changed since | 4 | ✅ `PlanIntegrationTest` |
| Plan | POST `/api/plan/generate` | Build a plan version from current inputs. **Idempotent:** unchanged inputs return the same version. A concurrent duplicate returns the saved plan | 4 | ✅ `PlanIntegrationTest` |
| Check-in | PUT · GET `/api/checkins/{date}` | Time, energy, focus for a day | 5 | planned |
| Sessions | POST `/api/sessions` | Log done / actual minutes / reason / not-logged | 5 | planned |
| Today | GET `/api/today` | Capped steps, first steps, breaks, enough-for-today state | 5 | planned |
| Adapt | POST `/api/adapt/preview` | Replan **preview** (diff), no state change | 5 | planned |
| Adapt | POST `/api/adapt/apply` | Apply an accepted preview (idempotent) | 5 | planned |
| Demo | POST `/api/demo/seed` · POST `/api/demo/simulate-day` | Labelled demo data (sandbox only) | 5 | planned |
| Review (P1) | GET `/api/review/week` | Observed stats + one suggestion | 6 | planned |

Changes from the original contract: the profile uses PATCH (partial saves) instead of PUT; export lives at `/api/account/export`; feasibility is part of the plan response instead of a separate `GET /api/plan/feasibility`; `GET /api/plan` returns the current 7-day plan rather than taking `from`/`to`.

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
  "unscheduled": [{ "taskId": 9, "title": "…", "minutes": 660, "reason": "OVER_CAPACITY | NO_ROOM_THIS_WEEK", "text": "…" }],
  "ratios":  { "READING": 1.0 },
  "limits":  { "studyDays": ["MONDAY"], "restDays": ["SUNDAY"], "weeklyMinutes": 720, "maxMinutesPerDay": 180,
               "sessionLengthMin": 50, "preferredWindow": "MORNING", "noStudyAfter": "21:00:00" }
}
```
Guarantees (tested): no block on a rest day or non-study day, none after `noStudyAfter`, none before "now" on the first day, no day above its capacity or the daily maximum, every block has ≥ 1 reason with text, an overcommitted plan returns a verdict and ≥ 2 options instead of overbooking.
