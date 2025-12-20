# Design Doc: テキストSNS機能（Slack風チャンネル・スレッド）

## 0. サマリ

既存の GraphQL Federation モノレポに **Slack 風テキストSNSコア機能** を追加する：

1. **チャンネル（Channel）**: 最大5階層のネストを持つ構造化された会話空間
2. **メッセージ（Message）**: テキストと画像を含む投稿
3. **スレッド（Thread）**: メッセージへの返信機能（スレッド内ではスレッド作成不可）
4. **位置情報処理**: 画像のGeoタグを削除し、Geohash 7桁で保存
5. **権限制御**: 本人のみが編集・削除可能

---

## 1. スコープ / 非スコープ

### Scope（対象）

- チャンネルの階層構造設計（最大5レベル）
- チャンネル内でのテキスト・画像メッセージ投稿
- メッセージへのスレッド作成（1レベルのみ）
- 画像アップロード時のEXIF Geoタグ削除
- 位置情報のGeohash 7桁変換・保存
- 投稿者本人のみによる編集・削除権限

### Non-scope（対象外）

- リアクション/絵文字機能（将来拡張）
- メンション機能（将来拡張）
- ファイル添付（画像以外）
- チャンネルのアクセス権限管理（パブリック/プライベート制御）詳細設計
- プッシュ通知
- 検索機能の最適化（Elasticsearch等）

---

## 2. 背景

本システムのコア機能として、Slack のようなテキストSNS機能を追加する。既存の Event/Album/Expense サブグラフと同様のパターンで、新たに `messages` サブグラフを追加する。

重要な要件：
- チャンネルの階層性（組織構造、プロジェクト構造等を反映可能）
- スレッドはフラット（ネストしない）で、議論の深掘りを可能にする
- 画像投稿時のプライバシー保護（位置情報の抽象化）

---

## 3. エンティティ設計

### 3.1 Channel（チャンネル）

```graphql
"""
チャンネル - 最大5階層のネスト可能な会話空間
"""
type Channel @key(fields: "id") {
  id: ID!
  name: String!                        # チャンネル名（同一階層で一意）
  description: String
  
  # 階層構造
  parentChannel: Channel               # 親チャンネル（nullable = ルート）
  depth: Int!                          # 現在の深さ（0-4）
  path: String!                        # 階層パス ("root/sub1/sub2")
  
  # 子チャンネル
  childChannels: [Channel!]!           # 直下の子チャンネル
  
  # メッセージ
  messages(
    first: Int
    after: String
    orderBy: MessageOrderBy
  ): MessageConnection!
  
  # メタデータ
  messageCount: Int!                   # 総メッセージ数
  lastActivity: DateTime               # 最終アクティビティ
  
  createdBy: User!
  createdAt: DateTime!
  updatedAt: DateTime!
  
  # アーカイブ
  isArchived: Boolean!
  archivedAt: DateTime
}

enum MessageOrderBy {
  CREATED_AT_ASC
  CREATED_AT_DESC
}
```

> [!IMPORTANT]
> チャンネル階層は最大5レベル（depth: 0〜4）に制限。
> これを超えるネストは Mutation でエラーを返す。

**階層構造の例：**
```
general (depth: 0)
├── engineering (depth: 1)
│   ├── backend (depth: 2)
│   │   ├── api-design (depth: 3)
│   │   │   └── graphql-spec (depth: 4)  ← 最大深度
│   │   └── database (depth: 3)
│   └── frontend (depth: 2)
└── marketing (depth: 1)
```

---

### 3.2 Message（メッセージ）

