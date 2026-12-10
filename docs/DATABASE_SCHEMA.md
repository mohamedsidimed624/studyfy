# Studyfy — Database Schema

Engine: PostgreSQL 16. Migrations: `backend/src/main/resources/db/migration/V*__*.sql` (Flyway; Hibernate runs with `ddl-auto=validate`, so the entities must match). Conventions: `bigint` identity PKs, plain-ID foreign keys (no JPA relationships), `timestamptz` for instants, `date`/`time` for plan data, `INTEGER` for numbers, `ON DELETE CASCADE` from `app_user` so deleting an account removes everything. A table is ✅ when its migration exists and is applied in the integration tests.

| Table | Purpose | Migration | Status |
|---|---|---|---|
| `app_user` | email (unique, lower-cased), BCrypt hash, display name, `is_demo` (labelled demo account), created_at | V1 | ✅ |
| `student_profile` | 1:1 with user (PK = user_id). Self-reported answers and limits: weekly hours, study/rest days (CSV, Mon→Sun), max minutes/day, no-study-after, preferred time, session length, adherence 1–5, obstacles (≤ 2), typical energy 1–3, time zone, consent + consent_at, onboarding flag. V5: `clock_offset_min` (0–20160; simulated time, used only for demo accounts) | V2, V5 | ✅ |
| `goal` | title, horizon (TERM/MONTH/WEEK), importance 1–5, reason, parent_goal_id (SET NULL), archived | V2 | ✅ |
| `task` | goal_id (SET NULL), parent_task_id (CASCADE; steps of a split), title, type, due date, importance 1–5, estimate 5–6000 min, status TODO/DONE/SPLIT/ARCHIVED, first_step, if_then_cue, position, completed_at. V8: `first_estimate_min` (the estimate before any time was logged; it follows the estimate until then, and stays fixed after) | V2, V8 | ✅ |
| `plan_run` | one engine run = one plan version per user. V4: `state` ACTIVE/PROPOSED, `based_on_version`, `proposal_changes_json`; partial unique indexes: one ACTIVE run per (user, version), at most one PROPOSED run per user. V6: `planned_from` (student-local moment the version starts to apply). V7: `reported_misses` ("didn't happen / partly done" logs it already handled; null for older rows). Fields: version, start date, horizon, verdict, `input_hash` (SHA-256 of everything that changes the plan, excluding the time of day and progress), `summary_json` (day loads, feasibility checks/options, unscheduled work, ratios, limits used) | V3, V4, V6, V7 | ✅ |
| `plan_block` | plan_run_id, plan_version, task_id (CASCADE; null for breaks), title snapshot, date, start/end, minutes, kind WORK/REVIEW/BREAK, status PLANNED/DONE/PARTIAL/MISSED/NOT_LOGGED, `reasons_json` (reason codes + parameters), position | V3 | ✅ |
| `check_in` | day (unique per user), available_min 0–960, energy 1–3, focus 1–3 (each nullable: every tap is optional), updated_at | V4 | ✅ |
| `session_log` | plan_block_id (SET NULL; unique when set — one log per block), task_id (SET NULL), task_type and planned_min copied (calibration survives task deletion), day, actual_min 0–960, outcome DONE/PARTIAL/MISSED, reason TOO_BIG/LOW_ENERGY/UNEXPECTED/AVOIDED/RAN_OUT_OF_TIME (nullable), logged_at. "Not logged" is **not stored**: it is derived for blocks that ended without a log | V4 | ✅ |
| `review_decision` | The student's answer to a weekly-review suggestion: kind SESSION_LENGTH/PREFERRED_TIME/WEEKLY_HOURS, from_value, to_value, decision ACCEPTED/KEPT, decided_on (student-local date; no new suggestion for 7 days after it), created_at | V6 | ✅ |
| `adaptation_event` | from_version, to_version (null when rejected), decision ACCEPTED/REJECTED, triggers (CSV), changes_json (the explained diff), input_hash (a rejected replan is not re-offered for the same inputs), created_at | V4 | ✅ |

Design note (V3): the original plan had only `plan_block` with a version column. `plan_run` was added because a stored plan must be shown exactly as generated — its verdict, options and day capacities — and the inputs (tasks, limits, today's date) keep changing after generation. Storing the summary avoids recomputing a different answer for an old plan, and `input_hash` makes generation idempotent and lets the UI say when a plan is out of date.

Design note (V4): a replan **preview** is stored as a PROPOSED `plan_run` beside the active one, so "apply" can promote exactly what the student saw (and refuse with `PREVIEW_OUTDATED` if the inputs moved on). Accepted runs stay as ACTIVE history; the current plan is the highest ACTIVE version. Logs are only accepted for blocks of the current plan.

Design note (V6): a replan replaces the plan from a moment, not from a day, so the review needs to know which version applied when. `planned_from` gives that: "what was planned" for a past time slot is the block of the version in force then; logged blocks always count, from whichever version they came. Existing rows were backfilled with the start of their first day.

Design note (V7): replan previews used to infer "you reported a miss" from block reasons, which also matched older misses the current plan had already handled. Storing the count on each version makes the trigger exact.

Invariants enforced in code and tests: split children sum to the parent estimate; a user can only reference their own rows; deleting a user deletes every row above (checked by row counts in `OwnershipAndAccountIntegrationTest`, `PlanIntegrationTest` and `TrackingIntegrationTest`).

Design note (V8): calibration compared logged time with a task's current estimate, so raising an estimate after running over made the history say the estimate had been right. The first estimate is now kept separately and is what calibration and the weekly review compare with. Found by the synthetic simulation ([SIMULATION.md](SIMULATION.md)).
