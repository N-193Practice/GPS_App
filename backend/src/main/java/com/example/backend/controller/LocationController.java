package com.example.backend.controller;

import com.example.backend.service.LocationService;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;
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
}
