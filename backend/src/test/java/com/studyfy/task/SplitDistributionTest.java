package com.studyfy.task;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.studyfy.common.ApiException;
import com.studyfy.task.TaskDtos.SplitStep;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;

/** Property-style test of invariant I7: a split always preserves the total estimate. */
class SplitDistributionTest {
    private final Random random = new Random(42);

    @RepeatedTest(200)
    void evenSplitAlwaysSumsToTotal() {
        int steps = 2 + random.nextInt(5);
        int total = steps * 5 + random.nextInt(600);
        List<SplitStep> req = new ArrayList<>();
        for (int i = 0; i < steps; i++) req.add(new SplitStep("s" + i, null));
        List<Integer> out = TaskService.distribute(total, req);
        assertThat(out.stream().mapToInt(Integer::intValue).sum()).isEqualTo(total);
        assertThat(out).allMatch(m -> m >= 5);
        assertThat(out.stream().mapToInt(Integer::intValue).max().getAsInt()
                - out.stream().mapToInt(Integer::intValue).min().getAsInt()).isLessThanOrEqualTo(1);
    }

    @Test
    void tooFewMinutesForUnspecifiedStepsIsRejected() {
        assertThatThrownBy(() -> TaskService.distribute(20,
                        List.of(new SplitStep("a", 15), new SplitStep("b", null), new SplitStep("c", null))))
                .isInstanceOf(ApiException.class);
    }
}
