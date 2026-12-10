package com.studyfy.engine;

import static com.studyfy.engine.EngineFixtures.MON;
import static org.assertj.core.api.Assertions.assertThat;

import com.studyfy.engine.PlanModel.DayState;
import com.studyfy.engine.PlanModel.DayStatus;
import com.studyfy.engine.PlanModel.Limits;
import com.studyfy.engine.PlanModel.Window;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.Random;
import java.util.Set;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;

class CapacityModelTest {
    private final Random random = new Random(7);

    @Test
    void restDayHasNoCapacity() {
        var sunday = MON.plusDays(6);
        var load = CapacityModel.capacity(sunday, EngineFixtures.limits(), null, 1.0, null);
        assertThat(load.status()).isEqualTo(DayStatus.REST_DAY);
        assertThat(load.capacityMin()).isZero();
    }

    @Test
    void nonStudyDayHasNoCapacity() {
        Limits l = new Limits(Set.of(DayOfWeek.TUESDAY), Set.of(), 600, 240, 50, Window.MORNING, null, false, false);
        var load = CapacityModel.capacity(MON, l, null, 1.0, null);
        assertThat(load.status()).isEqualTo(DayStatus.NOT_A_STUDY_DAY);
        assertThat(load.capacityMin()).isZero();
    }

    @Test
    void weeklyHoursAreSpreadOverStudyDays() {
        // 900 min over 6 non-rest days = 150 min/day, below the 180 cap
        assertThat(CapacityModel.capacity(MON, EngineFixtures.limits(), null, 1.0, null).capacityMin()).isEqualTo(150);
    }

    @Test
    void checkInTimeOverridesProfileButNotTheDailyMaximum() {
        var l = EngineFixtures.limits();
        assertThat(CapacityModel.capacity(MON, l, new DayState(60, 2, 0), 1.0, null).capacityMin()).isEqualTo(60);
        assertThat(CapacityModel.capacity(MON, l, new DayState(600, 3, 0), 1.0, null).capacityMin()).isEqualTo(180);
    }

    @Test
    void protectedEveningShrinksTheWindow() {
        Limits l = new Limits(Set.of(), Set.of(), 2000, 600, 50, Window.MORNING, LocalTime.of(10, 0), false, false);
        // window 07:00–10:00 = 180 min × 0.75 = 135
        assertThat(CapacityModel.capacity(MON, l, null, 1.0, null).capacityMin()).isEqualTo(135);
    }

    @Test
    void workAlreadyDoneTodayReducesWhatIsLeft() {
        assertThat(CapacityModel.capacity(MON, EngineFixtures.limits(), new DayState(120, 2, 45), 1.0, null).capacityMin())
                .isEqualTo(75);
    }

    @Test
    void zeroAvailableTimeIsNoTimeToday() {
        var load = CapacityModel.capacity(MON, EngineFixtures.limits(), new DayState(0, 2, 0), 1.0, null);
        assertThat(load.status()).isEqualTo(DayStatus.NO_TIME_TODAY);
        assertThat(load.capacityMin()).isZero();
    }

    /** Invariants I1 and I9 under random inputs. */
    @RepeatedTest(200)
    void neverAboveMaximumAndLowEnergyNeverIncreases() {
        int max = 30 + random.nextInt(400);
        Limits l = new Limits(Set.of(), Set.of(), random.nextInt(3000), max, 50, Window.AFTERNOON,
                random.nextBoolean() ? LocalTime.of(8 + random.nextInt(14), 0) : null, false, false);
        Integer avail = random.nextBoolean() ? random.nextInt(900) : null;
        int normal = CapacityModel.capacity(MON, l, new DayState(avail, 2, 0), random.nextDouble(), null).capacityMin();
        int low = CapacityModel.capacity(MON, l, new DayState(avail, 1, 0), random.nextDouble() * 0 + 1.0, null).capacityMin();
        int high = CapacityModel.capacity(MON, l, new DayState(avail, 3, 0), 1.0, null).capacityMin();
        assertThat(normal).isBetween(0, max);
        assertThat(high).isBetween(0, max);
        assertThat(low).isLessThanOrEqualTo(high);
        assertThat(normal % PlanModel.GRAIN).isZero();
    }
}
