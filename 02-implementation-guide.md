# GraphQL Federation Monorepo 実装手順書

設計ドキュメント `01-design.md` に基づく、ベース実装の手順書です。

---

## 前提条件

```bash
# 必要なツール
node --version   # v18+ 推奨
pnpm --version   # v8+ 推奨
docker --version
docker-compose --version
```

---

## Phase 1: モノレポ初期化

### 1.1 Nx ワークスペース作成

```bash
# プロジェクトディレクトリで実行
pnpm dlx create-nx-workspace@latest . --preset=ts --name=federation-monorepo --pm=pnpm --nxCloud=skip
```

### 1.2 必要なプラグインのインストール

```bash
pnpm add -D @nx/nest @nx/js @nx/web
```

### 1.3 pnpm-workspace.yaml 確認/作成

```yaml
# pnpm-workspace.yaml
packages:
  - 'apps/*'
  - 'apps/subgraphs/*'
  - 'libs/*'
  - 'tools/*'
```

### 1.4 ディレクトリ構造の作成

```bash
mkdir -p apps/gateway
mkdir -p apps/subgraphs/users
mkdir -p apps/subgraphs/posts
mkdir -p apps/subgraphs/authz
mkdir -p apps/web
mkdir -p libs/db
mkdir -p libs/auth
mkdir -p libs/dataloaders
mkdir -p libs/graphql
mkdir -p tools/compose-supergraph
mkdir -p supergraph
```

---

## Phase 2: ライブラリ層

### 2.1 libs/db - Kysely + MySQL

```bash
pnpm add kysely mysql2
```

**libs/db/src/index.ts**
```typescript
import { Kysely, MysqlDialect } from 'kysely';
import { createPool } from 'mysql2';

export interface Database {
  // テーブル定義は後で追加
}

const dialect = new MysqlDialect({
  pool: createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'federation',
  }),
});

export const db = new Kysely<Database>({ dialect });
```

**libs/db/package.json**
```json
{
  "name": "@federation/db",
  "version": "0.0.1",
  "main": "src/index.ts",
  "types": "src/index.ts"
}
```

### 2.2 libs/auth - 認可ガード

**libs/auth/src/index.ts**
```typescript
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

export interface AuthContext {
  userId: string;
  roles: string[];
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private allowedRoles: string[]) {}

  canActivate(context: ExecutionContext): boolean {
    const ctx = GqlExecutionContext.create(context);
    const { roles } = ctx.getContext<AuthContext>();
    return this.allowedRoles.some((role) => roles.includes(role));
  }
}

export function extractAuthContext(headers: Record<string, string>): AuthContext {
  return {
    userId: headers['x-auth-user'] || '',
    roles: (headers['x-auth-roles'] || '').split(',').filter(Boolean),
  };
}
```

**libs/auth/package.json**
```json
{
  "name": "@federation/auth",
  "version": "0.0.1",
  "main": "src/index.ts",
  "types": "src/index.ts"
}
```

### 2.3 libs/dataloaders - DataLoader

```bash
pnpm add dataloader
```

**libs/dataloaders/src/index.ts**
```typescript
import DataLoader from 'dataloader';

export function createLoader<K, V>(
  batchFn: (keys: readonly K[]) => Promise<V[]>
): DataLoader<K, V> {
  return new DataLoader(batchFn);
}
```

**libs/dataloaders/package.json**
```json
{
  "name": "@federation/dataloaders",
  "version": "0.0.1",
  "main": "src/index.ts",
  "types": "src/index.ts"
}
```

### 2.4 libs/graphql - 共通 GraphQL

**libs/graphql/src/index.ts**
```typescript
import { GraphQLScalarType } from 'graphql';

export const DateTimeScalar = new GraphQLScalarType({
  name: 'DateTime',
  description: 'ISO-8601 DateTime',
  serialize: (value: Date) => value.toISOString(),
  parseValue: (value: string) => new Date(value),
});
```

**libs/graphql/package.json**
```json
{
  "name": "@federation/graphql",
  "version": "0.0.1",
  "main": "src/index.ts",
  "types": "src/index.ts"
}
```

---

## Phase 3: サブグラフ

### 3.1 共通依存のインストール

```bash
pnpm add @nestjs/core @nestjs/common @nestjs/platform-express @nestjs/graphql @nestjs/apollo
pnpm add @apollo/subgraph @apollo/server graphql
pnpm add reflect-metadata rxjs
```

### 3.2 apps/subgraphs/users

**apps/subgraphs/users/src/main.ts**
```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(4001);
  console.log('Users subgraph running on http://localhost:4001/graphql');
}
bootstrap();
```

