# Design Doc: イベント管理システム（経費精算・アルバム機能付き）

## 0. サマリ

既存の GraphQL Federation モノレポに以下の機能を追加する：

1. **ユーザー/グループ管理**: Reverse Proxy のヘッダー（`x-forwarded-user`）による自動ユーザー作成、グループ所属機能
2. **イベント管理**: イベントの作成・招待・参加管理ダッシュボード
3. **経費精算**: 領収書画像付きの経費申請・審査ワークフロー
4. **アルバム**: イベントごとの写真アルバム機能

すべての画像ファイルは MinIO（S3互換）に保存し、Presigned URL で操作する。

---

## 1. エンティティ設計

### 1.1 User（ユーザー）

```graphql
type User @key(fields: "id") {
  id: ID!
  username: String!          # x-forwarded-user の値
  displayName: String
  avatarUrl: String
  createdAt: DateTime!
  updatedAt: DateTime!
  
  # Relations
  groups: [GroupMembership!]!
  organizedEvents: [Event!]!
  participations: [EventParticipation!]!
}
```

**自動作成フロー:**
1. Gateway が `x-forwarded-user` からユーザー情報を取得
2. users サブグラフに問い合わせ、存在しなければ `findOrCreate` で自動作成
3. roles は authz サブグラフで解決（既存設計を維持）

---

### 1.2 Group（グループ）

```graphql
type Group @key(fields: "id") {
  id: ID!
  name: String!
  description: String
  createdAt: DateTime!
  updatedAt: DateTime!
  
  # Relations
  members: [GroupMembership!]!
  admins: [GroupMembership!]!    # role: ADMIN でフィルタ
  organizedEvents: [Event!]!
}

type GroupMembership {
  id: ID!
  user: User!
  group: Group!
  role: GroupRole!              # ADMIN | MEMBER
  joinedAt: DateTime!
}

enum GroupRole {
  ADMIN
  MEMBER
}
```

**グループ外管理者:**
- イベント単位で `externalAdmins: [User!]!` として設定可能

---

### 1.3 Event（イベント）

```graphql
type Event @key(fields: "id") {
  id: ID!
  title: String!
  description: String
  startDate: DateTime!
  endDate: DateTime!
  location: String
  
  # Settings
  isOpenParticipation: Boolean! # true: 誰でも参加可, false: 招待のみ
  
  # Organizer
  organizerGroup: Group
  organizer: User!              # 作成者
  externalAdmins: [User!]!      # グループ外管理者
  invitedGroups: [Group!]!      # 招待対象グループ（複数可）
  
  # Participation
  invitations: [EventInvitation!]!
  participants: [EventParticipation!]!
  
  # Related
  expenses: [Expense!]!
  totalExpense: Int!            # 計算フィールド（approved のみ合計）
  album: Album
  
  createdAt: DateTime!
  updatedAt: DateTime!
}

type EventInvitation {
  id: ID!
  event: Event!
  invitee: User!
  invitedBy: User!
  status: InvitationStatus!     # PENDING | ACCEPTED | DECLINED
  invitedAt: DateTime!
  respondedAt: DateTime
}

enum InvitationStatus {
  PENDING
  ACCEPTED
  DECLINED
}

type EventParticipation {
  id: ID!
  event: Event!
  user: User!
  joinedAt: DateTime!
  source: ParticipationSource!  # INVITATION | SELF_JOIN
}

enum ParticipationSource {
  INVITATION    # 招待経由
  SELF_JOIN     # 自己参加（オープン参加）
}
```

**参加フロー:**
1. **招待（B方式）**: 主催者が個別ユーザーまたは複数グループを一括招待 → 被招待者が ACCEPTED/DECLINED を選択
2. **オープン参加（C方式）**: `isOpenParticipation: true` のイベントのみ、誰でも `joinEvent` mutation で参加可能

---

### 1.4 Expense（経費）

> [!NOTE]
> 経費はイベントに紐付けなくても申請可能（`event: null`）

```graphql
type Expense @key(fields: "id") {
  id: ID!
  event: Event                  # nullable: イベントなし経費も可
  title: String!
  description: String
  amount: Int!                  # 日本円（整数）
  receiptImageUrl: String       # S3 presigned URL で取得
  
  # Workflow
  status: ExpenseStatus!
  submittedBy: User!
  submittedAt: DateTime!
  
  # Audit
  auditLogs: [ExpenseAuditLog!]!
  
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum ExpenseStatus {
  DRAFT                 # 下書き
  PENDING               # 申請中
  APPROVED              # 許可
  REJECTED              # 差し戻し
  WITHDRAWN             # 取り下げ
  REIMBURSED            # 払い戻し済み
}

type ExpenseAuditLog {
  id: ID!
  expense: Expense!
  action: ExpenseAction!
  performedBy: User!
  previousStatus: ExpenseStatus
  newStatus: ExpenseStatus!
  comment: String
  performedAt: DateTime!
}

enum ExpenseAction {
  CREATED
  SUBMITTED
  APPROVED
  REJECTED
  WITHDRAWN
  REIMBURSED
  UPDATED
}
```

