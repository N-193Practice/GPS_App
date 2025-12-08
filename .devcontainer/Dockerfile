FROM mcr.microsoft.com/devcontainers/java:1-21-bookworm

# Node.js 24
RUN curl -fsSL https://deb.nodesource.com/setup_24.x | bash - \
    && apt-get install -y nodejs

# 必須ツール（Mavenを含む）
RUN apt-get update && apt-get install -y \
    git \
    maven \
    postgresql-client \
    && rm -rf /var/lib/apt/lists/*

# Mavenのインストール確認
RUN mvn --version || (echo "Maven installation failed" && exit 1)

WORKDIR /workspace
