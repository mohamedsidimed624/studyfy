package com.studyfy.demo;

import com.studyfy.auth.CurrentUser;
import com.studyfy.demo.DemoService.Advance;
import com.studyfy.demo.DemoService.DemoStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Demo data and simulated time for the caller's own account (only when demo mode is enabled). */
@RestController
@RequestMapping("/api/demo")
public class DemoController {
    public record ClockRequest(@NotNull Advance advance) {}

    private final DemoService service;
    private final CurrentUser currentUser;

    public DemoController(DemoService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @GetMapping
    public DemoStatus status() {
        return service.status(currentUser.id());
    }

    @PostMapping("/seed")
    public DemoStatus seed() {
        return service.seed(currentUser.id());
    }

    @PostMapping("/clock")
    public DemoStatus clock(@Valid @RequestBody ClockRequest req) {
        return service.advance(currentUser.id(), req.advance());
    }
}
