# Stage 1: Install dependencies & build pruned Nx output
FROM node:22-bookworm-slim AS builder
WORKDIR /workspace

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ openssl \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* nx.json tsconfig.base.json ./
COPY libs ./libs
COPY server ./server

RUN npm ci

# Build @project/server (generates pruned package.json & lockfile in dist/server)
RUN npx nx build server --prod

# Stage 2: Production runtime
FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN apt-get update && apt-get install -y --no-install-recommends \
    tini ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /workspace/dist/server ./

# Install production dependencies (including linux-x64-gnu native bindings)
RUN npm install --omit=dev --ignore-scripts && npm cache clean --force

# Ensure secrets mount directory exists
RUN mkdir -p /app/secrets && chown -R node:node /app

USER node
EXPOSE 3000

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "main.js"]
