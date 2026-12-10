-- Phase 5: daily check-ins, session logs, replan proposals and adaptation events.

-- A plan run is either the ACTIVE plan (one numbered version per user) or a PROPOSED replan waiting for the
-- student's decision (at most one per user). Proposals become active only when accepted.
ALTER TABLE plan_run ADD COLUMN state VARCHAR(10) NOT NULL DEFAULT 'ACTIVE' CHECK (state IN ('ACTIVE', 'PROPOSED'));
ALTER TABLE plan_run ADD COLUMN based_on_version INTEGER;
ALTER TABLE plan_run ADD COLUMN proposal_changes_json TEXT;
ALTER TABLE plan_run DROP CONSTRAINT plan_run_user_version;
CREATE UNIQUE INDEX plan_run_active_version ON plan_run (user_id, version) WHERE state = 'ACTIVE';
CREATE UNIQUE INDEX plan_run_one_proposal ON plan_run (user_id) WHERE state = 'PROPOSED';

CREATE TABLE check_in (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT      NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    day            DATE        NOT NULL,
    available_min  INTEGER     CHECK (available_min BETWEEN 0 AND 960),
    energy         INTEGER     CHECK (energy BETWEEN 1 AND 3),
    focus          INTEGER     CHECK (focus BETWEEN 1 AND 3),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT check_in_user_day UNIQUE (user_id, day)
);

-- One log per plan block. task_type and the planned minutes are copied so calibration history survives
-- a task being deleted.
CREATE TABLE session_log (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT      NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    plan_block_id  BIGINT      REFERENCES plan_block (id) ON DELETE SET NULL,
    task_id        BIGINT      REFERENCES task (id) ON DELETE SET NULL,
    task_type      VARCHAR(20) NOT NULL,
    day            DATE        NOT NULL,
    planned_min    INTEGER     NOT NULL CHECK (planned_min >= 0),
    actual_min     INTEGER     NOT NULL CHECK (actual_min BETWEEN 0 AND 960),
    outcome        VARCHAR(10) NOT NULL CHECK (outcome IN ('DONE', 'PARTIAL', 'MISSED')),
    reason         VARCHAR(20) CHECK (reason IN ('TOO_BIG', 'LOW_ENERGY', 'UNEXPECTED', 'AVOIDED', 'RAN_OUT_OF_TIME')),
    logged_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX session_log_block_idx ON session_log (plan_block_id) WHERE plan_block_id IS NOT NULL;
CREATE INDEX session_log_user_day_idx ON session_log (user_id, day);
CREATE INDEX session_log_task_idx ON session_log (task_id);

CREATE TABLE adaptation_event (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id       BIGINT       NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    from_version  INTEGER      NOT NULL,
    to_version    INTEGER,
    decision      VARCHAR(10)  NOT NULL CHECK (decision IN ('ACCEPTED', 'REJECTED')),
    triggers      VARCHAR(200) NOT NULL,
    changes_json  TEXT         NOT NULL,
    -- the inputs the decision was about: a declined replan is not offered again until something changes
    input_hash    VARCHAR(64)  NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX adaptation_event_user_idx ON adaptation_event (user_id, created_at);
