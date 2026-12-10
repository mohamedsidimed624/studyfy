package com.studyfy.review;

import com.studyfy.auth.CurrentUser;
import com.studyfy.review.ReviewDtos.DecisionRequest;
import com.studyfy.review.ReviewDtos.ReviewView;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ReviewController {
    private final ReviewService reviews;
    private final CurrentUser currentUser;

    public ReviewController(ReviewService reviews, CurrentUser currentUser) {
        this.reviews = reviews;
        this.currentUser = currentUser;
    }

    @GetMapping("/api/review/week")
    public ReviewView week() {
        return reviews.week(currentUser.id());
    }

    /** Stated next to observed (last 28 days) for the profile's "What Studyfy has noticed". */
    @GetMapping("/api/review/noticed")
    public ReviewDtos.NoticedView noticed() {
        return reviews.noticed(currentUser.id());
    }

    /** Accept or keep the current suggestion. Accepting changes one profile setting, never the plan directly. */
    @PostMapping("/api/review/decision")
    public ReviewView decide(@Valid @RequestBody DecisionRequest req) {
        return reviews.decide(currentUser.id(), req);
    }
}
