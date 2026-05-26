# コンポーネント依存関係 — タレントマネジメントシステム

---

## 依存関係マトリックス

| コンポーネント | 依存先 |
|--------------|--------|
| `server.ts` | AuthHandler, EmployeeHandler, SkillHandler, DepartmentHandler |
| `AuthHandler` | AuthService |
| `EmployeeHandler` | EmployeeService, Middleware |
| `SkillHandler` | SkillService, Middleware |
| `DepartmentHandler` | DepartmentService, Middleware |
| `EmployeeService` | EmployeeRepository, DepartmentRepository, SkillService |
| `SkillService` | SkillRepository, EmployeeRepository |
| `DepartmentService` | DepartmentRepository, EmployeeRepository |
| `AuthService` | SessionStore, EmployeeRepository |
| `Middleware` | AuthService |
| `EmployeeRepository` | FileStore |
| `SkillRepository` | FileStore |
| `DepartmentRepository` | FileStore |
| `SessionStore` | —（依存なし） |
| `FileStore` | Node.js `fs` |

---

## 依存関係図

```mermaid
flowchart TD
    Client["🌐 Client SPA\n(public/index.html)"]

    subgraph Server["server.ts (Entry Point)"]
        Router["if/switch Router"]
    end

    subgraph Auth["src/auth/"]
        AH["AuthHandler"]
        AS["AuthService"]
        SS["SessionStore"]
    end

    subgraph Employees["src/employees/"]
        EH["EmployeeHandler"]
        ES["EmployeeService"]
        ER["EmployeeRepository"]
    end

    subgraph Skills["src/skills/"]
        SKH["SkillHandler"]
        SKS["SkillService"]
        SKR["SkillRepository"]
    end

    subgraph Departments["src/departments/"]
        DH["DepartmentHandler"]
        DS["DepartmentService"]
        DR["DepartmentRepository"]
    end

    subgraph Shared["src/shared/"]
        MW["Middleware"]
        FS["FileStore"]
    end

    subgraph Data["data/"]
        EJ["employees.json"]
        SKJ["skills.json"]
        DJ["departments.json"]
    end

    Client -->|HTTP JSON API| Router
    Router --> AH
    Router --> EH
    Router --> SKH
    Router --> DH

    AH --> AS
    AS --> SS
    AS --> ER

    EH --> MW
    EH --> ES
    ES --> ER
    ES --> DR
    ES --> SKS

    SKH --> MW
    SKH --> SKS
    SKS --> SKR
    SKS --> ER

    DH --> MW
    DH --> DS
    DS --> DR
    DS --> ER

    MW --> AS

    ER --> FS --> EJ
    SKR --> FS --> SKJ
    DR --> FS --> DJ
```

---

## データフロー: 社員検索（AND検索）

```
Client
  → GET /api/employees?skills=ts001,go002&departmentId=d001&page=1
  → server.ts (routing)
  → Middleware (Cookie → AuthService.getSession → Session)
  → EmployeeHandler.list(req, res)
  → EmployeeService.searchEmployees({ skills: ['ts001','go002'], departmentId: 'd001', page: 1 })
  → EmployeeRepository.findAll()
  → [filter: departmentId match]
  → [filter: all skills ∈ employee.skills (AND)]
  → pagination.paginate(filtered, { page:1, pageSize:20 })
  → PaginatedResult<Employee>
  → EmployeeHandler → res.end(JSON.stringify(result))
```

---

## データフロー: スキルタグ承認

```
Client (manager)
  → PUT /api/skills/sk001/approve
  → Middleware (role check: manager+)
  → SkillHandler.approve(req, res)
  → SkillService.approveSkill('sk001', session.employeeId)
  → SkillRepository.findById('sk001')
  → skill.status = 'approved'; skill.reviewedBy = session.employeeId
  → SkillRepository.save(skill)
  → res.end(JSON.stringify(updatedSkill))
```

---

## 結合度の方針

| 原則 | 実装 |
|------|------|
| Handler は Service のみを知る | Handler は Repository を直接呼ばない |
| Service は同レイヤーの Service を呼べる | `EmployeeService → SkillService` は許可（スキルタグ作成委譲） |
| Repository はデータアクセスのみ | ビジネスロジックを持たない |
| Middleware は AuthService のみ依存 | 他 Service への依存なし |
| 循環依存禁止 | `SkillService → EmployeeRepository`（逆は禁止） |
