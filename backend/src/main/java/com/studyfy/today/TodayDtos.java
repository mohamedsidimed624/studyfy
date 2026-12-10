package com.studyfy.today;

import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.DayStatus;
import com.studyfy.engine.PlanModel.TaskType;
import com.studyfy.plan.PlanDtos.ReasonView;
import com.studyfy.tracking.TrackingDtos.CheckInDto;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class TodayDtos {
    private TodayDtos() {}

    /**
     * One block of today's plan. Breaks have no task.
     *
     * @param firstStep on a task's first block today (until work on it is logged): the student's own first step,
     *                  or a suggested 10-minute one for a hard task
     * @param firstStepSuggested true when firstStep is Studyfy's suggestion, not the student's
     * @param lastBlockForTask no later block for this task in the plan: logging it may finish the task
     * @param suggestSplit the task is big, or felt too big: offer "Split into steps"
     */
    public record TodayItem(long blockId, Long taskId, String title, LocalTime start, LocalTime end, int minutes,
            BlockKind kind, String status, TaskType taskType, LocalDate due, String firstStep,
            boolean firstStepSuggested, boolean hard, boolean canSplit, boolean suggestSplit,
            boolean lastBlockForTask, String ifThenCue, Integer actualMin, String missReason,
            List<ReasonView> reasons) {}

    /** Work logged today on a block from an earlier version of the plan. */
    public record EarlierLog(String title, String outcome, int plannedMin, int actualMin) {}

    /**
     * @param items today's plan in time order: at most {@link TodayService#MAX_ITEMS} work blocks, with the breaks
     *              between them
     * @param later further work blocks for today, kept collapsed and opt-in
     * @param plannedMin today's planned work, including blocks logged on an earlier version of the plan
     * @param enough done ≥ 90% of today's planned minutes, or every planned block is done
     * @param planCoversToday false when there is no plan or it was made for other days
     */
    public record TodayView(LocalDate date, LocalTime now, DayStatus dayStatus, CheckInDto checkIn,
            List<TodayItem> items, List<TodayItem> later, List<EarlierLog> doneEarlier, int plannedMin, int doneMin,
            boolean enough, boolean hasPlan, boolean planCoversToday, boolean stale, Integer planVersion,
            LocalTime noStudyAfter) {}
}
