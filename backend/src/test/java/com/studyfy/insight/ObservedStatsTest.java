package com.studyfy.insight;

import static org.assertj.core.api.Assertions.assertThat;

import com.studyfy.engine.Adaptation.MissReason;
import com.studyfy.engine.PlanModel.CalibrationSample;
import com.studyfy.engine.PlanModel.TaskType;
import com.studyfy.insight.ObservedStats.BlockFact;
import com.studyfy.insight.ObservedStats.Counts;
import com.studyfy.insight.ObservedStats.DayKind;
import com.studyfy.insight.ObservedStats.DayStat;
import com.studyfy.insight.ObservedStats.EstimateStat;
import com.studyfy.insight.ObservedStats.LogFact;
import com.studyfy.insight.ObservedStats.Outcome;
import com.studyfy.insight.ObservedStats.Period;
import com.studyfy.insight.ObservedStats.RunFact;
import com.studyfy.insight.ObservedStats.Settings;
import com.studyfy.insight.ObservedStats.TimeOfDay;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** Hand-computed fixtures: every expected number below is worked out in the comments. */
class ObservedStatsTest {
    static final LocalDate MON = LocalDate.of(2026, 12, 7);
    static final LocalDate SUN = MON.plusDays(6);
    static final Settings SETTINGS = new Settings(
            EnumSet.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY,
                    DayOfWeek.FRIDAY, DayOfWeek.SATURDAY),
            Set.of(DayOfWeek.SUNDAY), 180);

    static BlockFact block(long id, long run, LocalDate day, int h, int m, int minutes) {
        LocalTime start = LocalTime.of(h, m);
        return new BlockFact(id, run, day, start, start.plusMinutes(minutes), minutes);
    }

    static LogFact log(Long block, LocalDate day, int planned, int actual, Outcome o, MissReason r) {
        return new LogFact(block, day, planned, actual, o, r);
    }

    /**
     * Version 1 applies from Monday 08:00; version 2 replaces it from Wednesday 12:00.
     * Mon: b11 done (45→50) + b12 not logged (45, evening)        planned 90, logged 50, not logged 45
     * Tue: a log without a block (60→70, done)                     planned 60, logged 70
     * Wed: b13 partly (45→20), b16 done (45→45), b21 didn't happen ("too big", 45→0);
     *      b14 (v1, 14:00) was replaced by v2 and is not counted   planned 135, logged 65
     * Thu: b22 done (30→30); b15 (v1) replaced                     planned 30, logged 30
     * Fri: b17 (v1, replaced) but logged done (45→40): logs count  planned 45, logged 40
     * Sat: b23 not logged (45, evening)                            planned 45, not logged 45
     * Sun: rest day, nothing                                       kept
     * Next Monday's block and a discarded proposal's block are ignored.
     */
    static Period fixture() {
        List<RunFact> runs = List.of(
                new RunFact(2, 2, MON.plusDays(2).atTime(12, 0)),
                new RunFact(1, 1, MON.atTime(8, 0)));
        List<BlockFact> blocks = List.of(
                block(11, 1, MON, 9, 0, 45), block(12, 1, MON, 18, 0, 45),
                block(13, 1, MON.plusDays(2), 9, 0, 45), block(16, 1, MON.plusDays(2), 10, 0, 45),
                block(14, 1, MON.plusDays(2), 14, 0, 45), block(15, 1, MON.plusDays(3), 9, 0, 45),
                block(17, 1, MON.plusDays(4), 9, 0, 45),
                block(21, 2, MON.plusDays(2), 15, 0, 45), block(22, 2, MON.plusDays(3), 9, 0, 30),
                block(23, 2, MON.plusDays(5), 18, 0, 45), block(25, 2, MON.plusDays(7), 9, 0, 45),
                block(31, 3, MON.plusDays(5), 9, 0, 45));
        List<LogFact> logs = List.of(
                log(11L, MON, 45, 50, Outcome.DONE, null),
                log(null, MON.plusDays(1), 60, 70, Outcome.DONE, null),
                log(13L, MON.plusDays(2), 45, 20, Outcome.PARTIAL, null),
                log(16L, MON.plusDays(2), 45, 45, Outcome.DONE, null),
                log(21L, MON.plusDays(2), 45, 0, Outcome.MISSED, MissReason.TOO_BIG),
                log(22L, MON.plusDays(3), 30, 30, Outcome.DONE, null),
                log(17L, MON.plusDays(4), 45, 40, Outcome.DONE, null));
        return ObservedStats.period(MON, SUN, MON.plusDays(7).atTime(8, 0), SETTINGS, runs, blocks, logs);
    }

    @Test
    void perDayPlannedLoggedAndNotLogged() {
        Period p = fixture();
        assertThat(p.days()).extracting(DayStat::plannedMin).containsExactly(90, 60, 135, 30, 45, 45, 0);
        assertThat(p.days()).extracting(DayStat::loggedMin).containsExactly(50, 70, 65, 30, 40, 0, 0);
        assertThat(p.days()).extracting(DayStat::notLoggedMin).containsExactly(45, 0, 0, 0, 0, 45, 0);
        assertThat(p.days().get(2).counts()).isEqualTo(new Counts(1, 1, 1, 0));
        assertThat(p.days()).extracting(DayStat::kind).containsExactly(DayKind.STUDY, DayKind.STUDY, DayKind.STUDY,
                DayKind.STUDY, DayKind.STUDY, DayKind.STUDY, DayKind.REST_DAY);
    }

    @Test
    void totalsCountReplacedBlocksOnceAndKeepNotLoggedSeparate() {
        Period p = fixture();
        assertThat(p.plannedMin()).isEqualTo(405);
        assertThat(p.loggedMin()).isEqualTo(255);
        assertThat(p.notLoggedMin()).isEqualTo(90);
        assertThat(p.counts()).isEqualTo(new Counts(5, 1, 1, 2));
        assertThat(p.counts().logged()).isEqualTo(7);
        assertThat(p.hasData()).isTrue();
    }

    @Test
    void restDaysKeptAndDailyMaxRespected() {
        Period p = fixture();
        assertThat(p.restDays()).isEqualTo(1);
        assertThat(p.restDaysKept()).isEqualTo(1);
        assertThat(p.daysOverMax()).isZero();
    }

    @Test
    void timeOfDayFromTheBlockStart() {
        Period p = fixture();
        // morning: b11, b16, b22, b17 done; b13 partly. afternoon: b21. evening: b12, b23 not logged.
        assertThat(p.time(TimeOfDay.MORNING).counts()).isEqualTo(new Counts(4, 1, 0, 0));
        assertThat(p.time(TimeOfDay.AFTERNOON).counts()).isEqualTo(new Counts(0, 0, 1, 0));
        assertThat(p.time(TimeOfDay.EVENING).counts()).isEqualTo(new Counts(0, 0, 0, 2));
    }

    @Test
    void struggledBlocksAndAverageSession() {
        Period p = fixture();
        // b13 partly + b21 "too big" = 2 blocks planned at 45 each
        assertThat(p.struggled()).isEqualTo(2);
        assertThat(p.struggledPlannedMin()).isEqualTo(90);
        // done or partly done with time: 50, 70, 20, 45, 30, 40 → 255 / 6 = 42.5 → 43
        assertThat(p.avgSessionMin()).isEqualTo(43);
        assertThat(p.sessions()).isEqualTo(6);
    }

    @Test
    void blocksThatHaveNotEndedYetAreLeftOut() {
        LocalDate day = MON;
        List<BlockFact> blocks = List.of(block(1, 1, day, 9, 0, 45), block(2, 1, day, 11, 0, 45));
        Period p = ObservedStats.period(day, day, day.atTime(11, 30), SETTINGS,
                List.of(new RunFact(1, 1, day.atTime(8, 0))), blocks, List.of());
        assertThat(p.notLoggedMin()).isEqualTo(45);
        assertThat(p.counts().notLogged()).isEqualTo(1);
    }

    @Test
    void loggedMoreThanTheDailyMaxIsCounted() {
        List<LogFact> logs = List.of(log(null, MON, 120, 130, Outcome.DONE, null),
                log(null, MON, 60, 70, Outcome.DONE, null));
        Period p = ObservedStats.period(MON, MON, MON.atTime(23, 0), SETTINGS, List.of(), List.of(), logs);
        assertThat(p.days().get(0).overMax()).isTrue();
        assertThat(p.daysOverMax()).isEqualTo(1);
    }

    @Test
    void studyOnARestDayMeansItWasNotKeptFree() {
        Period p = ObservedStats.period(SUN, SUN, SUN.atTime(23, 0), SETTINGS, List.of(), List.of(),
                List.of(log(null, SUN, 30, 30, Outcome.DONE, null)));
        assertThat(p.restDays()).isEqualTo(1);
        assertThat(p.restDaysKept()).isZero();
    }

    @Test
    void emptyPeriodHasNoData() {
        Period p = ObservedStats.period(MON, SUN, SUN.atTime(23, 0), SETTINGS, List.of(), List.of(), List.of());
        assertThat(p.hasData()).isFalse();
        assertThat(p.avgSessionMin()).isNull();
        assertThat(p.days()).hasSize(7);
    }

    @Test
    void estimateAccuracyPerTypeWithThePlannersRatio() {
        List<EstimateStat> e = ObservedStats.estimates(List.of(
                new CalibrationSample(TaskType.READING, 60, 85),
                new CalibrationSample(TaskType.READING, 60, 80),
                new CalibrationSample(TaskType.PROBLEM_SET, 120, 130)));
        // reading: 165 / 120 = 1.375 → 1.38 observed; planner (2 × 1.375 + 3) / 5 = 1.15
        assertThat(e).containsExactly(
                new EstimateStat(TaskType.READING, 2, 120, 165, 1.38, 1.15),
                new EstimateStat(TaskType.PROBLEM_SET, 1, 120, 130, 1.08, 1.02));
    }

    @Test
    void timeOfDayBoundaries() {
        assertThat(TimeOfDay.of(LocalTime.of(11, 59))).isEqualTo(TimeOfDay.MORNING);
        assertThat(TimeOfDay.of(LocalTime.NOON)).isEqualTo(TimeOfDay.AFTERNOON);
        assertThat(TimeOfDay.of(LocalTime.of(16, 59))).isEqualTo(TimeOfDay.AFTERNOON);
        assertThat(TimeOfDay.of(LocalTime.of(17, 0))).isEqualTo(TimeOfDay.EVENING);
    }

    @Test
    void sameInputsSameResult() {
        assertThat(fixture()).isEqualTo(fixture());
        assertThat(ObservedStats.period(MON, SUN, LocalDateTime.of(2026, 12, 14, 8, 0), SETTINGS, List.of(),
                List.of(), List.of())).isEqualTo(ObservedStats.period(MON, SUN, LocalDateTime.of(2026, 12, 14, 8, 0),
                SETTINGS, List.of(), List.of(), List.of()));
    }
}
