package com.studyfy.goal;

import com.studyfy.common.ApiException;
import com.studyfy.goal.GoalDtos.GoalDto;
import com.studyfy.goal.GoalDtos.GoalRequest;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GoalService {
    private final GoalRepository goals;

    public GoalService(GoalRepository goals) {
        this.goals = goals;
    }

    @Transactional(readOnly = true)
    public List<GoalDto> list(long userId) {
        return goals.findByUserIdOrderByIdAsc(userId).stream().map(GoalDto::from).toList();
    }

    @Transactional
    public GoalDto create(long userId, GoalRequest req) {
        Goal g = new Goal(userId);
        apply(userId, g, req);
        return GoalDto.from(goals.save(g));
    }

    @Transactional
    public GoalDto update(long userId, long id, GoalRequest req) {
        Goal g = owned(userId, id);
        if (req.parentGoalId() != null && req.parentGoalId() == id) {
            throw ApiException.badRequest("INVALID_PARENT", "A goal cannot be its own parent.");
        }
        apply(userId, g, req);
        return GoalDto.from(goals.save(g));
    }

    @Transactional
    public void delete(long userId, long id) {
        goals.delete(owned(userId, id));
    }

    /** Ownership check used by other modules (e.g. tasks linking to a goal). */
    @Transactional(readOnly = true)
    public Goal owned(long userId, long id) {
        return goals.findByIdAndUserId(id, userId).orElseThrow(() -> ApiException.notFound("Goal"));
    }

    private void apply(long userId, Goal g, GoalRequest req) {
        if (req.parentGoalId() != null) owned(userId, req.parentGoalId());
        g.setTitle(req.title().trim());
        g.setHorizon(req.horizon());
        g.setImportance(req.importance());
        g.setReason(req.reason() == null || req.reason().isBlank() ? null : req.reason().trim());
        g.setParentGoalId(req.parentGoalId());
        if (req.archived() != null) g.setArchived(req.archived());
    }
}
