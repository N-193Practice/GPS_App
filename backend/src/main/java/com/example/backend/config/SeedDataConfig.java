package com.example.backend.config;

import com.example.backend.service.LocationSeedService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/**
 * 本番環境（EC2など）でseedデータを投入するための設定クラス
 * 
 * 使用方法:
 * java -jar backend.jar --spring.profiles.active=seed
 * 
 * seedデータ投入後、自動的に終了します
 */
@Configuration
@Profile("seed")
public class SeedDataConfig {

    @Bean
    public CommandLineRunner seedDataRunner(LocationSeedService locationSeedService) {
        return args -> {
            System.out.println("=== 本番環境 SEED 実行 ===");
            try {
                int count = locationSeedService.generateAll();
                if (count > 0) {
                    System.out.println("=== Seedデータ投入が完了しました ===");
                } else {
                    System.out.println("=== Seedデータ投入をスキップしました（既存データあり） ===");
                }
            } catch (Exception e) {
                System.err.println("=== Seedデータ投入中にエラーが発生しました ===");
                e.printStackTrace();
                System.exit(1);
                return;
            }
            System.exit(0);
        };
    }
}