```graphql
"""
メッセージ - チャンネル内の投稿
"""
type Message @key(fields: "id") {
  id: ID!
  channel: Channel!
  
  # コンテンツ
  content: String!                     # テキスト本文（Markdown対応）
  attachments: [MessageAttachment!]!   # 画像添付
  
  # スレッド
  parentMessage: Message               # 親メッセージ（スレッド内の場合）
  isThreadRoot: Boolean!               # スレッドのルートか
  threadReplies: [Message!]!           # スレッド内返信一覧
  threadReplyCount: Int!               # スレッド返信数
  
  # 投稿者
  author: User!
  
  # 編集
  isEdited: Boolean!
  editedAt: DateTime
  editHistory: [MessageEdit!]!         # 編集履歴
  
  createdAt: DateTime!
  updatedAt: DateTime!
  
  # 状態フラグ
  isTombstone: Boolean!                # スレッド親の削除状態など
}

"""
メッセージの添付ファイル（画像）
"""
type MessageAttachment {
  id: ID!
  message: Message!
  
  # 画像情報
  imageKey: String!                    # S3 オブジェクトキー
  imageUrl: String!                    # Presigned URL
  thumbnailKey: String!
  thumbnailUrl: String!
  
  # 画像メタデータ
  width: Int
  height: Int
  mimeType: String!
  fileSize: Int!                       # バイト数
  
  # 位置情報（プライバシー保護済み）
  geohash: String                      # 7桁 Geohash（nullable）
  
  uploadedAt: DateTime!
}

"""
メッセージ編集履歴
"""
type MessageEdit {
  id: ID!
  message: Message!
  previousContent: String!
  editedAt: DateTime!
}
```

> [!WARNING]
> **スレッドのルール**
> - `parentMessage` が null のメッセージのみスレッドを作成可能
> - スレッド内のメッセージ（`parentMessage` が存在）はさらにスレッドを作成不可
> - この制約は Mutation レイヤーで厳格にバリデーション

---

### 3.3 削除アーカイブ設計（Hybrid Tombstone Pattern）

> [!IMPORTANT]
> **スレッド整合性を維持するため、「リーフ（末端）はアーカイブ移動」「スレッド親は墓石（Tombstone）化」のハイブリッド方式を採用**

1. **リーフメッセージ（返信がない投稿）**
   - 即座に `deleted_messages` アーカイブテーブルへ移動し、`messages` から物理削除。

2. **スレッドルート（返信がある投稿）**
   - **Tombstone（墓石）化**: レコードは `messages` に残す。
   - `content` を「このメッセージは削除されました」等のプレースホルダーに置換。
   - `is_tombstone: true` フラグを立てる。
   - スレッド構造（`id`）を維持し、子メッセージのFK制約を守る。

```mermaid
flowchart TD
    A[deleteMessage] --> B{スレッド返信あり?}
    B -->|No (Leaf)| C[deleted_messagesへ移動<br/>(物理削除)]
    B -->|Yes (Root)| D[Tombstone化<br/>(論理削除)]
    D --> E[content削除<br/>is_tombstone=true]
```

---

### 3.4 位置情報処理

```mermaid
flowchart LR
    A[画像アップロード] --> B{EXIF GPS タグあり?}
    B -->|Yes| C[GPS座標を抽出]
    B -->|No| D[geohash = null]
    C --> E[Geohash 7桁に変換]
    E --> F[EXIFからGPS情報を削除]
    F --> G[クリーンな画像を保存]
    D --> G
```

**Geohash 7桁の精度：**
- 約153m × 153m の領域を表現
- 例: `xn77h3q` (東京駅付近)
- プライバシーを保ちつつ、大まかな位置情報を保持

**実装方針：**
```typescript
// libs/image-processing/src/geo.ts
import ngeohash from 'ngeohash';
import ExifReader from 'exifreader';

export function extractAndHashLocation(buffer: Buffer): string | null {
  const tags = ExifReader.load(buffer);
  const lat = tags.GPSLatitude?.description;
  const lng = tags.GPSLongitude?.description;
  
  if (lat && lng) {
    return ngeohash.encode(parseFloat(lat), parseFloat(lng), 7);
  }
  return null;
}

export async function stripGeoTags(buffer: Buffer): Promise<Buffer> {
  // sharp または piexifjs で EXIF GPS データを削除
}
```

