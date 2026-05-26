# インフラストラクチャ設計 — talent-management-system

> **適用範囲**: 本番AWS環境設計。ローカル実装コードには反映しない。  
> **環境**: production のみ  
> **プライマリリージョン**: ap-northeast-1（東京）  
> **カスタムドメイン**: なし（CloudFront デフォルトドメイン使用）  
> **CFn 構成**: 2スタック（frontend.yaml / backend.yaml）

---

## 1. スタック構成概要

| スタック | ファイル | デプロイ先リージョン | 主要リソース |
|---------|---------|------------------|------------|
| Frontend | `infrastructure/frontend.yaml` | **us-east-1** | S3, CloudFront, WAF v2, SecurityHeadersPolicy |
| Backend | `infrastructure/backend.yaml` | **ap-northeast-1** | Cognito, DynamoDB, Lambda, API Gateway, SNS, CloudWatch |

> **⚠️ 重要**: WAF v2 の `CLOUDFRONT` スコープは **us-east-1** でのみ作成可能。  
> CloudFront は グローバルサービスだが、制御リソース（WAF含む）は us-east-1 で管理される。  
> したがって `frontend.yaml` は `--region us-east-1` でデプロイすること。

---

## 2. デプロイ順序

```
Step 1: backend.yaml を ap-northeast-1 にデプロイ
        → Output: ApiEndpoint, UserPoolId, UserPoolClientId

Step 2: frontend.yaml を us-east-1 にデプロイ
        → Parameter: ApiGatewayEndpoint = Step1 の ApiEndpoint
        → Output: CloudFrontURL, FrontendBucketName
```

---

## 3. リソース一覧

### 3.1 frontend.yaml（us-east-1）

| リソース | 論理 ID | 説明 |
|---------|--------|------|
| `AWS::S3::Bucket` | FrontendBucket | 静的アセット（SPA）格納 |
| `AWS::S3::Bucket` | LogsBucket | CloudFront・S3 アクセスログ（保持 30日） |
| `AWS::S3::BucketPolicy` | FrontendBucketPolicy | OAC からの GetObject のみ許可 |
| `AWS::CloudFront::OriginAccessControl` | FrontendOAC | S3 への署名付きリクエスト（sigv4） |
| `AWS::CloudFront::ResponseHeadersPolicy` | SecurityHeadersPolicy | HSTS, X-Frame-Options, CSP 等 |
| `AWS::CloudFront::OriginRequestPolicy` | ApiOriginRequestPolicy | Authorization ヘッダー + クエリ文字列を API Gateway に転送 |
| `AWS::WAFv2::WebACL` | WebACL | CommonRuleSet + SQLiRuleSet + レート制限（1000 req/5min/IP） |
| `AWS::CloudFront::Distribution` | CloudFrontDistribution | S3（静的）+ API Gateway（/api/*）のオリジン統合 |

### 3.2 backend.yaml（ap-northeast-1）

| リソース | 論理 ID | 説明 |
|---------|--------|------|
| `AWS::Cognito::UserPool` | UserPool | 認証 User Pool（管理者のみユーザー作成） |
| `AWS::Cognito::UserPoolClient` | UserPoolClient | API 用クライアント（USER_PASSWORD_AUTH） |
| `AWS::DynamoDB::Table` | EmployeesTable | `talent-employees`（GSI: departmentId-index） |
| `AWS::DynamoDB::Table` | SkillsTable | `talent-skills`（GSI: status-index） |
| `AWS::DynamoDB::Table` | DepartmentsTable | `talent-departments` |
| `AWS::SQS::Queue` | NotificationsDLQ | SNS 通知失敗時のデッドレターキュー |
| `AWS::SQS::Queue` | AlertsDLQ | SNS アラート失敗時のデッドレターキュー |
| `AWS::SNS::Topic` | NotificationsTopic | スキル承認通知トピック |
| `AWS::SNS::Topic` | AlertsTopic | 運用アラームトピック |
| `AWS::IAM::Role` | LambdaExecutionRole | Lambda 実行ロール（最小権限） |
| `AWS::Logs::LogGroup` | LambdaLogGroup | `/aws/lambda/talent-management-api`（保持 30日） |
| `AWS::Logs::LogGroup` | ApiGatewayLogGroup | `/aws/apigateway/talent-management`（保持 30日） |
| `AWS::Lambda::Function` | ApiFunction | `talent-management-api`（Node.js 20.x, arm64, 256MB） |
| `AWS::Lambda::Version` | ApiFunctionVersion | Lambda バージョン（DeletionPolicy: Retain） |
| `AWS::Lambda::Alias` | ProductionAlias | `production` エイリアス（Provisioned Concurrency: 2） |
| `AWS::ApiGatewayV2::Api` | HttpApi | HTTP API |
| `AWS::ApiGatewayV2::Authorizer` | CognitoAuthorizer | Cognito JWT オーソライザー |
| `AWS::ApiGatewayV2::Integration` | LambdaIntegration | Lambda Proxy 統合（エイリアス ARN） |
| `AWS::ApiGatewayV2::Route` | LoginRoute | `POST /api/auth/login`（認証不要） |
| `AWS::ApiGatewayV2::Route` | DefaultRoute | `$default`（JWT 認証必須） |
| `AWS::ApiGatewayV2::Stage` | DefaultStage | `$default`（AutoDeploy: true, スロットリング設定） |
| `AWS::Lambda::Permission` | ApiGatewayLambdaPermission | API Gateway → Lambda 呼び出し許可 |
| `AWS::CloudWatch::Alarm` | LambdaErrorAlarm〜DynamoDBSystemErrorAlarm | 8 件のアラーム（全て AlertsTopic に通知） |

---

## 4. 主要設計決定

### 4.1 Lambda コードデプロイ方式
Lambda 関数のデプロイパッケージ（`talent-management-api.zip`）は S3 バケットに事前アップロードが必要。  
`LambdaCodeBucket` / `LambdaCodeKey` パラメータで指定する。

```bash
# デプロイ手順例
aws s3 cp dist/talent-management-api.zip s3://{bucket}/talent-management-api.zip
aws cloudformation deploy \
  --template-file infrastructure/backend.yaml \
  --stack-name talent-management-backend \
  --region ap-northeast-1 \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides \
    LambdaCodeBucket={bucket} \
    LambdaCodeKey=talent-management-api.zip \
    AlertEmail=ops@example.com \
    NotificationEmail=hr@example.com
```

### 4.2 Lambda バージョン管理
`ApiFunctionVersion` の `Description` を変更することで新しいバージョンが発行される。  
コードを更新するたびに `Description` に異なる値（例: デプロイタイムスタンプ）を指定すること。

### 4.3 API Gateway キャッシュの扱い
HTTP API は API Gateway レベルのレスポンスキャッシュをサポートしない。  
`GET /api/departments` / `GET /api/skills` のキャッシュは Lambda 内メモリキャッシュ（TTL 60秒）で実装する。  
Provisioned Concurrency（常時ウォーム 2インスタンス）により in-memory キャッシュの効果が持続する。

### 4.4 CloudFront と API Gateway の Authorization ヘッダー転送
`ApiOriginRequestPolicy` により `Authorization` ヘッダーと全クエリ文字列を API Gateway に転送する。  
これにより Cognito JWT バリデーションが API Gateway（+Lambda）で機能する。

### 4.5 SNS サブスクリプション確認
`AlertsTopic` / `NotificationsTopic` の Email サブスクリプションは、  
スタックデプロイ後に AWS からの確認メールをクリックして有効化する必要がある。  
確認前はアラーム通知が届かないことに注意。
