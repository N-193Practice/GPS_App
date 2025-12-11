#!/bin/bash

# EC2でseedデータを投入するためのスクリプト
# 
# 使用方法:
#   chmod +x seed-data.sh
#   ./seed-data.sh
#
# または、JARファイルのパスを指定:
#   ./seed-data.sh /path/to/backend.jar

set -e

# 色付き出力用
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Seedデータ投入スクリプト ===${NC}"

# JARファイルのパスを取得
if [ -n "$1" ]; then
    JAR_FILE="$1"
else
    # デフォルト: 現在のディレクトリからJARファイルを検索
    JAR_FILE=$(find . -name "backend-*.jar" -type f | head -n 1)
    
    if [ -z "$JAR_FILE" ]; then
        echo -e "${RED}エラー: JARファイルが見つかりません${NC}"
        echo "使用方法: $0 [JARファイルのパス]"
        echo "または、backend-*.jar ファイルが存在するディレクトリで実行してください"
        exit 1
    fi
fi

if [ ! -f "$JAR_FILE" ]; then
    echo -e "${RED}エラー: JARファイルが見つかりません: $JAR_FILE${NC}"
    exit 1
fi

echo -e "${YELLOW}JARファイル: $JAR_FILE${NC}"

# データベース接続設定を確認
if [ -z "$SPRING_DATASOURCE_URL" ]; then
    echo -e "${YELLOW}警告: SPRING_DATASOURCE_URLが設定されていません${NC}"
    echo "環境変数を設定するか、application.propertiesで設定してください"
fi

# seedプロファイルで実行
echo -e "${GREEN}Seedデータ投入を開始します...${NC}"
java -jar "$JAR_FILE" --spring.profiles.active=seed

echo -e "${GREEN}=== 完了 ===${NC}"
