package com.example.backend.service;

import com.example.backend.entity.Location;
import com.example.backend.entity.PlaceNameCache;
import com.example.backend.repository.LocationRepository;
import com.example.backend.repository.PlaceNameCacheRepository;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.stream.Collectors;
import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.ZoneId;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.URI;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.annotation.PostConstruct;

@Service
public class LocationService {
    private final LocationRepository locationRepository;
    private final PlaceNameCacheRepository placeNameCacheRepository;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;
    
    // メモリキャッシュ（DBアクセスを減らすため）
    private final Map<String, String> memoryCache = new HashMap<>();
    
    // 最後のAPI呼び出し時刻（レート制限用）
    private long lastApiCallTime = 0;
    private static final long MIN_API_CALL_INTERVAL_MS = 1200; // 1.2秒間隔（1秒あたり最大1リクエスト、安全値）
    
    // 座標を丸める精度（0.01度 ≈ 約1km）
    private static final double COORDINATE_PRECISION = 0.01;

    public LocationService(LocationRepository locationRepository, PlaceNameCacheRepository placeNameCacheRepository) {
        this.locationRepository = locationRepository;
        this.placeNameCacheRepository = placeNameCacheRepository;
        this.httpClient = HttpClient.newHttpClient();
        this.objectMapper = new ObjectMapper();
    }
    
