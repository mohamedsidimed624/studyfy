package com.studyfy.plan;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlanRunRepository extends JpaRepository<PlanRun, Long> {
    Optional<PlanRun> findFirstByUserIdAndStateOrderByVersionDesc(Long userId, String state);

    List<PlanRun> findByUserIdAndState(Long userId, String state);

    Optional<PlanRun> findByIdAndUserId(Long id, Long userId);

    List<PlanRun> findByUserIdAndStateOrderByVersionAsc(Long userId, String state);

    default Optional<PlanRun> active(long userId) {
        return findFirstByUserIdAndStateOrderByVersionDesc(userId, PlanRun.ACTIVE);
    }
}
