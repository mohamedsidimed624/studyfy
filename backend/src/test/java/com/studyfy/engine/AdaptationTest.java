package com.studyfy.engine;

import static com.studyfy.engine.EngineFixtures.MON;
import static com.studyfy.engine.EngineFixtures.limits;
import static com.studyfy.engine.EngineFixtures.task;
import static org.assertj.core.api.Assertions.assertThat;

import com.studyfy.engine.Adaptation.Change;
import com.studyfy.engine.Adaptation.ChangeKind;
import com.studyfy.engine.Adaptation.MissReason;
import com.studyfy.engine.Adaptation.Outcome;
import com.studyfy.engine.Adaptation.PastBlock;
import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.DayLoad;
import com.studyfy.engine.PlanModel.DayState;
import com.studyfy.engine.PlanModel.EngineTask;
import com.studyfy.engine.PlanModel.Limits;
import com.studyfy.engine.PlanModel.PlanRequest;
import com.studyfy.engine.PlanModel.PlanResult;
import com.studyfy.engine.PlanModel.PlannedBlock;
import com.studyfy.engine.PlanModel.ReasonCode;
import com.studyfy.engine.PlanModel.TaskType;
import com.studyfy.engine.PlanModel.Unscheduled;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/** Reason-aware adaptation: reason → action rules, no-cram re-planning and explained diffs. */
class AdaptationTest {
    static final List<String> BANNED = List.of("fail", "missed", "lazy", "stress", "anxi", "burnout", "depress",
            "streak", "should have", "behind", "guilt");

    private static PlanResult plan(LocalDate start, Limits l, List<EngineTask> tasks, Map<LocalDate, DayState> states) {
        return Scheduler.plan(new PlanRequest(start, 7, l, tasks, List.of(), states, 1.0, null));
    }

    private static List<PlannedBlock> from(PlanResult r, LocalDate day) {
        return r.blocks().stream().filter(b -> !b.date().isBefore(day)).toList();
    }

    private static List<PlannedBlock> work(PlanResult r, long taskId) {
        return r.blocks().stream().filter(b -> b.kind() == BlockKind.WORK && Long.valueOf(taskId).equals(b.taskId()))
                .sorted((x, y) -> x.date().equals(y.date()) ? x.start().compareTo(y.start()) : x.date().compareTo(y.date()))
                .toList();
    }

    @Test
    void tooBigLeadsToShorterBlocksAndSaysWhy() {
        List<EngineTask> tasks = List.of(task(1, TaskType.READING, MON.plusDays(5), 3, 200));
        PlanResult before = plan(MON, limits(), tasks, Map.of());
        assertThat(work(before, 1)).anyMatch(b -> b.minutes() > Adaptation.TOO_BIG_BLOCK);
        List<PastBlock> past = List.of(new PastBlock(1, MON, 50, Outcome.MISSED, MissReason.TOO_BIG));

        List<EngineTask> adjusted = Adaptation.adjust(tasks, past);
        assertThat(adjusted.get(0).maxBlockMin()).isEqualTo(Adaptation.TOO_BIG_BLOCK);
        assertThat(adjusted.get(0).rescheduled()).isTrue();
        PlanResult after = plan(MON.plusDays(1), limits(), adjusted, Map.of());

        assertThat(work(after, 1)).isNotEmpty().allSatisfy(b -> assertThat(b.minutes()).isLessThanOrEqualTo(25));
        List<Change> changes = Adaptation.diff(from(before, MON.plusDays(1)), before.days(), after, Set.of(1L), past);
        assertThat(changes).anySatisfy(c -> {
            assertThat(c.kind()).isEqualTo(ChangeKind.SHORTER_BLOCKS);
            assertThat(c.reasons()).extracting(r -> r.code())
                    .contains(ReasonCode.SHORTER_BLOCKS_AFTER_TOO_BIG, ReasonCode.RESCHEDULED_AFTER_MISS);
        });
    }