    @PostConstruct
    public void init() {
        // Nominatimを使用するため、Google Maps APIキーは不要
        System.out.println("Using Nominatim for geocoding (free, no API key required)");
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
     * 日本時間（JST）で日付を判定
     */
    public List<Location> findByDate(LocalDate date) {
        // 日本時間（JST）で指定日の0時から翌日0時までの範囲を計算
        ZoneId jstZone = ZoneId.of("Asia/Tokyo");
        OffsetDateTime start = date.atStartOfDay().atZone(jstZone).toOffsetDateTime();
        OffsetDateTime end = date.plusDays(1).atStartOfDay().atZone(jstZone).toOffsetDateTime();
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
     * 時間帯別の位置情報集計を取得（週単位）
     * 位置情報をエリア（緯度・経度を0.01度単位で丸める）に分類
     * 返り値: Map<時間帯, Map<エリアキー（"lat_lng"形式）, カウント>>
     * 日本時間（JST）で時間帯を集計
     */
    public Map<Integer, Map<String, Long>> getLocationByHourAndArea(LocalDate weekStart) {
        OffsetDateTime start = weekStart.atStartOfDay().atOffset(ZoneOffset.UTC);
        OffsetDateTime end = weekStart.plusDays(7).atStartOfDay().atOffset(ZoneOffset.UTC);
        
        List<Location> locations = locationRepository.findByTimestampBetweenOrderByTimestampAsc(start, end);
        
        return aggregateLocationByHourAndArea(locations);
    }

    /**
     * 時間帯別の位置情報集計を取得（日単位）
     * 位置情報をエリア（緯度・経度を0.01度単位で丸める）に分類
     * 返り値: Map<時間帯, Map<エリアキー（"lat_lng"形式）, カウント>>
     * 日本時間（JST）で時間帯を集計
     */
    public Map<Integer, Map<String, Long>> getLocationByHourAndAreaForDate(LocalDate date) {
        // 日本時間（JST）で指定日の0時から翌日0時までの範囲を計算
        ZoneId jstZone = ZoneId.of("Asia/Tokyo");
        OffsetDateTime start = date.atStartOfDay().atZone(jstZone).toOffsetDateTime();
        OffsetDateTime end = date.plusDays(1).atStartOfDay().atZone(jstZone).toOffsetDateTime();
        
        List<Location> locations = locationRepository.findByTimestampBetweenOrderByTimestampAsc(start, end);
        
        return aggregateLocationByHourAndArea(locations);
    }

    /**
     * 位置情報を時間帯とエリアで集計する共通メソッド
     */
    private Map<Integer, Map<String, Long>> aggregateLocationByHourAndArea(List<Location> locations) {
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

    /**
     * 緯度・経度から場所名を取得（Nominatim API）
     * DBキャッシュを優先的に使用し、API呼び出しを最小化
     * 完全無料で、レート制限も緩い（1秒に1回）
     */
    public String getPlaceName(double latitude, double longitude) {
        // 座標を丸める（0.01度単位）
        double roundedLat = Math.round(latitude / COORDINATE_PRECISION) * COORDINATE_PRECISION;
        double roundedLng = Math.round(longitude / COORDINATE_PRECISION) * COORDINATE_PRECISION;
        String cacheKey = String.format("%.2f,%.2f", roundedLat, roundedLng);
        
        // Step 1: メモリキャッシュをチェック
        synchronized (memoryCache) {
            if (memoryCache.containsKey(cacheKey)) {
                return memoryCache.get(cacheKey);
            }
        }
        
        // Step 2: DBキャッシュをチェック
        PlaceNameCache.PlaceNameCacheKey dbKey = new PlaceNameCache.PlaceNameCacheKey(roundedLat, roundedLng);
        java.util.Optional<PlaceNameCache> cached = placeNameCacheRepository.findById(dbKey);
        
        if (cached.isPresent()) {
            String placeName = cached.get().getPlaceName();
            // メモリキャッシュにも保存
            synchronized (memoryCache) {
                memoryCache.put(cacheKey, placeName);
            }
            return placeName;
        }
        
        // Step 3: キャッシュがない場合のみ、Nominatim APIを呼び出す
        // レート制限: Nominatimは1秒に1回（1.2秒間隔で安全に）
        synchronized (this) {
            long currentTime = System.currentTimeMillis();
            long timeSinceLastCall = currentTime - lastApiCallTime;
            if (timeSinceLastCall < MIN_API_CALL_INTERVAL_MS) {
                try {
                    Thread.sleep(MIN_API_CALL_INTERVAL_MS - timeSinceLastCall);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }
            lastApiCallTime = System.currentTimeMillis();
        }

        try {
            // Nominatim Reverse Geocoding API
            String url = String.format(
                "https://nominatim.openstreetmap.org/reverse?lat=%f&lon=%f&format=json&accept-language=ja",
                latitude, longitude
            );
            
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .header("User-Agent", "GPS-Tracking-App/1.0") // Nominatimでは必須
                .GET()
                .build();
            
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            
            if (response.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                JsonNode address = root.get("address");
                
                if (address != null) {
                    // 日本語住所に整形
                    String placeName = convertToJapaneseAddress(address);
                    
                    if (placeName != null && !placeName.isEmpty() && !placeName.equals("日本")) {
                        // DBとメモリキャッシュに保存
                        savePlaceNameToCache(roundedLat, roundedLng, placeName);
                        System.out.println("Nominatim: Found place name: " + placeName + " for " + latitude + "," + longitude);
                        return placeName;
                    } else if (placeName != null && placeName.equals("日本")) {
                        // 「日本」だけの場合は、都道府県名を取得
                        String prefecture = getAddressField(address, "state");
                        if (prefecture != null && !prefecture.isEmpty() && !prefecture.equals("日本")) {
                            String jpPrefecture = convertToJapanesePrefecture(prefecture);
                            if (jpPrefecture != null && !jpPrefecture.isEmpty() && !jpPrefecture.equals("日本")) {
                                savePlaceNameToCache(roundedLat, roundedLng, jpPrefecture);
                                System.out.println("Nominatim: Found prefecture: " + jpPrefecture + " for " + latitude + "," + longitude);
                                return jpPrefecture;
                            }
                        }
                    }
                }
            } else {
                System.err.println("Nominatim HTTP error: " + response.statusCode() + " for " + latitude + "," + longitude);
            }
        } catch (Exception e) {
            System.err.println("Nominatim error: " + e.getMessage() + " for " + latitude + "," + longitude);
            e.printStackTrace();
        }
        
        // エラー時は「不明（座標）」形式で返す（DBに保存して次回はAPI呼び出しをスキップ）
        String fallback = String.format("不明（%.4f, %.4f）", latitude, longitude);
        savePlaceNameToCache(roundedLat, roundedLng, fallback);
        return fallback;
    }
    
    /**
     * Nominatimの住所情報を日本語の見やすい形式に整形
     * 例: "Japan, Tokyo, Ota City, Minamimachi..." → "東京都大田区南町"
     */
    private String convertToJapaneseAddress(JsonNode address) {
        if (address == null) {
            return null;
        }
        
        // 都道府県（state または region）
        String prefecture = getAddressField(address, "state");
        if (prefecture == null || prefecture.isEmpty()) {
            prefecture = getAddressField(address, "region");
        }
        
        // 市区町村（優先順位: city → town → village → municipality）
        String city = getAddressField(address, "city");
        if (city == null || city.isEmpty()) {
            city = getAddressField(address, "town");
        }
        if (city == null || city.isEmpty()) {
            city = getAddressField(address, "village");
        }
        if (city == null || city.isEmpty()) {
            city = getAddressField(address, "municipality");
        }
        
        // 区（特別区や政令指定都市の区）
        String ward = getAddressField(address, "city_district");
        
        // 町名・地区名（優先順位: suburb → neighbourhood → quarter）
        String town = getAddressField(address, "suburb");
        if (town == null || town.isEmpty()) {
            town = getAddressField(address, "neighbourhood");
        }
        if (town == null || town.isEmpty()) {
            town = getAddressField(address, "quarter");
        }
        
        // 英語名を日本語に変換
        prefecture = convertToJapanesePrefecture(prefecture);
        city = convertToJapaneseCity(city);
        ward = convertToJapaneseWard(ward);
        town = convertToJapaneseTown(town);
        
        // 組み立て（重複を避けながら）
        StringBuilder result = new StringBuilder();
        
        // 都道府県を追加
        if (prefecture != null && !prefecture.isEmpty() && !prefecture.equals("日本")) {
            result.append(prefecture);
        }
        
        // 区を追加（都道府県名に含まれていない場合）
        if (ward != null && !ward.isEmpty()) {
            String current = result.toString();
            if (current.isEmpty() || !current.contains(ward)) {
                result.append(ward);
            }
        } 
        // 区がない場合は市区町村を追加
        else if (city != null && !city.isEmpty()) {
            String current = result.toString();
            if (current.isEmpty() || !current.contains(city)) {
                result.append(city);
            }
        }
        
        // 町名を追加（既に含まれていない場合）
        if (town != null && !town.isEmpty()) {
            String current = result.toString();
            if (current.isEmpty() || !current.contains(town)) {
                result.append(town);
            }
        }
        
        String finalResult = result.toString().trim();
        
        // 「日本」だけの場合はnullを返す（フォールバック処理に任せる）
        if (finalResult.isEmpty() || finalResult.equals("日本")) {
            return null;
        }
        
        return finalResult;
    }
    
    /**
     * 都道府県名を英語から日本語に変換
     */
    private String convertToJapanesePrefecture(String prefecture) {
        if (prefecture == null || prefecture.isEmpty()) {
            return null;
        }
        
        // 主要な都道府県の変換表
        switch (prefecture) {
            case "Tokyo":
            case "東京都":
                return "東京都";
            case "Osaka":
            case "大阪府":
                return "大阪府";
            case "Kyoto":
            case "京都府":
                return "京都府";
            case "Kanagawa":
            case "神奈川県":
                return "神奈川県";
            case "Saitama":
            case "埼玉県":
                return "埼玉県";
            case "Chiba":
            case "千葉県":
                return "千葉県";
            case "Hyogo":
            case "兵庫県":
                return "兵庫県";
            case "Aichi":
            case "愛知県":
                return "愛知県";
            case "Fukuoka":
            case "福岡県":
                return "福岡県";
            case "Hokkaido":
            case "北海道":
                return "北海道";
            default:
                // 既に日本語の場合はそのまま返す
                if (prefecture.contains("都") || prefecture.contains("府") || prefecture.contains("県") || prefecture.contains("道")) {
                    return prefecture;
                }
                return prefecture;
        }
    }
    
    /**
     * 市区町村名を英語から日本語に変換
     */
    private String convertToJapaneseCity(String city) {
        if (city == null || city.isEmpty()) {
            return null;
        }
        
        // 既に日本語の場合はそのまま返す
        if (city.contains("区") || city.contains("市") || city.contains("町") || city.contains("村")) {
            return city;
        }
        
        // 主要な市区町村の変換表（必要に応じて拡張）
        if (city.contains("City") || city.contains("city")) {
            // "Ota City" → "大田区" のような変換
            String baseName = city.replace(" City", "").replace(" city", "").trim();
            switch (baseName) {
                case "Ota":
                    return "大田区";
                case "Shibuya":
                    return "渋谷区";
                case "Shinjuku":
                    return "新宿区";
                case "Chiyoda":
                    return "千代田区";
                case "Minato":
                    return "港区";
                case "Meguro":
                    return "目黒区";
                case "Setagaya":
                    return "世田谷区";
                case "Toshima":
                    return "豊島区";
                case "Koto":
                    return "江東区";
                case "Sumida":
                    return "墨田区";
                case "Taito":
                    return "台東区";
                case "Bunkyo":
                    return "文京区";
                case "Arakawa":
                    return "荒川区";
                case "Itabashi":
                    return "板橋区";
                case "Nerima":
                    return "練馬区";
                case "Adachi":
                    return "足立区";
                case "Katsushika":
                    return "葛飾区";
                case "Edogawa":
                    return "江戸川区";
                default:
                    // 変換できない場合はそのまま返す
                    return city;
            }
        }
        
        return city;
    }
    
    /**
     * 区名を英語から日本語に変換
     */
    private String convertToJapaneseWard(String ward) {
        if (ward == null || ward.isEmpty()) {
            return null;
        }
        
        // 既に日本語の場合はそのまま返す
        if (ward.contains("区")) {
            return ward;
        }
        
        return ward;
    }
    
    /**
     * 町名を英語から日本語に変換
     */
    private String convertToJapaneseTown(String town) {
        if (town == null || town.isEmpty()) {
            return null;
        }
        
        // 既に日本語の場合はそのまま返す
        if (town.matches(".*[\\u3040-\\u309F\\u30A0-\\u30FF\\u4E00-\\u9FAF].*")) {
            return town;
        }
        
        return town;
    }
    
    /**
     * Nominatimのaddressオブジェクトから指定フィールドを取得
     */
    private String getAddressField(JsonNode address, String field) {
        if (address == null || !address.has(field)) {
            return null;
        }
        JsonNode fieldNode = address.get(field);
        return fieldNode != null && !fieldNode.isNull() ? fieldNode.asText() : null;
    }
    
    
    /**
     * 場所名をDBとメモリキャッシュに保存
     */
    private void savePlaceNameToCache(double roundedLat, double roundedLng, String placeName) {
        try {
            // DBに保存
            PlaceNameCache cache = new PlaceNameCache(roundedLat, roundedLng, placeName);
            placeNameCacheRepository.save(cache);
            
            // メモリキャッシュにも保存
            String cacheKey = String.format("%.2f,%.2f", roundedLat, roundedLng);
            synchronized (memoryCache) {
                memoryCache.put(cacheKey, placeName);
            }
        } catch (Exception e) {
            System.err.println("Failed to save place name to cache: " + e.getMessage());
            // エラーが発生しても処理は続行
        }
    }
    

    /**
     * エリア情報を保持する内部クラス
     */
    private static class AreaInfo {
        long count;
        double lat;
        double lng;
        
        AreaInfo(double lat, double lng) {
            this.lat = lat;
            this.lng = lng;
            this.count = 1;
        }
    }

    /**
     * 週のスポット別集計データを取得
     * 返り値: Map<場所名, 訪問回数>
     */
    public Map<String, Long> getWeeklySpotActivity(LocalDate weekStart) {
        // 日本時間（JST）で週の範囲を計算
        ZoneId jstZone = ZoneId.of("Asia/Tokyo");
        OffsetDateTime start = weekStart.atStartOfDay().atZone(jstZone).toOffsetDateTime();
        OffsetDateTime end = weekStart.plusDays(7).atStartOfDay().atZone(jstZone).toOffsetDateTime();
        
        List<Location> locations = locationRepository.findByTimestampBetweenOrderByTimestampAsc(start, end);
        
        // エリアの精度（0.01度 ≈ 約1km）
        double areaPrecision = 0.01;
        Map<String, AreaInfo> areaMap = new HashMap<>();
        
        // エリアごとに集計
        for (Location loc : locations) {
            double roundedLat = Math.round(loc.getLatitude() / areaPrecision) * areaPrecision;
            double roundedLng = Math.round(loc.getLongitude() / areaPrecision) * areaPrecision;
            String areaKey = String.format("%.2f,%.2f", roundedLat, roundedLng);
            
            areaMap.merge(areaKey, new AreaInfo(roundedLat, roundedLng), 
                (existing, newValue) -> {
                    existing.count++;
                    return existing;
                });
        }
        
        // 訪問回数でソートして上位10エリアを取得
        List<Map.Entry<String, AreaInfo>> sortedAreas = 
            areaMap.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue().count, a.getValue().count))
                .limit(10)
                .collect(Collectors.toList());
        
        // 各エリアの場所名を取得して集計
        Map<String, Long> spotMap = new HashMap<>();
        for (Map.Entry<String, AreaInfo> entry : sortedAreas) {
            AreaInfo areaInfo = entry.getValue();
            String placeName = getPlaceName(areaInfo.lat, areaInfo.lng);
            spotMap.merge(placeName, areaInfo.count, Long::sum);
        }
        
        return spotMap;
    }

    /**
     * 複数の座標からスポット名を一括取得
     * @param coordinates 座標のリスト（"lat1,lng1;lat2,lng2;..."形式）
     * @return Map<座標キー（"lat,lng"形式）, 場所名>
     */
    public Map<String, String> getPlaceNamesBatch(String coordinates) {
        Map<String, String> result = new HashMap<>();
        
        if (coordinates == null || coordinates.isEmpty()) {
            return result;
        }
        
        // セミコロンで分割
        String[] coordPairs = coordinates.split(";");
        
        for (String coordPair : coordPairs) {
            coordPair = coordPair.trim();
            if (coordPair.isEmpty()) {
                continue;
            }
            
            // カンマで分割して緯度・経度を取得
            String[] parts = coordPair.split(",");
            if (parts.length != 2) {
                continue;
            }
            
            try {
                double lat = Double.parseDouble(parts[0].trim());
                double lng = Double.parseDouble(parts[1].trim());
                
                // 座標キーを作成
                String coordKey = String.format("%.6f,%.6f", lat, lng);
                
                // スポット名を取得
                String placeName = getPlaceName(lat, lng);
                result.put(coordKey, placeName);
            } catch (NumberFormatException e) {
                System.err.println("Invalid coordinate format: " + coordPair);
            }
        }
        
        return result;
    }
}
