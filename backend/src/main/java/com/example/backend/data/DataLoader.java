package com.example.backend.data;

import com.example.backend.entity.Location;
import com.example.backend.repository.LocationRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.LocalDateTime;
import java.util.Random;

/**
 * アプリケーション起動時にダミーデータを投入するクラス
 * 既存データがある場合はスキップします
 * 
 * 使用方法:
 * - 開発環境で自動実行: アプリケーション起動時に自動実行されます
 * - データを再生成したい場合: データベースをクリアしてから再起動してください
 * - 本番環境で無効化: @Profile("dev") を追加することで開発環境でのみ実行可能
 */
@Component
@Order(1)
@Profile("!prod") // 本番環境（prod）以外で実行
public class DataLoader implements CommandLineRunner {

    private final LocationRepository locationRepository;
    private final Random random = new Random();

    // 東京周辺の基準座標（東京駅付近）
    private static final double BASE_LATITUDE = 35.6812;
    private static final double BASE_LONGITUDE = 139.7671;

    public DataLoader(LocationRepository locationRepository) {
        this.locationRepository = locationRepository;
    }

    @Override
    public void run(String... args) {
        try {
            // 既存データがある場合はスキップ
            long existingCount = locationRepository.count();
            if (existingCount > 0) {
                // 最新のデータが過去1週間以内にあるか確認
                try {
                    OffsetDateTime oneWeekAgo = OffsetDateTime.now(ZoneOffset.of("+09:00")).minusWeeks(1);
                    long recentCount = locationRepository.findByTimestampBetween(
                        oneWeekAgo, 
                        OffsetDateTime.now(ZoneOffset.of("+09:00"))
                    ).size();
                    
                    if (recentCount > 0) {
                        System.out.println("既存のデータが見つかりました（最新データ: " + recentCount + "件、総数: " + existingCount + "件）。ダミーデータの投入をスキップします。");
                        return;
                    } else {
                        System.out.println("既存のデータはありますが、最新データが1週間以上前です（総数: " + existingCount + "件）。新しいダミーデータを生成します...");
                    }
                } catch (Exception e) {
                    // エラーが発生した場合は、既存データがあるのでスキップ
                    System.out.println("既存のデータが見つかりました（総数: " + existingCount + "件）。ダミーデータの投入をスキップします。");
                    return;
                }
            } else {
                System.out.println("ダミーデータの生成を開始します...");
            }
        } catch (Exception e) {
            // データベース接続エラーなどの場合は、データ生成をスキップ
            System.out.println("データベース接続エラーが発生しました。ダミーデータの投入をスキップします: " + e.getMessage());
            return;
        }

        // 過去3週間分のデータを生成
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime startDate = now.minusWeeks(3);

        int totalRecords = 0;

        // 各日についてデータを生成
        LocalDateTime currentDate = startDate;
        while (currentDate.isBefore(now)) {
            totalRecords += generateDayData(currentDate);
            currentDate = currentDate.plusDays(1);
        }

        System.out.println("ダミーデータの生成が完了しました。合計 " + totalRecords + " 件のレコードを投入しました。");
    }

    /**
     * 1日分の位置情報データを生成
     * @param date 生成する日付
     * @return 生成したレコード数
     */
    private int generateDayData(LocalDateTime date) {
        int records = 0;
        
        // 曜日を取得（0=月曜日, 6=日曜日）
        int dayOfWeek = date.getDayOfWeek().getValue() - 1; // JavaのDayOfWeekは1=月曜日なので-1

        // 平日と週末でパターンを変える
        if (dayOfWeek < 5) { // 平日（月〜金）
            records += generateWeekdayData(date);
        } else { // 週末（土日）
            records += generateWeekendData(date);
        }

        return records;
    }