    @Test
    void aShorterSessionLengthShowsAsShorterBlocksWithThatReasonFirst() {
        List<EngineTask> tasks = List.of(task(1, TaskType.PROBLEM_SET, MON.plusDays(4), 3, 150));
        PlanResult before = plan(MON, limits(), tasks, Map.of());
        Limits shorter = new Limits(Set.of(), Set.of(java.time.DayOfWeek.SUNDAY), 900, 180, 35,
                PlanModel.Window.MORNING, null, false, false);
        PlanResult after = plan(MON, shorter, tasks, Map.of());
        assertThat(work(after, 1)).allSatisfy(b -> assertThat(b.minutes()).isLessThanOrEqualTo(35));

        List<Change> changes = Adaptation.diff(before.blocks(), before.days(), after, Set.of(1L), List.of());
        assertThat(changes).singleElement().satisfies(c -> {
            assertThat(c.kind()).isEqualTo(ChangeKind.SHORTER_BLOCKS);
            assertThat(c.reasons().get(0).code()).isEqualTo(ReasonCode.SESSION_LENGTH);
            assertThat(c.reasons().get(0).params()).containsEntry("minutes", "35");
        });
        assertThat(Adaptation.sessionCap(work(before, 1))).isEqualTo(50);
        assertThat(Adaptation.sessionCap(List.of())).isEqualTo(Integer.MAX_VALUE);
    }

    private static PlannedBlock block(long taskId, LocalDate date, int hour, int minute, int minutes) {
        java.time.LocalTime start = java.time.LocalTime.of(hour, minute);
        return new PlannedBlock(taskId, "Task " + taskId, date, start, start.plusMinutes(minutes), minutes, BlockKind.WORK,
                List.of(PlanModel.Reason.of(ReasonCode.DUE_DATE)));
    }

    private static PlanResult only(List<PlannedBlock> blocks) {
        return new PlanResult(blocks, List.of(), null, List.of(), Map.of());
    }

    @Test
    void aBlockThatKeepsItsStartButChangesLengthIsANewLengthNotAMove() {
        // the preview used to show "Fri 09:00 → Fri 09:00" under "Moved"
        List<Change> changes = Adaptation.diff(List.of(block(1, MON, 9, 0, 40)), List.of(),
                only(List.of(block(1, MON, 9, 0, 35))), Set.of(1L), List.of());
        assertThat(changes).singleElement().satisfies(c -> {
            assertThat(c.kind()).isEqualTo(ChangeKind.NEW_LENGTH);
            assertThat(c.fromMinutes()).isEqualTo(40);
            assertThat(c.minutes()).isEqualTo(35);
            assertThat(c.toStart()).isEqualTo(c.fromStart());
        });
    }

    @Test
    void unchangedBlocksWithMoreAddedAfterThemShowAsMoreTime() {
        PlannedBlock mon = block(1, MON, 9, 0, 40);
        List<Change> changes = Adaptation.diff(List.of(mon), List.of(),
                only(List.of(mon, block(1, MON.plusDays(1), 10, 0, 30))), Set.of(1L), List.of());
        assertThat(changes).singleElement().satisfies(c -> {
            assertThat(c.kind()).isEqualTo(ChangeKind.MORE_TIME);
            assertThat(c.minutes()).as("only the extra time").isEqualTo(30);
            assertThat(c.toDate()).isEqualTo(MON.plusDays(1));
            assertThat(c.toStart()).isEqualTo(java.time.LocalTime.of(10, 0));
            assertThat(c.fromMinutes()).isNull();
        });
    }

    @Test
    void aBlockThatStartsElsewhereIsStillAMove() {
        List<Change> changes = Adaptation.diff(List.of(block(1, MON, 9, 0, 40)), List.of(),
                only(List.of(block(1, MON, 14, 0, 40))), Set.of(1L), List.of());
        assertThat(changes).singleElement().satisfies(c -> {
            assertThat(c.kind()).isEqualTo(ChangeKind.MOVED);
            assertThat(c.fromStart()).isEqualTo(java.time.LocalTime.of(9, 0));
            assertThat(c.toStart()).isEqualTo(java.time.LocalTime.of(14, 0));
            assertThat(c.minutes()).isEqualTo(40);
            assertThat(c.fromMinutes()).isNull();
        });
    }

