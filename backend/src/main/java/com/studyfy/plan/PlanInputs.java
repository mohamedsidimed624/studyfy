package com.studyfy.plan;

import com.studyfy.engine.Adaptation;
import com.studyfy.engine.Adaptation.MissReason;
import com.studyfy.engine.Adaptation.Outcome;
import com.studyfy.engine.Adaptation.PastBlock;
import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.CalibrationSample;
import com.studyfy.engine.PlanModel.DayState;
import com.studyfy.engine.PlanModel.EngineTask;
import com.studyfy.engine.PlanModel.Limits;
import com.studyfy.engine.PlanModel.PlanRequest;
import com.studyfy.engine.PlanModel.TaskType;
import com.studyfy.engine.PlanModel.Window;
import com.studyfy.goal.Goal;
import com.studyfy.goal.GoalRepository;
import com.studyfy.profile.ProfileService;
import com.studyfy.profile.StudentProfile;
import com.studyfy.task.Task;
import com.studyfy.task.TaskRepository;
import com.studyfy.tracking.CheckIn;
import com.studyfy.tracking.CheckInRepository;
import com.studyfy.tracking.SessionLog;
import com.studyfy.tracking.SessionLogRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Maps what Studyfy stores about a student to a pure engine {@link PlanRequest}: profile limits, open tasks with
 * the time already logged, calibration history from finished tasks, today's check-in, and the reason → action
 * rules from {@link Adaptation} for blocks that didn't happen. "Today" and "now" are in the student's time zone.
 */
@Component
public class PlanInputs {
    public static final int HORIZON_DAYS = 7;
    static final int DEFAULT_WEEKLY_MIN = 600;
    static final int DEFAULT_MAX_PER_DAY = 240;
    static final int DEFAULT_SESSION = 50;

    /**
     * @param hash fingerprint of what should change the plan: tasks, limits, date, check-ins and reported misses.
     *             Progress (minutes done) and the time of day are left out, so logging a block as done does not
     *             make the plan "out of date".
     * @param past what happened to blocks so far: every logged outcome, plus the current plan's earlier blocks
     *             that were not logged (neutral)
     */
    public record Built(PlanRequest request, String hash, LocalDate today, LocalTime now, List<PastBlock> past,
            Set<Long> openTaskIds, Limits limits, int reportedMisses) {

        /** The moment a plan built from these inputs starts to apply (student-local, whole minutes). */
        public LocalDateTime plannedFrom() {
            return LocalDateTime.of(today, now == null ? LocalTime.MIDNIGHT : now).truncatedTo(ChronoUnit.MINUTES);
        }
    }

    private final ProfileService profiles;
    private final TaskRepository tasks;
    private final GoalRepository goals;
    private final SessionLogRepository sessions;
    private final CheckInRepository checkIns;
    private final PlanRunRepository runs;
    private final PlanBlockRepository blocks;
    private final UserClock userClock;

    public PlanInputs(ProfileService profiles, TaskRepository tasks, GoalRepository goals, SessionLogRepository sessions,
            CheckInRepository checkIns, PlanRunRepository runs, PlanBlockRepository blocks, UserClock userClock) {
        this.profiles = profiles;
        this.tasks = tasks;
        this.goals = goals;
        this.sessions = sessions;
        this.checkIns = checkIns;
        this.runs = runs;
        this.blocks = blocks;
        this.userClock = userClock;
    }

    public Built build(long userId) {
        StudentProfile p = profiles.entity(userId);
        ZonedDateTime now = userClock.now(userId);
        LocalDate today = now.toLocalDate();
        LocalTime time = now.toLocalTime().truncatedTo(ChronoUnit.MINUTES);
        Limits limits = limits(p);

        Map<Long, Goal> goalById = goals.findByUserIdOrderByIdAsc(userId).stream()
                .collect(Collectors.toMap(Goal::getId, Function.identity()));
        List<Task> all = tasks.findByUserIdOrderByIdAsc(userId);
        Map<Long, Task> taskById = all.stream().collect(Collectors.toMap(Task::getId, Function.identity()));

        List<SessionLog> logs = sessions.findByUserIdOrderByDayAscIdAsc(userId);
        Map<Long, Integer> doneByTask = new HashMap<>();
        int completedToday = 0;
        List<PastBlock> past = new ArrayList<>();
        for (SessionLog l : logs) {
            if (l.getTaskId() != null) doneByTask.merge(l.getTaskId(), l.getActualMin(), Integer::sum);
            if (l.getDay().equals(today)) completedToday += l.getActualMin();
            if (l.getTaskId() != null) {
                past.add(new PastBlock(l.getTaskId(), l.getDay(), l.getPlannedMin(), Outcome.valueOf(l.getOutcome()),
                        l.getReason() == null ? null : MissReason.valueOf(l.getReason())));
            }
        }
        runs.active(userId).ifPresent(run -> blocks.findByPlanRunIdOrderByPositionAsc(run.getId()).stream()
                .filter(b -> b.getTaskId() != null && !BlockKind.BREAK.name().equals(b.getKind()))
                .filter(b -> PlanBlock.Status.PLANNED.name().equals(b.getStatus()))
                .filter(b -> b.getDate().isBefore(today) || (b.getDate().equals(today) && !b.getEnd().isAfter(time)))
                .forEach(b -> past.add(new PastBlock(b.getTaskId(), b.getDate(), b.getMinutes(), Outcome.NOT_LOGGED, null))));

        List<CalibrationSample> history = calibrationHistory(all, doneByTask);
        List<EngineTask> open = all.stream()
                .filter(t -> t.getStatus() == Task.Status.TODO)
                .map(t -> toEngine(t, taskById, goalById, doneByTask.getOrDefault(t.getId(), 0)))
                .toList();
        List<EngineTask> adjusted = Adaptation.adjust(open, past);

        Map<LocalDate, DayState> states = new TreeMap<>();
        Map<LocalDate, CheckIn> byDay = new HashMap<>();
        checkIns.findByUserIdAndDayBetweenOrderByDayAsc(userId, today, today.plusDays(HORIZON_DAYS - 1L))
                .forEach(c -> byDay.put(c.getDay(), c));
        CheckIn todayCheckIn = byDay.get(today);
        Integer energyToday = Adaptation.energyToday(todayCheckIn == null ? null : todayCheckIn.getEnergy(), past, today);
        if (todayCheckIn != null || energyToday != null || completedToday > 0) {
            states.put(today, new DayState(todayCheckIn == null ? null : todayCheckIn.getAvailableMin(), energyToday,
                    completedToday));
        }
        byDay.forEach((day, c) -> {
            if (!day.equals(today)) states.put(day, new DayState(c.getAvailableMin(), c.getEnergy(), 0));
        });

        PlanRequest req = new PlanRequest(today, HORIZON_DAYS, limits, adjusted, history, states, 1.0, time);
        Set<Long> openIds = open.stream().map(EngineTask::id).collect(Collectors.toSet());
        int reportedMisses = (int) past.stream()
                .filter(b -> b.outcome() == Outcome.MISSED || b.outcome() == Outcome.PARTIAL).count();
        return new Built(req, fingerprint(req, reportedMisses), today, time, List.copyOf(past), openIds, limits,
                reportedMisses);
    }

