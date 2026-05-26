# コード生成計画 — talent-management-system

**ユニット**: talent-management-system  
**種別**: Greenfield・単一ユニット（Monolith）  
**ランタイム**: Node.js v20+ (http モジュールのみ)  
**言語**: TypeScript (`npx tsc` でビルド)  
**テスト**: `node --test`  
**データストア**: JSON ファイル (`data/`)

---

## ユニットコンテキスト

- **担当エピック**: E01〜E08 全エピック
- **依存**: なし（単一ユニット・Greenfield）
- **ワークスペースルート**: `aidlc-workflows-main/`
- **アプリケーションコード配置**: ワークスペースルート直下（`src/`, `public/`, `data/`, `tests/`）

---

## ストーリーカバレッジ

| エピック | 実装フェーズ |
|---------|-----------|
| E01: 認証 | Phase 2 |
| E02: 社員一覧閲覧 | Phase 3 |
| E03: 社員詳細閲覧 | Phase 3 |
| E04: 社員検索・絞り込み | Phase 3 |
| E05: 自部署の社員プロフィール編集 | Phase 3 |
| E06: スキルタグの承認管理 | Phase 4 |
| E07: 全社員の登録・管理 | Phase 3 |
| E08: 部署マスターの管理 | Phase 3 |

---

## 実装ステップ

---

### Phase 1 — 共有基盤・プロジェクト構造

- [x] **Step 1**: `package.json` — プロジェクト設定（scripts: build/start/test）
- [x] **Step 2**: `tsconfig.json` — TypeScript コンパイラ設定（target ES2022, module commonjs, strict）
- [x] **Step 3**: `src/shared/types.ts` — 全インターフェース・Enum定義（Role, SkillStatus, Employee, Skill, Department, Session, PaginatedResult, EmployeeSearchQuery）
- [x] **Step 4**: `src/shared/errors.ts` — AppError, NotFoundError, ConflictError, ForbiddenError, UnauthorizedError
- [x] **Step 5**: `src/shared/file-store.ts` — JSON ファイル読み書きユーティリティ（readJson, writeJson）
- [x] **Step 6**: `src/shared/pagination.ts` — ページネーションユーティリティ（paginate 関数）
- [x] **Step 7**: `data/departments.json` — 部署シードデータ（3〜4件）
- [x] **Step 8**: `data/skills.json` — スキルシードデータ（5〜6件, status: approved）
- [x] **Step 9**: `data/employees.json` — 社員シードデータ（5件: hr_admin×1, manager×2, employee×2）
- [x] **Step 10**: `server.ts` — HTTPサーバー骨格（静的ファイル配信 + `/api/*` ルーティング switch + 全ハンドラ呼び出し）

---

### Phase 2 — 認証・認可サービス（E01）

- [x] **Step 11**: `src/auth/session-store.ts` — インメモリセッション Map（create, get, delete, clearExpired）
- [x] **Step 12**: `src/auth/auth-service.ts` — ログイン（SHA-256+salt 検証）・ログアウト・セッション検証
- [x] **Step 13**: `src/auth/auth-handler.ts` — `POST /api/auth/login`, `POST /api/auth/logout`
- [x] **Step 14**: `src/shared/middleware.ts` — requireAuth, requireRole, requireSameDept（BR-RBAC-001〜004）

---

### Phase 3 — 社員管理・部署管理（E02〜E05, E07, E08）

- [x] **Step 15**: `src/departments/department-repository.ts` — findAll, findById, save, delete（file-store 経由）
- [x] **Step 16**: `src/departments/department-service.ts` — listDepartments, getDepartment, createDepartment, updateDepartment, deleteDepartment（社員存在チェック BR-DEPT-002）
- [x] **Step 17**: `src/departments/department-handler.ts` — GET/POST/PUT/DELETE `/api/departments[/:id]`
- [x] **Step 18**: `src/employees/employee-repository.ts` — findAll, findById, findByEmail, findByDepartment, save, delete
- [x] **Step 19**: `src/employees/employee-service.ts` — listEmployees（AND検索 BR-SKL-002）, getEmployee, createEmployee, updateEmployee, deleteEmployee（BR-EMP-001〜006）
- [x] **Step 20**: `src/employees/employee-handler.ts` — GET/POST/PUT/DELETE `/api/employees[/:id]`（BR-EMP-002: passwordHash 除外, BR-EMP-003: pendingSkills 可視性）

---

### Phase 4 — スキル管理サービス（E06）

- [x] **Step 21**: `src/skills/skill-repository.ts` — findAll, findById, findByName, findByStatus, save, delete
- [x] **Step 22**: `src/skills/skill-service.ts` — listApprovedSkills, listPendingSkills, createSkill（BR-SKL-003〜004）, approveSkill, rejectSkill, mergeSkills（BR-SKL-007）, getAggregations（BR-SKL-008）
- [x] **Step 23**: `src/skills/skill-handler.ts` — GET/POST/PUT/DELETE `/api/skills/*`（pending, approve, reject, merge, aggregations）

---

### Phase 5 — フロントエンド SPA

- [x] **Step 24**: `public/index.html` — SPA エントリーポイント（ハッシュルーティング: #/login, #/, #/employees, #/admin）
- [x] **Step 25**: `public/css/style.css` — ベーススタイル（ログイン画面, ダッシュボード, 社員リスト, 管理画面）
- [x] **Step 26**: `public/js/app.js` — クライアントサイドロジック（ルーター, API クライアント, 各ページレンダラー, フィルタリング, モーダル）

---

### Phase 6 — テスト

- [x] **Step 27**: `tests/auth.test.ts` — auth-service のユニットテスト（ログイン成功・失敗, セッション期限切れ, パスワードハッシュ）
- [x] **Step 28**: `tests/employee.test.ts` — employee-service のユニットテスト（CRUD, AND検索, メール重複, RBAC, pendingSkills 可視性）
- [x] **Step 29**: `tests/skill.test.ts` — skill-service のユニットテスト（作成重複チェック, approve/reject, merge）
- [x] **Step 30**: `tests/department.test.ts` — department-service のユニットテスト（CRUD, 社員存在チェックによる削除拒否）
- [x] **Step 31**: `tests/integration.test.ts` — サーバー統合テスト（`http.request` でエンドポイント呼び出し、認証フロー確認）

---

## 設計ドキュメント参照

| 参照先 | 用途 |
|--------|------|
| `aidlc-docs/construction/talent-management-system/functional-design/domain-entities.md` | エンティティ定義・パスワードハッシュ関数 |
| `aidlc-docs/construction/talent-management-system/functional-design/business-rules.md` | 全28ビジネスルール |
| `aidlc-docs/construction/talent-management-system/functional-design/business-logic-model.md` | 11の詳細ロジックフロー |
| `aidlc-docs/construction/talent-management-system/functional-design/frontend-components.md` | SPA コンポーネント階層 |
| `aidlc-docs/inception/application-design/component-methods.md` | TypeScript インターフェース・メソッドシグネチャ |
| `aidlc-docs/inception/application-design/services.md` | 21 API エンドポイント定義 |