    @Test
    void movedNeverShowsTheSameStartOnBothSides() {
        // property over the randomised scenarios below: a MOVED change always names a different start
        Random rnd = new Random(7);
        for (int i = 0; i < 200; i++) {
            int before = 20 + rnd.nextInt(5) * 5;
            int after = 20 + rnd.nextInt(5) * 5;
            int startAfter = 8 + rnd.nextInt(3);
            List<Change> changes = Adaptation.diff(List.of(block(1, MON, 9, 0, before)), List.of(),
                    only(List.of(block(1, MON, startAfter, 0, after))), Set.of(1L), List.of());
            changes.stream().filter(c -> c.kind() == ChangeKind.MOVED).forEach(c ->
                    assertThat(c.fromDate() + " " + c.fromStart()).isNotEqualTo(c.toDate() + " " + c.toStart()));
        }
    }

    private static PlannedBlock block(long taskId, LocalDate date, int hour, int minutes, ReasonCode... codes) {
        java.time.LocalTime start = java.time.LocalTime.of(hour, 0);
        List<PlanModel.Reason> reasons = new ArrayList<>();
        for (ReasonCode c : codes) {
            reasons.add(c == ReasonCode.SHORTER_BLOCKS_AFTER_TOO_BIG ? PlanModel.Reason.of(c, "minutes", 25) : PlanModel.Reason.of(c));
        }
        return new PlannedBlock(taskId, "Task " + taskId, date, start, start.plusMinutes(minutes), minutes, BlockKind.WORK, reasons);
    }

    @Test
    void aReasonTheTaskAlreadyHadDoesNotExplainANewChange() {
        // the demo's lighter-day preview said "placed again because an earlier block didn't happen" for a block that
        // only moved because the day got lighter: that reason came from a report made against an older plan
        ReasonCode[] carried = {ReasonCode.RESCHEDULED_AFTER_MISS, ReasonCode.SHORTER_BLOCKS_AFTER_TOO_BIG, ReasonCode.DUE_DATE};
        List<Change> changes = Adaptation.diff(List.of(block(1, MON, 9, 25, carried)), List.of(),
                only(List.of(block(1, MON.plusDays(1), 9, 25, carried))), Set.of(1L), List.of());
        assertThat(changes).singleElement().satisfies(c -> {
            assertThat(c.kind()).isEqualTo(ChangeKind.MOVED);
            assertThat(c.reasons()).extracting(r -> r.code()).containsExactly(ReasonCode.DUE_DATE);
        });
    }

    @Test
    void aNewReportAgainstThisPlanStillExplainsTheChange() {
        ReasonCode[] carried = {ReasonCode.RESCHEDULED_AFTER_MISS, ReasonCode.DUE_DATE};
        List<PastBlock> past = List.of(new PastBlock(1, MON, 25, Outcome.MISSED, MissReason.UNEXPECTED));
        List<Change> changes = Adaptation.diff(List.of(block(1, MON, 14, 25, carried)), List.of(),
                only(List.of(block(1, MON.plusDays(1), 9, 25, carried))), Set.of(1L), past);
        assertThat(changes).singleElement().satisfies(c -> assertThat(c.reasons()).extracting(r -> r.code())
                .containsExactly(ReasonCode.RESCHEDULED_AFTER_MISS, ReasonCode.DUE_DATE));
    }

    @Test
    void aReportAgainstAnOlderPlanIsNotNews() {
        // the service passes every logged outcome as history; only reports against the current plan are news
        ReasonCode[] carried = {ReasonCode.RESCHEDULED_AFTER_MISS, ReasonCode.DUE_DATE};
        List<PastBlock> history = List.of(new PastBlock(1, MON.minusDays(6), 45, Outcome.PARTIAL, MissReason.TOO_BIG));
        List<Change> changes = Adaptation.diff(List.of(block(1, MON, 9, 25, carried)), List.of(),
                only(List.of(block(1, MON.plusDays(1), 9, 25, carried))), Set.of(1L), history, Set.of());
        assertThat(changes).singleElement().satisfies(c -> assertThat(c.reasons()).extracting(r -> r.code())
                .containsExactly(ReasonCode.DUE_DATE));
    }

