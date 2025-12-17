# 本番環境用のDockerfile
# マルチステージビルドを使用して効率的なイメージを作成

# ビルドステージ
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

# pom.xmlを先にコピーして依存関係をキャッシュ
COPY pom.xml .
RUN mvn dependency:go-offline -B

# ソースコードをコピー
COPY src ./src

# Mavenでビルド（テストはスキップ）
RUN mvn clean package -DskipTests

# 実行ステージ
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# ヘルスチェック用にwgetをインストール
RUN apk add --no-cache wget

# ビルドしたJARファイルをコピー
COPY --from=build /app/target/backend-0.0.1-SNAPSHOT.jar app.jar

# ポートを公開（Renderは環境変数PORTを使用）
EXPOSE 8080

# ヘルスチェック
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/actuator/health || exit 1

# 本番環境用プロファイルでアプリケーションを起動
# Renderは環境変数PORTを提供するため、それを使用
# SPRING_PROFILES_ACTIVE環境変数でprodプロファイルを指定
ENTRYPOINT ["sh", "-c", "java -jar -Dserver.port=${PORT:-8080} -Dspring.profiles.active=${SPRING_PROFILES_ACTIVE:-prod} app.jar"]
