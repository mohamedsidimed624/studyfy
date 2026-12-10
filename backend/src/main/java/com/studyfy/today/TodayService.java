package com.studyfy.today;

import com.studyfy.engine.Adaptation.Outcome;
import com.studyfy.engine.Adaptation.PastBlock;
import com.studyfy.engine.FirstSteps;
import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.DayLoad;
import com.studyfy.engine.PlanModel.DayStatus;
import com.studyfy.engine.PlanModel.Limits;
import com.studyfy.engine.PlanModel.ReasonCode;
import com.studyfy.engine.PlanModel.TaskType;
import com.studyfy.plan.PlanBlock;
import com.studyfy.plan.PlanBlockRepository;
import com.studyfy.plan.PlanDtos.ReasonView;
import com.studyfy.plan.PlanInputs;
import com.studyfy.plan.PlanRun;
import com.studyfy.plan.PlanRunRepository;
import com.studyfy.plan.PlanService;
import com.studyfy.task.Task;
import com.studyfy.task.TaskRepository;
import com.studyfy.today.TodayDtos.EarlierLog;
import com.studyfy.today.TodayDtos.TodayItem;
import com.studyfy.today.TodayDtos.TodayView;
import com.studyfy.tracking.CheckInRepository;
import com.studyfy.tracking.SessionLog;
import com.studyfy.tracking.SessionLogRepository;
import com.studyfy.tracking.TrackingDtos.CheckInDto;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Today: a short, capped list of small steps from the active plan, and when today's work is enough. */
@Service
public class TodayService {
    /** At most this many work blocks are shown; the rest stay collapsed and opt-in. */
    public static final int MAX_ITEMS = 5;
    /** A task this long is offered "Split into steps" up front. */
    static final int SPLIT_SUGGEST_MIN = 120;
    static final int SPLIT_MIN = 30;

    private final PlanInputs inputs;
    private final PlanService plans;
    private final PlanRunRepository runs;
    private final PlanBlockRepository blocks;
    private final TaskRepository tasks;
    private final SessionLogRepository sessions;
    private final CheckInRepository checkIns;

    public TodayService(PlanInputs inputs, PlanService plans, PlanRunRepository runs, PlanBlockRepository blocks,
            TaskRepository tasks, SessionLogRepository sessions, CheckInRepository checkIns) {
        this.inputs = inputs;
        this.plans = plans;
        this.runs = runs;
        this.blocks = blocks;
        this.tasks = tasks;
        this.sessions = sessions;
        this.checkIns = checkIns;
    }

    @Transactional(readOnly = true)
    public TodayView today(long userId) {
        PlanInputs.Built built = inputs.build(userId);
        LocalDate today = built.today();
        Limits limits = built.limits();
        CheckInDto checkIn = checkIns.findByUserIdAndDay(userId, today).map(CheckInDto::of).orElse(null);
        Optional<PlanRun> active = runs.active(userId);

        List<PlanBlock> planBlocks = active.map(r -> blocks.findByPlanRunIdOrderByPositionAsc(r.getId())).orElse(List.of());
        List<PlanBlock> todays = planBlocks.stream().filter(b -> b.getDate().equals(today)).toList();
        Set<Long> todaysIds = todays.stream().map(PlanBlock::getId).collect(Collectors.toSet());
        Map<Long, Task> taskById = tasks.findByUserIdOrderByIdAsc(userId).stream()
                .collect(Collectors.toMap(Task::getId, Function.identity()));
        List<SessionLog> todaysLogs = sessions.findByUserIdAndDay(userId, today);
        Map<Long, SessionLog> logByBlock = new HashMap<>();
        todaysLogs.stream().filter(l -> l.getPlanBlockId() != null).forEach(l -> logByBlock.put(l.getPlanBlockId(), l));

        // A first step and "Split into steps" belong on a task's first block of the day, before any work is logged.
        Set<Long> started = built.past().stream()
                .filter(pb -> pb.outcome() == Outcome.DONE || pb.outcome() == Outcome.PARTIAL)
                .map(PastBlock::taskId).collect(Collectors.toSet());
        Set<Long> seen = new HashSet<>();

        List<TodayItem> items = new ArrayList<>();
        List<TodayItem> later = new ArrayList<>();
        int work = 0;
        int plannedMin = 0;
        boolean allDone = true;
        for (PlanBlock b : todays) {
            boolean isBreak = BlockKind.BREAK.name().equals(b.getKind());
            if (!isBreak) {
                work++;
                plannedMin += b.getMinutes();
                if (!PlanBlock.Status.DONE.name().equals(b.getStatus())) allDone = false;
            }
            boolean first = !isBreak && b.getTaskId() != null && seen.add(b.getTaskId()) && !started.contains(b.getTaskId());
            TodayItem item = item(b, planBlocks, taskById, logByBlock.get(b.getId()), first);
            if (work > MAX_ITEMS) {
                if (!isBreak) later.add(item);
            } else {
                items.add(item);
            }
        }
        trimTrailingBreak(items);

        List<EarlierLog> earlier = new ArrayList<>();
        int doneMin = 0;
        for (SessionLog l : todaysLogs) {
            doneMin += l.getActualMin();
            if (l.getPlanBlockId() == null || !todaysIds.contains(l.getPlanBlockId())) {
                plannedMin += l.getPlannedMin();
                earlier.add(new EarlierLog(earlierTitle(l, taskById), l.getOutcome(), l.getPlannedMin(), l.getActualMin()));
            }
        }
        boolean enough = plannedMin > 0 && (doneMin * 10 >= plannedMin * 9 || (work > 0 && allDone));

        boolean covers = active.map(r -> !today.isBefore(r.getStartDate())
                && today.isBefore(r.getStartDate().plusDays(r.getHorizonDays()))).orElse(false);
        DayStatus status = covers ? dayStatus(plans.summary(active.get()).days(), today, limits) : dayStatus(List.of(), today, limits);
        boolean stale = active.map(r -> plans.isStale(userId, r, built.hash())).orElse(true);
        return new TodayView(today, built.now(), status, checkIn, items, later, earlier, plannedMin, doneMin, enough,
                active.isPresent(), covers, stale, active.map(PlanRun::getVersion).orElse(null), limits.noStudyAfter());
    }

