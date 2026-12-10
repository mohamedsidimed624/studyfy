package com.studyfy.plan;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "plan_run")
public class PlanRun {
    public static final String ACTIVE = "ACTIVE";
    public static final String PROPOSED = "PROPOSED";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(nullable = false) private Integer version;
    @Column(name = "start_date", nullable = false) private LocalDate startDate;
    @Column(name = "horizon_days", nullable = false) private Integer horizonDays;
    @Column(nullable = false) private String verdict;
    @Column(name = "input_hash", nullable = false) private String inputHash;
    @Column(name = "summary_json", nullable = false) private String summaryJson;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(nullable = false) private String state = ACTIVE;
    @Column(name = "based_on_version") private Integer basedOnVersion;
    @Column(name = "proposal_changes_json") private String proposalChangesJson;

    protected PlanRun() {}

    /** A replan waiting for the student's decision, numbered as the version it would become. */
    public static PlanRun proposal(Long userId, int basedOn, LocalDate startDate, int horizonDays, String verdict,
            String inputHash, String summaryJson, Instant createdAt, String changesJson) {
        PlanRun r = new PlanRun(userId, basedOn + 1, startDate, horizonDays, verdict, inputHash, summaryJson, createdAt);
        r.state = PROPOSED;
        r.basedOnVersion = basedOn;
        r.proposalChangesJson = changesJson;
        return r;
    }

    public PlanRun(Long userId, int version, LocalDate startDate, int horizonDays, String verdict, String inputHash,
            String summaryJson, Instant createdAt) {
        this.userId = userId;
        this.version = version;
        this.startDate = startDate;
        this.horizonDays = horizonDays;
        this.verdict = verdict;
        this.inputHash = inputHash;
        this.summaryJson = summaryJson;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Integer getVersion() { return version; }
    public LocalDate getStartDate() { return startDate; }
    public Integer getHorizonDays() { return horizonDays; }
    public String getVerdict() { return verdict; }
    public String getInputHash() { return inputHash; }
    public String getSummaryJson() { return summaryJson; }
    public Instant getCreatedAt() { return createdAt; }
    public String getState() { return state; }
    public void activate() { state = ACTIVE; }
    public Integer getBasedOnVersion() { return basedOnVersion; }
    public String getProposalChangesJson() { return proposalChangesJson; }
}
