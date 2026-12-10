package com.studyfy.insight;

import com.studyfy.engine.Adaptation.MissReason;
import com.studyfy.engine.Calibration;
import com.studyfy.engine.PlanModel.CalibrationSample;
import com.studyfy.engine.PlanModel.TaskType;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/**
 * What actually happened, computed only from the student's own plans and logs (pure Java, no Spring).
 *
 * <ul>
 *   <li><b>Planned</b> minutes for a past time slot come from the plan version that applied at that moment: a
 *       replan replaces the plan from its {@code plannedFrom} on, so blocks it replaced are not counted twice.</li>
 *   <li>Every logged block counts on its day, whichever version it came from.</li>
 *   <li>A past block nobody logged is <b>not logged</b>: counted separately and never treated as missed.</li>
 *   <li>Time of day uses the block's planned start (morning before 12:00, afternoon before 17:00, evening after).</li>
 * </ul>
 * These are behavioural counts of what the student logged. They are not measures of health or wellbeing.
 */
public final class ObservedStats {
    private ObservedStats() {}

    public enum TimeOfDay {
        MORNING, AFTERNOON, EVENING;

        public static TimeOfDay of(LocalTime t) {
            if (t.getHour() < 12) return MORNING;
            return t.getHour() < 17 ? AFTERNOON : EVENING;
        }
    }

    public enum DayKind { STUDY, REST_DAY, OFF }

    public enum Outcome { DONE, PARTIAL, MISSED }

    /** One plan version that is (or was) in force, and the moment it started to apply. */
    public record RunFact(long runId, int version, LocalDateTime plannedFrom) {}

    /** One work or review block (never a break) of a run. */
    public record BlockFact(long blockId, long runId, LocalDate date, LocalTime start, LocalTime end, int minutes) {}

    /** One logged block. */
    public record LogFact(Long blockId, LocalDate day, int plannedMin, int actualMin, Outcome outcome, MissReason reason) {}

    /** The student's own limits that the counts are compared with. */
    public record Settings(Set<DayOfWeek> studyDays, Set<DayOfWeek> restDays, int maxMinutesPerDay) {}

    public record Counts(int done, int partial, int missed, int notLogged) {
        public static final Counts ZERO = new Counts(0, 0, 0, 0);

        /** Blocks the student told Studyfy about (not-logged blocks are unknown, so they are left out). */
        public int logged() {
            return done + partial + missed;
        }

        Counts plus(Outcome o) {
            return switch (o) {
                case DONE -> new Counts(done + 1, partial, missed, notLogged);
                case PARTIAL -> new Counts(done, partial + 1, missed, notLogged);
                case MISSED -> new Counts(done, partial, missed + 1, notLogged);
            };
        }

        Counts plusNotLogged() {
            return new Counts(done, partial, missed, notLogged + 1);
        }

        Counts plus(Counts o) {
            return new Counts(done + o.done, partial + o.partial, missed + o.missed, notLogged + o.notLogged);
        }
    }

    public record DayStat(LocalDate date, DayKind kind, int plannedMin, int loggedMin, int notLoggedMin, Counts counts,
            boolean overMax) {}

    public record TimeStat(TimeOfDay time, Counts counts) {}

    /**
     * @param struggled logged blocks that were only partly done or that the student said felt too big
     * @param struggledPlannedMin planned minutes of those blocks (their average is the block length that struggled)
     * @param avgSessionMin average logged minutes of blocks that were done or partly done; null when there are none
     * @param sessions how many blocks that average is over
     */
    public record Period(LocalDate from, LocalDate to, List<DayStat> days, List<TimeStat> byTime, Counts counts,
            int plannedMin, int loggedMin, int notLoggedMin, int restDays, int restDaysKept, int daysOverMax,
            int struggled, int struggledPlannedMin, Integer avgSessionMin, int sessions) {

        public boolean hasData() {
            return plannedMin > 0 || loggedMin > 0;
        }

        public TimeStat time(TimeOfDay t) {
            return byTime.stream().filter(s -> s.time() == t).findFirst().orElseThrow();
        }
    }

    /** Estimate accuracy for one task type over finished tasks; plannerRatio is what the planner now uses. */
    public record EstimateStat(TaskType type, int tasks, int estimateMin, int actualMin, double observedRatio,
            double plannerRatio) {}

    /**
     * Counts for the days from..to (inclusive). Blocks that have not ended by {@code now} are left out unless logged.
     */
    public static Period period(LocalDate from, LocalDate to, LocalDateTime now, Settings settings, List<RunFact> runs,
            List<BlockFact> blocks, List<LogFact> logs) {
        Map<Long, LocalDateTime> replacedFrom = replacedFrom(runs);
        Map<Long, BlockFact> blockById = new HashMap<>();
        blocks.forEach(b -> blockById.put(b.blockId(), b));
        Set<Long> loggedBlocks = new HashSet<>();
        logs.forEach(l -> {
            if (l.blockId() != null) loggedBlocks.add(l.blockId());
        });

        TreeMap<LocalDate, Acc> perDay = new TreeMap<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) perDay.put(d, new Acc());
        Map<TimeOfDay, Counts> perTime = new EnumMap<>(TimeOfDay.class);
        for (TimeOfDay t : TimeOfDay.values()) perTime.put(t, Counts.ZERO);

