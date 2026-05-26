# NFR Design 計画 — talent-management-system

**注意**: 本番AWS環境向けの設計ドキュメントとして生成する。ローカル実装コードには反映しない。  
**参照**: [NFR Requirements](../talent-management-system/nfr-requirements/nfr-requirements.md)

## 実行チェックリスト

- [x] NFR Design 確認事項の質問回答
- [x] nfr-design-patterns.md 生成
- [x] logical-components.md 生成

---

## 質問セクション

---

### Question 1 — Lambda コールドスタート対策
100ユーザーの同時接続・p95 500ms 目標において、Lambda のコールドスタート（初回起動遅延: 通常500ms〜1秒）が p95 目標に影響する可能性があります。対策を教えてください。

A) 対策なし — コールドスタートを許容する（PoC 構成として割り切る）
B) Provisioned Concurrency — 常時ウォーム状態を保つ（最小2インスタンス）。コスト増加あり
C) スケジュールされた Warmer — CloudWatch Events で定期的に Lambda を呼び出しウォームアップを維持
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: B

---

### Question 2 — DynamoDB アクセスパターンと GSI 設計
社員検索（部署・スキルAND検索）を DynamoDB で実現するためにはアクセスパターンの設計が必要です。方針を教えてください。

A) フルスキャン — `Scan` オペレーションで全件取得後にアプリ側でフィルタリング（100人規模なら許容範囲）
B) GSI 設計 — `departmentId-index`（部署絞り込み用）GSI を作成し、スキルはアプリ側フィルタリング
C) GSI ＋ 複合設計 — B に加え、スキル検索用の GSI または スキルIDをSortKeyに含む設計を追加
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: B

---

### Question 3 — 本番環境のセッション管理方式
ローカル実装ではインメモリ Map でセッションを管理していますが、Lambda はステートレスのため、本番環境では別のセッション管理が必要です。方針を教えてください。

A) Cognito JWT のみ — Lambda で Cognito アクセストークン（JWT）を検証する。DynamoDB セッションテーブルは不要
B) Cognito JWT ＋ DynamoDB セッション — JWT 検証後、DynamoDB の `talent-sessions` テーブルでセッション状態を管理（強制ログアウト・ブラックリスト機能に対応）
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

---

### Question 4 — API Gateway レスポンスキャッシュ
部署一覧（`GET /api/departments`）や承認済みスキル一覧（`GET /api/skills`）は頻繁に参照される一方、変更頻度は低いため、API Gateway キャッシュが有効な候補です。

A) キャッシュなし — すべてのリクエストを Lambda に転送（シンプルさ優先）
B) 部分キャッシュ — `GET /api/departments` と `GET /api/skills` に TTL 60秒のキャッシュを設定
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: B
