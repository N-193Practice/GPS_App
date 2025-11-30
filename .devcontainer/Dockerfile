FROM mcr.microsoft.com/devcontainers/java:1-21-bookworm

# Node.js 24
RUN curl -fsSL https://deb.nodesource.com/setup_24.x | bash - \
    && apt-get install -y nodejs

# 必須ツール
RUN apt-get update && apt-get install -y git

# （Maven）
RUN apt-get update && apt-get install -y maven

WORKDIR /workspace
