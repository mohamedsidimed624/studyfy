package com.studyfy.demo;

import com.studyfy.auth.AppUser;
import com.studyfy.auth.AppUserRepository;
import com.studyfy.common.ApiException;
import com.studyfy.goal.Goal;
import com.studyfy.goal.GoalRepository;
import com.studyfy.plan.PlanService;
import com.studyfy.plan.UserClock;
import com.studyfy.profile.StudentProfile;
import com.studyfy.profile.StudentProfileRepository;
import com.studyfy.task.Task;
import com.studyfy.task.TaskRepository;
import com.studyfy.tracking.SessionLog;
import com.studyfy.tracking.SessionLogRepository;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Labelled demo accounts for the demo video and the judge sandbox: a realistic (made-up) student week, plus
 * simulated time so a few days of plan → log → replan can be shown in minutes. Only affects the caller's own
 * account, and only when studyfy.demo.enabled is true. Real accounts always run on real time.
 */
@Service
public class DemoService {
    /** Simulated time can run at most this far ahead (14 days). */
    static final int MAX_OFFSET_MIN = 14 * 24 * 60;

    public enum Advance { NEXT_MORNING, PLUS_3_HOURS, RESET }

    public record DemoStatus(boolean enabled, boolean active, LocalDateTime now, int offsetMin) {}

    private final AppUserRepository users;
    private final StudentProfileRepository profiles;
    private final GoalRepository goals;
    private final TaskRepository tasks;
    private final SessionLogRepository sessions;
    private final PlanService plans;
    private final UserClock userClock;
    private final JdbcTemplate jdbc;

