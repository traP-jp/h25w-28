# Phase6 実装主張レビュー（根拠: `01-design.md` のみ）

作成日: 2025-12-17

## 結論
現状の成果物は **「雛形・最小の Federation 疎通」までは到達**しています。さらにユーザー指定の前提（Phase7 以降で **DB/Docker** と **Subscriptions** を対応）を踏まえると、Phase6 の主論点は **Gateway の authz 連携（roles 解決/伝播）**と **subgraph 側の認可・スキーマ整合**に集約されます。現状はそこに未達/不確実が残るため、**phase6 完了と言い切るには追加の詰めが必要**です。

## 確認した成果物（存在）
- **サブグラフ**: `apps/subgraphs/{users,posts,authz}`
- **Gateway**: `apps/gateway/gateway.ts`
- **supergraph SDL**: `supergraph/supergraph.graphql`（`supergraph/rover.yaml` あり）
- **supergraph compose スクリプト**: `tools/compose-supergraph/package.json`（`rover supergraph compose ...`）
- **認可ライブラリ雛形**: `libs/auth`（`@RequireRoles`, `RolesGuard`, `getAuthContextFromHeaders`）
- **DB ライブラリ雛形**: `libs/db`（`createDb`, `migrateToLatest`）
- **Web**: `apps/web`（SvelteKit + Houdini、`houdini.config.js`）
- **Nx のプロジェクト認識**: `pnpm nx show projects` で `@federation/*` が列挙される（package ベースで認識されている）

## 課題点（`01-design.md` との乖離/不足）

## 前回レビュー指摘に対する「対応状況」（差分確認）
- **改善された点**
  - **Gateway**: `propagateHeaders.fromClientToSubgraphs` が追加され、`x-auth-user`/`x-auth-roles` を subgraph に渡す意図が明確化。
  - **Gateway**: roles 取得失敗時の挙動が `guest` フォールバックから **fail-closed（例外で遮断）**に変更。
  - **Gateway**: `x-forwarded-user` の簡易フォーマット検証が追加。
  - **Users subgraph**: `user` Query に `@Args('id')` が追加され、スキーマ引数の欠落が修正。
  - **Users subgraph**: `@ResolveReference` が DataLoader を経由する形に改善（N+1 対策の形が見える）。
  - **Web**: `apps/web/src/client.ts` の Houdini hooks で `x-forwarded-user` を付与（ローカルで Reverse Proxy を擬似）。

- **まだ残る/新たに見えた問題**
  - （今回のレビュー対応で概ね解消）
    - `supergraph/supergraph.graphql` は `user(id: String!): User` に追従している。
    - `apps/gateway/tsconfig.json` の `rootDir` が `.` になり、`gateway.ts` の `TS6059` が解消。
    - `@RequireRoles('user','admin')` に修正され、`TS2345` が解消。
    - `pnpm --filter ... run build` と `pnpm nx run ...:build` が通る（少なくとも TypeScript ビルドは成立）。
  - **Gateway の roles 伝播の確実性は依然不確実**:
    - `onRequest` 内で `request.headers.set(...)` をしているが、実行時に確実に反映されるかは環境依存になり得る。
    - `propagateHeaders.fromClientToSubgraphs` が参照する `request.headers` に、`onRequest` の変更が確実に載るか（hook 順序/Request の可変性）を **E2E で裏取りする必要**がある。

### A. Gateway 認証・認可連携（設計の中核）
設計根拠: `01-design.md` 9.1/9.2/9.3

- **未認証時のエラー表現が未整理（運用上の不確実性）**
  - `apps/gateway/gateway.ts` で `x-forwarded-user` 欠落時に `throw new Error(...)`。
  - GraphQL では「HTTP 401 にしない運用」もあり得るが、その場合でも **エラーの一貫性（例: `extensions.code` を `UNAUTHENTICATED` にする等）**と、クライアント/監視が判定できる形が必要。
- **`x-forwarded-user` のフォーマット検証がない**
  - 設計は「存在とフォーマットを検証」。現状は存在チェックのみ。