    /**
     * Finished tasks with logged time: the student's own estimate history. Logged time is compared with the estimate
     * the task had before any work was logged (the forecast), not one raised after running over.
     */
    public static List<CalibrationSample> calibrationHistory(List<Task> all, Map<Long, Integer> loggedByTask) {
        return all.stream()
                .filter(t -> t.getStatus() == Task.Status.DONE && loggedByTask.getOrDefault(t.getId(), 0) > 0)
                .map(t -> new CalibrationSample(TaskType.valueOf(t.getType().name()), forecast(t),
                        loggedByTask.get(t.getId())))
                .toList();
    }

    public static Limits limits(StudentProfile p) {
        Set<String> obstacles = Set.copyOf(ProfileService.parse(p.getObstacles(), String::valueOf));
        return new Limits(
                days(p.getStudyDays()),
                days(p.getRestDays()),
                p.getWeeklyHours() != null ? p.getWeeklyHours() * 60 : DEFAULT_WEEKLY_MIN,
                p.getMaxMinutesPerDay() != null ? p.getMaxMinutesPerDay() : DEFAULT_MAX_PER_DAY,
                p.getSessionLengthMin() != null ? p.getSessionLengthMin() : DEFAULT_SESSION,
                p.getPreferredTime() != null ? Window.valueOf(p.getPreferredTime()) : Window.AFTERNOON,
                p.getNoStudyAfter(),
                obstacles.contains("TOO_BIG"),
                obstacles.contains("OVERCOMMIT"));
    }

    /**
     * Steps carry their parent's title for context. A task linked to a goal counts as at least as important as
     * that goal (archived goals are ignored).
     */
    static int forecast(Task t) {
        return t.getFirstEstimateMin() != null ? t.getFirstEstimateMin() : t.getEstimateMin();
    }

    static EngineTask toEngine(Task t, Map<Long, Task> taskById, Map<Long, Goal> goalById, int doneMin) {
        Task parent = t.getParentTaskId() == null ? null : taskById.get(t.getParentTaskId());
        String title = parent == null ? t.getTitle() : parent.getTitle() + " — " + t.getTitle();
        Goal goal = t.getGoalId() == null ? null : goalById.get(t.getGoalId());
        int importance = goal == null || goal.isArchived() ? t.getImportance() : Math.max(t.getImportance(), goal.getImportance());
        return new EngineTask(t.getId(), title, TaskType.valueOf(t.getType().name()), t.getDueDate(), importance,
                t.getEstimateMin(), doneMin, forecast(t) != t.getEstimateMin());
    }

    private static EnumSet<DayOfWeek> days(String csv) {
        EnumSet<DayOfWeek> set = EnumSet.noneOf(DayOfWeek.class);
        set.addAll(ProfileService.parse(csv, DayOfWeek::valueOf));
        return set;
    }

    /**
     * Deterministic. Progress (done minutes) and the time of day are deliberately excluded, and so are the
     * starter/rescheduled flags (a later "done" clears them): instead, every reported miss counts once, so a miss
     * offers a replan but finishing the rescheduled work afterwards does not.
     */
    static String fingerprint(PlanRequest r, int reportedMisses) {
        String tasksPart = r.tasks().stream()
                .map(t -> String.join(",", String.valueOf(t.id()), t.title(), t.type().name(), String.valueOf(t.due()),
                        String.valueOf(t.importance()), String.valueOf(t.estimateMin()), String.valueOf(t.maxBlockMin())))
                .collect(Collectors.joining(";"));
        String statesPart = new TreeMap<>(r.dayStates()).entrySet().stream()
                .filter(e -> e.getValue().availableMin() != null || e.getValue().energy() != null)
                .map(e -> e.getKey() + "=" + e.getValue().availableMin() + "/" + e.getValue().energy())
                .collect(Collectors.joining(";"));
        String canonical = String.join("|", "v3", r.start().toString(), String.valueOf(r.horizonDays()),
                r.limits().toString(), tasksPart, r.history().toString(), statesPart, String.valueOf(r.reliability()),
                "misses=" + reportedMisses);
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(canonical.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
