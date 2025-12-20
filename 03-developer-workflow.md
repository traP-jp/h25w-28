# Developer Workflow（Nx / Code-first / Front 型生成）

このドキュメントは「開発体験が要求通りになっているか」を確認しつつ、日常開発で迷いがちな以下を **再現可能な手順**に落としたものです。

- Nxで簡単に新しいサブグラフ(サービス)を増やす
- サブグラフ（NestJS code-first）の更新を supergraph SDL に反映する
- フロント（SvelteKit + Houdini）で型生成する

---

## 前提

- Node / pnpm が入っていること
- Nx は workspace ルートで `pnpm exec nx ...` として実行する

プロジェクト一覧の確認:

```bash
pnpm exec nx show projects
```

各プロジェクトは **package.json ベースで Nx が推論(inferred)している**ため、`apps/*` / `apps/subgraphs/*` / `libs/*` / `tools/*` のパッケージがそのまま Nx プロジェクトになります。

---

## 1) Nxで新しいサブグラフ（サービス）を追加する

このリポジトリでは、Nx ワークスペースプラグイン `@federation/nx-federation` に **subgraph 雛形生成**を寄せています。

### 追加コマンド

```bash
# 例: inventory サブグラフを追加（ポートは任意）
pnpm exec nx g @federation/nx-federation:subgraph inventory --port=4010

# DB migration スケルトンも欲しい場合
pnpm exec nx g @federation/nx-federation:subgraph inventory --port=4010 --withDb
```

生成されるもの（例）:

- `apps/subgraphs/inventory/`（NestJS code-first Federation の最小構成）
- `supergraph/rover.yaml` にサブグラフ定義を追記（compose 対象に入る）

### 起動

```bash
pnpm exec nx run @federation/inventory:dev
# => http://localhost:4010/graphql
```

---

## 2) code-first の変更を supergraph SDL に反映する（更新手順）

サブグラフは NestJS code-first（`autoSchemaFile: { federation: 2 }`）なので、**resolver / type を更新 → 起動中の endpoint から introspection → rover で compose** の流れになります。

### 手順

1. 変更したサブグラフを起動（または再起動）

```bash
pnpm exec nx run @federation/users:dev
pnpm exec nx run @federation/posts:dev
pnpm exec nx run @federation/authz:dev
# 追加したサブグラフがあるならそれも
# pnpm exec nx run @federation/inventory:dev
```

2. supergraph を再生成

```bash
pnpm exec nx run @federation/compose-supergraph:compose
```

- `tools/compose-supergraph` の `rover supergraph compose` が `supergraph/rover.yaml` を参照し、
  `supergraph/supergraph.graphql` を更新します。

---

## 3) フロントで型生成する（Houdini）

`apps/web/houdini.config.js` は schema source を `../../supergraph/supergraph.graphql` に固定しています。
そのため **(2) で supergraph を更新してから** 生成します。

### 手順

```bash
pnpm exec nx run @federation/web:generate
```

生成物:

- `apps/web/$houdini/**`

### いつ実行する？

- **schema が変わったとき**: (2) compose → (3) generate
- **フロントの query を変えたとき**: (3) generate

---

## よく使うコマンド（まとめ）

```bash
# Nx プロジェクト一覧
pnpm exec nx show projects

# subgraph 追加
pnpm exec nx g @federation/nx-federation:subgraph <name> --port=<port>

# supergraph 更新
pnpm exec nx run @federation/compose-supergraph:compose

# web 型生成
pnpm exec nx run @federation/web:generate
```

---

## Troubleshooting

### Nx が `SqliteFailure ... disk I/O error` を出す（WSL など）

`.nx/workspace-data/*.db*` が壊れている/ロックしているケースがあります。

```bash
rm -f .nx/workspace-data/*.db .nx/workspace-data/*.db-shm .nx/workspace-data/*.db-wal
NX_DAEMON=false pnpm exec nx <command>
```

