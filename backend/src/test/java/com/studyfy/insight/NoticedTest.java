package com.studyfy.insight;

import static org.assertj.core.api.Assertions.assertThat;

import com.studyfy.insight.Noticed.BestTime;
import com.studyfy.insight.Noticed.Summary;
import com.studyfy.insight.Noticed.Week;
import com.studyfy.insight.ObservedStats.Counts;
import com.studyfy.insight.ObservedStats.DayKind;
import com.studyfy.insight.ObservedStats.DayStat;
import com.studyfy.insight.ObservedStats.Period;
import com.studyfy.insight.ObservedStats.TimeOfDay;
import com.studyfy.insight.ObservedStats.TimeStat;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class NoticedTest {
    static final LocalDate TO = LocalDate.of(2026, 12, 13);
    static final Counts NONE = Counts.ZERO;

    /** 28 days ending on TO; data starts {@code dataDays} days before the end, logging {@code logged} minutes. */
    static Period period(int dataDays, int logged, Integer avg, int sessions, Counts morning, Counts afternoon, Counts evening) {
        LocalDate from = TO.minusDays(27);
        List<DayStat> days = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(TO); d = d.plusDays(1)) {
            boolean data = dataDays > 0 && !d.isBefore(TO.minusDays(dataDays - 1L));
            days.add(new DayStat(d, DayKind.STUDY, data ? 60 : 0, 0, 0, NONE, false));
        }
        return new Period(from, TO, days, List.of(new TimeStat(TimeOfDay.MORNING, morning),
                new TimeStat(TimeOfDay.AFTERNOON, afternoon), new TimeStat(TimeOfDay.EVENING, evening)),
                NONE, 0, logged, 0, 0, 0, 0, 0, 0, avg, sessions);
    }

    @Test
    void sessionLengthOnlyWithEnoughSessions() {
        assertThat(Noticed.of(period(7, 390, 39, 10, NONE, NONE, NONE), 50, null, null).session())
                .isEqualTo(new Noticed.Session(50, 39, 10));
        assertThat(Noticed.of(period(7, 60, 30, 2, NONE, NONE, NONE), 50, null, null).session().averageMin())
                .as("2 sessions are not enough").isNull();
    }

    @Test
    void bestTimeIsTheLargestShareDoneAmongTimesWithEnoughLogs() {
        Period p = period(7, 0, null, 0, new Counts(3, 1, 0, 0), new Counts(2, 0, 0, 0), new Counts(1, 2, 1, 1));
        // morning 3 of 4 (75 %); afternoon has only 2 logged; evening 1 of 4
        assertThat(Noticed.of(p, null, TimeOfDay.EVENING, null).time())
                .isEqualTo(new BestTime(TimeOfDay.EVENING, TimeOfDay.MORNING, 3, 4, 2));
        Period few = period(7, 0, null, 0, new Counts(2, 0, 0, 0), NONE, NONE);
        assertThat(Noticed.of(few, null, TimeOfDay.MORNING, null).time())
                .isEqualTo(new BestTime(TimeOfDay.MORNING, null, 0, 0, 0));
        Period one = period(7, 0, null, 0, new Counts(2, 1, 0, 0), NONE, NONE);
        assertThat(Noticed.of(one, null, null, null).time().compared()).as("one time of day: nothing compared").isEqualTo(1);
    }

    @Test
    void tiesGoToTheTimeWithMoreLogs() {
        Period p = period(7, 0, null, 0, new Counts(3, 0, 0, 0), NONE, new Counts(4, 0, 0, 0));
        assertThat(Noticed.of(p, null, null, null).time().best()).isEqualTo(TimeOfDay.EVENING);
    }

    @Test
    void weeklyTimeIsAveragedOverTheDaysSinceStudyfyWasFirstUsed() {
        // data on the last 14 days, 780 min logged → 390 min a week
        Week w = Noticed.of(period(14, 780, null, 0, NONE, NONE, NONE), null, null, 14).week();
        assertThat(w).isEqualTo(new Week(14, 390, 14));
        Week early = Noticed.of(period(5, 300, null, 0, NONE, NONE, NONE), null, null, 14).week();
        assertThat(early.loggedMinPerWeek()).as("before a full week").isNull();
        assertThat(early.daysCovered()).isEqualTo(5);
        assertThat(Noticed.of(period(0, 0, null, 0, NONE, NONE, NONE), null, null, 14).week().daysCovered()).isZero();
    }

    @Test
    void statedValuesPassThroughUnchanged() {
        Summary s = Noticed.of(period(0, 0, null, 0, NONE, NONE, NONE), 50, TimeOfDay.MORNING, 14);
        assertThat(s.session().statedMin()).isEqualTo(50);
        assertThat(s.time().stated()).isEqualTo(TimeOfDay.MORNING);
        assertThat(s.week().statedHours()).isEqualTo(14);
    }
}
