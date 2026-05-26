# 技術スタック決定記録 (Tech Stack Decisions) — talent-management-system

> **目的**: 各技術選択の根拠と却下した選択肢を記録する。  
> **適用範囲**: 本番AWS環境設計。ローカル実装コードには反映しない。

---

## フロントエンド

### TSD-FE-001: 静的ホスティング — Amazon S3 + CloudFront

| 項目 | 内容 |
|------|------|
| **決定** | Amazon S3（静的コンテンツ）+ Amazon CloudFront（CDN・HTTPS終端） |
| **理由** | - サーバーレスでインフラ運用コストゼロ<br>- CloudFront で p95 レスポンスタイム目標（500ms）を達成<br>- OAC（Origin Access Control）により S3 への直接アクセスをブロック可能<br>- 技術環境ドキュメントの指定構成 |
| **却下した選択肢** | EC2/ECS でのサーバー配信 — 運用コスト増・スケーリング設定が必要 |
| **設定詳細** | - S3バケット: パブリックアクセスブロック有効<br>- CloudFront: HTTPS Only、TLS 1.2 最低、OAC 設定<br>- キャッシュ: 静的アセット TTL 86400s、index.html TTL 0 |

### TSD-FE-002: WAF — AWS WAF v2

| 項目 | 内容 |
|------|------|
| **決定** | AWS WAF v2 を CloudFront に適用（標準マネージドルールセット） |
| **理由** | - SQLインジェクション・XSS 等の一般的な攻撃を低コストで防御<br>- CloudFront との統合が容易<br>- NFR-SEC-005 の要件（標準構成B）に対応 |
| **適用ルール** | - `AWSManagedRulesCommonRuleSet`<br>- `AWSManagedRulesSQLiRuleSet` |
| **却下した選択肢** | VPC + Lambda 内配置（強化構成C）— 社内PoC規模では過剰 |

---

## バックエンド

### TSD-BE-001: APIサーバー — AWS Lambda + API Gateway (HTTP API)

| 項目 | 内容 |
|------|------|
| **決定** | AWS Lambda（Node.js 20.x）+ API Gateway HTTP API |
| **理由** | - サーバーレスで運用管理不要<br>- 100ユーザー規模では同時実行数制限内に収まる<br>- HTTP API は REST API より低レイテンシ・低コスト<br>- 技術環境ドキュメントの指定構成 |
| **却下した選択肢** | EC2/ECS — 24/7 稼働コストが高い。App Runner — コールドスタートの制御が難しい |
| **設定詳細** | - ランタイム: `nodejs20.x`<br>- メモリ: 256MB（スキャン系は512MBを検討）<br>- タイムアウト: 10秒<br>- 予約済み同時実行: 100<br>- X-Ray: アクティブトレーシング有効 |

### TSD-BE-002: 実行時環境 — Node.js 20.x LTS

| 項目 | 内容 |
|------|------|
| **決定** | Node.js 20.x LTS |
| **理由** | - ローカル実装コードと同一ランタイム（一貫性確保）<br>- AWS Lambda の LTS サポート対象<br>- TypeScript 5.x との互換性 |
| **却下した選択肢** | Node.js 18.x — EOL が近い。Node.js 22.x — Lambda サポート確認が必要 |

---

## データストア

### TSD-DB-001: メインデータベース — Amazon DynamoDB

| 項目 | 内容 |
|------|------|
| **決定** | Amazon DynamoDB（オンデマンドモード、AES-256 暗号化） |
| **理由** | - サーバーレスアーキテクチャとの親和性が高い<br>- オンデマンドモードで 100ユーザー規模のコストを最適化<br>- マルチAZ 可用性が自動保証<br>- 技術環境ドキュメントの指定構成 |
| **却下した選択肢** | Amazon RDS — Lambda との接続管理（コネクションプーリング）が複雑。ElastiCache — メインDBとして不適切 |
| **設定詳細** | - 課金モード: `PAY_PER_REQUEST`<br>- 暗号化: `SSE_ENABLED`（AWS管理キー）<br>- バックアップ: なし（PoC構成。本番化時に PITR 有効化を推奨）<br>- ポイントインタイムリカバリ: 無効（PoC） |

### TSD-DB-002: テーブル設計方針 — シングルテーブル vs マルチテーブル

| 項目 | 内容 |
|------|------|
| **決定** | エンティティごとに個別テーブルを作成（マルチテーブル設計） |
| **理由** | - ローカル実装の JSON ファイル構造（employees.json / skills.json / departments.json）と対応させることで移行が容易<br>- チームの DynamoDB 習熟度を考慮し、シングルテーブル設計の複雑性を避ける |
| **テーブル構成** | `talent-employees`、`talent-skills`、`talent-departments`、`talent-sessions`（セッション用） |

