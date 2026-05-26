# NFR Design Patterns — talent-management-system

> **適用範囲**: 本番AWS環境設計。ローカル実装コードには反映しない。  
> **依拠文書**: [nfr-requirements.md](../nfr-requirements/nfr-requirements.md), [tech-stack-decisions.md](../nfr-requirements/tech-stack-decisions.md)

---

## 1. パフォーマンスパターン

### PAT-PERF-001: Lambda Provisioned Concurrency（コールドスタート排除）

**問題**: Lambda のコールドスタートは 500ms〜1秒かかり、p95 500ms 目標を超過するリスクがある。

**解決策**: Provisioned Concurrency を設定し、常時ウォームな Lambda インスタンスを維持する。

```
Lambda 関数: talent-management-api
├── ProvisionedConcurrencyConfig:
│   └── ProvisionedConcurrentExecutions: 2
└── ReservedConcurrentExecutions: 100
```

**トレードオフ**:
- ✅ コールドスタート排除 → p95 500ms 目標を達成
- ⚠️ 2インスタンス常時起動によるコスト増（約 $0.015/時間）
- 適用: バージョン/エイリアスに紐付け（`talent-management-api:production`）

---

### PAT-PERF-002: API Gateway レスポンスキャッシュ（読み取り専用エンドポイント）

**問題**: `GET /api/departments` と `GET /api/skills` は高頻度アクセスだが変更頻度が低い。毎回 Lambda + DynamoDB を呼び出すのは非効率。

**解決策**: API Gateway HTTP API のレスポンスキャッシュを対象エンドポイントのみ有効化する。

| エンドポイント | キャッシュキー | TTL | 無効化トリガー |
|--------------|-------------|-----|--------------|
| `GET /api/departments` | パスのみ | 60秒 | 部署作成・更新・削除時 |
| `GET /api/skills` | `status` クエリパラメータ | 60秒 | スキル承認・却下・マージ時 |

**注意**: キャッシュ無効化（Cache Invalidation）は Lambda から `InvalidateCache` API を呼び出して実施。

---

### PAT-PERF-003: CloudFront エッジキャッシュ（静的アセット）

**問題**: フロントエンドの JS/CSS/HTML をオリジン（S3）から毎回取得するとレイテンシが増加する。

**解決策**: CloudFront のキャッシュ動作（Cache Behavior）を設定する。

| パスパターン | キャッシュ TTL | 備考 |
|------------|-------------|------|
| `/assets/*` | 86,400秒（1日） | バージョニングされたハッシュファイル名 |
| `/index.html` | 0秒 | SPA のルートは常に最新を返す |
| `/api/*` | 0秒 | APIレスポンスはキャッシュしない |

---

## 2. スケーラビリティパターン

### PAT-SCAL-001: Lambda 予約済み同時実行による水平スケール境界

**設計**: Lambda の `ReservedConcurrentExecutions: 100` で同時実行上限を設定し、DynamoDB への過剰スパイクを防止する。

```
リクエスト → API Gateway → Lambda (Max 100 concurrent)
                               ↓
                          DynamoDB (On-Demand)
                          ※ スロットリングされた場合は 429 を返す
```

**超過時の挙動**: 同時実行数 100 を超えたリクエストは API Gateway レベルでスロットリング（429 Too Many Requests）。

---

### PAT-SCAL-002: DynamoDB オンデマンドキャパシティ（自動スケール）

**設計**: 事前のキャパシティ設定なしにトラフィック増加に自動対応する。

- 課金: 読み取り（RCU）・書き込み（WCU）をリクエスト数に応じてオンデマンドで課金
- 突発スパイク: DynamoDB が自動でキャパシティを拡張（上限なし）
- 利点: プロビジョンドキャパシティの過小/過大設定を排除

---

## 3. 回復性パターン（Resilience Patterns）

### PAT-RES-001: ステートレス Lambda による障害分離

**設計**: Lambda 関数はステートレス設計。各リクエストは独立して処理される。

- セッション状態は Lambda 内に持たない → Cognito JWT で代替
- 障害が発生した Lambda インスタンスは破棄され、新しいインスタンスが起動
- DynamoDB との接続は関数起動時に毎回確立（コネクションプールなし・シンプル設計）

---

### PAT-RES-002: SNS Dead Letter Queue（メッセージ保全）

**問題**: SNS → メール通知失敗時にメッセージが喪失するリスク。

**解決策**: SNS トピックに SQS DLQ を設定し、配信失敗メッセージを保全する。

