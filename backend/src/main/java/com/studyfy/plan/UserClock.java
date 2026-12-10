package com.studyfy.plan;

import com.studyfy.auth.AppUser;
import com.studyfy.auth.AppUserRepository;
import com.studyfy.profile.ProfileService;
import com.studyfy.profile.StudentProfile;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** "Now" for one student: the injected clock seen in the student's own time zone. */
@Component
public class UserClock {
    private final ProfileService profiles;
    private final AppUserRepository users;
    private final Clock clock;
    private final boolean demoEnabled;

    public UserClock(ProfileService profiles, AppUserRepository users, Clock clock,
            @Value("${studyfy.demo.enabled:false}") boolean demoEnabled) {
        this.profiles = profiles;
        this.users = users;
        this.clock = clock;
        this.demoEnabled = demoEnabled;
    }

    /** Real time in the student's zone; demo accounts may run ahead (simulated days, see DemoService). */
    public ZonedDateTime now(long userId) {
        StudentProfile p = profiles.entity(userId);
        ZonedDateTime now = ZonedDateTime.now(clock).withZoneSameInstant(zone(p.getTimezone()));
        if (!demoEnabled || p.getClockOffsetMin() == 0) return now;
        return isDemo(userId) ? now.plusMinutes(p.getClockOffsetMin()) : now;
    }

    public boolean isDemo(long userId) {
        return users.findById(userId).map(AppUser::isDemo).orElse(false);
    }

    public boolean demoEnabled() {
        return demoEnabled;
    }

    public Clock clock() {
        return clock;
    }

    static ZoneId zone(String id) {
        try {
            return ZoneId.of(id);
        } catch (DateTimeException | NullPointerException e) {
            return ZoneOffset.UTC;
        }
    }
}