---

## 4. 権限設計（Federation準拠）

### 4.1 既存の認可パターンとの整合性

本設計は既存の Federation 認可パターンに準拠する：

```mermaid
sequenceDiagram
    participant Client
    participant Gateway
    participant Authz as authz subgraph
    participant Messages as messages subgraph

    Client->>Gateway: Request with x-forwarded-user
    Gateway->>Authz: roles(userId) query
    Authz-->>Gateway: ["user", "admin", ...]
    Gateway->>Messages: Request with x-auth-user, x-auth-roles
    Messages->>Messages: getAuthContextFromHeaders()
    Note over Messages: context.auth.userId で本人確認
    Messages-->>Client: Response
```

**既存パターン（`libs/auth`）との整合：**
- `x-auth-user` ヘッダーから `AuthContext.userId` を取得
- `x-auth-roles` ヘッダーから `AuthContext.roles` を取得
- `RolesGuard` + `@RequireRoles()` デコレータでロールベース認可
- リソースオーナーチェックは `context.auth.userId` との比較

### 4.2 権限マトリックス

| 操作 | 必要な権限 |
|-----|----------|
| チャンネル作成（ルート） | authenticated + `channel:create` |
| チャンネル作成（子） | authenticated + 親チャンネルへのアクセス権 |
| チャンネル編集 | チャンネル作成者 or admin |
| チャンネル削除 | チャンネル作成者 or admin |
| メッセージ投稿 | authenticated + チャンネルへのアクセス権 |
| **メッセージ編集** | **投稿者本人のみ** |
| **メッセージ削除** | **投稿者本人のみ** or admin |
| スレッド返信 | authenticated + チャンネルへのアクセス権 |
| 添付画像閲覧 | チャンネルへのアクセス権 |

### 4.2 User Identity（ユーザー識別）

> [!NOTE]
> `x-auth-user` ヘッダーは **Username** (String) である。

1. **Messages サブグラフ**
   - `author_id` カラムには `username` をそのまま保存する。
   - Federation 用に `User` エンティティを返す際は `{ __typename: "User", username: this.author_id }` を返す。

2. **Users サブグラフ（要改修）**
   - `User` エンティティに `@key(fields: "username")` を追加し、username による解決を可能にする必要がある。

### 4.3 認可実装（Federation準拠）

```typescript
// apps/subgraphs/messages/src/guards/message-owner.guard.ts
import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthContext } from '@federation/auth';

@Injectable()
export class MessageOwnerGuard implements CanActivate {
  constructor(private messageService: MessageService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const gqlContext = GqlExecutionContext.create(context);
    
    // 既存パターン: context.auth から userId を取得
    const { auth } = gqlContext.getContext<{ auth: AuthContext }>();
    const { id } = gqlContext.getArgs();
    
    const message = await this.messageService.findById(id);
    if (!message) {
      throw new ForbiddenException('Message not found');
    }
    
    // 本人確認: x-auth-user ヘッダーから取得した userId と比較
    if (message.authorId !== auth.userId) {
      // admin ロールは削除のみ許可（別ガードで処理）
      throw new ForbiddenException('Only the author can modify this message');
    }
    
    return true;
  }
}
```

**Resolver での使用例：**
```typescript
// apps/subgraphs/messages/src/message.resolver.ts
@Resolver(() => Message)
@UseGuards(RolesGuard)
export class MessageResolver {
  @Mutation(() => Message)
  @RequireRoles('user', 'admin')  // 最低限の認証
  @UseGuards(MessageOwnerGuard)   // 本人確認
  async updateMessage(
    @Args('id') id: string,
    @Args('input') input: UpdateMessageInput,
    @Context() context: { auth: AuthContext; db: Kysely<MessagesDatabase> }
  ): Promise<Message> {
    // MessageOwnerGuard が通過した時点で本人確認済み
    return this.messageService.update(id, input, context.auth.userId);
  }

  @Mutation(() => Boolean)
  @RequireRoles('user', 'admin')
  @UseGuards(MessageOwnerOrAdminGuard)  // 本人 or admin
  async deleteMessage(
    @Args('id') id: string,
    @Context() context: { auth: AuthContext; db: Kysely<MessagesDatabase> }
  ): Promise<boolean> {
    return this.messageService.delete(id, context.auth.userId);
  }
}
```

