# Text SNS 実装レビュー - 不足・問題点まとめ

> **✅ Status: FIXED** - All 12 issues have been addressed. See [walkthrough.md](file:///home/kaitoyama/.gemini/antigravity/brain/bda207fb-5071-4dcd-84c4-252c59d18ba4/walkthrough.md) for details.

## 概要

[03-text-sns-implementation-plan.md](../docs/03-text-sns-implementation-plan.md) の仕様に対して実装をレビューした結果、以下の不足・問題点を特定しました。

---

## 🔴 Critical（重大な不足）

### 1. Subscription 実装が完全に欠如

**仕様（Section 7.3）:**
```graphql
type Subscription {
  messagePosted(channelId: ID!): Message!
  threadReplyPosted(parentMessageId: ID!): Message!
  messageUpdated(channelId: ID!): Message!
  messageDeleted(channelId: ID!): MessageDeletedPayload!
}
```

**現状:** Subscription の実装が一切存在しません。リアルタイム通知機能が動作しません。

**対応:**
- `subscription.resolver.ts` を新規作成
- Redis PubSub または EventEmitter を使用したリアルタイム機能実装
- メッセージ投稿/更新/削除時に Publish 処理を追加

---

### 2. Channel.messages ResolveField がプレースホルダー

**場所:** `channel.resolver.ts:106-110`
```typescript
@ResolveField(() => MessageConnection)
async messages(@Parent() channel: Channel) {
    // Placeholder
    return { edges: [], pageInfo: { hasNextPage: false } };
}
```

**問題:** Channel からメッセージを取得するクエリが機能しません。

**対応:**
- `MessagesService.getMessages()` を呼び出すように実装
- `ChannelResolver` に `MessagesService` を inject する

---

### 3. searchMessages Query が未実装

**仕様（Section 7.1）:**
```graphql
searchMessages(
  query: String!
  channelId: ID
  first: Int
  after: String
): MessageConnection!
```

**現状:** `message.resolver.ts` にこの Query が存在しません。

**対応:**
- `MessagesService` に検索メソッドを追加
- SQL LIKE または Full-Text Search を使用した実装

---

### 4. threadReplies Query が未実装

**仕様（Section 7.1）:**
```graphql
threadReplies(
  parentMessageId: ID!
  first: Int
  after: String
): MessageConnection!
```

**現状:** ResolveField としては存在しますが、独立した Query としては存在しません。

**対応:**
- `message.resolver.ts` に Query として追加

---

## 🟠 High（重要な不足）

### 5. messageCount / lastActivity ResolveField が未実装

**仕様（Section 3.1）:**
```graphql
type Channel {
  messageCount: Int!      # 総メッセージ数
  lastActivity: DateTime  # 最終アクティビティ
}
```

**現状:** `entities.ts` にフィールド定義はあるが、`channel.resolver.ts` に ResolveField が存在しません。

**対応:**
- `MessagesService` でカウント・最終メッセージ日時取得メソッドを追加
- `ChannelResolver` に ResolveField を追加

---

### 6. includeArchived フィルターが未実装

**仕様（Section 7.1）:**
```graphql
channels(
  parentId: ID
  includeArchived: Boolean  # ← これ
): [Channel!]!
```

**現状:** `channel.resolver.ts:24-29`
```typescript
async channels(
    @Args('parentId', { type: () => ID, nullable: true }) parentId?: string,
    @Args('includeArchived', { nullable: true }) includeArchived?: boolean
) {
    return this.channelsService.findByParent(parentId || null);
    // includeArchived は無視されている
}
```

**対応:**
- `ChannelsService.findByParent()` に `includeArchived` パラメータを追加
- デフォルトでアーカイブ済みチャンネルを除外

---

### 7. メッセージ content の文字数バリデーションが未実装

**仕様（Section 9.2）:**
| フィールド | ルール |
|-----------|--------|
| content | 1-10000文字 |

**現状:** `messages.service.ts` の `postMessage`/`updateMessage`/`replyToThread` にバリデーションなし。

**対応:**
- 各メソッドで content の長さチェックを追加
- `class-validator` デコレータを `inputs.ts` に追加推奨

---

### 8. 添付ファイル数制限が未実装

**仕様（Section 9.2）:**
| フィールド | ルール |
|-----------|--------|
| attachments | 最大10枚 |

**現状:** `attachmentKeys` の配列長に対するバリデーションなし。

**対応:**
```typescript
if (attachmentKeys && attachmentKeys.length > 10) {
  throw new BadRequestException('Maximum 10 attachments allowed');
}
```

---

## 🟡 Medium（改善推奨）

### 9. 画像の width/height が保存されていない

**場所:** `messages.service.ts:189-199`
```typescript
await this.db.insertInto('message_attachments').values({
  // ...
  width: null,  // ← 常に null
  height: null  // ← 常に null
}).execute();
```

**仕様:** `MessageAttachment` に `width`, `height` フィールドがあり、DB カラムも存在。

**対応:**
- `processImage()` で sharp から metadata を取得
- 取得した width/height を保存

---

### 10. extractAndHashLocation のテストが不十分

**場所:** `libs/image-processing/src/image-processing.spec.ts`

**現状:** `extractAndHashLocation` のテストが存在しません（resize と exif のみ）。

**対応:**
- GPS EXIF 付きテスト画像を使用したテスト追加
- Geohash 出力の検証

---

### 11. parentMessage ResolveField が未実装

**仕様:**
```graphql
type Message {
  parentMessage: Message  # 親メッセージ（スレッド内の場合）
}
```

**現状:** `message.resolver.ts` に `parentMessage` の ResolveField がありません。

**対応:**
```typescript
@ResolveField(() => Message, { nullable: true })
async parentMessage(@Parent() message: Message) {
    const msg = message as any;
    return msg.parent_message_id ? this.messageService.findById(msg.parent_message_id) : null;
}
```

---

### 12. includeDeleted フィルターが未実装

**仕様（Section 7.1）:**
```graphql
messages(
  channelId: ID!
  first: Int
  after: String
  orderBy: MessageOrderBy
  includeDeleted: Boolean  # ← これ
): MessageConnection!
```

**現状:** パラメータが存在せず、Tombstone メッセージは常に返される。

**対応:**
- `messages` Query に `includeDeleted` 引数を追加
- デフォルトで `is_tombstone = false` のみ取得

---

## ✅ 正常に実装されている部分

| 機能 | 状態 | 備考 |
|------|------|------|
| Channel CRUD | ✅ | createChannel, updateChannel, archiveChannel, unarchiveChannel |
| Channel 階層制限（5レベル） | ✅ | depth >= 4 でエラー |
| Message CRUD | ✅ | postMessage, updateMessage, deleteMessage |
| Thread 制約（ネスト禁止） | ✅ | parent_message_id がある場合エラー |
| Tombstone 削除パターン | ✅ | 子があれば Tombstone、なければアーカイブ |
| 編集履歴保存 | ✅ | message_edits テーブルに保存 |
| 画像処理 | ✅ | EXIF 削除、サムネイル生成、Geohash 変換 |
| Owner/Admin ガード | ✅ | MessageOwnerGuard, MessageOwnerOrAdminGuard |
| Federation User 解決 | ✅ | users subgraph に `@key(fields: "username")` あり |
| DB マイグレーション | ✅ | 全テーブル・インデックス定義済み |
| ファイルサイズ制限 | ✅ | 20MB 制限 |
| Content-Type 制限 | ✅ | image/jpeg, png, webp, gif のみ |
| 再帰的 path 更新 | ✅ | updateChannel で子チャンネルの path を更新 |

---

## 優先度別対応推奨順

1. **Channel.messages ResolveField 実装** - 基本機能が動作しないため最優先
2. **messageCount / lastActivity 実装** - UI 表示に必要
3. **Subscription 実装** - リアルタイム機能の実現
4. **includeArchived / includeDeleted フィルター** - Query の完全性
5. **searchMessages / threadReplies Query** - API 完全性
6. **バリデーション追加** - content 長、attachments 数
7. **width/height 保存** - 画像表示の最適化
8. **テスト追加** - extractAndHashLocation
