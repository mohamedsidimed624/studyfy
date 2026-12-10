package com.studyfy.goal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "goal")
public class Goal {
    public enum Horizon { TERM, MONTH, WEEK }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "parent_goal_id") private Long parentGoalId;
    @Column(nullable = false) private String title;
    @Enumerated(EnumType.STRING) @Column(nullable = false) private Horizon horizon;
    @Column(nullable = false) private Integer importance;
    private String reason;
    @Column(nullable = false) private boolean archived;
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false) private Instant createdAt;

    protected Goal() {}

    public Goal(Long userId) {
        this.userId = userId;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Long getParentGoalId() { return parentGoalId; }
    public void setParentGoalId(Long v) { parentGoalId = v; }
    public String getTitle() { return title; }
    public void setTitle(String v) { title = v; }
    public Horizon getHorizon() { return horizon; }
    public void setHorizon(Horizon v) { horizon = v; }
    public Integer getImportance() { return importance; }
    public void setImportance(Integer v) { importance = v; }
    public String getReason() { return reason; }
    public void setReason(String v) { reason = v; }
    public boolean isArchived() { return archived; }
    public void setArchived(boolean v) { archived = v; }
    public Instant getCreatedAt() { return createdAt; }
}
