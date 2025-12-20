# GraphQL Federation Monorepo

**Commit Hash: `d628287`**

Apollo Federation 2 を使用した GraphQL モノレポプロジェクト。NestJS (code-first) で実装されたマイクロサービスアーキテクチャを採用し、Hive Gateway を通じて統合された GraphQL API を提供します。

## ✨ 新機能: テキストSNS機能 (Slack風チャンネル・スレッド)

最新コミットで **Slack 風テキストSNSコア機能** が実装されました：

- **📁 チャンネル**: 最大5階層のネスト可能な会話空間
- **💬 メッセージ**: テキストと画像添付対応
- **🧵 スレッド**: メッセージへの返信機能（1レベルのみ）
- **🖼️ 画像処理**: EXIF GPSタグ削除 + Geohash 7桁変換（プライバシー保護）
- **🔒 権限制御**: 投稿者本人のみによる編集・削除権限

[実装計画書](./docs/03-text-sns-implementation-plan.md) | [レビューレポート](./issue/text-sns-implementation-review.md)

## 🏗️ アーキテクチャ概要

- **Gateway**: Hive Gateway (Federation 2 対応)
- **Subgraphs**: NestJS + Apollo Subgraph (users, posts, authz, events, expenses, albums, **messages**)
- **Frontend**: SvelteKit + Houdini (型安全な GraphQL クライアント)
- **Database**: MySQL + Kysely (クエリビルダー)
- **Build Tool**: Nx + pnpm (モノレポ管理)

### サービス構成

```
┌─────────────┐    ┌─────────────┐
│   Frontend  │    │   Gateway   │
│  SvelteKit  │◄──►│ Hive Gateway│
│   + Houdini │    │  (Port:4000)│
└─────────────┘    └──────┬──────┘
                          │
                    ┌─────┼─────┐
                    │     │     │
            ┌───────▼──┐ ┌▼────▼┐ ┌▼────▼┐ ┌▼──────▼┐
            │  Users  │ │ Posts │ │ Authz │ │Messages │
            │(Port:4001)│(Port:4002)│(Port:4003)│(Port:4007)│
            └─────┬────┘ └──────┘ └──────┘ └───────┘
                  │
            ┌─────┼─────┐
            │     │     │
        ┌───▼──┐ ┌▼──┐ ┌▼──┐
        │Events│ │Exp│ │Alb│
        │(4004)│ │(405)│ │(406)│
        └──────┘ └────┘ └────┘
                    │
            ┌───────▼─────┐
            │   MySQL     │
            │ (Port: 3306)│
            └─────────────┘
```

## 📋 前提条件

- Node.js 22+
- pnpm 10.17.1+
- Docker & Docker Compose

## 🚀 クイックスタート

### 1. リポジトリのクローン

```bash
git clone <repository-url>
cd 25-winter-hackathon
git checkout 2175f4b  # このREADME時点のコミット
```

### 2. 依存関係のインストール

```bash
pnpm install
```

### 2.5. 環境変数の設定

プロジェクトルートに `.env` ファイルを作成し、以下の環境変数を設定してください：

```bash
# Database
DB_HOST=localhost
DB_PORT=3306
DB_NAME=federation
DB_USER=root
DB_PASSWORD=password

# S3/MinIO Configuration (イベントシステム用)
S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=minioadmin
S3_SECRET_ACCESS_KEY=minioadmin
S3_BUCKET=federation-bucket
```

### 3. 開発環境の起動

#### オプション1: Docker Compose (推奨)

```bash
# 全サービス起動 (MySQL + 各サブグラフ + Gateway)
docker-compose up -d

# ログ確認
docker-compose logs -f
```

#### オプション2: ローカル開発

```bash
# MySQL のみ Docker で起動
docker-compose up mysql -d

# サブグラフを個別に起動
pnpm exec nx run @federation/users:dev      # http://localhost:4001/graphql
pnpm exec nx run @federation/posts:dev     # http://localhost:4002/graphql
pnpm exec nx run @federation/authz:dev     # http://localhost:4003/graphql

# Gateway 起動
pnpm exec nx run @federation/gateway:dev    # http://localhost:4000/graphql

# Frontend 起動
pnpm exec nx run @federation/web:dev       # http://localhost:5173
```

### 4. 動作確認

