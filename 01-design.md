# Design Doc: GraphQL Federation Monorepo（NestJS + Hive Gateway + SvelteKit + Houdini）

## 0. サマリ（忙しい人向け）

* GraphQL Federation 2 を前提に、**サブグラフは NestJS（code-first）**で実装する。
* Gateway は **Hive Gateway** を採用し、**CI で合成した supergraph SDL をローカルファイルとして参照**して起動する。
* 認証はインフラ側 reverse proxy が付与する **`x-forwarded-user`** を起点にし、**Gateway で RBAC（Federation 内の authz サブグラフ）に問い合わせて roles を解決**する。サブグラフは **認可のみ**を実施する。
* Subscriptions は「クライアント→Gateway は WebSocket」。Gateway→subgraph は **HTTP Callback を本命**とし（将来のスケール前提）、必要に応じて SSE を代替案とする。Hive Gateway は federated subscriptions と複数 transport をサポートする。 
* フロントの型生成は、**Houdini** を採用し、supergraph schema とコード内クエリ（SvelteKit）から生成する。

---

## 1. スコープ / 非スコープ（Scope / Non-scope）

**Scope（本ドキュメントが扱うこと）**

* Nx + pnpm モノレポ構成（apps/libs/tools/supergraph）
* Hive Gateway を用いた Federation 2 Gateway 設計（supergraph ファイル参照）
* テスト用サブグラフ（users / posts）の設計指針
* 認証・認可（`x-forwarded-user`、Gateway で roles 解決、サブグラフで認可）
* Subscriptions（Client↔Gateway: WS、Gateway↔Subgraph: Callback）
* DB（MySQL + Kysely）と migration（Kysely Migrator）
* フロント（SvelteKit）と Houdini による型生成・運用

**Non-scope（本ドキュメントが扱わないこと）**

* 本番のサブグラフ分割（ドメイン境界の最終確定）
* Kubernetes / Service Mesh 前提の運用最適化（今回は Docker Compose）
* RBAC の詳細仕様（ポリシー言語、階層、監査ログ等）の完全設計

※スコープ／非スコープの明示は、読者期待値の調整とレビュー効率に有効。 ([Google for Developers][2])

---

## 2. 想定読者（Audience）

* バックエンド（NestJS / GraphQL Federation / MySQL）担当
* フロントエンド（SvelteKit / GraphQL client）担当
* プラットフォーム（CI、Docker Compose、リバースプロキシ、Gateway）担当

前提知識：TypeScript、GraphQL 基礎、HTTP/WS の基礎。

---

## 3. 背景（Background）

* NestJS + SvelteKit を前提に、GraphQL を組織的にスケールさせるため Federation を採用する。
* “federation 部分”は The Guild 周辺（Hive Gateway 等）を利用し、Gateway を単体で運用できる構成にする。
* フロントは query をコード内に書きつつ型安全（DX）を高めたいため Houdini を検討し、採用する。

---

## 4. 目標（Goals）

* Federation 2 の基本形（users / posts）を **最短で動く**状態にする。
* 認証は reverse proxy 付与の `x-forwarded-user` を使い、**Gateway で roles を確定**して downstream に伝播できる。
* Subscriptions を含めた E2E の縦切り（Client↔Gateway↔Subgraph）を成立させる。
* 追加サブグラフ作成をテンプレート化し、**生成コマンド一発で雛形が揃う**。
* フロントの型生成（schema + クエリ）を CI で再現可能にする。

---

## 5. 非目標（Non-goals）

* “完璧な”ドメイン分割の確定（まず users/posts の試験運用）
* 低レイテンシ要件に最適化した subscriptions transport の最終形（まず Callback 本命で設計、必要に応じて調整）
* ABAC/属性ベースまで含む複雑な権限モデル（当面 roles: string[]）

---

## 6. 全体アーキテクチャ（High-level Architecture）

### 6.1 コンポーネント