    /**
     * 平日の位置情報データを生成
     * 典型的な通勤パターン: 家 → 職場 → 昼食 → 職場 → 家
     */
    private int generateWeekdayData(LocalDateTime date) {
        int records = 0;

        // 自宅（基準座標から少し離れた場所）
        double homeLat = BASE_LATITUDE + (random.nextDouble() - 0.5) * 0.01;
        double homeLng = BASE_LONGITUDE + (random.nextDouble() - 0.5) * 0.01;

        // 職場（基準座標から少し離れた別の場所）
        double officeLat = BASE_LATITUDE + (random.nextDouble() - 0.5) * 0.02 + 0.005;
        double officeLng = BASE_LONGITUDE + (random.nextDouble() - 0.5) * 0.02 + 0.005;

        // 朝: 自宅（7:00-8:00）
        for (int hour = 7; hour < 8; hour++) {
            int minutes = random.nextInt(60);
            LocalDateTime timestamp = date.withHour(hour).withMinute(minutes).withSecond(0);
            createLocation(homeLat + random.nextGaussian() * 0.0001, 
                         homeLng + random.nextGaussian() * 0.0001, 
                         timestamp);
            records++;
        }

        // 通勤中（8:00-9:00）- 自宅から職場への移動をシミュレート
        int commuteSteps = 5 + random.nextInt(5);
        for (int i = 0; i < commuteSteps; i++) {
            double progress = (double) i / commuteSteps;
            double lat = homeLat + (officeLat - homeLat) * progress;
            double lng = homeLng + (officeLng - homeLng) * progress;
            // plusMinutes を使用することで、60分を超えた場合も自動で時間繰り上げされる
            LocalDateTime timestamp = date.withHour(8).withMinute(10).plusMinutes(i * 10).withSecond(0);
            createLocation(lat + random.nextGaussian() * 0.0001, 
                         lng + random.nextGaussian() * 0.0001, 
                         timestamp);
            records++;
        }

        // 職場（9:00-12:00）
        for (int hour = 9; hour < 12; hour++) {
            int count = 2 + random.nextInt(3); // 1時間に2-4回
            for (int j = 0; j < count; j++) {
                int minutes = random.nextInt(60);
                LocalDateTime timestamp = date.withHour(hour).withMinute(minutes).withSecond(0);
                createLocation(officeLat + random.nextGaussian() * 0.0001, 
                             officeLng + random.nextGaussian() * 0.0001, 
                             timestamp);
                records++;
            }
        }

        // 昼食（12:00-13:00）- 職場から少し離れた場所
        double lunchLat = officeLat + (random.nextDouble() - 0.5) * 0.003;
        double lunchLng = officeLng + (random.nextDouble() - 0.5) * 0.003;
        for (int hour = 12; hour < 13; hour++) {
            int count = 2 + random.nextInt(2);
            for (int j = 0; j < count; j++) {
                int minutes = random.nextInt(60);
                LocalDateTime timestamp = date.withHour(hour).withMinute(minutes).withSecond(0);
                createLocation(lunchLat + random.nextGaussian() * 0.0001, 
                             lunchLng + random.nextGaussian() * 0.0001, 
                             timestamp);
                records++;
            }
        }

        // 職場（13:00-18:00）
        for (int hour = 13; hour < 18; hour++) {
            int count = 2 + random.nextInt(3);
            for (int j = 0; j < count; j++) {
                int minutes = random.nextInt(60);
                LocalDateTime timestamp = date.withHour(hour).withMinute(minutes).withSecond(0);
                createLocation(officeLat + random.nextGaussian() * 0.0001, 
                             officeLng + random.nextGaussian() * 0.0001, 
                             timestamp);
                records++;
            }
        }

        // 帰宅中（18:00-19:00）
        int returnSteps = 5 + random.nextInt(5);
        for (int i = 0; i < returnSteps; i++) {
            double progress = (double) i / returnSteps;
            double lat = officeLat + (homeLat - officeLat) * progress;
            double lng = officeLng + (homeLng - officeLng) * progress;
            // plusMinutes を使用することで、60分を超えた場合も自動で時間繰り上げされる
            LocalDateTime timestamp = date.withHour(18).withMinute(10).plusMinutes(i * 10).withSecond(0);
            createLocation(lat + random.nextGaussian() * 0.0001, 
                         lng + random.nextGaussian() * 0.0001, 
                         timestamp);
            records++;
        }

        // 自宅（19:00-23:00）
        for (int hour = 19; hour < 23; hour++) {
            int count = 1 + random.nextInt(2);
            for (int j = 0; j < count; j++) {
                int minutes = random.nextInt(60);
                LocalDateTime timestamp = date.withHour(hour).withMinute(minutes).withSecond(0);
                createLocation(homeLat + random.nextGaussian() * 0.0001, 
                             homeLng + random.nextGaussian() * 0.0001, 
                             timestamp);
                records++;
            }
        }

        return records;
    }

    /**
     * 週末の位置情報データを生成
     * よりランダムで散発的なパターン
     */
    private int generateWeekendData(LocalDateTime date) {
        int records = 0;

        // 自宅（基準座標）
        double homeLat = BASE_LATITUDE + (random.nextDouble() - 0.5) * 0.01;
        double homeLng = BASE_LONGITUDE + (random.nextDouble() - 0.5) * 0.01;

        // 朝（8:00-10:00）- 自宅
        for (int hour = 8; hour < 10; hour++) {
            int count = 1 + random.nextInt(2);
            for (int j = 0; j < count; j++) {
                int minutes = random.nextInt(60);
                LocalDateTime timestamp = date.withHour(hour).withMinute(minutes).withSecond(0);
                createLocation(homeLat + random.nextGaussian() * 0.0001, 
                             homeLng + random.nextGaussian() * 0.0001, 
                             timestamp);
                records++;
            }
        }

        // 外出（10:00-17:00）- 様々な場所
        for (int hour = 10; hour < 17; hour++) {
            // 外出する確率（30%）
            if (random.nextDouble() < 0.3) {
                double outLat = BASE_LATITUDE + (random.nextDouble() - 0.5) * 0.05;
                double outLng = BASE_LONGITUDE + (random.nextDouble() - 0.5) * 0.05;
                int minutes = random.nextInt(60);
                LocalDateTime timestamp = date.withHour(hour).withMinute(minutes).withSecond(0);
                createLocation(outLat, outLng, timestamp);
                records++;
            } else {
                // 自宅にいる
                int minutes = random.nextInt(60);
                LocalDateTime timestamp = date.withHour(hour).withMinute(minutes).withSecond(0);
                createLocation(homeLat + random.nextGaussian() * 0.0001, 
                             homeLng + random.nextGaussian() * 0.0001, 
                             timestamp);
                records++;
            }
        }

        // 夕方・夜（17:00-23:00）- 主に自宅
        for (int hour = 17; hour < 23; hour++) {
            int count = 1 + random.nextInt(2);
            for (int j = 0; j < count; j++) {
                int minutes = random.nextInt(60);
                LocalDateTime timestamp = date.withHour(hour).withMinute(minutes).withSecond(0);
                createLocation(homeLat + random.nextGaussian() * 0.0001, 
                             homeLng + random.nextGaussian() * 0.0001, 
                             timestamp);
                records++;
            }
        }

        return records;
    }

    /**
     * 位置情報エンティティを作成して保存
     */
    private void createLocation(double latitude, double longitude, LocalDateTime localDateTime) {
        Location location = new Location();
        location.setLatitude(latitude);
        location.setLongitude(longitude);
        // 日本時間（JST）として保存（UTC+9）
        location.setTimestamp(localDateTime.atOffset(ZoneOffset.of("+09:00")));
        locationRepository.save(location);
    }
}

