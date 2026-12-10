package com.studyfy.task;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "task")
public class Task {
    public enum Type { READING, WRITING, PROBLEM_SET, EXAM_PREP, REVIEW, OTHER }

    /** SPLIT = the task was split into steps; only its steps are scheduled. */
    public enum Status { TODO, DONE, SPLIT, ARCHIVED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "goal_id") private Long goalId;
    @Column(name = "parent_task_id") private Long parentTaskId;
    @Column(nullable = false) private String title;
    @Enumerated(EnumType.STRING) @Column(nullable = false) private Type type;
    @Column(name = "due_date") private LocalDate dueDate;
    @Column(nullable = false) private Integer importance;
    @Column(name = "estimate_min", nullable = false) private Integer estimateMin;
    /** The estimate before any time was logged: the student's forecast, used for calibration (V8). */
    @Column(name = "first_estimate_min", nullable = false) private Integer firstEstimateMin;
    @Enumerated(EnumType.STRING) @Column(nullable = false) private Status status = Status.TODO;
    @Column(name = "first_step") private String firstStep;
    @Column(name = "if_then_cue") private String ifThenCue;
    @Column(nullable = false) private Integer position = 0;
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false) private Instant createdAt;
    @Column(name = "completed_at") private Instant completedAt;

    protected Task() {}

    public Task(Long userId) {
        this.userId = userId;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Long getGoalId() { return goalId; }
    public void setGoalId(Long v) { goalId = v; }
    public Long getParentTaskId() { return parentTaskId; }
    public void setParentTaskId(Long v) { parentTaskId = v; }
    public String getTitle() { return title; }
    public void setTitle(String v) { title = v; }
    public Type getType() { return type; }
    public void setType(Type v) { type = v; }
    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate v) { dueDate = v; }
    public Integer getImportance() { return importance; }
    public void setImportance(Integer v) { importance = v; }
    public Integer getEstimateMin() { return estimateMin; }
    public void setEstimateMin(Integer v) { estimateMin = v; }
    public Integer getFirstEstimateMin() { return firstEstimateMin; }
    public void setFirstEstimateMin(Integer v) { firstEstimateMin = v; }

    @jakarta.persistence.PrePersist
    void firstEstimateFromEstimate() {
        if (firstEstimateMin == null) firstEstimateMin = estimateMin;
    }
    public Status getStatus() { return status; }
    public void setStatus(Status v) {
        status = v;
        completedAt = v == Status.DONE ? (completedAt == null ? Instant.now() : completedAt) : null;
    }
    public String getFirstStep() { return firstStep; }
    public void setFirstStep(String v) { firstStep = v; }
    public String getIfThenCue() { return ifThenCue; }
    public void setIfThenCue(String v) { ifThenCue = v; }
    public Integer getPosition() { return position; }
    public void setPosition(Integer v) { position = v; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getCompletedAt() { return completedAt; }
}
