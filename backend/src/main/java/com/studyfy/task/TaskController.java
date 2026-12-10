package com.studyfy.task;

import com.studyfy.auth.CurrentUser;
import com.studyfy.task.TaskDtos.SplitRequest;
import com.studyfy.task.TaskDtos.SplitResult;
import com.studyfy.task.TaskDtos.TaskDto;
import com.studyfy.task.TaskDtos.TaskRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {
    private final TaskService service;
    private final CurrentUser currentUser;

    public TaskController(TaskService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @GetMapping
    public List<TaskDto> list() {
        return service.list(currentUser.id());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TaskDto create(@Valid @RequestBody TaskRequest req) {
        return service.create(currentUser.id(), req);
    }

    @PutMapping("/{id}")
    public TaskDto update(@PathVariable long id, @Valid @RequestBody TaskRequest req) {
        return service.update(currentUser.id(), id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        service.delete(currentUser.id(), id);
    }

    @PostMapping("/{id}/split")
    public SplitResult split(@PathVariable long id, @Valid @RequestBody SplitRequest req) {
        return service.split(currentUser.id(), id, req);
    }
}
