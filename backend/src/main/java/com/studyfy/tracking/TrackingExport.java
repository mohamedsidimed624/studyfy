package com.studyfy.tracking;

import com.studyfy.account.AccountExportExtras;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Check-ins, session logs and replan decisions in the account export. */
@Component
public class TrackingExport implements AccountExportExtras {
    private final CheckInRepository checkIns;
    private final SessionLogRepository sessions;
    private final AdaptationEventRepository events;

    public TrackingExport(CheckInRepository checkIns, SessionLogRepository sessions, AdaptationEventRepository events) {
        this.checkIns = checkIns;
        this.sessions = sessions;
        this.events = events;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> export(long userId) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("checkIns", checkIns.findByUserIdOrderByDayAsc(userId).stream().map(TrackingDtos.CheckInDto::of).toList());
        out.put("sessions", sessions.findByUserIdOrderByDayAscIdAsc(userId).stream().map(s -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("day", s.getDay());
            m.put("taskId", s.getTaskId());
            m.put("taskType", s.getTaskType());
            m.put("plannedMin", s.getPlannedMin());
            m.put("actualMin", s.getActualMin());
            m.put("outcome", s.getOutcome());
            m.put("reason", s.getReason());
            m.put("loggedAt", s.getLoggedAt());
            return m;
        }).toList());
        List<Map<String, Object>> decisions = events.findByUserIdOrderByCreatedAtAsc(userId).stream().map(e -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("fromVersion", e.getFromVersion());
            m.put("toVersion", e.getToVersion());
            m.put("decision", e.getDecision());
            m.put("triggers", e.getTriggers());
            m.put("createdAt", e.getCreatedAt());
            return m;
        }).toList();
        out.put("replanDecisions", decisions);
        return out;
    }
}
