# Stage 1: Build the client PWA using Node.js 22 Alpine
FROM node:22-alpine AS builder

WORKDIR /app

# Install dependencies using clean install from lockfile
COPY package*.json ./
RUN npm ci

# Copy application source
COPY . .

# Run production build and generate dist/precache-manifest.json + stamped dist/sw.js
RUN npm run build

# Stage 2: Minimal unprivileged Node.js 22 production server (serves SPA + /health + /readyz + /api/weather)
FROM node:22-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY server.ts ./server.ts
COPY firebase-applet-config.json ./firebase-applet-config.json
COPY src/server ./src/server
COPY src/types ./src/types

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://127.0.0.1:3000/health || exit 1

CMD ["node", "server.ts"]
