package com.studyfy.tracking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** The student's decision on a proposed replan, with the explained changes it contained. */
@Entity
@Table(name = "adaptation_event")
public class AdaptationEvent {
    public static final String ACCEPTED = "ACCEPTED";
    public static final String REJECTED = "REJECTED";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "from_version", nullable = false) private Integer fromVersion;
    @Column(name = "to_version") private Integer toVersion;
    @Column(nullable = false) private String decision;
    @Column(nullable = false) private String triggers;
    @Column(name = "changes_json", nullable = false) private String changesJson;
    @Column(name = "input_hash", nullable = false) private String inputHash;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    protected AdaptationEvent() {}

    public AdaptationEvent(Long userId, int fromVersion, Integer toVersion, String decision, String triggers,
            String changesJson, String inputHash, Instant createdAt) {
        this.userId = userId;
        this.fromVersion = fromVersion;
        this.toVersion = toVersion;
        this.decision = decision;
        this.triggers = triggers;
        this.changesJson = changesJson;
        this.inputHash = inputHash;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Integer getFromVersion() { return fromVersion; }
    public Integer getToVersion() { return toVersion; }
    public String getDecision() { return decision; }
    public String getTriggers() { return triggers; }
    public String getChangesJson() { return changesJson; }
    public String getInputHash() { return inputHash; }
    public Instant getCreatedAt() { return createdAt; }
}
