package com.studyfy.account;

import com.studyfy.auth.AppUserRepository;
import com.studyfy.auth.AuthService;
import com.studyfy.auth.CurrentUser;
import com.studyfy.goal.GoalService;
import com.studyfy.profile.ProfileService;
import com.studyfy.task.TaskService;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Data export and account deletion (privacy). Deletion cascades to every table through foreign keys. */
@RestController
@RequestMapping("/api/account")
public class AccountController {
    private final CurrentUser currentUser;
    private final AppUserRepository users;
    private final AuthService auth;
    private final ProfileService profile;
    private final GoalService goals;
    private final TaskService tasks;
    private final List<AccountExportExtras> extras;

    public AccountController(CurrentUser currentUser, AppUserRepository users, AuthService auth,
            ProfileService profile, GoalService goals, TaskService tasks, List<AccountExportExtras> extras) {
        this.currentUser = currentUser;
        this.users = users;
        this.auth = auth;
        this.profile = profile;
        this.goals = goals;
        this.tasks = tasks;
        this.extras = extras;
    }

    @GetMapping("/export")
    public ResponseEntity<Map<String, Object>> export() {
        long id = currentUser.id();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("exportedAt", Instant.now());
        out.put("user", auth.me(id));
        out.put("profile", profile.get(id));
        out.put("goals", goals.list(id));
        out.put("tasks", tasks.list(id));
        extras.forEach(e -> out.putAll(e.export(id)));
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"studyfy-export.json\"")
                .body(out);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete() {
        users.deleteById(currentUser.id());
    }
}
