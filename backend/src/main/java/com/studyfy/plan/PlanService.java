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
    private final ObjectMapper json;
    private final Clock clock;

    public PlanService(PlanInputs inputs, PlanRunRepository runs, PlanBlockRepository blocks, ObjectMapper json,
            Clock clock) {
        this.inputs = inputs;
        this.runs = runs;
        this.blocks = blocks;
        this.json = json;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PlanEnvelope current(long userId) {
        PlanInputs.Built built = inputs.build(userId);
        return runs.findFirstByUserIdOrderByVersionDesc(userId)
                .map(run -> new PlanEnvelope(view(run, blocks.findByPlanRunIdOrderByPositionAsc(run.getId())),
                        !run.getInputHash().equals(built.hash())))
                .orElseGet(() -> new PlanEnvelope(null, true));
    }

    /**
     * Builds a plan from the current inputs. Idempotent: if nothing that affects the plan has changed since the
     * latest version (same tasks, limits and date), that version is returned and no new one is stored.
     */
    @Transactional
    public PlanView generate(long userId) {
        PlanInputs.Built built = inputs.build(userId);
        Optional<PlanRun> latest = runs.findFirstByUserIdOrderByVersionDesc(userId);
        if (latest.isPresent() && latest.get().getInputHash().equals(built.hash())) {
            return view(latest.get(), blocks.findByPlanRunIdOrderByPositionAsc(latest.get().getId()));
        }
        PlanResult result = Scheduler.plan(built.request());
        Summary summary = new Summary(result.feasibility().requiredMin(), result.feasibility().availableMin(),
                result.feasibility().checks(), result.feasibility().options(), result.days(), result.unscheduled(),
                result.ratios(), limitsView(built.request().limits()));
        int version = latest.map(r -> r.getVersion() + 1).orElse(1);
        PlanRun run = runs.save(new PlanRun(userId, version, built.today(), built.request().horizonDays(),
                result.feasibility().verdict().name(), built.hash(), json.writeValueAsString(summary), clock.instant()));

        List<PlanBlock> saved = new ArrayList<>();
        int position = 0;
        for (PlannedBlock b : result.blocks()) {
            saved.add(new PlanBlock(userId, run, b.taskId(), truncate(b.title()), b.date(), b.start(), b.end(),
                    b.minutes(), b.kind().name(), json.writeValueAsString(b.reasons()), position++));
        }
        return view(run, blocks.saveAll(saved));
    }

    private PlanView view(PlanRun run, List<PlanBlock> rows) {
        Summary s = json.readValue(run.getSummaryJson(), Summary.class);
        List<BlockView> blockViews = rows.stream()
                .map(b -> new BlockView(b.getId(), b.getTaskId(), b.getTitle(), b.getDate(), b.getStart(), b.getEnd(),
                        b.getMinutes(), BlockKind.valueOf(b.getKind()), b.getStatus(),
                        json.readValue(b.getReasonsJson(), REASONS).stream().map(PlanService::reasonView).toList()))
                .toList();
        List<UnscheduledView> unscheduled = s.unscheduled().stream().map(PlanService::unscheduledView).toList();
        return new PlanView(run.getVersion(), run.getCreatedAt(), run.getStartDate(), run.getHorizonDays(),
                Verdict.valueOf(run.getVerdict()), s.requiredMin(), s.availableMin(), s.checks(), s.options(), s.days(),
                blockViews, unscheduled, s.ratios(), s.limits());
    }

    static ReasonView reasonView(Reason r) {
        return new ReasonView(r.code(), safeText(r));
    }

    static UnscheduledView unscheduledView(Unscheduled u) {
        return new UnscheduledView(u.taskId(), u.title(), u.minutes(), u.reason(), safeText(Reason.of(u.reason())));
    }

    /** Explanations never break a plan response; a missing parameter falls back to a neutral sentence. */
    private static String safeText(Reason r) {
        try {
            return Explainer.text(r);
        } catch (RuntimeException e) {
            return "Placed to fit your limits.";
        }
    }

    static LimitsView limitsView(Limits l) {
        return new LimitsView(List.copyOf(l.studyDays()), List.copyOf(l.restDays()), l.weeklyMinutes(),
                l.maxMinutesPerDay(), l.sessionLengthMin(), l.preferredWindow(), l.noStudyAfter());
    }

    private static String truncate(String s) {
        return s.length() <= TITLE_MAX ? s : s.substring(0, TITLE_MAX - 1) + "…";
    }
}
