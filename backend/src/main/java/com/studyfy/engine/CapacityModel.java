package com.studyfy.engine;

import com.studyfy.engine.PlanModel.DayLoad;
import com.studyfy.engine.PlanModel.DayState;
import com.studyfy.engine.PlanModel.DayStatus;
import com.studyfy.engine.PlanModel.Limits;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * How many minutes may be planned on a day. Wellbeing rules are hard constraints here:
 * rest days are 0, the student's max minutes/day is never exceeded, low energy only ever lowers capacity,
 * and protected evenings shrink the usable window.
 */
public final class CapacityModel {
    public static final LocalTime DAY_START = LocalTime.of(7, 0);
    public static final LocalTime DEFAULT_END = LocalTime.of(22, 0);
    static final double LOW_ENERGY_FACTOR = 0.7;
    /** Share of the usable window that can hold work; the rest is breaks and slack. */
    static final double WINDOW_SHARE = 0.75;

    private CapacityModel() {}

    public static DayStatus status(LocalDate date, Limits limits, DayState state) {
        DayOfWeek dow = date.getDayOfWeek();
        if (limits.restDays().contains(dow)) return DayStatus.REST_DAY;
        if (!limits.studyDays().isEmpty() && !limits.studyDays().contains(dow)) return DayStatus.NOT_A_STUDY_DAY;
        if (state != null && state.availableMin() != null && state.availableMin() <= 0) return DayStatus.NO_TIME_TODAY;
        return DayStatus.STUDY;
    }

    public static LocalTime dayEnd(Limits limits) {
        LocalTime cutoff = limits.noStudyAfter();
        if (cutoff == null || cutoff.isAfter(DEFAULT_END)) return DEFAULT_END;
        return cutoff.isBefore(DAY_START.plusHours(1)) ? DAY_START.plusHours(1) : cutoff;
    }

    static int studyDaysPerWeek(Limits limits) {
        if (!limits.studyDays().isEmpty()) {
            return (int) limits.studyDays().stream().filter(d -> !limits.restDays().contains(d)).count();
        }
        return 7 - limits.restDays().size();
    }

    /** Capacity for the day in minutes (multiple of the grain), already net of work completed today. */
    public static DayLoad capacity(LocalDate date, Limits limits, DayState state, double reliability,
            LocalTime windowStart) {
        DayStatus status = status(date, limits, state);
        boolean lowEnergy = state != null && state.energy() != null && state.energy() <= 1;
        if (status != DayStatus.STUDY) return new DayLoad(date, 0, 0, status, lowEnergy);

        double base;
        if (state != null && state.availableMin() != null) {
            base = state.availableMin(); // the student said how much time they have today
        } else {
            int days = Math.max(1, studyDaysPerWeek(limits));
            double rel = Math.max(0.7, Math.min(1.0, reliability));
            base = (double) limits.weeklyMinutes() / days * rel;
        }
        if (lowEnergy) base *= LOW_ENERGY_FACTOR;
        LocalTime from = windowStart == null || windowStart.isBefore(DAY_START) ? DAY_START : windowStart;
        long window = Math.max(0, Duration.between(from, dayEnd(limits)).toMinutes());
        double cap = Math.min(base, Math.min(limits.maxMinutesPerDay(), window * WINDOW_SHARE));
        int completed = state == null ? 0 : state.completedMin();
        int net = Calibration.roundDown((int) Math.floor(cap) - completed);
        return new DayLoad(date, Math.max(0, net), 0, status, lowEnergy);
    }
}
