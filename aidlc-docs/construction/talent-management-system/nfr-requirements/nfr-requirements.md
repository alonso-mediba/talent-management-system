# 非機能要件 (NFR Requirements) — talent-management-system

> **適用範囲**: 本番AWS環境設計に適用する。ローカル実装コードには反映しない。

---

## 1. パフォーマンス要件

| ID | 要件 | 目標値 | 測定方法 |
|----|------|--------|---------|
| NFR-PERF-001 | APIレスポンスタイム（p95） | 500ms以内 | CloudWatch Metric: `Latency` (API Gateway) |
| NFR-PERF-002 | APIレスポンスタイム（p99） | 1,000ms以内 | CloudWatch Metric: `Latency` (API Gateway) |
| NFR-PERF-003 | 同時接続ユーザー数 | 100ユーザー | Lambda 同時実行数の予約設定で保証 |
| NFR-PERF-004 | Lambda 最大実行時間 | 10秒（タイムアウト） | Lambda タイムアウト設定 |
| NFR-PERF-005 | DynamoDB 読み取りレイテンシ（p99） | 10ms以内 | CloudWatch Metric: `SuccessfulRequestLatency` |

---

## 2. スケーラビリティ要件

| ID | 要件 | 設計方針 |
|----|------|---------|
| NFR-SCAL-001 | Lambdaの自動スケーリング | 同時実行数 100 を予約済み同時実行として設定し上限とする |
| NFR-SCAL-002 | DynamoDB キャパシティ | オンデマンドモード（PAY_PER_REQUEST）を採用。トラフィック急増に自動対応 |
| NFR-SCAL-003 | API Gateway スロットリング | デフォルトレート: 100 req/s、バースト: 200 req/s |
| NFR-SCAL-004 | CloudFront キャッシュ | 静的アセット: TTL 86,400秒（1日）、APIレスポンス: TTL 0（キャッシュ無効） |

---

## 3. 可用性要件

| ID | 要件 | 目標値 | 備考 |
|----|------|--------|------|
| NFR-AVAIL-001 | サービス可用性 | 99.9% / 月 | ≒ 月次ダウンタイム 43.8分以内 |
| NFR-AVAIL-002 | RTO（目標復旧時間） | 1時間 | Lambda/API Gateway 再デプロイ対応 |
| NFR-AVAIL-003 | RPO（目標復旧時点） | N/A（バックアップなし・PoC構成） | 本番化時に PITR 有効化を検討 |
| NFR-AVAIL-004 | マルチAZ | Lambda・DynamoDB はAWSマネージドによりマルチAZ保証済み | 追加設定不要 |

---

## 4. セキュリティ要件

| ID | 要件 | 実装方針 |
|----|------|---------|
| NFR-SEC-001 | 認証 | Cognito User Pools + JWT (アクセストークン有効期限: 1時間) |
| NFR-SEC-002 | 認可 | Lambda 内での Role ベースアクセス制御（employee / manager / hr_admin） |
| NFR-SEC-003 | 通信暗号化 | HTTPS 強制（CloudFront + API Gateway: TLS 1.2以上） |
| NFR-SEC-004 | データ暗号化 | DynamoDB 保存時暗号化: AWS管理キー（AES-256） |
| NFR-SEC-005 | WAF | AWS WAF v2 を CloudFront に適用<br>- `AWSManagedRulesCommonRuleSet`（XSS・一般的な脅威）<br>- `AWSManagedRulesSQLiRuleSet`（SQLインジェクション） |
| NFR-SEC-006 | レート制限 | API Gateway 使用量プラン: 1IPあたり 100 req/s / バースト 200 |
| NFR-SEC-007 | セキュリティヘッダー | CloudFront レスポンスヘッダーポリシー:<br>- `Strict-Transport-Security: max-age=31536000`<br>- `X-Content-Type-Options: nosniff`<br>- `X-Frame-Options: DENY`<br>- `Content-Security-Policy: default-src 'self'` |
| NFR-SEC-008 | Cookie 設計 | HttpOnly; SameSite=Strict; Secure; Path=/ （ローカル認証セッション管理） |
| NFR-SEC-009 | IAM 最小権限 | Lambda 実行ロール: DynamoDB 対象テーブルへのみ read/write 許可。SNS publish のみ許可 |
| NFR-SEC-010 | シークレット管理 | Cognito クライアントID・シークレットは AWS Systems Manager Parameter Store (SecureString) で管理 |

---

## 5. 信頼性要件

