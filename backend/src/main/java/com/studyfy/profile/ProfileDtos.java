package com.studyfy.profile;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;

public final class ProfileDtos {
    private ProfileDtos() {}

    public enum PreferredTime { MORNING, AFTERNOON, EVENING }

    /** Obstacles the student can pick (top two). Behavioural, never diagnostic. */
    public enum Obstacle { TOO_BIG, START_LATE, OVERCOMMIT, DISTRACTIONS, LOW_ENERGY }

    /**
     * Partial update: every field is optional (the assessment is skippable). A null field is left unchanged.
     * Lists replace the stored list when present.
     */
    public record ProfileUpdate(
            @Size(max = 40) String studyLevel,
            @Size(max = 500) String fixedCommitments,
            @Min(0) @Max(100) Integer weeklyHours,
            @Size(max = 7) List<DayOfWeek> studyDays,
            PreferredTime preferredTime,
            @Min(15) @Max(180) Integer sessionLengthMin,
            @Min(30) @Max(960) Integer maxMinutesPerDay,
            @Size(max = 7) List<DayOfWeek> restDays,
            LocalTime noStudyAfter,
            Boolean clearNoStudyAfter,
            @Min(1) @Max(5) Integer planAdherence,
            @Size(max = 2, message = "Pick at most two") List<Obstacle> obstacles,
            @Min(1) @Max(3) Integer typicalEnergy,
            @Size(max = 64) String timezone,
            Boolean consentData,
            Boolean onboardingCompleted) {}

    /** All assessment fields are self-reported by the student. */
    public record ProfileDto(
            String studyLevel,
            String fixedCommitments,
            Integer weeklyHours,
            List<DayOfWeek> studyDays,
            PreferredTime preferredTime,
            Integer sessionLengthMin,
            Integer maxMinutesPerDay,
            List<DayOfWeek> restDays,
            LocalTime noStudyAfter,
            Integer planAdherence,
            List<Obstacle> obstacles,
            Integer typicalEnergy,
            String timezone,
            boolean consentData,
            boolean onboardingCompleted,
            String source) {}
}
