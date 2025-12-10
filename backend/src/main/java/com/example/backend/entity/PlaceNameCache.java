package com.example.backend.entity;

import jakarta.persistence.*;
import java.io.Serializable;
import java.util.Objects;

/**
 * 座標から場所名へのキャッシュエンティティ
 * 緯度・経度を0.01度単位で丸めた値をキーとして、場所名を保存
 */
@Entity
@Table(name = "place_name_cache")
@IdClass(PlaceNameCache.PlaceNameCacheKey.class)
public class PlaceNameCache {
    
    @Id
    @Column(name = "rounded_lat", nullable = false)
    private Double roundedLat;
    
    @Id
    @Column(name = "rounded_lng", nullable = false)
    private Double roundedLng;
    
    @Column(name = "place_name", nullable = false, length = 500)
    private String placeName;
    
    // デフォルトコンストラクタ（JPA要件）
    public PlaceNameCache() {
    }
    
    public PlaceNameCache(Double roundedLat, Double roundedLng, String placeName) {
        this.roundedLat = roundedLat;
        this.roundedLng = roundedLng;
        this.placeName = placeName;
    }
    
    // Getters and Setters
    public Double getRoundedLat() {
        return roundedLat;
    }
    
    public void setRoundedLat(Double roundedLat) {
        this.roundedLat = roundedLat;
    }
    
    public Double getRoundedLng() {
        return roundedLng;
    }
    
    public void setRoundedLng(Double roundedLng) {
        this.roundedLng = roundedLng;
    }
    
    public String getPlaceName() {
        return placeName;
    }
    
    public void setPlaceName(String placeName) {
        this.placeName = placeName;
    }
    
    /**
     * 複合主キー用の内部クラス
     */
    public static class PlaceNameCacheKey implements Serializable {
        private Double roundedLat;
        private Double roundedLng;
        
        public PlaceNameCacheKey() {
        }
        
        public PlaceNameCacheKey(Double roundedLat, Double roundedLng) {
            this.roundedLat = roundedLat;
            this.roundedLng = roundedLng;
        }
        
        public Double getRoundedLat() {
            return roundedLat;
        }
        
        public void setRoundedLat(Double roundedLat) {
            this.roundedLat = roundedLat;
        }
        
        public Double getRoundedLng() {
            return roundedLng;
        }
        
        public void setRoundedLng(Double roundedLng) {
            this.roundedLng = roundedLng;
        }
        
        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (o == null || getClass() != o.getClass()) return false;
            PlaceNameCacheKey that = (PlaceNameCacheKey) o;
            return Objects.equals(roundedLat, that.roundedLat) &&
                   Objects.equals(roundedLng, that.roundedLng);
        }
        
        @Override
        public int hashCode() {
            return Objects.hash(roundedLat, roundedLng);
        }
    }
}

