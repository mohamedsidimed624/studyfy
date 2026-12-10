# Studyfy — API Specification

Status: **planned contract; endpoints are marked ✅ only after they are implemented and tested.** Base path `/api`. JSON. Auth: `Authorization: Bearer <jwt>` unless noted.

## Error shape (all errors)
```json
{ "status": 400, "error": "VALIDATION_FAILED", "message": "…", "fieldErrors": [{ "field": "email", "message": "…" }], "timestamp": "…" }
```
Wrong credentials → 401; forbidden/not owner → 403/404 (ownership never leaks existence); validation → 400.

## Endpoints
| Area | Method + path | Purpose | Phase | Status |
|---|---|---|---|---|
| Auth | POST `/api/auth/register` | Create account (no auth) | 2 | planned |
| Auth | POST `/api/auth/login` | Returns JWT (no auth) | 2 | planned |
| Auth | GET `/api/auth/me` | Current user | 2 | planned |
| Profile | GET/PUT `/api/profile` | Assessment answers, limits, consent (partial saves allowed) | 3 | planned |
| Profile | GET `/api/profile/export` · DELETE `/api/account` | Export and delete all data | 3 | planned |
| Goals | GET/POST `/api/goals` · PUT/DELETE `/api/goals/{id}` | "What matters this term" | 3 | planned |
| Tasks | GET/POST `/api/tasks` · PUT/DELETE `/api/tasks/{id}` | Tasks | 3 | planned |
| Tasks | POST `/api/tasks/{id}/split` | Split into steps; total estimate preserved | 3 | planned |
| Plan | GET `/api/plan/feasibility` | Verdict + options | 4 | planned |
| Plan | POST `/api/plan/generate` | Generate/regenerate current plan (idempotent) | 4 | planned |
| Plan | GET `/api/plan?from&to` | Blocks with reasons | 4 | planned |
| Check-in | PUT `/api/checkins/{date}` · GET `/api/checkins/{date}` | Time, energy, focus for a day | 5 | planned |
| Sessions | POST `/api/sessions` | Log done / actual minutes / reason / not-logged | 5 | planned |
| Today | GET `/api/today` | Capped steps, first steps, breaks, enough-for-today state | 5 | planned |
| Adapt | POST `/api/adapt/preview` | Replan **preview** (diff), no state change | 5 | planned |
| Adapt | POST `/api/adapt/apply` | Apply an accepted preview (idempotent) | 5 | planned |
| Demo | POST `/api/demo/seed` · POST `/api/demo/simulate-day` | Labelled demo data (dev/sandbox only) | 5 | planned |
| Review (P1) | GET `/api/review/week` | Observed stats + one suggestion | 6 | planned |

Request/response schemas are added here as each endpoint ships.
