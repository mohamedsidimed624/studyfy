package com.studyfy.tracking;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdaptationEventRepository extends JpaRepository<AdaptationEvent, Long> {
    List<AdaptationEvent> findByUserIdOrderByCreatedAtAsc(Long userId);

    Optional<AdaptationEvent> findFirstByUserIdOrderByIdDesc(Long userId);
}
