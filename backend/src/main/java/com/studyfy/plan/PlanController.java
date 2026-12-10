package com.studyfy.plan;

import com.studyfy.auth.CurrentUser;
import com.studyfy.plan.PlanDtos.PlanEnvelope;
import com.studyfy.plan.PlanDtos.PlanView;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/plan")
public class PlanController {
    private final PlanService service;
    private final CurrentUser currentUser;

    public PlanController(PlanService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    /** The latest plan (or null) and whether it is out of date with the student's tasks and limits. */
    @GetMapping
    public PlanEnvelope current() {
        return service.current(currentUser.id());
    }

    /** Make (or refresh) the plan. Returns the existing version unchanged when nothing relevant has changed. */
    @PostMapping("/generate")
    public PlanView generate() {
        return service.generate(currentUser.id());
    }
}
