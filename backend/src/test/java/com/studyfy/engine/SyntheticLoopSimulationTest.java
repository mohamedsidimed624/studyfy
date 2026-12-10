package com.studyfy.engine;

import static org.assertj.core.api.Assertions.assertThat;

import com.studyfy.engine.Adaptation.Change;
import com.studyfy.engine.Adaptation.ChangeKind;
import com.studyfy.engine.Adaptation.MissReason;
import com.studyfy.engine.Adaptation.Outcome;
import com.studyfy.engine.Adaptation.PastBlock;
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
import com.studyfy.engine.PlanModel.Unscheduled;
import com.studyfy.engine.PlanModel.Window;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;
import org.junit.jupiter.api.Test;

/**
 * Task 7.8: a SYNTHETIC closed-loop simulation. Made-up students follow an ASSUMED behaviour model for three weeks;
 * every morning the engine re-plans exactly as {@code PlanInputs}/{@code AdaptService} compose it (logs + unlogged
 * blocks → {@link Adaptation#adjust} → {@link Scheduler#plan} → {@link Adaptation#diff}) and the student accepts.
 *
 * <p>What it shows: the engine's rules (daily cap, rest and protected evenings, a reason for every block and change,
 * no open task dropped, nothing called finished that isn't) keep holding over many days of misses, partial blocks,
 * low-energy days, new work and running over estimates — not just for one plan. What it does NOT show: anything
 * about real students. The descriptive numbers depend entirely on the assumptions below and are labelled as such
 * in {@code target/synthetic-simulation.md} and docs/SIMULATION.md.
 */
class SyntheticLoopSimulationTest {
    static final long SEED = 20261218L;
    static final int STUDENTS = 200;
    static final int DAYS = 21;
    static final LocalDate START = LocalDate.of(2026, 12, 14); // a Monday

    // The assumed behaviour model (all made up, not measured).
    static final double P_DONE = 0.65;
    static final double P_PARTIAL = 0.12;
    static final double P_MISSED = 0.13; // the rest of the blocks are not logged
    static final double P_LOW_ENERGY_DAY = 0.15;
    static final double P_NEW_TASK = 0.15;

    /** A task as the simulated student sees it: the engine never sees {@code trueMin}. */
    static final class SimTask {
        final long id;
        final TaskType type;
        final LocalDate due;
        final int importance;
        final int trueMin;
        final int firstEstimate;
        int estimate;
        int logged;
        LocalDate finishedOn;

        SimTask(long id, TaskType type, LocalDate due, int importance, int estimate, int trueMin) {
            this.id = id;
            this.type = type;
            this.due = due;
            this.importance = importance;
            this.estimate = estimate;
            this.firstEstimate = estimate;
            this.trueMin = trueMin;
        }
    }

    record Report(int students, int days, int plans, int blocks, int capBreaches, int restOrEveningBreaches,
            int blocksWithoutReason, int droppedTasks, int changesWithoutReason, int openTasksCalledFinished,
            Map<ChangeKind, Integer> changes, int estimateUsedUp, int tasks, int dueInWindow, int finishedByDue,
            int finishedLate, int openPastDue, long minutesPlanned, long minutesLogged, int missedOrPartial,
            double loadAfterReport, double loadOtherDays, int calibrationPairs, int calibrationCloser) {}

    @Test
    void theRulesHoldOverThreeWeeksOfSimulatedUseAndTheRunIsReproducible() throws IOException {
        Report r = run(SEED, false);
        Report control = run(SEED, true);
        for (Report x : List.of(r, control)) checkRules(x);
        assertThat(run(SEED, false)).as("same seed, same run").isEqualTo(r);

        Path out = Path.of("target", "synthetic-simulation.md");
        Files.createDirectories(out.getParent());
        Files.writeString(out, markdown(r, control));
    }

