# サービス定義 — タレントマネジメントシステム

---

## サービス構成概要

ローカル環境では1プロセスで動作するが、3つの論理サービスとしてモジュール分離する。

| 論理サービス | ソースディレクトリ | 責務 |
|------------|-----------------|------|
| 社員管理サービス | `src/employees/` + `src/departments/` | 社員プロフィールCRUD・検索・部署管理 |
| スキル管理サービス | `src/skills/` | スキルタグ管理・承認フロー・集計 |
| 認証・認可サービス | `src/auth/` | 認証・セッション・RBAC |

---

## 社員管理サービス

### 役割
- 社員プロフィールのCRUD操作を提供する
- 部署・役職・スキルタグによる検索とページネーションを実装する
- スキルタグ追加時に SkillService へ pending タグ作成を委譲する

### 外部インターフェース（APIエンドポイント）

| Method | Path | 説明 | 最低ロール |
|--------|------|------|-----------|
| GET | `/api/employees` | 一覧・検索（クエリパラメータ: `page`, `pageSize`, `departmentId`, `position`, `skills`) | employee |
| GET | `/api/employees/:id` | 詳細 | employee |
| POST | `/api/employees` | 新規登録 | hr_admin |
| PUT | `/api/employees/:id` | プロフィール更新 | manager（自部署）/ hr_admin |
| DELETE | `/api/employees/:id` | 削除 | hr_admin |
| GET | `/api/departments` | 部署一覧 | employee |
| POST | `/api/departments` | 部署作成 | hr_admin |
| PUT | `/api/departments/:id` | 部署編集 | hr_admin |
| DELETE | `/api/departments/:id` | 部署削除 | hr_admin |

### オーケストレーション
```
EmployeeHandler
  → Middleware（セッション検証・RBAC）
  → EmployeeService
      → EmployeeRepository（employees.json）
      → DepartmentRepository（部署名検証）
      → SkillService.createSkill（新規スキルタグの場合）

DepartmentHandler
  → Middleware（セッション検証・RBAC）
  → DepartmentService
      → DepartmentRepository（departments.json）
      → EmployeeRepository（削除前の社員存在チェック）
```

---

## スキル管理サービス

### 役割
- スキルタグのライフサイクル（pending → approved / rejected）を管理する
- タグの統合（merge）により表記揺れを解消する
- 承認済みタグの社員数集計を提供する

### 外部インターフェース（APIエンドポイント）

| Method | Path | 説明 | 最低ロール |
|--------|------|------|-----------|
| GET | `/api/skills` | 承認済みスキル一覧 | employee |
| GET | `/api/skills/pending` | 承認待ち一覧 | manager |
| GET | `/api/skills/aggregations` | スキル別社員数 | employee |
| POST | `/api/skills` | 新規スキルタグ作成（pending） | employee |
| PUT | `/api/skills/:id` | スキルタグ編集 | manager |
| PUT | `/api/skills/:id/approve` | 承認 | manager |
| PUT | `/api/skills/:id/reject` | 却下 | manager |
| POST | `/api/skills/:id/merge` | 他タグへ統合 | manager |
| DELETE | `/api/skills/:id` | 削除 | manager |

### オーケストレーション
```
SkillHandler
  → Middleware（セッション検証・RBAC）
  → SkillService
      → SkillRepository（skills.json）
      → EmployeeRepository（集計・merge時の社員スキル更新）
```

---

## 認証・認可サービス

### 役割
- メールアドレス＋パスワードによる認証を行う
- Cookieベースのセッションをインメモリで管理する
- ロールベースアクセス制御（RBAC）の判定ロジックを提供する

### 外部インターフェース（APIエンドポイント）

| Method | Path | 説明 | 最低ロール |
|--------|------|------|-----------|
| POST | `/api/auth/login` | ログイン（Cookie設定） | — |
| POST | `/api/auth/logout` | ログアウト（Cookie削除） | employee |

### セッション管理
- セッションIDはランダムな UUID v4 で生成する
- Cookie 名: `session_id`; HttpOnly; SameSite=Strict
- 有効期限: 1時間（ローカル実装）
- SessionStore はプロセスのメモリ上に Map として保持する

### オーケストレーション
```
AuthHandler
  → AuthService
      → EmployeeRepository（メール+パスワード照合）
      → SessionStore（セッション生成・削除）

Middleware（全APIエンドポイントで事前実行）
  → AuthService.getSession（Cookie → Session）
  → AuthService.hasRole（ロール検証）
  → AuthService.isDepartmentManager（マネージャー部署検証）
```

---

## サービス間通信パターン

```
[Client SPA]
    ↕ HTTP (JSON API)
[server.ts — if/switch Router]
    ├─→ [AuthHandler]     → [AuthService]      → [SessionStore]
    ├─→ [EmployeeHandler] → [EmployeeService]  → [EmployeeRepository] → [FileStore]
    │                                          → [SkillService]
    │                                          → [DepartmentRepository]
    ├─→ [SkillHandler]    → [SkillService]     → [SkillRepository]    → [FileStore]
    │                                          → [EmployeeRepository]
    ├─→ [DeptHandler]     → [DeptService]      → [DeptRepository]     → [FileStore]
    │                                          → [EmployeeRepository]
    └─→ [Static Files]    → public/
```

すべての API ハンドラーは処理前に `Middleware` を通じてセッション検証とRBAC確認を行う。