    @Test
    void newWorkThatGetsNoTimeAtAllIsListedNotDroppedSilently() {
        // the demo's "new quiz" preview said "nothing needs to move" when the new task didn't fit anywhere
        PlannedBlock kept = block(1, MON, 9, 40, ReasonCode.DUE_DATE);
        PlanResult after = new PlanResult(List.of(kept), List.of(), null,
                List.of(new Unscheduled(2, "Quiz revision", 180, ReasonCode.OVER_CAPACITY)), Map.of());
        List<Change> changes = Adaptation.diff(List.of(kept), List.of(), after, Set.of(1L, 2L), List.of(), Set.of(), Set.of());
        assertThat(changes).singleElement().satisfies(c -> {
            assertThat(c.kind()).isEqualTo(ChangeKind.DEFERRED);
            assertThat(c.taskId()).isEqualTo(2L);
            assertThat(c.minutes()).isEqualTo(180);
            assertThat(c.reasons()).extracting(r -> r.code()).containsExactly(ReasonCode.OVER_CAPACITY);
        });
        assertThat(Adaptation.diff(List.of(kept), List.of(), after, Set.of(1L, 2L), List.of(), Set.of(), Set.of(2L)))
                .as("already listed as not fitting in the current plan: not news").isEmpty();
    }

    @Test
    void aTaskWhoseEstimateIsUsedUpIsNotCalledFinished() {
        // logged time reached the estimate, but the student didn't say it was finished: it is still open
        PlannedBlock ahead = block(1, MON.plusDays(1), 9, 30, ReasonCode.DUE_DATE);
        PlanResult after = new PlanResult(List.of(), List.of(), null,
                List.of(new Unscheduled(1, "Task 1", 0, ReasonCode.ESTIMATE_USED_UP)), Map.of());
        assertThat(Adaptation.diff(List.of(ahead), List.of(), after, Set.of(1L), List.of(), Set.of(), Set.of()))
                .singleElement().satisfies(c -> {
                    assertThat(c.kind()).isEqualTo(ChangeKind.DEFERRED);
                    assertThat(c.reasons()).extracting(r -> r.code()).containsExactly(ReasonCode.ESTIMATE_USED_UP);
                });
        // its last block was already logged, so nothing of it is ahead: still listed once, then not again
        assertThat(Adaptation.diff(List.of(), List.of(), after, Set.of(1L), List.of(), Set.of(), Set.of()))
                .singleElement().satisfies(c -> assertThat(c.kind()).isEqualTo(ChangeKind.DEFERRED));
        assertThat(Adaptation.diff(List.of(), List.of(), after, Set.of(1L), List.of(), Set.of(), Set.of(1L))).isEmpty();
    }

    @Test
    void aReasonThatIsNewToTheTaskExplainsTheChange() {
        List<Change> changes = Adaptation.diff(List.of(block(1, MON, 9, 40, ReasonCode.DUE_DATE)), List.of(),
                only(List.of(block(1, MON, 9, 25, ReasonCode.SHORTER_BLOCKS_AFTER_TOO_BIG, ReasonCode.DUE_DATE),
                        block(1, MON.plusDays(1), 9, 15, ReasonCode.DUE_DATE))), Set.of(1L), List.of());
        assertThat(changes).singleElement().satisfies(c -> assertThat(c.reasons()).extracting(r -> r.code())
                .containsExactly(ReasonCode.SHORTER_BLOCKS_AFTER_TOO_BIG, ReasonCode.DUE_DATE));
    }

