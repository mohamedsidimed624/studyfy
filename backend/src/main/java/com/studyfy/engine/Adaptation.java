package com.studyfy.engine;

import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.DayLoad;
import com.studyfy.engine.PlanModel.EngineTask;
import com.studyfy.engine.PlanModel.PlanResult;
import com.studyfy.engine.PlanModel.PlannedBlock;
import com.studyfy.engine.PlanModel.Reason;
import com.studyfy.engine.PlanModel.ReasonCode;
import com.studyfy.engine.PlanModel.Unscheduled;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.stream.Stream;

/**
 * Reason-aware adaptation (pure, deterministic). What the student reports about past blocks changes how the
 * remaining work is planned; the re-plan itself is an ordinary {@link Scheduler} run, so every capacity guarantee
 * (daily limit, rest days, protected evenings) still holds — missed work is never crammed. {@link #diff} explains
 * the difference between the current plan and the proposal so the student can accept or reject it.
 */
public final class Adaptation {
    private Adaptation() {}

    /** Why a block didn't (fully) happen — self-reported, never inferred. */
    public enum MissReason { TOO_BIG, LOW_ENERGY, UNEXPECTED, AVOIDED, RAN_OUT_OF_TIME }

    /** What happened to a past block. NOT_LOGGED is neutral: nothing is assumed about it. */
    public enum Outcome { DONE, PARTIAL, MISSED, NOT_LOGGED }

    public record PastBlock(long taskId, LocalDate date, int plannedMin, Outcome outcome, MissReason reason) {}

    /**
     * MOVED: the task's first changed block starts elsewhere. NEW_LENGTH: it starts at the same time but is longer or
     * shorter (fromMinutes → minutes). MORE_TIME: its blocks are unchanged and more were added after them (minutes =
     * the extra time, from toDate/toStart).
     */
    public enum ChangeKind { ADDED, MOVED, NEW_LENGTH, MORE_TIME, SHORTER_BLOCKS, STARTER_ADDED, DEFERRED, REMOVED, LIGHTER_DAY }

    /**
     * One explained difference between the current plan and a proposal. taskId is null for day-level changes.
     * fromMinutes is set only for NEW_LENGTH (the block's old length); null otherwise.
     */
    public record Change(ChangeKind kind, Long taskId, String title, LocalDate fromDate, LocalTime fromStart,
            LocalDate toDate, LocalTime toStart, Integer fromMinutes, int minutes, List<Reason> reasons) {}

    /** Blocks for a task are kept at or under this after the student says it felt too big. */
    public static final int TOO_BIG_BLOCK = 25;

    /**
     * Reason → action rules, applied to the open tasks before re-planning. The latest report per task counts.
     * <ul>
     *   <li>TOO_BIG → shorter blocks (≤ 25 min) from then on; the student can also split the task into steps</li>
     *   <li>AVOIDED (latest report) → start with a 10-minute first step; a later logged block clears it</li>
     *   <li>latest report is a miss or partial block (any reason) → its work is placed again, marked rescheduled</li>
     *   <li>LOW_ENERGY → today is planned lighter (see {@link #energyToday})</li>
     *   <li>UNEXPECTED, RAN_OUT_OF_TIME → no special rule; actual minutes feed calibration</li>
     *   <li>NOT_LOGGED → nothing is assumed; the work simply returns to the plan</li>
     * </ul>
     */
    public static List<EngineTask> adjust(List<EngineTask> tasks, List<PastBlock> past) {
        Map<Long, PastBlock> latest = new HashMap<>();
        Set<Long> tooBig = new HashSet<>();
        for (PastBlock b : sorted(past)) {
            if (b.outcome() == Outcome.NOT_LOGGED) continue; // neutral: nothing is assumed
            latest.put(b.taskId(), b);
            if (b.reason() == MissReason.TOO_BIG) tooBig.add(b.taskId()); // stays: the task felt too big
        }
        List<EngineTask> out = new ArrayList<>();
        for (EngineTask t : tasks) {
            PastBlock r = latest.get(t.id());
            boolean missed = r != null && (r.outcome() == Outcome.MISSED || r.outcome() == Outcome.PARTIAL);
            boolean big = tooBig.contains(t.id());
            boolean starter = t.starter() || (missed && r.reason() == MissReason.AVOIDED);
            if (!missed && !big && starter == t.starter()) {
                out.add(t);
                continue;
            }
            Integer maxBlock = big ? Integer.valueOf(TOO_BIG_BLOCK) : t.maxBlockMin();
            out.add(new EngineTask(t.id(), t.title(), t.type(), t.due(), t.importance(), t.estimateMin(), t.doneMin(),
                    maxBlock, starter, missed || t.rescheduled(), t.reestimated()));
        }
        return List.copyOf(out);
    }

