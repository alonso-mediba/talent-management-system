# Infrastructure Design 計画 — talent-management-system

**注意**: 本番AWS環境向けの設計ドキュメントおよびCFnテンプレートとして生成する。ローカル実装コードには反映しない。  
**参照**: [NFR Design](../talent-management-system/nfr-design/)

## 実行チェックリスト

- [x] Infrastructure Design 確認事項の質問回答
- [x] infrastructure-design.md 生成
- [x] deployment-architecture.md 生成
- [x] infrastructure/frontend.yaml (CFn テンプレート) 生成

---

## 質問セクション

---

### Question 1 — デプロイ環境構成
何環境を構築しますか？

A) 本番のみ（`production`）— 1スタック構成
B) ステージング ＋ 本番（`staging` / `production`）— 2スタック構成
C) 開発 ＋ ステージング ＋ 本番（`dev` / `staging` / `production`）— 3スタック構成
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

---

### Question 2 — AWS リージョン
デプロイ先の AWS リージョンはどこですか？

A) ap-northeast-1（東京）
B) ap-northeast-3（大阪）
C) us-east-1（バージニア北部）
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

---

### Question 3 — カスタムドメイン
CloudFront にカスタムドメインを設定しますか？

A) カスタムドメインなし — CloudFront のデフォルトドメイン（`xxx.cloudfront.net`）を使用
B) カスタムドメインあり — Route 53 + ACM 証明書を使用（ドメイン名を `[Answer]:` に記述）
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

---

### Question 4 — CFn スタック分割方針
CloudFormation テンプレートをどのように構成しますか？

A) 単一テンプレート — `infrastructure/main.yaml` に全リソースを定義（シンプル・小規模向け）
B) 2分割 — `infrastructure/frontend.yaml`（S3/CloudFront/WAF）＋ `infrastructure/backend.yaml`（Lambda/API GW/DynamoDB/Cognito/SNS）
C) 機能別分割 — ネットワーク・認証・データ・アプリ・監視を別テンプレートに分割（ネストスタック）
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: B
