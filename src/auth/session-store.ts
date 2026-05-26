import * as crypto from 'crypto';
import { Session } from '../shared/types';

// In-memory session store
const sessions = new Map<string, Session>();

// Session TTL: 1 hour
const SESSION_TTL_MS = 60 * 60 * 1000;

export function createSession(employeeId: string, role: Session['role'], departmentId: string): Session {
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  const session: Session = { id, employeeId, role, departmentId, expiresAt };
  sessions.set(id, session);
  return session;
}

export function getSession(id: string): Session | null {
  const session = sessions.get(id);
  if (!session) return null;

  // Check expiry and clean up expired session
  if (new Date(session.expiresAt) <= new Date()) {
    sessions.delete(id);
    return null;
  }
  return session;
}

export function deleteSession(id: string): void {
  sessions.delete(id);
}

export function clearExpiredSessions(): void {
  const now = new Date();
  for (const [id, session] of sessions) {
    if (new Date(session.expiresAt) <= now) {
      sessions.delete(id);
    }
  }
}