---

## 5. サブグラフ構成

```
apps/subgraphs/
├── users/          # [既存] User, Group
├── events/         # [既存] Event
├── albums/         # [既存] Album, Photo
├── expenses/       # [既存] Expense
├── authz/          # [既存] roles
└── messages/       # [新規] Channel, Message, MessageAttachment
```

### Entity 所有権

| Entity | Primary Subgraph | Reference Subgraphs |
|--------|-----------------|---------------------|
| User | users | messages |
| Channel | messages | - |
| Message | messages | - |
| MessageAttachment | messages | - |

---

## 6. DB スキーマ設計

### 6.1 テーブル定義

```typescript
// apps/subgraphs/messages/src/db/types.ts

// メインテーブル（アクティブデータのみ）
export interface ChannelsTable {
  id: string;
  name: string;
  description: string | null;
  parent_id: string | null;
  depth: number;
  path: string;
  created_by_id: string;
  created_at: Date;
  updated_at: Date;
}

export interface MessagesTable {
  id: string;
  channel_id: string;
  parent_message_id: string | null;  // スレッドの親
  author_id: string;                 // username
  content: string;
  is_edited: boolean;
  is_tombstone: boolean;             // Tombstoneフラグ
  edited_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface MessageAttachmentsTable {
  id: string;
  message_id: string;
  image_key: string;
  thumbnail_key: string;
  width: number | null;
  height: number | null;
  mime_type: string;
  file_size: number;
  geohash: string | null;           // 7桁 Geohash
  uploaded_at: Date;
}

// アーカイブテーブル（削除データを保管）
export interface DeletedMessagesTable {
  id: string;                        // 元のメッセージID
  channel_id: string;
  parent_message_id: string | null;
  author_id: string;
  content: string;
  was_edited: boolean;
  created_at: Date;
  deleted_at: Date;                  // 削除日時
  deleted_by_id: string;             // 削除実行者（本人 or admin）
}

export interface DeletedMessageAttachmentsTable {
  id: string;
  message_id: string;
  image_key: string;
  thumbnail_key: string;
  geohash: string | null;
  deleted_at: Date;
}

export interface ArchivedChannelsTable {
  id: string;
  name: string;
  description: string | null;
  parent_id: string | null;
  depth: number;
  path: string;
  created_by_id: string;
  created_at: Date;
  archived_at: Date;                 // アーカイブ日時
  archived_by_id: string;            // アーカイブ実行者
}

export interface MessageEditsTable {
  id: string;
  message_id: string;
  previous_content: string;
  edited_at: Date;
}
```

### 6.2 インデックス設計

```sql
-- チャンネル（アクティブ）
CREATE INDEX idx_channels_parent ON channels(parent_id);
CREATE INDEX idx_channels_path ON channels(path);
CREATE INDEX idx_channels_depth ON channels(depth);
CREATE UNIQUE INDEX uk_channels_name_parent ON channels(name, COALESCE(parent_id, ''));

-- メッセージ（アクティブ） - is_deleted フィルタ不要でシンプル
CREATE INDEX idx_messages_channel ON messages(channel_id, created_at DESC);
CREATE INDEX idx_messages_author ON messages(author_id, created_at DESC);
CREATE INDEX idx_messages_parent ON messages(parent_message_id);
CREATE INDEX idx_messages_channel_root ON messages(channel_id) 
  WHERE parent_message_id IS NULL;

-- 添付ファイル
CREATE INDEX idx_attachments_message ON message_attachments(message_id);
CREATE INDEX idx_attachments_geohash ON message_attachments(geohash) 
  WHERE geohash IS NOT NULL;

-- アーカイブテーブル（削除データ参照用、頻度は低い想定）
CREATE INDEX idx_deleted_messages_channel ON deleted_messages(channel_id);
CREATE INDEX idx_deleted_messages_date ON deleted_messages(deleted_at DESC);
CREATE INDEX idx_archived_channels_date ON archived_channels(archived_at DESC);
```

