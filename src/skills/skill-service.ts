import * as crypto from 'crypto';
import { Skill } from '../shared/types';
import { SkillRepository } from './skill-repository';
import { EmployeeRepository } from '../employees/employee-repository';
import { NotFoundError, BadRequestError } from '../shared/errors';

const skillRepository = new SkillRepository();
const employeeRepository = new EmployeeRepository();

export function listApprovedSkills(): Skill[] {
  return skillRepository.findByStatus('approved');
}

export function listPendingSkills(): Skill[] {
  return skillRepository.findByStatus('pending');
}

export function getAggregations(): Array<{ skillId: string; name: string; count: number }> {
  const approved = skillRepository.findByStatus('approved');
  const employees = employeeRepository.findAll();
  return approved.map((skill) => ({
    skillId: skill.id,
    name: skill.name,
    count: employees.filter((e) => e.skills.includes(skill.id)).length,
  }));
}

// BR-SKL-003, BR-SKL-004: duplicate name handling
// Returns { skill, created: true } for new, { skill, created: false } for existing
export function resolveOrCreateSkill(
  name: string,
  createdBy: string
): string {
  if (!name || name.trim() === '') {
    throw new BadRequestError('スキル名は必須です');
  }
  const trimmed = name.trim();
  const existing = skillRepository.findByName(trimmed);

  if (existing) {
    if (existing.status === 'approved' || existing.status === 'pending') {
      // BR-SKL-003: return existing skill ID
      return existing.id;
    }
    // BR-SKL-004: status === 'rejected' — create new pending skill
  }

  const now = new Date().toISOString();
  const skill: Skill = {
    id: `skill-${crypto.randomUUID()}`,
    name: trimmed,
    status: 'approved',
    aliases: [],
    createdBy,
    reviewedBy: null,
    createdAt: now,
    updatedAt: now,
  };
  skillRepository.save(skill);
  return skill.id;
}

// POST /api/skills — creates a new pending skill (used by employee role via handler)
export function createSkill(name: string, createdBy: string): { skill: Skill; created: boolean } {
  if (!name || name.trim() === '') {
    throw new BadRequestError('スキル名は必須です');
  }
  const trimmed = name.trim();
  const existing = skillRepository.findByName(trimmed);

  if (existing) {
    if (existing.status === 'approved' || existing.status === 'pending') {
      return { skill: existing, created: false }; // 200
    }
    // rejected — fall through to create new
  }

  const now = new Date().toISOString();
  const skill: Skill = {
    id: `skill-${crypto.randomUUID()}`,
    name: trimmed,
    status: 'approved',
    aliases: [],
    createdBy,
    reviewedBy: null,
    createdAt: now,
    updatedAt: now,
  };
  skillRepository.save(skill);
  return { skill, created: true };
}

export function approveSkill(id: string, reviewerId: string): Skill {
  const skill = skillRepository.findById(id);
  if (!skill) throw new NotFoundError('スキルが見つかりません');
  const updated: Skill = {
    ...skill,
    status: 'approved',
    reviewedBy: reviewerId,
    updatedAt: new Date().toISOString(),
  };
  return skillRepository.save(updated);
}

export function rejectSkill(id: string, reviewerId: string): Skill {
  const skill = skillRepository.findById(id);
  if (!skill) throw new NotFoundError('スキルが見つかりません');
  const updated: Skill = {
    ...skill,
    status: 'rejected',
    reviewedBy: reviewerId,
    updatedAt: new Date().toISOString(),
  };
  return skillRepository.save(updated);
}

// BR-SKL-007: merge source into target
export function mergeSkills(sourceId: string, targetId: string): Skill {
  const source = skillRepository.findById(sourceId);
  if (!source) throw new NotFoundError('マージ元スキルが見つかりません');
  const target = skillRepository.findById(targetId);
  if (!target) throw new NotFoundError('マージ先スキルが見つかりません');
  if (sourceId === targetId) throw new BadRequestError('同じスキルにはマージできません');

  // Update target: add source.name to aliases
  const updatedTarget: Skill = {
    ...target,
    aliases: [...target.aliases, source.name],
    updatedAt: new Date().toISOString(),
  };
  skillRepository.save(updatedTarget);

  // Replace all employee skill references: source.id → target.id
  const employees = employeeRepository.findAll();
  const updatedEmployees = employees.map((emp) => {
    let changed = false;
    let skills = [...emp.skills];
    let pendingSkills = [...emp.pendingSkills];

    if (skills.includes(sourceId)) {
      skills = skills.filter((s) => s !== sourceId);
      if (!skills.includes(targetId)) skills.push(targetId);
      changed = true;
    }
    if (pendingSkills.includes(sourceId)) {
      pendingSkills = pendingSkills.filter((s) => s !== sourceId);
      if (!pendingSkills.includes(targetId)) pendingSkills.push(targetId);
      changed = true;
    }
    return changed ? { ...emp, skills, pendingSkills, updatedAt: new Date().toISOString() } : emp;
  });
  employeeRepository.saveAll(updatedEmployees);

  // Delete source
  skillRepository.delete(sourceId);

  return updatedTarget;
}

export function updateSkill(id: string, name: string): Skill {
  const skill = skillRepository.findById(id);
  if (!skill) throw new NotFoundError('スキルが見つかりません');
  if (!name || name.trim() === '') throw new BadRequestError('スキル名は必須です');
  const updated: Skill = { ...skill, name: name.trim(), updatedAt: new Date().toISOString() };
  return skillRepository.save(updated);
}

export function deleteSkill(id: string): void {
  const skill = skillRepository.findById(id);
  if (!skill) throw new NotFoundError('スキルが見つかりません');
  skillRepository.delete(id);
}

// List all pending employee skill claims
export function listPendingSkillClaims(): Array<{
  employeeId: string; employeeName: string; skillId: string; skillName: string;
}> {
  const employees = employeeRepository.findAll();
  const claims: Array<{ employeeId: string; employeeName: string; skillId: string; skillName: string }> = [];
  for (const emp of employees) {
    for (const skillId of emp.pendingSkills) {
      const skill = skillRepository.findById(skillId);
      claims.push({
        employeeId: emp.id,
        employeeName: emp.name,
        skillId,
        skillName: skill?.name ?? skillId,
      });
    }
  }
  return claims;
}

// Approve a specific employee's skill claim: pendingSkills → skills
export function approveSkillClaim(employeeId: string, skillId: string): void {
  const employee = employeeRepository.findById(employeeId);
  if (!employee) throw new NotFoundError('社員が見つかりません');
  if (!employee.pendingSkills.includes(skillId)) throw new NotFoundError('承認待ちスキルが見つかりません');
  const updated = {
    ...employee,
    skills: employee.skills.includes(skillId) ? employee.skills : [...employee.skills, skillId],
    pendingSkills: employee.pendingSkills.filter((s) => s !== skillId),
    updatedAt: new Date().toISOString(),
  };
  employeeRepository.save(updated);
}

// Reject a specific employee's skill claim: remove from pendingSkills
export function rejectSkillClaim(employeeId: string, skillId: string): void {
  const employee = employeeRepository.findById(employeeId);
  if (!employee) throw new NotFoundError('社員が見つかりません');
  const updated = {
    ...employee,
    pendingSkills: employee.pendingSkills.filter((s) => s !== skillId),
    updatedAt: new Date().toISOString(),
  };
  employeeRepository.save(updated);
}