* **Reverse Proxy（インフラ）**

  * リクエストに `x-forwarded-user` を付与（HTTP と WS upgrade 両方）
* **Hive Gateway**

  * supergraph SDL（ローカルファイル）を参照して起動
  * `x-forwarded-user` を検証
  * **authz サブグラフ**へ問い合わせて `roles: string[]` を取得
  * subgraph へ内部ヘッダ（例：`x-auth-user`, `x-auth-roles`）を伝播
  * subscriptions：Client は WS、Subgraph は Callback（本命）
* **Subgraphs（NestJS code-first Federation 2）**

  * users / posts（テスト用）
  * 認可のみ（roles チェック）
  * DB は Kysely（MySQL）、N+1 は DataLoader
* **Web（SvelteKit + Houdini）**

  * supergraph schema とコード内 query から型生成
  * Gateway endpoint に対して query/mutation/subscription

### 6.2 データフロー

**Query/Mutation**

1. Client → Reverse Proxy → Gateway（`x-forwarded-user` 付与）
2. Gateway → authz サブグラフ（roles 解決）
3. Gateway → 対象 subgraph（`x-auth-*` 伝播）
4. Subgraph：roles に基づき認可し、DB（Kysely）アクセス

**Subscription**

* Client ↔ Gateway：WebSocket
* Gateway ↔ Subgraph：HTTP Callback（本命）
  Hive Gateway は federated subscriptions と複数 transport をサポートし、WS upstream の注意も示しているため、本設計では Callback を主とする。 

---

## 7. モノレポ構成（Nx + pnpm）

```
apps/
  gateway/                 # Hive Gateway config + 起動
  subgraphs/
    users/                 # Nest subgraph
    posts/                 # Nest subgraph
  web/                     # SvelteKit + Houdini
libs/
  db/                      # Kysely (pool/dialect), migrator, shared helpers
  auth/                    # guards/policies (rolesチェック)
  dataloaders/             # DataLoader共通
  graphql/                 # scalars/error mapping など
tools/
  compose-supergraph/      # CIでsupergraph SDL生成
supergraph/
  supergraph.graphql       # CI生成物（ローカル配置）
```

---

## 8. Federation 設計（users/posts）

* Federation 2 を前提に、users を Entity（例：`@key(fields: "id")`）として定義。
* posts は user を参照する際、Entity 参照（`{ __typename: "User", id }`）を返す。
* users 側で reference 解決（`@ResolveReference()`）するパターン。

（users/posts は検証用のため、最小限の Entity/Reference を確立する。）

---

## 9. 認証・認可設計（UBAC/RBAC）

### 9.1 認証（Identification）

* Reverse Proxy が `x-forwarded-user` を付与する。
* Gateway は `x-forwarded-user` の存在とフォーマットを検証し、欠落時は 401。

### 9.2 RBAC（roles 解決）

* roles のソースは **Federation 内の authz サブグラフ**で解決する（RBAC を federation の一部として実装）。
* Gateway は authz に問い合わせ、`roles: string[]` を取得。
* 結果は短 TTL キャッシュ可能（将来検討）。

### 9.3 認可（Authorization）

* Gateway は roles を `x-auth-user`, `x-auth-roles`（内部ヘッダ）として subgraph へ伝播。
* 各 subgraph は `roles` に基づき Guard/Policy で認可する（認証はしない）。
* 認可実装は Nest のメタデータ＋デコレータ構成を採用する。`@RequireRoles(...)` デコレータで必要ロールを宣言し、`RolesGuard` が Reflector でメタデータを取得して判定する。リクエストスコープの GraphQL context に `auth: { userId, roles }` を注入する前提。

---

## 10. Subscriptions 設計（Transport）

* Client↔Gateway：WebSocket（graphql-transport-ws 想定）
* Gateway↔Subgraph：HTTP Callback（本命）

  * 理由：WS upstream はユーザーコンテキスト（roles 等）により接続が増殖し得るため。Hive Gateway のドキュメントでも upstream WS は慎重な扱いが示されている。 
