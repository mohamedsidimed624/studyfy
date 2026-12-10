package com.studyfy.insight;

import com.studyfy.insight.ObservedStats.Counts;
import com.studyfy.insight.ObservedStats.Period;
import com.studyfy.insight.ObservedStats.TimeOfDay;
import java.util.Locale;
import java.util.Optional;

/**
 * At most one suggestion per review, chosen by fixed rules from the student's own logs (pure Java, no Spring).
 * The rules only ever propose a lighter or better-placed week, never more work, and only when the logs show a
 * clear pattern. Nothing changes until the student accepts; the plan change then arrives as a previewed replan.
 *
 * <p>Order (the first rule that fires wins): shorter blocks → a different time of day → fewer weekly hours.
 */
public final class Suggestions {
    private Suggestions() {}

    public enum Kind { SESSION_LENGTH, PREFERRED_TIME, WEEKLY_HOURS }

    /** The student's current settings; preferredTime and weeklyHours may be unset. */
    public record Current(int sessionLengthMin, TimeOfDay preferredTime, Integer weeklyHours) {}

    /** fromValue/toValue are the stored setting values (minutes, a time of day, or hours). */
    public record Suggestion(Kind kind, String fromValue, String toValue, String title, String detail) {}

    /** Fewest logged blocks before any pattern is read. */
    static final int MIN_LOGGED = 4;
    /** Shorter blocks: at least this many blocks partly done or "too big", and at least a third of logged blocks. */
    static final int MIN_STRUGGLED = 3;
    static final int MIN_SESSION_MIN = 25;
    /** Time of day: each compared time needs this many logged blocks and a gap of at least 25 points. */
    static final int MIN_LOGGED_PER_TIME = 3;
    static final double MIN_TIME_GAP = 0.25;
    /** Weekly hours: below 60 % of planned minutes logged, with under 30 % of planned minutes unknown. */
    static final int MIN_LOGGED_FOR_HOURS = 5;

    public static Optional<Suggestion> pick(Period p, Current c) {
        return sessionLength(p, c).or(() -> preferredTime(p, c)).or(() -> weeklyHours(p, c));
    }

    static Optional<Suggestion> sessionLength(Period p, Current c) {
        int logged = p.counts().logged();
        if (logged < MIN_LOGGED || p.struggled() < MIN_STRUGGLED || p.struggled() * 3 < logged) return Optional.empty();
        int base = p.struggledPlannedMin() / p.struggled();
        int suggested = Math.max(MIN_SESSION_MIN, base * 4 / 5 / 5 * 5);
        if (suggested >= base || suggested >= c.sessionLengthMin()) return Optional.empty();
        return Optional.of(new Suggestion(Kind.SESSION_LENGTH, String.valueOf(c.sessionLengthMin()),
                String.valueOf(suggested),
                "Try " + suggested + "-minute study blocks?",
                "In these 7 days, " + p.struggled() + " of " + logged + " logged blocks were only partly done or "
                        + "felt too big. They were planned at about " + base + " minutes. Shorter blocks might fit "
                        + "your days better. Accepting changes your session length from " + c.sessionLengthMin()
                        + " to " + suggested + " minutes; your plan changes only when you accept the update."));
    }

    static Optional<Suggestion> preferredTime(Period p, Current c) {
        if (c.preferredTime() == null) return Optional.empty();
        Counts pref = p.time(c.preferredTime()).counts();
        if (pref.logged() < MIN_LOGGED_PER_TIME) return Optional.empty();
        TimeOfDay best = null;
        double bestShare = -1;
        for (TimeOfDay t : TimeOfDay.values()) {
            Counts k = p.time(t).counts();
            if (t == c.preferredTime() || k.logged() < MIN_LOGGED_PER_TIME) continue;
            double share = (double) k.done() / k.logged();
            if (share > bestShare) {
                best = t;
                bestShare = share;
            }
        }
        double prefShare = (double) pref.done() / pref.logged();
        if (best == null || bestShare - prefShare < MIN_TIME_GAP) return Optional.empty();
        Counts b = p.time(best).counts();
        return Optional.of(new Suggestion(Kind.PREFERRED_TIME, c.preferredTime().name(), best.name(),
                "Plan more study in the " + name(best) + "?",
                "In these 7 days you finished " + b.done() + " of " + b.logged() + " logged " + name(best)
                        + " blocks and " + pref.done() + " of " + pref.logged() + " " + name(c.preferredTime())
                        + " blocks. Accepting makes the " + name(best) + " your preferred time, so new blocks "
                        + "go there first; your plan changes only when you accept the update."));
    }

    static Optional<Suggestion> weeklyHours(Period p, Current c) {
        Integer h = c.weeklyHours();
        if (h == null || h < 2 || p.counts().logged() < MIN_LOGGED_FOR_HOURS || p.plannedMin() == 0) {
            return Optional.empty();
        }
        boolean mostlyKnown = p.notLoggedMin() * 10 < p.plannedMin() * 3;
        boolean wellBelow = p.loggedMin() * 10 < p.plannedMin() * 6;
        if (!mostlyKnown || !wellBelow) return Optional.empty();
        int suggested = (int) Math.ceil(h * (double) p.loggedMin() / p.plannedMin() * 1.1);
        suggested = Math.max(1, Math.min(h - 1, suggested));
        return Optional.of(new Suggestion(Kind.WEEKLY_HOURS, String.valueOf(h), String.valueOf(suggested),
                "Plan for " + suggested + " hours a week instead of " + h + "?",
                "In these 7 days you logged " + duration(p.loggedMin()) + " of the " + duration(p.plannedMin())
                        + " planned. A week you can finish might suit you better, and Studyfy still tells you when "
                        + "a deadline needs more time. Your plan changes only when you accept the update."));
    }

    static String name(TimeOfDay t) {
        return t.name().toLowerCase(Locale.ROOT);
    }

    static String duration(int min) {
        if (min < 60) return min + " min";
        return min % 60 == 0 ? (min / 60) + " h" : (min / 60) + " h " + (min % 60) + " min";
    }
}
