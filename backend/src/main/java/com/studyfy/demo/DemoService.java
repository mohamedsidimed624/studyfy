package com.studyfy.demo;

import com.studyfy.auth.AppUser;
import com.studyfy.auth.AppUserRepository;
import com.studyfy.common.ApiException;
import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.DayLoad;
import com.studyfy.engine.PlanModel.DayStatus;
import com.studyfy.engine.PlanModel.Feasibility;
import com.studyfy.engine.PlanModel.PlanResult;
import com.studyfy.engine.PlanModel.PlannedBlock;
import com.studyfy.engine.PlanModel.Reason;
import com.studyfy.engine.PlanModel.ReasonCode;
import com.studyfy.engine.PlanModel.Verdict;
import com.studyfy.goal.Goal;
import com.studyfy.goal.GoalRepository;
import com.studyfy.plan.PlanBlock;
import com.studyfy.plan.PlanInputs;
import com.studyfy.plan.PlanRun;
import com.studyfy.plan.PlanRunRepository;
import com.studyfy.plan.PlanService;
import com.studyfy.plan.UserClock;
import com.studyfy.profile.StudentProfile;
import com.studyfy.profile.StudentProfileRepository;
import com.studyfy.task.Task;
import com.studyfy.task.TaskRepository;
import com.studyfy.tracking.SessionLog;
import com.studyfy.tracking.SessionLogRepository;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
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

    /** One block of the made-up past week: what was planned and what the demo student logged. */
    private record Past(Task task, int hour, int minute, int planned, SessionLog.Outcome outcome, int actual,
            String reason) {}

    private final AppUserRepository users;
    private final StudentProfileRepository profiles;
    private final GoalRepository goals;
    private final TaskRepository tasks;
    private final SessionLogRepository sessions;
    private final PlanService plans;
    private final PlanRunRepository runs;
    private final UserClock userClock;
    private final JdbcTemplate jdbc;

    public DemoService(AppUserRepository users, StudentProfileRepository profiles, GoalRepository goals, TaskRepository tasks,
            SessionLogRepository sessions, PlanService plans, PlanRunRepository runs, UserClock userClock,
            JdbcTemplate jdbc) {
        this.users = users;
        this.profiles = profiles;
        this.goals = goals;
        this.tasks = tasks;
        this.sessions = sessions;
        this.plans = plans;
        this.runs = runs;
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

        // Finished last week (readings ran long: 165 min logged against 120 estimated).
        Task bio5 = finished(userId, "Biology chapter 5", Task.Type.READING, bio, 60, d.minusDays(5));
        Task bio6 = finished(userId, "Biology chapter 6", Task.Type.READING, bio, 60, d.minusDays(3));
        Task ps4 = finished(userId, "Statistics problem set 4", Task.Type.PROBLEM_SET, stats, 120, d.minusDays(4));

        Task ps5 = task(userId, "Statistics problem set 5", Task.Type.PROBLEM_SET, stats, d.plusDays(2), 150, 4, null);
        Task chem = task(userId, "Chemistry lab report", Task.Type.WRITING, null, d.plusDays(3), 90, 3, null);
        task(userId, "Biology chapter 7", Task.Type.READING, bio, d.plusDays(4), 90, 3, null);
        Task history = task(userId, "History essay draft", Task.Type.WRITING, essay, d.plusDays(5), 240, 4,
                "If it's 9:00 after breakfast, then I open the essay outline.");
        task(userId, "Statistics midterm prep", Task.Type.EXAM_PREP, stats, d.plusDays(6), 300, 5, null);
        tasks.flush();

        // The past week (plan version 1), one entry list per study day in order. Mornings mostly went to plan;
        // evening blocks were often only partly done or felt too big; one block was never logged.
        var done = SessionLog.Outcome.DONE;
        var partly = SessionLog.Outcome.PARTIAL;
        var missed = SessionLog.Outcome.MISSED;
        List<List<Past>> studyDays = List.of(
                List.of(new Past(bio5, 9, 0, 45, done, 60, null), new Past(ps4, 10, 0, 45, done, 55, null)),
                List.of(new Past(bio5, 9, 0, 30, done, 25, null), new Past(ps4, 18, 0, 45, partly, 30, "TOO_BIG")),
                List.of(new Past(ps4, 9, 0, 45, done, 45, null), new Past(history, 18, 0, 45, missed, 0, "TOO_BIG")),
                List.of(new Past(bio6, 9, 0, 45, done, 50, null), new Past(chem, 18, 0, 45, partly, 20, "TOO_BIG")),
                List.of(new Past(bio6, 9, 0, 40, done, 30, null), new Past(ps5, 14, 0, 45, partly, 30, null)),
                List.of(new Past(ps5, 9, 0, 45, done, 45, null), new Past(history, 18, 0, 45, null, 0, null)));
        pastWeek(userId, p, d.minusDays(7), studyDays);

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

    /**
     * Stores the made-up past week as plan version 1 with its logs: the 7 days from {@code first}, study days
     * filled in order from {@code studyDays}, the rest day left free. An entry without an outcome stays not logged.
     */
    private void pastWeek(long userId, StudentProfile profile, LocalDate first, List<List<Past>> studyDays) {
        var limits = PlanInputs.limits(profile);
        int capacity = profile.getWeeklyHours() * 60 / limits.studyDays().size();
        List<PlannedBlock> blocks = new ArrayList<>();
        List<Past> entries = new ArrayList<>();
        List<DayLoad> days = new ArrayList<>();
        int studyDay = 0;
        int required = 0;
        for (int i = 0; i < 7; i++) {
            LocalDate day = first.plusDays(i);
            DayOfWeek dow = day.getDayOfWeek();
            if (limits.restDays().contains(dow) || studyDay >= studyDays.size()) {
                days.add(new DayLoad(day, 0, 0, DayStatus.REST_DAY, false));
                continue;
            }
            List<Past> today = studyDays.get(studyDay++);
            int dayPlanned = today.stream().mapToInt(Past::planned).sum();
            for (Past e : today) {
                LocalTime start = LocalTime.of(e.hour(), e.minute());
                Reason why = e.hour() < 12 ? Reason.of(ReasonCode.PREFERRED_WINDOW, "window", "MORNING")
                        : Reason.of(ReasonCode.WITHIN_DAILY_LIMIT, "planned", dayPlanned, "capacity", capacity);
                blocks.add(new PlannedBlock(e.task().getId(), e.task().getTitle(), day, start,
                        start.plusMinutes(e.planned()), e.planned(), BlockKind.WORK, List.of(why)));
                entries.add(e);
            }
            days.add(new DayLoad(day, capacity, dayPlanned, DayStatus.STUDY, false));
            required += dayPlanned;
        }
        PlanResult result = new PlanResult(blocks, days,
                new Feasibility(Verdict.ON_TRACK, required, capacity * studyDays.size(), List.of(), List.of()),
                List.of(), Map.of());
        PlanRun run = runs.save(new PlanRun(userId, 1, first.atTime(8, 0), 7, Verdict.ON_TRACK.name(),
                "demo-past-week", plans.summaryJson(result, limits), userClock.clock().instant()));
        List<PlanBlock> rows = plans.store(userId, run, result);
        for (int i = 0; i < rows.size(); i++) {
            Past e = entries.get(i);
            if (e.outcome() == null) continue;
            PlanBlock row = rows.get(i);
            row.setStatus(PlanBlock.Status.valueOf(e.outcome().name()));
            SessionLog log = new SessionLog(userId, row.getId(), e.task().getId(), e.task().getType().name(),
                    row.getDate(), e.planned());
            log.setOutcome(e.outcome());
            log.setActualMin(e.actual());
            log.setReason(e.reason());
            log.setLoggedAt(userClock.clock().instant());
            sessions.save(log);
        }
    }

    /** Removes the demo account's study data (never the account itself). */
    private void wipe(long userId) {
        for (String table : new String[] {"session_log", "adaptation_event", "check_in", "review_decision", "plan_run"}) {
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

    private Task finished(long userId, String title, Task.Type type, Goal goal, int estimate, LocalDate due) {
        Task t = task(userId, title, type, goal, due, estimate, 3, null);
        t.setStatus(Task.Status.DONE);
        return t;
    }
}
