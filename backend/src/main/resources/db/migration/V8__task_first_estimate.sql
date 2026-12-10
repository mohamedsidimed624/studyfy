-- V8: the estimate a task had before any time was logged against it, i.e. the student's forecast.
-- Estimate calibration and the weekly review compare logged time with this, so raising an estimate after running
-- over (which the plan suggests when an estimate is used up) doesn't hide that the first estimate was low.
-- Existing tasks start from their current estimate.
ALTER TABLE task ADD COLUMN first_estimate_min INTEGER;
UPDATE task SET first_estimate_min = estimate_min;
ALTER TABLE task ALTER COLUMN first_estimate_min SET NOT NULL;
ALTER TABLE task ADD CONSTRAINT task_first_estimate_range CHECK (first_estimate_min BETWEEN 5 AND 6000);