**審査フロー:**
```
DRAFT → PENDING → APPROVED → REIMBURSED
           ↓         ↑
        REJECTED ────┘（再申請）
           ↓
        WITHDRAWN（取り下げ）
```

**権限:**
- 申請者: 作成、申請、取り下げ
- 会計職（`accountant` ロール）: 承認、差し戻し、払い戻し完了

---

### 1.5 Album & Photo（アルバム・写真）

```graphql
type Album @key(fields: "id") {
  id: ID!
  event: Event!
  title: String
  description: String
  photos: [Photo!]!
  photoCount: Int!
  createdAt: DateTime!
  updatedAt: DateTime!
}

type Photo {
  id: ID!
  album: Album!
  uploadedBy: User!
  imageUrl: String!             # presigned URL
  thumbnailUrl: String!         # サムネイル presigned URL（必須）
  caption: String
  takenAt: DateTime
  uploadedAt: DateTime!
}
```

**アルバム作成:**
- Event 作成時に Album を自動生成（1 Event = 1 Album）

**サムネイル生成:**
- 写真アップロード後、サーバーサイドでサムネイル（例: 300x300）を自動生成
- 生成方式: sharp ライブラリを使用（または将来的に Lambda/Cloud Function）

---

## 2. サブグラフ構成

既存サブグラフ + 新規サブグラフの構成：

```
apps/subgraphs/
├── users/          # [拡張] User, Group, GroupMembership
├── posts/          # [既存] 検証用
├── authz/          # [拡張] accountant ロール追加
├── events/         # [新規] Event, Invitation, Participation
├── expenses/       # [新規] Expense, AuditLog
└── albums/         # [新規] Album, Photo
```

### Entity 所有権

| Entity | Primary Subgraph | Reference Subgraphs |
|--------|-----------------|---------------------|
| User | users | events, expenses, albums |
| Group | users | events |
| Event | events | expenses, albums |
| Expense | expenses | - |
| Album | albums | events |

---

## 3. S3 統合設計

### 3.1 MinIO 構成

```yaml
# docker-compose.yml に追加
minio:
  image: minio/minio:latest
  command: server /data --console-address ":9001"
  ports:
    - "9000:9000"
    - "9001:9001"  # Console
  environment:
    MINIO_ROOT_USER: minioadmin
    MINIO_ROOT_PASSWORD: minioadmin
  volumes:
    - minio_data:/data
```

### 3.2 バケット構成

```
federation-bucket/
├── receipts/           # 経費の領収書
│   └── {expense_id}/{filename}
├── albums/             # アルバム写真
│   └── {album_id}/{photo_id}/{filename}
└── avatars/            # ユーザーアバター（将来）
    └── {user_id}/{filename}
```

### 3.3 Presigned URL フロー

**アップロード:**
```graphql
mutation {
  generateUploadUrl(input: {
    type: RECEIPT  # or ALBUM_PHOTO
    referenceId: "expense-123"
    filename: "receipt.jpg"
    contentType: "image/jpeg"
  }) {
    uploadUrl      # PUT 用 presigned URL
    objectKey      # 保存先パス
  }
}
```

**表示:**
```graphql
query {
  expense(id: "expense-123") {
    receiptImageUrl  # Resolver 内で presigned GET URL を生成
  }
}
```

### 3.4 S3 ライブラリ

```
libs/
└── s3/                 # [新規]
    ├── src/
    │   ├── index.ts
    │   ├── client.ts       # MinIO S3Client
    │   ├── presigned.ts    # URL生成ヘルパー
    │   └── types.ts
    └── package.json
```

---

## 4. 認可設計

### 4.1 ロール追加

既存の roles に `accountant` を追加：

```typescript
// authz resolver
const userRoles: Record<string, string[]> = {
  '1': ['admin', 'user', 'accountant'],
  '2': ['user'],
};
```

### 4.2 権限マトリックス

| 操作 | 必要な権限 |
|-----|----------|
| Event 作成 | authenticated |
| Event 編集 | organizer / admin / externalAdmin |
| Event 削除 | organizer / admin |
| 招待送信 | organizer / admin / externalAdmin |
| 参加（オープン） | authenticated |
| Expense 作成 | authenticated |
| Expense 承認/差し戻し | accountant |
| Album 写真追加 | event participant |
| Album 閲覧 | event participant |

---

## 5. DB スキーマ（Kysely）

### 5.1 新規テーブル

```typescript
// libs/db/src/database.ts

export interface Database {
  // Existing
  users: UsersTable;
  
  // New
  groups: GroupsTable;
  group_memberships: GroupMembershipsTable;
  events: EventsTable;
  event_invitations: EventInvitationsTable;
  event_participations: EventParticipationsTable;
  event_external_admins: EventExternalAdminsTable;
  expenses: ExpensesTable;
  expense_audit_logs: ExpenseAuditLogsTable;
  albums: AlbumsTable;
  photos: PhotosTable;
}
```

