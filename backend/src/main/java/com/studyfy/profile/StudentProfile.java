package com.studyfy.profile;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalTime;

/** One row per user. All assessment fields are SELF_REPORTED; observed facts are computed elsewhere. */
@Entity
@Table(name = "student_profile")
public class StudentProfile {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "study_level") private String studyLevel;
    @Column(name = "fixed_commitments") private String fixedCommitments;
    @Column(name = "weekly_hours") private Integer weeklyHours;
    @Column(name = "study_days") private String studyDays;
    @Column(name = "preferred_time") private String preferredTime;
    @Column(name = "session_length_min") private Integer sessionLengthMin;
    @Column(name = "max_minutes_per_day") private Integer maxMinutesPerDay;
    @Column(name = "rest_days") private String restDays;
    @Column(name = "no_study_after") private LocalTime noStudyAfter;
    @Column(name = "plan_adherence") private Integer planAdherence;
    @Column(name = "obstacles") private String obstacles;
    @Column(name = "typical_energy") private Integer typicalEnergy;
    @Column(name = "timezone", nullable = false) private String timezone = "UTC";
    @Column(name = "consent_data", nullable = false) private boolean consentData;
    @Column(name = "consent_at") private Instant consentAt;
    @Column(name = "onboarding_completed", nullable = false) private boolean onboardingCompleted;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt = Instant.now();
    @Column(name = "clock_offset_min", nullable = false) private int clockOffsetMin;

    protected StudentProfile() {}

    public StudentProfile(Long userId) {
        this.userId = userId;
    }

    public Long getUserId() { return userId; }
    public String getStudyLevel() { return studyLevel; }
    public void setStudyLevel(String v) { studyLevel = v; }
    public String getFixedCommitments() { return fixedCommitments; }
    public void setFixedCommitments(String v) { fixedCommitments = v; }
    public Integer getWeeklyHours() { return weeklyHours; }
    public void setWeeklyHours(Integer v) { weeklyHours = v; }
    public String getStudyDays() { return studyDays; }
    public void setStudyDays(String v) { studyDays = v; }
    public String getPreferredTime() { return preferredTime; }
    public void setPreferredTime(String v) { preferredTime = v; }
    public Integer getSessionLengthMin() { return sessionLengthMin; }
    public void setSessionLengthMin(Integer v) { sessionLengthMin = v; }
    public Integer getMaxMinutesPerDay() { return maxMinutesPerDay; }
    public void setMaxMinutesPerDay(Integer v) { maxMinutesPerDay = v; }
    public String getRestDays() { return restDays; }
    public void setRestDays(String v) { restDays = v; }
    public LocalTime getNoStudyAfter() { return noStudyAfter; }
    public void setNoStudyAfter(LocalTime v) { noStudyAfter = v; }
    public Integer getPlanAdherence() { return planAdherence; }
    public void setPlanAdherence(Integer v) { planAdherence = v; }
    public String getObstacles() { return obstacles; }
    public void setObstacles(String v) { obstacles = v; }
    public Integer getTypicalEnergy() { return typicalEnergy; }
    public void setTypicalEnergy(Integer v) { typicalEnergy = v; }
    public String getTimezone() { return timezone; }
    public void setTimezone(String v) { timezone = v; }
    public boolean isConsentData() { return consentData; }
    public void setConsentData(boolean v) { consentData = v; }
    public Instant getConsentAt() { return consentAt; }
    public void setConsentAt(Instant v) { consentAt = v; }
    public boolean isOnboardingCompleted() { return onboardingCompleted; }
    public void setOnboardingCompleted(boolean v) { onboardingCompleted = v; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void touch() { updatedAt = Instant.now(); }
    /** Minutes a demo account's simulated time runs ahead of real time (see DemoService). */
    public int getClockOffsetMin() { return clockOffsetMin; }
    public void setClockOffsetMin(int v) { clockOffsetMin = v; }
}
