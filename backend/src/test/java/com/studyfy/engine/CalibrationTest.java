package com.studyfy.engine;

import static org.assertj.core.api.Assertions.assertThat;

import com.studyfy.engine.PlanModel.CalibrationSample;
import com.studyfy.engine.PlanModel.TaskType;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class CalibrationTest {
    private static List<CalibrationSample> samples(TaskType type, int n, int est, int act) {
        List<CalibrationSample> out = new ArrayList<>();
        for (int i = 0; i < n; i++) out.add(new CalibrationSample(type, est, act));
        return out;
    }

    @Test
    void noHistoryMeansNoAdjustment() {
        assertThat(Calibration.ratios(List.of())).allSatisfy((type, r) -> assertThat(r).isEqualTo(1.0));
    }

    @Test
    void fewSamplesAreShrunkTowardOne() {
        // one sample at 2.0x → (1*2 + 3) / 4 = 1.25
        assertThat(Calibration.ratios(samples(TaskType.READING, 1, 60, 120)).get(TaskType.READING)).isEqualTo(1.25);
    }

    @Test
    void manySamplesApproachTheObservedRatio() {
        double r = Calibration.ratios(samples(TaskType.WRITING, 20, 60, 90)).get(TaskType.WRITING);
        assertThat(r).isBetween(1.40, 1.45);
    }

    @Test
    void ratioIsClampedBetweenBounds() {
        assertThat(Calibration.ratios(samples(TaskType.EXAM_PREP, 50, 30, 120)).get(TaskType.EXAM_PREP)).isEqualTo(2.0);
        assertThat(Calibration.ratios(samples(TaskType.REVIEW, 50, 60, 20)).get(TaskType.REVIEW)).isEqualTo(0.8);
    }

    @Test
    void typesAreCalibratedIndependently() {
        var ratios = Calibration.ratios(samples(TaskType.READING, 10, 60, 120));
        assertThat(ratios.get(TaskType.READING)).isGreaterThan(1.5);
        assertThat(ratios.get(TaskType.PROBLEM_SET)).isEqualTo(1.0);
    }

    @Test
    void applyRoundsUpToTheGrain() {
        assertThat(Calibration.apply(50, 1.25)).isEqualTo(65); // 62.5 → 63 → 65
        assertThat(Calibration.apply(30, 1.0)).isEqualTo(30);
    }
}