    @Test
    void aBlockMovedOffALighterDaySaysSo() {
        LocalDate tue = MON.plusDays(1);
        List<DayLoad> beforeDays = List.of(new DayLoad(MON, 140, 40, PlanModel.DayStatus.STUDY, false),
                new DayLoad(tue, 140, 0, PlanModel.DayStatus.STUDY, false));
        PlanResult after = new PlanResult(List.of(block(1, tue, 9, 40, ReasonCode.DUE_DATE)),
                List.of(new DayLoad(MON, 40, 0, PlanModel.DayStatus.STUDY, true), new DayLoad(tue, 140, 40, PlanModel.DayStatus.STUDY, false)),
                null, List.of(), Map.of());
        List<Change> changes = Adaptation.diff(List.of(block(1, MON, 9, 40, ReasonCode.DUE_DATE)), beforeDays, after,
                Set.of(1L), List.of());
        assertThat(changes).extracting(Change::kind).containsExactly(ChangeKind.MOVED, ChangeKind.LIGHTER_DAY);
        Change moved = changes.get(0);
        assertThat(moved.reasons().get(0).code()).isEqualTo(ReasonCode.MOVED_OFF_LIGHTER_DAY);
        assertThat(moved.reasons().get(0).params()).containsEntry("day", MON.toString());
        assertThat(Explainer.text(moved.reasons().get(0))).isEqualTo(
                "Moved off " + Explainer.day(MON) + ", which is planned lighter because you reported low energy.");
        assertThat(changes.get(1).minutes()).isEqualTo(40);
    }

    @Test
    void avoidedStartsWithATenMinuteFirstStepBeforeAnythingElse() {
        List<EngineTask> tasks = List.of(task(1, TaskType.WRITING, MON.plusDays(6), 3, 150),
                task(2, TaskType.READING, MON.plusDays(2), 4, 200));
        PlanResult before = plan(MON, limits(), tasks, Map.of());
        List<PastBlock> past = List.of(new PastBlock(1, MON, 50, Outcome.MISSED, MissReason.AVOIDED));
        PlanResult after = plan(MON.plusDays(1), limits(), Adaptation.adjust(tasks, past), Map.of());

        List<PlannedBlock> w = work(after, 1);
        assertThat(w).isNotEmpty();
        assertThat(w.get(0).minutes()).isEqualTo(FirstSteps.MINUTES);
        assertThat(w.get(0).reasons()).extracting(r -> r.code()).contains(ReasonCode.STARTER_STEP);
        assertThat(w.subList(1, w.size())).noneMatch(b -> b.reasons().stream().anyMatch(r -> r.code() == ReasonCode.STARTER_STEP));
        assertThat(Adaptation.diff(from(before, MON.plusDays(1)), before.days(), after, Set.of(1L, 2L), past))
                .anySatisfy(c -> assertThat(c.kind()).isEqualTo(ChangeKind.STARTER_ADDED));
    }

    @Test
    void missedWorkIsNeverCrammedTheOverflowIsDeferredWithAReason() {
        Limits tight = limits(600, 120); // 100 min a day
        List<EngineTask> tasks = List.of(task(1, TaskType.WRITING, MON.plusDays(3), 4, 300),
                task(2, TaskType.READING, MON.plusDays(3), 3, 100));
        PlanResult before = plan(MON, tight, tasks, Map.of());
        assertThat(before.unscheduled()).isEmpty();
        // nothing on Monday happened: all of Monday's work is still to do
        List<PastBlock> past = work(before, 1).stream().filter(b -> b.date().equals(MON))
                .map(b -> new PastBlock(1, MON, b.minutes(), Outcome.MISSED, MissReason.UNEXPECTED)).toList();
        PlanResult after = plan(MON.plusDays(1), tight, Adaptation.adjust(tasks, past), Map.of());

        after.days().forEach(d -> assertThat(d.plannedMin()).isLessThanOrEqualTo(d.capacityMin()));
        assertThat(after.unscheduled()).isNotEmpty();
        List<Change> changes = Adaptation.diff(from(before, MON.plusDays(1)), before.days(), after, Set.of(1L, 2L), past);
        assertThat(changes).anySatisfy(c -> {
            assertThat(c.kind()).isEqualTo(ChangeKind.DEFERRED);
            assertThat(c.reasons()).extracting(r -> r.code()).contains(ReasonCode.OVER_CAPACITY);
        });
    }

