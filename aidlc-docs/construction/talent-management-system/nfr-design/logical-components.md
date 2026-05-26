# 論理コンポーネント設計 (Logical Components) — talent-management-system

> **適用範囲**: 本番AWS環境設計。ローカル実装コードには反映しない。  
> **依拠文書**: [nfr-design-patterns.md](./nfr-design-patterns.md)

---

## アーキテクチャ全体図

```
┌─────────────────────────────────────────────────────────────────┐
│                        ユーザー（ブラウザ）                        │
└──────────────────────────────┬──────────────────────────────────┘
                               │ HTTPS
                               ▼
┌──────────────────────────────────────────────────────────────────┐
│  AWS WAF v2                                                       │
│  ├── AWSManagedRulesCommonRuleSet                                 │
│  ├── AWSManagedRulesSQLiRuleSet                                   │
│  └── Rate-based rule (1000 req/5min/IP)                          │
└──────────────────────────────┬──────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────┐
│  Amazon CloudFront                                                │
│  ├── Origin 1: S3 (OAC) → /index.html, /assets/*                │
│  ├── Origin 2: API Gateway → /api/*                              │
│  ├── Security Headers Policy                                     │
│  └── Cache: /assets/* TTL 86400s, /index.html TTL 0             │
└────────────────┬────────────────────────┬────────────────────────┘
                 │                        │
         静的コンテンツ               API リクエスト
                 ▼                        ▼
┌────────────────────┐    ┌──────────────────────────────────────┐
│  Amazon S3         │    │  API Gateway (HTTP API)               │
│  talent-frontend   │    │  ├── Cognito JWT Authorizer           │
│  (Public Access    │    │  ├── GET /api/departments (Cache 60s) │
│   Block: ON)       │    │  ├── GET /api/skills (Cache 60s)      │
│                    │    │  └── その他エンドポイント (Cache OFF)  │
└────────────────────┘    └─────────────────┬────────────────────┘
                                            │
                                            ▼
                          ┌──────────────────────────────────────┐
                          │  AWS Lambda (talent-management-api)   │
                          │  Node.js 20.x / 256MB / Timeout 10s  │
                          │  Provisioned Concurrency: 2          │
                          │  Reserved Concurrency: 100           │
                          │  X-Ray: Active Tracing               │
                          └───┬──────────┬──────────┬────────────┘
                              │          │          │
                   ┌──────────┘   ┌──────┘          └──────────┐
                   ▼             ▼                              ▼
        ┌────────────────┐ ┌─────────────┐          ┌─────────────────┐
        │  DynamoDB      │ │  Cognito    │          │  Amazon SNS     │
        │  (3 tables)    │ │  User Pools │          │  (2 topics)     │
        └────────────────┘ └─────────────┘          └────────┬────────┘
                                                             │
                                                             ▼
                                                    ┌────────────────┐
                                                    │  SQS DLQ       │
                                                    └────────────────┘
                                  ↑
                   CloudWatch Metrics / Logs / X-Ray (全コンポーネント)
```

---

## コンポーネント詳細

### COMP-001: Amazon S3 — 静的コンテンツホスティング

| 項目 | 値 |
|------|-----|
| バケット名 | `talent-management-frontend-{AccountId}` |
| パブリックアクセスブロック | 完全ブロック（OAC 経由のみ） |
| バージョニング | 有効（ロールバック対応） |
| 配信ログ | S3 バケット `talent-management-logs-{AccountId}` に出力 |
| ファイル構成 | `index.html`（SPA）、`assets/*.js`（ハッシュファイル名） |

---

### COMP-002: Amazon CloudFront — CDN + HTTPS 終端

| 項目 | 値 |
|------|-----|
| ディストリビューション | 1つ（フロントエンド + API 統合） |
| 最低 TLS バージョン | TLSv1.2 |
| HTTP → HTTPS リダイレクト | 有効 |
| セキュリティヘッダーポリシー | COMP-002-SHP 参照 |
| Geo 制限 | なし |

**Cache Behaviors:**

