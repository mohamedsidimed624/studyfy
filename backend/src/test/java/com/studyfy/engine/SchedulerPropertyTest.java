package com.studyfy.engine;

import static com.studyfy.engine.EngineFixtures.MON;
import static org.assertj.core.api.Assertions.assertThat;

import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.CalibrationSample;
import com.studyfy.engine.PlanModel.DayLoad;
import com.studyfy.engine.PlanModel.DayState;
import com.studyfy.engine.PlanModel.DayStatus;
import com.studyfy.engine.PlanModel.EngineTask;
import com.studyfy.engine.PlanModel.Limits;
import com.studyfy.engine.PlanModel.PlanRequest;
import com.studyfy.engine.PlanModel.PlanResult;
import com.studyfy.engine.PlanModel.PlannedBlock;
import com.studyfy.engine.PlanModel.ReasonCode;
import com.studyfy.engine.PlanModel.TaskType;
import com.studyfy.engine.PlanModel.Verdict;
import com.studyfy.engine.PlanModel.Window;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/**
 * Randomised checks of the engine's wellbeing invariants (TEST_PLAN I1–I5, I20) over 300 generated weeks.
 * Each seed is reported on failure so a case can be replayed.
 */
class SchedulerPropertyTest {
    private static final List<String> BANNED = List.of("fail", "missed", "lazy", "stress", "anxi", "burnout",
            "depress", "streak", "should have", "behind");

    static List<Long> seeds() {
        List<Long> s = new ArrayList<>();
        for (long i = 1; i <= 300; i++) s.add(i);
        return s;
    }

    static PlanRequest randomRequest(long seed) {
        Random rnd = new Random(seed);
        Set<DayOfWeek> rest = EnumSet.noneOf(DayOfWeek.class);
        Set<DayOfWeek> study = EnumSet.noneOf(DayOfWeek.class);
        for (DayOfWeek d : DayOfWeek.values()) {
            if (rnd.nextInt(6) == 0) rest.add(d);
            else if (rnd.nextInt(3) == 0) study.add(d);
        }
        LocalTime cutoff = rnd.nextInt(3) == 0 ? LocalTime.of(9 + rnd.nextInt(13), rnd.nextBoolean() ? 0 : 30) : null;
        Limits limits = new Limits(study, rest, rnd.nextInt(2400), 30 + 5 * rnd.nextInt(80), 15 + rnd.nextInt(120),
                Window.values()[rnd.nextInt(3)], cutoff, rnd.nextBoolean(), rnd.nextBoolean());
        List<EngineTask> tasks = new ArrayList<>();
        int n = rnd.nextInt(12);
        for (int i = 0; i < n; i++) {
            LocalDate due = rnd.nextInt(6) == 0 ? null : MON.plusDays(rnd.nextInt(24) - 3);
            int est = 5 + rnd.nextInt(600);
            int done = rnd.nextInt(4) == 0 ? rnd.nextInt(est) : 0;
            if (i % 7 == 6) done = est; // logged time has reached the estimate, but the task is still open
            tasks.add(new EngineTask(100 + i, "T" + i, TaskType.values()[rnd.nextInt(TaskType.values().length)], due,
                    1 + rnd.nextInt(5), est, done));
        }
        List<CalibrationSample> history = new ArrayList<>();
        for (int i = 0; i < rnd.nextInt(15); i++) {
            history.add(new CalibrationSample(TaskType.values()[rnd.nextInt(6)], 10 + rnd.nextInt(120), 5 + rnd.nextInt(240)));
        }
        Map<LocalDate, DayState> states = new HashMap<>();
        for (int i = 0; i < 7; i++) {
            if (rnd.nextInt(4) == 0) {
                states.put(MON.plusDays(i), new DayState(rnd.nextBoolean() ? rnd.nextInt(600) : null, 1 + rnd.nextInt(3),
                        i == 0 ? rnd.nextInt(90) : 0));
            }
        }
        LocalTime notBefore = rnd.nextInt(3) == 0 ? LocalTime.of(7 + rnd.nextInt(15), rnd.nextInt(60)) : null;
        return new PlanRequest(MON, 7, limits, tasks, history, states, 0.6 + rnd.nextDouble() * 0.5, notBefore);
    }

