# Stage 1: Build the client PWA using Node.js 22.24.0 Alpine
# TODO(F-02): Pin base image by immutable SHA-256 digest:
#   docker pull node:22.24.0-alpine && docker inspect --format='{{index .RepoDigests 0}}' node:22.24.0-alpine
FROM node:22.24.0-alpine AS builder

WORKDIR /app

# Install dependencies using clean install from lockfile
COPY package*.json ./
RUN npm ci

# Copy application source
COPY . .

# Run production build and generate dist/precache-manifest.json + stamped dist/sw.js
RUN npm run build

# Stage 2: Minimal unprivileged Node.js 22.24.0 production server (serves SPA + /health + /readyz + /api/*)
# TODO(F-02): Replace tag with the same @sha256:<digest> from the command above once verified.
FROM node:22.24.0-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

COPY package*.json ./
RUN apk upgrade --no-cache \
  && npm ci --omit=dev \
  && npm cache clean --force \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /usr/local/lib/node_modules/corepack /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg

COPY --from=builder /app/dist ./dist
COPY server.ts ./server.ts
COPY firebase-applet-config.json ./firebase-applet-config.json
COPY src/server ./src/server
COPY src/db ./src/db
COPY src/logic/estonianRegions.ts ./src/logic/estonianRegions.ts
COPY src/types ./src/types

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://127.0.0.1:3000/health || exit 1

CMD ["node", "server.ts"]
