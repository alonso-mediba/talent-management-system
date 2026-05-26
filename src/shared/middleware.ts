import { IncomingMessage, ServerResponse } from 'http';
import { Session, Role } from './types';
import { validateSession } from '../auth/auth-service';
import { UnauthorizedError, ForbiddenError } from './errors';

// Role hierarchy: hr_admin > manager > employee
const ROLE_LEVELS: Record<Role, number> = {
  employee: 1,
  manager: 2,
  hr_admin: 3,
};

function getSessionCookie(req: IncomingMessage): string | null {
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)session_id=([^;]+)/);
  return match ? match[1] : null;
}

export function requireAuth(req: IncomingMessage): Session {
  const sessionId = getSessionCookie(req);
  if (!sessionId) {
    throw new UnauthorizedError('認証が必要です');
  }
  return validateSession(sessionId);
}

// Require minimum role level (BR-RBAC-001, BR-RBAC-002)
export function requireRole(session: Session, minRole: Role): void {
  if (ROLE_LEVELS[session.role] < ROLE_LEVELS[minRole]) {
    throw new ForbiddenError('この操作を行う権限がありません');
  }
}

// Require same department as the target employee (BR-RBAC-003, BR-RBAC-004)
export function requireSameDept(session: Session, targetDepartmentId: string): void {
  if (session.role === 'hr_admin') return; // hr_admin bypasses department check
  if (session.role === 'manager' && session.departmentId !== targetDepartmentId) {
    throw new ForbiddenError('他部署の社員は編集できません');
  }
}

export function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}