| ID | 要件 | 実装方針 |
|----|------|---------|
| NFR-REL-001 | Lambda エラー時のリトライ | API Gateway 経由の同期呼び出しのためリトライなし（冪等性はハンドラ側で担保） |
| NFR-REL-002 | SNS 通知失敗 | Dead Letter Queue (SQS) を設定しメッセージ喪失を防止 |
| NFR-REL-003 | DynamoDB バックアップ | バックアップなし（PoC構成）。本番化時に PITR 有効化を推奨 |
| NFR-REL-004 | デプロイ | CloudFormation Change Sets を使用したブルー/グリーンデプロイ対応 |
| NFR-REL-005 | 依存サービス障害 | Cognito 障害時はユーザーにエラーを返す（フォールバックなし）。Lambda タイムアウト設定で無限待機を防止 |

---

## 6. 監視・オブザーバビリティ要件

> **選択**: 詳細監視（C）— カスタムメトリクス + AWS X-Ray トレーシング

### 6.1 CloudWatch アラーム

| アラーム ID | 対象 | メトリクス | 閾値 | アクション |
|------------|------|----------|------|----------|
| ALARM-001 | Lambda | `Errors` | 1分間エラー率 > 5% | SNS通知（運用担当メール） |
| ALARM-002 | Lambda | `Throttles` | 1分間スロットリング回数 > 10 | SNS通知 |
| ALARM-003 | Lambda | `Duration` p99 | > 5,000ms | SNS通知 |
| ALARM-004 | API Gateway | `5XXError` | 1分間 5xx率 > 1% | SNS通知 |
| ALARM-005 | API Gateway | `4XXError` | 1分間 4xx率 > 10% | SNS通知 |
| ALARM-006 | API Gateway | `Latency` p95 | > 500ms | SNS通知 |
| ALARM-007 | DynamoDB | `SystemErrors` | 1分間 > 0 | SNS通知 |
| ALARM-008 | DynamoDB | `SuccessfulRequestLatency` p99 | > 10ms | SNS通知 |

### 6.2 カスタムメトリクス

| メトリクス名 | 名前空間 | 説明 | 記録タイミング |
|------------|---------|------|--------------|
| `LoginFailureCount` | `TalentManagement/Auth` | ログイン失敗回数 | 認証失敗時に Lambda から PutMetricData |
| `PendingSkillApprovalCount` | `TalentManagement/Skills` | スキル承認待ち件数 | スキル申請作成時・承認/却下時 |
| `ActiveSessionCount` | `TalentManagement/Auth` | アクティブセッション数（概算） | ログイン成功・ログアウト時 |

### 6.3 AWS X-Ray トレーシング

- Lambda のアクティブトレーシングを有効化（`tracing: Active`）
- API Gateway X-Ray トレーシングを有効化
- DynamoDB へのリクエストをサブセグメントとして記録

### 6.4 CloudWatch Logs

| ログソース | ロググループ | 保持期間 |
|----------|------------|--------|
| Lambda 関数 | `/aws/lambda/talent-management-*` | **30日** |
| API Gateway | `API-Gateway-Execution-Logs_*` | **30日** |
| CloudFront | S3バケットへ配信ログ保存 | **30日** |

---

## 7. 保守性要件

| ID | 要件 | 実装方針 |
|----|------|---------|
| NFR-MAIN-001 | インフラ管理 | CloudFormation による IaC（全リソースをテンプレート管理） |
| NFR-MAIN-002 | デプロイ手順 | `aws cloudformation deploy` コマンド一発でデプロイ可能 |
| NFR-MAIN-003 | ログの構造化 | Lambda ログは JSON 形式（`timestamp`, `level`, `requestId`, `message`） |
| NFR-MAIN-004 | 環境変数管理 | テーブル名・Cognito設定はすべて Lambda 環境変数で管理（ハードコード禁止） |

---

## 8. ユーザビリティ要件

| ID | 要件 | 基準 |
|----|------|------|
| NFR-UX-001 | 初期ページロード | CloudFront キャッシュヒット時 < 500ms |
| NFR-UX-002 | APIレスポンス表示 | ローディングスピナーを200ms後に表示（p95 500ms目標のため体感遅延を緩和） |
| NFR-UX-003 | エラーメッセージ | ユーザー向けエラーは日本語で表示。技術的詳細はログのみ |
| NFR-UX-004 | 対応ブラウザ | Chrome 最新版・Firefox 最新版・Edge 最新版 |

---

## 9. コンプライアンス要件

| ID | 要件 | 対応方針 |
|----|------|---------|
| NFR-COMP-001 | 個人情報保護 | 社内システムのため社内セキュリティポリシー準拠。パスワードはハッシュ化（SHA-256+salt）のみ保存 |
| NFR-COMP-002 | アクセス監査 | CloudWatch Logs により全APIリクエスト（requestId・ユーザーID・エンドポイント）を記録 |
| NFR-COMP-003 | AWS セキュリティ | AWS Well-Architected Framework セキュリティ柱に準拠 |
