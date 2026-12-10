package com.studyfy.engine;

import com.studyfy.engine.PlanModel.DayLoad;
import com.studyfy.engine.PlanModel.DayStatus;
import com.studyfy.engine.PlanModel.DeadlineCheck;
import com.studyfy.engine.PlanModel.Feasibility;
import com.studyfy.engine.PlanModel.Limits;
import com.studyfy.engine.PlanModel.Option;
import com.studyfy.engine.PlanModel.OptionType;
import com.studyfy.engine.PlanModel.Verdict;
import com.studyfy.engine.Scheduler.Work;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.TreeSet;

/**
 * Checks, for every deadline, whether the work due by then fits the capacity available by then
 * (prefix sums — the exact condition under which earliest-deadline-first placement succeeds).
 * Never changes the plan: it reports a verdict and options; the student chooses.
 */
public final class FeasibilityAnalyzer {
    static final double TIGHT = 0.85;
    static final double TIGHT_OVERCOMMITTER = 0.75;

    private FeasibilityAnalyzer() {}

    static Feasibility analyze(List<Work> works, List<DayLoad> days, Limits limits, LocalDate start) {
        double tight = limits.overcommitObstacle() ? TIGHT_OVERCOMMITTER : TIGHT;
        LocalDate end = days.get(days.size() - 1).date();
        TreeSet<LocalDate> dues = new TreeSet<>();
        for (Work w : works) dues.add(w.effDue());

        List<DeadlineCheck> checks = new ArrayList<>();
        Verdict overall = Verdict.ON_TRACK;
        DeadlineCheck worst = null;
        double worstRatio = -1;
        for (LocalDate d : dues) {
            boolean horizonEnd = d.equals(end);
            int required = 0;
            List<Long> ids = new ArrayList<>();
            for (Work w : works) {
                if (!w.effDue().isAfter(d)) {
                    required += w.share();
                    if (w.effDue().equals(d)) ids.add(w.task().id());
                }
            }
            int available = availableThrough(days, d);
            double ratio = available == 0 ? (required > 0 ? Double.MAX_VALUE : 0) : required / (double) available;
            Verdict v;
            if (ratio > 1.0) {
                boolean onlySteady = horizonEnd && works.stream()
                        .filter(w -> w.effDue().equals(d)).allMatch(Work::steady)
                        && checks.stream().noneMatch(c -> c.verdict() == Verdict.OVERCOMMITTED);
                // Work that is only due later and does not fit this week is "tight", not overcommitted.
                v = onlySteady && fitsWithoutSteady(works, days, d) ? Verdict.TIGHT : Verdict.OVERCOMMITTED;
            } else if (ratio > tight) {
                v = Verdict.TIGHT;
            } else {
                v = Verdict.ON_TRACK;
            }
            DeadlineCheck check = new DeadlineCheck(d, required, available, List.copyOf(ids), v);
            checks.add(check);
            if (v.ordinal() > overall.ordinal()) overall = v;
            if (ratio > worstRatio) {
                worstRatio = ratio;
                worst = check;
            }
        }
        int requiredAll = works.stream().mapToInt(Work::share).sum();
        int availableAll = days.stream().mapToInt(DayLoad::capacityMin).sum();
        List<Option> options = overall == Verdict.ON_TRACK || worst == null
                ? List.of()
                : options(overall, worst, works, days, limits, tight, start);
        return new Feasibility(overall, requiredAll, availableAll, List.copyOf(checks), options);
    }

    private static boolean fitsWithoutSteady(List<Work> works, List<DayLoad> days, LocalDate d) {
        int required = works.stream().filter(w -> !w.steady() && !w.effDue().isAfter(d)).mapToInt(Work::share).sum();
        return required <= availableThrough(days, d);
    }

    private static int availableThrough(List<DayLoad> days, LocalDate d) {
        int sum = 0;
        for (DayLoad day : days) {
            if (!day.date().isAfter(d)) sum += day.capacityMin();
        }
        return sum;
    }

