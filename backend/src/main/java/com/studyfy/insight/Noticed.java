package com.studyfy.insight;

import com.studyfy.insight.ObservedStats.Counts;
import com.studyfy.insight.ObservedStats.DayStat;
import com.studyfy.insight.ObservedStats.Period;
import com.studyfy.insight.ObservedStats.TimeOfDay;
import com.studyfy.insight.ObservedStats.TimeStat;

/**
 * "What Studyfy has noticed": what the student said next to what their logs show (pure Java, no Spring).
 * Each observation needs a minimum amount of logging before it is shown; below that it says so instead of
 * guessing. Nothing here changes a setting: changes are only ever suggested in the weekly review.
 */
public final class Noticed {
    private Noticed() {}

    static final int MIN_SESSIONS = 3;
    static final int MIN_LOGGED_PER_TIME = 3;
    static final int MIN_DAYS_FOR_A_WEEK = 7;

    /** Logged session length; averageMin is null when not enough sessions were logged. */
    public record Session(Integer statedMin, Integer averageMin, int sessions) {}

    /**
     * The time of day with the largest share of logged blocks done, among the {@code compared} times of day with
     * enough logs (when only one has enough, nothing was compared and the UI says so).
     */
    public record BestTime(TimeOfDay stated, TimeOfDay best, int done, int logged, int compared) {}

    /** Logged minutes per week since the first day with a plan or a log; null before a full week. */
    public record Week(Integer statedHours, Integer loggedMinPerWeek, int daysCovered) {}

    public record Summary(Session session, BestTime time, Week week) {}

    public static Summary of(Period p, Integer statedSessionMin, TimeOfDay statedTime, Integer statedHours) {
        return new Summary(session(p, statedSessionMin), bestTime(p, statedTime), week(p, statedHours));
    }

    static Session session(Period p, Integer stated) {
        boolean enough = p.sessions() >= MIN_SESSIONS && p.avgSessionMin() != null;
        return new Session(stated, enough ? p.avgSessionMin() : null, p.sessions());
    }

    static BestTime bestTime(Period p, TimeOfDay stated) {
        TimeStat best = null;
        int compared = 0;
        for (TimeStat t : p.byTime()) {
            Counts c = t.counts();
            if (c.logged() < MIN_LOGGED_PER_TIME) continue;
            compared++;
            if (best == null || share(c) > share(best.counts())
                    || (share(c) == share(best.counts()) && c.logged() > best.counts().logged())) {
                best = t;
            }
        }
        if (best == null) return new BestTime(stated, null, 0, 0, 0);
        return new BestTime(stated, best.time(), best.counts().done(), best.counts().logged(), compared);
    }

    static Week week(Period p, Integer stated) {
        DayStat first = p.days().stream().filter(d -> d.plannedMin() > 0 || d.loggedMin() > 0).findFirst().orElse(null);
        if (first == null) return new Week(stated, null, 0);
        int covered = (int) (p.to().toEpochDay() - first.date().toEpochDay()) + 1;
        Integer perWeek = covered < MIN_DAYS_FOR_A_WEEK ? null : (int) Math.round(p.loggedMin() * 7.0 / covered);
        return new Week(stated, perWeek, covered);
    }

    private static double share(Counts c) {
        return (double) c.done() / c.logged();
    }
}
