# 技術環境: 返品・返金モジュール — OrderFlow Platform

> **Brownfield プロジェクト。** 既存のスタックがベースラインです。新しいコードは
> 確立されたパターンに適合させる必要があります。以下に記載のない選択肢については、
> 既存のコードベースに従ってください — 正当な理由なく新しいパターンを導入しないでください。

---

## 既存スタック（維持必須）

| レイヤー           | 現行技術            | バージョン | 備考                                                                       |
| ------------------ | ------------------- | ---------- | -------------------------------------------------------------------------- |
| 言語               | TypeScript          | 5.x        | Strict モード。JavaScript ファイルを導入しないこと。                        |
| ランタイム         | Node.js             | 20.x LTS   |                                                                            |
| API フレームワーク | Express             | 4.x        | 既存サービスはすべて Express を使用。Fastify や Koa を導入しないこと。      |
| データベース       | PostgreSQL          | 15         | pg / node-postgres 経由。ORM 不使用 — 型付きクエリヘルパーによる生 SQL。   |
| インフラ           | AWS ECS Fargate     | —          | サービスは Docker コンテナとしてデプロイ。インフラはすべて CDK で管理。     |
| メッセージバス     | Amazon SQS          | —          | notification-service が非同期メール送信に使用。                            |
| 認証               | AWS Cognito         | —          | JWT トークンは API Gateway で検証。新しい認証レイヤーを構築しないこと。     |
| パッケージマネージャー | npm             | 10.x       | yarn や pnpm を導入しないこと。                                            |
| テストフレームワーク | Jest              | 29.x       | ts-jest を使用。テストはすべてソースと同階層の `__tests__/` に配置。        |
| リンター/フォーマッター | ESLint + Prettier | —        | 設定ファイルはリポジトリルートに配置。変更しないこと。                      |

---

## 追加するもの（本モジュールで新規）

- `order-service` と同じ構造に従った新しい `returns-service`
- 新しい PostgreSQL テーブル: `return_requests`、`return_items`、`return_status_history`
- 顧客向け返品フォームとオペレーションダッシュボード用の新しい React コンポーネント
- これらの追加は既存のテーブルやサービスコントラクトを変更してはならない

---

## 変更してはならないもの

- `order-service`、`payment-service`、`notification-service` — これらのサービスは変更しない
- 既存の PostgreSQL テーブル — 追加的なマイグレーションのみ（新しいテーブル、新しいテーブルの新しいカラム）
- `notification-service` の API コントラクト — ドキュメント通りに呼び出し、拡張しない
- 既存の CDK スタック — `returns-service` 用に新しいスタックを追加し、既存スタックは編集しない
- フロントエンドのデザインシステムコンポーネント — 既存コンポーネントを使用し、代替を作成しない

---

## 削除すべきもの / 導入してはならないもの

| 禁止事項                              | 理由                                                                                           | 代替手段                                                                      |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| ORM（TypeORM、Prisma、Sequelize）     | 既存コードベースは型付きヘルパーによる生 SQL を使用。ORM の導入は一貫性を損なう。               | node-postgres + 型付きクエリ関数（既存パターンに準拠）                        |
| Axios                                 | プロジェクトはネイティブ fetch（Node 20 組み込み）を使用。                                     | fetch                                                                         |
| 新しい CSS フレームワーク             | 既存フロントエンドは Tailwind CSS を使用。                                                     | Tailwind CSS、既存デザインシステムコンポーネント                              |
| 新しい状態管理ライブラリ              | 既存フロントエンドは React Context + useReducer を使用。                                       | React Context + useReducer                                                    |
| 新しいテストランナー（Vitest、Mocha） | プロジェクト全体で Jest を使用。                                                               | Jest                                                                          |
| 独自の認証サービスやミドルウェア      | 認証は API Gateway で Cognito JWT により処理。                                                 | Authorization ヘッダーの JWT を検証（他のサービスと同様）                     |

---

## セキュリティの基本方針

- 認証: Cognito JWT は API Gateway で検証済み。サービスは `x-user-id` と `x-user-role` ヘッダーを受け取る — これらを信頼し、サービス内で JWT を再検証しない
- 認可: オペレーションダッシュボードのエンドポイントは `role === 'operations'` を要求 — このヘッダーをチェックする
- 入力バリデーション: 処理前にすべてのリクエストボディを Zod スキーマで検証する
- PII: 返品リクエストには顧客の氏名と住所が含まれる — これらのフィールドをログに出力しない
- シークレット: データベース認証情報とサービス URL は AWS Secrets Manager 経由で管理（既存サービスと同様）

---

## コードパターンの例

以下は既存コードベースのパターンです。代替手段を独自に考案しないでください。

**サービスエンドポイント（Express ルートハンドラー）:**

```typescript
import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { createReturnRequest } from '../domain/returns';
import { AppError } from '../errors';

const router = Router();

const CreateReturnSchema = z.object({
  orderId: z.string().uuid(),
  items: z.array(z.object({ orderItemId: z.string().uuid(), reason: z.string().min(1) })).min(1),
});

router.post('/returns', async (req: Request, res: Response) => {
  const parsed = CreateReturnSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
  }
  try {
    const result = await createReturnRequest(parsed.data, req.headers['x-user-id'] as string);
    return res.status(201).json(result);
  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ error: err.code, message: err.message });
    }
    throw err;
  }
});

export default router;
```

**データベースクエリ関数:**

```typescript
import { pool } from '../db/pool';

export interface ReturnRequest {
  id: string;
  orderId: string;
  customerId: string;
  status: 'submitted' | 'approved' | 'rejected' | 'refunded';
  createdAt: Date;
}

export async function getReturnRequestById(id: string): Promise<ReturnRequest | null> {
  const { rows } = await pool.query<ReturnRequest>(
    'SELECT id, order_id AS "orderId", customer_id AS "customerId", status, created_at AS "createdAt" FROM return_requests WHERE id = $1',
    [id]
  );
  return rows[0] ?? null;
}
```

**Jest テスト:**

```typescript
import { getReturnRequestById } from '../db/return-requests';
import { pool } from '../db/pool';

jest.mock('../db/pool');
const mockQuery = pool.query as jest.Mock;

describe('getReturnRequestById', () => {
  it('リクエストが見つかった場合に返す', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ id: 'abc', orderId: '123', status: 'submitted' }] });
    const result = await getReturnRequestById('abc');
    expect(result?.id).toBe('abc');
  });

  it('見つからない場合に null を返す', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });
    const result = await getReturnRequestById('missing');
    expect(result).toBeNull();
  });
});
```
