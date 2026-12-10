package com.studyfy.engine;

import static com.studyfy.engine.PlanModel.GRAIN;

import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.DayLoad;
import com.studyfy.engine.PlanModel.DayState;
import com.studyfy.engine.PlanModel.EngineTask;
import com.studyfy.engine.PlanModel.Feasibility;
import com.studyfy.engine.PlanModel.Limits;
import com.studyfy.engine.PlanModel.PlanRequest;
import com.studyfy.engine.PlanModel.PlanResult;
import com.studyfy.engine.PlanModel.PlannedBlock;
import com.studyfy.engine.PlanModel.Reason;
import com.studyfy.engine.PlanModel.ReasonCode;
import com.studyfy.engine.PlanModel.TaskType;
import com.studyfy.engine.PlanModel.Unscheduled;
import com.studyfy.engine.PlanModel.Window;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Deterministic, wellbeing-constrained scheduler.
 *
 * <ol>
 *   <li>Calibrate each task's remaining time with the student's own estimate ratios.</li>
 *   <li>Compute each day's capacity (rest days 0, hard max per day, energy, protected evenings).</li>
 *   <li>Work that is due after this horizon (or has no due date) gets only a steady pro-rata share, so a far-away
 *       deadline cannot fill the week.</li>
 *   <li>Place work earliest-deadline-first; each chunk goes to the least-loaded eligible day (spreads load,
 *       avoids the due day when possible). Placement never exceeds a day's capacity.</li>
 *   <li>Anything that does not fit is reported as {@link Unscheduled} — never squeezed in.</li>
 *   <li>Lay blocks out in time with breaks, inside the preferred window and before protected evenings.</li>
 *   <li>Attach reason codes to every block; analyse feasibility with options.</li>
 * </ol>
 */
public final class Scheduler {
    static final int MIN_CHUNK = 15;
    static final int TOO_BIG_MAX_BLOCK = 45;
    static final int REVIEW_MIN = 15;
    /** Work with no due date is paced as if it were due this many days ahead. */
    static final int UNDATED_PACE_DAYS = 14;

    private Scheduler() {}

    /** One task's work for this horizon. */
    record Work(EngineTask task, LocalDate effDue, boolean overdue, boolean steady, int share, double ratio,
            double score) {}

    private record Chunk(Work work, int minutes, boolean lighterDay, boolean review, boolean starter) {}

