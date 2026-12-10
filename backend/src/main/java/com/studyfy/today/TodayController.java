package com.studyfy.today;

import com.studyfy.auth.CurrentUser;
import com.studyfy.today.TodayDtos.TodayView;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class TodayController {
    private final TodayService service;
    private final CurrentUser currentUser;

    public TodayController(TodayService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @GetMapping("/api/today")
    public TodayView today() {
        return service.today(currentUser.id());
    }
}