        int struggled = 0;
        int struggledPlanned = 0;
        int sessionSum = 0;
        int sessionCount = 0;
        for (LogFact l : logs) {
            Acc acc = perDay.get(l.day());
            if (acc == null) continue;
            acc.planned += l.plannedMin();
            acc.logged += l.actualMin();
            acc.counts = acc.counts.plus(l.outcome());
            BlockFact b = l.blockId() == null ? null : blockById.get(l.blockId());
            if (b != null) perTime.merge(TimeOfDay.of(b.start()), Counts.ZERO.plus(l.outcome()), Counts::plus);
            if (l.outcome() == Outcome.PARTIAL || l.reason() == MissReason.TOO_BIG) {
                struggled++;
                struggledPlanned += l.plannedMin();
            }
            if (l.outcome() != Outcome.MISSED && l.actualMin() > 0) {
                sessionSum += l.actualMin();
                sessionCount++;
            }
        }
        for (BlockFact b : blocks) {
            Acc acc = perDay.get(b.date());
            if (acc == null || loggedBlocks.contains(b.blockId()) || !replacedFrom.containsKey(b.runId())) continue;
            LocalDateTime start = LocalDateTime.of(b.date(), b.start());
            LocalDateTime replaced = replacedFrom.get(b.runId());
            if (replaced != null && !start.isBefore(replaced)) continue; // a later version applied by then
            if (LocalDateTime.of(b.date(), b.end()).isAfter(now)) continue; // has not happened yet
            acc.planned += b.minutes();
            acc.notLogged += b.minutes();
            acc.counts = acc.counts.plusNotLogged();
            perTime.merge(TimeOfDay.of(b.start()), Counts.ZERO.plusNotLogged(), Counts::plus);
        }

        List<DayStat> days = new ArrayList<>();
        Counts total = Counts.ZERO;
        int planned = 0;
        int logged = 0;
        int notLogged = 0;
        int restDays = 0;
        int restKept = 0;
        int overMax = 0;
        for (Map.Entry<LocalDate, Acc> e : perDay.entrySet()) {
            Acc a = e.getValue();
            DayKind kind = kind(e.getKey().getDayOfWeek(), settings);
            boolean over = settings.maxMinutesPerDay() > 0 && a.logged > settings.maxMinutesPerDay();
            days.add(new DayStat(e.getKey(), kind, a.planned, a.logged, a.notLogged, a.counts, over));
            total = total.plus(a.counts);
            planned += a.planned;
            logged += a.logged;
            notLogged += a.notLogged;
            if (kind == DayKind.REST_DAY) {
                restDays++;
                if (a.planned == 0 && a.logged == 0) restKept++;
            }
            if (over) overMax++;
        }
        List<TimeStat> byTime = perTime.entrySet().stream().map(e -> new TimeStat(e.getKey(), e.getValue())).toList();
        Integer avg = sessionCount == 0 ? null : Math.round((float) sessionSum / sessionCount);
        return new Period(from, to, days, byTime, total, planned, logged, notLogged, restDays, restKept, overMax,
                struggled, struggledPlanned, avg, sessionCount);
    }

    /** Per task type with finished work: estimated vs logged minutes, and the ratio the planner now uses. */
    public static List<EstimateStat> estimates(List<CalibrationSample> finished) {
        Map<TaskType, Double> planner = Calibration.ratios(finished);
        List<EstimateStat> out = new ArrayList<>();
        for (TaskType type : TaskType.values()) {
            int n = 0;
            int est = 0;
            int act = 0;
            for (CalibrationSample s : finished) {
                if (s.type() == type && s.estimateMin() > 0 && s.actualMin() > 0) {
                    n++;
                    est += s.estimateMin();
                    act += s.actualMin();
                }
            }
            if (n > 0) out.add(new EstimateStat(type, n, est, act, Math.round(act * 100.0 / est) / 100.0, planner.get(type)));
        }
        return out;
    }

    /**
     * For each run, the moment a later version replaced it (null for the latest). Only these runs count:
     * a block from any other run (a discarded proposal, say) is never "planned".
     */
    static Map<Long, LocalDateTime> replacedFrom(List<RunFact> runs) {
        List<RunFact> sorted = runs.stream().sorted(Comparator.comparingInt(RunFact::version)).toList();
        Map<Long, LocalDateTime> out = new HashMap<>();
        for (int i = 0; i < sorted.size(); i++) {
            out.put(sorted.get(i).runId(), i + 1 < sorted.size() ? sorted.get(i + 1).plannedFrom() : null);
        }
        return out;
    }

    static DayKind kind(DayOfWeek dow, Settings s) {
        if (s.restDays().contains(dow)) return DayKind.REST_DAY;
        if (!s.studyDays().isEmpty() && !s.studyDays().contains(dow)) return DayKind.OFF;
        return DayKind.STUDY;
    }

    private static final class Acc {
        int planned;
        int logged;
        int notLogged;
        Counts counts = Counts.ZERO;
    }
}