| Priority | Path Pattern | オリジン | TTL |
|----------|-------------|---------|-----|
| 0 | `/api/*` | API Gateway | 0秒（キャッシュなし） |
| 1 | `/assets/*` | S3 | 86,400秒 |
| Default | `*` | S3 (`index.html`) | 0秒 |

**セキュリティヘッダーポリシー (COMP-002-SHP):**

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'
```

---

### COMP-003: AWS WAF v2

| 項目 | 値 |
|------|-----|
| スコープ | CLOUDFRONT（CloudFront に紐付け） |
| マネージドルールグループ 1 | `AWSManagedRulesCommonRuleSet`（優先度 1） |
| マネージドルールグループ 2 | `AWSManagedRulesSQLiRuleSet`（優先度 2） |
| レートベースルール | 5分間 1,000 req/IP 超過でブロック（優先度 3） |
| デフォルトアクション | ALLOW |

---

### COMP-004: API Gateway (HTTP API)

| 項目 | 値 |
|------|-----|
| API タイプ | HTTP API（低レイテンシ・低コスト） |
| ステージ | `$default` |
| CORS | 無効（CloudFront 経由アクセスのみ） |
| スロットリング | レート: 100 req/s、バースト: 200 req/s |
| Integration タイムアウト | 29秒 |

**Cognito JWT オーソライザー:**

| 設定 | 値 |
|------|-----|
| 適用ルート | `/api/*`（`POST /api/auth/login` を除く） |
| オーソライザータイプ | JWT |
| Issuer | `https://cognito-idp.{region}.amazonaws.com/{UserPoolId}` |
| Audience | `{CognitoAppClientId}` |
| ID ソース | `$request.header.Authorization` |

**キャッシュ設定（部分キャッシュ）:**

| ルート | キャッシュキー | TTL |
|-------|-------------|-----|
| `GET /api/departments` | パスのみ | 60秒 |
| `GET /api/skills` | `?status=` クエリパラメータ | 60秒 |

---

### COMP-005: AWS Lambda — talent-management-api

| 項目 | 値 |
|------|-----|
| 関数名 | `talent-management-api` |
| ランタイム | `nodejs20.x` |
| メモリ | 256MB |
| タイムアウト | 10秒 |
| 予約済み同時実行 | 100 |
| Provisioned Concurrency | 2（エイリアス `production` に紐付け） |
| X-Ray トレーシング | Active |
| アーキテクチャ | `arm64`（Graviton2、コスト最適化） |

**環境変数:**

| 変数名 | 用途 |
|--------|------|
| `EMPLOYEES_TABLE` | DynamoDB 社員テーブル名 |
| `SKILLS_TABLE` | DynamoDB スキルテーブル名 |
| `DEPARTMENTS_TABLE` | DynamoDB 部署テーブル名 |
| `COGNITO_USER_POOL_ID` | Cognito User Pool ID |
| `COGNITO_CLIENT_ID` | Cognito App Client ID |
| `NOTIFICATION_TOPIC_ARN` | SNS スキル承認通知トピック ARN |
| `ALERT_TOPIC_ARN` | SNS 運用アラームトピック ARN |
| `ENVIRONMENT` | `production` |

---

### COMP-006: Amazon DynamoDB — テーブル設計

#### テーブル 1: `talent-employees`

| 属性 | 型 | キー種別 |
|------|-----|---------|
| `employeeId` | String | **Primary Key (PK)** |
| `departmentId` | String | GSI PK |
| `name` | String | — |
| `email` | String | — |
| `position` | String | — |
| `role` | String | — |
| `hireDate` | String | — |
| `bio` | String | — |
| `skills` | List | 承認済みスキルIDリスト |
| `pendingSkills` | List | 承認待ちスキルIDリスト |
| `createdAt` | String | — |
| `updatedAt` | String | — |

**GSI: `departmentId-index`**

| 設定 | 値 |
|------|-----|
| Partition Key | `departmentId` |
| Sort Key | `employeeId` |
| 投影タイプ | ALL（全属性） |
| 用途 | 部署別社員一覧取得 / 部署フィルタリング検索 |

#### テーブル 2: `talent-skills`

| 属性 | 型 | キー種別 |
|------|-----|---------|
| `skillId` | String | **Primary Key (PK)** |
| `status` | String | GSI PK |
| `name` | String | — |
| `description` | String | — |
| `proposedBy` | String | 申請者 employeeId |
| `createdAt` | String | — |
| `updatedAt` | String | — |

**GSI: `status-index`**

| 設定 | 値 |
|------|-----|
| Partition Key | `status` |
| Sort Key | `skillId` |
| 投影タイプ | ALL |
| 用途 | 承認待ちスキル一覧取得（`status = "pending"`） |

#### テーブル 3: `talent-departments`

| 属性 | 型 | キー種別 |
|------|-----|---------|
| `departmentId` | String | **Primary Key (PK)** |
| `name` | String | — |
| `managerId` | String | — |
| `createdAt` | String | — |
| `updatedAt` | String | — |

**共通設定（全テーブル）:**

| 設定 | 値 |
|------|-----|
| 課金モード | PAY_PER_REQUEST（オンデマンド） |
| 暗号化 | SSE_ENABLED（AWS管理キー AES-256） |
| PITR | 無効（PoC構成） |
| ストリーム | 無効 |

---

### COMP-007: Amazon Cognito User Pools — 認証

| 項目 | 値 |
|------|-----|
| User Pool 名 | `talent-management-users` |
| ユーザー名属性 | `email` |
| パスワードポリシー | 最小8文字、大文字・小文字・数字を含む |
| MFA | 無効 |
| アカウント確認 | 管理者によるユーザー作成のみ（自己サインアップ無効） |
| カスタム属性 | `custom:role`（employee / manager / hr_admin） |
| アクセストークン有効期限 | 1時間 |
| リフレッシュトークン有効期限 | 30日 |

**App Client 設定:**

| 設定 | 値 |
|------|-----|
| クライアント名 | `talent-management-api-client` |
| 認証フロー | `USER_PASSWORD_AUTH`（Lambda から呼び出す） |
| クライアントシークレット | 有効（SSM Parameter Store で管理） |

---

### COMP-008: Amazon SNS — 通知

#### トピック 1: `talent-management-notifications`

| 設定 | 値 |
|------|-----|
| 用途 | スキル申請通知（承認者へのメール） |
| サブスクリプション | メールアドレス（HR Admin 担当者） |
| DLQ | SQS `talent-management-notifications-dlq` |

#### トピック 2: `talent-management-alerts`

| 設定 | 値 |
|------|-----|
| 用途 | CloudWatch アラームの通知先 |
| サブスクリプション | メールアドレス（運用担当者） |
| DLQ | SQS `talent-management-alerts-dlq` |

---

### COMP-009: Amazon CloudWatch — 監視

**アラーム（NFR-OBS 要件より）:**

| アラーム | 対象 | 閾値 | 通知先 |
|---------|------|------|--------|
| Lambda エラー率 | `talent-management-api` Errors | > 5%/分 | talent-management-alerts |
| Lambda スロットリング | `talent-management-api` Throttles | > 10/分 | talent-management-alerts |
| Lambda 実行時間 p99 | `talent-management-api` Duration | > 5,000ms | talent-management-alerts |
| API Gateway 5xx率 | HTTP API 5XX | > 1%/分 | talent-management-alerts |
| API Gateway 4xx率 | HTTP API 4XX | > 10%/分 | talent-management-alerts |
| API Gateway レイテンシ p95 | HTTP API Latency | > 500ms | talent-management-alerts |
| DynamoDB システムエラー | `talent-*` SystemErrors | > 0/分 | talent-management-alerts |
| DynamoDB レイテンシ p99 | `talent-*` SuccessfulRequestLatency | > 10ms | talent-management-alerts |

**ダッシュボード: `TalentManagement-Production`**

- Lambda: 実行数・エラー数・Duration p50/p95/p99・同時実行数
- API Gateway: リクエスト数・レイテンシ・エラー率
- DynamoDB: 読み書きキャパシティ・レイテンシ
- カスタムメトリクス: ログイン失敗数・承認待ちスキル数

---

### COMP-010: AWS X-Ray — 分散トレーシング

| 設定 | 値 |
|------|-----|
| Lambda トレーシング | Active |
| API Gateway トレーシング | 有効 |
| サンプリングレート | デフォルト（5 req/s + 5%） |
| X-Ray グループ | `talent-management-production`（フィルター: `responsetime > 0.5`） |

**トレース構造:**

```
API Gateway Segment
  └── Lambda Segment (talent-management-api)
        ├── DynamoDB Subsegment (GetItem / Query / PutItem 等)
        ├── Cognito Subsegment (トークン検証)
        └── SNS Subsegment (Publish、条件付き)
```

---

### COMP-011: IAM ロール — Lambda 実行ロール

**ロール名**: `TalentManagementLambdaExecutionRole`

```yaml
許可ポリシー:
  - Effect: Allow
    Action:
      - dynamodb:GetItem
      - dynamodb:PutItem
      - dynamodb:UpdateItem
      - dynamodb:DeleteItem
      - dynamodb:Query
      - dynamodb:Scan
    Resource:
      - arn:aws:dynamodb:{region}:{account}:table/talent-employees
      - arn:aws:dynamodb:{region}:{account}:table/talent-employees/index/*
      - arn:aws:dynamodb:{region}:{account}:table/talent-skills
      - arn:aws:dynamodb:{region}:{account}:table/talent-skills/index/*
      - arn:aws:dynamodb:{region}:{account}:table/talent-departments

  - Effect: Allow
    Action: sns:Publish
    Resource:
      - arn:aws:sns:{region}:{account}:talent-management-notifications
      - arn:aws:sns:{region}:{account}:talent-management-alerts

  - Effect: Allow
    Action:
      - xray:PutTraceSegments
      - xray:PutTelemetryRecords
    Resource: "*"

  - Effect: Allow
    Action:
      - logs:CreateLogGroup
      - logs:CreateLogStream
      - logs:PutLogEvents
    Resource: arn:aws:logs:{region}:{account}:log-group:/aws/lambda/talent-management-*

  - Effect: Allow
    Action: cloudwatch:PutMetricData
    Resource: "*"
    Condition:
      StringEquals:
        cloudwatch:namespace:
          - TalentManagement/Auth
          - TalentManagement/Skills
```

---

## コンポーネント依存関係

```
[CloudFront] ──────────────┬─── [S3] (静的コンテンツ)
                           └─── [API Gateway]
                                      │
                               [Cognito JWT Authorizer]
                                      │
                                  [Lambda]
                                 /    |    \
                        [DynamoDB] [Cognito] [SNS]
                                              |
                                           [SQS DLQ]
                           
[WAF] ──→ [CloudFront]
[CloudWatch] ←── 全コンポーネント（メトリクス・ログ）
[X-Ray] ←── Lambda / API Gateway / DynamoDB
```

---

## データフロー: 社員一覧検索（部署絞り込み）

```
1. ブラウザ GET /api/employees?departmentId=dept-001&skill=Python
2. CloudFront (キャッシュなし) → API Gateway
3. API Gateway: Cognito JWT 検証 → Lambda 呼び出し
4. Lambda:
   a. event.queryStringParameters.departmentId が存在 →
      DynamoDB Query: departmentId-index で部署絞り込み
   b. skills パラメータが存在 →
      アプリ側フィルタリング: 取得した社員リストを skills 属性で AND 検索
   c. ページネーション: LastEvaluatedKey を使用
5. Lambda → API Gateway → CloudFront → ブラウザ (200 OK)
```

## データフロー: ログイン（Cognito JWT 発行）

```
1. ブラウザ POST /api/auth/login { email, password }
2. CloudFront → API Gateway (認証不要ルート)
3. Lambda:
   a. Cognito InitiateAuth (USER_PASSWORD_AUTH)
   b. 成功 → AccessToken (1時間), RefreshToken (30日) を返却
   c. 失敗 → 401 { "error": "メールアドレスまたはパスワードが正しくありません" }
   d. ログイン失敗時: CloudWatch PutMetricData (LoginFailureCount +1)
4. ブラウザ: AccessToken を localStorage / memory に保存
   ※ 以降のリクエストは Authorization: Bearer <AccessToken>
```
