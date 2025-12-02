package com.example.backend.service;

import com.example.backend.entity.Location;
import com.example.backend.repository.LocationRepository;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.stream.Collectors;
import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.ZoneId;

@Service
public class LocationService {
    private final LocationRepository locationRepository;

    public LocationService(LocationRepository locationRepository) {
        this.locationRepository = locationRepository;
    }

    /**
     * 位置情報を保存
     */
    public Location saveLocation(double latitude, double longitude, OffsetDateTime timestamp) {
        Location location = new Location();
        location.setLatitude(latitude);
        location.setLongitude(longitude);
        location.setTimestamp(timestamp);

        return locationRepository.save(location);
    
    }

    /**
     * 位置情報を取得
     */
    public List<Location> findAll() {
        return locationRepository.findAll();
    }

    /**
     * 特定日の位置情報を取得（1日の移動履歴用）
     */
    public List<Location> findByDate(LocalDate date) {
        OffsetDateTime start = date.atStartOfDay().atOffset(ZoneOffset.UTC);
        OffsetDateTime end = date.plusDays(1).atStartOfDay().atOffset(ZoneOffset.UTC);
        return locationRepository.findByTimestampBetweenOrderByTimestampAsc(start, end);
    }

    /**
     * 週単位で時間帯別の集計データを取得（グラフ用）
     * 返り値: Map<時間帯（0-23）, その時間帯の位置情報数>
     * 日本時間（JST）で時間帯を集計
     */
    public Map<Integer, Long> getWeeklyActivityByHour(LocalDate weekStart) {
        OffsetDateTime start = weekStart.atStartOfDay().atOffset(ZoneOffset.UTC);
        OffsetDateTime end = weekStart.plusDays(7).atStartOfDay().atOffset(ZoneOffset.UTC);
        
        List<Location> locations = locationRepository.findByTimestampBetweenOrderByTimestampAsc(start, end);
        
        // 日本時間（JST）で時間帯（0-23）を取得してグループ化
        ZoneId jstZone = ZoneId.of("Asia/Tokyo");
        return locations.stream()
                .collect(Collectors.groupingBy(
                    loc -> loc.getTimestamp().atZoneSameInstant(jstZone).getHour(),
                    Collectors.counting()
                ));
    }

    /**
     * 時間帯別の位置情報集計を取得
     * 位置情報をエリア（緯度・経度を0.01度単位で丸める）に分類
     * 返り値: Map<時間帯, Map<エリアキー（"lat_lng"形式）, カウント>>
     * 日本時間（JST）で時間帯を集計
     */
    public Map<Integer, Map<String, Long>> getLocationByHourAndArea(LocalDate weekStart) {
        OffsetDateTime start = weekStart.atStartOfDay().atOffset(ZoneOffset.UTC);
        OffsetDateTime end = weekStart.plusDays(7).atStartOfDay().atOffset(ZoneOffset.UTC);
        
        List<Location> locations = locationRepository.findByTimestampBetweenOrderByTimestampAsc(start, end);
        
        // エリアの精度（0.01度 ≈ 約1km）
        double areaPrecision = 0.01;
        
        // 日本時間（JST）で時間帯を取得
        ZoneId jstZone = ZoneId.of("Asia/Tokyo");
        
        // 時間帯とエリアでグループ化
        Map<Integer, Map<String, Long>> result = new HashMap<>();
        
        for (Location loc : locations) {
            // 日本時間（JST）で時間帯を取得
            int hour = loc.getTimestamp().atZoneSameInstant(jstZone).getHour();
            
            // 緯度・経度を丸めてエリアキーを作成
            double roundedLat = Math.round(loc.getLatitude() / areaPrecision) * areaPrecision;
            double roundedLng = Math.round(loc.getLongitude() / areaPrecision) * areaPrecision;
            String areaKey = String.format("%.2f,%.2f", roundedLat, roundedLng);
            
            result.computeIfAbsent(hour, k -> new HashMap<>())
                  .merge(areaKey, 1L, Long::sum);
        }
        
        return result;
    }
}
