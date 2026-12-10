-- V2: student profile (self-reported assessment + limits), goals, tasks (with split steps).
CREATE TABLE student_profile (
    user_id              BIGINT PRIMARY KEY REFERENCES app_user (id) ON DELETE CASCADE,
    study_level          VARCHAR(40),
    fixed_commitments    VARCHAR(500),
    weekly_hours         INTEGER  CHECK (weekly_hours BETWEEN 0 AND 100),
    study_days           VARCHAR(80),          -- CSV of MONDAY..SUNDAY
    preferred_time       VARCHAR(16),          -- MORNING | AFTERNOON | EVENING
    session_length_min   INTEGER  CHECK (session_length_min BETWEEN 15 AND 180),
    max_minutes_per_day  INTEGER  CHECK (max_minutes_per_day BETWEEN 30 AND 960),
    rest_days            VARCHAR(80),          -- CSV of MONDAY..SUNDAY, never scheduled
    no_study_after       TIME,                 -- protected evenings
    plan_adherence       INTEGER  CHECK (plan_adherence BETWEEN 1 AND 5),
    obstacles            VARCHAR(100),         -- CSV, at most two
    typical_energy       INTEGER  CHECK (typical_energy BETWEEN 1 AND 3),
    timezone             VARCHAR(64) NOT NULL DEFAULT 'UTC',
    consent_data         BOOLEAN NOT NULL DEFAULT FALSE,
    consent_at           TIMESTAMPTZ,
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE goal (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT       NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    parent_goal_id BIGINT       REFERENCES goal (id) ON DELETE SET NULL,
    title          VARCHAR(200) NOT NULL,
    horizon        VARCHAR(10)  NOT NULL CHECK (horizon IN ('TERM', 'MONTH', 'WEEK')),
    importance     INTEGER      NOT NULL CHECK (importance BETWEEN 1 AND 5),
    reason         VARCHAR(300),
    archived       BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX goal_user_idx ON goal (user_id);

CREATE TABLE task (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT       NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    goal_id        BIGINT       REFERENCES goal (id) ON DELETE SET NULL,
    parent_task_id BIGINT       REFERENCES task (id) ON DELETE CASCADE,
    title          VARCHAR(200) NOT NULL,
    type           VARCHAR(20)  NOT NULL CHECK (type IN ('READING', 'WRITING', 'PROBLEM_SET', 'EXAM_PREP', 'REVIEW', 'OTHER')),
    due_date       DATE,
    importance     INTEGER      NOT NULL CHECK (importance BETWEEN 1 AND 5),
    estimate_min   INTEGER      NOT NULL CHECK (estimate_min BETWEEN 5 AND 6000),
    status         VARCHAR(10)  NOT NULL DEFAULT 'TODO' CHECK (status IN ('TODO', 'DONE', 'SPLIT', 'ARCHIVED')),
    first_step     VARCHAR(300),
    if_then_cue    VARCHAR(300),
    position       INTEGER      NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    completed_at   TIMESTAMPTZ
);
CREATE INDEX task_user_idx ON task (user_id);
CREATE INDEX task_parent_idx ON task (parent_task_id);