    public DemoService(AppUserRepository users, StudentProfileRepository profiles, GoalRepository goals, TaskRepository tasks,
            SessionLogRepository sessions, PlanService plans, UserClock userClock, JdbcTemplate jdbc) {
        this.users = users;
        this.profiles = profiles;
        this.goals = goals;
        this.tasks = tasks;
        this.sessions = sessions;
        this.plans = plans;
        this.userClock = userClock;
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public DemoStatus status(long userId) {
        if (!userClock.demoEnabled()) return new DemoStatus(false, false, null, 0);
        boolean active = userClock.isDemo(userId);
        int offset = active ? profiles.findById(userId).map(StudentProfile::getClockOffsetMin).orElse(0) : 0;
        return new DemoStatus(true, active, userClock.now(userId).toLocalDateTime().withSecond(0).withNano(0), offset);
    }

    /**
     * Fills an empty account with the demo week (or, for a demo account, starts the demo over) and makes the
     * first plan. A real account that already has tasks or goals is never touched.
     */
    @Transactional
    public DemoStatus seed(long userId) {
        requireEnabled();
        AppUser user = users.findById(userId).orElseThrow(() -> ApiException.notFound("Account"));
        StudentProfile p = profiles.findById(userId).orElseGet(() -> new StudentProfile(userId));
        boolean hasData = !tasks.findByUserIdOrderByIdAsc(userId).isEmpty() || !goals.findByUserIdOrderByIdAsc(userId).isEmpty();
        if (hasData && !user.isDemo()) {
            throw new ApiException(HttpStatus.CONFLICT, "DEMO_NEEDS_EMPTY_ACCOUNT",
                    "Demo data can only be added to an account without tasks or goals.");
        }
        if (user.isDemo()) wipe(userId);
        user.markDemo();
        users.save(user);

        p.setStudyLevel("Second-year undergraduate (demo student)");
        p.setFixedCommitments("Lectures most mornings Tue/Thu; part-time job Saturday afternoon (demo)");
        p.setWeeklyHours(14);
        p.setStudyDays("MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY,SATURDAY");
        p.setRestDays("SUNDAY");
        p.setMaxMinutesPerDay(180);
        p.setNoStudyAfter(LocalTime.of(21, 0));
        p.setPreferredTime("MORNING");
        p.setSessionLengthMin(50);
        p.setPlanAdherence(3);
        p.setObstacles("TOO_BIG,START_LATE");
        p.setTypicalEnergy(2);
        p.setConsentData(true);
        if (p.getConsentAt() == null) p.setConsentAt(userClock.clock().instant());
        p.setOnboardingCompleted(true);
        p.setClockOffsetMin(0);
        p.touch();
        profiles.saveAndFlush(p);

        LocalDate d = userClock.now(userId).toLocalDate();
        Goal stats = goal(userId, "Pass Statistics 201 with a B+", Goal.Horizon.TERM, 5, "It's required for my major.");
        Goal bio = goal(userId, "Keep up with the Biology readings", Goal.Horizon.MONTH, 3, null);
        Goal essay = goal(userId, "Hand in the history essay without an all-nighter", Goal.Horizon.WEEK, 4, null);

        // Finished work with logged time: gives Studyfy a little history to calibrate from (readings ran long).
        done(userId, "Biology chapter 5", Task.Type.READING, bio, 60, 85, d.minusDays(6));
        done(userId, "Biology chapter 6", Task.Type.READING, bio, 60, 80, d.minusDays(4));
        done(userId, "Statistics problem set 4", Task.Type.PROBLEM_SET, stats, 120, 130, d.minusDays(3));

        task(userId, "Statistics problem set 5", Task.Type.PROBLEM_SET, stats, d.plusDays(2), 150, 4, null);
        task(userId, "Chemistry lab report", Task.Type.WRITING, null, d.plusDays(3), 90, 3, null);
        task(userId, "Biology chapter 7", Task.Type.READING, bio, d.plusDays(4), 90, 3, null);
        task(userId, "History essay draft", Task.Type.WRITING, essay, d.plusDays(5), 240, 4,
                "If it's 9:00 after breakfast, then I open the essay outline.");
        task(userId, "Statistics midterm prep", Task.Type.EXAM_PREP, stats, d.plusDays(6), 300, 5, null);
        tasks.flush();

        plans.generate(userId);
        return status(userId);
    }

    /** Moves a demo account's simulated time forward (or back to real time). */
    @Transactional
    public DemoStatus advance(long userId, Advance advance) {
        requireEnabled();
        StudentProfile p = profiles.findById(userId).filter(x -> userClock.isDemo(userId))
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "NOT_A_DEMO_ACCOUNT",
                        "Simulated time is only available for demo accounts."));
        int offset = switch (advance) {
            case RESET -> 0;
            case PLUS_3_HOURS -> p.getClockOffsetMin() + 180;
            case NEXT_MORNING -> {
                ZonedDateTime now = userClock.now(userId).truncatedTo(ChronoUnit.MINUTES);
                ZonedDateTime target = now.toLocalDate().plusDays(1).atTime(9, 0).atZone(now.getZone());
                yield p.getClockOffsetMin() + (int) Duration.between(now, target).toMinutes();
            }
        };
        if (offset > MAX_OFFSET_MIN) {
            throw ApiException.badRequest("DEMO_CLOCK_LIMIT", "Simulated time can run at most 14 days ahead. Start the demo over to reset it.");
        }
        p.setClockOffsetMin(offset);
        profiles.saveAndFlush(p);
        return status(userId);
    }

    private void requireEnabled() {
        if (!userClock.demoEnabled()) throw ApiException.notFound("Demo");
    }

    /** Removes the demo account's study data (never the account itself). */
    private void wipe(long userId) {
        for (String table : new String[] {"session_log", "adaptation_event", "check_in", "plan_run"}) {
            jdbc.update("delete from " + table + " where user_id = ?", userId);
        }
        jdbc.update("delete from task where user_id = ? and parent_task_id is not null", userId);
        jdbc.update("delete from task where user_id = ?", userId);
        jdbc.update("delete from goal where user_id = ?", userId);
    }

    private Goal goal(long userId, String title, Goal.Horizon horizon, int importance, String reason) {
        Goal g = new Goal(userId);
        g.setTitle(title);
        g.setHorizon(horizon);
        g.setImportance(importance);
        g.setReason(reason);
        return goals.save(g);
    }

    private Task task(long userId, String title, Task.Type type, Goal goal, LocalDate due, int estimate,
            int importance, String cue) {
        Task t = new Task(userId);
        t.setTitle(title);
        t.setType(type);
        t.setGoalId(goal == null ? null : goal.getId());
        t.setDueDate(due);
        t.setEstimateMin(estimate);
        t.setImportance(importance);
        t.setIfThenCue(cue);
        t.setStatus(Task.Status.TODO);
        return tasks.save(t);
    }

    private void done(long userId, String title, Task.Type type, Goal goal, int estimate, int actual, LocalDate day) {
        Task t = task(userId, title, type, goal, day, estimate, 3, null);
        t.setStatus(Task.Status.DONE);
        SessionLog log = new SessionLog(userId, null, t.getId(), type.name(), day, estimate);
        log.setOutcome(SessionLog.Outcome.DONE);
        log.setActualMin(actual);
        log.setLoggedAt(userClock.clock().instant());
        sessions.save(log);
    }
}
