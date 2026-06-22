# syntax=docker/dockerfile:1

# --- Build stage: install deps and produce the standalone Nitro server output ---
FROM node:22-slim AS build
WORKDIR /app

# Install dependencies against the lockfile first for better layer caching
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Build the app -> .output/ (a self-contained Node server)
COPY . .
RUN npm run build

# --- Runtime stage: ship only the build output on a clean Node image ---
FROM node:22-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
# Point this at your OpenCode server. When OpenCode runs on the Docker host,
# see the README for host networking options (host.docker.internal / --network host).
ENV OPENCODE_URL=http://localhost:4096

# The Nitro build is fully standalone, so the output directory is all we need.
COPY --from=build /app/.output ./.output

USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
