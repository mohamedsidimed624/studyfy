package com.studyfy.profile;

import com.studyfy.common.ApiException;
import com.studyfy.profile.ProfileDtos.Obstacle;
import com.studyfy.profile.ProfileDtos.PreferredTime;
import com.studyfy.profile.ProfileDtos.ProfileDto;
import com.studyfy.profile.ProfileDtos.ProfileUpdate;
import java.time.DateTimeException;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProfileService {
    private final StudentProfileRepository profiles;

    public ProfileService(StudentProfileRepository profiles) {
        this.profiles = profiles;
    }

    @Transactional(readOnly = true)
    public ProfileDto get(long userId) {
        return toDto(profiles.findById(userId).orElseGet(() -> new StudentProfile(userId)));
    }

    /** Loads the profile entity (or an unsaved default) for other services such as the planner. */
    @Transactional(readOnly = true)
    public StudentProfile entity(long userId) {
        return profiles.findById(userId).orElseGet(() -> new StudentProfile(userId));
    }

    @Transactional
    public ProfileDto update(long userId, ProfileUpdate u) {
        StudentProfile p = profiles.findById(userId).orElseGet(() -> new StudentProfile(userId));
        if (u.studyLevel() != null) p.setStudyLevel(blankToNull(u.studyLevel()));
        if (u.fixedCommitments() != null) p.setFixedCommitments(blankToNull(u.fixedCommitments()));
        if (u.weeklyHours() != null) p.setWeeklyHours(u.weeklyHours());
        if (u.studyDays() != null) p.setStudyDays(csv(u.studyDays()));
        if (u.preferredTime() != null) p.setPreferredTime(u.preferredTime().name());
        if (u.sessionLengthMin() != null) p.setSessionLengthMin(u.sessionLengthMin());
        if (u.maxMinutesPerDay() != null) p.setMaxMinutesPerDay(u.maxMinutesPerDay());
        if (u.restDays() != null) p.setRestDays(csv(u.restDays()));
        if (u.noStudyAfter() != null) p.setNoStudyAfter(u.noStudyAfter());
        if (Boolean.TRUE.equals(u.clearNoStudyAfter())) p.setNoStudyAfter(null);
        if (u.planAdherence() != null) p.setPlanAdherence(u.planAdherence());
        if (u.obstacles() != null) p.setObstacles(csv(u.obstacles()));
        if (u.typicalEnergy() != null) p.setTypicalEnergy(u.typicalEnergy());
        if (u.timezone() != null) p.setTimezone(validZone(u.timezone()));
        if (u.consentData() != null) {
            p.setConsentData(u.consentData());
            p.setConsentAt(u.consentData() ? Instant.now() : null);
        }
        if (u.onboardingCompleted() != null) p.setOnboardingCompleted(u.onboardingCompleted());
        if (p.getStudyDays() != null && p.getRestDays() != null) {
            var rest = parse(p.getRestDays(), DayOfWeek::valueOf);
            var overlap = parse(p.getStudyDays(), DayOfWeek::valueOf).stream().filter(rest::contains).toList();
            if (!overlap.isEmpty()) {
                throw ApiException.badRequest("REST_DAY_CONFLICT", "A rest day cannot also be a study day: " + overlap);
            }
        }
        p.touch();
        return toDto(profiles.save(p));
    }

    static ProfileDto toDto(StudentProfile p) {
        return new ProfileDto(
                p.getStudyLevel(),
                p.getFixedCommitments(),
                p.getWeeklyHours(),
                parse(p.getStudyDays(), DayOfWeek::valueOf),
                p.getPreferredTime() == null ? null : PreferredTime.valueOf(p.getPreferredTime()),
                p.getSessionLengthMin(),
                p.getMaxMinutesPerDay(),
                parse(p.getRestDays(), DayOfWeek::valueOf),
                p.getNoStudyAfter(),
                p.getPlanAdherence(),
                parse(p.getObstacles(), Obstacle::valueOf),
                p.getTypicalEnergy(),
                p.getTimezone(),
                p.isConsentData(),
                p.isOnboardingCompleted(),
                "SELF_REPORTED");
    }

    private static String validZone(String zone) {
        try {
            return ZoneId.of(zone.trim()).getId();
        } catch (DateTimeException e) {
            throw ApiException.badRequest("INVALID_TIMEZONE", "Unknown time zone.");
        }
    }

    private static String blankToNull(String s) {
        return s.isBlank() ? null : s.trim();
    }

    /** Stored in declaration order (Mon..Sun for days) so every reader sees a stable, natural order. */
    private static String csv(Collection<? extends Enum<?>> values) {
        return values.isEmpty() ? null : values.stream().distinct().sorted(Comparator.comparingInt(e -> e.ordinal()))
                .map(Enum::name).collect(Collectors.joining(","));
    }

    public static <T> List<T> parse(String csv, Function<String, T> fn) {
        if (csv == null || csv.isBlank()) return List.of();
        return Arrays.stream(csv.split(",")).map(String::trim).map(fn).toList();
    }
}
