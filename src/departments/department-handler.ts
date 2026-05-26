import { IncomingMessage, ServerResponse } from 'http';
import {
  listDepartments,
  getDepartment,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from './department-service';
import { requireAuth, requireRole, sendJson } from '../shared/middleware';

// GET /api/departments, POST /api/departments
export async function handleDepartments(
  req: IncomingMessage,
  res: ServerResponse,
  body: unknown
): Promise<void> {
  const session = requireAuth(req);
  const method = req.method || 'GET';

  if (method === 'GET') {
    requireRole(session, 'employee');
    const departments = listDepartments();
    sendJson(res, 200, departments);
    return;
  }

  if (method === 'POST') {
    requireRole(session, 'hr_admin');
    const { name } = (body as Record<string, string>) || {};
    const dept = createDepartment(name);
    sendJson(res, 201, dept);
    return;
  }

  sendJson(res, 405, { error: 'Method Not Allowed' });
}

// GET /api/departments/:id, PUT /api/departments/:id, DELETE /api/departments/:id
export async function handleDepartment(
  req: IncomingMessage,
  res: ServerResponse,
  id: string,
  body: unknown
): Promise<void> {
  const session = requireAuth(req);
  const method = req.method || 'GET';

  if (method === 'GET') {
    requireRole(session, 'employee');
    const dept = getDepartment(id);
    sendJson(res, 200, dept);
    return;
  }

  if (method === 'PUT') {
    requireRole(session, 'hr_admin');
    const { name } = (body as Record<string, string>) || {};
    const dept = updateDepartment(id, name);
    sendJson(res, 200, dept);
    return;
  }

  if (method === 'DELETE') {
    requireRole(session, 'hr_admin');
    deleteDepartment(id);
    res.writeHead(204);
    res.end();
    return;
  }

  sendJson(res, 405, { error: 'Method Not Allowed' });
}
