package com.studyfy.plan;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlanRunRepository extends JpaRepository<PlanRun, Long> {
    Optional<PlanRun> findFirstByUserIdOrderByVersionDesc(Long userId);

    List<PlanRun> findByUserIdOrderByVersionAsc(Long userId);
}
