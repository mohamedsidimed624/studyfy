package com.studyfy.tracking;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SessionLogRepository extends JpaRepository<SessionLog, Long> {
    List<SessionLog> findByUserIdOrderByDayAscIdAsc(Long userId);

    List<SessionLog> findByUserIdAndDayBetweenOrderByDayAscIdAsc(Long userId, LocalDate from, LocalDate to);

    List<SessionLog> findByUserIdAndDay(Long userId, LocalDate day);

    Optional<SessionLog> findByPlanBlockIdAndUserId(Long planBlockId, Long userId);

    boolean existsByTaskIdAndActualMinGreaterThan(Long taskId, Integer minutes);
}
