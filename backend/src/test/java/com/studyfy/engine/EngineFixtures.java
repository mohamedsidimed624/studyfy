package com.studyfy.engine;

import com.studyfy.engine.PlanModel.CalibrationSample;
import com.studyfy.engine.PlanModel.DayState;
import com.studyfy.engine.PlanModel.EngineTask;
import com.studyfy.engine.PlanModel.Limits;
import com.studyfy.engine.PlanModel.PlanRequest;
import com.studyfy.engine.PlanModel.TaskType;
import com.studyfy.engine.PlanModel.Window;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

final class EngineFixtures {
    /** Monday 14 December 2026. */
    static final LocalDate MON = LocalDate.of(2026, 12, 14);

    private EngineFixtures() {}

    static Limits limits() {
        return new Limits(Set.of(), Set.of(DayOfWeek.SUNDAY), 900, 180, 50, Window.MORNING, null, false, false);
    }

    static Limits limits(int weeklyMinutes, int maxPerDay) {
        return new Limits(Set.of(), Set.of(DayOfWeek.SUNDAY), weeklyMinutes, maxPerDay, 50, Window.MORNING, null, false,
                false);
    }

    static EngineTask task(long id, TaskType type, LocalDate due, int importance, int estimate) {
        return new EngineTask(id, "Task " + id, type, due, importance, estimate, 0);
    }

    static PlanRequest request(Limits limits, List<EngineTask> tasks) {
        return new PlanRequest(MON, 7, limits, tasks, List.of(), Map.of(), 1.0, null);
    }

    static PlanRequest request(Limits limits, List<EngineTask> tasks, List<CalibrationSample> history,
            Map<LocalDate, DayState> states, LocalTime notBefore) {
        return new PlanRequest(MON, 7, limits, tasks, history, states, 1.0, notBefore);
    }
}
