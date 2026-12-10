package com.studyfy.engine;

import com.studyfy.engine.PlanModel.TaskType;

/**
 * Deterministic 10-minute first steps (lowering the barrier to start; practice-testing style where it fits).
 * Used when the student has not written their own first step.
 */
public final class FirstSteps {
    public static final int MINUTES = 10;

    private FirstSteps() {}

    public static String template(TaskType type) {
        return switch (type) {
            case READING -> "Skim the headings and summary only.";
            case WRITING -> "Write a 5-bullet outline.";
            case PROBLEM_SET -> "Attempt problem 1 only.";
            case EXAM_PREP -> "Answer 5 practice questions from memory.";
            case REVIEW -> "Recall 3 key points without notes.";
            case OTHER -> "Do the smallest first piece.";
        };
    }

    /** A task counts as "hard to start" when it is long, or important and effortful. */
    public static boolean isHard(TaskType type, int estimateMin, int importance) {
        boolean effortful = type == TaskType.WRITING || type == TaskType.PROBLEM_SET || type == TaskType.EXAM_PREP;
        return estimateMin >= 60 || (importance >= 4 && effortful);
    }
}
