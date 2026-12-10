package com.studyfy.profile;

import com.studyfy.auth.CurrentUser;
import com.studyfy.profile.ProfileDtos.ProfileDto;
import com.studyfy.profile.ProfileDtos.ProfileUpdate;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {
    private final ProfileService service;
    private final CurrentUser currentUser;

    public ProfileController(ProfileService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @GetMapping
    public ProfileDto get() {
        return service.get(currentUser.id());
    }

    @PatchMapping
    public ProfileDto update(@Valid @RequestBody ProfileUpdate update) {
        return service.update(currentUser.id(), update);
    }
}