* 代替案：SSE（状況により）
* 非推奨：WS upstream（PoC 限定）

---

## 11. DB / Data Access（MySQL + Kysely）

* `libs/db` に Kysely 初期化（pool/dialect/logger）とトランザクション補助を集約。
* migration は Kysely Migrator + FileMigrationProvider で統一。 ([engineering.mercari.com][3])
* 各 subgraph は repository/service 層で Kysely を使用し、resolver から直接 SQL を散らさない。

---

## 12. DataLoader（N+1 対策）

* リクエストスコープ（GraphQL request / subscription event 単位）で loader を生成。
* Kysely で `where in` 取得 → 入力順に再整列して返す。
* users/posts では「UserById」「PostsByUserId」など基本 Loader を用意して検証する。

---

## 13. フロント（SvelteKit + Houdini）と型生成

### 13.1 方針

* **supergraph SDL を schema source**にする（`supergraph/supergraph.graphql`）。
* Houdini により、SvelteKit プロジェクト内の GraphQL ドキュメント（クエリ）から型・アーティファクトを生成する。
* CI では `compose-supergraph` → `houdini generate` の順で実行し、差分を検出する。

### 13.2 得られる効果

* `.svelte` / `.ts` に書いた query から型が自動生成され、開発速度と安全性が向上。
* schema が federation 合成済みであるため、フロントは “単一 endpoint の GraphQL” として扱える。

---

## 14. CI/CD

* `compose-supergraph`（users/posts SDL → supergraph 合成 → `supergraph/supergraph.graphql` 出力）
* `web:houdini-generate`（schema + documents → 生成物更新）
* `gateway:lint/test`、`subgraphs:*:test`、`migrate`（必要に応じて）

---

## 15. ローカル開発（Docker Compose）

* MySQL
* users subgraph
* posts subgraph
* authz subgraph（roles 解決用）
* Hive Gateway
* web（SvelteKit dev server）

---

## 16. 代替案（Alternatives Considered）

* フロント型生成を GraphQL Code Generator（`.graphql` 集約）で行う案

  * 安定するが、今回重視する「コード内 query の DX」を優先して Houdini 採用。
* Gateway↔Subgraph の subscriptions を WebSocket にする案

  * upstream 接続増殖・運用負荷のリスクがあるため、本設計では Callback を本命とする。 

---

## 17. リスクと対策（Risks / Mitigations）

1. **Subscriptions の運用複雑性**

   * 対策：Gateway↔Subgraph を Callback 本命に固定し、運用単純化。
2. **RBAC の可用性が全体に影響**

   * 対策：Gateway 側に TTL キャッシュ、フォールバック設計（将来）。
3. **supergraph 更新とフロント生成物の不整合**

   * 対策：CI で compose → generate を必ず直列実行し、差分検出。

---

## 18. ロールアウト計画（Rollout Plan）

1. users/posts/authz の 3 サブグラフを最小実装で起動
2. CI で supergraph 生成（ローカル配置）を確立
3. Gateway で `x-forwarded-user` 検証 → authz 問い合わせ → `x-auth-*` 伝播
4. フロントで Houdini 型生成 → query/mutation → subscription を1本通す
5. Nx Generator（新規サブグラフ雛形）を追加し、チーム運用に載せる




[1]: https://offers.jp/media/event-report/a_3293?utm_source=chatgpt.com "[メルカリ 小笠原氏]新Teamで始めたDesignDoc運用と定着化 ..."
[2]: https://developers.google.com/tech-writing/one/documents "Documents  |  Technical Writing  |  Google for Developers"
[3]: https://engineering.mercari.com/en/blog/entry/20201130-writing-good-design-documents/?utm_source=chatgpt.com "Writing Good Design Documents"
