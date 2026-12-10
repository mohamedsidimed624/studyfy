package com.studyfy.engine;

/**
 * Priority = critical ratio × importance weight.
 * Critical ratio = remaining work ÷ capacity left before the due date (higher means more urgent).
 */
public final class Priority {
    private Priority() {}

    public static double importanceWeight(int importance) {
        int i = Math.max(1, Math.min(5, importance));
        return 0.6 + 0.2 * i; // 1 → 0.8 … 5 → 1.6
    }

    public static double score(int remainingMin, int capacityBeforeDueMin, int importance) {
        double cr = remainingMin / (double) Math.max(PlanModel.GRAIN, capacityBeforeDueMin);
        return cr * importanceWeight(importance);
    }
}
