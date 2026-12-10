package com.studyfy.review;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

/** The student's answer to one weekly-review suggestion. */
@Entity
@Table(name = "review_decision")
public class ReviewDecision {
    public static final String ACCEPTED = "ACCEPTED";
    public static final String KEPT = "KEPT";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(nullable = false) private String kind;
    @Column(name = "from_value") private String fromValue;
    @Column(name = "to_value", nullable = false) private String toValue;
    @Column(nullable = false) private String decision;
    @Column(name = "decided_on", nullable = false) private LocalDate decidedOn;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    protected ReviewDecision() {}

    public ReviewDecision(Long userId, String kind, String fromValue, String toValue, String decision,
            LocalDate decidedOn, Instant createdAt) {
        this.userId = userId;
        this.kind = kind;
        this.fromValue = fromValue;
        this.toValue = toValue;
        this.decision = decision;
        this.decidedOn = decidedOn;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public String getKind() { return kind; }
    public String getFromValue() { return fromValue; }
    public String getToValue() { return toValue; }
    public String getDecision() { return decision; }
    public LocalDate getDecidedOn() { return decidedOn; }
    public Instant getCreatedAt() { return createdAt; }
}
