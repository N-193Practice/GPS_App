package com.example.backend.repository;

import com.example.backend.entity.PlaceNameCache;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface PlaceNameCacheRepository extends JpaRepository<PlaceNameCache, PlaceNameCache.PlaceNameCacheKey> {
    // 複合主キーで検索するメソッド
    // JPAが自動的に実装してくれる
}

