FROM oven/bun:1.5 AS bun
FROM node:22-bookworm-slim AS build
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app

COPY package.json bun.lock ./
COPY packages/UI/package.json ./packages/UI/package.json
COPY packages/Utilities/package.json ./packages/Utilities/package.json
RUN bun install --frozen-lockfile --ignore-scripts

COPY . .
# Read by nuxt.config.ts
ARG BUILD_ID
RUN bun run postinstall && NODE_OPTIONS="--max-old-space-size=4096" bun run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV NITRO_HOST=0.0.0.0
ENV NITRO_PORT=3000
COPY --from=build /app/.output ./.output
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
