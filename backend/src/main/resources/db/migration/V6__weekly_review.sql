-- V6: weekly review (P1, tasks 6.2-6.3).
--
-- 1. Each plan version records the moment (student's local time) from which it applied. A replan replaces
--    the plan from that moment on, so "what was planned" for a past time slot is the block of the version
--    that applied then. Existing rows get the start of their first day.
-- 2. The student's answer to a weekly-review suggestion. A suggestion is never applied without ACCEPTED,
--    and KEPT means the student chose to keep their current setting.

ALTER TABLE plan_run ADD COLUMN planned_from TIMESTAMP;
UPDATE plan_run SET planned_from = start_date::timestamp;
ALTER TABLE plan_run ALTER COLUMN planned_from SET NOT NULL;

CREATE TABLE review_decision (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    kind        VARCHAR(20) NOT NULL CHECK (kind IN ('SESSION_LENGTH', 'PREFERRED_TIME', 'WEEKLY_HOURS')),
    from_value  VARCHAR(20),
    to_value    VARCHAR(20) NOT NULL,
    decision    VARCHAR(10) NOT NULL CHECK (decision IN ('ACCEPTED', 'KEPT')),
    decided_on  DATE        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX review_decision_user_idx ON review_decision (user_id, id);
