import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';

const SEED_DEPARTMENTS = [
  { id: 'dept-001', name: 'エンジニアリング部', createdAt: '2023-01-01T00:00:00.000Z', updatedAt: '2023-01-01T00:00:00.000Z' },
  { id: 'dept-002', name: 'デザイン部', createdAt: '2023-01-01T00:00:00.000Z', updatedAt: '2023-01-01T00:00:00.000Z' },
];

const SEED_EMPLOYEES = [
  { id: 'emp-001', name: '山田', email: 'a@e.com', departmentId: 'dept-001', position: 'E', role: 'employee' as const, hireDate: '2020-01-01', skills: [], pendingSkills: [], passwordHash: 'x:y', bio: '', createdAt: '', updatedAt: '' },
];

let tmpDir: string;
let listDepartments: Function;
let getDepartment: Function;
let createDepartment: Function;
let updateDepartment: Function;
let deleteDepartment: Function;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-dept-test-'));
  fs.writeFileSync(path.join(tmpDir, 'departments.json'), JSON.stringify(SEED_DEPARTMENTS));
  fs.writeFileSync(path.join(tmpDir, 'employees.json'), JSON.stringify(SEED_EMPLOYEES));
  fs.writeFileSync(path.join(tmpDir, 'skills.json'), JSON.stringify([]));
  process.env.DATA_DIR = tmpDir;
  const svc = await import('../src/departments/department-service.js');
  listDepartments = svc.listDepartments;
  getDepartment = svc.getDepartment;
  createDepartment = svc.createDepartment;
  updateDepartment = svc.updateDepartment;
  deleteDepartment = svc.deleteDepartment;
});

after(() => {
  fs.rmSync(tmpDir, { recursive: true });
  delete process.env.DATA_DIR;
});

describe('listDepartments', () => {
  it('returns all departments', () => {
    const depts = listDepartments();
    assert.equal(depts.length, 2);
  });
});

describe('getDepartment', () => {
  it('returns department by id', () => {
    const dept = getDepartment('dept-001');
    assert.equal(dept.name, 'エンジニアリング部');
  });

  it('throws 404 for unknown id', () => {
    assert.throws(
      () => getDepartment('dept-notexist'),
      (err: { statusCode: number }) => { assert.equal(err.statusCode, 404); return true; }
    );
  });
});

describe('createDepartment', () => {
  it('creates a new department', () => {
    const dept = createDepartment('プロダクト部');
    assert.equal(dept.name, 'プロダクト部');
    assert.ok(dept.id);
    assert.ok(dept.createdAt);
  });

  it('throws 409 for duplicate name', () => {
    assert.throws(
      () => createDepartment('エンジニアリング部'),
      (err: { statusCode: number }) => { assert.equal(err.statusCode, 409); return true; }
    );
  });
});

describe('updateDepartment', () => {
  it('updates department name', () => {
    const dept = updateDepartment('dept-002', 'UXデザイン部');
    assert.equal(dept.name, 'UXデザイン部');
  });

  it('throws 404 for unknown id', () => {
    assert.throws(
      () => updateDepartment('dept-notexist', '名前'),
      (err: { statusCode: number }) => { assert.equal(err.statusCode, 404); return true; }
    );
  });
});

describe('deleteDepartment', () => {
  it('throws 409 when department has employees (BR-DEPT-002)', () => {
    // dept-001 has emp-001
    assert.throws(
      () => deleteDepartment('dept-001'),
      (err: { statusCode: number }) => { assert.equal(err.statusCode, 409); return true; }
    );
  });

  it('deletes a department with no employees', () => {
    // dept-002 updated to UXデザイン部 and has no employees
    deleteDepartment('dept-002');
    assert.throws(
      () => getDepartment('dept-002'),
      (err: { statusCode: number }) => { assert.equal(err.statusCode, 404); return true; }
    );
  });
});
