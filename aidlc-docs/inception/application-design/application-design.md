# Application Design — タレントマネジメントシステム

**バージョン**: 1.0  
**作成日**: 2026-05-22  
**ステータス**: 承認待ち

---

## 設計方針

| 決定事項 | 選択 | 根拠 |
|---------|------|------|
| ディレクトリ構成 | フィーチャーベース (`src/employees/`, `src/skills/`, `src/auth/`, `src/departments/`) | 3サービスの境界を明確に維持し、各機能を独立して変更・テスト可能にする |
| ルーティング | `server.ts` の if/switch による集約 | 外部ライブラリ禁止制約のもとで最もシンプルかつ見通しの良い実装 |
| フロントエンド | SPA (`public/index.html`) + JSON API 分離 | バックエンドは純粋なデータAPIとし、UIロジックをクライアントに集約する |

---

## コンポーネント構成

**詳細**: [components.md](components.md)

```
server.ts
src/
  employees/    EmployeeHandler → EmployeeService → EmployeeRepository
  skills/       SkillHandler    → SkillService    → SkillRepository
  departments/  DepartmentHandler → DepartmentService → DepartmentRepository
  auth/         AuthHandler     → AuthService     → SessionStore
  shared/       Middleware, FileStore, types.ts, errors.ts, pagination.ts
data/
  employees.json / skills.json / departments.json / seed/
public/
  index.html (SPA) / css/ / js/
```

---

## レイヤー責務

| レイヤー | 責務 | 例 |
|---------|------|-----|
| **Handler** | HTTPリクエストのパース、バリデーション、JSONレスポンス返却 | `EmployeeHandler.list()` |
| **Service** | ビジネスロジック、RBAC条件判定、サービス間オーケストレーション | `EmployeeService.searchEmployees()` |
| **Repository** | JSONファイルのCRUD操作のみ。ビジネスロジックなし | `EmployeeRepository.findAll()` |
| **Middleware** | Cookie → セッション検証 → ロール確認。全APIで事前実行 | `requireRole(res, session, 'manager')` |

---

## APIエンドポイント一覧

| Method | Path | 最低ロール | 担当サービス |
|--------|------|-----------|------------|
| POST | `/api/auth/login` | — | Auth |
| POST | `/api/auth/logout` | employee | Auth |
| GET | `/api/employees` | employee | Employee |
| GET | `/api/employees/:id` | employee | Employee |
| POST | `/api/employees` | hr_admin | Employee |
| PUT | `/api/employees/:id` | manager* | Employee |
| DELETE | `/api/employees/:id` | hr_admin | Employee |
| GET | `/api/departments` | employee | Department |
| POST | `/api/departments` | hr_admin | Department |
| PUT | `/api/departments/:id` | hr_admin | Department |
| DELETE | `/api/departments/:id` | hr_admin | Department |
| GET | `/api/skills` | employee | Skill |
| GET | `/api/skills/pending` | manager | Skill |
| GET | `/api/skills/aggregations` | employee | Skill |
| POST | `/api/skills` | employee | Skill |
| PUT | `/api/skills/:id` | manager | Skill |
| PUT | `/api/skills/:id/approve` | manager | Skill |
| PUT | `/api/skills/:id/reject` | manager | Skill |
| POST | `/api/skills/:id/merge` | manager | Skill |
| DELETE | `/api/skills/:id` | manager | Skill |

*manager は自部署の社員のみ編集可能。hr_admin は全社員。

---

## データモデル概要

**詳細メソッド**: [component-methods.md](component-methods.md)

```typescript
Employee  { id, name, email, departmentId, department, position, skills[], pendingSkills[], hireDate, bio, role, passwordHash, createdAt, updatedAt }
Skill     { id, name, status, aliases[], createdBy, reviewedBy, createdAt, updatedAt }
Department { id, name, createdAt, updatedAt }
Session   { id, employeeId, role, departmentId, expiresAt }
```

---

## コンポーネント依存関係

**詳細**: [component-dependency.md](component-dependency.md)

```
server.ts → [AuthHandler, EmployeeHandler, SkillHandler, DepartmentHandler]
*Handler  → [Middleware → AuthService → SessionStore]
*Handler  → *Service → *Repository → FileStore → *.json
EmployeeService → SkillService  (スキルタグ作成委譲)
DepartmentService → EmployeeRepository  (削除前チェック)
SkillService → EmployeeRepository  (集計・merge時更新)
```

---

## サービス定義

**詳細**: [services.md](services.md)

---

## スキルタグ承認フロー（状態遷移）

```
[新規入力] → pending
pending    → approved  (manager/hr_admin が承認)
pending    → rejected  (manager/hr_admin が却下)
approved   → (manager が編集・削除・統合可能)
rejected   → (管理者のみ参照可能、検索対象外)
```
