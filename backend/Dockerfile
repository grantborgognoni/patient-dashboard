# syntax=docker/dockerfile:1

FROM python:3.14-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy \
    # Keep the virtualenv outside /app so a bind mount of the source can't hide it.
    UV_PROJECT_ENVIRONMENT=/opt/venv \
    PATH="/opt/venv/bin:$PATH"
COPY --from=ghcr.io/astral-sh/uv:0.13.10 /uv /bin/uv
WORKDIR /app
# Install dependencies before copying the source, so a code change reuses this layer.
COPY pyproject.toml uv.lock ./

# Development image: includes the test and lint tools. Source is bind-mounted.
FROM base AS dev
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen
COPY . .
EXPOSE 8000
CMD ["./scripts/start.sh", "--reload"]

# Production image: runtime dependencies only, running as a non-root user.
FROM base AS prod
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev
COPY . .
RUN useradd --system --uid 1001 app
USER app
EXPOSE 8000
CMD ["./scripts/start.sh"]
