-- Phase 5.7: simulated time for labelled demo accounts (app_user.is_demo), for the demo video and the judge
-- sandbox. Real accounts always run on real time; the offset is ignored for them.
ALTER TABLE student_profile ADD COLUMN clock_offset_min INTEGER NOT NULL DEFAULT 0
    CHECK (clock_offset_min BETWEEN 0 AND 20160);