    /** A low-energy report about a block today makes today a lighter day, like a low-energy check-in. */
    public static Integer energyToday(Integer checkInEnergy, List<PastBlock> past, LocalDate today) {
        boolean lowReported = past.stream()
                .anyMatch(b -> b.date().equals(today) && b.reason() == MissReason.LOW_ENERGY);
        return lowReported ? Integer.valueOf(1) : checkInEnergy;
    }

    /**
     * Explains how a proposal differs from the remaining part of the current plan.
     *
     * @param before the current plan's blocks that are still ahead (from now on)
     * @param beforeDays the current plan's day loads, for the lighter-day comparison
     * @param after the proposed plan
     * @param openTaskIds tasks that are still open (anything else was finished or removed)
     * @param past what happened to the current plan's earlier blocks
     */
    public static List<Change> diff(List<PlannedBlock> before, List<DayLoad> beforeDays, PlanResult after,
            Set<Long> openTaskIds, List<PastBlock> past) {
        Set<Long> reported = new TreeSet<>();
        past.stream().filter(p -> p.outcome() == Outcome.MISSED || p.outcome() == Outcome.PARTIAL)
                .forEach(p -> reported.add(p.taskId()));
        return diff(before, beforeDays, after, openTaskIds, past, reported);
    }

    /** As below, treating work that has no blocks in either plan as already known. */
    public static List<Change> diff(List<PlannedBlock> before, List<DayLoad> beforeDays, PlanResult after,
            Set<Long> openTaskIds, List<PastBlock> past, Set<Long> reportedNow) {
        Set<Long> known = new TreeSet<>();
        after.unscheduled().forEach(u -> known.add(u.taskId()));
        return diff(before, beforeDays, after, openTaskIds, past, reportedNow, known);
    }

