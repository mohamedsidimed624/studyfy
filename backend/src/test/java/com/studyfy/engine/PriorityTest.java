package com.studyfy.engine;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class PriorityTest {
    @Test
    void moreImportantWorkScoresHigher() {
        assertThat(Priority.score(120, 600, 5)).isGreaterThan(Priority.score(120, 600, 2));
    }

    @Test
    void moreUrgentWorkScoresHigher() {
        assertThat(Priority.score(120, 150, 3)).isGreaterThan(Priority.score(120, 900, 3));
    }

    @Test
    void zeroCapacityDoesNotDivideByZero() {
        assertThat(Priority.score(60, 0, 3)).isPositive().isFinite();
    }
}
