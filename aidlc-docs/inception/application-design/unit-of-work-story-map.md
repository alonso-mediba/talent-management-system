# ストーリーマップ — タレントマネジメントシステム

**ユニット**: talent-management-system（単一ユニット）  
**参照**: [stories.md](../user-stories/stories.md) / [unit-of-work.md](unit-of-work.md)

---

## エピック → 実装フェーズ マッピング

| エピックID | エピック名 | 実装フェーズ | 担当ファイル |
|-----------|-----------|------------|------------|
| E01 | 認証（ログイン・ログアウト） | Phase 2 | `auth-handler.ts`, `auth-service.ts`, `session-store.ts`, `middleware.ts` |
| E02 | 社員一覧閲覧 | Phase 3 | `employee-handler.ts`, `employee-service.ts`, `employee-repository.ts` |
| E03 | 社員詳細閲覧 | Phase 3 | `employee-handler.ts`, `employee-service.ts` |
| E04 | 社員検索・絞り込み | Phase 3 | `employee-handler.ts`, `employee-service.ts`, `pagination.ts` |
| E05 | 自部署の社員プロフィール編集 | Phase 3 | `employee-handler.ts`, `employee-service.ts`, `middleware.ts` |
| E06 | スキルタグの承認管理 | Phase 4 | `skill-handler.ts`, `skill-service.ts`, `skill-repository.ts` |
| E07 | 全社員の登録・管理 | Phase 3 | `employee-handler.ts`, `employee-service.ts` |
| E08 | 部署マスターの管理 | Phase 3 | `department-handler.ts`, `department-service.ts`, `department-repository.ts` |
| — | フロントエンドUI（全エピック） | Phase 5 | `public/index.html`, `public/js/app.js`, `public/css/style.css` |

---

## 受け入れ基準 → APIエンドポイント マッピング

### E01: 認証
| 受け入れ基準 | エンドポイント |
|------------|-------------|
| メールアドレス＋パスワードでログインできる | `POST /api/auth/login` |
| 認証成功時にCookieが設定される | `POST /api/auth/login` (Set-Cookie) |
| 認証失敗時にエラーが返る | `POST /api/auth/login` (401) |
| ログアウトでセッション無効化 | `POST /api/auth/logout` |
| 未認証アクセス時に401 | Middleware (全エンドポイント) |

### E02: 社員一覧閲覧
| 受け入れ基準 | エンドポイント |
|------------|-------------|
| 社員一覧をページネーション付きで表示 | `GET /api/employees?page=1&pageSize=20` |
| 各社員の氏名・部署・役職・スキルが表示される | `GET /api/employees` レスポンス |
| 0件時のメッセージ | フロントエンド処理 |

### E03: 社員詳細閲覧
| 受け入れ基準 | エンドポイント |
|------------|-------------|
| 詳細情報の閲覧 | `GET /api/employees/:id` |
| 承認待ちスキルを一般社員には非表示 | `GET /api/employees/:id` (EmployeeService でフィルタ) |
| 404エラー表示 | `GET /api/employees/:id` (404) |

### E04: 社員検索・絞り込み
| 受け入れ基準 | エンドポイント |
|------------|-------------|
| 部署・役職・スキルタグで絞り込み | `GET /api/employees?departmentId=&position=&skills=` |
| AND検索 | EmployeeService.searchEmployees() |
| 0件時のメッセージ | フロントエンド処理 |
| スキル選択肢は承認済みのみ | `GET /api/skills` |

### E05: 自部署の社員プロフィール編集
| 受け入れ基準 | エンドポイント |
|------------|-------------|
| 自部署の社員を編集できる | `PUT /api/employees/:id` (manager) |
| 他部署は403 | Middleware requireSameDepartment |
| 新規スキルタグはpendingで登録 | EmployeeService → SkillService.createSkill() |

### E06: スキルタグの承認管理
| 受け入れ基準 | エンドポイント |
|------------|-------------|
| 承認待ちタグ一覧 | `GET /api/skills/pending` |
| 承認操作 | `PUT /api/skills/:id/approve` |
| 却下操作 | `PUT /api/skills/:id/reject` |
| 編集・削除 | `PUT /api/skills/:id`, `DELETE /api/skills/:id` |
| タグ統合 | `POST /api/skills/:id/merge` |

### E07: 全社員の登録・管理
| 受け入れ基準 | エンドポイント |
|------------|-------------|
| 新規社員登録 | `POST /api/employees` (hr_admin) |
| メール重複エラー | `POST /api/employees` (409) |
| 任意の社員を編集 | `PUT /api/employees/:id` (hr_admin) |
| 社員削除 | `DELETE /api/employees/:id` (hr_admin) |
| ロール設定 | `POST/PUT /api/employees` body.role |

### E08: 部署マスターの管理
| 受け入れ基準 | エンドポイント |
|------------|-------------|
| 部署一覧 | `GET /api/departments` |
| 部署追加 | `POST /api/departments` (hr_admin) |
| 部署編集 | `PUT /api/departments/:id` (hr_admin) |
| 部署削除（社員0件のみ） | `DELETE /api/departments/:id` (hr_admin, 409 if employees exist) |

---

## 全APIエンドポイント サマリー（21件）

| # | Method | Path | 担当エピック | Phase |
|---|--------|------|------------|-------|
| 1 | POST | `/api/auth/login` | E01 | 2 |
| 2 | POST | `/api/auth/logout` | E01 | 2 |
| 3 | GET | `/api/employees` | E02, E04 | 3 |
| 4 | GET | `/api/employees/:id` | E03 | 3 |
| 5 | POST | `/api/employees` | E07 | 3 |
| 6 | PUT | `/api/employees/:id` | E05, E07 | 3 |
| 7 | DELETE | `/api/employees/:id` | E07 | 3 |
| 8 | GET | `/api/departments` | E08 | 3 |
| 9 | POST | `/api/departments` | E08 | 3 |
| 10 | PUT | `/api/departments/:id` | E08 | 3 |
| 11 | DELETE | `/api/departments/:id` | E08 | 3 |
| 12 | GET | `/api/skills` | E04, E06 | 4 |
| 13 | GET | `/api/skills/pending` | E06 | 4 |
| 14 | GET | `/api/skills/aggregations` | E06 | 4 |
| 15 | POST | `/api/skills` | E05 | 4 |
| 16 | PUT | `/api/skills/:id` | E06 | 4 |
| 17 | PUT | `/api/skills/:id/approve` | E06 | 4 |
| 18 | PUT | `/api/skills/:id/reject` | E06 | 4 |
| 19 | POST | `/api/skills/:id/merge` | E06 | 4 |
| 20 | DELETE | `/api/skills/:id` | E06 | 4 |
| 21 | GET | `/` (static) | 全エピック | 5 |
