FROM node:22-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY . .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm --filter @federation/albums build
RUN pnpm --filter @federation/albums --prod deploy /out

FROM base AS runtime
WORKDIR /app
COPY --from=build /out /app
# Copy the compiled output
COPY --from=build /app/apps/subgraphs/albums/dist /app/dist

ENV PORT=4006
EXPOSE 4006

CMD ["node", "dist/main.js"]