    static void checkRules(Report r) {
        assertThat(r.plans()).isEqualTo(STUDENTS * DAYS);
        assertThat(r.capBreaches()).as("I1: never over the day's capacity or the daily maximum").isZero();
        assertThat(r.restOrEveningBreaches()).as("I2: nothing on rest days or after the cut-off").isZero();
        assertThat(r.blocksWithoutReason()).as("I5: every block has a reason").isZero();
        assertThat(r.changesWithoutReason()).as("I5: every change in an update has a reason").isZero();
        assertThat(r.droppedTasks()).as("I20: every open task is planned or listed").isZero();
        assertThat(r.openTasksCalledFinished()).as("an update never calls an open task finished").isZero();
        assertThat(r.loadAfterReport()).as("no cram: after a reported miss a day is still within capacity")
                .isLessThanOrEqualTo(1.0);
    }

    /** @param accurateEstimates control run: every task takes exactly its estimate (same seed otherwise) */
    static Report run(long seed, boolean accurateEstimates) {
        Map<ChangeKind, Integer> kinds = new EnumMap<>(ChangeKind.class);
        int plans = 0, blocks = 0, capBreaches = 0, restBreaches = 0, noReason = 0, dropped = 0, changeNoReason = 0,
                calledFinished = 0, usedUp = 0, tasksTotal = 0, dueIn = 0, byDue = 0, late = 0, openPastDue = 0,
                reports = 0, pairs = 0, closer = 0;
        long planned = 0, logged = 0;
        double loadAfter = 0, loadOther = 0;
        int nAfter = 0, nOther = 0;
        LocalDate last = START.plusDays(DAYS - 1L);

        for (int s = 0; s < STUDENTS; s++) {
            Random rnd = new Random(seed * 1_000 + s);
            Limits limits = randomLimits(rnd);
            Map<TaskType, Double> trueRatio = new EnumMap<>(TaskType.class);
            for (TaskType t : TaskType.values()) {
                double ratio = 0.9 + rnd.nextDouble() * 1.1; // most students underestimate
                trueRatio.put(t, accurateEstimates ? 1.0 : ratio);
            }
            List<SimTask> tasks = new ArrayList<>();
            long[] nextId = {1};
            int initial = 4 + rnd.nextInt(5);
            for (int i = 0; i < initial; i++) tasks.add(newTask(rnd, nextId, START, trueRatio));

            List<PastBlock> logs = new ArrayList<>();
            List<PastBlock> unloggedYesterday = new ArrayList<>();
            Set<Long> reportedYesterday = new HashSet<>();
            PlanResult prev = null;

            for (int d = 0; d < DAYS; d++) {
                LocalDate today = START.plusDays(d);
                if (d > 0 && rnd.nextDouble() < P_NEW_TASK) tasks.add(newTask(rnd, nextId, today, trueRatio));

                // --- morning: build the inputs as PlanInputs does, plan, compare with yesterday's plan ---
                List<SimTask> open = tasks.stream().filter(t -> t.finishedOn == null).toList();
                List<EngineTask> engineTasks = open.stream().map(t -> new EngineTask(t.id, "Task " + t.id, t.type,
                        t.due, t.importance, t.estimate, t.logged, t.estimate != t.firstEstimate)).toList();
                List<CalibrationSample> history = tasks.stream().filter(t -> t.finishedOn != null && t.logged > 0)
                        .map(t -> new CalibrationSample(t.type, t.firstEstimate, t.logged)).toList();
                List<PastBlock> past = new ArrayList<>(logs);
                past.addAll(unloggedYesterday);
                boolean lowEnergy = rnd.nextDouble() < P_LOW_ENERGY_DAY;
                Integer checkIn = lowEnergy ? Integer.valueOf(1) : rnd.nextBoolean() ? null : Integer.valueOf(2 + rnd.nextInt(2));
                Integer energy = Adaptation.energyToday(checkIn, past, today);
                Map<LocalDate, DayState> states = energy == null ? Map.of() : Map.of(today, new DayState(null, energy, 0));
                PlanRequest req = new PlanRequest(today, 7, limits, Adaptation.adjust(engineTasks, past), history,
                        states, 1.0, LocalTime.of(7, 0));
                PlanResult plan = Scheduler.plan(req);
                plans++;

                // the rules, on every plan of the loop
                LocalTime dayEnd = CapacityModel.dayEnd(limits);
                for (DayLoad day : plan.days()) {
                    if (day.plannedMin() > day.capacityMin() || day.capacityMin() > limits.maxMinutesPerDay()) capBreaches++;
                }
                for (PlannedBlock b : plan.blocks()) {
                    if (b.kind() == BlockKind.BREAK) continue;
                    blocks++;
                    DayStatus st = plan.days().stream().filter(x -> x.date().equals(b.date())).findFirst().orElseThrow().status();
                    if (st != DayStatus.STUDY || limits.restDays().contains(b.date().getDayOfWeek()) || b.end().isAfter(dayEnd)) {
                        restBreaches++;
                    }
                    if (b.reasons().isEmpty()) noReason++;
                }
                Set<Long> openIds = new HashSet<>();
                open.forEach(t -> openIds.add(t.id));
                for (long id : openIds) {
                    boolean has = plan.blocks().stream().anyMatch(b -> Long.valueOf(id).equals(b.taskId()))
                            || plan.unscheduled().stream().anyMatch(u -> u.taskId() == id);
                    if (!has) dropped++;
                }
                if (prev != null) {
                    List<PlannedBlock> ahead = prev.blocks().stream().filter(b -> !b.date().isBefore(today)).toList();
                    Set<Long> unscheduledBefore = new HashSet<>();
                    prev.unscheduled().forEach(u -> unscheduledBefore.add(u.taskId()));
                    List<Change> changes = Adaptation.diff(ahead, prev.days(), plan, openIds, past, reportedYesterday,
                            unscheduledBefore);
                    for (Change c : changes) {
                        kinds.merge(c.kind(), 1, Integer::sum);
                        if (c.reasons().isEmpty()) changeNoReason++;
                        if (c.kind() == ChangeKind.REMOVED && openIds.contains(c.taskId())) calledFinished++;
                    }
                }
                DayLoad todayLoad = plan.days().get(0);
                if (todayLoad.capacityMin() > 0) {
                    double load = todayLoad.plannedMin() / (double) todayLoad.capacityMin();
                    if (!reportedYesterday.isEmpty()) {
                        loadAfter += load;
                        nAfter++;
                    } else {
                        loadOther += load;
                        nOther++;
                    }
                }
                // assumed response to "estimate used up": the student gives it 50% of the original estimate more
                for (Unscheduled u : plan.unscheduled()) {
                    if (u.reason() != ReasonCode.ESTIMATE_USED_UP) continue;
                    usedUp++;
                    SimTask t = byId(tasks, u.taskId());
                    t.estimate = t.logged + Math.max(15, Calibration.roundUp(t.estimate / 2));
                }
                prev = plan;

                // --- the day: the student works through today's blocks under the assumed model ---
                unloggedYesterday = new ArrayList<>();
                reportedYesterday = new HashSet<>();
                for (PlannedBlock b : plan.blocks()) {
                    if (!b.date().equals(today) || b.kind() == BlockKind.BREAK || b.taskId() == null) continue;
                    planned += b.minutes();
                    SimTask t = byId(tasks, b.taskId());
                    if (t.finishedOn != null) { // finished earlier today: the block is left unlogged
                        unloggedYesterday.add(new PastBlock(t.id, today, b.minutes(), Outcome.NOT_LOGGED, null));
                        continue;
                    }
                    double p = rnd.nextDouble();
                    if (p < P_DONE) {
                        log(logs, t, today, b.minutes(), Outcome.DONE, null, b.minutes());
                    } else if (p < P_DONE + P_PARTIAL) {
                        int did = Math.max(5, Calibration.roundDown((int) (b.minutes() * (0.3 + rnd.nextDouble() * 0.5))));
                        log(logs, t, today, b.minutes(), Outcome.PARTIAL, randomReason(rnd, lowEnergy), did);
                        reportedYesterday.add(t.id);
                        reports++;
                    } else if (p < P_DONE + P_PARTIAL + P_MISSED) {
                        log(logs, t, today, b.minutes(), Outcome.MISSED, randomReason(rnd, lowEnergy), 0);
                        reportedYesterday.add(t.id);
                        reports++;
                    } else {
                        unloggedYesterday.add(new PastBlock(t.id, today, b.minutes(), Outcome.NOT_LOGGED, null));
                    }
                    if (t.logged >= t.trueMin) t.finishedOn = today; // the student ticks it off
                }
            }

            // --- end of the three weeks ---
            for (SimTask t : tasks) {
                tasksTotal++;
                logged += t.logged;
                if (t.due.isAfter(last)) continue;
                dueIn++;
                if (t.finishedOn == null) openPastDue++;
                else if (t.finishedOn.isAfter(t.due)) late++;
                else byDue++;
            }
            if (prev != null) {
                for (TaskType type : TaskType.values()) {
                    long finished = tasks.stream().filter(t -> t.type == type && t.finishedOn != null).count();
                    if (finished < 3) continue;
                    pairs++;
                    double truth = trueRatio.get(type);
                    if (Math.abs(prev.ratios().get(type) - truth) < Math.abs(1.0 - truth)) closer++;
                }
            }
        }
        return new Report(STUDENTS, DAYS, plans, blocks, capBreaches, restBreaches, noReason, dropped, changeNoReason,
                calledFinished, new TreeMap<>(kinds), usedUp, tasksTotal, dueIn, byDue, late, openPastDue,
                planned, logged, reports, nAfter == 0 ? 0 : round(loadAfter / nAfter), nOther == 0 ? 0 : round(loadOther / nOther),
                pairs, closer);
    }

