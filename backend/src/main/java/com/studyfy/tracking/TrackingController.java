package com.studyfy.tracking;

import com.studyfy.auth.CurrentUser;
import com.studyfy.common.ApiException;
import com.studyfy.tracking.TrackingDtos.CheckInDto;
import com.studyfy.tracking.TrackingDtos.CheckInRequest;
import com.studyfy.tracking.TrackingDtos.LogRequest;
import com.studyfy.tracking.TrackingDtos.SessionDto;
import jakarta.validation.Valid;
import java.time.LocalDate;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class TrackingController {
    private final CheckInService checkIns;
    private final SessionService sessions;
    private final CurrentUser currentUser;

    public TrackingController(CheckInService checkIns, SessionService sessions, CurrentUser currentUser) {
        this.checkIns = checkIns;
        this.sessions = sessions;
        this.currentUser = currentUser;
    }

    @PutMapping("/api/checkins/{day}")
    public CheckInDto putCheckIn(@PathVariable LocalDate day, @Valid @RequestBody CheckInRequest req) {
        return checkIns.put(currentUser.id(), day, req);
    }

    @GetMapping("/api/checkins/{day}")
    public CheckInDto getCheckIn(@PathVariable LocalDate day) {
        return checkIns.get(currentUser.id(), day).orElseThrow(() -> ApiException.notFound("Check-in"));
    }

    @PostMapping("/api/sessions")
    public SessionDto log(@Valid @RequestBody LogRequest req) {
        return sessions.log(currentUser.id(), req);
    }

    @DeleteMapping("/api/sessions/{blockId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void undo(@PathVariable long blockId) {
        sessions.undo(currentUser.id(), blockId);
    }
}
