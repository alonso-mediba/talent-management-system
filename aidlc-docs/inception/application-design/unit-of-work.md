# ユニット・オブ・ワーク定義 — タレントマネジメントシステム

**分割方式**: 単一ユニット  
**実装順序**: 依存順（Shared基盤 → Auth → Employee/Department → Skill → Frontend SPA）

---

## Unit 1: タレントマネジメントシステム（全体）

| 項目 | 内容 |
|------|------|
| **ユニット名** | talent-management-system |
| **種別** | Monolith（単一プロセス、3論理サービスをモジュール分離） |
| **ランタイム** | Node.js v20+（http モジュールのみ） |
| **言語** | TypeScript（`npx tsc` でビルド） |
| **テスト** | `node --test`（Node.js built-in test runner） |
| **データストア** | JSONファイル（`data/` ディレクトリ） |
| **フロントエンド** | Vanilla JS SPA（`public/` ディレクトリ） |

---

## 対象エピック

| エピック | 担当論理サービス |
|---------|---------------|
| E01: 認証 | 認証・認可サービス |
| E02: 社員一覧閲覧 | 社員管理サービス |
| E03: 社員詳細閲覧 | 社員管理サービス |
| E04: 社員検索・絞り込み | 社員管理サービス |
| E05: 自部署の社員プロフィール編集 | 社員管理サービス |
| E06: スキルタグの承認管理 | スキル管理サービス |
| E07: 全社員の登録・管理 | 社員管理サービス |
| E08: 部署マスターの管理 | 社員管理サービス |

---

## 内部実装順序（依存順）

依存関係の少ない層から順番に実装することで、各フェーズが前のフェーズに依存してビルド・テスト可能になる。

```
Phase 1: 共有基盤
  src/shared/types.ts          — 全インターフェース・Enum定義
  src/shared/errors.ts         — AppError, NotFoundError, ConflictError, ForbiddenError
  src/shared/file-store.ts     — JSONファイル読み書きユーティリティ
  src/shared/pagination.ts     — ページネーションユーティリティ
  data/seed/                   — シードデータ（departments → skills → employees の順）
  server.ts                    — HTTPサーバー骨格（静的ファイル配信 + ルーティング枠）

Phase 2: 認証・認可サービス（E01）
  src/auth/session-store.ts    — インメモリセッションMap
  src/auth/auth-service.ts     — ログイン・ログアウト・セッション検証・RBAC
  src/auth/auth-handler.ts     — POST /api/auth/login, POST /api/auth/logout
  src/shared/middleware.ts     — requireAuth, requireRole, requireSameDepartment

Phase 3: 社員管理サービス（E02〜E05, E07）＋ 部署管理（E08）
  src/departments/department-repository.ts
  src/departments/department-service.ts
  src/departments/department-handler.ts  — GET/POST/PUT/DELETE /api/departments
  src/employees/employee-repository.ts
  src/employees/employee-service.ts
  src/employees/employee-handler.ts      — GET/POST/PUT/DELETE /api/employees

Phase 4: スキル管理サービス（E06）
  src/skills/skill-repository.ts
  src/skills/skill-service.ts
  src/skills/skill-handler.ts            — GET/POST/PUT/DELETE /api/skills/*

Phase 5: フロントエンド SPA
  public/index.html            — SPAエントリーポイント
  public/css/style.css
  public/js/app.js             — 画面遷移・API呼び出し・動的絞り込み

Phase 6: テスト
  各サービス・リポジトリのユニットテスト（node --test）
  統合テスト（サーバー起動 + エンドポイント検証）
```

---

## 完了条件

- [ ] `npx tsc` がエラーなしで完了する
- [ ] `node --test` が全テストパスで完了する
- [ ] `node dist/server.js` でサーバーが起動し、全21エンドポイントが応答する
- [ ] シードデータで社員一覧・検索・スキルタグ承認フローが動作する
- [ ] ブラウザで `http://localhost:3000` にアクセスしてSPAが表示される
