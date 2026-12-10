package com.studyfy.task;

import com.studyfy.common.ApiException;
import com.studyfy.goal.GoalService;
import com.studyfy.task.Task.Status;
import com.studyfy.task.TaskDtos.SplitRequest;
import com.studyfy.task.TaskDtos.SplitResult;
import com.studyfy.task.TaskDtos.SplitStep;
import com.studyfy.task.TaskDtos.TaskDto;
import com.studyfy.task.TaskDtos.TaskRequest;
import com.studyfy.tracking.SessionLogRepository;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TaskService {
    private final TaskRepository tasks;
    private final GoalService goals;
    private final SessionLogRepository logs;

    public TaskService(TaskRepository tasks, GoalService goals, SessionLogRepository logs) {
        this.logs = logs;
        this.tasks = tasks;
        this.goals = goals;
    }

    @Transactional(readOnly = true)
    public List<TaskDto> list(long userId) {
        return tasks.findByUserIdOrderByIdAsc(userId).stream().map(TaskDto::from).toList();
    }

    @Transactional
    public TaskDto create(long userId, TaskRequest req) {
        Task t = new Task(userId);
        apply(userId, t, req);
        return TaskDto.from(tasks.save(t));
    }

    @Transactional
    public TaskDto update(long userId, long id, TaskRequest req) {
        Task t = owned(userId, id);
        if (t.getStatus() == Status.SPLIT && !req.estimateMin().equals(t.getEstimateMin())) {
            throw ApiException.badRequest("SPLIT_ESTIMATE_LOCKED",
                    "This task is split into steps; change the steps' estimates instead.");
        }
        apply(userId, t, req);
        return TaskDto.from(tasks.save(t));
    }

    @Transactional
    public void delete(long userId, long id) {
        tasks.delete(owned(userId, id)); // steps are removed by ON DELETE CASCADE
    }

    /**
     * Splits a task into 2–6 steps. Invariant: the steps' estimates sum exactly to the task's estimate.
     * Steps without an estimate share the remaining minutes evenly (earlier steps take any remainder).
     */
    @Transactional
    public SplitResult split(long userId, long id, SplitRequest req) {
        Task parent = owned(userId, id);
        if (parent.getParentTaskId() != null) {
            throw ApiException.badRequest("CANNOT_SPLIT_STEP", "A step cannot be split again.");
        }
        if (parent.getStatus() != Status.TODO) {
            throw ApiException.badRequest("CANNOT_SPLIT", "Only an open task can be split.");
        }
        List<Integer> minutes = distribute(parent.getEstimateMin(), req.steps());
        List<Task> created = new ArrayList<>();
        for (int i = 0; i < req.steps().size(); i++) {
            Task step = new Task(userId);
            step.setParentTaskId(parent.getId());
            step.setGoalId(parent.getGoalId());
            step.setTitle(req.steps().get(i).title().trim());
            step.setType(parent.getType());
            step.setDueDate(parent.getDueDate());
            step.setImportance(parent.getImportance());
            step.setEstimateMin(minutes.get(i));
            step.setPosition(i);
            created.add(tasks.save(step));
        }
        parent.setStatus(Status.SPLIT);
        tasks.save(parent);
        return new SplitResult(TaskDto.from(parent), created.stream().map(TaskDto::from).toList());
    }

    static List<Integer> distribute(int total, List<SplitStep> steps) {
        int given = 0;
        int unspecified = 0;
        for (SplitStep s : steps) {
            if (s.estimateMin() == null) unspecified++;
            else given += s.estimateMin();
        }
        int remaining = total - given;
        if (unspecified == 0 && remaining != 0) {
            throw ApiException.badRequest("SPLIT_ESTIMATE_MISMATCH",
                    "Step estimates must add up to the task's " + total + " minutes.");
        }
        if (unspecified > 0 && remaining < 5 * unspecified) {
            throw ApiException.badRequest("SPLIT_ESTIMATE_MISMATCH",
                    "Not enough minutes left for the steps without an estimate (at least 5 each).");
        }
        List<Integer> out = new ArrayList<>();
        int base = unspecified == 0 ? 0 : remaining / unspecified;
        int extra = unspecified == 0 ? 0 : remaining % unspecified;
        for (SplitStep s : steps) {
            if (s.estimateMin() != null) {
                out.add(s.estimateMin());
            } else {
                out.add(base + (extra-- > 0 ? 1 : 0));
            }
        }
        return out;
    }

    @Transactional(readOnly = true)
    public Task owned(long userId, long id) {
        return tasks.findByIdAndUserId(id, userId).orElseThrow(() -> ApiException.notFound("Task"));
    }

    private void apply(long userId, Task t, TaskRequest req) {
        if (req.goalId() != null) goals.owned(userId, req.goalId());
        t.setTitle(req.title().trim());
        t.setType(req.type());
        t.setDueDate(req.dueDate());
        t.setImportance(req.importance());
        // until time is logged against it, a changed estimate is still the forecast; after that, the first one stays
        if (t.getId() != null && !logs.existsByTaskIdAndActualMinGreaterThan(t.getId(), 0)) {
            t.setFirstEstimateMin(req.estimateMin());
        }
        t.setEstimateMin(req.estimateMin());
        t.setGoalId(req.goalId());
        t.setFirstStep(blankToNull(req.firstStep()));
        t.setIfThenCue(blankToNull(req.ifThenCue()));
        if (req.status() != null) {
            if (req.status() == Status.SPLIT) {
                throw ApiException.badRequest("INVALID_STATUS", "Use the split action to split a task.");
            }
            if (t.getStatus() == Status.SPLIT && req.status() != Status.SPLIT) {
                throw ApiException.badRequest("INVALID_STATUS", "A split task is completed through its steps.");
            }
            t.setStatus(req.status());
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
