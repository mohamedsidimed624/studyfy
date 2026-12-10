-- A plan is a versioned run of the engine for one user. Blocks belong to exactly one run.
-- summary_json holds the engine's day loads, feasibility, unscheduled work and the limits used,
-- so a stored plan can be shown exactly as it was generated (the engine is deterministic, the inputs are not).
CREATE TABLE plan_run (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id       BIGINT       NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    version       INTEGER      NOT NULL CHECK (version > 0),
    start_date    DATE         NOT NULL,
    horizon_days  INTEGER      NOT NULL CHECK (horizon_days BETWEEN 1 AND 28),
    verdict       VARCHAR(16)  NOT NULL CHECK (verdict IN ('ON_TRACK', 'TIGHT', 'OVERCOMMITTED')),
    input_hash    VARCHAR(64)  NOT NULL,
    summary_json  TEXT         NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT plan_run_user_version UNIQUE (user_id, version)
);

CREATE TABLE plan_block (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id       BIGINT       NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    plan_run_id   BIGINT       NOT NULL REFERENCES plan_run (id) ON DELETE CASCADE,
    plan_version  INTEGER      NOT NULL,
    task_id       BIGINT       REFERENCES task (id) ON DELETE CASCADE,  -- null for breaks
    title         VARCHAR(420) NOT NULL,
    block_date    DATE         NOT NULL,
    start_time    TIME         NOT NULL,
    end_time      TIME         NOT NULL,
    minutes       INTEGER      NOT NULL CHECK (minutes > 0),
    kind          VARCHAR(8)   NOT NULL CHECK (kind IN ('WORK', 'REVIEW', 'BREAK')),
    status        VARCHAR(12)  NOT NULL DEFAULT 'PLANNED'
                  CHECK (status IN ('PLANNED', 'DONE', 'PARTIAL', 'MISSED', 'NOT_LOGGED')),
    reasons_json  TEXT         NOT NULL,
    position      INTEGER      NOT NULL,
    CHECK (end_time > start_time)
);

CREATE INDEX plan_run_user_idx ON plan_run (user_id, version DESC);
CREATE INDEX plan_block_run_idx ON plan_block (plan_run_id, position);
CREATE INDEX plan_block_user_date_idx ON plan_block (user_id, block_date);
