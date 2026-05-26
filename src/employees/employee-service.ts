import * as crypto from 'crypto';
import {
  Employee,
  EmployeePublicView,
  EmployeeDetailView,
  EmployeeSearchQuery,
  PaginatedResult,
  CreateEmployeeInput,
  UpdateEmployeeInput,
  Session,
} from '../shared/types';
import { EmployeeRepository } from './employee-repository';
import { DepartmentRepository } from '../departments/department-repository';
import { NotFoundError, ConflictError, BadRequestError } from '../shared/errors';
import { paginate } from '../shared/pagination';
import { hashPassword } from '../auth/auth-service';

const employeeRepository = new EmployeeRepository();
const departmentRepository = new DepartmentRepository();

// Strip passwordHash from Employee; apply pendingSkills visibility (BR-EMP-002, BR-EMP-003)
export function toPublicView(employee: Employee): EmployeePublicView {
  const { passwordHash: _pw, pendingSkills: _ps, ...view } = employee;
  return view;
}

export function toDetailView(employee: Employee, session: Session): EmployeeDetailView {
  const base = toPublicView(employee);
  const canSeePending =
    session.employeeId === employee.id ||
    session.role === 'manager' ||
    session.role === 'hr_admin';
  return {
    ...base,
    pendingSkills: canSeePending ? employee.pendingSkills : [],
  };
}

export function listEmployees(
  query: EmployeeSearchQuery
): PaginatedResult<EmployeePublicView> {
  let all = employeeRepository.findAll();

  // Filter: departmentId (exact)
  if (query.departmentId) {
    all = all.filter((e) => e.departmentId === query.departmentId);
  }
  // Filter: position (partial match)
  if (query.position) {
    all = all.filter((e) => e.position.includes(query.position!));
  }
  // Filter: skills — AND search against approved skills only (BR-SKL-002)
  if (query.skills && query.skills.length > 0) {
    all = all.filter((e) =>
      query.skills!.every((skillId) => e.skills.includes(skillId))
    );
  }

  const paginated = paginate(all, { page: query.page, pageSize: query.pageSize });
  return {
    ...paginated,
    data: paginated.data.map(toPublicView),
  };
}

export function getEmployee(id: string): Employee {
  const emp = employeeRepository.findById(id);
  if (!emp) throw new NotFoundError('社員が見つかりません');
  return emp;
}

export function createEmployee(input: CreateEmployeeInput): Employee {
  // BR-EMP-001: email must be unique
  const existing = employeeRepository.findByEmail(input.email);
  if (existing) {
    throw new ConflictError('このメールアドレスはすでに使用されています');
  }

  const dept = departmentRepository.findById(input.departmentId);
  if (!dept) throw new BadRequestError('指定された部署が存在しません');

  // BR-EMP-006: hireDate format
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.hireDate)) {
    throw new BadRequestError('hireDate は YYYY-MM-DD 形式で指定してください');
  }

  const now = new Date().toISOString();
  const employee: Employee = {
    id: `emp-${crypto.randomUUID()}`,
    name: input.name,
    email: input.email,
    departmentId: input.departmentId,
    department: dept.name,
    position: input.position,
    skills: input.skills ?? [],
    pendingSkills: [],
    hireDate: input.hireDate,
    bio: input.bio ?? '',
    role: input.role,
    passwordHash: hashPassword(input.password),
    createdAt: now,
    updatedAt: now,
  };
  return employeeRepository.save(employee);
}

export function updateEmployee(
  id: string,
  input: UpdateEmployeeInput,
  session: Session,
  resolvePendingSkillIds: (names: string[]) => string[]
): Employee {
  const employee = employeeRepository.findById(id);
  if (!employee) throw new NotFoundError('社員が見つかりません');

  const now = new Date().toISOString();
  const updated: Employee = { ...employee, updatedAt: now };

  if (input.name !== undefined) updated.name = input.name;
  if (input.position !== undefined) updated.position = input.position;
  if (input.hireDate !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.hireDate)) {
      throw new BadRequestError('hireDate は YYYY-MM-DD 形式で指定してください');
    }
    updated.hireDate = input.hireDate;
  }
  if (input.bio !== undefined) updated.bio = input.bio;

  if (input.departmentId !== undefined) {
    const dept = departmentRepository.findById(input.departmentId);
    if (!dept) throw new BadRequestError('指定された部署が存在しません');
    updated.departmentId = input.departmentId;
    updated.department = dept.name;
  }

  // BR-EMP-004: new skill names → resolve to IDs and add to pendingSkills (awaiting manager approval)
  if (input.newSkillNames && input.newSkillNames.length > 0) {
    const newIds = resolvePendingSkillIds(input.newSkillNames);
    const existingPending = new Set(updated.pendingSkills);
    for (const skillId of newIds) {
      existingPending.add(skillId);
    }
    updated.pendingSkills = Array.from(existingPending);
  }

  return employeeRepository.save(updated);
}

export function deleteEmployee(id: string): void {
  const employee = employeeRepository.findById(id);
  if (!employee) throw new NotFoundError('社員が見つかりません');

  // BR-EMP-005: physical delete — also clear references in skills.json
  employeeRepository.delete(id);

  // Clear createdBy/reviewedBy references in skills (handled by caller via SkillRepository)
}
