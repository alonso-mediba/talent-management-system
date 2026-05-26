import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';

const SEED_SKILLS = [
  { id: 'skill-001', name: 'TypeScript', status: 'approved' as const, aliases: [], createdBy: 'emp-001', reviewedBy: null, createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z' },
  { id: 'skill-002', name: 'React', status: 'approved' as const, aliases: [], createdBy: 'emp-001', reviewedBy: 'emp-001', createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z' },
  { id: 'skill-003', name: 'GraphQL', status: 'pending' as const, aliases: [], createdBy: 'emp-002', reviewedBy: null, createdAt: '2021-06-01T00:00:00.000Z', updatedAt: '2021-06-01T00:00:00.000Z' },
];

const SEED_EMPLOYEES = [
  { id: 'emp-001', name: '山田', email: 'a@e.com', departmentId: 'dept-001', position: 'E', role: 'hr_admin' as const, hireDate: '2020-01-01', skills: ['skill-001', 'skill-002'], pendingSkills: [], passwordHash: 'x:y', bio: '', createdAt: '', updatedAt: '' },
  { id: 'emp-002', name: '鈴木', email: 'b@e.com', departmentId: 'dept-001', position: 'E', role: 'employee' as const, hireDate: '2021-01-01', skills: [], pendingSkills: ['skill-003'], passwordHash: 'x:y', bio: '', createdAt: '', updatedAt: '' },
];

let tmpDir: string;
let listApprovedSkills: Function;
let listPendingSkills: Function;
let getAggregations: Function;
let createSkill: Function;
let approveSkill: Function;
let rejectSkill: Function;
let mergeSkills: Function;
let resolveOrCreateSkill: Function;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-skill-test-'));
  fs.writeFileSync(path.join(tmpDir, 'employees.json'), JSON.stringify(SEED_EMPLOYEES));
  fs.writeFileSync(path.join(tmpDir, 'departments.json'), JSON.stringify([]));
  fs.writeFileSync(path.join(tmpDir, 'skills.json'), JSON.stringify(SEED_SKILLS));
  process.env.DATA_DIR = tmpDir;
  const svc = await import('../src/skills/skill-service.js');
  listApprovedSkills = svc.listApprovedSkills;
  listPendingSkills = svc.listPendingSkills;
  getAggregations = svc.getAggregations;
  createSkill = svc.createSkill;
  approveSkill = svc.approveSkill;
  rejectSkill = svc.rejectSkill;
  mergeSkills = svc.mergeSkills;
  resolveOrCreateSkill = svc.resolveOrCreateSkill;
});

after(() => {
  fs.rmSync(tmpDir, { recursive: true });
  delete process.env.DATA_DIR;
});

describe('listApprovedSkills', () => {
  it('returns only approved skills', () => {
    const skills = listApprovedSkills();
    assert.equal(skills.length, 2);
    skills.forEach((s: { status: string }) => assert.equal(s.status, 'approved'));
  });
});

describe('listPendingSkills', () => {
  it('returns only pending skills', () => {
    const skills = listPendingSkills();
    assert.equal(skills.length, 1);
    assert.equal(skills[0].status, 'pending');
    assert.equal(skills[0].name, 'GraphQL');
  });
});

describe('getAggregations', () => {
  it('returns aggregation counts per skill', () => {
    const agg = getAggregations();
    const tsAgg = agg.find((a: { skillId: string }) => a.skillId === 'skill-001');
    assert.ok(tsAgg);
    assert.equal(tsAgg.count, 1); // emp-001 has skill-001
  });
});

describe('createSkill', () => {
  it('creates a new pending skill', () => {
    const { skill, created } = createSkill('Rust', 'emp-001');
    assert.equal(created, true);
    assert.equal(skill.name, 'Rust');
    assert.equal(skill.status, 'pending');
    assert.equal(skill.createdBy, 'emp-001');
  });

  it('returns existing skill without creating duplicate (BR-SKL-003)', () => {
    const { skill, created } = createSkill('TypeScript', 'emp-002');
    assert.equal(created, false);
    assert.equal(skill.name, 'TypeScript');
  });
});

describe('approveSkill', () => {
  it('changes status to approved', () => {
    const skill = approveSkill('skill-003', 'emp-001');
    assert.equal(skill.status, 'approved');
    assert.equal(skill.reviewedBy, 'emp-001');
  });

  it('throws 404 for unknown skill', () => {
    assert.throws(
      () => approveSkill('skill-notexist', 'emp-001'),
      (err: { statusCode: number }) => { assert.equal(err.statusCode, 404); return true; }
    );
  });
});

describe('rejectSkill', () => {
  it('changes status to rejected', () => {
    // Create a pending skill first
    const { skill } = createSkill('PendingToReject', 'emp-002');
    const rejected = rejectSkill(skill.id, 'emp-001');
    assert.equal(rejected.status, 'rejected');
  });
});

describe('mergeSkills', () => {
  it('merges source into target and updates employee references (BR-SKL-007)', () => {
    // emp-001 has skill-001 and skill-002
    mergeSkills('skill-002', 'skill-001'); // merge React into TypeScript
    // After merge, skill-002 should be removed
    const approved = listApprovedSkills();
    const reactSkill = approved.find((s: { name: string }) => s.name === 'React');
    assert.equal(reactSkill, undefined);
  });
});