```
Lambda → SNS Topic
              ↓ (配信試行 × 3)
         Email Subscriber
              ↓ (失敗時)
         SQS Dead Letter Queue → アラーム → 運用担当が手動リトライ
```

---

### PAT-RES-003: Lambda タイムアウト設定（無限待機防止）

**設計**: DynamoDB や Cognito の応答が遅延した場合に Lambda が無限待機しないよう、タイムアウトを設定する。

```
Lambda Timeout: 10秒
API Gateway Integration Timeout: 29秒 (HTTP API の最大値)
```

※ Lambda タイムアウト（10秒）が先に作動し、API Gateway に 502 を返す。CloudWatch アラーム `ALARM-003` で検知。

---

### PAT-RES-004: Cognito 障害時のフォールバックなし（明示的失敗）

**設計**: Cognito が利用不能な場合、認証エラー（503）をユーザーに返す。バイパスや代替認証は提供しない。

**理由**: セキュリティ上、認証をバイパスするフォールバックは危険。Cognito の SLA（99.9%）に依存する。

---

## 4. セキュリティパターン

### PAT-SEC-001: JWT ベアラートークン認証（Cognito + API Gateway オーソライザー）

**設計**: すべての `/api/*` エンドポイントに Cognito JWT オーソライザーを適用する。

```
クライアント
  → Authorization: Bearer <access_token>
  → API Gateway
      → Cognito オーソライザー（JWT 検証・有効期限チェック）
          → 検証OK: Lambda 呼び出し（event.requestContext.authorizer.jwt.claims）
          → 検証NG: 401 Unauthorized（Lambda 呼び出しなし）
```

**Lambda 内での認可**: JWT claims から `custom:role`（employee/manager/hr_admin）を取得し、RBAC を実施。

---

### PAT-SEC-002: WAF レート制限 + マネージドルールセット

**設計**: AWS WAF v2 を CloudFront の前段に配置し、2層のセキュリティを実施する。

```
インターネット
  → AWS WAF v2
      ├── AWSManagedRulesCommonRuleSet (XSS・パストラバーサル等)
      ├── AWSManagedRulesSQLiRuleSet (SQLインジェクション)
      └── レートベースルール (5分間で 1000 req/IP 超過 → ブロック)
  → CloudFront
```

---

### PAT-SEC-003: IAM 最小権限（Lambda 実行ロール）

**設計**: Lambda 実行ロールは対象 DynamoDB テーブルへのアクセスと SNS publish のみ許可する。

```yaml
# 許可するアクション（例）
- dynamodb:GetItem / PutItem / UpdateItem / DeleteItem / Query / Scan
  Resource: arn:aws:dynamodb:*:*:table/talent-*
- sns:Publish
  Resource: arn:aws:sns:*:*:talent-management-*
- xray:PutTraceSegments / PutTelemetryRecords
- logs:CreateLogGroup / CreateLogStream / PutLogEvents
- cloudwatch:PutMetricData
  Namespace: TalentManagement/*
```

---

### PAT-SEC-004: CloudFront セキュリティヘッダーポリシー

**設計**: CloudFront レスポンスヘッダーポリシーで全レスポンスにセキュリティヘッダーを付与する。

| ヘッダー | 値 |
|--------|-----|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `X-XSS-Protection` | `1; mode=block` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'` |

---

## 5. オブザーバビリティパターン

### PAT-OBS-001: 構造化ログ（JSON）+ X-Ray 相関

**設計**: Lambda のすべてのログを JSON 形式で出力し、X-Ray のトレース ID と相関させる。

```json
{
  "timestamp": "2026-05-22T10:00:00.000Z",
  "level": "INFO",
  "traceId": "1-xxxxxxxx-xxxxxxxxxxxxxxxxxxxxxxxx",
  "requestId": "abc123",
  "userId": "emp-001",
  "action": "GET /api/employees",
  "durationMs": 42,
  "message": "Employee list retrieved"
}
```

---

### PAT-OBS-002: カスタムメトリクス PutMetricData パターン

**設計**: ビジネスレベルのメトリクスを Lambda から CloudWatch に送信する。

```
Lambda 処理完了時:
  → cloudwatch.putMetricData({
      Namespace: "TalentManagement/Auth",
      MetricName: "LoginFailureCount",
      Value: 1,
      Dimensions: [{ Name: "Environment", Value: "production" }]
    })
```

送信タイミング:
- `LoginFailureCount`: 認証失敗時（401 返却後）
- `PendingSkillApprovalCount`: スキル申請作成時（+1）/ 承認・却下時（-1）
- `ActiveSessionCount`: Cognito ログイン成功時（+1）/ トークン失効検知時（-1、概算）
