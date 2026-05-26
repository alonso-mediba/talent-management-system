import { IncomingMessage, ServerResponse } from 'http';
import { login, logout, validateSession } from './auth-service';
import { AppError, BadRequestError } from '../shared/errors';
import { EmployeeRepository } from '../employees/employee-repository';

const employeeRepository = new EmployeeRepository();

function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function getSessionCookie(req: IncomingMessage): string | null {
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)session_id=([^;]+)/);
  return match ? match[1] : null;
}

// POST /api/auth/login
export async function handleLogin(
  _req: IncomingMessage,
  res: ServerResponse,
  body: unknown
): Promise<void> {
  const { email, password } = (body as Record<string, string>) || {};
  if (!email || !password) {
    throw new BadRequestError('email と password は必須です');
  }

  const result = login(email, password);

  // Set HttpOnly session cookie (BR-AUTH-004)
  res.setHeader('Set-Cookie', `session_id=${result.sessionId}; HttpOnly; SameSite=Strict; Path=/`);
  sendJson(res, 200, {
    employeeId: result.employeeId,
    role: result.role,
    departmentId: result.departmentId,
    name: result.name,
  });
}

// GET /api/auth/me
export async function handleMe(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const sessionId = getSessionCookie(req);
  if (!sessionId) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: '認証が必要です' }));
    return;
  }
  const session = validateSession(sessionId);
  const employee = employeeRepository.findById(session.employeeId);
  if (!employee) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: '認証が必要です' }));
    return;
  }
  sendJson(res, 200, {
    employeeId: session.employeeId,
    role: session.role,
    departmentId: session.departmentId,
    name: employee.name,
  });
}

// POST /api/auth/logout
export async function handleLogout(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const sessionId = getSessionCookie(req);
  if (sessionId) {
    logout(sessionId);
  }
  // Clear cookie
  res.setHeader('Set-Cookie', 'session_id=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ message: 'ログアウトしました' }));
}
