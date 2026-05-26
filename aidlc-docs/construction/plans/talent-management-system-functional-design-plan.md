# Functional Design 計画 — talent-management-system

## 実行チェックリスト

- [x] ビジネスロジック上の決定事項の確認
- [x] business-logic-model.md 生成
- [x] business-rules.md 生成
- [x] domain-entities.md 生成
- [x] frontend-components.md 生成

---

## 質問セクション

---

### Question 1
パスワードのハッシュ化アルゴリズムを教えてください（Node.js 標準 `crypto` モジュールのみ使用可）。

A) `crypto.scrypt` — メモリハード関数。ブルートフォース耐性が高い（推奨）
B) `crypto.pbkdf2` — 広く使われる標準的なKDF
C) `crypto.createHash('sha256')` — 最もシンプルだが saltなしは脆弱（PoC向け）
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: C

---

### Question 2
APIエラーレスポンスのJSON形式を教えてください。

A) シンプル形式
```json
{ "error": "メッセージ" }
```

B) 詳細形式
```json
{ "error": { "code": "NOT_FOUND", "message": "社員が見つかりません" } }
```

C) RFC 7807 (Problem Details) 形式
```json
{ "type": "about:blank", "title": "Not Found", "status": 404, "detail": "..." }
```

X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

---

### Question 3
`GET /api/employees/:id` のレスポンスで、`pendingSkills` をどのように扱いますか？

A) 本人のみ表示 — ログインユーザー自身のプロフィールを取得する場合のみ `pendingSkills` を含める。他の社員には含めない
B) manager/hr_admin のみ表示 — 管理者ロールには `pendingSkills` を含め、一般社員には含めない
C) 常に非表示 — `pendingSkills` はAPIレスポンスに含めない。管理画面は承認待ちタグ一覧API（`/api/skills/pending`）で確認する
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: 本人と管理者／人事のみに表示、他の一般社員に見えない

---

### Question 4
同名スキルタグが既に存在する場合の重複登録の扱いを教えてください。

A) エラー — 既存タグ（approved/pending/rejected を問わず）と同名の場合は 409 Conflict を返す
B) 既存タグを返す — 同名の承認済みタグが存在する場合は、新規作成せずその既存タグを返す。pendingの場合は既存のpendingタグを返す
C) 無条件作成 — 重複チェックなしで新規タグとして作成する（表記揺れは管理者が後で統合）
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: B

---

### Question 5
フロントエンドSPA（`public/js/app.js`）のページ構成を教えてください。

A) シンプル（4画面）
```
/login            ログイン
/employees        社員一覧・検索
/employees/:id    社員詳細
/admin            管理画面（スキルタグ承認・社員登録・部署管理）
```

B) 詳細分割（7画面）
```
/login
/employees        社員一覧・検索
/employees/:id    社員詳細
/employees/new    社員登録（hr_admin）
/employees/:id/edit 社員編集（manager/hr_admin）
/skills           スキルタグ管理（manager/hr_admin）
/departments      部署管理（hr_admin）
```

C) ダッシュボード型
```
/login
/               ダッシュボード（ログイン後のトップ）
/employees      社員一覧・検索・詳細（モーダル表示）
/admin          管理機能（タブ切り替えで社員登録・スキル承認・部署管理）
```

X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: C
