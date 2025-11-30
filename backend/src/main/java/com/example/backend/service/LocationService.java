package com.example.backend.service;

import com.example.backend.entity.Location;
import com.example.backend.repository.LocationRepository;
import org.springframework.stereotype.Service;
import java.util.List;

import java.time.OffsetDateTime;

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
}
