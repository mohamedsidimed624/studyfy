package com.studyfy.tracking;

import com.studyfy.engine.Adaptation.MissReason;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.time.LocalDate;

public final class TrackingDtos {
    private TrackingDtos() {}

    /** Three taps: time available today (minutes), energy 1–3, focus 1–3. Each may be left out. */
    public record CheckInRequest(@Min(0) @Max(960) Integer availableMin, @Min(1) @Max(3) Integer energy,
            @Min(1) @Max(3) Integer focus) {}

    public record CheckInDto(LocalDate day, Integer availableMin, Integer energy, Integer focus) {
        public static CheckInDto of(CheckIn c) {
            return new CheckInDto(c.getDay(), c.getAvailableMin(), c.getEnergy(), c.getFocus());
        }
    }

    /**
     * @param actualMin minutes actually spent; defaults to the planned minutes for DONE, required for PARTIAL
     * @param reason optional, only for PARTIAL or MISSED
     * @param finishesTask mark the whole task as finished (DONE or PARTIAL only)
     */
    public record LogRequest(@NotNull Long blockId, @NotNull SessionLog.Outcome outcome,
            @Min(0) @Max(960) Integer actualMin, MissReason reason, Boolean finishesTask) {}

    public record SessionDto(long id, Long blockId, Long taskId, LocalDate day, int plannedMin, int actualMin,
            String outcome, String reason, Instant loggedAt, boolean taskFinished) {}
}