    /**
     * As above, when {@code past} also holds older history.
     *
     * @param reportedNow tasks with a block reported as partly done or not done against the current plan: only for
     *                    them is a miss reason news; for the rest it is carried over from an older plan
     * @param unscheduledBefore tasks the current plan already listed as not fitting; any other task that gets no
     *                    time at all is new work that doesn't fit, and is listed as such (never dropped silently)
     */
    public static List<Change> diff(List<PlannedBlock> before, List<DayLoad> beforeDays, PlanResult after,
            Set<Long> openTaskIds, List<PastBlock> past, Set<Long> reportedNow, Set<Long> unscheduledBefore) {
        Map<Long, List<PlannedBlock>> b = byTask(before);
        Map<Long, List<PlannedBlock>> a = byTask(after.blocks());
        Map<Long, Unscheduled> unscheduled = new HashMap<>();
        after.unscheduled().forEach(u -> unscheduled.put(u.taskId(), u));
        Set<Long> notLogged = new TreeSet<>();
        past.stream().filter(p -> p.outcome() == Outcome.NOT_LOGGED).forEach(p -> notLogged.add(p.taskId()));
        Map<LocalDate, Integer> beforePlanned = new HashMap<>();
        beforeDays.forEach(d -> beforePlanned.put(d.date(), d.plannedMin()));
        List<DayLoad> lighterDays = after.days().stream().filter(d -> d.lowEnergy() && beforePlanned.get(d.date()) != null
                && d.plannedMin() < beforePlanned.get(d.date())).toList();
        Set<LocalDate> lighter = new TreeSet<>();
        lighterDays.forEach(d -> lighter.add(d.date()));

        Set<Long> ids = new TreeSet<>(b.keySet());
        ids.addAll(a.keySet());
        List<Change> changes = new ArrayList<>();
        for (long id : ids) {
            List<PlannedBlock> bl = b.getOrDefault(id, List.of());
            List<PlannedBlock> al = a.getOrDefault(id, List.of());
            int bMin = minutes(bl);
            int aMin = minutes(al);
            String title = !al.isEmpty() ? al.get(0).title() : bl.get(0).title();
            Unscheduled u = unscheduled.get(id);

            if (bl.isEmpty()) {
                PlannedBlock first = al.get(0);
                changes.add(new Change(ChangeKind.ADDED, id, title, null, null, first.date(), first.start(), null, aMin,
                        reasons(al, bl, notLogged.contains(id), true)));
                continue;
            }
            if (al.isEmpty()) {
                PlannedBlock first = bl.get(0);
                if (u != null) {
                    changes.add(new Change(ChangeKind.DEFERRED, id, title, first.date(), first.start(), null, null, null,
                            bMin, List.of(Reason.of(u.reason()))));
                } else {
                    changes.add(new Change(ChangeKind.REMOVED, id, title, first.date(), first.start(), null, null, null,
                            bMin, List.of(Reason.of(ReasonCode.TASK_FINISHED))));
                }
                continue;
            }
            if (!signature(bl).equals(signature(al))) {
                PlannedBlock from = firstDifferent(bl, al);
                // every current block is unchanged and the proposal adds more after them
                boolean moreTime = al.size() > bl.size() && signature(al).subList(0, bl.size()).equals(signature(bl));
                PlannedBlock to = moreTime ? al.get(bl.size()) : al.get(Math.min(bl.indexOf(from), al.size() - 1));
                boolean sameStart = from.date().equals(to.date()) && from.start().equals(to.start());
                boolean starterNow = has(al, ReasonCode.STARTER_STEP) && !has(bl, ReasonCode.STARTER_STEP);
                boolean tooBig = has(al, ReasonCode.SHORTER_BLOCKS_AFTER_TOO_BIG);
                // the student's session length went down (e.g. a review suggestion they accepted)
                boolean shorterSessions = sessionCap(al) < sessionCap(bl) && max(al) < max(bl);
                boolean shorterNow = (tooBig && max(al) < max(bl)) || shorterSessions;
                ChangeKind kind = starterNow ? ChangeKind.STARTER_ADDED
                        : shorterNow ? ChangeKind.SHORTER_BLOCKS
                        : moreTime ? ChangeKind.MORE_TIME
                        : sameStart ? ChangeKind.NEW_LENGTH : ChangeKind.MOVED;
                PlannedBlock target = starterNow ? first(al, ReasonCode.STARTER_STEP) : to;
                List<Reason> why = reasons(al, bl, notLogged.contains(id), reportedNow.contains(id));
                if (kind == ChangeKind.SHORTER_BLOCKS && !tooBig) why = sessionFirst(al, why);
                if (lighter.contains(from.date()) && !target.date().equals(from.date())) {
                    why = Stream.concat(Stream.of(Reason.of(ReasonCode.MOVED_OFF_LIGHTER_DAY, "day", from.date())),
                            why.stream()).distinct().toList();
                }
                int minutes = switch (kind) {
                    case MOVED, NEW_LENGTH -> to.minutes();
                    case MORE_TIME -> aMin - bMin;
                    default -> aMin;
                };
                changes.add(new Change(kind, id, title, from.date(), from.start(), target.date(), target.start(),
                        kind == ChangeKind.NEW_LENGTH ? from.minutes() : null, minutes, why));
            }
            if (u != null && aMin < bMin) {
                changes.add(new Change(ChangeKind.DEFERRED, id, title, null, null, null, null, null, bMin - aMin,
                        List.of(Reason.of(u.reason()))));
            }
        }

        for (Unscheduled un : after.unscheduled()) {
            if (b.containsKey(un.taskId()) || a.containsKey(un.taskId()) || unscheduledBefore.contains(un.taskId())) continue;
            changes.add(new Change(ChangeKind.DEFERRED, un.taskId(), un.title(), null, null, null, null, null, un.minutes(),
                    List.of(Reason.of(un.reason()))));
        }
        for (DayLoad d : lighterDays) {
            changes.add(new Change(ChangeKind.LIGHTER_DAY, null, "A lighter day", d.date(), null, d.date(), null, null,
                    beforePlanned.get(d.date()) - d.plannedMin(), List.of(Reason.of(ReasonCode.LOW_ENERGY_DAY))));
        }
        changes.sort(Comparator.comparingInt((Change c) -> c.kind().ordinal())
                .thenComparing(c -> c.toDate() != null ? c.toDate() : c.fromDate() != null ? c.fromDate() : LocalDate.MAX)
                .thenComparing(c -> c.taskId() == null ? Long.MAX_VALUE : c.taskId()));
        return List.copyOf(changes);
    }

