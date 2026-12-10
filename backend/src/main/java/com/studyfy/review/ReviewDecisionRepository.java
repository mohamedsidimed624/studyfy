package com.studyfy.review;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReviewDecisionRepository extends JpaRepository<ReviewDecision, Long> {
    Optional<ReviewDecision> findFirstByUserIdOrderByIdDesc(Long userId);

    List<ReviewDecision> findByUserIdOrderByIdAsc(Long userId);
}
