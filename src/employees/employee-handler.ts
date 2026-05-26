import { IncomingMessage, ServerResponse } from 'http';
import {
  listEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  toDetailView,
} from './employee-service';
import { EmployeeSearchQuery, CreateEmployeeInput, UpdateEmployeeInput } from '../shared/types';
import { requireAuth, requireRole, requireSameDept, sendJson } from '../shared/middleware';
import { resolveOrCreateSkill } from '../skills/skill-service';
import { SkillRepository } from '../skills/skill-repository';

const skillRepository = new SkillRepository();

function parseIntParam(val: string | string[] | undefined, def: number): number {
  if (!val) return def;
  const n = parseInt(Array.isArray(val) ? val[0] : val, 10);
  return isNaN(n) ? def : n;
}

function toArray(val: string | string[] | undefined): string[] | undefined {
  if (!val) return undefined;
  return Array.isArray(val) ? val : [val];
}

// GET /api/employees, POST /api/employees
export async function handleEmployees(
  req: IncomingMessage,
  res: ServerResponse,
  query: Record<string, string | string[]>,
  body?: unknown
): Promise<void> {
  const session = requireAuth(req);
  const method = req.method || 'GET';

  if (method === 'GET') {
    requireRole(session, 'employee');
    const searchQuery: EmployeeSearchQuery = {
      page: parseIntParam(query['page'], 1),
      pageSize: parseIntParam(query['pageSize'], 20),
      departmentId: query['departmentId'] as string | undefined,
      position: query['position'] as string | undefined,
      skills: toArray(query['skills']),
    };
    const result = listEmployees(searchQuery);
    sendJson(res, 200, result);
    return;
  }

  if (method === 'POST') {
    requireRole(session, 'hr_admin');
    const input = body as CreateEmployeeInput;
    if (!input.name || !input.email || !input.departmentId || !input.position || !input.hireDate || !input.password || !input.role) {
      sendJson(res, 400, { error: 'name, email, departmentId, position, hireDate, password, role は必須です' });
      return;
    }
    const employee = createEmployee(input);
    // Return without passwordHash
    const { passwordHash: _pw, ...view } = employee;
    sendJson(res, 201, view);
    return;
  }

  sendJson(res, 405, { error: 'Method Not Allowed' });
}

// GET /api/employees/:id, PUT /api/employees/:id, DELETE /api/employees/:id
export async function handleEmployee(
  req: IncomingMessage,
  res: ServerResponse,
  id: string,
  body?: unknown
): Promise<void> {
  const session = requireAuth(req);
  const method = req.method || 'GET';

  if (method === 'GET') {
    requireRole(session, 'employee');
    const employee = getEmployee(id);
    const view = toDetailView(employee, session);
    sendJson(res, 200, view);
    return;
  }

  if (method === 'PUT') {
    requireRole(session, 'manager');
    const employee = getEmployee(id);
    requireSameDept(session, employee.departmentId);

    const input = body as UpdateEmployeeInput;

    // Resolve new skill names → IDs (adds pending skills via SkillService)
    const resolver = (names: string[]) =>
      names.map((name) => resolveOrCreateSkill(name, session.employeeId));

    const updated = updateEmployee(id, input, session, resolver);
    const { passwordHash: _pw, ...view } = updated;
    sendJson(res, 200, view);
    return;
  }

  if (method === 'DELETE') {
    requireRole(session, 'hr_admin');
    deleteEmployee(id);

    // BR-EMP-005: clear skill references
    const allSkills = skillRepository.findAll();
    const changed = allSkills.map((s) => {
      let modified = false;
      if (s.createdBy === id) { s = { ...s, createdBy: '' }; modified = true; }
      if (s.reviewedBy === id) { s = { ...s, reviewedBy: null }; modified = true; }
      return modified ? s : s;
    });
    skillRepository.saveAll(changed);

    res.writeHead(204);
    res.end();
    return;
  }

  sendJson(res, 405, { error: 'Method Not Allowed' });
}