**apps/subgraphs/users/src/app.module.ts**
```typescript
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { UserResolver } from './user.resolver';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
    }),
  ],
  providers: [UserResolver],
})
export class AppModule {}
```

**apps/subgraphs/users/src/user.resolver.ts**
```typescript
import { Resolver, Query, ResolveReference } from '@nestjs/graphql';
import { Directive, Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  id: string;

  @Field()
  name: string;

  @Field()
  email: string;
}

@Resolver(() => User)
export class UserResolver {
  private users = [
    { id: '1', name: 'Alice', email: 'alice@example.com' },
    { id: '2', name: 'Bob', email: 'bob@example.com' },
  ];

  @Query(() => [User])
  users(): User[] {
    return this.users;
  }

  @Query(() => User, { nullable: true })
  user(id: string): User | undefined {
    return this.users.find((u) => u.id === id);
  }

  @ResolveReference()
  resolveReference(reference: { id: string }): User | undefined {
    return this.users.find((u) => u.id === reference.id);
  }
}
```

**apps/subgraphs/users/package.json**
```json
{
  "name": "@federation/users",
  "version": "0.0.1",
  "scripts": {
    "start": "ts-node src/main.ts",
    "dev": "ts-node-dev src/main.ts"
  }
}
```

### 3.3 apps/subgraphs/posts

**apps/subgraphs/posts/src/main.ts**
```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(4002);
  console.log('Posts subgraph running on http://localhost:4002/graphql');
}
bootstrap();
```

**apps/subgraphs/posts/src/app.module.ts**
```typescript
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { PostResolver } from './post.resolver';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
    }),
  ],
  providers: [PostResolver],
})
export class AppModule {}
```

**apps/subgraphs/posts/src/post.resolver.ts**
```typescript
import { Resolver, Query, ResolveField, Parent } from '@nestjs/graphql';
import { Directive, Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  id: string;
}

@ObjectType()
export class Post {
  @Field(() => ID)
  id: string;

  @Field()
  title: string;

  @Field()
  content: string;

  @Field(() => User)
  author: User;
}

@Resolver(() => Post)
export class PostResolver {
  private posts = [
    { id: '1', title: 'Hello World', content: 'First post', authorId: '1' },
    { id: '2', title: 'GraphQL is great', content: 'Second post', authorId: '2' },
  ];

  @Query(() => [Post])
  posts(): Post[] {
    return this.posts.map((p) => ({
      ...p,
      author: { id: p.authorId },
    }));
  }

  @ResolveField(() => User)
  author(@Parent() post: { authorId: string }): User {
    return { id: post.authorId };
  }
}
```

**apps/subgraphs/posts/package.json**
```json
{
  "name": "@federation/posts",
  "version": "0.0.1",
  "scripts": {
    "start": "ts-node src/main.ts",
    "dev": "ts-node-dev src/main.ts"
  }
}
```

### 3.4 apps/subgraphs/authz

**apps/subgraphs/authz/src/main.ts**
```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(4003);
  console.log('Authz subgraph running on http://localhost:4003/graphql');
}
bootstrap();
```

**apps/subgraphs/authz/src/app.module.ts**
```typescript
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { AuthzResolver } from './authz.resolver';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
    }),
  ],
  providers: [AuthzResolver],
})
export class AppModule {}
```

**apps/subgraphs/authz/src/authz.resolver.ts**
```typescript
import { Resolver, Query, Args } from '@nestjs/graphql';

@Resolver()
export class AuthzResolver {
  // userId → roles のマッピング（実際は DB から取得）
  private userRoles: Record<string, string[]> = {
    '1': ['admin', 'user'],
    '2': ['user'],
  };

  @Query(() => [String])
  roles(@Args('userId') userId: string): string[] {
    return this.userRoles[userId] || ['guest'];
  }
}
```

**apps/subgraphs/authz/package.json**
```json
{
  "name": "@federation/authz",
  "version": "0.0.1",
  "scripts": {
    "start": "ts-node src/main.ts",
    "dev": "ts-node-dev src/main.ts"
  }
}
```

---

## Phase 4: Supergraph 合成

### 4.1 Rover CLI インストール

```bash
# macOS/Linux
curl -sSL https://rover.apollo.dev/nix/latest | sh

# または npm
pnpm add -D @apollo/rover
```

### 4.2 supergraph-config.yaml 作成

**supergraph/supergraph-config.yaml**
```yaml
federation_version: =2.3.2
subgraphs:
  users:
    routing_url: http://localhost:4001/graphql
    schema:
      subgraph_url: http://localhost:4001/graphql
  posts:
    routing_url: http://localhost:4002/graphql
    schema:
      subgraph_url: http://localhost:4002/graphql
  authz:
    routing_url: http://localhost:4003/graphql
    schema:
      subgraph_url: http://localhost:4003/graphql
```

