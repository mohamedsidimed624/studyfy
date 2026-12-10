package com.studyfy.plan;

import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.DayLoad;
import com.studyfy.engine.PlanModel.DeadlineCheck;
import com.studyfy.engine.PlanModel.Option;
import com.studyfy.engine.PlanModel.ReasonCode;
import com.studyfy.engine.PlanModel.TaskType;
import com.studyfy.engine.PlanModel.Unscheduled;
import com.studyfy.engine.PlanModel.Verdict;
import com.studyfy.engine.PlanModel.Window;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

public final class PlanDtos {
    private PlanDtos() {}

    public record ReasonView(ReasonCode code, String text) {}

    public record BlockView(long id, Long taskId, String title, LocalDate date, LocalTime start, LocalTime end,
            int minutes, BlockKind kind, String status, List<ReasonView> reasons) {}

    public record UnscheduledView(long taskId, String title, int minutes, ReasonCode reason, String text) {}

    /** The limits the plan was built with, so the UI can draw protected time exactly as the engine saw it. */
    public record LimitsView(List<DayOfWeek> studyDays, List<DayOfWeek> restDays, int weeklyMinutes,
            int maxMinutesPerDay, int sessionLengthMin, Window preferredWindow, LocalTime noStudyAfter) {}

    /** Stored with each plan run (summary_json). */
    public record Summary(int requiredMin, int availableMin, List<DeadlineCheck> checks, List<Option> options,
            List<DayLoad> days, List<Unscheduled> unscheduled, Map<TaskType, Double> ratios, LimitsView limits) {}

    public record PlanView(int version, Instant generatedAt, LocalDate startDate, int horizonDays, Verdict verdict,
            int requiredMin, int availableMin, List<DeadlineCheck> checks, List<Option> options, List<DayLoad> days,
            List<BlockView> blocks, List<UnscheduledView> unscheduled, Map<TaskType, Double> ratios,
            LimitsView limits) {}

    /** plan is null until the first plan is made; stale means tasks, limits or the date changed since. */
    public record PlanEnvelope(PlanView plan, boolean stale) {}
}