    public static PlanResult plan(PlanRequest req) {
        Limits limits = req.limits();
        int horizon = Math.max(1, req.horizonDays());
        LocalDate start = req.start();
        LocalDate end = start.plusDays(horizon - 1L);
        Map<TaskType, Double> ratios = Calibration.ratios(req.history());

        // 1. capacities
        List<DayLoad> caps = new ArrayList<>();
        int[] cap = new int[horizon];
        for (int i = 0; i < horizon; i++) {
            LocalDate d = start.plusDays(i);
            DayState st = req.dayStates() == null ? null : req.dayStates().get(d);
            DayLoad load = CapacityModel.capacity(d, limits, st, req.reliability(), i == 0 ? req.notBefore() : null);
            caps.add(load);
            cap[i] = load.capacityMin();
        }

        // 2. work items
        List<Work> works = new ArrayList<>();
        List<Unscheduled> unscheduled = new ArrayList<>();
        List<EngineTask> tasks = new ArrayList<>(req.tasks());
        tasks.sort(Comparator.comparingLong(EngineTask::id));
        for (EngineTask t : tasks) {
            double ratio = t.reestimated() ? 1.0 : ratios.getOrDefault(t.type(), 1.0);
            int remainingAll = Calibration.roundUp(Math.max(0, Calibration.apply(t.estimateMin(), ratio) - t.doneMin()));
            if (remainingAll <= 0) {
                // Still open, but the time logged has reached its estimate. Planning more would invent work; dropping
                // it would hide it (and a replan would call it finished). It is listed so the student decides.
                unscheduled.add(new Unscheduled(t.id(), t.title(), 0, ReasonCode.ESTIMATE_USED_UP));
                continue;
            }
            LocalDate due = t.due();
            boolean overdue = due != null && due.isBefore(start);
            boolean steady;
            LocalDate effDue;
            int share;
            if (due == null) {
                steady = true;
                effDue = end;
                share = Calibration.roundUp((int) Math.ceil(remainingAll * Math.min(1.0, horizon / (double) UNDATED_PACE_DAYS)));
            } else if (overdue) {
                steady = false;
                effDue = start;
                share = remainingAll;
            } else if (due.isAfter(end)) {
                steady = true;
                effDue = end;
                long daysToDue = ChronoUnit.DAYS.between(start, due) + 1;
                share = Calibration.roundUp((int) Math.ceil(remainingAll * (double) horizon / daysToDue));
            } else {
                steady = false;
                effDue = due;
                share = remainingAll;
            }
            share = Math.min(share, remainingAll);
            int capBeforeDue = sum(cap, 0, index(start, effDue));
            works.add(new Work(t, effDue, overdue, steady, share, ratio, Priority.score(share, capBeforeDue, t.importance())));
        }
        works.sort(Comparator.comparing(Work::effDue)
                .thenComparing(Work::steady)
                .thenComparing(Comparator.comparingDouble(Work::score).reversed())
                .thenComparing(w -> -w.task().importance())
                .thenComparingLong(w -> w.task().id()));

        // 3. allocate within capacity
        int session = Math.max(MIN_CHUNK, Calibration.roundDown(limits.sessionLengthMin()));
        if (limits.tooBigObstacle()) session = Math.min(session, TOO_BIG_MAX_BLOCK);
        int[] planned = new int[horizon];
        List<List<Chunk>> perDay = new ArrayList<>();
        for (int i = 0; i < horizon; i++) perDay.add(new ArrayList<>());
        for (Work w : works) {
            int remaining = w.share();
            int last = index(start, w.effDue());
            int taskSession = w.task().maxBlockMin() == null ? session
                    : Math.max(MIN_CHUNK, Math.min(session, Calibration.roundDown(w.task().maxBlockMin())));
            boolean starterPending = w.task().starter();
            int minDay = 0; // after a starter, the rest of the task never comes before it
            Set<Integer> usedDays = new HashSet<>();
            for (int pass = 1; pass <= 3 && remaining > 0; pass++) {
                while (remaining > 0) {
                    int best = -1;
                    double bestScore = Double.MAX_VALUE;
                    int starterMin = Math.min(remaining, FirstSteps.MINUTES);
                    int minChunk = starterPending ? starterMin : pass == 3 ? GRAIN : Math.min(MIN_CHUNK, remaining);
                    for (int i = minDay; i <= last; i++) {
                        int free = cap[i] - planned[i];
                        if (free < minChunk) continue;
                        if (pass == 1 && usedDays.contains(i)) continue;
                        double load = cap[i] == 0 ? 1.0 : planned[i] / (double) cap[i];
                        double penalty = (i == last && last > 0 && !w.steady()) ? 0.25 : 0.0;
                        // a starter goes on the earliest day with room: the point is to begin soon
                        double s = starterPending ? i : load + penalty + i * 0.001;
                        if (s < bestScore) {
                            bestScore = s;
                            best = i;
                        }
                    }
                    if (best < 0) break;
                    int chunk;
                    if (starterPending) {
                        chunk = starterMin;
                    } else {
                        chunk = Calibration.roundDown(Math.min(remaining, Math.min(balanced(remaining, taskSession),
                                cap[best] - planned[best])));
                        // never leave a sliver: keep at least MIN_CHUNK for a later block when this one can spare it
                        int rest = remaining - chunk;
                        if (rest > 0 && rest < MIN_CHUNK && chunk - (MIN_CHUNK - rest) >= MIN_CHUNK) chunk -= MIN_CHUNK - rest;
                    }
                    if (chunk < GRAIN) break;
                    boolean lighter = best > firstFreeDay(cap, planned, last, minChunk, best);
                    perDay.get(best).add(new Chunk(w, chunk, lighter, false, starterPending));
                    planned[best] += chunk;
                    remaining -= chunk;
                    if (starterPending) {
                        minDay = best; // the main work may follow on the same day, never before it
                        starterPending = false;
                    } else {
                        usedDays.add(best);
                    }
                }
            }
            if (remaining > 0) {
                unscheduled.add(new Unscheduled(w.task().id(), w.task().title(), remaining,
                        w.steady() ? ReasonCode.NO_ROOM_THIS_WEEK : ReasonCode.OVER_CAPACITY));
            }
        }

        // 4. spaced retrieval review for exam preparation (only into spare capacity)
        for (Work w : works) {
            if (w.task().type() != TaskType.EXAM_PREP) continue;
            int first = -1;
            for (int i = 0; i < horizon && first < 0; i++) {
                for (Chunk c : perDay.get(i)) {
                    if (c.work() == w) {
                        first = i;
                        break;
                    }
                }
            }
            int r = first + 2;
            LocalDate realDue = w.task().due();
            if (first < 0 || r >= horizon) continue;
            if (realDue != null && start.plusDays(r).isAfter(realDue)) continue;
            if (cap[r] - planned[r] >= REVIEW_MIN) {
                perDay.get(r).add(new Chunk(w, REVIEW_MIN, false, true, false));
                planned[r] += REVIEW_MIN;
            }
        }

        // 5. lay out in time + reasons
        List<PlannedBlock> blocks = new ArrayList<>();
        LocalTime dayEnd = CapacityModel.dayEnd(limits);
        for (int i = 0; i < horizon; i++) {
            List<Chunk> chunks = perDay.get(i);
            if (chunks.isEmpty()) continue;
            LocalDate date = start.plusDays(i);
            int total = 0;
            for (int k = 0; k < chunks.size(); k++) {
                total += chunks.get(k).minutes();
                if (k < chunks.size() - 1) total += breakAfter(chunks.get(k).minutes());
            }
            LocalTime preferred = preferredStart(limits.preferredWindow());
            if (i == 0 && req.notBefore() != null) preferred = later(preferred, roundUpTime(req.notBefore()));
            LocalTime earliest = i == 0 && req.notBefore() != null
                    ? later(CapacityModel.DAY_START, roundUpTime(req.notBefore()))
                    : CapacityModel.DAY_START;
            LocalTime t = preferred;
            boolean shifted = false;
            if (minutesBetween(t, dayEnd) < total) {
                LocalTime candidate = dayEnd.minusMinutes(total);
                t = candidate.isBefore(earliest) ? earliest : candidate;
                shifted = limits.noStudyAfter() != null;
            }
            for (int k = 0; k < chunks.size(); k++) {
                Chunk c = chunks.get(k);
                boolean review = c.review();
                List<Reason> reasons = reasons(c, review, date, planned[i], cap[i], limits, shifted,
                        caps.get(i).lowEnergy(), session);
                blocks.add(new PlannedBlock(c.work().task().id(), c.work().task().title(), date, t,
                        t.plusMinutes(c.minutes()), c.minutes(), review ? BlockKind.REVIEW : BlockKind.WORK, reasons));
                t = t.plusMinutes(c.minutes());
                if (k < chunks.size() - 1) {
                    int b = breakAfter(c.minutes());
                    blocks.add(new PlannedBlock(null, "Break", date, t, t.plusMinutes(b), b, BlockKind.BREAK,
                            List.of(Reason.of(ReasonCode.BREAK_BETWEEN_BLOCKS, "minutes", b))));
                    t = t.plusMinutes(b);
                }
            }
        }

        List<DayLoad> days = new ArrayList<>();
        for (int i = 0; i < horizon; i++) {
            DayLoad c = caps.get(i);
            days.add(new DayLoad(c.date(), c.capacityMin(), planned[i], c.status(), c.lowEnergy()));
        }
        Feasibility feasibility = FeasibilityAnalyzer.analyze(works, days, limits, start);
        return new PlanResult(List.copyOf(blocks), List.copyOf(days), feasibility, List.copyOf(unscheduled), ratios);
    }

