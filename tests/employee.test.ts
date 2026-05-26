import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import * as crypto from 'crypto';

function makeHash(password: string): string {
  const salt = 'aabbccddeeff0011aabbccddeeff0011';
  const hash = crypto.createHash('sha256').update(salt + password).digest('hex');
  return `${salt}:${hash}`;
}

const SEED_DEPARTMENTS = [
  { id: 'dept-001', name: 'エンジニアリング部', createdAt: '2023-01-01T00:00:00.000Z', updatedAt: '2023-01-01T00:00:00.000Z' },
  { id: 'dept-002', name: 'デザイン部', createdAt: '2023-01-01T00:00:00.000Z', updatedAt: '2023-01-01T00:00:00.000Z' },
];

const SEED_EMPLOYEES = [
  { id: 'emp-001', name: '山田太郎', email: 'yamada@example.com', departmentId: 'dept-001', position: 'エンジニア', role: 'hr_admin' as const, hireDate: '2020-01-01', skills: ['skill-001'], pendingSkills: [], passwordHash: makeHash('pass'), bio: '', createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z' },
  { id: 'emp-002', name: '鈴木花子', email: 'suzuki@example.com', departmentId: 'dept-001', position: 'マネージャー', role: 'manager' as const, hireDate: '2021-01-01', skills: [], pendingSkills: ['skill-pending-1'], passwordHash: makeHash('pass'), bio: '', createdAt: '2021-01-01T00:00:00.000Z', updatedAt: '2021-01-01T00:00:00.000Z' },
  { id: 'emp-003', name: '佐藤次郎', email: 'sato@example.com', departmentId: 'dept-002', position: 'デザイナー', role: 'employee' as const, hireDate: '2022-01-01', skills: [], pendingSkills: [], passwordHash: makeHash('pass'), bio: '自己紹介', createdAt: '2022-01-01T00:00:00.000Z', updatedAt: '2022-01-01T00:00:00.000Z' },
];

const SEED_SKILLS = [
  { id: 'skill-001', name: 'TypeScript', status: 'approved' as const, createdBy: 'emp-001', reviewedBy: null, createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z' },
  { id: 'skill-pending-1', name: 'Rust', status: 'pending' as const, createdBy: 'emp-002', reviewedBy: null, createdAt: '2021-01-01T00:00:00.000Z', updatedAt: '2021-01-01T00:00:00.000Z' },
];

let tmpDir: string;
let listEmployees: Function;
let getEmployee: Function;
let createEmployee: Function;
let updateEmployee: Function;
let deleteEmployee: Function;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-emp-test-'));
  fs.writeFileSync(path.join(tmpDir, 'employees.json'), JSON.stringify(SEED_EMPLOYEES));
  fs.writeFileSync(path.join(tmpDir, 'departments.json'), JSON.stringify(SEED_DEPARTMENTS));
  fs.writeFileSync(path.join(tmpDir, 'skills.json'), JSON.stringify(SEED_SKILLS));
  process.env.DATA_DIR = tmpDir;
  const svc = await import('../src/employees/employee-service.js');
  listEmployees = svc.listEmployees;
  getEmployee = svc.getEmployee;
  createEmployee = svc.createEmployee;
  updateEmployee = svc.updateEmployee;
  deleteEmployee = svc.deleteEmployee;
});

after(() => {
  fs.rmSync(tmpDir, { recursive: true });
  delete process.env.DATA_DIR;
});

describe('listEmployees', () => {
  it('returns paginated employees without passwordHash', async () => {
    const result = await listEmployees({});
    assert.equal(result.total, 3);
    assert.ok(result.data.length > 0);
    assert.equal(result.data[0].passwordHash, undefined);
  });

  it('filters by departmentId', async () => {
    const result = await listEmployees({ departmentId: 'dept-001' });
    assert.equal(result.total, 2);
    result.data.forEach((e: { departmentId: string }) => assert.equal(e.departmentId, 'dept-001'));
  });

  it('respects pageSize and page', async () => {
    const result = await listEmployees({ page: 1, pageSize: 2 });
    assert.equal(result.data.length, 2);
    assert.equal(result.total, 3);
    assert.equal(result.totalPages, 2);
  });
});

describe('getEmployee', () => {
  it('returns employee (raw service object)', () => {
    const emp = getEmployee('emp-001');
    assert.equal(emp.id, 'emp-001');
    assert.equal(emp.name, '\u5c71\u7530\u592a\u90ce');
  });

  it('throws 404 for unknown employee', () => {
    assert.throws(
      () => getEmployee('emp-notexist'),
      (err: { statusCode: number }) => { assert.equal(err.statusCode, 404); return true; }
    );
  });
});

describe('createEmployee', () => {
  it('creates a new employee', () => {
    const input = {
      name: '新入社員',
      email: 'new@example.com',
      departmentId: 'dept-001',
      position: 'インターン',
      role: 'employee' as const,
      hireDate: '2024-04-01',
      password: 'newpass123',
    };
    const emp = createEmployee(input);
    assert.equal(emp.name, '新入社員');
    assert.equal(emp.email, 'new@example.com');
    assert.ok(emp.id);
  });

  it('throws 409 for duplicate email', () => {
    const input = {
      name: '重複',
      email: 'yamada@example.com',
      departmentId: 'dept-001',
      position: 'エンジニア',
      role: 'employee' as const,
      hireDate: '2024-01-01',
      password: 'pass',
    };
    assert.throws(
      () => createEmployee(input),
      (err: { statusCode: number }) => { assert.equal(err.statusCode, 409); return true; }
    );
  });
});

describe('updateEmployee', () => {
  it('updates employee fields', () => {
    const hrAdminSession = { id: 's1', employeeId: 'emp-001', role: 'hr_admin' as const, departmentId: 'dept-001', createdAt: Date.now(), expiresAt: Date.now() + 3600000 };
    const updated = updateEmployee('emp-003', { position: 'シニアデザイナー' }, hrAdminSession, (_names: string[]) => []);
    assert.equal(updated.position, 'シニアデザイナー');
  });
});

describe('deleteEmployee', () => {
  it('deletes an employee', () => {
    deleteEmployee('emp-003');
    assert.throws(
      () => getEmployee('emp-003'),
      (err: { statusCode: number }) => { assert.equal(err.statusCode, 404); return true; }
    );
  });
});
