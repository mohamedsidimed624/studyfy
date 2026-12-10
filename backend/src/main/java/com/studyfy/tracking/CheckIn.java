package com.studyfy.tracking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

/** What the student said about one day: time available, energy and focus (self-report, never a measurement). */
@Entity
@Table(name = "check_in")
public class CheckIn {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(nullable = false) private LocalDate day;
    @Column(name = "available_min") private Integer availableMin;
    @Column private Integer energy;
    @Column private Integer focus;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;

    protected CheckIn() {}

    public CheckIn(Long userId, LocalDate day) {
        this.userId = userId;
        this.day = day;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public LocalDate getDay() { return day; }
    public Integer getAvailableMin() { return availableMin; }
    public void setAvailableMin(Integer v) { availableMin = v; }
    public Integer getEnergy() { return energy; }
    public void setEnergy(Integer v) { energy = v; }
    public Integer getFocus() { return focus; }
    public void setFocus(Integer v) { focus = v; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant v) { updatedAt = v; }
}
