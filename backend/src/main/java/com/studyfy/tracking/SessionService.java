package com.studyfy.tracking;

import com.studyfy.common.ApiException;
import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.plan.PlanBlock;
import com.studyfy.plan.PlanBlockRepository;
import com.studyfy.plan.PlanRunRepository;
import com.studyfy.plan.UserClock;
import com.studyfy.task.Task;
import com.studyfy.task.TaskRepository;
import com.studyfy.tracking.TrackingDtos.LogRequest;
import com.studyfy.tracking.TrackingDtos.SessionDto;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Logs what happened to a planned block. One log per block; logging again replaces it. */
@Service
public class SessionService {
    private final SessionLogRepository logs;
    private final PlanBlockRepository blocks;
    private final PlanRunRepository runs;
    private final TaskRepository tasks;
    private final UserClock userClock;

    public SessionService(SessionLogRepository logs, PlanBlockRepository blocks, PlanRunRepository runs,
            TaskRepository tasks, UserClock userClock) {
        this.logs = logs;
        this.blocks = blocks;
        this.runs = runs;
        this.tasks = tasks;
        this.userClock = userClock;
    }

    @Transactional
    public SessionDto log(long userId, LogRequest req) {
        PlanBlock block = ownedBlock(userId, req.blockId());
        boolean current = runs.active(userId).map(r -> r.getId().equals(block.getPlanRunId())).orElse(false);
        if (!current) {
            throw new ApiException(HttpStatus.CONFLICT, "BLOCK_NOT_IN_CURRENT_PLAN",
                    "This block belongs to a plan that is no longer current.");
        }
        if (BlockKind.BREAK.name().equals(block.getKind()) || block.getTaskId() == null) {
            throw ApiException.badRequest("CANNOT_LOG_BREAK", "Breaks don't need logging.");
        }
        if (block.getDate().isAfter(userClock.now(userId).toLocalDate())) {
            throw ApiException.badRequest("BLOCK_NOT_STARTED", "You can log this block on the day it's planned.");
        }
        int actual;
        switch (req.outcome()) {
            case DONE -> {
                if (req.reason() != null) throw reasonOnlyForMisses();
                actual = req.actualMin() != null ? req.actualMin() : block.getMinutes();
            }
            case PARTIAL -> {
                if (req.actualMin() == null || req.actualMin() < 1) {
                    throw ApiException.badRequest("ACTUAL_MINUTES_REQUIRED", "Say roughly how many minutes you did.");
                }
                actual = req.actualMin();
            }
            default -> {
                if (Boolean.TRUE.equals(req.finishesTask())) {
                    throw ApiException.badRequest("CANNOT_FINISH_WITHOUT_WORK", "A block that didn't happen can't finish a task.");
                }
                actual = 0;
            }
        }
        Task task = tasks.findByIdAndUserId(block.getTaskId(), userId).orElseThrow(() -> ApiException.notFound("Task"));
        SessionLog log = logs.findByPlanBlockIdAndUserId(block.getId(), userId)
                .orElseGet(() -> new SessionLog(userId, block.getId(), task.getId(), task.getType().name(),
                        block.getDate(), block.getMinutes()));
        log.setOutcome(req.outcome());
        log.setActualMin(actual);
        log.setReason(req.reason() == null ? null : req.reason().name());
        log.setLoggedAt(userClock.clock().instant());
        logs.save(log);
        block.setStatus(PlanBlock.Status.valueOf(req.outcome().name()));
        boolean finished = Boolean.TRUE.equals(req.finishesTask());
        if (finished) task.setStatus(Task.Status.DONE);
        return new SessionDto(log.getId(), block.getId(), task.getId(), log.getDay(), log.getPlannedMin(),
                log.getActualMin(), log.getOutcome(), log.getReason(), log.getLoggedAt(), finished);
    }

    /** Removes the log for a block (the block becomes planned again). Finishing a task is undone in What matters. */
    @Transactional
    public void undo(long userId, long blockId) {
        PlanBlock block = ownedBlock(userId, blockId);
        logs.findByPlanBlockIdAndUserId(blockId, userId).ifPresent(logs::delete);
        block.setStatus(PlanBlock.Status.PLANNED);
    }

    private PlanBlock ownedBlock(long userId, Long blockId) {
        return blocks.findById(blockId).filter(b -> b.getUserId().equals(userId))
                .orElseThrow(() -> ApiException.notFound("Block"));
    }

    private static ApiException reasonOnlyForMisses() {
        return ApiException.badRequest("REASON_ONLY_FOR_MISSES", "A reason is only asked when a block didn't fully happen.");
    }
}
