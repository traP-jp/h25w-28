# レビュー課題メモ（チェックリスト付き）

※全体の到達度/設計差分レビューは `review/phase6-review.md` を参照。このファイルは主に「認可まわりの実装チェック」を追跡するメモ。

## 認可まわり（デコレータ方式に変更）
Nestの Reflector + `@RequireRoles` を前提に設計を更新済み。実装側のやるべきこと:
- [ ] Gateway で `x-forwarded-user` を検証し、authz サブグラフ経由で roles を取得して `x-auth-user` / `x-auth-roles` を subgraph に付与する。
- [ ] サブグラフのリクエストコンテキストに `auth: { userId, roles }` を注入する処理を統一する（例: GraphQL context factory）。
- [ ] libs/auth に `getAuthContextFromHeaders`（ヘッダ → AuthContext 変換）を明示し、Resolver から使えるようにする。
- [ ] `@RequireRoles(...)` デコレータと Reflector を使う `RolesGuard` を各 Resolver に組み込み、メタデータ方式でロールチェックを行う。
- [ ] ロール未設定・未許可時のエラー挙動（GraphQL error / `extensions.code` など）を E2E で確認する。
- [ ] 手順書・サンプルコードをデコレータ方式に揃える（Phase3 以降の雛形も更新）。

### 差分メモ（レビュー対応後の状況）
- [x] Gateway に `propagateHeaders.fromClientToSubgraphs` が入り、`x-auth-*` 伝播の形は用意された
- [ ] ただし `onRequest` でセットした `x-auth-*` が確実に subgraph へ届くかは E2E で裏取りが必要
- [ ] posts 側の `@RequireRoles(['user','admin'])` が型エラーになっており、デコレータの想定（例: `@RequireRoles('user','admin')`）に合わせて直す必要がある

## DB ライブラリ（Kysely / migrator）
`libs/db` に `createDb` / `migrateToLatest` は存在するが、設計の「運用できる形（MySQL + migration 実行 + subgraph で利用）」までは未達。
- ※ユーザー指定により、docker-compose とリアル DB 接続は Phase7 以降で対応
- [ ] users/posts のどちらかで `libs/db` を使って実 DB アクセスする（mock 配列を卒業）
- [ ] migrations の配置規約と実行コマンドを用意し、ローカルで `migrateToLatest` が通ることを確認
- [ ] docker-compose（MySQL 含む）で再現可能にする

## Nx（再現性）
設計は Nx + pnpm モノレポ前提だが、現状は `apps/*` が Nx project として定義されていない可能性が高い（`project.json` 等が見当たらない）。
- [ ] `apps/gateway` `apps/subgraphs/*` `apps/web` を Nx project として定義し、`nx build/test/lint` が成立する状態にする

## DB の利便性
設計方針（環境変数デフォルト/Database 型）は反映済み（`libs/db/src/index.ts`）。
- [x] `Database` 型のスケルトン
- [x] 環境変数デフォルト付き `createDb()`

## 成果物（存在するが、要件未達が残る）
gateway/subgraphs/supergraph/compose-supergraph は存在する。一方で設計要件に対して未達が残る。
- [x] apps/gateway: Hive Gateway config（`apps/gateway/gateway.ts`）
- [x] apps/subgraphs/{users,posts,authz}: Nest Federation 2 雛形（autoSchemaFile federation:2）
- [x] tools/compose-supergraph: rover compose スクリプト（`tools/compose-supergraph`）
- [ ] docker-compose.yml: mysql + サブグラフ + gateway + web（設計 15）

## 動作確認手順の欠落
E2E 疎通手順（起動順、ヘッダ付き curl 例、posts→users federation 参照テストなど）が未整備。
- [ ] Phase7 相当の起動・疎通手順を docs に追加し、実際に通ることを確認。
- [ ] `x-forwarded-user` なしで未認証エラーになること、ありで正常応答することを確認（HTTP 401 に固定しない方針なら、その前提で記録）。