    @ParameterizedTest(name = "seed {0}")
    @MethodSource("seeds")
    void invariantsHold(long seed) {
        PlanRequest req = randomRequest(seed);
        PlanResult r = Scheduler.plan(req);
        Limits l = req.limits();
        LocalTime dayEnd = CapacityModel.dayEnd(l);

        // I1: never over capacity, capacity never over the student's maximum
        for (DayLoad d : r.days()) {
            assertThat(d.plannedMin()).as("planned <= capacity on %s", d.date()).isLessThanOrEqualTo(d.capacityMin());
            assertThat(d.capacityMin()).isLessThanOrEqualTo(l.maxMinutesPerDay());
            int sum = r.blocks().stream().filter(b -> b.date().equals(d.date()) && b.kind() != BlockKind.BREAK)
                    .mapToInt(PlannedBlock::minutes).sum();
            assertThat(sum).isEqualTo(d.plannedMin());
        }
        // I2: nothing on rest days or non-study days
        for (PlannedBlock b : r.blocks()) {
            DayLoad day = r.days().stream().filter(d -> d.date().equals(b.date())).findFirst().orElseThrow();
            assertThat(day.status()).isEqualTo(DayStatus.STUDY);
            assertThat(l.restDays()).doesNotContain(b.date().getDayOfWeek());
        }
        // inside the allowed window, no overlaps, on the 5-minute grid
        for (LocalDate d = MON; d.isBefore(MON.plusDays(7)); d = d.plusDays(1)) {
            LocalDate day = d;
            List<PlannedBlock> list = r.blocks().stream().filter(b -> b.date().equals(day)).toList();
            for (int i = 0; i < list.size(); i++) {
                PlannedBlock b = list.get(i);
                assertThat(b.start()).isAfterOrEqualTo(CapacityModel.DAY_START);
                assertThat(b.end()).as("ends before protected time").isBeforeOrEqualTo(dayEnd);
                assertThat(b.minutes() % PlanModel.GRAIN).isZero();
                if (i > 0) assertThat(b.start()).isAfterOrEqualTo(list.get(i - 1).end());
                if (day.equals(MON) && req.notBefore() != null) {
                    assertThat(b.start()).isAfterOrEqualTo(req.notBefore().withSecond(0).withNano(0));
                }
            }
        }
        // never after a (future) due date
        for (PlannedBlock b : r.blocks()) {
            if (b.taskId() == null) continue;
            EngineTask t = req.tasks().stream().filter(x -> x.id() == b.taskId()).findFirst().orElseThrow();
            if (t.due() != null && !t.due().isBefore(MON)) assertThat(b.date()).isBeforeOrEqualTo(t.due());
        }
        // I3: overflow only when the verdict says so; overcommitted always comes with >= 2 options
        if (r.feasibility().verdict() != Verdict.OVERCOMMITTED) {
            assertThat(r.unscheduled()).noneMatch(u -> u.reason() == ReasonCode.OVER_CAPACITY);
        } else {
            assertThat(r.feasibility().options().size()).isGreaterThanOrEqualTo(2);
        }
        // I5: every block has a reason, explanations are neutral
        for (PlannedBlock b : r.blocks()) {
            assertThat(b.reasons()).isNotEmpty();
            for (String text : Explainer.explain(b.reasons())) {
                String lower = text.toLowerCase(Locale.ROOT);
                assertThat(BANNED).noneMatch(lower::contains);
            }
        }
        r.feasibility().options().forEach(o -> assertThat(BANNED).noneMatch(o.text().toLowerCase(Locale.ROOT)::contains));
        // I20: no open task is dropped silently: it gets time, or it is listed with the reason it got none
        for (EngineTask t : req.tasks()) {
            boolean planned = r.blocks().stream().anyMatch(b -> Long.valueOf(t.id()).equals(b.taskId()));
            boolean listed = r.unscheduled().stream().anyMatch(u -> u.taskId() == t.id());
            assertThat(planned || listed).as("task %d is planned or listed", t.id()).isTrue();
        }
        r.unscheduled().stream().filter(u -> u.reason() == ReasonCode.ESTIMATE_USED_UP).forEach(u -> {
            assertThat(u.minutes()).isZero();
            assertThat(r.blocks()).noneMatch(b -> Long.valueOf(u.taskId()).equals(b.taskId()));
        });
        // I4: deterministic
        assertThat(Scheduler.plan(req)).isEqualTo(r);
    }
}