### 6.3 削除処理の実装

```typescript
// apps/subgraphs/messages/src/services/message.service.ts
import { withTx } from '@federation/db';

async deleteMessage(
  id: string, 
  deletedById: string
): Promise<boolean> {
  return withTx(this.db, async (trx) => {
    // 1. メッセージを取得
    const message = await trx
      .selectFrom('messages')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    
    if (!message) return false;

    // 2. スレッド返信（子メッセージ）の存在確認
    const replyCount = await trx
      .selectFrom('messages')
      .select(trx.fn.count('id').as('count'))
      .where('parent_message_id', '=', id)
      .executeTakeFirst();
      
    const hasChildren = Number(replyCount?.count ?? 0) > 0;
    
    if (hasChildren) {
      // Pattern A: Tombstone化（子がいる場合）
      await trx
        .updateTable('messages')
        .set({
          content: '',
          is_tombstone: true,
          // author_id は保持するか、system userにするかは要件次第（今回は保持）
        })
        .where('id', '=', id)
        .execute();
        
      // 添付ファイルは削除（物理削除と同様）
      await this.archiveAttachments(trx, id);
      
      return true;
    } 
    
    // Pattern B: アーカイブ移動（子がない場合）
    
    // 削除テーブルへコピー
    await trx
      .insertInto('deleted_messages')
      .values({
        ...message, // 実際は全カラムマッピングが必要
        deleted_at: new Date(),
        deleted_by_id: deletedById,
      })
      .execute();
    
    // 添付ファイルアーカイブ
    await this.archiveAttachments(trx, id);
    
    // 元テーブルから削除
    await trx
      .deleteFrom('messages')
      .where('id', '=', id)
      .execute();
    
    return true;
  });
}
```

---

## 7. API設計（GraphQL）

### 7.1 Query

```graphql
type Query {
  # チャンネル
  channel(id: ID!): Channel
  channels(
    parentId: ID            # null = ルートチャンネル
    includeArchived: Boolean
  ): [Channel!]!
  channelByPath(path: String!): Channel
  
  # メッセージ
  message(id: ID!): Message
  messages(
    channelId: ID!
    first: Int
    after: String
    orderBy: MessageOrderBy
    includeDeleted: Boolean
  ): MessageConnection!
  
  # スレッド
  threadReplies(
    parentMessageId: ID!
    first: Int
    after: String
  ): MessageConnection!
  
  # 検索
  searchMessages(
    query: String!
    channelId: ID
    first: Int
    after: String
  ): MessageConnection!
}
```

### 7.2 Mutation

```graphql
type Mutation {
  # チャンネル
  createChannel(input: CreateChannelInput!): Channel!
  updateChannel(id: ID!, input: UpdateChannelInput!): Channel!
  # deleteChannel は廃止（チャンネルはアーカイブのみ可能）
  archiveChannel(id: ID!): Channel!
  unarchiveChannel(id: ID!): Channel!
  
  # メッセージ
  postMessage(input: PostMessageInput!): Message!
  updateMessage(id: ID!, input: UpdateMessageInput!): Message!
  deleteMessage(id: ID!): Boolean!
  
  # スレッド
  replyToThread(input: ReplyToThreadInput!): Message!
  
  # 添付ファイル
  generateMessageAttachmentUploadUrl(
    input: AttachmentUploadInput!
  ): AttachmentUploadPayload!
}

input CreateChannelInput {
  name: String!
  description: String
  parentId: ID                        # null = ルートチャンネル
}

input UpdateChannelInput {
  name: String
  description: String
}

input PostMessageInput {
  channelId: ID!
  content: String!
  attachmentKeys: [String!]           # アップロード済み画像のキー
}

input UpdateMessageInput {
  content: String!
}

input ReplyToThreadInput {
  parentMessageId: ID!                # スレッドのルートメッセージ
  content: String!
  attachmentKeys: [String!]
}

input AttachmentUploadInput {
  filename: String!
  contentType: String!                # image/jpeg, image/png, image/webp, image/gif
}

type AttachmentUploadPayload {
  uploadUrl: String!
  objectKey: String!
}
```

