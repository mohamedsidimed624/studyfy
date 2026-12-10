package com.studyfy.plan;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "plan_block")
public class PlanBlock {
    public enum Status { PLANNED, DONE, PARTIAL, MISSED, NOT_LOGGED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "plan_run_id", nullable = false) private Long planRunId;
    @Column(name = "plan_version", nullable = false) private Integer planVersion;
    @Column(name = "task_id") private Long taskId;
    @Column(nullable = false) private String title;
    @Column(name = "block_date", nullable = false) private LocalDate date;
    @Column(name = "start_time", nullable = false) private LocalTime start;
    @Column(name = "end_time", nullable = false) private LocalTime end;
    @Column(nullable = false) private Integer minutes;
    @Column(nullable = false) private String kind;
    @Column(nullable = false) private String status = Status.PLANNED.name();
    @Column(name = "reasons_json", nullable = false) private String reasonsJson;
    @Column(nullable = false) private Integer position;

    protected PlanBlock() {}

    public PlanBlock(Long userId, PlanRun run, Long taskId, String title, LocalDate date, LocalTime start, LocalTime end,
            int minutes, String kind, String reasonsJson, int position) {
        this.userId = userId;
        this.planRunId = run.getId();
        this.planVersion = run.getVersion();
        this.taskId = taskId;
        this.title = title;
        this.date = date;
        this.start = start;
        this.end = end;
        this.minutes = minutes;
        this.kind = kind;
        this.reasonsJson = reasonsJson;
        this.position = position;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Long getPlanRunId() { return planRunId; }
    public Integer getPlanVersion() { return planVersion; }
    public Long getTaskId() { return taskId; }
    public String getTitle() { return title; }
    public LocalDate getDate() { return date; }
    public LocalTime getStart() { return start; }
    public LocalTime getEnd() { return end; }
    public Integer getMinutes() { return minutes; }
    public String getKind() { return kind; }
    public String getStatus() { return status; }
    public void setStatus(Status status) { this.status = status.name(); }
    public String getReasonsJson() { return reasonsJson; }
    public Integer getPosition() { return position; }
}
