# デプロイアーキテクチャ — talent-management-system

> **適用範囲**: 本番AWS環境設計。ローカル実装コードには反映しない。

---

## アーキテクチャ図

```
┌────────────────────────────────────────────────────────────────────────┐
│  us-east-1                                                              │
│                                                                         │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  Stack: talent-management-frontend                               │   │
│  │                                                                   │   │
│  │  [AWS WAF v2]──────────────────────────────────┐                │   │
│  │   CommonRuleSet / SQLiRuleSet / RateLimit        │                │   │
│  │                                                  ▼                │   │
│  │  [S3: FrontendBucket] ◄──OAC── [CloudFront Distribution]        │   │
│  │   index.html, /assets/*         Default: / → S3                 │   │
│  │                                  /assets/* → S3 (TTL 86400s)    │   │
│  │  [S3: LogsBucket]               /api/* → API Gateway            │   │
│  │   (30日保持)                                                      │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────────────┘
                                    │ /api/* (Authorization header + query forwarded)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│  ap-northeast-1                                                         │
│                                                                         │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  Stack: talent-management-backend                                │   │
│  │                                                                   │   │
│  │  [API Gateway HTTP API]                                          │   │
│  │   POST /api/auth/login → Lambda (no auth)                       │   │
│  │   $default → Lambda (Cognito JWT auth)                          │   │
│  │   Throttle: 100 req/s / Burst: 200                              │   │
│  │        │                                                          │   │
│  │        ▼                                                          │   │
│  │  [Lambda: talent-management-api]                                 │   │
│  │   Node.js 20.x / arm64 / 256MB / 10s timeout                   │   │
│  │   Provisioned Concurrency: 2 / Reserved: 100                    │   │
│  │   X-Ray: Active                                                  │   │
│  │        │                   │                │                    │   │
│  │        ▼                   ▼                ▼                    │   │
│  │  [DynamoDB]         [Cognito]          [SNS Topics]             │   │
│  │  talent-employees   User Pools         notifications            │   │
│  │  talent-skills      (JWT verify)       alerts                   │   │
│  │  talent-departments                         │                    │   │
│  │                                             ▼                    │   │
│  │                                       [SQS DLQ]                 │   │
│  │                                       (14日保持)                  │   │
│  │                                                                   │   │
│  │  [CloudWatch Logs]  [CloudWatch Alarms × 8]  [X-Ray]            │   │
│  │  30日保持            → AlertsTopic 通知        分散トレーシング   │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## スタック間の依存関係

```mermaid
graph TD
    A[backend.yaml<br/>ap-northeast-1] -->|Output: ApiEndpoint| B[frontend.yaml<br/>us-east-1]
    A -->|Output: UserPoolId| C[運用ドキュメント]
    B -->|Output: CloudFrontURL| C
```

---

## スタック Outputs / Inputs

### backend.yaml Outputs

| Export Name | 値 | 用途 |
|------------|-----|------|
| `{StackName}-ApiEndpoint` | API Gateway URL | frontend.yaml の ApiGatewayEndpoint パラメータ |
| `{StackName}-UserPoolId` | Cognito User Pool ID | 運用・監視用 |
| `{StackName}-UserPoolClientId` | Cognito Client ID | 運用・監視用 |
| `{StackName}-LambdaFunctionArn` | Lambda 関数 ARN | CI/CD パイプライン用 |

### frontend.yaml Outputs

| Export Name | 値 | 用途 |
|------------|-----|------|
| `{StackName}-CloudFrontURL` | `https://xxx.cloudfront.net` | アプリアクセス URL |
| `{StackName}-CloudFrontDistributionId` | Distribution ID | S3 sync 後のキャッシュ無効化 |
| `{StackName}-FrontendBucketName` | S3 バケット名 | 静的アセットのデプロイ先 |

---

## デプロイ手順

### Step 0: 事前準備

```bash
# Lambda デプロイパッケージを格納する S3 バケット作成（初回のみ）
aws s3 mb s3://talent-management-deploy-{AccountId} \
  --region ap-northeast-1

# TypeScript ビルド & パッケージング
npx tsc
cd dist && zip -r ../talent-management-api.zip . && cd ..

# Lambda パッケージを S3 にアップロード
aws s3 cp talent-management-api.zip \
  s3://talent-management-deploy-{AccountId}/talent-management-api.zip
```

### Step 1: backend.yaml をデプロイ（ap-northeast-1）

