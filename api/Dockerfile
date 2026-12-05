# syntax=docker/dockerfile:1
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
COPY . .
RUN npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
# Run unprivileged; the app only needs to read its own files.
USER node
EXPOSE 8002
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-8002}/api/v1/health" || exit 1
# RUN_MIGRATIONS=true applies pending migrations before start, for hosts with no
# separate release step (e.g. Render's free tier). Safe for a single instance.
CMD ["sh", "-c", "if [ \"$RUN_MIGRATIONS\" = true ]; then npm run migration:run:prod; fi && exec node dist/main.js"]
