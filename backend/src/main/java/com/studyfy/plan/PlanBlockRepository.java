package com.studyfy.plan;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlanBlockRepository extends JpaRepository<PlanBlock, Long> {
    List<PlanBlock> findByPlanRunIdOrderByPositionAsc(Long planRunId);

    List<PlanBlock> findByUserIdOrderByPlanVersionAscPositionAsc(Long userId);
}