- **roles 取得失敗時に `guest` へフォールバック（セキュリティ/運用上の懸念）**
  - `fetchRoles()` が authz の HTTP/GraphQL エラーやネットワーク例外で `['guest']` を返します。
  - これにより「authz 障害がサイレントに権限低下として扱われる」ため、
    - 本来 5xx/拒否すべき処理が通る可能性
    - 障害検知が遅れる可能性
    が残ります（設計 17.2 は将来 TTL キャッシュ等の議論だが、現状は設計方針と整合する失敗戦略になっていない）。
- **roles の subgraph 伝播が正しいか不確実**
  - 現状は `onRequest` で `request.headers.set('x-auth-*', ...)` を試みていますが、これは「クライアント→Gateway の受信」側の処理に寄りがちで、設計 9.3 の **「Gateway→subgraph へ内部ヘッダを伝播」**として十分かは不確実です。
  - Hive Gateway には upstream fetch を加工する `onFetch` や、ヘッダ伝播のための `propagateHeaders.fromClientToSubgraphs` のような口があるため、**subgraph 向けリクエストで確実に `x-auth-*` をセットできる実装**に整理する必要があります。

### B. Subgraph 側の認可（roles guard）
設計根拠: `01-design.md` 9.3

- **Users サブグラフのみ `RolesGuard` 使用例がある**
  - `apps/subgraphs/users/src/user.resolver.ts` の `adminOnlyHello` のみ。
  - posts 側は認可ルールが未実装（設計は「各 subgraph は roles に基づき認可」）。
- **Users の `user` Query 引数は修正されたが、supergraph が追従していない（生成物不整合）**
  - コードは `@Args('id')` を追加済み。
  - しかし `supergraph/supergraph.graphql` では依然 `user: User`（引数なし）で、合成/生成物更新が追従していない。

### C. Phase7（Infrastructure）以降で対応する項目（本レビューではブロッカー扱いしない）
ユーザー指定により以下は Phase7 以降で対応する前提とし、Phase6 の未達判定からは除外する。

- **DB / Docker（`01-design.md` 11, 15）**: docker-compose.yml の作成とリアル DB 接続
- **Subscriptions（`01-design.md` 10）**: infra（Redis/Callback 等）整備後に実装

### E. DataLoader（N+1 対策）が未実装
設計根拠: `01-design.md` 12

- `libs/dataloaders` はあるが、subgraph 側で `_noop` ローダーのみ。
- users/posts の基本ローダー（UserById, PostsByUserId など）がありません。

### F. Web（SvelteKit + Houdini）の「運用形」不足
設計根拠: `01-design.md` 13

- Houdini は導入済みで、`schemaPath` は `supergraph/supergraph.graphql` を参照しており方針に合致。
- ただし **実リクエストで `x-forwarded-user` を付与する実装が見当たりません**（Reverse Proxy がいないローカル前提だと疎通しない可能性）。
- 「query/mutation/subscription を1本通す」という縦切り要件（`01-design.md` 4, 18）のうち、subscription は Phase7 以降対応前提。Phase6 としては **query/mutation が設計通りに疎通できるか**（必要なら `x-forwarded-user` の付与手段を含む）を詰める必要がある。

### G. Nx + pnpm モノレポとしての再現性が弱い
設計根拠: `01-design.md` 7, 14

- `pnpm nx show projects` では `@federation/*` が認識されるため、「Nx が全く効かない」状態ではない。
- CI（workflow 定義）も未確認で、設計 14 の「CI で compose → houdini generate の順」も再現性が不足。

## 追加で確認すべき（レビュー観点）
- Gateway から subgraph に **実際に `x-auth-user`/`x-auth-roles` が到達しているか**（curl 等で検証）
- `x-forwarded-user` 欠落時に **未認証エラーとして判定可能な形（例: `extensions.code`）**で返っているか
- authz 障害時の **失敗戦略（拒否/5xx/フォールバック）**を設計意図に合わせる

