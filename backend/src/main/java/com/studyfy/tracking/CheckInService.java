package com.studyfy.tracking;

import com.studyfy.common.ApiException;
import com.studyfy.plan.UserClock;
import com.studyfy.tracking.TrackingDtos.CheckInDto;
import com.studyfy.tracking.TrackingDtos.CheckInRequest;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CheckInService {
    private final CheckInRepository repo;
    private final UserClock userClock;

    public CheckInService(CheckInRepository repo, UserClock userClock) {
        this.repo = repo;
        this.userClock = userClock;
    }

    /** Saves the check-in for a day (yesterday … the next 6 days); the request replaces what was there. */
    @Transactional
    public CheckInDto put(long userId, LocalDate day, CheckInRequest req) {
        LocalDate today = userClock.now(userId).toLocalDate();
        if (day.isBefore(today.minusDays(1)) || day.isAfter(today.plusDays(6))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CHECKIN_DATE_OUT_OF_RANGE",
                    "Check-ins can be for yesterday, today or the next 6 days.");
        }
        CheckIn c = repo.findByUserIdAndDay(userId, day).orElseGet(() -> new CheckIn(userId, day));
        c.setAvailableMin(req.availableMin());
        c.setEnergy(req.energy());
        c.setFocus(req.focus());
        c.setUpdatedAt(userClock.clock().instant());
        return CheckInDto.of(repo.save(c));
    }

    @Transactional(readOnly = true)
    public Optional<CheckInDto> get(long userId, LocalDate day) {
        return repo.findByUserIdAndDay(userId, day).map(CheckInDto::of);
    }
}
