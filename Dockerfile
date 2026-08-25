FROM node:22-bookworm-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci || npm install
COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json eslint.config.js ./
COPY src ./src
COPY public ./public
COPY shared ./shared
RUN npm run build

FROM python:3.12-slim-bookworm AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app/backend \
    PORT=8000
WORKDIR /app
RUN useradd --create-home --uid 10001 appuser
COPY pyproject.toml ./
COPY backend ./backend
COPY shared ./shared
RUN pip install --no-cache-dir .
COPY --from=frontend /app/dist ./frontend-dist
USER appuser
EXPOSE 8000
CMD ["sh", "-c", "uvicorn mafia_court.app:app --host 0.0.0.0 --port ${PORT:-8000}"]