### 7.3 Subscription

```graphql
type Subscription {
  # チャンネル内の新規メッセージ
  messagePosted(channelId: ID!): Message!
  
  # スレッド内の新規返信
  threadReplyPosted(parentMessageId: ID!): Message!
  
  # メッセージの更新
  messageUpdated(channelId: ID!): Message!
  
  # メッセージの削除
  messageDeleted(channelId: ID!): MessageDeletedPayload!
}

type MessageDeletedPayload {
  id: ID!
  channelId: ID!
  parentMessageId: ID
}
```

---

## 8. 画像処理フロー

### 8.1 アップロードフロー

```mermaid
sequenceDiagram
    participant Client
    participant Gateway
    participant Messages as messages subgraph
    participant S3 as MinIO/S3
    participant ImageProc as Image Processor

    Client->>Gateway: generateMessageAttachmentUploadUrl
    Gateway->>Messages: Forward mutation
    Messages-->>Client: uploadUrl, objectKey
    
    Client->>S3: PUT (画像アップロード)
    S3-->>Client: 200 OK
    
    Client->>Gateway: postMessage(attachmentKeys: [...])
    Gateway->>Messages: Forward mutation
    
    Messages->>S3: 画像取得
    S3-->>Messages: 画像データ
    
    Messages->>ImageProc: processImage(buffer)
    Note over ImageProc: 1. EXIF GPS 抽出 → Geohash 7桁<br/>2. EXIF GPS 削除<br/>3. サムネイル生成
    ImageProc-->>Messages: { cleanImage, thumbnail, geohash }
    
    Messages->>S3: クリーン画像 & サムネイル保存
    Messages->>Messages: DBにメタデータ保存
    Messages-->>Client: Message with attachments
```

### 8.2 ライブラリ構成

```
libs/
├── s3/                    # [既存] S3クライアント
└── image-processing/      # [新規]
    ├── src/
    │   ├── index.ts
    │   ├── geo.ts         # Geohash変換
    │   ├── exif.ts        # EXIFタグ操作
    │   ├── resize.ts      # サムネイル生成
    │   └── types.ts
    └── package.json
```

**依存パッケージ：**
```json
{
  "dependencies": {
    "sharp": "^0.33.0",
    "exifreader": "^4.14.0",
    "ngeohash": "^0.6.3"
  }
}
```

---

## 9. バリデーションルール

### 9.1 チャンネル

| フィールド | ルール |
|-----------|--------|
| name | 1-100文字、`/` を含まない、同一親で一意 |
| depth | 0-4（最大5階層）、親の depth + 1 である |
| path | 自動生成、`parent.path + "/" + name` |

### 9.2 メッセージ

| フィールド | ルール |
|-----------|--------|
| content | 1-10000文字 |
| attachments | 最大10枚 |
| スレッド作成 | `parentMessage` が null のメッセージのみ |

### 9.3 画像

| 項目 | 制限 |
|------|------|
| ファイルサイズ | 最大20MB |
| 形式 | image/jpeg, image/png, image/webp, image/gif |
| サムネイルサイズ | 400x400 (fit contain) |

---

## 10. 決定事項サマリ