### 4.3 Supergraph 生成スクリプト

**tools/compose-supergraph/compose.sh**
```bash
#!/bin/bash
set -e

# サブグラフが起動している状態で実行
rover supergraph compose --config supergraph/supergraph-config.yaml > supergraph/supergraph.graphql

echo "✅ Supergraph composed: supergraph/supergraph.graphql"
```

```bash
chmod +x tools/compose-supergraph/compose.sh
```

---

## Phase 5: Hive Gateway

### 5.1 インストール

```bash
pnpm add @graphql-hive/gateway graphql graphql-yoga
```

### 5.2 Gateway 設定

**apps/gateway/gateway.ts**
```typescript
import { defineConfig } from '@graphql-hive/gateway';

export const gatewayConfig = defineConfig({
  supergraph: './supergraph/supergraph.graphql',
  // WSL2/Docker では kernel release に "microsoft" が含まれるため、デフォルト host が 127.0.0.1 になり得る
  // => 明示的に 0.0.0.0 を指定して外部から到達可能にする
  host: process.env['HOST'] || '0.0.0.0',
  port: parseInt(process.env['PORT'] || '4000', 10),
  // 認証ヘッダの処理
  plugins: (ctx) => [
    {
      onRequest({ request }) {
        const forwardedUser = request.headers.get('x-forwarded-user');
        if (!forwardedUser) {
          throw new Error('Unauthorized: x-forwarded-user header required');
        }
      },
    },
  ],
});
```

起動は CLI を使う（v2 系）:

```bash
pnpm --filter gateway start
```

**apps/gateway/package.json**
```json
{
  "name": "@federation/gateway",
  "version": "0.0.1",
  "scripts": {
    "start": "ts-node src/main.ts",
    "dev": "ts-node-dev src/main.ts"
  }
}
```

---

## Phase 6: Docker Compose

**docker-compose.yml**
```yaml
version: '3.8'

services:
  mysql:
    image: mysql:8.0
    environment:
      MYSQL_ROOT_PASSWORD: password
      MYSQL_DATABASE: federation
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql

  users:
    build:
      context: .
      dockerfile: apps/subgraphs/users/Dockerfile
    ports:
      - "4001:4001"
    environment:
      DB_HOST: mysql
    depends_on:
      - mysql

  posts:
    build:
      context: .
      dockerfile: apps/subgraphs/posts/Dockerfile
    ports:
      - "4002:4002"
    environment:
      DB_HOST: mysql
    depends_on:
      - mysql

  authz:
    build:
      context: .
      dockerfile: apps/subgraphs/authz/Dockerfile
    ports:
      - "4003:4003"
    environment:
      DB_HOST: mysql
    depends_on:
      - mysql

  gateway:
    build:
      context: .
      dockerfile: apps/gateway/Dockerfile
    ports:
      - "4000:4000"
    depends_on:
      - users
      - posts
      - authz

volumes:
  mysql_data:
```

**共通 Dockerfile テンプレート（例：apps/subgraphs/users/Dockerfile）**
```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/subgraphs/users ./apps/subgraphs/users
COPY libs ./libs

RUN npm install -g pnpm && pnpm install --frozen-lockfile

WORKDIR /app/apps/subgraphs/users

CMD ["pnpm", "start"]
```

---

## Phase 7: 動作確認

### 7.1 ローカル起動（開発用）

```bash
# 1. 各サブグラフを別ターミナルで起動
cd apps/subgraphs/users && pnpm dev
cd apps/subgraphs/posts && pnpm dev
cd apps/subgraphs/authz && pnpm dev

# 2. Supergraph 生成
./tools/compose-supergraph/compose.sh

# 3. Gateway 起動
cd apps/gateway && pnpm dev
```

### 7.2 疎通確認

```bash
# Gateway への疎通テスト（ヘッダなし → エラー）
curl -X POST http://localhost:4000/graphql \
  -H "Content-Type: application/json" \
  -d '{"query": "{ __typename }"}'

# ヘッダ付きでテスト
curl -X POST http://localhost:4000/graphql \
  -H "Content-Type: application/json" \
  -H "x-forwarded-user: user1" \
  -d '{"query": "{ users { id name } }"}'

# Federation 参照テスト（posts → users）
curl -X POST http://localhost:4000/graphql \
  -H "Content-Type: application/json" \
  -H "x-forwarded-user: user1" \
  -d '{"query": "{ posts { id title author { id name } } }"}'
```

---

## 次のステップ

- [ ] DB スキーマ定義 + マイグレーション
- [ ] SvelteKit + Houdini セットアップ
- [ ] Subscription 実装（WS / Callback）
- [ ] CI/CD パイプライン
