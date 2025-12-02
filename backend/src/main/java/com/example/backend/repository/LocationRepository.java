package com.example.backend.repository;

import com.example.backend.entity.Location;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.OffsetDateTime;
import java.util.List;

public interface LocationRepository extends JpaRepository<Location, Long> {

    // 特定日のデータ取得（デイリー履歴用）
    List<Location> findByTimestampBetween(OffsetDateTime start, OffsetDateTime end);
    
    // タイムスタンプでソートして取得
    List<Location> findByTimestampBetweenOrderByTimestampAsc(OffsetDateTime start, OffsetDateTime end);
}
