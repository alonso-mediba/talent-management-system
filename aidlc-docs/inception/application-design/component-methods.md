# コンポーネントメソッド定義 — タレントマネジメントシステム

**注意**: 詳細なビジネスロジックは Functional Design（CONSTRUCTION フェーズ）で定義する。  
このドキュメントはメソッドシグネチャと入出力の概要を示す。

---

## 共有型 (`src/shared/types.ts`)

```typescript
// Enums
type Role = 'employee' | 'manager' | 'hr_admin';
type SkillStatus = 'pending' | 'approved' | 'rejected';

// Core Entities
interface Employee {
  id: string;
  name: string;
  email: string;
  department: string;       // department name (denormalized)
  departmentId: string;
  position: string;
  skills: string[];         // approved skill tag IDs
  pendingSkills: string[];  // pending skill tag IDs
  hireDate: string;         // ISO date
  bio: string;
  role: Role;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

interface Skill {
  id: string;
  name: string;
  status: SkillStatus;
  aliases: string[];        // merged skill names
  createdBy: string;        // employee ID
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

interface Department {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

interface Session {
  id: string;
  employeeId: string;
  role: Role;
  departmentId: string;
  expiresAt: string;
}

// Request/Response helpers
interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface PaginationParams {
  page: number;    // 1-based, default 1
  pageSize: number; // default 20
}

interface EmployeeSearchQuery extends PaginationParams {
  departmentId?: string;
  position?: string;
  skills?: string[];  // AND search — all must match
}
```

---

## EmployeeRepository

```typescript
class EmployeeRepository {
  findAll(): Employee[]
  findById(id: string): Employee | null
  findByEmail(email: string): Employee | null
  findByDepartment(departmentId: string): Employee[]
  save(employee: Employee): Employee          // create or update
  delete(id: string): boolean
}
```

---

## EmployeeService

```typescript
class EmployeeService {
  listEmployees(query: EmployeeSearchQuery): PaginatedResult<Employee>
  getEmployee(id: string): Employee                                      // throws NotFoundError
  createEmployee(data: CreateEmployeeInput): Employee                    // hr_admin only — enforced by middleware
  updateEmployee(id: string, data: UpdateEmployeeInput, session: Session): Employee
  deleteEmployee(id: string): void                                       // hr_admin only — enforced by middleware
  searchEmployees(query: EmployeeSearchQuery): PaginatedResult<Employee>
}

interface CreateEmployeeInput {
  name: string; email: string; departmentId: string; position: string;
  skills?: string[]; hireDate: string; bio?: string; role: Role; password: string;
}

interface UpdateEmployeeInput {
  name?: string; departmentId?: string; position?: string;
  newSkillNames?: string[];  // added as pending
  hireDate?: string; bio?: string;
}
```

---

## SkillRepository

```typescript
class SkillRepository {
  findAll(): Skill[]
  findById(id: string): Skill | null
  findByStatus(status: SkillStatus): Skill[]
  findByName(name: string): Skill | null
  save(skill: Skill): Skill
  delete(id: string): boolean
}
```

---

## SkillService

```typescript
class SkillService {
  listApprovedSkills(): Skill[]
  listPendingSkills(): Skill[]                                           // manager/hr_admin only — enforced by middleware
  createSkill(name: string, createdBy: string): Skill                   // creates as pending
  approveSkill(id: string, reviewerId: string): Skill
  rejectSkill(id: string, reviewerId: string): Skill
  updateSkill(id: string, data: UpdateSkillInput): Skill
  deleteSkill(id: string): void
  mergeSkills(sourceId: string, targetId: string): Skill                // add source.name to target.aliases, reassign employees
  aggregateBySkill(): SkillAggregation[]                                // approved skills with employee count
}

interface UpdateSkillInput { name?: string; aliases?: string[]; }
interface SkillAggregation { skillId: string; skillName: string; employeeCount: number; }
```

---

## DepartmentRepository

```typescript
class DepartmentRepository {
  findAll(): Department[]
  findById(id: string): Department | null
  findByName(name: string): Department | null
  save(department: Department): Department
  delete(id: string): boolean
}
```

---

## DepartmentService

```typescript
class DepartmentService {
  listDepartments(): Department[]
  createDepartment(name: string): Department
  updateDepartment(id: string, name: string): Department                 // cascades to Employee.department
  deleteDepartment(id: string): void                                     // throws ConflictError if employees exist
}
```

---

## AuthService

```typescript
class AuthService {
  login(email: string, password: string): { session: Session; sessionId: string }
  logout(sessionId: string): void
  getSession(sessionId: string): Session | null
  isSessionValid(sessionId: string): boolean
  hasRole(session: Session, requiredRole: Role): boolean
  isDepartmentManager(session: Session, targetDepartmentId: string): boolean
}
```

---

## SessionStore

```typescript
class SessionStore {
  set(sessionId: string, session: Session): void
  get(sessionId: string): Session | null
  delete(sessionId: string): void
  cleanup(): void    // remove expired sessions
}
```

---

## FileStore

```typescript
function readJson<T>(filePath: string): T
function writeJson<T>(filePath: string, data: T): void
```

---

## Middleware

```typescript
// Attaches session to request context; returns 401 if no valid session
function requireAuth(req: IncomingMessage, res: ServerResponse, session: Session | null): boolean

// Returns 403 if session role is insufficient
function requireRole(res: ServerResponse, session: Session, requiredRole: Role): boolean

// Returns 403 if manager is not in same department as target employee
function requireSameDepartment(res: ServerResponse, session: Session, targetDepartmentId: string): boolean
```

---

## Server (`src/server.ts`)

```typescript
// Entry point
const server = http.createServer((req, res) => {
  const { method, url } = req;
  const [path, queryString] = (url ?? '/').split('?');

  // Static files
  if (!path.startsWith('/api/')) { return serveStatic(req, res, path); }

  // API routing — method + path dispatch
  if (method === 'POST' && path === '/api/auth/login')    return authHandler.login(req, res);
  if (method === 'POST' && path === '/api/auth/logout')   return authHandler.logout(req, res);
  if (method === 'GET'  && path === '/api/employees')     return employeeHandler.list(req, res);
  // ... (all routes)
  return send404(res);
});
```
