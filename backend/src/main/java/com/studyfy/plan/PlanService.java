package com.studyfy.plan;

import com.studyfy.engine.Explainer;
import com.studyfy.engine.PlanModel.BlockKind;
import com.studyfy.engine.PlanModel.Limits;
import com.studyfy.engine.PlanModel.PlanResult;
import com.studyfy.engine.PlanModel.PlannedBlock;
import com.studyfy.engine.PlanModel.Reason;
import com.studyfy.engine.PlanModel.Unscheduled;
import com.studyfy.engine.PlanModel.Verdict;
import com.studyfy.engine.Scheduler;
import com.studyfy.plan.PlanDtos.BlockView;
import com.studyfy.plan.PlanDtos.LimitsView;
import com.studyfy.plan.PlanDtos.PlanEnvelope;
import com.studyfy.plan.PlanDtos.PlanView;
import com.studyfy.plan.PlanDtos.ReasonView;
import com.studyfy.plan.PlanDtos.Summary;
import com.studyfy.plan.PlanDtos.UnscheduledView;
import com.studyfy.tracking.AdaptationEvent;
import com.studyfy.tracking.AdaptationEventRepository;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Service
public class PlanService {
    private static final TypeReference<List<Reason>> REASONS = new TypeReference<>() {};
    private static final int TITLE_MAX = 420;

    private final PlanInputs inputs;
    private final PlanRunRepository runs;
    private final PlanBlockRepository blocks;
    private final AdaptationEventRepository events;
    private final ObjectMapper json;
    private final Clock clock;

    public PlanService(PlanInputs inputs, PlanRunRepository runs, PlanBlockRepository blocks,
            AdaptationEventRepository events, ObjectMapper json, Clock clock) {
        this.inputs = inputs;
        this.runs = runs;
        this.blocks = blocks;
        this.events = events;
        this.json = json;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PlanEnvelope current(long userId) {
        PlanInputs.Built built = inputs.build(userId);
        return runs.active(userId)
                .map(run -> new PlanEnvelope(view(run), isStale(userId, run, built.hash())))
                .orElseGet(() -> new PlanEnvelope(null, true));
    }

    /**
     * The plan is out of date when something that shapes it changed since it was made — unless the student
     * already looked at a replan for exactly these inputs and chose to keep their plan.
     */
    public boolean isStale(long userId, PlanRun active, String currentHash) {
        if (active.getInputHash().equals(currentHash)) return false;
        return events.findFirstByUserIdOrderByIdDesc(userId)
                .map(e -> !(AdaptationEvent.REJECTED.equals(e.getDecision())
                        && e.getFromVersion().equals(active.getVersion()) && e.getInputHash().equals(currentHash)))
                .orElse(true);
    }

    /**
     * Builds a plan from the current inputs and makes it the active version. Idempotent: if nothing that affects
     * the plan has changed since the active version, that version is returned and nothing is stored. The UI uses
     * this for the first plan; changes to an existing plan go through a previewed replan (adapt package).
     */
    @Transactional
    public PlanView generate(long userId) {
        PlanInputs.Built built = inputs.build(userId);
        Optional<PlanRun> latest = runs.active(userId);
        if (latest.isPresent() && latest.get().getInputHash().equals(built.hash())) return view(latest.get());
        runs.deleteAll(runs.findByUserIdAndState(userId, PlanRun.PROPOSED));
        runs.flush();
        PlanResult result = Scheduler.plan(built.request());
        int version = latest.map(r -> r.getVersion() + 1).orElse(1);
        PlanRun run = runs.save(new PlanRun(userId, version, built.plannedFrom(), built.request().horizonDays(),
                result.feasibility().verdict().name(), built.hash(), summaryJson(result, built.limits()), clock.instant()));
        run.setReportedMisses(built.reportedMisses());
        return view(run, store(userId, run, result));
    }

    // ---- shared with the adapt package -------------------------------------------------------------------------

    public String summaryJson(PlanResult result, Limits limits) {
        Summary summary = new Summary(result.feasibility().requiredMin(), result.feasibility().availableMin(),
                result.feasibility().checks(), result.feasibility().options(), result.days(), result.unscheduled(),
                result.ratios(), limitsView(limits));
        return json.writeValueAsString(summary);
    }

    public List<PlanBlock> store(long userId, PlanRun run, PlanResult result) {
        List<PlanBlock> saved = new ArrayList<>();
        int position = 0;
        for (PlannedBlock b : result.blocks()) {
            saved.add(new PlanBlock(userId, run, b.taskId(), truncate(b.title()), b.date(), b.start(), b.end(),
                    b.minutes(), b.kind().name(), json.writeValueAsString(b.reasons()), position++));
        }
        return blocks.saveAll(saved);
    }

    public Summary summary(PlanRun run) {
        return json.readValue(run.getSummaryJson(), Summary.class);
    }

    public List<Reason> reasons(PlanBlock b) {
        return json.readValue(b.getReasonsJson(), REASONS);
    }

    /** Stored blocks back as engine blocks (for comparing plans). */
    public PlannedBlock toPlanned(PlanBlock b) {
        return new PlannedBlock(b.getTaskId(), b.getTitle(), b.getDate(), b.getStart(), b.getEnd(), b.getMinutes(),
                BlockKind.valueOf(b.getKind()), reasons(b));
    }

    public PlanView view(PlanRun run) {
        return view(run, blocks.findByPlanRunIdOrderByPositionAsc(run.getId()));
    }

    public PlanView view(PlanRun run, List<PlanBlock> rows) {
        Summary s = summary(run);
        List<BlockView> blockViews = rows.stream()
                .map(b -> new BlockView(b.getId(), b.getTaskId(), b.getTitle(), b.getDate(), b.getStart(), b.getEnd(),
                        b.getMinutes(), BlockKind.valueOf(b.getKind()), b.getStatus(),
                        reasons(b).stream().map(PlanService::reasonView).toList()))
                .toList();
        List<UnscheduledView> unscheduled = s.unscheduled().stream().map(PlanService::unscheduledView).toList();
        return new PlanView(run.getVersion(), run.getCreatedAt(), run.getStartDate(), run.getHorizonDays(),
                Verdict.valueOf(run.getVerdict()), s.requiredMin(), s.availableMin(), s.checks(), s.options(), s.days(),
                blockViews, unscheduled, s.ratios(), s.limits());
    }

    public static ReasonView reasonView(Reason r) {
        return new ReasonView(r.code(), safeText(r));
    }

    static UnscheduledView unscheduledView(Unscheduled u) {
        return new UnscheduledView(u.taskId(), u.title(), u.minutes(), u.reason(), safeText(Reason.of(u.reason())));
    }

    /** Explanations never break a response; a missing parameter falls back to a neutral sentence. */
    public static String safeText(Reason r) {
        try {
            return Explainer.text(r);
        } catch (RuntimeException e) {
            return "Placed to fit your limits.";
        }
    }

    public static LimitsView limitsView(Limits l) {
        return new LimitsView(List.copyOf(l.studyDays()), List.copyOf(l.restDays()), l.weeklyMinutes(),
                l.maxMinutesPerDay(), l.sessionLengthMin(), l.preferredWindow(), l.noStudyAfter());
    }

    private static String truncate(String s) {
        return s.length() <= TITLE_MAX ? s : s.substring(0, TITLE_MAX - 1) + "…";
    }
}
