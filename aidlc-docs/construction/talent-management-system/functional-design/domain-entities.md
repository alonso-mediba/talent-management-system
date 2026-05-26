# ドメインエンティティ定義 — talent-management-system

---

## Employee

```typescript
interface Employee {
  id: string;              // UUID v4（crypto.randomUUID()）
  name: string;            // 氏名
  email: string;           // 社内メールアドレス（UNIQUE）
  departmentId: string;    // 部署ID（外部キー相当）
  department: string;      // 部署名（非正規化・表示用）
  position: string;        // 役職
  skills: string[];        // 承認済みスキルタグID配列
  pendingSkills: string[]; // 承認待ちスキルタグID配列
  hireDate: string;        // ISO date (YYYY-MM-DD)
  bio: string;             // 自己紹介テキスト（空文字可）
  role: Role;              // 'employee' | 'manager' | 'hr_admin'
  passwordHash: string;    // "{salt}:{sha256hash}" 形式
  createdAt: string;       // ISO 8601 datetime
  updatedAt: string;       // ISO 8601 datetime
}
```

### APIレスポンス型（passwordHash 除外）

```typescript
// GET /api/employees, GET /api/employees/:id — 全ロール共通ベース
interface EmployeePublicView {
  id: string; name: string; email: string;
  departmentId: string; department: string; position: string;
  skills: string[];        // approved skill IDs のみ
  hireDate: string; bio: string; role: Role;
  createdAt: string; updatedAt: string;
  // pendingSkills は含めない
}

// GET /api/employees/:id — 本人 OR manager/hr_admin のみ追加
interface EmployeeDetailView extends EmployeePublicView {
  pendingSkills: string[]; // 承認待ちスキルタグID
}
```

### パスワードハッシュ仕様

```typescript
// 保存形式: "{16バイトhexsalt}:{sha256hex}"
// 例: "a3f8c1...:{hash}"
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.createHash('sha256').update(salt + password).digest('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  const candidate = crypto.createHash('sha256').update(salt + password).digest('hex');
  return candidate === hash;
}
```

---

## Skill

```typescript
interface Skill {
  id: string;              // UUID v4
  name: string;            // スキルタグ名（例: "TypeScript"）
  status: SkillStatus;     // 'pending' | 'approved' | 'rejected'
  aliases: string[];       // 統合された旧タグ名（merge時に追加）
  createdBy: string;       // 作成者の Employee ID
  reviewedBy: string | null; // 承認・却下した Employee ID
  createdAt: string;
  updatedAt: string;
}

type SkillStatus = 'pending' | 'approved' | 'rejected';
```

### スキルタグ状態遷移

```
[新規入力] ──→ pending
pending    ──→ approved  (manager/hr_admin が approve)
pending    ──→ rejected  (manager/hr_admin が reject)
approved   ──→ (edit / delete / merge 可能)
rejected   ──→ (管理者のみ参照可。再activateは merge または新規作成で対応)
```

### 重複名チェックロジック

```
入力名 N で新規作成リクエスト:
  1. skills.json から name === N を検索
  2. 見つかった場合:
     - status が 'approved' または 'pending' → 既存タグをそのまま返す (200 OK)
     - status が 'rejected' → 新規 pending タグとして作成 (201 Created)
  3. 見つからない場合 → 新規 pending タグとして作成 (201 Created)
```

---

## Department

```typescript
interface Department {
  id: string;    // UUID v4
  name: string;  // 部署名（UNIQUE）
  createdAt: string;
  updatedAt: string;
}
```

---

## Session

```typescript
interface Session {
  id: string;          // UUID v4（Cookie値として使用）
  employeeId: string;
  role: Role;
  departmentId: string;
  createdAt: string;
  expiresAt: string;   // createdAt + 1時間
}

type Role = 'employee' | 'manager' | 'hr_admin';
```

### セッション管理仕様
- **ストレージ**: `Map<string, Session>`（プロセスメモリ）
- **Cookie名**: `session_id`
- **Cookie属性**: `HttpOnly; SameSite=Strict; Path=/`
- **有効期限**: 1時間（リクエストごとに `expiresAt` をチェック）
- **クリーンアップ**: セッション取得時にexpired判定（遅延削除）

---

## データファイル構造

### `data/employees.json`
```json
[
  {
    "id": "uuid",
    "name": "山田 太郎",
    "email": "yamada@example.com",
    "departmentId": "dept-001",
    "department": "エンジニアリング",
    "position": "シニアエンジニア",
    "skills": ["skill-001", "skill-002"],
    "pendingSkills": ["skill-010"],
    "hireDate": "2020-04-01",
    "bio": "バックエンドが得意です",
    "role": "employee",
    "passwordHash": "salt:hash",
    "createdAt": "2026-01-01T00:00:00+09:00",
    "updatedAt": "2026-05-01T00:00:00+09:00"
  }
]
```

### `data/skills.json`
```json
[
  {
    "id": "skill-001",
    "name": "TypeScript",
    "status": "approved",
    "aliases": ["TS", "typescript"],
    "createdBy": "emp-001",
    "reviewedBy": "mgr-001",
    "createdAt": "2026-01-01T00:00:00+09:00",
    "updatedAt": "2026-01-02T00:00:00+09:00"
  }
]
```

### `data/departments.json`
```json
[
  {
    "id": "dept-001",
    "name": "エンジニアリング",
    "createdAt": "2026-01-01T00:00:00+09:00",
    "updatedAt": "2026-01-01T00:00:00+09:00"
  }
]
```
