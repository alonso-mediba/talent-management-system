import * as crypto from 'crypto';
import { Session } from '../shared/types';
import { UnauthorizedError } from '../shared/errors';
import { createSession, getSession, deleteSession } from './session-store';
import { EmployeeRepository } from '../employees/employee-repository';

const employeeRepository = new EmployeeRepository();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.createHash('sha256').update(salt + password).digest('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.createHash('sha256').update(salt + password).digest('hex');
  return candidate === hash;
}

export interface LoginResult {
  employeeId: string;
  role: Session['role'];
  name: string;
  departmentId: string;
  sessionId: string;
}

export function login(email: string, password: string): LoginResult {
  const INVALID_MSG = 'メールアドレスまたはパスワードが正しくありません';

  const employee = employeeRepository.findByEmail(email);
  if (!employee) {
    throw new UnauthorizedError(INVALID_MSG);
  }

  if (!verifyPassword(password, employee.passwordHash)) {
    throw new UnauthorizedError(INVALID_MSG);
  }

  const session = createSession(employee.id, employee.role, employee.departmentId);
  return {
    employeeId: employee.id,
    role: employee.role,
    name: employee.name,
    departmentId: employee.departmentId,
    sessionId: session.id,
  };
}

export function logout(sessionId: string): void {
  deleteSession(sessionId);
}

export function validateSession(sessionId: string): Session {
  const session = getSession(sessionId);
  if (!session) {
    throw new UnauthorizedError('認証が必要です');
  }
  return session;
}