### 5.2 マイグレーション順序

1. `001_create_users_table.ts` (拡張)
2. `002_create_groups_tables.ts`
3. `003_create_events_tables.ts`
4. `004_create_expenses_tables.ts`
5. `005_create_albums_tables.ts`

---

## 6. API 設計（主要 Mutations）

### 6.1 Group

```graphql
type Mutation {
  createGroup(input: CreateGroupInput!): Group!
  updateGroup(id: ID!, input: UpdateGroupInput!): Group!
  deleteGroup(id: ID!): Boolean!
  
  addGroupMember(groupId: ID!, userId: ID!, role: GroupRole!): GroupMembership!
  removeGroupMember(groupId: ID!, userId: ID!): Boolean!
  updateGroupMemberRole(groupId: ID!, userId: ID!, role: GroupRole!): GroupMembership!
}
```

### 6.2 Event

```graphql
type Mutation {
  createEvent(input: CreateEventInput!): Event!
  updateEvent(id: ID!, input: UpdateEventInput!): Event!
  deleteEvent(id: ID!): Boolean!
  
  # 招待
  inviteToEvent(eventId: ID!, userIds: [ID!]!): [EventInvitation!]!
  inviteGroupToEvent(eventId: ID!, groupId: ID!): [EventInvitation!]!
  respondToInvitation(invitationId: ID!, accept: Boolean!): EventInvitation!
  
  # 参加
  joinEvent(eventId: ID!): EventParticipation!
  leaveEvent(eventId: ID!): Boolean!
  
  # 管理者
  addExternalAdmin(eventId: ID!, userId: ID!): Event!
  removeExternalAdmin(eventId: ID!, userId: ID!): Event!
}
```

### 6.3 Expense

```graphql
type Mutation {
  createExpense(input: CreateExpenseInput!): Expense!
  updateExpense(id: ID!, input: UpdateExpenseInput!): Expense!
  
  # ワークフロー
  submitExpense(id: ID!): Expense!
  withdrawExpense(id: ID!): Expense!
  approveExpense(id: ID!, comment: String): Expense!
  rejectExpense(id: ID!, comment: String!): Expense!
  markReimbursed(id: ID!): Expense!
}
```

### 6.4 Album

```graphql
type Mutation {
  # URL生成
  generatePhotoUploadUrl(albumId: ID!, filename: String!, contentType: String!): UploadUrlPayload!
  
  # 写真登録（アップロード完了後）
  addPhoto(input: AddPhotoInput!): Photo!
  updatePhoto(id: ID!, input: UpdatePhotoInput!): Photo!
  deletePhoto(id: ID!): Boolean!
}
```

---

## 7. フロントエンド（SvelteKit）

### 7.1 ページ構成

```
apps/web/src/routes/
├── +page.svelte              # ダッシュボード
├── events/
│   ├── +page.svelte          # イベント一覧
│   ├── new/+page.svelte      # イベント作成
│   └── [id]/
│       ├── +page.svelte      # イベント詳細
│       ├── edit/+page.svelte # イベント編集
│       ├── expenses/+page.svelte   # 経費一覧
│       └── album/+page.svelte      # アルバム
├── groups/
│   ├── +page.svelte          # グループ一覧
│   └── [id]/+page.svelte     # グループ詳細
└── expenses/
    ├── +page.svelte          # 経費申請一覧（自分の）
    ├── new/+page.svelte      # 経費申請作成
    └── review/+page.svelte   # 経費審査（会計職用）
```

---

## 8. 検証計画

### 8.1 自動テスト

各サブグラフの resolver に対する統合テスト:

```bash
# テスト実行
pnpm nx test users
pnpm nx test events
pnpm nx test expenses
pnpm nx test albums
```

### 8.2 手動検証

1. **ユーザー自動作成**: Gateway に新規 username でアクセス → User が自動作成されることを確認
2. **招待フロー**: グループ一括招待 → 被招待者の RSVP → 参加者リスト更新
3. **経費ワークフロー**: 申請 → 承認/差し戻し → 払い戻し完了
4. **写真アップロード**: presigned URL でアップロード → album に表示

---

## 9. 実装優先順位

1. **Phase 1**: User 拡張 + Group 機能 + MinIO 設定
2. **Phase 2**: Event 基本機能（CRUD + 招待）
3. **Phase 3**: Expense ワークフロー + 監査ログ
4. **Phase 4**: Album 機能
5. **Phase 5**: フロントエンド UI

---

## 10. 決定事項

| 項目 | 決定 |
|------|------|
| オープン参加制御 | Event ごとに `isOpenParticipation` フラグで制御 |
| 招待グループ | 複数グループを `invitedGroups` で指定可能 |
| サムネイル生成 | 必須。sharp ライブラリでサーバーサイド生成 |
| 通知機能 | スコープ外 |
| 経費の Event 紐付け | nullable（Event なし経費も許可）|
| MinIO | 既にデプロイ済みのため docker-compose に含めない |
