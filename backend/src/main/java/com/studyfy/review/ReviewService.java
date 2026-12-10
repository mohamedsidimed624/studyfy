package com.studyfy.review;

import com.studyfy.common.ApiException;
import com.studyfy.engine.Adaptation.MissReason;
import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.Limits;
import com.studyfy.insight.Noticed;
import com.studyfy.insight.ObservedStats;
import com.studyfy.insight.ObservedStats.BlockFact;
import com.studyfy.insight.ObservedStats.LogFact;
import com.studyfy.insight.ObservedStats.Outcome;
import com.studyfy.insight.ObservedStats.Period;
import com.studyfy.insight.ObservedStats.RunFact;
import com.studyfy.insight.ObservedStats.Settings;
import com.studyfy.insight.ObservedStats.TimeOfDay;
import com.studyfy.insight.Suggestions;
import com.studyfy.insight.Suggestions.Current;
import com.studyfy.insight.Suggestions.Suggestion;
import com.studyfy.plan.PlanBlockRepository;
import com.studyfy.plan.PlanInputs;
import com.studyfy.plan.PlanRun;
import com.studyfy.plan.PlanRunRepository;
import com.studyfy.plan.UserClock;
import com.studyfy.profile.ProfileDtos.PreferredTime;
import com.studyfy.profile.ProfileDtos.ProfileUpdate;
import com.studyfy.profile.ProfileService;
import com.studyfy.profile.StudentProfile;
import com.studyfy.review.ReviewDtos.Choice;
import com.studyfy.review.ReviewDtos.CountsView;
import com.studyfy.review.ReviewDtos.DayView;
import com.studyfy.review.ReviewDtos.DecisionRequest;
import com.studyfy.review.ReviewDtos.DecisionView;
import com.studyfy.review.ReviewDtos.EstimateView;
import com.studyfy.review.ReviewDtos.NoticedView;
import com.studyfy.review.ReviewDtos.ReviewView;
import com.studyfy.review.ReviewDtos.SuggestionView;
import com.studyfy.review.ReviewDtos.TimeView;
import com.studyfy.task.TaskRepository;
import com.studyfy.tracking.SessionLog;
import com.studyfy.tracking.SessionLogRepository;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Weekly review: the last 7 complete days from the student's own plans and logs, estimate accuracy, and at most
 * one suggestion. A suggestion changes the profile only when the student accepts it; the plan then changes
 * through the usual previewed replan. After any answer, no new suggestion is offered for 7 days.
 */
@Service
public class ReviewService {
    static final int DAYS = 7;
    static final int NOTICED_DAYS = 28;
    static final int QUIET_DAYS_AFTER_ANSWER = 7;

    private final UserClock userClock;
    private final ProfileService profiles;
    private final PlanRunRepository runs;
    private final PlanBlockRepository blocks;
    private final SessionLogRepository sessions;
    private final TaskRepository tasks;
    private final ReviewDecisionRepository decisions;

    public ReviewService(UserClock userClock, ProfileService profiles, PlanRunRepository runs, PlanBlockRepository blocks,
            SessionLogRepository sessions, TaskRepository tasks, ReviewDecisionRepository decisions) {
        this.userClock = userClock;
        this.profiles = profiles;
        this.runs = runs;
        this.blocks = blocks;
        this.sessions = sessions;
        this.tasks = tasks;
        this.decisions = decisions;
    }

    @Transactional(readOnly = true)
    public ReviewView week(long userId) {
        LocalDateTime now = userClock.now(userId).toLocalDateTime();
        StudentProfile profile = profiles.entity(userId);
        Limits limits = PlanInputs.limits(profile);
        Period p = period(userId, now, limits, DAYS);
        Optional<ReviewDecision> last = decisions.findFirstByUserIdOrderByIdDesc(userId);
        boolean answeredRecently = last.isPresent() && quiet(last.get(), now.toLocalDate());
        Optional<Suggestion> suggestion = answeredRecently ? Optional.empty() : Suggestions.pick(p, current(profile, limits));
        return view(userId, p, limits, suggestion.orElse(null), last.orElse(null));
    }

