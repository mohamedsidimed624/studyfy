package com.studyfy.adapt;

import com.studyfy.adapt.AdaptDtos.ChangeView;
import com.studyfy.adapt.AdaptDtos.Preview;
import com.studyfy.adapt.AdaptDtos.Stored;
import com.studyfy.adapt.AdaptDtos.Trigger;
import com.studyfy.common.ApiException;
import com.studyfy.engine.Adaptation;
import com.studyfy.engine.Adaptation.Change;
import com.studyfy.engine.Adaptation.ChangeKind;
import com.studyfy.engine.Adaptation.Outcome;
import com.studyfy.engine.Adaptation.PastBlock;
import com.studyfy.engine.PlanModel.PlanResult;
import com.studyfy.engine.PlanModel.PlannedBlock;
import com.studyfy.engine.PlanModel.ReasonCode;
import com.studyfy.engine.Scheduler;
import com.studyfy.plan.PlanBlock;
import com.studyfy.plan.PlanBlockRepository;
import com.studyfy.plan.PlanDtos.PlanView;
import com.studyfy.plan.PlanDtos.Summary;
import com.studyfy.plan.PlanInputs;
import com.studyfy.plan.PlanRun;
import com.studyfy.plan.PlanRunRepository;
import com.studyfy.plan.PlanService;
import com.studyfy.tracking.AdaptationEvent;
import com.studyfy.tracking.AdaptationEventRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

/**
 * Preview → decide. A preview stores the replan as a PROPOSED run next to the active plan; only the student's
 * "apply" makes it active. Every decision is recorded as an adaptation event.
 */
@Service
public class AdaptService {
    private final PlanInputs inputs;
    private final PlanService plans;
    private final PlanRunRepository runs;
    private final PlanBlockRepository blocks;
    private final AdaptationEventRepository events;
    private final ObjectMapper json;
    private final Clock clock;

    public AdaptService(PlanInputs inputs, PlanService plans, PlanRunRepository runs, PlanBlockRepository blocks,
            AdaptationEventRepository events, ObjectMapper json, Clock clock) {
        this.inputs = inputs;
        this.plans = plans;
        this.runs = runs;
        this.blocks = blocks;
        this.events = events;
        this.json = json;
        this.clock = clock;
    }

