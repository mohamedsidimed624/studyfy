package com.studyfy.engine;

import com.studyfy.engine.PlanModel.CalibrationSample;
import com.studyfy.engine.PlanModel.TaskType;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Personal estimate calibration (planning-fallacy correction).
 * ratio(type) = (n * r + K) / (n + K) with r = sum(actual) / sum(estimate) over the student's own history,
 * shrunk toward 1.0 when there are few samples, then clamped to [MIN, MAX].
 */
public final class Calibration {
    public static final double K = 3.0;
    public static final double MIN = 0.8;
    public static final double MAX = 2.0;

    private Calibration() {}

    public static Map<TaskType, Double> ratios(List<CalibrationSample> history) {
        Map<TaskType, Double> out = new EnumMap<>(TaskType.class);
        for (TaskType type : TaskType.values()) {
            int n = 0;
            long est = 0;
            long act = 0;
            for (CalibrationSample s : history) {
                if (s.type() == type && s.estimateMin() > 0 && s.actualMin() > 0) {
                    n++;
                    est += s.estimateMin();
                    act += s.actualMin();
                }
            }
            out.put(type, ratio(n, n == 0 ? 1.0 : (double) act / est));
        }
        return out;
    }

    static double ratio(int n, double observed) {
        double shrunk = (n * observed + K) / (n + K);
        double clamped = Math.max(MIN, Math.min(MAX, shrunk));
        return Math.round(clamped * 100.0) / 100.0;
    }

    /** Calibrated minutes, rounded up to the planning grain. */
    public static int apply(int estimateMin, double ratio) {
        return roundUp((int) Math.ceil(estimateMin * ratio));
    }

    static int roundUp(int minutes) {
        return ((minutes + PlanModel.GRAIN - 1) / PlanModel.GRAIN) * PlanModel.GRAIN;
    }

    static int roundDown(int minutes) {
        return Math.max(0, (minutes / PlanModel.GRAIN) * PlanModel.GRAIN);
    }
}
