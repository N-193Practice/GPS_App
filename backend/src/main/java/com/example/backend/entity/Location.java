package com.example.backend.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "locations")
public class Location {
    private Long id;

    private double latitude;

    private double longitude;

    private LocalDateTime timestamp;
}
