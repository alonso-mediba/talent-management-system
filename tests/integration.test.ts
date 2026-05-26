import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as http from 'http';
import type { IncomingMessage, ServerResponse } from 'http';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import * as crypto from 'crypto';

// ── Setup temp data dir ──
function makeHash(password: string): string {
  const salt = 'aabbccddeeff0011aabbccddeeff0011';
  const hash = crypto.createHash('sha256').update(salt + password).digest('hex');
  return `${salt}:${hash}`;
}

const SEED_DEPARTMENTS = [
  { id: 'dept-001', name: 'エンジニアリング部', createdAt: '2023-01-01T00:00:00.000Z', updatedAt: '2023-01-01T00:00:00.000Z' },
];

const SEED_EMPLOYEES = [
  { id: 'emp-i01', name: '統合テスト太郎', email: 'integration@example.com', departmentId: 'dept-001', position: 'エンジニア', role: 'hr_admin' as const, hireDate: '2020-01-01', skills: [], pendingSkills: [], passwordHash: makeHash('testpass'), bio: '', createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z' },
];

const SEED_SKILLS = [
  { id: 'skill-i01', name: 'TypeScript', status: 'approved' as const, createdBy: 'emp-i01', reviewedBy: null, createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z' },
];

let tmpDir: string;
let server: http.Server;
let baseUrl: string;
let sessionCookie: string = '';

// ── HTTP helpers ──
function request(
  method: string,
  path: string,
  body?: unknown,
  cookie?: string
): Promise<{ status: number; data: unknown; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const bodyStr = body ? JSON.stringify(body) : '';
    const options: http.RequestOptions = {
      hostname: '127.0.0.1',
      port: parseInt(new URL(baseUrl).port),
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(bodyStr),
        ...(cookie ? { Cookie: cookie } : {}),
      },
    };
    const req = http.request(options, (res: IncomingMessage) => {
      let raw = '';
      res.on('data', (c: Buffer) => { raw += c; });
      res.on('end', () => {
        const data = raw ? JSON.parse(raw) : null;
        resolve({ status: res.statusCode || 0, data, headers: res.headers });
      });
    });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-integration-test-'));
  fs.writeFileSync(path.join(tmpDir, 'departments.json'), JSON.stringify(SEED_DEPARTMENTS));
  fs.writeFileSync(path.join(tmpDir, 'employees.json'), JSON.stringify(SEED_EMPLOYEES));
  fs.writeFileSync(path.join(tmpDir, 'skills.json'), JSON.stringify(SEED_SKILLS));
  process.env.DATA_DIR = tmpDir;
  process.env.PORT = '0'; // Let OS assign port

  // Dynamically import to pick up DATA_DIR
  const { handleRequest } = await import('../server.js');
  server = http.createServer((req: IncomingMessage, res: ServerResponse) => {
    handleRequest(req, res).catch((err: unknown) => {
      console.error(err);
      if (!res.headersSent) { res.writeHead(500); res.end(); }
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => {
    server.close((err?: Error) => { if (err) reject(err); else resolve(); });
  });
  fs.rmSync(tmpDir, { recursive: true });
  delete process.env.DATA_DIR;
  delete process.env.PORT;
});

describe('POST /api/auth/login', () => {
  it('returns 400 for missing credentials', async () => {
    const res = await request('POST', '/api/auth/login', { email: 'integration@example.com' });
    assert.equal(res.status, 400);
  });

  it('returns 401 for wrong password', async () => {
    const res = await request('POST', '/api/auth/login', { email: 'integration@example.com', password: 'wrong' });
    assert.equal(res.status, 401);
  });

  it('returns 200 and sets cookie for valid credentials', async () => {
    const res = await request('POST', '/api/auth/login', { email: 'integration@example.com', password: 'testpass' });
    assert.equal(res.status, 200);
    const setCookie = res.headers['set-cookie'];
    assert.ok(setCookie, 'Set-Cookie header should be present');
    sessionCookie = setCookie[0].split(';')[0]; // Extract session_id=...
    assert.match(sessionCookie, /session_id=/);
  });
});

describe('GET /api/auth/me', () => {
  it('returns 401 without session', async () => {
    const res = await request('GET', '/api/auth/me');
    assert.equal(res.status, 401);
  });

  it('returns user info with valid session', async () => {
    const res = await request('GET', '/api/auth/me', undefined, sessionCookie);
    assert.equal(res.status, 200);
    const data = res.data as { employeeId: string; role: string };
    assert.equal(data.employeeId, 'emp-i01');
    assert.equal(data.role, 'hr_admin');
  });
});

describe('GET /api/departments', () => {
  it('returns 401 without session', async () => {
    const res = await request('GET', '/api/departments');
    assert.equal(res.status, 401);
  });

  it('returns departments with valid session', async () => {
    const res = await request('GET', '/api/departments', undefined, sessionCookie);
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.data));
    assert.equal((res.data as unknown[]).length, 1);
  });
});

describe('GET /api/employees', () => {
  it('returns 401 without session', async () => {
    const res = await request('GET', '/api/employees');
    assert.equal(res.status, 401);
  });

  it('returns paginated employees with session', async () => {
    const res = await request('GET', '/api/employees', undefined, sessionCookie);
    assert.equal(res.status, 200);
    const data = res.data as { total: number; data: unknown[] };
    assert.equal(data.total, 1);
    assert.equal(data.data.length, 1);
  });
});

describe('GET /api/skills', () => {
  it('returns approved skills', async () => {
    const res = await request('GET', '/api/skills', undefined, sessionCookie);
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.data));
    assert.equal((res.data as { status: string }[]).every(s => s.status === 'approved'), true);
  });
});

describe('POST /api/auth/logout', () => {
  it('clears session and subsequent me returns 401', async () => {
    const logoutRes = await request('POST', '/api/auth/logout', {}, sessionCookie);
    assert.equal(logoutRes.status, 200);
    const meRes = await request('GET', '/api/auth/me', undefined, sessionCookie);
    assert.equal(meRes.status, 401);
  });
});
