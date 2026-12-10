package com.studyfy.goal;

import com.studyfy.goal.Goal.Horizon;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class GoalDtos {
    private GoalDtos() {}

    public record GoalRequest(
            @NotBlank(message = "Give the goal a short title") @Size(max = 200) String title,
            @NotNull(message = "Choose a horizon") Horizon horizon,
            @NotNull(message = "Choose how much it matters") @Min(1) @Max(5) Integer importance,
            @Size(max = 300) String reason,
            Long parentGoalId,
            Boolean archived) {}

    public record GoalDto(long id, String title, Horizon horizon, int importance, String reason, Long parentGoalId,
            boolean archived) {
        static GoalDto from(Goal g) {
            return new GoalDto(g.getId(), g.getTitle(), g.getHorizon(), g.getImportance(), g.getReason(),
                    g.getParentGoalId(), g.isArchived());
        }
    }
}