    @Transactional
    public Preview preview(long userId) {
        PlanRun active = runs.active(userId).orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "NO_PLAN_YET",
                "Make your first plan before updating it."));
        PlanInputs.Built built = inputs.build(userId);
        runs.deleteAll(runs.findByUserIdAndState(userId, PlanRun.PROPOSED));
        runs.flush();
        if (active.getInputHash().equals(built.hash())) {
            return new Preview(null, active.getVersion(), true, true, false, List.of(), List.of(), null);
        }

        PlanResult result = Scheduler.plan(built.request());
        List<PlanBlock> activeBlocks = blocks.findByPlanRunIdOrderByPositionAsc(active.getId());
        List<PlannedBlock> ahead = activeBlocks.stream()
                .filter(b -> PlanBlock.Status.PLANNED.name().equals(b.getStatus()))
                .filter(b -> isAhead(b, built.today(), built.now()))
                .map(plans::toPlanned)
                .toList();
        // blocks of the current plan logged as partly done or not done: what the student reported since it was made
        Set<Long> reportedNow = new HashSet<>();
        activeBlocks.stream().filter(b -> b.getTaskId() != null)
                .filter(b -> PlanBlock.Status.MISSED.name().equals(b.getStatus())
                        || PlanBlock.Status.PARTIAL.name().equals(b.getStatus()))
                .forEach(b -> reportedNow.add(b.getTaskId()));
        Summary activeSummary = plans.summary(active);
        Set<Long> unscheduledBefore = new HashSet<>();
        activeSummary.unscheduled().forEach(u -> unscheduledBefore.add(u.taskId()));
        List<Change> changes = Adaptation.diff(ahead, activeSummary.days(), result, built.openTaskIds(),
                built.past(), reportedNow, unscheduledBefore);
        boolean welcomeBack = welcomeBack(built.past(), built.today());
        Set<Long> knownTasks = new HashSet<>();
        activeBlocks.forEach(b -> knownTasks.add(b.getTaskId()));
        activeSummary.unscheduled().forEach(u -> knownTasks.add(u.taskId()));
        boolean settingsChanged = !PlanService.limitsView(built.limits()).equals(activeSummary.limits());
        List<Trigger> triggers = triggers(active, built.today(), changes, built.past(), built.reportedMisses(),
                settingsChanged, knownTasks);
        String stored = json.writeValueAsString(new Stored(triggers, welcomeBack, changes));

        PlanRun proposal = runs.save(PlanRun.proposal(userId, active.getVersion(), built.plannedFrom(),
                built.request().horizonDays(), result.feasibility().verdict().name(), built.hash(),
                plans.summaryJson(result, built.limits()), clock.instant(), stored));
        proposal.setReportedMisses(built.reportedMisses());
        List<PlanBlock> rows = plans.store(userId, proposal, result);
        return new Preview(proposal.getId(), active.getVersion(), false, changes.isEmpty(), welcomeBack, triggers,
                changes.stream().map(ChangeView::of).toList(), plans.view(proposal, rows));
    }

    /**
     * Makes the proposal the active plan. Idempotent: applying an already-applied proposal returns it again.
     * Refused when the plan or its inputs changed after the preview (the student must see what they accept).
     */
    @Transactional
    public PlanView apply(long userId, long proposalId) {
        PlanRun run = runs.findByIdAndUserId(proposalId, userId)
                .filter(r -> r.getBasedOnVersion() != null)
                .orElseThrow(() -> ApiException.notFound("Proposal"));
        if (PlanRun.ACTIVE.equals(run.getState())) return plans.view(run);

        Optional<PlanRun> active = runs.active(userId);
        PlanInputs.Built built = inputs.build(userId);
        if (active.isEmpty() || !active.get().getVersion().equals(run.getBasedOnVersion())
                || !built.hash().equals(run.getInputHash())) {
            throw new ApiException(HttpStatus.CONFLICT, "PREVIEW_OUTDATED",
                    "Something changed since this preview. Look at the new preview before applying it.");
        }
        Stored stored = stored(run);
        run.activate();
        runs.saveAndFlush(run);
        events.save(new AdaptationEvent(userId, run.getBasedOnVersion(), run.getVersion(), AdaptationEvent.ACCEPTED,
                joined(stored.triggers()), json.writeValueAsString(stored.changes()), run.getInputHash(),
                clock.instant()));
        return plans.view(run);
    }

    /** Keeps the current plan. The same replan is not suggested again until something else changes. */
    @Transactional
    public void reject(long userId, long proposalId) {
        PlanRun run = runs.findByIdAndUserId(proposalId, userId)
                .filter(r -> PlanRun.PROPOSED.equals(r.getState()))
                .orElseThrow(() -> ApiException.notFound("Proposal"));
        Stored stored = stored(run);
        events.save(new AdaptationEvent(userId, run.getBasedOnVersion(), null, AdaptationEvent.REJECTED,
                joined(stored.triggers()), json.writeValueAsString(stored.changes()), run.getInputHash(),
                clock.instant()));
        runs.delete(run);
    }

    /** A block is still ahead if it hasn't ended yet. */
    static boolean isAhead(PlanBlock b, LocalDate today, LocalTime now) {
        return b.getDate().isAfter(today) || (b.getDate().equals(today) && b.getEnd().isAfter(now));
    }

    /** Back after a while: blocks on two or more earlier days weren't logged and nothing was logged since. */
    static boolean welcomeBack(List<PastBlock> past, LocalDate today) {
        Set<LocalDate> quietDays = past.stream()
                .filter(p -> p.outcome() == Outcome.NOT_LOGGED && p.date().isBefore(today))
                .map(PastBlock::date)
                .collect(Collectors.toSet());
        Optional<LocalDate> lastLogged = past.stream()
                .filter(p -> p.outcome() != Outcome.NOT_LOGGED)
                .map(PastBlock::date)
                .max(LocalDate::compareTo);
        return quietDays.size() >= 2 && lastLogged.map(d -> d.isBefore(today.minusDays(1))).orElse(true);
    }

    /**
     * Why the plan needs an update, as the student would put it. A miss counts only when it was reported after the
     * current plan was made (its stored count went up); older reports the current plan already handled do not.
     *
     * @param missesNow "didn't happen / partly done" logs so far
     * @param settingsChanged the profile limits differ from the ones the current plan used
     * @param knownTasks tasks the current plan already had (planned or not fitting); others are new work
     */
    static List<Trigger> triggers(PlanRun active, LocalDate today, List<Change> changes, List<PastBlock> past,
            int missesNow, boolean settingsChanged, Set<Long> knownTasks) {
        EnumSet<Trigger> t = EnumSet.noneOf(Trigger.class);
        if (!active.getStartDate().equals(today)) t.add(Trigger.NEW_DAY);
        if (past.stream().anyMatch(p -> p.outcome() == Outcome.NOT_LOGGED)) t.add(Trigger.NOT_LOGGED);
        Integer missesBefore = active.getReportedMisses();
        if (missesBefore != null && missesNow > missesBefore) t.add(Trigger.MISS_REPORTED);
        if (settingsChanged) t.add(Trigger.SETTINGS_CHANGED);
        for (Change c : changes) {
            Set<ReasonCode> codes = c.reasons().stream().map(r -> r.code()).collect(Collectors.toSet());
            boolean missCodes = codes.contains(ReasonCode.RESCHEDULED_AFTER_MISS) || codes.contains(ReasonCode.STARTER_STEP)
                    || codes.contains(ReasonCode.SHORTER_BLOCKS_AFTER_TOO_BIG);
            if (missesBefore == null && missCodes) t.add(Trigger.MISS_REPORTED); // versions made before V7
            if (c.kind() == ChangeKind.LIGHTER_DAY) t.add(Trigger.LOW_ENERGY);
            if (codes.contains(ReasonCode.NOT_LOGGED_RETURNED)) t.add(Trigger.NOT_LOGGED);
            if (c.kind() == ChangeKind.REMOVED) t.add(Trigger.TASK_FINISHED);
            if (c.kind() == ChangeKind.ADDED && !codes.contains(ReasonCode.NOT_LOGGED_RETURNED)
                    && !knownTasks.contains(c.taskId())) {
                t.add(Trigger.NEW_WORK);
            }
            if (c.kind() == ChangeKind.DEFERRED && c.taskId() != null && !knownTasks.contains(c.taskId())) {
                t.add(Trigger.NEW_WORK); // new work that doesn't fit at all
            }
        }
        if (t.isEmpty()) t.add(Trigger.PLAN_INPUTS_CHANGED);
        return List.copyOf(t);
    }

    private Stored stored(PlanRun run) {
        return json.readValue(run.getProposalChangesJson(), Stored.class);
    }

    private static String joined(List<Trigger> triggers) {
        return triggers.stream().map(Enum::name).collect(Collectors.joining(","));
    }
}