    @Transactional
    public ReviewView decide(long userId, DecisionRequest req) {
        LocalDateTime now = userClock.now(userId).toLocalDateTime();
        Optional<ReviewDecision> last = decisions.findFirstByUserIdOrderByIdDesc(userId);
        if (last.isPresent() && quiet(last.get(), now.toLocalDate())) {
            throw new ApiException(HttpStatus.CONFLICT, "SUGGESTION_ALREADY_ANSWERED",
                    "You already answered this week's suggestion.");
        }
        StudentProfile profile = profiles.entity(userId);
        Limits limits = PlanInputs.limits(profile);
        Suggestion s = Suggestions.pick(period(userId, now, limits, DAYS), current(profile, limits))
                .filter(x -> x.kind() == req.kind() && x.toValue().equals(req.toValue()))
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "SUGGESTION_CHANGED",
                        "This suggestion has changed since it was shown. Here is the current review."));
        if (req.choice() == Choice.ACCEPT) profiles.update(userId, change(s));
        decisions.save(new ReviewDecision(userId, s.kind().name(), s.fromValue(), s.toValue(),
                req.choice() == Choice.ACCEPT ? ReviewDecision.ACCEPTED : ReviewDecision.KEPT, now.toLocalDate(),
                userClock.clock().instant()));
        return week(userId);
    }

    /** Stated next to observed over the last 28 days, for the profile. Read-only: it never changes a setting. */
    @Transactional(readOnly = true)
    public NoticedView noticed(long userId) {
        LocalDateTime now = userClock.now(userId).toLocalDateTime();
        StudentProfile profile = profiles.entity(userId);
        Period p = period(userId, now, PlanInputs.limits(profile), NOTICED_DAYS);
        TimeOfDay stated = profile.getPreferredTime() == null ? null : TimeOfDay.valueOf(profile.getPreferredTime());
        Noticed.Summary n = Noticed.of(p, profile.getSessionLengthMin(), stated, profile.getWeeklyHours());
        return new NoticedView(p.from(), p.to(), p.hasData(), n.session().statedMin(), n.session().averageMin(),
                n.session().sessions(), n.time().stated(), n.time().best(), n.time().done(), n.time().logged(), n.time().compared(),
                n.week().statedHours(), n.week().loggedMinPerWeek(), n.week().daysCovered(), estimates(userId));
    }

    /** The {@code days} days before today, from the student's plans and logs. */
    Period period(long userId, LocalDateTime now, Limits limits, int days) {
        LocalDate to = now.toLocalDate().minusDays(1);
        LocalDate from = to.minusDays(days - 1L);
        List<RunFact> runFacts = runs.findByUserIdAndStateOrderByVersionAsc(userId, PlanRun.ACTIVE).stream()
                .map(r -> new RunFact(r.getId(), r.getVersion(), r.getPlannedFrom()))
                .toList();
        List<BlockFact> blockFacts = blocks.findByUserIdAndDateBetween(userId, from, to).stream()
                .filter(b -> !BlockKind.BREAK.name().equals(b.getKind()))
                .map(b -> new BlockFact(b.getId(), b.getPlanRunId(), b.getDate(), b.getStart(), b.getEnd(), b.getMinutes()))
                .toList();
        List<LogFact> logFacts = sessions.findByUserIdAndDayBetweenOrderByDayAscIdAsc(userId, from, to).stream()
                .map(l -> new LogFact(l.getPlanBlockId(), l.getDay(), l.getPlannedMin(), l.getActualMin(),
                        Outcome.valueOf(l.getOutcome()), l.getReason() == null ? null : MissReason.valueOf(l.getReason())))
                .toList();
        Settings settings = new Settings(limits.studyDays(), limits.restDays(), limits.maxMinutesPerDay());
        return ObservedStats.period(from, to, now, settings, runFacts, blockFacts, logFacts);
    }

    /** Estimate accuracy over all finished tasks with logged time. */
    private List<EstimateView> estimates(long userId) {
        Map<Long, Integer> loggedByTask = new HashMap<>();
        for (SessionLog l : sessions.findByUserIdOrderByDayAscIdAsc(userId)) {
            if (l.getTaskId() != null) loggedByTask.merge(l.getTaskId(), l.getActualMin(), Integer::sum);
        }
        return ObservedStats.estimates(
                        PlanInputs.calibrationHistory(tasks.findByUserIdOrderByIdAsc(userId), loggedByTask)).stream()
                .map(e -> new EstimateView(e.type(), e.tasks(), e.estimateMin(), e.actualMin(), e.observedRatio(),
                        e.plannerRatio()))
                .toList();
    }

    private ReviewView view(long userId, Period p, Limits limits, Suggestion s, ReviewDecision last) {
        List<EstimateView> estimates = estimates(userId);
        List<DayView> days = p.days().stream()
                .map(d -> new DayView(d.date(), d.kind(), d.plannedMin(), d.loggedMin(), d.notLoggedMin(),
                        CountsView.of(d.counts()), d.overMax()))
                .toList();
        List<TimeView> byTime = p.byTime().stream().map(t -> new TimeView(t.time(), CountsView.of(t.counts()))).toList();
        SuggestionView suggestion = s == null ? null
                : new SuggestionView(s.kind(), s.fromValue(), s.toValue(), s.title(), s.detail());
        DecisionView decision = last == null ? null
                : new DecisionView(Suggestions.Kind.valueOf(last.getKind()), last.getFromValue(), last.getToValue(),
                        last.getDecision(), last.getDecidedOn(), last.getDecidedOn().plusDays(QUIET_DAYS_AFTER_ANSWER));
        return new ReviewView(p.from(), p.to(), p.hasData(), p.plannedMin(), p.loggedMin(), p.notLoggedMin(),
                CountsView.of(p.counts()), p.restDays(), p.restDaysKept(), p.daysOverMax(), limits.maxMinutesPerDay(),
                p.avgSessionMin(), days, byTime, estimates, suggestion, decision);
    }

    private static boolean quiet(ReviewDecision d, LocalDate today) {
        return today.isBefore(d.getDecidedOn().plusDays(QUIET_DAYS_AFTER_ANSWER));
    }

    private static Current current(StudentProfile p, Limits limits) {
        TimeOfDay preferred = p.getPreferredTime() == null ? null : TimeOfDay.valueOf(p.getPreferredTime());
        return new Current(limits.sessionLengthMin(), preferred, p.getWeeklyHours());
    }

    /** The one profile field the accepted suggestion changes. */
    private static ProfileUpdate change(Suggestion s) {
        Integer session = s.kind() == Suggestions.Kind.SESSION_LENGTH ? Integer.valueOf(s.toValue()) : null;
        PreferredTime time = s.kind() == Suggestions.Kind.PREFERRED_TIME ? PreferredTime.valueOf(s.toValue()) : null;
        Integer hours = s.kind() == Suggestions.Kind.WEEKLY_HOURS ? Integer.valueOf(s.toValue()) : null;
        return new ProfileUpdate(null, null, hours, null, time, session, null, null, null, null, null, null, null, null,
                null, null);
    }
}