    private static List<Option> options(Verdict verdict, DeadlineCheck worst, List<Work> works, List<DayLoad> days,
            Limits limits, double tight, LocalDate start) {
        int deficit = verdict == Verdict.OVERCOMMITTED
                ? worst.requiredMin() - worst.availableMin()
                : (int) Math.ceil(worst.requiredMin() - worst.availableMin() * tight);
        final int need = Math.max(PlanModel.GRAIN, Calibration.roundUp(deficit));
        List<Work> group = new ArrayList<>(works.stream().filter(w -> !w.effDue().isAfter(worst.due())).toList());
        List<Option> out = new ArrayList<>();
        String by = Explainer.day(worst.due());

        // 1. defer lower-priority work in the crunch. Only work that matters less than the most important task in
        //    this stretch is offered: deferring the top-priority work (or a lone task) would be an extension, not a
        //    trade-off, and option 4 covers that.
        group.sort(Comparator.comparingInt((Work w) -> w.task().importance())
                .thenComparingDouble(Work::score).thenComparingLong(w -> w.task().id()));
        int top = group.stream().mapToInt(w -> w.task().importance()).max().orElse(0);
        int freed = 0;
        List<Work> deferred = new ArrayList<>();
        for (Work w : group) {
            if (freed >= need || w.task().importance() >= top) break;
            freed += w.share();
            deferred.add(w);
        }
        if (!deferred.isEmpty()) {
            Work first = deferred.get(0);
            int more = deferred.size() - 1;
            String text = more == 0
                    ? "Move “" + first.task().title() + "” to after " + by + " — it matters less to you ("
                            + first.task().importance() + "/5) than the rest of this stretch."
                    : "Move “" + first.task().title() + "” and " + more + " more lower-priority task" + (more == 1 ? "" : "s")
                            + " to after " + by + " — they matter less to you than the rest of this stretch.";
            out.add(new Option(OptionType.DEFER_LOWER_IMPORTANCE, text,
                    deferred.stream().map(w -> w.task().id()).toList(), freed));
        }

        // 2. reduce scope of the largest piece
        group.stream().max(Comparator.comparingInt(Work::share).thenComparingLong(w -> -w.task().id())).ifPresent(w -> {
            int cut = Math.max(PlanModel.GRAIN, Math.min(need, Calibration.roundDown((int) (w.share() * 0.3))));
            out.add(new Option(OptionType.REDUCE_SCOPE,
                    "Aim for a lighter version of “" + w.task().title() + "” (about " + Explainer.duration(cut) + " less).",
                    List.of(w.task().id()), cut));
        });

        // 3. a spare day that is not a rest day (rest days always stay protected)
        for (DayLoad day : days) {
            if (day.status() == DayStatus.NOT_A_STUDY_DAY && !day.date().isAfter(worst.due())) {
                int possible = Math.min(limits.maxMinutesPerDay(), Calibration.roundDown(limits.weeklyMinutes() / 7));
                out.add(new Option(OptionType.USE_SPARE_DAY,
                        "Add some study time on " + Explainer.day(day.date())
                                + " — it is not one of your study days. Your rest days stay protected.",
                        List.of(), Math.max(PlanModel.GRAIN, possible)));
                break;
            }
        }

        // 4. ask for an extension on the earliest real deadline in the crunch
        group.stream().filter(w -> w.task().due() != null)
                .min(Comparator.comparing((Work w) -> w.task().due()).thenComparingLong(w -> w.task().id()))
                .ifPresent(w -> out.add(new Option(OptionType.ASK_FOR_EXTENSION,
                        "Ask for an extension on “" + w.task().title() + "”"
                                + (w.overdue() ? " (it is past its due date)." : " (due " + Explainer.day(w.task().due()) + ")."),
                        List.of(w.task().id()), 0)));

        if (verdict == Verdict.TIGHT) {
            long slackDays = ChronoUnit.DAYS.between(start, worst.due());
            out.add(new Option(OptionType.KEEP_AS_IS,
                    "Keep the plan as it is — it fits, with little slack" + (slackDays > 0 ? " before " + by : "") + ".",
                    List.of(), 0));
        }
        return List.copyOf(out);
    }
}
