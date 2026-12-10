package com.studyfy.review;

import com.studyfy.engine.PlanModel.TaskType;
import com.studyfy.insight.ObservedStats;
import com.studyfy.insight.ObservedStats.DayKind;
import com.studyfy.insight.ObservedStats.TimeOfDay;
import com.studyfy.insight.Suggestions;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

public final class ReviewDtos {
    private ReviewDtos() {}

    public enum Choice { ACCEPT, KEEP }

    /** The student's answer; kind and toValue must match the suggestion currently shown. */
    public record DecisionRequest(@NotNull Suggestions.Kind kind, @NotBlank @Size(max = 20) String toValue,
            @NotNull Choice choice) {}

    public record CountsView(int done, int partial, int missed, int notLogged) {
        static CountsView of(ObservedStats.Counts c) {
            return new CountsView(c.done(), c.partial(), c.missed(), c.notLogged());
        }
    }

    public record DayView(LocalDate date, DayKind kind, int plannedMin, int loggedMin, int notLoggedMin,
            CountsView counts, boolean overMax) {}

    public record TimeView(TimeOfDay time, CountsView counts) {}

    public record EstimateView(TaskType type, int tasks, int estimateMin, int actualMin, double observedRatio,
            double plannerRatio) {}

    public record SuggestionView(Suggestions.Kind kind, String fromValue, String toValue, String title,
            String detail) {}

    /** The latest answer; no new suggestion is offered before nextSuggestionOn. */
    public record DecisionView(Suggestions.Kind kind, String fromValue, String toValue, String decision,
            LocalDate decidedOn, LocalDate nextSuggestionOn) {}

    /**
     * "What Studyfy has noticed": stated (self-reported) next to observed (from logs) over the last 28 days.
     * An observed value is null when there is not enough logging for it yet.
     */
    public record NoticedView(LocalDate from, LocalDate to, boolean hasData, Integer statedSessionMin,
            Integer avgSessionMin, int sessions, TimeOfDay statedTime, TimeOfDay bestTime, int bestTimeDone,
            int bestTimeLogged, int timesCompared, Integer statedWeeklyHours, Integer loggedMinPerWeek, int daysCovered,
            List<EstimateView> estimates) {}

    /**
     * The last 7 complete days. Counts come from the student's logs; "not logged" blocks are unknown, never missed.
     *
     * @param suggestion null when the logs show no clear pattern or the student answered one in the last 7 days
     */
    public record ReviewView(LocalDate from, LocalDate to, boolean hasData, int plannedMin, int loggedMin,
            int notLoggedMin, CountsView counts, int restDays, int restDaysKept, int daysOverMax,
            Integer maxMinutesPerDay, Integer avgSessionMin, List<DayView> days, List<TimeView> byTime,
            List<EstimateView> estimates, SuggestionView suggestion, DecisionView lastDecision) {}
}