    @Test
    void lowEnergyTodayGivesALighterDay() {
        List<EngineTask> tasks = List.of(task(1, TaskType.PROBLEM_SET, MON.plusDays(1), 4, 300));
        PlanResult before = plan(MON, limits(), tasks, Map.of());
        List<PastBlock> past = List.of(new PastBlock(1, MON, 50, Outcome.PARTIAL, MissReason.LOW_ENERGY));
        Integer energy = Adaptation.energyToday(null, past, MON);
        assertThat(energy).isEqualTo(1);
        assertThat(Adaptation.energyToday(3, List.of(), MON)).isEqualTo(3);

        PlanResult after = plan(MON, limits(), Adaptation.adjust(tasks, past), Map.of(MON, new DayState(null, energy, 0)));
        DayLoad mon = after.days().get(0);
        assertThat(mon.lowEnergy()).isTrue();
        assertThat(mon.plannedMin()).isLessThan(before.days().get(0).plannedMin());
        assertThat(Adaptation.diff(before.blocks(), before.days(), after, Set.of(1L), past))
                .anySatisfy(c -> assertThat(c.kind()).isEqualTo(ChangeKind.LIGHTER_DAY));
    }

    @Test
    void notLoggedIsNeutralNothingIsAssumed() {
        List<EngineTask> tasks = List.of(task(1, TaskType.READING, MON.plusDays(4), 3, 120));
        PlanResult before = plan(MON, limits(), tasks, Map.of());
        List<PastBlock> past = List.of(new PastBlock(1, MON, 50, Outcome.NOT_LOGGED, null));
        List<EngineTask> adjusted = Adaptation.adjust(tasks, past);
        assertThat(adjusted).isEqualTo(tasks);

        PlanResult after = plan(MON.plusDays(2), limits(), adjusted, Map.of());
        List<Change> changes = Adaptation.diff(from(before, MON.plusDays(2)), before.days(), after, Set.of(1L), past);
        assertThat(changes).isNotEmpty();
        assertThat(changes).allSatisfy(c -> assertThat(c.reasons()).extracting(r -> r.code())
                .contains(ReasonCode.NOT_LOGGED_RETURNED).doesNotContain(ReasonCode.RESCHEDULED_AFTER_MISS));
    }

    @Test
    void finishedTasksAreRemovedAndAnUnchangedPlanHasNoChanges() {
        List<EngineTask> tasks = List.of(task(1, TaskType.READING, MON.plusDays(4), 3, 120),
                task(2, TaskType.WRITING, MON.plusDays(5), 3, 90));
        PlanResult before = plan(MON, limits(), tasks, Map.of());
        assertThat(Adaptation.diff(before.blocks(), before.days(), before, Set.of(1L, 2L), List.of())).isEmpty();

        PlanResult after = plan(MON, limits(), List.of(tasks.get(0)), Map.of());
        assertThat(Adaptation.diff(before.blocks(), before.days(), after, Set.of(1L), List.of()))
                .anySatisfy(c -> {
                    assertThat(c.kind()).isEqualTo(ChangeKind.REMOVED);
                    assertThat(c.taskId()).isEqualTo(2L);
                    assertThat(c.reasons()).extracting(r -> r.code()).containsExactly(ReasonCode.TASK_FINISHED);
                });
    }

    static List<Long> seeds() {
        List<Long> s = new ArrayList<>();
        for (long i = 1; i <= 200; i++) s.add(i);
        return s;
    }

