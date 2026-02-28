FROM node:20-alpine AS base

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
COPY packages/server/package.json ./packages/server/
COPY packages/sdk/package.json ./packages/sdk/
COPY packages/dashboard/package.json ./packages/dashboard/

RUN npm install --workspace=packages/server --workspace=packages/sdk --workspace=packages/dashboard

# Copy source code
COPY tsconfig.base.json ./
COPY packages/sdk/ ./packages/sdk/
COPY packages/server/ ./packages/server/
COPY packages/dashboard/ ./packages/dashboard/

# ─── Build SDK ──────────────────────────────────────────────────────────
FROM base AS sdk-build
RUN npm run build -w packages/sdk

# ─── Build Server ───────────────────────────────────────────────────────
FROM base AS server-build
COPY --from=sdk-build /app/packages/sdk/dist ./packages/sdk/dist
RUN npm run build -w packages/server

# ─── Build Dashboard ───────────────────────────────────────────────────
FROM base AS dashboard-build
RUN npm run build -w packages/dashboard

# ─── Production Image ──────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

ENV NODE_ENV=production
ENV TRACESTACK_PORT=3899
ENV TRACESTACK_HOST=0.0.0.0
ENV TRACESTACK_DB_PATH=/data/tracestack.db

# Copy built artifacts
COPY --from=server-build /app/packages/server/dist ./packages/server/dist
COPY --from=server-build /app/packages/server/package.json ./packages/server/
COPY --from=dashboard-build /app/packages/dashboard/dist ./packages/dashboard/dist
COPY package.json ./

# Install production dependencies only
RUN npm install --workspace=packages/server --omit=dev

# Create data directory
RUN mkdir -p /data

EXPOSE 3899

HEALTHCHECK --interval=30s --timeout=3s \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3899/api/health || exit 1

CMD ["node", "packages/server/dist/index.js"]