| 項目 | 決定 |
|------|------|
| チャンネル最大階層 | 5レベル (depth 0-4) |
| スレッドネスト | 1レベルのみ（フラット） |
| 位置情報保存 | Geohash 7桁（約150m精度） |
| EXIF GPS処理 | 抽出後に完全削除 |
| 編集・削除権限 | **投稿者本人のみ**（adminは削除のみ可） |
| メッセージ削除 | **Hybrid** (Leaf=Archive, Root=Tombstone) |
| チャンネル削除 | **不可（アーカイブのみ）** |
| User Identity | **Username** (`x-auth-user`) を使用 |
| 認可実装 | Federation準拠（`context.auth.userId`による本人確認） |
| 画像保存 | MinIO（既存構成を再利用） |
| サブグラフ名 | `messages` |

---

## 11. マイグレーション計画

```
apps/subgraphs/messages/migrations/
└── 0001_init.ts
```

---

## 12. User Review Required

> [!IMPORTANT]
> **確認が必要な設計決定**

1. **チャンネル階層の深さ制限**
   - 5階層で十分か？組織構造によっては不足の可能性
   
2. **Geohash 7桁の精度**
   - 約150m精度。より粗い（6桁≈1.2km）/細かい（8桁≈38m）も選択可
   
3. **スレッドのネスト禁止**
   - Slack同様フラットスレッドを採用。Discord/Zulip風の深いスレッドは非対応
   
4. **メッセージの最大文字数**
   - 10,000文字を想定。長文投稿のユースケース次第で調整可
   
5. **チャンネルのアクセス権限**
   - 現設計ではパブリック/プライベート制御は対象外
   - 必要であれば追加設計が必要

---

## Proposed Changes

### [NEW] messages サブグラフ

#### [NEW] [entities.ts](file:///home/kaitoyama/25-winter-hackathon/apps/subgraphs/messages/src/entities.ts)
- `Channel`, `Message`, `MessageAttachment`, `MessageEdit` エンティティ定義

#### [NEW] [resolver.ts](file:///home/kaitoyama/25-winter-hackathon/apps/subgraphs/messages/src/resolver.ts)
- Query/Mutation/Subscription リゾルバ

#### [NEW] [0001_init.ts](file:///home/kaitoyama/25-winter-hackathon/apps/subgraphs/messages/migrations/0001_init.ts)
- `channels`, `messages`, `message_attachments`, `message_edits` テーブル作成

---

### [NEW] libs/image-processing

#### [NEW] [geo.ts](file:///home/kaitoyama/25-winter-hackathon/libs/image-processing/src/geo.ts)
- EXIF GPS座標抽出 → Geohash 7桁変換

#### [NEW] [exif.ts](file:///home/kaitoyama/25-winter-hackathon/libs/image-processing/src/exif.ts)
- EXIF GPSタグ削除処理

#### [NEW] [resize.ts](file:///home/kaitoyama/25-winter-hackathon/libs/image-processing/src/resize.ts)
- サムネイル生成（sharp使用）

---

### [MODIFY] supergraph-config.yaml

`messages` サブグラフを追加

---

## Verification Plan

### Automated Tests

```bash
# messages サブグラフの単体テスト
pnpm nx test messages

# 画像処理ライブラリのテスト
pnpm nx test image-processing

# E2E: GraphQL クエリテスト
pnpm nx e2e gateway
```

### Manual Verification

1. **チャンネル階層テスト**
   - 5階層のチャンネルを作成
   - 6階層目の作成でエラーを確認

2. **スレッド制約テスト**
   - スレッド内メッセージからスレッド作成を試行
   - エラーが返ることを確認

3. **画像アップロードテスト**
   - GPS情報付き画像をアップロード
   - ダウンロードした画像にGPSタグがないことを確認
   - `geohash` フィールドに値が保存されていることを確認

4. **権限テスト**
   - 他人のメッセージの編集/削除を試行
   - 権限エラーを確認