    /** Random week → random outcomes on day one → adapted re-plan from day two: the guarantees still hold. */
    @ParameterizedTest
    @MethodSource("seeds")
    void adaptationKeepsEveryGuarantee(long seed) {
        PlanRequest req = SchedulerPropertyTest.randomRequest(seed);
        PlanResult before = Scheduler.plan(req);
        Random rnd = new Random(seed * 31);

        List<PastBlock> past = new ArrayList<>();
        Map<Long, Integer> done = new HashMap<>();
        for (PlannedBlock b : before.blocks()) {
            if (!b.date().equals(MON) || b.kind() != BlockKind.WORK) continue;
            Outcome o = Outcome.values()[rnd.nextInt(4)];
            MissReason r = o == Outcome.MISSED || o == Outcome.PARTIAL ? MissReason.values()[rnd.nextInt(5)] : null;
            int actual = o == Outcome.DONE ? b.minutes() : o == Outcome.PARTIAL ? b.minutes() / 2 : 0;
            done.merge(b.taskId(), actual, Integer::sum);
            past.add(new PastBlock(b.taskId(), MON, b.minutes(), o, r));
        }
        List<EngineTask> tasks = req.tasks().stream().map(t -> new EngineTask(t.id(), t.title(), t.type(), t.due(),
                t.importance(), t.estimateMin(), t.doneMin() + done.getOrDefault(t.id(), 0))).toList();
        List<EngineTask> adjusted = Adaptation.adjust(tasks, past);
        LocalDate next = MON.plusDays(1);
        PlanResult after = Scheduler.plan(new PlanRequest(next, 7, req.limits(), adjusted, req.history(),
                Map.of(), req.reliability(), null));
        Set<Long> open = tasks.stream().map(EngineTask::id).collect(Collectors.toSet());
        List<PlannedBlock> remaining = from(before, next);
        List<Change> changes = Adaptation.diff(remaining, before.days(), after, open, past);

        // no-cram: every day within its capacity and the daily maximum; nothing on rest days
        after.days().forEach(d -> {
            assertThat(d.plannedMin()).isLessThanOrEqualTo(d.capacityMin());
            assertThat(d.capacityMin()).isLessThanOrEqualTo(req.limits().maxMinutesPerDay());
            if (req.limits().restDays().contains(d.date().getDayOfWeek())) assertThat(d.plannedMin()).isZero();
        });
        // reason -> action rules are visible in the plan
        Map<Long, MissReason> latest = new HashMap<>();
        past.stream().filter(p -> p.reason() != null).forEach(p -> latest.put(p.taskId(), p.reason()));
        latest.forEach((id, reason) -> {
            List<PlannedBlock> w = work(after, id);
            if (w.isEmpty()) return;
            if (reason == MissReason.TOO_BIG) {
                assertThat(w).allSatisfy(b -> assertThat(b.minutes()).isLessThanOrEqualTo(Adaptation.TOO_BIG_BLOCK));
            }
            if (reason == MissReason.AVOIDED) {
                assertThat(w.get(0).reasons()).extracting(r -> r.code()).contains(ReasonCode.STARTER_STEP);
            }
        });
        // every change explained, in neutral words
        for (Change c : changes) {
            assertThat(c.reasons()).isNotEmpty();
            c.reasons().forEach(r -> {
                String text = Explainer.text(r).toLowerCase(Locale.ROOT);
                assertThat(text).isNotBlank();
                assertThat(BANNED).noneMatch(text::contains);
            });
        }
        // work that no longer fits is shown as deferred, never silently dropped
        Map<Long, Unscheduled> u = new HashMap<>();
        after.unscheduled().forEach(x -> u.put(x.taskId(), x));
        Set<Long> deferred = new HashSet<>();
        changes.stream().filter(c -> c.kind() == ChangeKind.DEFERRED).forEach(c -> deferred.add(c.taskId()));
        for (long id : open) {
            int bMin = remaining.stream().filter(b -> b.kind() != BlockKind.BREAK && Long.valueOf(id).equals(b.taskId()))
                    .mapToInt(PlannedBlock::minutes).sum();
            int aMin = after.blocks().stream().filter(b -> b.kind() != BlockKind.BREAK && Long.valueOf(id).equals(b.taskId()))
                    .mapToInt(PlannedBlock::minutes).sum();
            if (u.containsKey(id) && aMin < bMin) assertThat(deferred).contains(id);
        }
        // deterministic
        assertThat(Adaptation.diff(remaining, before.days(), after, open, past)).isEqualTo(changes);
    }
}