    static Limits randomLimits(Random rnd) {
        Set<DayOfWeek> rest = rnd.nextDouble() < 0.7 ? EnumSet.of(DayOfWeek.SUNDAY) : EnumSet.noneOf(DayOfWeek.class);
        int[] sessions = {25, 30, 45, 50, 60, 90};
        LocalTime cutoff = rnd.nextBoolean() ? LocalTime.of(20 + rnd.nextInt(3), 0) : null;
        return new Limits(EnumSet.noneOf(DayOfWeek.class), rest, 360 + 30 * rnd.nextInt(39), 90 + 15 * rnd.nextInt(15),
                sessions[rnd.nextInt(sessions.length)], Window.values()[rnd.nextInt(3)], cutoff, rnd.nextDouble() < 0.3,
                rnd.nextDouble() < 0.3);
    }

    static SimTask newTask(Random rnd, long[] nextId, LocalDate from, Map<TaskType, Double> trueRatio) {
        TaskType type = TaskType.values()[rnd.nextInt(TaskType.values().length)];
        int estimate = 30 + 15 * rnd.nextInt(31);
        double noise = 0.85 + rnd.nextDouble() * 0.3;
        int trueMin = (int) Math.round(estimate * trueRatio.get(type) * (trueRatio.get(type) == 1.0 ? 1.0 : noise));
        return new SimTask(nextId[0]++, type, from.plusDays(2 + rnd.nextInt(19)), 1 + rnd.nextInt(5), estimate, trueMin);
    }