- **Gateway**: http://localhost:4000/graphql (Apollo Studio アクセス可能)
- **Users Subgraph**: http://localhost:4001/graphql
- **Posts Subgraph**: http://localhost:4002/graphql
- **Authz Subgraph**: http://localhost:4003/graphql
- **Events Subgraph**: http://localhost:4004/graphql
- **Expenses Subgraph**: http://localhost:4005/graphql
- **Albums Subgraph**: http://localhost:4006/graphql
- **Messages Subgraph**: http://localhost:4007/graphql
- **Frontend**: http://localhost:5173

## 🛠️ 開発ワークフロー

### 新しいサブグラフの追加

```bash
# 例: inventory サブグラフを追加
pnpm exec nx g @federation/nx-federation:subgraph inventory --port=4010

# DB migration 付きで追加
pnpm exec nx g @federation/nx-federation:subgraph inventory --port=4010 --withDb
```

### Schema 更新時の手順

1. **サブグラフの変更**
   - NestJS resolver/type を更新
   - サブグラフを再起動

2. **Supergraph の再生成**
   ```bash
   pnpm exec nx run @federation/compose-supergraph:compose
   ```

3. **Frontend 型生成**
   ```bash
   pnpm exec nx run @federation/web:generate
   ```

### 認証・認可

- リバースプロキシが `x-forwarded-user` ヘッダーを付与
- Gateway が authz サブグラフに問い合わせて roles を解決
- サブグラフは `x-auth-user`, `x-auth-roles` ヘッダーで認可を実施

## 📁 プロジェクト構造

```
.
├── apps/
│   ├── gateway/           # Hive Gateway
│   ├── subgraphs/
│   │   ├── users/         # ユーザー管理サブグラフ
│   │   ├── posts/         # 投稿管理サブグラフ
│   │   ├── authz/         # 認可サブグラフ
│   │   ├── events/        # イベント管理サブグラフ
│   │   ├── expenses/      # 経費精算サブグラフ
│   │   ├── albums/        # アルバム・写真管理サブグラフ
│   │   └── messages/      # テキストSNSサブグラフ（チャンネル・メッセージ）
│   └── web/               # SvelteKit フロントエンド
├── libs/
│   ├── auth/              # 認証・認可ライブラリ
│   ├── dataloaders/       # DataLoader ユーティリティ
│   ├── db/                # データベース接続・マイグレーション
│   ├── graphql/           # GraphQL 共通ユーティリティ
│   ├── s3/                # S3/MinIO 統合ライブラリ
│   └── image-processing/  # 画像処理ライブラリ（EXIF・Geohash）
├── supergraph/            # Federation 設定・合成スキーマ
├── tools/                 # Nx プラグイン・ジェネレーター
└── docker-compose.yml     # 開発環境設定
```

## 🔧 主要コマンド

```bash
# プロジェクト一覧確認
pnpm exec nx show projects

# ビルド
pnpm build

# テスト
pnpm test

# リンター
pnpm lint

# フォーマット
pnpm format
```

## 🔍 トラブルシューティング

### Nx が DB エラーを出す場合 (WSLなど)

```bash
# Nx キャッシュクリア
rm -f .nx/workspace-data/*.db*

# Daemon 無効化して実行
NX_DAEMON=false pnpm exec nx <command>
```

### データベース接続エラー

```bash
# MySQL コンテナ再起動
docker-compose restart mysql

# マイグレーション実行 (users サブグラフ)
pnpm exec nx run @federation/users:migrate
```

## 📚 関連ドキュメント

- [設計ドキュメント](./01-design.md)
- [開発ワークフロー](./03-developer-workflow.md)
- [テキストSNS実装計画](./docs/03-text-sns-implementation-plan.md)
- [実装レビューレポート](./issue/text-sns-implementation-review.md)
- [認証チェックリスト](./review/auth-checklist.md)

## 📝 コミット情報

この README はコミット `d628287` 時点のプロジェクト状態を反映しています。
テキストSNS機能（Slack風チャンネル・スレッド）の実装完了。

```bash
git checkout d628287
```

---

**技術スタック詳細:**
- **Backend**: NestJS, Apollo Federation 2, GraphQL
- **Frontend**: SvelteKit, Houdini, TypeScript
- **Database**: MySQL, Kysely
- **Storage**: MinIO (S3互換), Sharp (画像処理・EXIF GPS削除・サムネイル生成)
- **Infrastructure**: Docker, Nx, pnpm
- **Gateway**: @graphql-hive/gateway



