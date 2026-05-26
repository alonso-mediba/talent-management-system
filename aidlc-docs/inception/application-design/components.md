# コンポーネント定義 — タレントマネジメントシステム

**ディレクトリ構成**: フィーチャーベース  
**参照**: [requirements.md](../requirements/requirements.md)

---

## ディレクトリ構成

```
src/
  server.ts                    # HTTPサーバーエントリーポイント・ルーティング (if/switch)
  employees/
    employee-handler.ts        # Employee エンドポイントのHTTPリクエスト処理
    employee-service.ts        # 社員管理ビジネスロジック
    employee-repository.ts     # employees.json I/O
  skills/
    skill-handler.ts           # Skill エンドポイントのHTTPリクエスト処理
    skill-service.ts           # スキルタグ管理・承認ワークフロー
    skill-repository.ts        # skills.json I/O
  departments/
    department-handler.ts      # Department エンドポイントのHTTPリクエスト処理
    department-service.ts      # 部署マスター管理
    department-repository.ts   # departments.json I/O
  auth/
    auth-handler.ts            # ログイン・ログアウトHTTPリクエスト処理
    auth-service.ts            # 認証・セッション管理・RBAC
    session-store.ts           # インメモリセッションストレージ
  shared/
    types.ts                   # 全共有TypeScriptインターフェース・型・Enum
    middleware.ts              # セッション検証・RBACミドルウェア関数
    file-store.ts              # JSONファイル汎用読み書きユーティリティ
    errors.ts                  # カスタムエラークラス（AppError, NotFoundError等）
    pagination.ts              # ページネーションユーティリティ
data/
  employees.json               # 社員プロフィールデータ
  skills.json                  # スキルタグデータ（status付き）
  departments.json             # 部署マスターデータ
  seed/
    employees.seed.json        # デモ用シードデータ
    skills.seed.json
    departments.seed.json
public/
  index.html                   # SPAエントリーポイント
  css/
    style.css
  js/
    app.js                     # Vanilla JSフロントエンドロジック
```

---

## コンポーネント一覧

### 1. Server (`src/server.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | HTTPサーバー起動、リクエストのルーティング（method + path → handler）、静的ファイル配信 |
| **種別** | Entry Point |
| **依存先** | 全Handler、AuthMiddleware |

---

### 2. EmployeeHandler (`src/employees/employee-handler.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | 社員関連HTTPリクエストのパース、EmployeeServiceの呼び出し、JSONレスポンス返却 |
| **種別** | Handler |
| **依存先** | EmployeeService, Middleware |

**エンドポイント対応**:
- `GET  /api/employees` — 一覧・検索・絞り込み（ページネーション）
- `GET  /api/employees/:id` — 詳細
- `POST /api/employees` — 登録（hr_admin のみ）
- `PUT  /api/employees/:id` — 編集（hr_admin / manager 自部署のみ）
- `DELETE /api/employees/:id` — 削除（hr_admin のみ）

---

### 3. EmployeeService (`src/employees/employee-service.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | 社員CRUD・検索・ページネーションのビジネスロジック。RBAC判定はMiddlewareに委譲 |
| **種別** | Service |
| **依存先** | EmployeeRepository, SkillRepository, DepartmentRepository |

---

### 4. EmployeeRepository (`src/employees/employee-repository.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | `data/employees.json` の読み書き。CRUD操作のみ。ビジネスロジックなし |
| **種別** | Repository |
| **依存先** | FileStore |

---

### 5. SkillHandler (`src/skills/skill-handler.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | スキルタグ関連HTTPリクエストのパース、SkillServiceの呼び出し、JSONレスポンス返却 |
| **種別** | Handler |
| **依存先** | SkillService, Middleware |

**エンドポイント対応**:
- `GET  /api/skills` — 承認済みスキル一覧
- `GET  /api/skills/pending` — 承認待ち一覧（manager/hr_admin のみ）
- `POST /api/skills` — 新規スキルタグ作成（pending で登録）
- `PUT  /api/skills/:id/approve` — 承認（manager/hr_admin のみ）
- `PUT  /api/skills/:id/reject` — 却下（manager/hr_admin のみ）
- `PUT  /api/skills/:id` — 編集（manager/hr_admin のみ）
- `DELETE /api/skills/:id` — 削除（manager/hr_admin のみ）
- `POST /api/skills/:id/merge` — 統合（manager/hr_admin のみ）
- `GET  /api/skills/aggregations` — スキル別社員数集計

---

### 6. SkillService (`src/skills/skill-service.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | スキルタグCRUD・承認/却下ワークフロー・統合・集計のビジネスロジック |
| **種別** | Service |
| **依存先** | SkillRepository, EmployeeRepository |

---

### 7. SkillRepository (`src/skills/skill-repository.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | `data/skills.json` の読み書き |
| **種別** | Repository |
| **依存先** | FileStore |

---

### 8. DepartmentHandler (`src/departments/department-handler.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | 部署関連HTTPリクエストのパース、DepartmentServiceの呼び出し、JSONレスポンス返却 |
| **種別** | Handler |
| **依存先** | DepartmentService, Middleware |

**エンドポイント対応**:
- `GET  /api/departments` — 部署一覧
- `POST /api/departments` — 部署作成（hr_admin のみ）
- `PUT  /api/departments/:id` — 部署編集（hr_admin のみ）
- `DELETE /api/departments/:id` — 部署削除（hr_admin のみ、社員0件時のみ）

---

### 9. DepartmentService (`src/departments/department-service.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | 部署マスターCRUD。削除時の社員存在チェックを含む |
| **種別** | Service |
| **依存先** | DepartmentRepository, EmployeeRepository |

---

### 10. DepartmentRepository (`src/departments/department-repository.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | `data/departments.json` の読み書き |
| **種別** | Repository |
| **依存先** | FileStore |

---

### 11. AuthHandler (`src/auth/auth-handler.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | ログイン・ログアウトHTTPリクエストのパース、AuthServiceの呼び出し、Cookie設定 |
| **種別** | Handler |
| **依存先** | AuthService |

**エンドポイント対応**:
- `POST /api/auth/login` — ログイン（Cookie にセッションID設定）
- `POST /api/auth/logout` — ログアウト（セッション無効化・Cookie削除）

---

### 12. AuthService (`src/auth/auth-service.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | メール+パスワード認証、セッション生成・検証・無効化、ロール取得 |
| **種別** | Service |
| **依存先** | SessionStore, EmployeeRepository |

---

### 13. SessionStore (`src/auth/session-store.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | インメモリのセッションMap管理（sessionId → Session）。プロセス再起動でリセット |
| **種別** | Store |
| **依存先** | なし（純粋なインメモリストレージ） |

---

### 14. Middleware (`src/shared/middleware.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | Cookie からセッションIDを取得してAuthServiceで検証。ロールが要件を満たさない場合は403を返す |
| **種別** | Middleware |
| **依存先** | AuthService |

---

### 15. FileStore (`src/shared/file-store.ts`)

| 項目 | 内容 |
|------|------|
| **責務** | JSONファイルの同期読み込み・書き込み汎用ユーティリティ |
| **種別** | Utility |
| **依存先** | Node.js `fs` モジュール |
