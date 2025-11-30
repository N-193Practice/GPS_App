package com.example.backend.repository;

import com.example.backend.entity.Location;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface LocationRepository extends JpaRepository<Location, Long> {

    // 特定日のデータ取得（デイリー履歴用）
    List<Location> findByTimestampBetween(LocalDateTime start, LocalDateTime end);
}
