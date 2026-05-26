import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as crypto from 'crypto';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';

// ── Helpers to create deterministic hashes for tests ──
function makeHash(password: string): string {
  const salt = 'aabbccddeeff0011aabbccddeeff0011';
  const hash = crypto.createHash('sha256').update(salt + password).digest('hex');
  return `${salt}:${hash}`;
}

// ── Stub the employee data ──
const TEST_EMPLOYEES = [
  {
    id: 'emp-t01',
    name: 'テスト一郎',
    email: 'test1@example.com',
    departmentId: 'dept-001',
    position: 'エンジニア',
    role: 'employee' as const,
    hireDate: '2023-01-01',
    skills: [],
    pendingSkills: [],
    passwordHash: makeHash('password123'),
    bio: '',
    createdAt: '2023-01-01T00:00:00.000Z',
    updatedAt: '2023-01-01T00:00:00.000Z',
  },
  {
    id: 'emp-t02',
    name: 'テスト二郎',
    email: 'test2@example.com',
    departmentId: 'dept-001',
    position: 'マネージャー',
    role: 'manager' as const,
    hireDate: '2022-01-01',
    skills: [],
    pendingSkills: [],
    passwordHash: makeHash('managerpass'),
    bio: '',
    createdAt: '2022-01-01T00:00:00.000Z',
    updatedAt: '2022-01-01T00:00:00.000Z',
  },
];

let tmpDir: string;
let hashPassword: Function;
let verifyPassword: Function;
let login: Function;
let logout: Function;
let validateSession: Function;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-auth-test-'));
  fs.writeFileSync(path.join(tmpDir, 'employees.json'), JSON.stringify(TEST_EMPLOYEES));
  fs.writeFileSync(path.join(tmpDir, 'departments.json'), JSON.stringify([]));
  fs.writeFileSync(path.join(tmpDir, 'skills.json'), JSON.stringify([]));
  process.env.DATA_DIR = tmpDir;

  const svc = await import('../src/auth/auth-service.js');
  hashPassword = svc.hashPassword;
  verifyPassword = svc.verifyPassword;
  login = svc.login;
  logout = svc.logout;
  validateSession = svc.validateSession;
});

after(() => {
  fs.rmSync(tmpDir, { recursive: true });
  delete process.env.DATA_DIR;
});

describe('hashPassword', () => {
  it('returns salt:hash format', () => {
    const result = hashPassword('mypassword');
    assert.match(result, /^[0-9a-f]{32}:[0-9a-f]{64}$/);
  });

  it('produces different hashes for the same password (random salt)', () => {
    const h1 = hashPassword('same');
    const h2 = hashPassword('same');
    assert.notEqual(h1, h2);
  });
});

describe('verifyPassword', () => {
  it('returns true for correct password', () => {
    const hash = hashPassword('correct');
    assert.equal(verifyPassword('correct', hash), true);
  });

  it('returns false for wrong password', () => {
    const hash = hashPassword('correct');
    assert.equal(verifyPassword('wrong', hash), false);
  });

  it('returns false for malformed stored hash', () => {
    assert.equal(verifyPassword('any', 'not-a-valid-hash'), false);
  });
});

describe('login', () => {
  it('returns session info for valid credentials', () => {
    const result = login('test1@example.com', 'password123');
    assert.equal(result.employeeId, 'emp-t01');
    assert.equal(result.role, 'employee');
    assert.equal(result.name, 'テスト一郎');
    assert.equal(typeof result.sessionId, 'string');
  });

  it('throws 401 for unknown email (same message as wrong password)', () => {
    assert.throws(
      () => login('unknown@example.com', 'any'),
      (err: { statusCode: number; message: string }) => {
        assert.equal(err.statusCode, 401);
        assert.equal(err.message, 'メールアドレスまたはパスワードが正しくありません');
        return true;
      }
    );
  });

  it('throws 401 for wrong password with same message', () => {
    assert.throws(
      () => login('test1@example.com', 'wrongpass'),
      (err: { statusCode: number; message: string }) => {
        assert.equal(err.statusCode, 401);
        assert.equal(err.message, 'メールアドレスまたはパスワードが正しくありません');
        return true;
      }
    );
  });
});

describe('logout & validateSession', () => {
  it('validateSession returns session after login', () => {
    const result = login('test2@example.com', 'managerpass');
    const session = validateSession(result.sessionId);
    assert.equal(session.employeeId, 'emp-t02');
    assert.equal(session.role, 'manager');
  });

  it('validateSession throws 401 for invalid session id', () => {
    assert.throws(
      () => validateSession('invalid-session-id'),
      (err: { statusCode: number }) => {
        assert.equal(err.statusCode, 401);
        return true;
      }
    );
  });

  it('validateSession throws 401 after logout', () => {
    const result = login('test1@example.com', 'password123');
    logout(result.sessionId);
    assert.throws(
      () => validateSession(result.sessionId),
      (err: { statusCode: number }) => {
        assert.equal(err.statusCode, 401);
        return true;
      }
    );
  });
});
