package com.example.backend.controller;

import com.example.backend.service.LocationService;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import com.example.backend.entity.Location;

@RestController
@RequestMapping("/api/location")
public class LocationController {

    private final LocationService locationService;

    public LocationController(LocationService locationService) {
        this.locationService = locationService;
    }

    // Next.js から送られてくる JSON を受け取る DTO（内部クラス）
    public static class LocationRequest {
        public double latitude;
        public double longitude;
        public String timestamp;
    }

    /**
     * 位置情報を保存するエンドポイント
     */
    @PostMapping
    public String saveLocation(@RequestBody LocationRequest request) {

        locationService.saveLocation(
                request.latitude,
                request.longitude,
                OffsetDateTime.parse(request.timestamp)
        );

        return "Location saved";
    }

    /**
     * 位置情報を取得するエンドポイント
     */
    @GetMapping
    public List<Location> getAllLocations() {
        return locationService.findAll();
    }

    /**
     * 特定日の位置情報を取得するエンドポイント（1日の移動履歴用）
     * @param date 日付（YYYY-MM-DD形式）
     */
    @GetMapping("/daily")
    public List<Location> getDailyLocations(@RequestParam String date) {
        LocalDate localDate = LocalDate.parse(date);
        return locationService.findByDate(localDate);
    }

    /**
     * 週単位で時間帯別の集計データを取得するエンドポイント（グラフ用）
     * @param weekStart 週の開始日（YYYY-MM-DD形式）
     */
    @GetMapping("/weekly-activity")
    public Map<Integer, Long> getWeeklyActivity(@RequestParam String weekStart) {
        LocalDate localDate = LocalDate.parse(weekStart);
        return locationService.getWeeklyActivityByHour(localDate);
    }

    /**
     * 時間帯別の位置情報集計を取得するエンドポイント
     * @param weekStart 週の開始日（YYYY-MM-DD形式）
     * @return Map<時間帯, Map<エリアキー, カウント>>
     */
    @GetMapping("/location-by-hour")
    public Map<Integer, Map<String, Long>> getLocationByHour(@RequestParam String weekStart) {
        LocalDate localDate = LocalDate.parse(weekStart);
        return locationService.getLocationByHourAndArea(localDate);
    }
}
