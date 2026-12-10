package com.studyfy.plan;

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
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.EnumSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Maps what Studyfy stores about a student (profile, tasks, goals; later check-ins and session logs) to a pure
 * engine {@link PlanRequest}. "Today" and "now" are taken in the student's own time zone.
 */
@Component
public class PlanInputs {
    public static final int HORIZON_DAYS = 7;
    static final int DEFAULT_WEEKLY_MIN = 600;
    static final int DEFAULT_MAX_PER_DAY = 240;
    static final int DEFAULT_SESSION = 50;

    /** The request plus a fingerprint of everything that would change the plan (the current time excluded). */
    public record Built(PlanRequest request, String hash, LocalDate today) {}

    private final ProfileService profiles;
    private final TaskRepository tasks;
    private final GoalRepository goals;
    private final Clock clock;

    public PlanInputs(ProfileService profiles, TaskRepository tasks, GoalRepository goals, Clock clock) {
        this.profiles = profiles;
        this.tasks = tasks;
        this.goals = goals;
        this.clock = clock;
    }

    public Built build(long userId) {
        StudentProfile p = profiles.entity(userId);
        ZonedDateTime now = ZonedDateTime.now(clock).withZoneSameInstant(zone(p.getTimezone()));
        LocalDate today = now.toLocalDate();

        Map<Long, Goal> goalById = goals.findByUserIdOrderByIdAsc(userId).stream()
                .collect(Collectors.toMap(Goal::getId, Function.identity()));
        List<Task> all = tasks.findByUserIdOrderByIdAsc(userId);
        Map<Long, Task> taskById = all.stream().collect(Collectors.toMap(Task::getId, Function.identity()));
        List<EngineTask> open = all.stream()
                .filter(t -> t.getStatus() == Task.Status.TODO)
                .map(t -> toEngine(t, taskById, goalById))
                .toList();

        PlanRequest req = new PlanRequest(today, HORIZON_DAYS, limits(p), open, List.of(), Map.of(), 1.0,
                now.toLocalTime().truncatedTo(ChronoUnit.MINUTES));
        return new Built(req, fingerprint(req), today);
    }

    static Limits limits(StudentProfile p) {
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
    static EngineTask toEngine(Task t, Map<Long, Task> taskById, Map<Long, Goal> goalById) {
        Task parent = t.getParentTaskId() == null ? null : taskById.get(t.getParentTaskId());
        String title = parent == null ? t.getTitle() : parent.getTitle() + " — " + t.getTitle();
        Goal goal = t.getGoalId() == null ? null : goalById.get(t.getGoalId());
        int importance = goal == null || goal.isArchived() ? t.getImportance() : Math.max(t.getImportance(), goal.getImportance());
        return new EngineTask(t.getId(), title, TaskType.valueOf(t.getType().name()), t.getDueDate(), importance,
                t.getEstimateMin(), 0);
    }

    private static EnumSet<DayOfWeek> days(String csv) {
        EnumSet<DayOfWeek> set = EnumSet.noneOf(DayOfWeek.class);
        set.addAll(ProfileService.parse(csv, DayOfWeek::valueOf));
        return set;
    }

    private static ZoneId zone(String id) {
        try {
            return ZoneId.of(id);
        } catch (DateTimeException | NullPointerException e) {
            return ZoneOffset.UTC;
        }
    }

    /** Deterministic: records print their fields; sets are EnumSets and maps are sorted. */
    static String fingerprint(PlanRequest r) {
        String canonical = String.join("|",
                "v1",
                r.start().toString(),
                String.valueOf(r.horizonDays()),
                r.limits().toString(),
                r.tasks().toString(),
                r.history().toString(),
                new TreeMap<>(r.dayStates()).toString(),
                String.valueOf(r.reliability()));
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(canonical.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