    private TodayItem item(PlanBlock b, List<PlanBlock> planBlocks, Map<Long, Task> taskById, SessionLog log,
            boolean firstForTask) {
        List<ReasonView> reasons = plans.reasons(b).stream().map(PlanService::reasonView).toList();
        BlockKind kind = BlockKind.valueOf(b.getKind());
        Task t = b.getTaskId() == null ? null : taskById.get(b.getTaskId());
        if (kind == BlockKind.BREAK || t == null) {
            return new TodayItem(b.getId(), b.getTaskId(), b.getTitle(), b.getStart(), b.getEnd(), b.getMinutes(), kind,
                    b.getStatus(), null, null, null, false, false, false, false, false, null,
                    log == null ? null : log.getActualMin(), log == null ? null : log.getReason(), reasons);
        }
        TaskType type = TaskType.valueOf(t.getType().name());
        boolean starter = reasons.stream().anyMatch(r -> r.code() == ReasonCode.STARTER_STEP);
        boolean tooBig = reasons.stream().anyMatch(r -> r.code() == ReasonCode.SHORTER_BLOCKS_AFTER_TOO_BIG);
        boolean hard = starter || FirstSteps.isHard(type, t.getEstimateMin(), t.getImportance());
        String own = t.getFirstStep() == null || t.getFirstStep().isBlank() ? null : t.getFirstStep().trim();
        String firstStep = !firstForTask ? null : own != null ? own : hard ? FirstSteps.template(type) : null;
        boolean canSplit = t.getParentTaskId() == null && t.getStatus() == Task.Status.TODO && t.getEstimateMin() >= SPLIT_MIN;
        boolean suggestSplit = firstForTask && canSplit && (tooBig || t.getEstimateMin() >= SPLIT_SUGGEST_MIN);
        boolean last = planBlocks.stream().noneMatch(o -> b.getTaskId().equals(o.getTaskId())
                && !BlockKind.BREAK.name().equals(o.getKind()) && o.getPosition() > b.getPosition());
        return new TodayItem(b.getId(), t.getId(), b.getTitle(), b.getStart(), b.getEnd(), b.getMinutes(), kind,
                b.getStatus(), type, t.getDueDate(), firstStep, own == null && firstStep != null, hard, canSplit,
                suggestSplit, last, t.getIfThenCue(), log == null ? null : log.getActualMin(),
                log == null ? null : log.getReason(), reasons);
    }

    /** A break is only shown between two work blocks. */
    private static void trimTrailingBreak(List<TodayItem> items) {
        while (!items.isEmpty() && items.get(items.size() - 1).kind() == BlockKind.BREAK) items.remove(items.size() - 1);
    }

    private String earlierTitle(SessionLog l, Map<Long, Task> taskById) {
        if (l.getPlanBlockId() != null) {
            Optional<PlanBlock> b = blocks.findById(l.getPlanBlockId());
            if (b.isPresent()) return b.get().getTitle();
        }
        Task t = l.getTaskId() == null ? null : taskById.get(l.getTaskId());
        return t != null ? t.getTitle() : "A removed task";
    }

    static DayStatus dayStatus(List<DayLoad> days, LocalDate today, Limits limits) {
        for (DayLoad d : days) if (d.date().equals(today)) return d.status();
        if (limits.restDays().contains(today.getDayOfWeek())) return DayStatus.REST_DAY;
        if (!limits.studyDays().isEmpty() && !limits.studyDays().contains(today.getDayOfWeek())) {
            return DayStatus.NOT_A_STUDY_DAY;
        }
        return DayStatus.STUDY;
    }
}
