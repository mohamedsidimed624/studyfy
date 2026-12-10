package com.studyfy.insight;

import static org.assertj.core.api.Assertions.assertThat;

import com.studyfy.insight.ObservedStats.Counts;
import com.studyfy.insight.ObservedStats.Period;
import com.studyfy.insight.ObservedStats.TimeOfDay;
import com.studyfy.insight.ObservedStats.TimeStat;
import com.studyfy.insight.Suggestions.Current;
import com.studyfy.insight.Suggestions.Kind;
import com.studyfy.insight.Suggestions.Suggestion;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class SuggestionsTest {
    static final Counts NONE = Counts.ZERO;

    /** A period with just the numbers the rules read. */
    static Period period(Counts counts, int planned, int logged, int notLogged, int struggled, int struggledPlanned,
            Counts morning, Counts afternoon, Counts evening) {
        LocalDate d = LocalDate.of(2026, 12, 7);
        return new Period(d, d.plusDays(6), List.of(),
                List.of(new TimeStat(TimeOfDay.MORNING, morning), new TimeStat(TimeOfDay.AFTERNOON, afternoon),
                        new TimeStat(TimeOfDay.EVENING, evening)),
                counts, planned, logged, notLogged, 1, 1, 0, struggled, struggledPlanned, null, 0);
    }

    static Period struggling(int logged, int struggled, int blockMin) {
        return period(new Counts(logged - struggled, struggled, 0, 0), logged * blockMin, logged * blockMin, 0,
                struggled, struggled * blockMin, NONE, NONE, NONE);
    }

    @Test
    void shorterBlocksWhenAThirdOrMorePartlyDoneOrTooBig() {
        // 4 of 11 struggled, planned at 45 → 45 × 0.8 = 36 → 35 minutes
        Optional<Suggestion> s = Suggestions.pick(struggling(11, 4, 45), new Current(50, TimeOfDay.MORNING, 14));
        assertThat(s).isPresent();
        assertThat(s.get().kind()).isEqualTo(Kind.SESSION_LENGTH);
        assertThat(s.get().fromValue()).isEqualTo("50");
        assertThat(s.get().toValue()).isEqualTo("35");
        assertThat(s.get().title()).isEqualTo("Try 35-minute study blocks?");
        assertThat(s.get().detail()).contains("4 of 11 logged blocks");
    }

    @Test
    void noShorterBlocksBelowTheThresholds() {
        Current c = new Current(50, null, null);
        assertThat(Suggestions.sessionLength(struggling(10, 3, 45), c)).as("under a third").isEmpty();
        assertThat(Suggestions.sessionLength(struggling(3, 3, 45), c)).as("too few logged").isEmpty();
        assertThat(Suggestions.sessionLength(struggling(6, 2, 45), c)).as("too few struggled").isEmpty();
        assertThat(Suggestions.sessionLength(struggling(6, 3, 25), c)).as("already at the shortest").isEmpty();
        assertThat(Suggestions.sessionLength(struggling(6, 3, 45), new Current(30, null, null)))
                .as("already shorter than the suggestion").isEmpty();
    }

    @Test
    void anotherTimeOfDayWhenItClearlyWentBetter() {
        // morning 4 of 5 done (80 %), evening (preferred) 1 of 4 (25 %): gap 55 points
        Period p = period(new Counts(5, 4, 0, 0), 540, 540, 0, 0, 0, new Counts(4, 1, 0, 0), NONE,
                new Counts(1, 3, 0, 0));
        Optional<Suggestion> s = Suggestions.pick(p, new Current(50, TimeOfDay.EVENING, null));
        assertThat(s).map(Suggestion::kind).contains(Kind.PREFERRED_TIME);
        assertThat(s.get().fromValue()).isEqualTo("EVENING");
        assertThat(s.get().toValue()).isEqualTo("MORNING");
        assertThat(s.get().detail()).contains("4 of 5 logged morning blocks").contains("1 of 4 evening blocks");
    }

    @Test
    void noTimeOfDayChangeWithoutAClearGapOrEnoughLogs() {
        Counts eveningHalf = new Counts(2, 2, 0, 0);
        Current evening = new Current(50, TimeOfDay.EVENING, null);
        Period smallGap = period(new Counts(5, 3, 0, 0), 0, 0, 0, 0, 0, new Counts(3, 1, 0, 0), NONE, eveningHalf);
        assertThat(Suggestions.preferredTime(smallGap, evening)).as("75 % vs 50 %: gap 25 points is enough").isPresent();
        Period tooSmall = period(new Counts(5, 3, 0, 0), 0, 0, 0, 0, 0, new Counts(2, 1, 0, 0), NONE, eveningHalf);
        assertThat(Suggestions.preferredTime(tooSmall, evening)).as("67 % vs 50 %").isEmpty();
        Period fewPreferred = period(new Counts(5, 2, 0, 0), 0, 0, 0, 0, 0, new Counts(5, 0, 0, 0), NONE,
                new Counts(0, 2, 0, 0));
        assertThat(Suggestions.preferredTime(fewPreferred, evening)).as("preferred time has 2 logged").isEmpty();
        assertThat(Suggestions.preferredTime(smallGap, new Current(50, null, null))).as("no stated time").isEmpty();
    }

    @Test
    void fewerWeeklyHoursWhenWellBelowThePlanAndMostlyLogged() {
        // logged 300 of 600 planned (50 %), 60 not logged (10 %): ceil(14 × 0.5 × 1.1) = ceil(7.7) = 8
        Period p = period(new Counts(6, 0, 2, 0), 600, 300, 60, 0, 0, NONE, NONE, NONE);
        Optional<Suggestion> s = Suggestions.pick(p, new Current(50, null, 14));
        assertThat(s).map(Suggestion::kind).contains(Kind.WEEKLY_HOURS);
        assertThat(s.get().toValue()).isEqualTo("8");
        assertThat(s.get().detail()).contains("you logged 5 h of the 10 h planned");
    }

    @Test
    void noWeeklyChangeWhenTooMuchIsUnknownOrMostWasDone() {
        Current c = new Current(50, null, 14);
        Period unknown = period(new Counts(6, 0, 0, 3), 600, 300, 200, 0, 0, NONE, NONE, NONE);
        assertThat(Suggestions.weeklyHours(unknown, c)).as("a third not logged").isEmpty();
        Period mostDone = period(new Counts(6, 0, 0, 0), 600, 360, 0, 0, 0, NONE, NONE, NONE);
        assertThat(Suggestions.weeklyHours(mostDone, c)).as("60 % logged").isEmpty();
        Period few = period(new Counts(4, 0, 0, 0), 600, 100, 0, 0, 0, NONE, NONE, NONE);
        assertThat(Suggestions.weeklyHours(few, c)).as("only 4 logged").isEmpty();
        assertThat(Suggestions.weeklyHours(mostDone, new Current(50, null, null))).as("hours not set").isEmpty();
    }

    @Test
    void suggestionsNeverAddWork() {
        for (int h = 2; h <= 40; h++) {
            for (int logged = 0; logged < 600; logged += 30) {
                Period p = period(new Counts(6, 0, 0, 0), 600, logged, 0, 0, 0, NONE, NONE, NONE);
                Optional<Suggestion> s = Suggestions.weeklyHours(p, new Current(50, null, h));
                if (s.isPresent()) assertThat(Integer.parseInt(s.get().toValue())).isLessThan(h).isPositive();
            }
        }
        for (int session = 15; session <= 180; session += 5) {
            for (int block = 15; block <= 120; block += 5) {
                Optional<Suggestion> s = Suggestions.sessionLength(struggling(9, 5, block), new Current(session, null, null));
                if (s.isPresent()) {
                    assertThat(Integer.parseInt(s.get().toValue())).isLessThan(session).isLessThan(block)
                            .isGreaterThanOrEqualTo(25);
                }
            }
        }
    }

    @Test
    void shorterBlocksComeFirst() {
        // fires both the shorter-blocks and the weekly-hours rule
        Period p = period(new Counts(3, 3, 0, 0), 600, 250, 0, 3, 135, NONE, NONE, NONE);
        assertThat(Suggestions.pick(p, new Current(50, null, 14))).map(Suggestion::kind).contains(Kind.SESSION_LENGTH);
    }

    @Test
    void nothingWhenThereIsNoClearPattern() {
        Period p = period(new Counts(5, 0, 0, 0), 250, 250, 0, 0, 0, new Counts(5, 0, 0, 0), NONE, NONE);
        assertThat(Suggestions.pick(p, new Current(50, TimeOfDay.MORNING, 10))).isEmpty();
    }

    @Test
    void copyIsNeutral() {
        List<Suggestion> all = List.of(
                Suggestions.pick(struggling(11, 4, 45), new Current(50, null, 14)).orElseThrow(),
                Suggestions.pick(period(new Counts(5, 4, 0, 0), 0, 0, 0, 0, 0, new Counts(4, 1, 0, 0), NONE,
                        new Counts(1, 3, 0, 0)), new Current(50, TimeOfDay.EVENING, null)).orElseThrow(),
                Suggestions.pick(period(new Counts(6, 0, 2, 0), 600, 300, 60, 0, 0, NONE, NONE, NONE),
                        new Current(50, null, 14)).orElseThrow());
        for (Suggestion s : all) {
            assertThat(s.title() + " " + s.detail())
                    .doesNotContainPattern("(?i)\\b(missed|failed|behind|lazy|should|must|stress|burnout)\\b")
                    .contains("accept");
        }
    }
}