    /** Block length the planner allowed for these blocks (from their session-length reason); MAX_VALUE if none. */
    static int sessionCap(List<PlannedBlock> blocks) {
        int cap = Integer.MAX_VALUE;
        for (PlannedBlock pb : blocks) {
            for (Reason r : pb.reasons()) {
                if (r.code() == ReasonCode.SESSION_LENGTH && r.params().containsKey("minutes")) {
                    cap = Math.min(cap, Integer.parseInt(r.params().get("minutes")));
                }
            }
        }
        return cap;
    }

    /** Puts the session-length reason first: it is why these blocks are shorter now. */
    private static List<Reason> sessionFirst(List<PlannedBlock> blocks, List<Reason> rest) {
        LinkedHashSet<Reason> out = new LinkedHashSet<>();
        blocks.stream().flatMap(pb -> pb.reasons().stream()).filter(r -> r.code() == ReasonCode.SESSION_LENGTH)
                .findFirst().ifPresent(out::add);
        out.addAll(rest);
        return List.copyOf(out);
    }

    /**
     * The most specific reasons first: what the student reported, then the planner's own main reason. A reason the
     * task's blocks already carried before (say, "felt too big" from last week) is not news, so it only explains this
     * change if the task has a new report against the current plan.
     */
    private static List<Reason> reasons(List<PlannedBlock> blocks, List<PlannedBlock> before, boolean notLogged,
            boolean reported) {
        Set<ReasonCode> adaptive = Set.of(ReasonCode.RESCHEDULED_AFTER_MISS, ReasonCode.STARTER_STEP,
                ReasonCode.SHORTER_BLOCKS_AFTER_TOO_BIG, ReasonCode.LOW_ENERGY_DAY);
        LinkedHashSet<Reason> out = new LinkedHashSet<>();
        for (PlannedBlock pb : blocks) {
            for (Reason r : pb.reasons()) {
                if (adaptive.contains(r.code()) && (reported || !has(before, r.code()))) out.add(r);
            }
        }
        if (notLogged) out.add(Reason.of(ReasonCode.NOT_LOGGED_RETURNED));
        PlannedBlock first = blocks.get(0);
        first.reasons().stream().filter(r -> !adaptive.contains(r.code())).findFirst().ifPresent(out::add);
        if (out.isEmpty()) out.add(Reason.of(ReasonCode.WITHIN_DAILY_LIMIT, "planned", first.minutes(), "capacity", first.minutes()));
        return List.copyOf(out);
    }

    private static Map<Long, List<PlannedBlock>> byTask(List<PlannedBlock> blocks) {
        Map<Long, List<PlannedBlock>> m = new TreeMap<>();
        blocks.stream().filter(x -> x.kind() != BlockKind.BREAK && x.taskId() != null)
                .sorted(Comparator.comparing(PlannedBlock::date).thenComparing(PlannedBlock::start))
                .forEach(x -> m.computeIfAbsent(x.taskId(), k -> new ArrayList<>()).add(x));
        return m;
    }

    private static List<String> signature(List<PlannedBlock> blocks) {
        return blocks.stream().map(x -> x.date() + "T" + x.start() + "/" + x.minutes()).toList();
    }

    private static PlannedBlock firstDifferent(List<PlannedBlock> before, List<PlannedBlock> after) {
        for (int i = 0; i < before.size(); i++) {
            if (i >= after.size()) return before.get(i);
            PlannedBlock x = before.get(i);
            PlannedBlock y = after.get(i);
            if (!x.date().equals(y.date()) || !x.start().equals(y.start()) || x.minutes() != y.minutes()) return x;
        }
        return before.get(before.size() - 1);
    }

    private static boolean has(List<PlannedBlock> blocks, ReasonCode code) {
        return blocks.stream().anyMatch(x -> x.reasons().stream().anyMatch(r -> r.code() == code));
    }

    private static PlannedBlock first(List<PlannedBlock> blocks, ReasonCode code) {
        return blocks.stream().filter(x -> x.reasons().stream().anyMatch(r -> r.code() == code)).findFirst()
                .orElse(blocks.get(0));
    }

    private static int minutes(List<PlannedBlock> blocks) {
        return blocks.stream().mapToInt(PlannedBlock::minutes).sum();
    }

    private static int max(List<PlannedBlock> blocks) {
        return blocks.stream().mapToInt(PlannedBlock::minutes).max().orElse(0);
    }

    private static List<PastBlock> sorted(List<PastBlock> past) {
        List<PastBlock> s = new ArrayList<>(past);
        s.sort(Comparator.comparing(PastBlock::date));
        return s;
    }
}
