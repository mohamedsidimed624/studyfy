package com.studyfy.task;

import com.studyfy.task.Task.Status;
import com.studyfy.task.Task.Type;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

public final class TaskDtos {
    private TaskDtos() {}

    public record TaskRequest(
            @NotBlank(message = "Give the task a short title") @Size(max = 200) String title,
            @NotNull(message = "Choose a task type") Type type,
            LocalDate dueDate,
            @NotNull(message = "Choose how much it matters") @Min(1) @Max(5) Integer importance,
            @NotNull(message = "Estimate the time in minutes") @Min(value = 5, message = "At least 5 minutes")
                    @Max(value = 6000, message = "At most 100 hours")
                    Integer estimateMin,
            Long goalId,
            @Size(max = 300) String firstStep,
            @Size(max = 300) String ifThenCue,
            Status status) {}

    public record SplitStep(@NotBlank @Size(max = 200) String title, @Min(5) Integer estimateMin) {}

    public record SplitRequest(
            @NotNull @Size(min = 2, max = 6, message = "Split into 2 to 6 steps") List<@Valid SplitStep> steps) {}

    public record TaskDto(long id, String title, Type type, LocalDate dueDate, int importance, int estimateMin,
            Status status, Long goalId, Long parentTaskId, String firstStep, String ifThenCue, int position,
            Integer firstEstimateMin) {
        static TaskDto from(Task t) {
            return new TaskDto(t.getId(), t.getTitle(), t.getType(), t.getDueDate(), t.getImportance(),
                    t.getEstimateMin(), t.getStatus(), t.getGoalId(), t.getParentTaskId(), t.getFirstStep(),
                    t.getIfThenCue(), t.getPosition(), t.getFirstEstimateMin());
        }
    }

    public record SplitResult(TaskDto parent, List<TaskDto> steps) {}
}
