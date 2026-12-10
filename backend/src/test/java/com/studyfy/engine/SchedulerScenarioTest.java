package com.studyfy.engine;

import static com.studyfy.engine.EngineFixtures.MON;
import static com.studyfy.engine.EngineFixtures.limits;
import static com.studyfy.engine.EngineFixtures.request;
import static com.studyfy.engine.EngineFixtures.task;
import static org.assertj.core.api.Assertions.assertThat;

import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.CalibrationSample;
import com.studyfy.engine.PlanModel.DayState;
import com.studyfy.engine.PlanModel.Limits;
import com.studyfy.engine.PlanModel.OptionType;
import com.studyfy.engine.PlanModel.PlanResult;
import com.studyfy.engine.PlanModel.PlannedBlock;
import com.studyfy.engine.PlanModel.ReasonCode;
import com.studyfy.engine.PlanModel.TaskType;
import com.studyfy.engine.PlanModel.Verdict;
import com.studyfy.engine.PlanModel.Window;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class SchedulerScenarioTest {

    private static int workMinutes(PlanResult r, long taskId) {
        return r.blocks().stream().filter(b -> b.kind() == BlockKind.WORK && Long.valueOf(taskId).equals(b.taskId()))
                .mapToInt(PlannedBlock::minutes).sum();
    }

    private static boolean hasReason(PlannedBlock b, ReasonCode code) {
        return b.reasons().stream().anyMatch(r -> r.code() == code);
    }

    @Test
    void anOpenTaskWhoseEstimateIsUsedUpGetsNoTimeButIsListed() {
        var used = new PlanModel.EngineTask(1, "Problem set", TaskType.PROBLEM_SET, MON.plusDays(4), 3, 60, 60);
        var other = task(2, TaskType.READING, MON.plusDays(4), 3, 60);
        PlanResult r = Scheduler.plan(request(limits(), List.of(used, other)));
        assertThat(r.blocks()).noneMatch(b -> Long.valueOf(1).equals(b.taskId()));
        assertThat(r.unscheduled()).singleElement().satisfies(u -> {
            assertThat(u.taskId()).isEqualTo(1L);
            assertThat(u.minutes()).isZero();
            assertThat(u.reason()).isEqualTo(ReasonCode.ESTIMATE_USED_UP);
        });
        assertThat(Explainer.text(PlanModel.Reason.of(ReasonCode.ESTIMATE_USED_UP))).contains("What matters");
        assertThat(r.feasibility().verdict()).isEqualTo(Verdict.ON_TRACK);

        // the same holds when the student's history makes the expected time shorter than the estimate
        var calibrated = new PlanModel.EngineTask(1, "Problem set", TaskType.PROBLEM_SET, MON.plusDays(4), 3, 100, 80);
        List<CalibrationSample> fast = List.of(new CalibrationSample(TaskType.PROBLEM_SET, 100, 60),
                new CalibrationSample(TaskType.PROBLEM_SET, 100, 60), new CalibrationSample(TaskType.PROBLEM_SET, 100, 60),
                new CalibrationSample(TaskType.PROBLEM_SET, 100, 60), new CalibrationSample(TaskType.PROBLEM_SET, 100, 60),
                new CalibrationSample(TaskType.PROBLEM_SET, 100, 60));
        PlanResult r2 = Scheduler.plan(request(limits(), List.of(calibrated), fast, Map.of(), null));
        assertThat(r2.blocks()).isEmpty();
        assertThat(r2.unscheduled()).extracting(u -> u.reason()).containsExactly(ReasonCode.ESTIMATE_USED_UP);
    }

    @Test
    void aTaskReestimatedAfterStartingIsPlannedAtItsNewEstimate() {
        // history says problem sets take 1.5x; the student already raised this one's estimate after running over
        List<CalibrationSample> slow = List.of(new CalibrationSample(TaskType.PROBLEM_SET, 60, 90),
                new CalibrationSample(TaskType.PROBLEM_SET, 60, 90), new CalibrationSample(TaskType.PROBLEM_SET, 60, 90));
        var fresh = new PlanModel.EngineTask(1, "Fresh set", TaskType.PROBLEM_SET, MON.plusDays(4), 3, 60, 0);
        var raised = new PlanModel.EngineTask(2, "Raised set", TaskType.PROBLEM_SET, MON.plusDays(4), 3, 90, 60, true);
        PlanResult r = Scheduler.plan(request(limits(), List.of(fresh, raised), slow, Map.of(), null));
        int freshMin = r.blocks().stream().filter(b -> Long.valueOf(1).equals(b.taskId())).mapToInt(PlannedBlock::minutes).sum();
        int raisedMin = r.blocks().stream().filter(b -> Long.valueOf(2).equals(b.taskId())).mapToInt(PlannedBlock::minutes).sum();
        assertThat(freshMin).as("a new forecast is calibrated: 60 x 1.25").isEqualTo(75);
        assertThat(raisedMin).as("a raised estimate is taken as given: 90 - 60 logged").isEqualTo(30);
    }

    @Test
    void feasibleWeekSchedulesEverythingOnTrack() {
        var r = Scheduler.plan(request(limits(), List.of(
                task(1, TaskType.PROBLEM_SET, MON.plusDays(4), 4, 120),
                task(2, TaskType.READING, MON.plusDays(3), 3, 90))));
        assertThat(r.feasibility().verdict()).isEqualTo(Verdict.ON_TRACK);
        assertThat(r.feasibility().options()).isEmpty();
        assertThat(r.unscheduled()).isEmpty();
        assertThat(workMinutes(r, 1)).isEqualTo(120);
        assertThat(workMinutes(r, 2)).isEqualTo(90);
    }

    @Test
    void overcommittedWeekIsReportedNotSqueezedIn() {
        var l = limits(600, 120); // ~100 min/day
        var r = Scheduler.plan(request(l, List.of(
                task(1, TaskType.WRITING, MON.plusDays(1), 5, 300),
                task(2, TaskType.READING, MON.plusDays(1), 2, 200))));
        assertThat(r.feasibility().verdict()).isEqualTo(Verdict.OVERCOMMITTED);
        assertThat(r.feasibility().options().size()).isGreaterThanOrEqualTo(2);
        assertThat(r.feasibility().options()).extracting(o -> o.type())
                .contains(OptionType.DEFER_LOWER_IMPORTANCE, OptionType.ASK_FOR_EXTENSION);
        assertThat(r.unscheduled()).isNotEmpty();
        assertThat(r.unscheduled()).allMatch(u -> u.reason() == ReasonCode.OVER_CAPACITY);
        r.days().forEach(d -> assertThat(d.plannedMin()).isLessThanOrEqualTo(d.capacityMin()));
        // deferral offers only the lower-priority task, never the most important one
        var defer = r.feasibility().options().get(0);
        assertThat(defer.type()).isEqualTo(OptionType.DEFER_LOWER_IMPORTANCE);
        assertThat(defer.taskIds()).containsExactly(2L);
        assertThat(defer.minutesFreed()).isEqualTo(200);
        assertThat(defer.text()).contains("2/5").doesNotContain("least important");
    }

    @Test
    void aLoneOrEquallyImportantCrunchIsNeverOfferedAsADeferral() {
        var l = limits(600, 120);
        var lone = Scheduler.plan(request(l, List.of(task(1, TaskType.EXAM_PREP, MON.plusDays(1), 5, 600))));
        assertThat(lone.feasibility().verdict()).isEqualTo(Verdict.OVERCOMMITTED);
        assertThat(lone.feasibility().options()).extracting(o -> o.type())
                .doesNotContain(OptionType.DEFER_LOWER_IMPORTANCE)
                .contains(OptionType.REDUCE_SCOPE, OptionType.ASK_FOR_EXTENSION);

        var equal = Scheduler.plan(request(l, List.of(
                task(1, TaskType.WRITING, MON.plusDays(1), 3, 300),
                task(2, TaskType.READING, MON.plusDays(1), 3, 300))));
        assertThat(equal.feasibility().verdict()).isEqualTo(Verdict.OVERCOMMITTED);
        assertThat(equal.feasibility().options()).extracting(o -> o.type())
                .doesNotContain(OptionType.DEFER_LOWER_IMPORTANCE);
        assertThat(equal.feasibility().options()).hasSizeGreaterThanOrEqualTo(2);
    }

    @Test
    void nothingIsPlacedOnRestDays() {
        var r = Scheduler.plan(request(limits(), List.of(task(1, TaskType.READING, MON.plusDays(6), 3, 600))));
        assertThat(r.blocks()).noneMatch(b -> b.date().getDayOfWeek() == DayOfWeek.SUNDAY);
    }

    @Test
    void protectedEveningIsRespected() {
        Limits l = new Limits(Set.of(), Set.of(), 1200, 240, 50, Window.EVENING, LocalTime.of(19, 0), false, false);
        var r = Scheduler.plan(request(l, List.of(task(1, TaskType.WRITING, MON.plusDays(5), 3, 500))));
        assertThat(r.blocks()).allMatch(b -> !b.end().isAfter(LocalTime.of(19, 0)));
        // blocks moved earlier than the preferred 18:00 start say why; blocks that fit unchanged do not claim a shift
        assertThat(r.blocks()).filteredOn(b -> b.kind() == BlockKind.WORK && b.start().isBefore(LocalTime.of(18, 0)))
                .isNotEmpty()
                .allMatch(b -> hasReason(b, ReasonCode.SHIFTED_FOR_PROTECTED_EVENING));
    }

    @Test
    void workIsNeverPlacedAfterItsDueDate() {
        var r = Scheduler.plan(request(limits(), List.of(task(1, TaskType.WRITING, MON.plusDays(2), 3, 200))));
        assertThat(r.blocks()).filteredOn(b -> b.kind() != BlockKind.BREAK)
                .allMatch(b -> !b.date().isAfter(MON.plusDays(2)));
    }

    @Test
    void farDeadlineGetsOnlyASteadyShare() {
        // 20 h due in 28 days → about a quarter this week, not the whole week
        var r = Scheduler.plan(request(limits(), List.of(task(1, TaskType.WRITING, MON.plusDays(27), 4, 1200))));
        int planned = workMinutes(r, 1);
        assertThat(planned).isBetween(290, 310);
        assertThat(r.blocks()).filteredOn(b -> b.kind() == BlockKind.WORK)
                .allMatch(b -> hasReason(b, ReasonCode.STEADY_PACE));
        assertThat(r.feasibility().verdict()).isEqualTo(Verdict.ON_TRACK);
    }

    @Test
    void undatedWorkIsPacedToo() {
        var r = Scheduler.plan(request(limits(), List.of(task(1, TaskType.OTHER, null, 2, 600))));
        assertThat(workMinutes(r, 1)).isEqualTo(300);
    }

    @Test
    void calibrationEnlargesBlocksAndSaysWhy() {
        var history = new ArrayList<CalibrationSample>();
        for (int i = 0; i < 10; i++) history.add(new CalibrationSample(TaskType.READING, 60, 90));
        var r = Scheduler.plan(request(limits(), List.of(task(1, TaskType.READING, MON.plusDays(4), 3, 100)), history,
                Map.of(), null));
        assertThat(workMinutes(r, 1)).isGreaterThan(130);
        assertThat(r.blocks()).filteredOn(b -> b.kind() == BlockKind.WORK)
                .allMatch(b -> hasReason(b, ReasonCode.CALIBRATED_ESTIMATE));
    }

    @Test
    void tooBigObstacleKeepsBlocksShort() {
        Limits l = new Limits(Set.of(), Set.of(), 1200, 240, 90, Window.MORNING, null, true, false);
        var r = Scheduler.plan(request(l, List.of(task(1, TaskType.WRITING, MON.plusDays(4), 3, 400))));
        assertThat(r.blocks()).filteredOn(b -> b.kind() == BlockKind.WORK).allMatch(b -> b.minutes() <= 45);
    }

    @Test
    void sessionLengthIsRespected() {
        var r = Scheduler.plan(request(limits(), List.of(task(1, TaskType.WRITING, MON.plusDays(4), 3, 400))));
        assertThat(r.blocks()).filteredOn(b -> b.kind() == BlockKind.WORK).allMatch(b -> b.minutes() <= 50);
    }

    @Test
    void breaksSeparateBlocksAndNothingOverlaps() {
        var r = Scheduler.plan(request(limits(), List.of(
                task(1, TaskType.WRITING, MON.plusDays(1), 3, 150), task(2, TaskType.READING, MON.plusDays(1), 3, 100))));
        var monday = r.blocks().stream().filter(b -> b.date().equals(MON)).toList();
        assertThat(monday).anyMatch(b -> b.kind() == BlockKind.BREAK);
        for (int i = 1; i < monday.size(); i++) {
            assertThat(monday.get(i).start()).isEqualTo(monday.get(i - 1).end());
        }
        for (int i = 1; i < monday.size(); i++) {
            if (monday.get(i - 1).kind() != BlockKind.BREAK) assertThat(monday.get(i).kind()).isEqualTo(BlockKind.BREAK);
        }
    }

    @Test
    void examPrepGetsASpacedReview() {
        var r = Scheduler.plan(request(limits(), List.of(task(1, TaskType.EXAM_PREP, MON.plusDays(5), 4, 100))));
        assertThat(r.blocks()).anyMatch(b -> b.kind() == BlockKind.REVIEW && hasReason(b, ReasonCode.SPACED_REVIEW));
    }

    @Test
    void overdueWorkComesFirstWithExtensionOption() {
        var r = Scheduler.plan(request(limits(600, 120), List.of(task(1, TaskType.WRITING, MON.minusDays(2), 4, 300))));
        assertThat(r.blocks()).filteredOn(b -> b.kind() == BlockKind.WORK)
                .allMatch(b -> b.date().equals(MON) && hasReason(b, ReasonCode.OVERDUE));
        assertThat(r.feasibility().verdict()).isEqualTo(Verdict.OVERCOMMITTED);
        assertThat(r.feasibility().options()).anyMatch(o -> o.type() == OptionType.ASK_FOR_EXTENSION);
    }

    @Test
    void nothingIsPlannedBeforeTheCurrentTimeToday() {
        var r = Scheduler.plan(request(limits(), List.of(task(1, TaskType.WRITING, MON.plusDays(3), 3, 300)), List.of(),
                Map.of(), LocalTime.of(16, 2)));
        assertThat(r.blocks()).filteredOn(b -> b.date().equals(MON))
                .allMatch(b -> !b.start().isBefore(LocalTime.of(16, 5)));
    }

    @Test
    void lowEnergyDayIsLighterAndExplained() {
        var states = Map.of(MON, new DayState(null, 1, 0));
        var normal = Scheduler.plan(request(limits(), List.of(task(1, TaskType.WRITING, MON.plusDays(5), 3, 900))));
        var low = Scheduler.plan(request(limits(), List.of(task(1, TaskType.WRITING, MON.plusDays(5), 3, 900)),
                List.of(), states, null));
        assertThat(low.days().get(0).capacityMin()).isLessThan(normal.days().get(0).capacityMin());
        assertThat(low.blocks()).filteredOn(b -> b.date().equals(MON) && b.kind() == BlockKind.WORK)
                .allMatch(b -> hasReason(b, ReasonCode.LOW_ENERGY_DAY));
    }

    @Test
    void overcommitterGetsStricterTightThreshold() {
        var tasks = List.of(task(1, TaskType.WRITING, MON.plusDays(4), 3, 640)); // 640 of 750 (Mon–Fri) ≈ 0.853
        Limits normal = limits();
        Limits strict = new Limits(Set.of(), Set.of(DayOfWeek.SUNDAY), 900, 180, 50, Window.MORNING, null, false, true);
        assertThat(Scheduler.plan(request(normal, tasks)).feasibility().verdict()).isEqualTo(Verdict.TIGHT);
        var tasks2 = List.of(task(1, TaskType.WRITING, MON.plusDays(4), 3, 600)); // 0.80
        assertThat(Scheduler.plan(request(normal, tasks2)).feasibility().verdict()).isEqualTo(Verdict.ON_TRACK);
        assertThat(Scheduler.plan(request(strict, tasks2)).feasibility().verdict()).isEqualTo(Verdict.TIGHT);
    }

    @Test
    void tightPlanOffersKeepingIt() {
        var r = Scheduler.plan(request(limits(), List.of(task(1, TaskType.WRITING, MON.plusDays(4), 3, 660)))); // 0.88
        assertThat(r.feasibility().verdict()).isEqualTo(Verdict.TIGHT);
        assertThat(r.feasibility().options()).anyMatch(o -> o.type() == OptionType.KEEP_AS_IS);
        assertThat(r.unscheduled()).isEmpty();
    }

    @Test
    void spareNonRestDayIsOfferedButRestDaysNever() {
        Limits l = new Limits(Set.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY), Set.of(DayOfWeek.SUNDAY), 300, 120, 50,
                Window.MORNING, null, false, false);
        var r = Scheduler.plan(request(l, List.of(task(1, TaskType.WRITING, MON.plusDays(5), 3, 600))));
        assertThat(r.feasibility().options()).anyMatch(o -> o.type() == OptionType.USE_SPARE_DAY);
        assertThat(r.feasibility().options()).noneMatch(o -> o.text().contains("Sun"));
    }

    @Test
    void doneMinutesReduceWhatIsLeft() {
        var t = new PlanModel.EngineTask(1, "Essay", TaskType.WRITING, MON.plusDays(4), 3, 200, 120);
        var r = Scheduler.plan(request(limits(), List.of(t)));
        assertThat(workMinutes(r, 1)).isEqualTo(80);
    }

    @Test
    void completedTasksAreNotScheduled() {
        var t = new PlanModel.EngineTask(1, "Essay", TaskType.WRITING, MON.plusDays(4), 3, 60, 60);
        assertThat(Scheduler.plan(request(limits(), List.of(t))).blocks()).isEmpty();
    }

    @Test
    void emptyTaskListGivesEmptyOnTrackPlan() {
        var r = Scheduler.plan(request(limits(), List.of()));
        assertThat(r.blocks()).isEmpty();
        assertThat(r.feasibility().verdict()).isEqualTo(Verdict.ON_TRACK);
        assertThat(r.days()).hasSize(7);
    }

    @Test
    void workIsCutIntoEvenPiecesWithoutSlivers() {
        assertThat(Scheduler.balanced(60, 50)).isEqualTo(30);
        assertThat(Scheduler.balanced(120, 50)).isEqualTo(40);
        assertThat(Scheduler.balanced(45, 50)).isEqualTo(45);
        assertThat(Scheduler.balanced(95, 45)).isEqualTo(35);
        var r = Scheduler.plan(request(limits(), List.of(task(1, TaskType.READING, MON.plusDays(4), 3, 60))));
        assertThat(r.blocks()).filteredOn(b -> b.kind() != BlockKind.BREAK)
                .allSatisfy(b -> assertThat(b.minutes()).isGreaterThanOrEqualTo(Scheduler.MIN_CHUNK));
    }
}
