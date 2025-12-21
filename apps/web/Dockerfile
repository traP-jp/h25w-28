FROM node:22-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY . .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
# Generate Houdini artifacts
RUN pnpm --filter @federation/web generate
# Build the web app
RUN pnpm --filter @federation/web build
# Deploy production dependencies
RUN pnpm --filter @federation/web --prod deploy /out

FROM base AS runtime
WORKDIR /app
COPY --from=build /out /app
# Copy the build output from SvelteKit
COPY --from=build /app/apps/web/build /app/build

ENV PORT=3000
ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "build"]
