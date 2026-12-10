# Studyfy — Database Schema

Status: **planned**; sections are marked ✅ when the Flyway migration exists and is applied in tests. Engine: PostgreSQL 16. Migrations: `backend/src/main/resources/db/migration/V*__*.sql`. Conventions: `bigint` identity PKs, plain-ID foreign keys (no JPA relationships), `timestamptz` for instants, `date`/`time` for plan data, `ON DELETE CASCADE` from `app_user` so account deletion removes everything.

| Table | Purpose | Migration | Status |
|---|---|---|---|
| `app_user` | email, password hash, created_at, demo flag | V1 | planned |
| `student_profile` | assessment answers, limits (max hours/day, days off, protected evenings), preferences, consent flags, per-field source tag | V2 | planned |
| `goal` | title, horizon (TERM/MONTH/WEEK), importance 1–5, reason | V2 | planned |
| `task` | goal_id, parent_task_id (splits), title, type, due date, importance, estimate_min, status, first_step, if_then_cue | V2 | planned |
| `plan_block` | task_id, date, start/end, plan_version, status (PROPOSED/ACTIVE/SUPERSEDED), reason_codes | V3 | planned |
| `check_in` | date, available_min, energy (1–3), focus (1–3) | V4 | planned |
| `session_log` | plan_block_id/task_id, planned_min, actual_min, done, reason (enum), logged_at, not_logged flag | V4 | planned |
| `adaptation_event` | plan_version_from/to, trigger, summary of moved/split/deferred with reason codes, accepted_at | V5 | planned |

Invariants enforced in code and tests: split children sum to the parent estimate; a user can only reference their own rows; deleting a user deletes every row above.