    private static List<Reason> reasons(Chunk c, boolean review, LocalDate date, int planned, int cap, Limits limits,
            boolean shifted, boolean lowEnergy, int session) {
        Work w = c.work();
        EngineTask t = w.task();
        List<Reason> out = new ArrayList<>();
        if (review) {
            out.add(Reason.of(ReasonCode.SPACED_REVIEW));
        }
        if (c.starter()) out.add(Reason.of(ReasonCode.STARTER_STEP, "minutes", c.minutes()));
        if (t.rescheduled() && !review) out.add(Reason.of(ReasonCode.RESCHEDULED_AFTER_MISS));
        if (w.overdue()) {
            out.add(Reason.of(ReasonCode.OVERDUE, "due", t.due()));
        } else if (w.steady()) {
            out.add(Reason.of(ReasonCode.STEADY_PACE, "due", t.due() == null ? "none" : t.due()));
        } else if (t.due() != null) {
            out.add(Reason.of(ReasonCode.DUE_DATE, "due", t.due(), "daysBefore", ChronoUnit.DAYS.between(date, t.due())));
        }
        if (t.importance() >= 4) out.add(Reason.of(ReasonCode.HIGH_IMPORTANCE, "importance", t.importance()));
        if (Math.abs(w.ratio() - 1.0) >= 0.05) {
            out.add(Reason.of(ReasonCode.CALIBRATED_ESTIMATE, "ratio", w.ratio(), "type", t.type()));
        }
        if (!review && t.maxBlockMin() != null) {
            out.add(Reason.of(ReasonCode.SHORTER_BLOCKS_AFTER_TOO_BIG, "minutes",
                    Math.max(MIN_CHUNK, Math.min(session, Calibration.roundDown(t.maxBlockMin())))));
        } else if (!review && w.share() > session) {
            out.add(Reason.of(ReasonCode.SESSION_LENGTH, "minutes", session));
        }
        if (c.lighterDay()) out.add(Reason.of(ReasonCode.LIGHTER_LOAD_DAY));
        if (lowEnergy) out.add(Reason.of(ReasonCode.LOW_ENERGY_DAY));
        if (shifted) {
            out.add(Reason.of(ReasonCode.SHIFTED_FOR_PROTECTED_EVENING, "cutoff", limits.noStudyAfter()));
        } else {
            out.add(Reason.of(ReasonCode.PREFERRED_WINDOW, "window", limits.preferredWindow()));
        }
        out.add(Reason.of(ReasonCode.WITHIN_DAILY_LIMIT, "planned", planned, "capacity", cap));
        return List.copyOf(out);
    }