---

## 認証・認可

### TSD-AUTH-001: 認証 — Amazon Cognito User Pools

| 項目 | 内容 |
|------|------|
| **決定** | Amazon Cognito User Pools（ホストされた UI は不使用、API 認証のみ） |
| **理由** | - マネージドサービスで認証インフラ運用不要<br>- JWT アクセストークン発行（有効期限 1時間）<br>- Lambda との統合が容易（API Gateway Cognito オーソライザー）<br>- 技術環境ドキュメントの指定構成 |
| **却下した選択肢** | カスタム JWT 実装 — 暗号ライブラリが必要（外部パッケージ禁止制約に抵触可能性）。Firebase Auth — AWS 外部依存 |
| **設定詳細** | - アクセストークン有効期限: 1時間<br>- リフレッシュトークン有効期限: 30日<br>- パスワードポリシー: 最小8文字、大文字・小文字・数字を含む<br>- MFA: 無効（PoC構成） |

---

## 通知

### TSD-NOTIF-001: 通知サービス — Amazon SNS

| 項目 | 内容 |
|------|------|
| **決定** | Amazon SNS（メール通知トピック） |
| **理由** | - スキル承認待ち通知・システムアラーム通知に使用<br>- Lambda との統合が容易<br>- 技術環境ドキュメントの指定構成 |
| **設定詳細** | - トピック: `talent-management-alerts`（運用アラーム）<br>- トピック: `talent-management-notifications`（スキル承認通知）<br>- SNS publish 失敗時: Dead Letter Queue (SQS) でメッセージ保全 |

---

## 監視・オブザーバビリティ

### TSD-OBS-001: 監視 — Amazon CloudWatch + AWS X-Ray

| 項目 | 内容 |
|------|------|
| **決定** | CloudWatch メトリクス・アラーム・Logs ＋ AWS X-Ray |
| **理由** | - NFR要件（詳細監視C）に対応<br>- カスタムメトリクス（ログイン失敗・承認待ち件数）を PutMetricData で記録<br>- X-Ray でエンドツーエンドのレイテンシ分析が可能<br>- AWS ネイティブのため追加コスト最小 |
| **設定詳細** | - ログ保持期間: 30日<br>- X-Ray サンプリング: デフォルト（5 req/s + 5%）<br>- カスタムメトリクス名前空間: `TalentManagement/Auth`、`TalentManagement/Skills` |

---

## IaC（Infrastructure as Code）

### TSD-IAC-001: インフラ管理 — AWS CloudFormation

| 項目 | 内容 |
|------|------|
| **決定** | AWS CloudFormation（YAML テンプレート） |
| **理由** | - AWS ネイティブの IaC ツール。追加ツールのインストール不要<br>- Change Sets によるデプロイ前の差分確認が可能<br>- NFR-MAIN-001 の要件 |
| **却下した選択肢** | Terraform — HCL の習熟コストと追加インストールが必要。AWS CDK — TypeScript で書けるが CDK 実行環境が必要 |
| **テンプレート構成** | `infrastructure/main.yaml`（スタック定義）を中心に、必要に応じてネストスタックで分割 |

---

## アーキテクチャ全体図

```
ユーザー（ブラウザ）
    │ HTTPS
    ▼
[AWS WAF v2] ← SQLi / XSS ブロック
    │
    ▼
[Amazon CloudFront]
├─── キャッシュ: 静的アセット（TTL 86400s）
├─── セキュリティヘッダーポリシー
└─── Origin: S3（OAC） ──── [S3] 静的ファイル (index.html, *.js)
     Origin: API Gateway ─── [API Gateway HTTP API]
                                    │ Cognito オーソライザー
                                    ▼
                              [AWS Lambda]（Node.js 20.x）
                              ├─── [DynamoDB] ← 暗号化 AES-256
                              ├─── [Cognito User Pools] ← 認証
                              ├─── [SNS] ← 通知
                              └─── [CloudWatch / X-Ray] ← 監視
```

---

## 決定サマリー

| カテゴリ | 選択技術 | バージョン / モード |
|---------|---------|-----------------|
| フロントエンドホスティング | S3 + CloudFront | — |
| WAF | AWS WAF v2（標準ルール） | AWSManagedRulesCommonRuleSet, SQLiRuleSet |
| APIサーバー | Lambda + API Gateway HTTP API | Node.js 20.x |
| データベース | DynamoDB | オンデマンド / AES-256 / PITRなし |
| 認証 | Cognito User Pools | アクセストークン1時間 |
| 通知 | SNS | メールサブスクリプション |
| 監視 | CloudWatch + X-Ray | 詳細監視・ログ保持30日 |
| IaC | CloudFormation | YAML |
