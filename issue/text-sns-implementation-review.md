# Issue: テキストSNS機能の実装レビュー指摘事項

## Status
Pending (Review findings identified, implementation fixes required)

## Problem
大規模な変更として追加された `messages` サブグラフおよび `image-processing` ライブラリの実装において、設計ドキュメント (`docs/03-text-sns-implementation-plan.md`) との不一致や、既存アーキテクチャへの準拠不足、および未実装箇所が多数発見された。

## Context
- Subgraph: `apps/subgraphs/messages`
- Library: `libs/image-processing`
- Specification: `docs/03-text-sns-implementation-plan.md`

## Findings / Tasks

### 1. 実装の不備 (Critical)
- [ ] **image-processing の正常化**: `libs/image-processing/src/resize.ts` が現在 Mock 状態であり、`sharp` を使用した実際のサムネイル生成および MIME タイプ検知が機能していない。
- [ ] **Messages Service の未実装箇所**:
    - [ ] `messages` クエリの Connection パターン (Edges/PageInfo) が Placeholder のまま。
    - [ ] 添付ファイルのアーカイブ処理 (`archiveAttachments`) において、`deletedAt` カラムへの値セットが漏れている。
    - [ ] メッセージ編集時の履歴保存 (`message_edits` への挿入) が一部不完全。
- [ ] **Channels Service の階層整合性**:
    - [ ] チャンネル名の更新時に、自身の `path` および子孫チャンネルの `path` を再計算・更新するロジックが必要。

### 2. DB / スキーマ関連 (High)
- [ ] **MySQL 関数インデックスの検証**: `uk_channels_name_parent` における `COALESCE` を用いたユニークインデックスが、現在の MySQL 8.0 環境で正しく動作するか検証が必要（仮想カラムが必要な可能性がある）。
- [ ] **リレーションの厳密化**: `findById` 等で取得したデータが GraphQL の型定義 (non-nullable) と一致しているか、サービスレイヤーでの検証が必要。

### 3. テストの不足 (Medium)
- [ ] `messages` サブグラフの主要な Mutation (postMessage, deleteMessage, createChannel) に対する単体テストの作成。
- [ ] `image-processing` における EXIF 削除と Geohash 変換の正常系・異常系テストの拡充。

### 4. その他 (Low)
- [ ] `MessageConnection` の `first/after` による実際のページネーション実装。
- [ ] 画像アップロード時のファイルサイズ制限 (20MB) やファイル形式のバリデーション強化。

## Request
上記の指摘事項を順次修正し、設計ドキュメント通りの動作および品質を確保すること。
特に画像処理の Mock 排除とチャンネル階層のパス整合性は、システムの根幹に関わるため最優先で対応が必要である。
