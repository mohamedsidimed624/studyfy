package com.studyfy.tracking;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CheckInRepository extends JpaRepository<CheckIn, Long> {
    Optional<CheckIn> findByUserIdAndDay(Long userId, LocalDate day);

    List<CheckIn> findByUserIdAndDayBetweenOrderByDayAsc(Long userId, LocalDate from, LocalDate to);

    List<CheckIn> findByUserIdOrderByDayAsc(Long userId);
}
