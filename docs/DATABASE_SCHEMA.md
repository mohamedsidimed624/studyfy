# Studyfy — Database Schema

Engine: PostgreSQL 16. Migrations: `backend/src/main/resources/db/migration/V*__*.sql` (Flyway; Hibernate runs with `ddl-auto=validate`, so the entities must match). Conventions: `bigint` identity PKs, plain-ID foreign keys (no JPA relationships), `timestamptz` for instants, `date`/`time` for plan data, `INTEGER` for numbers, `ON DELETE CASCADE` from `app_user` so deleting an account removes everything. A table is ✅ when its migration exists and is applied in the integration tests.

| Table | Purpose | Migration | Status |
|---|---|---|---|
| `app_user` | email (unique, lower-cased), BCrypt hash, display name, demo flag, created_at | V1 | ✅ |
| `student_profile` | 1:1 with user (PK = user_id). Self-reported answers and limits: weekly hours, study/rest days (CSV, Mon→Sun), max minutes/day, no-study-after, preferred time, session length, adherence 1–5, obstacles (≤ 2), typical energy 1–3, time zone, consent + consent_at, onboarding flag | V2 | ✅ |
| `goal` | title, horizon (TERM/MONTH/WEEK), importance 1–5, reason, parent_goal_id (SET NULL), archived | V2 | ✅ |
| `task` | goal_id (SET NULL), parent_task_id (CASCADE; steps of a split), title, type, due date, importance 1–5, estimate 5–6000 min, status TODO/DONE/SPLIT/ARCHIVED, first_step, if_then_cue, position, completed_at | V2 | ✅ |
| `plan_run` | one engine run = one plan version per user: version (unique per user), start date, horizon, verdict, `input_hash` (SHA-256 of everything that changes the plan, excluding the time of day), `summary_json` (day loads, feasibility checks/options, unscheduled work, ratios, limits used) | V3 | ✅ |
| `plan_block` | plan_run_id, plan_version, task_id (CASCADE; null for breaks), title snapshot, date, start/end, minutes, kind WORK/REVIEW/BREAK, status PLANNED/DONE/PARTIAL/MISSED/NOT_LOGGED, `reasons_json` (reason codes + parameters), position | V3 | ✅ |
| `check_in` | date, available_min, energy (1–3), focus (1–3) | V4 | planned |
| `session_log` | plan_block_id/task_id, planned_min, actual_min, done, reason (enum), logged_at, not_logged flag | V4 | planned |
| `adaptation_event` | plan_version_from/to, trigger, summary of moved/split/deferred with reason codes, accepted_at | V5 | planned |

Design note (V3): the original plan had only `plan_block` with a version column. `plan_run` was added because a stored plan must be shown exactly as generated — its verdict, options and day capacities — and the inputs (tasks, limits, today's date) keep changing after generation. Storing the summary avoids recomputing a different answer for an old plan, and `input_hash` makes generation idempotent and lets the UI say when a plan is out of date.

Invariants enforced in code and tests: split children sum to the parent estimate; a user can only reference their own rows; deleting a user deletes every row above (checked by row counts in `OwnershipAndAccountIntegrationTest` and `PlanIntegrationTest`).
