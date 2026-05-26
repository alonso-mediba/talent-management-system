# NFR Requirements 計画 — talent-management-system

**注意**: 本番AWS環境向けの設計ドキュメントとして生成する。ローカル実装コードには反映しない。  
**参照**: [技術環境ドキュメント](../../../docs/writing-inputs/mediba-talent-tech-env.md)

## 実行チェックリスト

- [x] NFR確認事項の質問回答
- [x] nfr-requirements.md 生成
- [x] tech-stack-decisions.md 生成

---

## 既定値（技術環境ドキュメントより）

以下は既に確定済みのため質問不要：

| NFR | 値 |
|-----|-----|
| APIレスポンスタイム | p95 500ms以内 |
| 同時接続 | 100ユーザー |
| DynamoDB暗号化 | 保存時暗号化（AES-256） |
| 認証トークン有効期限 | 1時間 |
| 可用性 | 99.9% |
| AWS構成 | S3+CloudFront / API Gateway+Lambda / DynamoDB / Cognito / SNS |

---

## 質問セクション

---

### Question 1
CloudWatch の監視・アラート設計について教えてください。

A) 基本監視 — Lambda エラー率・スロットリング・DynamoDB 読み書きエラーの標準アラームのみ
B) 標準監視 — A ＋ API Gateway 4xx/5xx エラー率・レイテンシ p95・Lambda 実行時間アラーム
C) 詳細監視 — B ＋ カスタムメトリクス（ログイン失敗数・スキル承認待ち数）・X-Ray トレーシング
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: C

---

### Question 2
DynamoDB のバックアップ戦略を教えてください。

A) PITR のみ — Point-in-Time Recovery を有効化（最大35日間の任意時点への復元）
B) PITR ＋ オンデマンドバックアップ — PITR に加え、デプロイ前後に手動スナップショット
C) バックアップなし（PoC相当） — コスト削減のためバックアップ設定は省略
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: C

---

### Question 3
セキュリティ境界の設計を教えてください。

A) 最小構成 — API Gateway の使用量プラン（レート制限）のみ
B) 標準構成 — A ＋ AWS WAF（SQLインジェクション・XSSルールセット）+ CloudFront セキュリティヘッダー
C) 強化構成 — B ＋ VPC 内に Lambda 配置 + セキュリティグループ + VPC エンドポイント（DynamoDB）
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: B

---

### Question 4
CloudWatch Logs の保持期間を教えてください。

A) 30日
B) 90日
C) 1年
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A
