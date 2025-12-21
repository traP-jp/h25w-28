FROM node:22-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY . .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm --filter @federation/gateway build
RUN pnpm --filter @federation/gateway --prod deploy /out

FROM base AS runtime
WORKDIR /app
COPY --from=build /out /app
# Copy supergraph to /supergraph (gateway.ts expects ../../supergraph from /app)
COPY --from=build /app/supergraph /supergraph

ENV PORT=4000
ENV HOST=0.0.0.0
EXPOSE 4000

CMD ["pnpm", "start"]
