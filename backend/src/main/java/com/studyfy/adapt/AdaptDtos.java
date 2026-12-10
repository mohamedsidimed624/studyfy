package com.studyfy.adapt;

import com.studyfy.engine.Adaptation.Change;
import com.studyfy.engine.Adaptation.ChangeKind;
import com.studyfy.plan.PlanDtos.PlanView;
import com.studyfy.plan.PlanDtos.ReasonView;
import com.studyfy.plan.PlanService;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class AdaptDtos {
    private AdaptDtos() {}

    /** What prompted a replan, in the order the UI should mention them. */
    public enum Trigger {
        NEW_DAY, MISS_REPORTED, LOW_ENERGY, NOT_LOGGED, TASK_FINISHED, NEW_WORK, SETTINGS_CHANGED, PLAN_INPUTS_CHANGED
    }

    public record ChangeView(ChangeKind kind, Long taskId, String title, LocalDate fromDate, LocalTime fromStart,
            LocalDate toDate, LocalTime toStart, Integer fromMinutes, int minutes, List<ReasonView> reasons) {
        static ChangeView of(Change c) {
            return new ChangeView(c.kind(), c.taskId(), c.title(), c.fromDate(), c.fromStart(), c.toDate(),
                    c.toStart(), c.fromMinutes(), c.minutes(), c.reasons().stream().map(PlanService::reasonView).toList());
        }
    }

    /**
     * A replan for the student to accept or reject. Nothing changes until they apply it.
     *
     * @param proposalId null when the plan is already up to date
     * @param upToDate nothing that shapes the plan changed; there is nothing to decide
     * @param noChanges the inputs changed but the remaining plan comes out the same
     * @param welcomeBack earlier days weren't logged; the proposal is a fresh start from today
     */
    public record Preview(Long proposalId, int basedOnVersion, boolean upToDate, boolean noChanges,
            boolean welcomeBack, List<Trigger> triggers, List<ChangeView> changes, PlanView proposal) {}

    /** Stored with a proposal (plan_run.proposal_changes_json). */
    record Stored(List<Trigger> triggers, boolean welcomeBack, List<Change> changes) {}
}