    static MissReason randomReason(Random rnd, boolean lowEnergyDay) {
        if (lowEnergyDay && rnd.nextBoolean()) return MissReason.LOW_ENERGY;
        return MissReason.values()[rnd.nextInt(MissReason.values().length)];
    }

    static void log(List<PastBlock> logs, SimTask t, LocalDate day, int plannedMin, Outcome outcome, MissReason reason,
            int actual) {
        logs.add(new PastBlock(t.id, day, plannedMin, outcome, reason));
        t.logged += actual;
    }

    static SimTask byId(List<SimTask> tasks, long id) {
        return tasks.stream().filter(t -> t.id == id).findFirst().orElseThrow();
    }

    static double round(double x) {
        return Math.round(x * 1000.0) / 1000.0;
    }

    static String pct(int part, int whole) {
        return whole == 0 ? "–" : String.format(Locale.ROOT, "%d of %d (%.0f%%)", part, whole, 100.0 * part / whole);
    }

    static String markdown(Report r, Report control) {
        StringBuilder m = new StringBuilder();
        m.append("# Synthetic loop simulation (generated by SyntheticLoopSimulationTest)\n\n");
        m.append("**SYNTHETIC. Made-up students following an assumed behaviour model. Not data about real students and "
                + "not evidence that Studyfy helps anyone.**\n\n");
        m.append(String.format(Locale.ROOT, "Seed %d · %d students · %d days each · %d morning plans · %d work blocks%n%n",
                SEED, r.students(), r.days(), r.plans(), r.blocks()));
        m.append("## Rules checked on every plan and update\n| Check | Violations |\n|---|---|\n");
        m.append("| Planned time over the day's capacity or the daily maximum (I1) | ").append(r.capBreaches()).append(" |\n");
        m.append("| Blocks on a rest day or after the cut-off (I2) | ").append(r.restOrEveningBreaches()).append(" |\n");
        m.append("| Blocks without a reason (I5) | ").append(r.blocksWithoutReason()).append(" |\n");
        m.append("| Changes in an update without a reason (I5) | ").append(r.changesWithoutReason()).append(" |\n");
        m.append("| Open tasks neither planned nor listed (I20) | ").append(r.droppedTasks()).append(" |\n");
        m.append("| Open tasks an update called finished | ").append(r.openTasksCalledFinished()).append(" |\n\n");
        m.append("## Descriptive results under the assumed model\n");
        m.append(String.format(Locale.ROOT, "- Blocks reported as partly done or not done: %d.%n", r.missedOrPartial()));
        m.append(String.format(Locale.ROOT, "- Today's planned load as a share of today's capacity: %.0f%% on mornings "
                + "after a reported miss, %.0f%% on other mornings (never above 100%%: missed work is not crammed).%n",
                100 * r.loadAfterReport(), 100 * r.loadOtherDays()));
        m.append(String.format(Locale.ROOT, "- Minutes planned for the day the student worked: %d; minutes logged: %d.%n",
                r.minutesPlanned(), r.minutesLogged()));
        m.append(String.format(Locale.ROOT, "- Tasks: %d; due inside the three weeks: %d. Finished by the due date: %s. "
                + "Finished after it: %s. Still open: %s.%n", r.tasks(), r.dueInWindow(), pct(r.finishedByDue(), r.dueInWindow()),
                pct(r.finishedLate(), r.dueInWindow()), pct(r.openPastDue(), r.dueInWindow())));
        m.append(String.format(Locale.ROOT, "- \"Estimate used up\" listed %d times (the simulated student then gave "
                + "the task a bigger estimate).%n", r.estimateUsedUp()));
        m.append(String.format(Locale.ROOT, "- Calibration: for (student, task type) pairs with at least 3 finished "
                + "tasks, the engine's ratio ended closer to the student's hidden true ratio than no calibration in %s.%n",
                pct(r.calibrationCloser(), r.calibrationPairs())));
        m.append("- Changes shown in morning updates, by kind: ").append(r.changes()).append(".\n");
        m.append(String.format(Locale.ROOT, "- **Control run** (same seed, every task takes exactly its estimate): "
                + "finished by the due date %s; finished after it %s; still open %s; rule violations: %d.%n%n",
                pct(control.finishedByDue(), control.dueInWindow()), pct(control.finishedLate(), control.dueInWindow()),
                pct(control.openPastDue(), control.dueInWindow()), control.capBreaches() + control.restOrEveningBreaches()
                        + control.blocksWithoutReason() + control.changesWithoutReason() + control.droppedTasks()
                        + control.openTasksCalledFinished()));
        m.append("## Assumed model\n");
        m.append(String.format(Locale.ROOT, "- Each work block: done %.0f%%, partly done %.0f%% (30–80%% of it), "
                + "didn't happen %.0f%%, not logged %.0f%%. Reasons are random; on a low-energy day half are \"low energy\".%n",
                100 * P_DONE, 100 * P_PARTIAL, 100 * P_MISSED, 100 * (1 - P_DONE - P_PARTIAL - P_MISSED)));
        m.append(String.format(Locale.ROOT, "- Low-energy check-in on %.0f%% of days; a new task on %.0f%% of days.%n",
                100 * P_LOW_ENERGY_DAY, 100 * P_NEW_TASK));
        m.append("- Hidden true length = estimate × a per-student, per-type ratio from 0.9 to 2.0 × ±15% noise. "
                + "The student ticks a task off when logged time reaches its true length.\n");
        m.append("- Limits: 6–25 h a week, at most 1.5–5 h a day, 25–90 min sessions, Sunday rest for 70%, a cut-off "
                + "between 20:00 and 22:00 for half. 4–8 tasks of 30 min–8 h, due in 2–20 days.\n");
        m.append("- The student accepts every morning update and works only the blocks planned for that day.\n");
        return m.toString();
    }
}
