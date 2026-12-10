package com.studyfy.adapt;

import com.studyfy.adapt.AdaptDtos.Preview;
import com.studyfy.auth.CurrentUser;
import com.studyfy.plan.PlanDtos.PlanView;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/adapt")
public class AdaptController {
    private final AdaptService service;
    private final CurrentUser currentUser;

    public AdaptController(AdaptService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    /** Builds a replan from what changed and explains each difference. Changes nothing until applied. */
    @PostMapping("/preview")
    public Preview preview() {
        return service.preview(currentUser.id());
    }

    @PostMapping("/{id}/apply")
    public PlanView apply(@PathVariable long id) {
        return service.apply(currentUser.id(), id);
    }

    @PostMapping("/{id}/reject")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reject(@PathVariable long id) {
        service.reject(currentUser.id(), id);
    }
}
