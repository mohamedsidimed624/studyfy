package com.studyfy.engine;

import com.studyfy.engine.PlanModel.Reason;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

/** Turns reason codes into plain, neutral English. No clinical, judgemental or guilt language. */
public final class Explainer {
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEE d MMM", Locale.ENGLISH);

    private Explainer() {}

    public static List<String> explain(List<Reason> reasons) {
        return reasons.stream().map(Explainer::text).toList();
    }

    public static String text(Reason r) {
        var p = r.params();
        return switch (r.code()) {
            case DUE_DATE -> {
                long days = Long.parseLong(p.get("daysBefore"));
                yield days == 0
                        ? "Due " + day(LocalDate.parse(p.get("due"))) + " — planned on the due day itself."
                        : "Due " + day(LocalDate.parse(p.get("due"))) + " — this leaves " + days + " day"
                                + (days == 1 ? "" : "s") + " of margin.";
            }
            case OVERDUE -> "Past its due date (" + day(LocalDate.parse(p.get("due")))
                    + "), so it comes first. You could also ask for an extension.";
            case STEADY_PACE -> "none".equals(p.get("due"))
                    ? "No deadline, so a steady share is planned this week."
                    : "Due " + day(LocalDate.parse(p.get("due")))
                            + " — a steady share is planned this week instead of a last-minute push.";
            case HIGH_IMPORTANCE -> "You marked this as important (" + p.get("importance") + "/5).";
            case CALIBRATED_ESTIMATE -> "Your " + typeName(p.get("type")) + " tasks have taken about "
                    + p.get("ratio") + "× your estimates, so this is sized to match.";
            case SESSION_LENGTH -> "Split into blocks of up to " + duration(Integer.parseInt(p.get("minutes")))
                    + ", your preferred session length.";
            case WITHIN_DAILY_LIMIT -> "Keeps this day at " + duration(Integer.parseInt(p.get("planned"))) + " of the "
                    + duration(Integer.parseInt(p.get("capacity"))) + " you have.";
            case PREFERRED_WINDOW -> "In your preferred " + p.get("window").toLowerCase(Locale.ROOT) + " window.";
            case SHIFTED_FOR_PROTECTED_EVENING -> "Placed earlier so your time after "
                    + LocalTime.parse(p.get("cutoff")) + " stays free.";
            case LIGHTER_LOAD_DAY -> "Placed on a lighter day to spread your week evenly.";
            case LOW_ENERGY_DAY -> "You reported low energy, so this day is planned lighter.";
            case SPACED_REVIEW -> "A short review a couple of days later — spacing out practice is one of the "
                    + "better-supported study techniques.";
            case BREAK_BETWEEN_BLOCKS -> "A " + p.get("minutes") + "-minute break between blocks.";
            case OVER_CAPACITY -> "Doesn't fit before its due date within your limits.";
            case NO_ROOM_THIS_WEEK -> "No room left this week within your limits — it continues next week.";
            case SHORTER_BLOCKS_AFTER_TOO_BIG -> "You said this felt too big, so it is planned in shorter blocks of up to "
                    + duration(Integer.parseInt(p.get("minutes"))) + ".";
            case STARTER_STEP -> "Starts with a " + p.get("minutes")
                    + "-minute first step, to make getting going easier.";
            case RESCHEDULED_AFTER_MISS -> "Placed again because an earlier block didn't go as planned — within your limits, "
                    + "nothing doubled up.";
            case NOT_LOGGED_RETURNED -> "Earlier blocks weren't logged, so their work is back in the plan.";
            case TASK_FINISHED -> "Finished or removed, so it no longer needs time.";
            case MOVED_OFF_LIGHTER_DAY -> "Moved off " + day(LocalDate.parse(p.get("day")))
                    + ", which is planned lighter because you reported low energy.";
            case ESTIMATE_USED_UP -> "You've logged the time it was expected to take, so no more is planned. "
                    + "Finished? Tick it off in What matters. Not yet? Give it a bigger estimate there.";
        };
    }

    static String typeName(String type) {
        return switch (type) {
            case "PROBLEM_SET" -> "problem-set";
            case "EXAM_PREP" -> "exam-prep";
            default -> type.toLowerCase(Locale.ROOT);
        };
    }

    public static String day(LocalDate d) {
        return DAY.format(d);
    }

    public static String duration(int minutes) {
        int h = minutes / 60;
        int m = minutes % 60;
        if (h == 0) return m + " min";
        return m == 0 ? h + " h" : h + " h " + m + " min";
    }
}
