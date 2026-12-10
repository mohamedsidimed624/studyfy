package com.studyfy.tracking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

/** What happened to one planned block, as the student logged it. */
@Entity
@Table(name = "session_log")
public class SessionLog {
    public enum Outcome { DONE, PARTIAL, MISSED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "plan_block_id") private Long planBlockId;
    @Column(name = "task_id") private Long taskId;
    @Column(name = "task_type", nullable = false) private String taskType;
    @Column(nullable = false) private LocalDate day;
    @Column(name = "planned_min", nullable = false) private Integer plannedMin;
    @Column(name = "actual_min", nullable = false) private Integer actualMin;
    @Column(nullable = false) private String outcome;
    @Column private String reason;
    @Column(name = "logged_at", nullable = false) private Instant loggedAt;

    protected SessionLog() {}

    public SessionLog(Long userId, Long planBlockId, Long taskId, String taskType, LocalDate day, int plannedMin) {
        this.userId = userId;
        this.planBlockId = planBlockId;
        this.taskId = taskId;
        this.taskType = taskType;
        this.day = day;
        this.plannedMin = plannedMin;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Long getPlanBlockId() { return planBlockId; }
    public Long getTaskId() { return taskId; }
    public String getTaskType() { return taskType; }
    public LocalDate getDay() { return day; }
    public Integer getPlannedMin() { return plannedMin; }
    public Integer getActualMin() { return actualMin; }
    public void setActualMin(Integer v) { actualMin = v; }
    public String getOutcome() { return outcome; }
    public void setOutcome(Outcome v) { outcome = v.name(); }
    public String getReason() { return reason; }
    public void setReason(String v) { reason = v; }
    public Instant getLoggedAt() { return loggedAt; }
    public void setLoggedAt(Instant v) { loggedAt = v; }
}
