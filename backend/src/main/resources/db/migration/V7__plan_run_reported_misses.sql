-- V7: how many "didn't happen / partly done" logs a plan version already took into account.
-- A replan preview says "you told Studyfy a block didn't go as planned" only when this number has gone up
-- since the current plan, never because of older reports the current plan already handled.
-- NULL for versions made before this column existed (the preview then falls back to reading block reasons).
ALTER TABLE plan_run ADD COLUMN reported_misses INTEGER CHECK (reported_misses >= 0);
