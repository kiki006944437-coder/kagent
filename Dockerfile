# Stage 1: Build frontend
FROM node:22-bookworm AS frontend-builder

WORKDIR /app/src/web
COPY src/web/package.json src/web/package-lock.json* ./
RUN npm config set registry https://mirrors.tencent.com/npm/ && npm ci
COPY src/web/ ./
RUN npm run build

# Stage 2: Production runtime
FROM python:3.13-bookworm

# Tencent Cloud APT mirror
RUN sed -i 's|deb.debian.org|mirrors.tencent.com|g' /etc/apt/sources.list.d/debian.sources

# tini + tools Claude CLI commonly invokes
RUN apt-get update && apt-get install -y \
    tini curl wget git docker.io \
    ripgrep fd-find bat jq tree htop vim less \
    unzip zip wget openssh-client \
    build-essential python3-dev \
    libcurl4-openssl-dev libexpat1-dev gettext libssl-dev zlib1g-dev \
    locales tzdata \
    && ln -sf /usr/bin/fdfind /usr/local/bin/fd || true \
    && sed -i 's/^# *zh_CN.UTF-8/zh_CN.UTF-8/' /etc/locale.gen \
    && locale-gen zh_CN.UTF-8 \
    && ln -sf /usr/share/zoneinfo/Asia/Shanghai /etc/localtime \
    && rm -rf /var/lib/apt/lists/*
ENV LANG=zh_CN.UTF-8 \
    LC_ALL=zh_CN.UTF-8 \
    TZ=Asia/Shanghai

# Build git 2.54.0 from source (overrides apt git 2.39.x)
RUN curl -fsSL https://mirrors.edge.kernel.org/pub/software/scm/git/git-2.54.0.tar.gz \
    -o /tmp/git.tar.gz && cd /tmp && tar xzf git.tar.gz && cd git-2.54.0 \
    && make prefix=/usr/local -j$(nproc) all install \
    && cd / && rm -rf /tmp/git*

# Node.js 22.x (required by Claude Code CLI)
RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y nodejs tmux \
    && rm -rf /var/lib/apt/lists/*

# npm mirror + Claude Code CLI
RUN npm config set registry https://mirrors.tencent.com/npm/
RUN npm install -g @anthropic-ai/claude-code

# PDM + PyPI mirror
RUN pip install pdm
RUN pip config set global.index-url https://mirrors.tencent.com/pypi/simple/

WORKDIR /app

# Python dependencies (cached)
COPY pyproject.toml pdm.lock ./
RUN pdm install --prod --no-editable

# Application code
COPY src/serv/ ./src/serv/
COPY alembic.ini alembic/
COPY --from=frontend-builder /app/src/web/dist ./src/web/dist

COPY deploy/image/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 80

ENTRYPOINT ["/usr/bin/tini", "--", "/entrypoint.sh"]
