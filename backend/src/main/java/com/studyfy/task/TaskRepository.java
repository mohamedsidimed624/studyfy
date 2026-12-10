package com.studyfy.task;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findByUserIdOrderByIdAsc(Long userId);

    Optional<Task> findByIdAndUserId(Long id, Long userId);

    List<Task> findByParentTaskIdOrderByPositionAsc(Long parentTaskId);
}