```bash
aws cloudformation deploy \
  --template-file infrastructure/backend.yaml \
  --stack-name talent-management-backend \
  --region ap-northeast-1 \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides \
    LambdaCodeBucket=talent-management-deploy-{AccountId} \
    LambdaCodeKey=talent-management-api.zip \
    AlertEmail=ops@your-company.com \
    NotificationEmail=hr@your-company.com

# API エンドポイントを確認
aws cloudformation describe-stacks \
  --stack-name talent-management-backend \
  --region ap-northeast-1 \
  --query "Stacks[0].Outputs[?OutputKey=='ApiEndpoint'].OutputValue" \
  --output text
```

### Step 2: frontend.yaml をデプロイ（us-east-1）

```bash
# Step 1 で取得した API エンドポイントを指定
API_ENDPOINT=$(aws cloudformation describe-stacks \
  --stack-name talent-management-backend \
  --region ap-northeast-1 \
  --query "Stacks[0].Outputs[?OutputKey=='ApiEndpoint'].OutputValue" \
  --output text)

aws cloudformation deploy \
  --template-file infrastructure/frontend.yaml \
  --stack-name talent-management-frontend \
  --region us-east-1 \
  --parameter-overrides \
    ApiGatewayEndpoint=$API_ENDPOINT
```

### Step 3: フロントエンドアセットをデプロイ

```bash
# S3 バケット名を取得
BUCKET=$(aws cloudformation describe-stacks \
  --stack-name talent-management-frontend \
  --region us-east-1 \
  --query "Stacks[0].Outputs[?OutputKey=='FrontendBucketName'].OutputValue" \
  --output text)

DIST_ID=$(aws cloudformation describe-stacks \
  --stack-name talent-management-frontend \
  --region us-east-1 \
  --query "Stacks[0].Outputs[?OutputKey=='CloudFrontDistributionId'].OutputValue" \
  --output text)

# 静的アセットを S3 にアップロード
aws s3 sync public/ s3://$BUCKET/ --delete

# CloudFront キャッシュを無効化
aws cloudfront create-invalidation \
  --distribution-id $DIST_ID \
  --paths "/*"
```

### Step 4: 初回設定（デプロイ後）

```bash
# SNS サブスクリプション確認メールを受信し、リンクをクリック（必須）
# ※ 確認前はアラーム通知が届かない

# Cognito に初期ユーザー（HR Admin）を作成
aws cognito-idp admin-create-user \
  --user-pool-id {UserPoolId} \
  --username admin@your-company.com \
  --user-attributes \
    Name=email,Value=admin@your-company.com \
    Name=custom:role,Value=hr_admin \
  --temporary-password "TempPass123!"
```

---

## CloudFront キャッシュ動作

| 優先度 | パスパターン | オリジン | キャッシュ TTL | 備考 |
|--------|------------|---------|-------------|------|
| 1 | `/assets/*` | S3 | 86,400秒（1日） | ハッシュファイル名のため長期キャッシュ |
| 2 | `/api/*` | API Gateway | 0秒（無効） | Authorization ヘッダーと全 QS を転送 |
| Default | `*` | S3 | 0秒 | `index.html` を返す（SPA ルーティング） |

---

## DynamoDB テーブル設計（キースキーマ）

### talent-employees

| キー | 属性 | 型 | GSI |
|-----|------|-----|-----|
| PK (HASH) | `employeeId` | String | — |
| — | `departmentId` | String | departmentId-index (PK) |
| — | `employeeId` | String | departmentId-index (SK) |

### talent-skills

| キー | 属性 | 型 | GSI |
|-----|------|-----|-----|
| PK (HASH) | `skillId` | String | — |
| — | `status` | String | status-index (PK) |
| — | `skillId` | String | status-index (SK) |

### talent-departments

| キー | 属性 | 型 |
|-----|------|-----|
| PK (HASH) | `departmentId` | String |

---

## 運用ランブック（主要操作）

| 操作 | コマンド |
|------|---------|
| Lambda コードを更新 | S3 に新 zip をアップロード → CFn 更新（Description 変更） |
| CloudFront キャッシュ全削除 | `aws cloudfront create-invalidation --distribution-id {id} --paths "/*"` |
| Lambda ログ確認 | `aws logs tail /aws/lambda/talent-management-api --follow` |
| Cognito ユーザー一覧 | `aws cognito-idp list-users --user-pool-id {id}` |
