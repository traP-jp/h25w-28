---
marp: true
theme: traP
paginate: true
header: 'Life as a Federated Graph'
footer: '2025 Winter Hackathon'
style: |
  @import 'theme.css';
---

<!-- _class: title -->

# Life. Federated.

## 〜 Legacy System "Human" の リファクタリング 〜

---

# 🚨 System Alert: "Human"

我々が運用するシステム「Human」は、年々技術的負債が蓄積している。

- **Big Ball of Mud (巨大な泥団子)**: 記憶、感情、行動ログが密結合
- **Single Point of Failure (単一障害点)**: 脳、心臓、脊椎、etc...
- **Observability (可観測性) Zero**: 「先週何食べた？」→ `404 Not Found`
- **Scalability Issues (拡張性の欠如)**: タスクが増えるとスタックオーバーフロー

<br>

**結論: Human は巨大すぎる Monolith だ。**
👉 **Microservices にリファクタリングするしかない！**

---

# 🏗 Architecture: Life Graph

「私」という存在を関心事ごとに分離し、Apollo Federation で統合する。

```mermaid
graph TD
    GW[Hive Gateway<br>(Coordinating "ME")]
    GW --> Users[Core: Users<br>(Identity Provider)]
    GW --> Events[Activity: Events<br>(Action Logs)]
    GW --> Expenses[Resource: Expenses<br>(Asset Flow)]
    GW --> Albums[Memory: Albums<br>(External Storage)]
    GW --> Msg[Protocol: Messages<br>(I/O Interface)]
```

---

# 🆔 Core Subgraph: Users

**Identity Provider (認証基盤)**
「私とは何か？」を定義する統合認証基盤。

- **Feature (機能)**: `x-forwarded-user` による自我の確立
- **Role (役割)**: `admin` (私の主人公は私だから)
- **Availability (可用性)**: 睡眠時は Downtime 発生（SLA 66%）

> "I think, therefore I am authenticated."

---

# 📅 Activity Subgraph: Events

**Behavioral Logs & Scheduling (行動ログと計画)**
「人生のスタックトレース」を管理する。

- **Input (入力)**: 日々の予定を `Mutation`
- **Analytics (分析)**: 「何もしなかった日」も正確にトラッキング
- **Features**:
  - `joinEvent`: イベントへの参加
  - `leaveEvent`: ドタキャン

---

# 💸 Resource Subgraph: Expenses

**Asset Management Flow (資産管理フロー)**
生体活動維持に必要なリソースの流れを透明化する。

- **Problem (課題)**: どんぶり勘定によるリソース不足
- **Solution (解決策)**: 
  - 全決裁を領収書画像とともに `COMMIT`
  - `approveExpense`: 未来の自分による厳格な審査
  - `rejectExpense`: 無駄遣いは CI で落ちる

---

# 🧠 Memory Subgraph: Albums

**External Object Storage (外部ストレージ)**
脳内ストレージの容量不足を解消する外部記憶装置。

- **Strategy (戦略)**: Hot Data は脳内に、Cold Data は MinIO (S3) へ
- **Processing (処理)**:
  - 視覚情報を永続化
  - 恥ずかしい過去も `deletePhoto` しない限り残り続ける
  - **Durable (耐久性)**: 思い出は Immutable (不変) 

---

# 📡 Protocol Subgraph: Messages

**Communication Interface (対人IF)**
対人関係という複雑怪奇なプロトコルを標準化。

- **Channels**:
  - `#random`: 共有メモリ
  - `#dev`: 標準入出力
  - etc...
- **Threads**: コンテキストのロストを防ぐ非同期通信
- **Privacy**: 顔写真から位置情報を削除するセキュリティ完備

---

<!-- _class: end -->

# 🚀 Deploy Your Life

Human というレガシーシステムを捨て、
**Life as a Code** な世界へ。

<br>

あなたの人生も、
**`pnpm dev`** してみませんか？

<br>
<small>※ 人生のバグの責任は負いかねます。</small>
