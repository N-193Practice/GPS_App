package com.example.backend.data;

import com.example.backend.service.LocationSeedService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * 開発環境でアプリケーション起動時にダミーデータを投入するクラス
 * 
 * 使用方法:
 * - 開発環境で自動実行: アプリケーション起動時に自動実行されます
 * - データを再生成したい場合: データベースをクリアしてから再起動してください
 * - 本番環境では実行されません（@Profile("dev")により開発環境のみ）
 */
@Component
@Order(1)
@Profile("dev") // 開発環境でのみ実行
public class DataLoader implements CommandLineRunner {

    private final LocationSeedService locationSeedService;

    public DataLoader(LocationSeedService locationSeedService) {
        this.locationSeedService = locationSeedService;
    }

    @Override
    public void run(String... args) {
        System.out.println("Dev環境の自動Seed開始");
        locationSeedService.generateAll();
    }
}

