import { IncomingMessage, ServerResponse } from 'http';
import {
  listApprovedSkills,
  listPendingSkillClaims,
  getAggregations,
  createSkill,
  approveSkill,
  rejectSkill,
  mergeSkills,
  updateSkill,
  deleteSkill,
  approveSkillClaim,
  rejectSkillClaim,
} from './skill-service';
import { requireAuth, requireRole, sendJson } from '../shared/middleware';

// GET /api/skills, POST /api/skills
export async function handleSkills(
  req: IncomingMessage,
  res: ServerResponse,
  _query: Record<string, string | string[]>,
  body?: unknown
): Promise<void> {
  const session = requireAuth(req);
  const method = req.method || 'GET';

  if (method === 'GET') {
    requireRole(session, 'employee');
    sendJson(res, 200, listApprovedSkills());
    return;
  }

  if (method === 'POST') {
    requireRole(session, 'employee');
    const { name } = (body as Record<string, string>) || {};
    const { skill, created } = createSkill(name, session.employeeId);
    sendJson(res, created ? 201 : 200, skill);
    return;
  }

  sendJson(res, 405, { error: 'Method Not Allowed' });
}

// GET /api/skills/pending — returns pending employee skill claims
export async function handleSkillsPending(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const session = requireAuth(req);
  requireRole(session, 'manager');
  sendJson(res, 200, listPendingSkillClaims());
}

// PUT /api/skill-claims/:employeeId/:skillId/approve
export async function handleSkillClaimApprove(
  req: IncomingMessage,
  res: ServerResponse,
  employeeId: string,
  skillId: string
): Promise<void> {
  const session = requireAuth(req);
  requireRole(session, 'manager');
  approveSkillClaim(employeeId, skillId);
  sendJson(res, 200, { ok: true });
}

// PUT /api/skill-claims/:employeeId/:skillId/reject
export async function handleSkillClaimReject(
  req: IncomingMessage,
  res: ServerResponse,
  employeeId: string,
  skillId: string
): Promise<void> {
  const session = requireAuth(req);
  requireRole(session, 'manager');
  rejectSkillClaim(employeeId, skillId);
  sendJson(res, 200, { ok: true });
}

// GET /api/skills/aggregations
export async function handleSkillsAggregations(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const session = requireAuth(req);
  requireRole(session, 'employee');
  sendJson(res, 200, getAggregations());
}

// PUT /api/skills/:id, DELETE /api/skills/:id
export async function handleSkill(
  req: IncomingMessage,
  res: ServerResponse,
  id: string,
  body?: unknown
): Promise<void> {
  const session = requireAuth(req);
  const method = req.method || 'GET';

  if (method === 'PUT') {
    requireRole(session, 'manager');
    const { name } = (body as Record<string, string>) || {};
    const skill = updateSkill(id, name);
    sendJson(res, 200, skill);
    return;
  }

  if (method === 'DELETE') {
    requireRole(session, 'manager');
    deleteSkill(id);
    res.writeHead(204);
    res.end();
    return;
  }

  sendJson(res, 405, { error: 'Method Not Allowed' });
}

// PUT /api/skills/:id/approve
export async function handleSkillApprove(
  req: IncomingMessage,
  res: ServerResponse,
  id: string
): Promise<void> {
  const session = requireAuth(req);
  requireRole(session, 'manager');
  const skill = approveSkill(id, session.employeeId);
  sendJson(res, 200, skill);
}

// PUT /api/skills/:id/reject
export async function handleSkillReject(
  req: IncomingMessage,
  res: ServerResponse,
  id: string
): Promise<void> {
  const session = requireAuth(req);
  requireRole(session, 'manager');
  const skill = rejectSkill(id, session.employeeId);
  sendJson(res, 200, skill);
}

// POST /api/skills/:id/merge
export async function handleSkillMerge(
  req: IncomingMessage,
  res: ServerResponse,
  sourceId: string,
  body: unknown
): Promise<void> {
  const session = requireAuth(req);
  requireRole(session, 'manager');
  const { targetId } = (body as Record<string, string>) || {};
  if (!targetId) {
    sendJson(res, 400, { error: 'targetId は必須です' });
    return;
  }
  const skill = mergeSkills(sourceId, targetId);
  sendJson(res, 200, skill);
}
