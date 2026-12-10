package com.studyfy.engine;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Inputs and outputs of the planning engine. Pure Java: no framework types, no clock, no I/O.
 * All durations are minutes. Every scheduled minute is a multiple of {@link #GRAIN}.
 */
public final class PlanModel {
    private PlanModel() {}

    public static final int GRAIN = 5;

    public enum TaskType { READING, WRITING, PROBLEM_SET, EXAM_PREP, REVIEW, OTHER }

    public enum Window { MORNING, AFTERNOON, EVENING }

    public enum Verdict { ON_TRACK, TIGHT, OVERCOMMITTED }

    public enum BlockKind { WORK, REVIEW, BREAK }

    /** Why a day has no study capacity. */
    public enum DayStatus { STUDY, REST_DAY, NOT_A_STUDY_DAY, NO_TIME_TODAY }

    /** Reason codes stored with every decision; {@link Explainer} turns them into text. */
    public enum ReasonCode {
        DUE_DATE, OVERDUE, STEADY_PACE, HIGH_IMPORTANCE, CALIBRATED_ESTIMATE, SESSION_LENGTH, WITHIN_DAILY_LIMIT,
        PREFERRED_WINDOW, SHIFTED_FOR_PROTECTED_EVENING, LIGHTER_LOAD_DAY, LOW_ENERGY_DAY, SPACED_REVIEW,
        BREAK_BETWEEN_BLOCKS, OVER_CAPACITY, NO_ROOM_THIS_WEEK,
        // adaptation (Phase 5)
        SHORTER_BLOCKS_AFTER_TOO_BIG, STARTER_STEP, RESCHEDULED_AFTER_MISS, NOT_LOGGED_RETURNED, TASK_FINISHED,
        MOVED_OFF_LIGHTER_DAY,
        /** An open task whose logged time has reached its (calibrated) estimate: no time is invented for it. */
        ESTIMATE_USED_UP
    }

    public enum OptionType { DEFER_LOWER_IMPORTANCE, REDUCE_SCOPE, USE_SPARE_DAY, ASK_FOR_EXTENSION, KEEP_AS_IS }

    /**
     * A schedulable unit (an open task or an open step of a split task).
     *
     * @param doneMin minutes already logged against it (actual time)
     * @param maxBlockMin per-task block limit set by adaptation (the student said it felt too big); null = none
     * @param starter start with a short first-step block (the student found it hard to start)
     * @param rescheduled an earlier block for it didn't happen and its work is being placed again
     * @param reestimated the student changed the estimate after starting the work: the new estimate already reflects
     *                    what they learned, so it is planned as given (no calibration ratio on top)
     */
    public record EngineTask(long id, String title, TaskType type, LocalDate due, int importance, int estimateMin,
            int doneMin, Integer maxBlockMin, boolean starter, boolean rescheduled, boolean reestimated) {

        public EngineTask(long id, String title, TaskType type, LocalDate due, int importance, int estimateMin,
                int doneMin) {
            this(id, title, type, due, importance, estimateMin, doneMin, null, false, false, false);
        }

        public EngineTask(long id, String title, TaskType type, LocalDate due, int importance, int estimateMin,
                int doneMin, boolean reestimated) {
            this(id, title, type, due, importance, estimateMin, doneMin, null, false, false, reestimated);
        }
    }

    /**
     * The student's self-reported limits. Empty {@code studyDays} means "any day that is not a rest day".
     *
     * @param noStudyAfter protected evenings; null when not set
     * @param tooBigObstacle the student reports tasks feel too big → shorter blocks
     * @param overcommitObstacle the student reports overcommitting → stricter "tight" threshold
     */
    public record Limits(Set<DayOfWeek> studyDays, Set<DayOfWeek> restDays, int weeklyMinutes, int maxMinutesPerDay,
            int sessionLengthMin, Window preferredWindow, LocalTime noStudyAfter, boolean tooBigObstacle,
            boolean overcommitObstacle) {

        public static Limits defaults() {
            return new Limits(Set.of(), Set.of(), 600, 240, 50, Window.AFTERNOON, null, false, false);
        }
    }

    /**
     * What the student said about one day (check-in) and what is already done that day.
     *
     * @param availableMin time available today from the check-in, or null to use the profile
     * @param energy self-reported 1 (low) .. 3 (high), or null
     * @param completedMin minutes already completed today (reduces what is left to plan)
     */
    public record DayState(Integer availableMin, Integer energy, int completedMin) {}

    public record CalibrationSample(TaskType type, int estimateMin, int actualMin) {}

    /**
     * @param reliability observed share of planned minutes the student usually completes, clamped to [0.7, 1.0]
     */
    /**
     * @param notBefore on the start day, nothing is planned before this time (the current time); null = whole day
     */
    public record PlanRequest(LocalDate start, int horizonDays, Limits limits, List<EngineTask> tasks,
            List<CalibrationSample> history, Map<LocalDate, DayState> dayStates, double reliability,
            LocalTime notBefore) {}

    public record Reason(ReasonCode code, Map<String, String> params) {
        public static Reason of(ReasonCode code) {
            return new Reason(code, Map.of());
        }

        public static Reason of(ReasonCode code, String k, Object v) {
            return new Reason(code, Map.of(k, String.valueOf(v)));
        }

        public static Reason of(ReasonCode code, String k1, Object v1, String k2, Object v2) {
            return new Reason(code, Map.of(k1, String.valueOf(v1), k2, String.valueOf(v2)));
        }
    }

    /** taskId is null for breaks. */
    public record PlannedBlock(Long taskId, String title, LocalDate date, LocalTime start, LocalTime end, int minutes,
            BlockKind kind, List<Reason> reasons) {}

    public record DayLoad(LocalDate date, int capacityMin, int plannedMin, DayStatus status, boolean lowEnergy) {}

    public record DeadlineCheck(LocalDate due, int requiredMin, int availableMin, List<Long> taskIds, Verdict verdict) {}

    public record Option(OptionType type, String text, List<Long> taskIds, int minutesFreed) {}

    public record Feasibility(Verdict verdict, int requiredMin, int availableMin, List<DeadlineCheck> checks,
            List<Option> options) {}

    public record Unscheduled(long taskId, String title, int minutes, ReasonCode reason) {}

    public record PlanResult(List<PlannedBlock> blocks, List<DayLoad> days, Feasibility feasibility,
            List<Unscheduled> unscheduled, Map<TaskType, Double> ratios) {}
}
