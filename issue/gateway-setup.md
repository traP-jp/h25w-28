# Issue: Hive Gateway Docker Setup

## Status
Blocked on Gateway listening address configuration.

## Problem
The Hive Gateway container is listening on `127.0.0.1:4000` (loopback), making it inaccessible from the host or other containers. We need it to listen on `0.0.0.0`.

## Attempts
1. **Env Vars**: Set `HOST=0.0.0.0` in `docker-compose.yml`.
   - Result: Ignored when the config file isn't being loaded and/or the config key is wrong.

2. **CLI Flags**: Tried `hive-gateway supergraph --host 0.0.0.0`.
   - Result: `error: too many arguments for 'supergraph'`.

3. **Start Command**: Tried `hive-gateway start` (hoping it reads config directly).
   - Result: `error: unknown command 'start'`.

## Context
- Package: `@graphql-hive/gateway` (v2.x)
- Config: `apps/gateway/gateway.ts` (exporting `gatewayConfig`)
- Current Command: `hive-gateway supergraph`

## Request
How should we configure `hive-gateway` version 2 to bind to `0.0.0.0`? Is there a specific command or config property (other than `hostname` in `defineConfig` which seems ignored/unsupported in this mode)?

## Resolution
- In WSL2 kernels, `os.release()` contains `"microsoft"`, so Hive Gateway defaults its `--host` to `127.0.0.1` even inside Docker.
- Fix: use `host` (not `hostname`) in the config and ensure the CLI actually loads the config.
  - Name the config file `gateway.ts` (auto-detected), or pass `--config-path`.
  - Example: `pnpm exec hive-gateway supergraph --config-path gateway.ts --host 0.0.0.0 --port 4000`
