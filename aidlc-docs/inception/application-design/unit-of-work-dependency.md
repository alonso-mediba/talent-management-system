# ユニット・オブ・ワーク 依存関係 — タレントマネジメントシステム

単一ユニット構成のため、ユニット間の依存はない。  
このドキュメントでは**フェーズ間の内部依存関係**を示す。

---

## フェーズ間依存マトリックス

| フェーズ | 依存先フェーズ | 依存理由 |
|---------|-------------|---------|
| Phase 1: 共有基盤 | — | 最初に実装。全フェーズの基盤 |
| Phase 2: 認証・認可 | Phase 1 | `types.ts`（Role, Session）、`file-store.ts`（EmployeeRepository経由）、`errors.ts` が必要 |
| Phase 3: 社員管理・部署管理 | Phase 1, 2 | `middleware.ts`（認証・RBAC）、`types.ts`（Employee, Department）が必要 |
| Phase 4: スキル管理 | Phase 1, 2, 3 | `middleware.ts`、`EmployeeRepository`（集計・merge用）が必要 |
| Phase 5: フロントエンドSPA | Phase 2, 3, 4 | 全APIエンドポイントが稼働している必要がある |
| Phase 6: テスト | Phase 1〜5 | 全実装完了後に統合テストを実施 |

---

## フェーズ依存グラフ

```mermaid
flowchart TD
    P1["Phase 1\n共有基盤\n(types, errors, file-store, pagination, server骨格)"]
    P2["Phase 2\n認証・認可サービス\n(session-store, auth-service, auth-handler, middleware)"]
    P3["Phase 3\n社員管理・部署管理\n(dept-*, employee-*)"]
    P4["Phase 4\nスキル管理サービス\n(skill-*)"]
    P5["Phase 5\nフロントエンド SPA\n(public/)"]
    P6["Phase 6\nテスト\n(node --test)"]

    P1 --> P2
    P1 --> P3
    P2 --> P3
    P1 --> P4
    P2 --> P4
    P3 --> P4
    P2 --> P5
    P3 --> P5
    P4 --> P5
    P1 --> P6
    P2 --> P6
    P3 --> P6
    P4 --> P6
    P5 --> P6

    style P1 fill:#BBDEFB,stroke:#1565C0,stroke-width:2px
    style P2 fill:#C8E6C9,stroke:#2E7D32,stroke-width:2px
    style P3 fill:#C8E6C9,stroke:#2E7D32,stroke-width:2px
    style P4 fill:#C8E6C9,stroke:#2E7D32,stroke-width:2px
    style P5 fill:#FFF9C4,stroke:#F57F17,stroke-width:2px
    style P6 fill:#F3E5F5,stroke:#6A1B9A,stroke-width:2px
```

---

## モジュール間依存（コード依存）

| モジュール | 依存先 |
|-----------|--------|
| `src/shared/*` | Node.js 標準ライブラリのみ |
| `src/auth/session-store.ts` | `shared/types.ts` |
| `src/auth/auth-service.ts` | `session-store.ts`, `employees/employee-repository.ts`, `shared/types.ts`, `shared/errors.ts` |
| `src/auth/auth-handler.ts` | `auth-service.ts`, `shared/types.ts` |
| `src/shared/middleware.ts` | `auth-service.ts` |
| `src/departments/department-repository.ts` | `shared/file-store.ts`, `shared/types.ts` |
| `src/departments/department-service.ts` | `department-repository.ts`, `employees/employee-repository.ts`, `shared/errors.ts` |
| `src/departments/department-handler.ts` | `department-service.ts`, `shared/middleware.ts` |
| `src/employees/employee-repository.ts` | `shared/file-store.ts`, `shared/types.ts` |
| `src/employees/employee-service.ts` | `employee-repository.ts`, `department-repository.ts`, `skills/skill-service.ts`, `shared/errors.ts` |
| `src/employees/employee-handler.ts` | `employee-service.ts`, `shared/middleware.ts` |
| `src/skills/skill-repository.ts` | `shared/file-store.ts`, `shared/types.ts` |
| `src/skills/skill-service.ts` | `skill-repository.ts`, `employees/employee-repository.ts`, `shared/errors.ts` |
| `src/skills/skill-handler.ts` | `skill-service.ts`, `shared/middleware.ts` |
| `server.ts` | 全Handler, `shared/types.ts` |