    private static int firstFreeDay(int[] cap, int[] planned, int last, int minChunk, int fallback) {
        for (int i = 0; i <= last; i++) {
            if (cap[i] - planned[i] >= minChunk) return i;
        }
        return fallback;
    }

    static int breakAfter(int blockMinutes) {
        return blockMinutes >= 45 ? 10 : 5;
    }

    static LocalTime preferredStart(Window w) {
        return switch (w == null ? Window.AFTERNOON : w) {
            case MORNING -> LocalTime.of(9, 0);
            case AFTERNOON -> LocalTime.of(14, 0);
            case EVENING -> LocalTime.of(18, 0);
        };
    }

    /** Even pieces no longer than a session: 60 min with 50-min sessions is 30 + 30, not 50 + 10. */
    static int balanced(int remaining, int session) {
        int pieces = Math.max(1, (remaining + session - 1) / session);
        return Math.min(session, Calibration.roundUp((int) Math.ceil(remaining / (double) pieces)));
    }

    private static LocalTime roundUpTime(LocalTime t) {
        int m = t.getHour() * 60 + t.getMinute() + (t.getSecond() > 0 || t.getNano() > 0 ? 1 : 0);
        m = ((m + GRAIN - 1) / GRAIN) * GRAIN;
        return m >= 24 * 60 ? LocalTime.of(23, 55) : LocalTime.of(m / 60, m % 60);
    }

    private static LocalTime later(LocalTime a, LocalTime b) {
        return a.isAfter(b) ? a : b;
    }

    private static long minutesBetween(LocalTime a, LocalTime b) {
        return ChronoUnit.MINUTES.between(a, b);
    }

    private static int index(LocalDate start, LocalDate d) {
        return (int) ChronoUnit.DAYS.between(start, d);
    }

    private static int sum(int[] a, int from, int to) {
        int s = 0;
        for (int i = from; i <= to && i < a.length; i++) s += a[i];
        return s;
    }
}
