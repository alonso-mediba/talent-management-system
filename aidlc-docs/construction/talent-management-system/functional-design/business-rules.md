# ビジネスルール定義 — talent-management-system

---

## 認証・セッション

| ID | ルール |
|----|--------|
| BR-AUTH-001 | パスワードは `"{16バイトhexsalt}:{sha256hex}"` 形式でハッシュ化して保存する |
| BR-AUTH-002 | 認証失敗時（メール不存在・パスワード不一致）は同一の 401 エラーを返す（列挙攻撃防止） |
| BR-AUTH-003 | セッション有効期限は発行から1時間 |
| BR-AUTH-004 | Cookie属性: `HttpOnly; SameSite=Strict; Path=/` |
| BR-AUTH-005 | 全 `/api/*` エンドポイント（ログイン除く）はセッション検証を事前に実施し、無効・期限切れは 401 を返す |
| BR-AUTH-006 | セッション取得時に `expiresAt` を確認し、期限切れなら SessionStore から削除して 401 を返す |

---

## ロールベースアクセス制御（RBAC）

| ID | ルール |
|----|--------|
| BR-RBAC-001 | ロール階層: `hr_admin` ＞ `manager` ＞ `employee`（上位ロールは下位の全権限を持つ） |
| BR-RBAC-002 | ロール不足のリクエストは 403 Forbidden を返す |
| BR-RBAC-003 | `manager` が `PUT /api/employees/:id` を呼ぶ場合、対象社員の `departmentId` がセッションの `departmentId` と一致しなければ 403 を返す |
| BR-RBAC-004 | `hr_admin` は全社員の編集が可能（部署チェック不要） |

---

## 社員管理

| ID | ルール |
|----|--------|
| BR-EMP-001 | `email` はシステム全体でユニークでなければならない。重複時は 409 Conflict を返す |
| BR-EMP-002 | `GET /api/employees/:id` のレスポンスから `passwordHash` を必ず除外する |
| BR-EMP-003 | `pendingSkills` は本人（`session.employeeId === employee.id`）または `manager` / `hr_admin` のみにレスポンスへ含める。それ以外は空配列として返す |
| BR-EMP-004 | 社員更新時に `newSkillNames` が含まれる場合、各名前について重複チェック（BR-SKL-003〜004）を実施してからスキルIDを `pendingSkills` に追加する |
| BR-EMP-005 | 社員削除は物理削除。削除後、そのIDを参照している `skills.createdBy` / `skills.reviewedBy` は `null` に更新する |
| BR-EMP-006 | `hireDate` は `YYYY-MM-DD` 形式。未来日付は許容する |

---

## スキル管理

| ID | ルール |
|----|--------|
| BR-SKL-001 | 新規作成スキルタグは常に `status: 'pending'` で登録される |
| BR-SKL-002 | スキル検索（`GET /api/employees` の `skills` パラメータ）は `status: 'approved'` のスキルIDのみを対象とする |
| BR-SKL-003 | 同名タグ（`approved` または `pending`）が存在する場合、新規作成せず既存タグを返す（200 OK） |
| BR-SKL-004 | 同名タグが `rejected` のみの場合、新規 `pending` タグとして作成する（201 Created） |
| BR-SKL-005 | `GET /api/skills` は `status: 'approved'` のタグのみ返す |
| BR-SKL-006 | `GET /api/skills/pending` は `status: 'pending'` のタグのみ返す（`manager` / `hr_admin` のみアクセス可） |
| BR-SKL-007 | スキルタグ統合（merge）: `source` の `name` を `target.aliases` に追加し、全社員の `skills` / `pendingSkills` 内の `source.id` を `target.id` に置換し、`source` を削除する |
| BR-SKL-008 | `GET /api/skills/aggregations` は `approved` タグごとの社員数（`skills[]` に含まれる社員の数）を返す |

---

## 部署管理

| ID | ルール |
|----|--------|
| BR-DEPT-001 | 部署名はユニークでなければならない。重複時は 409 Conflict を返す |
| BR-DEPT-002 | 社員が1名以上所属している部署は削除できない。409 Conflict を返す |
| BR-DEPT-003 | 部署名を変更した場合、その部署に所属する全社員の `Employee.department` フィールドを同期更新する |

---

## バリデーション

| フィールド | ルール |
|-----------|--------|
| `name` | 必須、1〜100文字 |
| `email` | 必須、RFC 5322 形式 |
| `password` | 必須、8文字以上 |
| `position` | 必須、1〜100文字 |
| `hireDate` | 必須、`YYYY-MM-DD` 形式 |
| `departmentId` | 必須、`departments.json` に存在すること |
| `role` | 必須、`'employee' \| 'manager' \| 'hr_admin'` のいずれか |
| `bio` | 任意、最大500文字 |
| `pageSize` | クエリパラメータ、1〜100の整数。デフォルト20 |
| `page` | クエリパラメータ、1以上の整数。デフォルト1 |

---

## エラーレスポンス形式

```json
{ "error": "エラーメッセージ" }
```

| HTTPステータス | 使用場面 |
|-------------|---------|
| 400 Bad Request | バリデーションエラー |
| 401 Unauthorized | 未認証・セッション期限切れ・認証失敗 |
| 403 Forbidden | 権限不足（ロール・部署） |
| 404 Not Found | リソース未存在 |
| 409 Conflict | 重複（email・部署名）、削除不可（社員あり部署） |
| 500 Internal Server Error | 予期しないサーバーエラー |
