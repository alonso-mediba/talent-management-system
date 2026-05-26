import * as crypto from 'crypto';
import { Department } from '../shared/types';
import { DepartmentRepository } from './department-repository';
import { EmployeeRepository } from '../employees/employee-repository';
import { NotFoundError, ConflictError, BadRequestError } from '../shared/errors';

const departmentRepository = new DepartmentRepository();
const employeeRepository = new EmployeeRepository();

export function listDepartments(): Department[] {
  return departmentRepository.findAll();
}

export function getDepartment(id: string): Department {
  const dept = departmentRepository.findById(id);
  if (!dept) throw new NotFoundError('部署が見つかりません');
  return dept;
}

export function createDepartment(name: string): Department {
  if (!name || name.trim() === '') {
    throw new BadRequestError('部署名は必須です');
  }
  const existing = departmentRepository.findAll().find(
    (d) => d.name === name.trim()
  );
  if (existing) {
    throw new ConflictError('同名の部署がすでに存在します');
  }
  const now = new Date().toISOString();
  const dept: Department = {
    id: `dept-${crypto.randomUUID()}`,
    name: name.trim(),
    createdAt: now,
    updatedAt: now,
  };
  return departmentRepository.save(dept);
}

export function updateDepartment(id: string, name: string): Department {
  const dept = departmentRepository.findById(id);
  if (!dept) throw new NotFoundError('部署が見つかりません');
  if (!name || name.trim() === '') {
    throw new BadRequestError('部署名は必須です');
  }
  const duplicate = departmentRepository.findAll().find(
    (d) => d.name === name.trim() && d.id !== id
  );
  if (duplicate) {
    throw new ConflictError('同名の部署がすでに存在します');
  }
  const updated: Department = { ...dept, name: name.trim(), updatedAt: new Date().toISOString() };
  return departmentRepository.save(updated);
}

export function deleteDepartment(id: string): void {
  const dept = departmentRepository.findById(id);
  if (!dept) throw new NotFoundError('部署が見つかりません');

  // BR-DEPT-002: cannot delete if employees exist in this department
  const employees = employeeRepository.findByDepartment(id);
  if (employees.length > 0) {
    throw new ConflictError('この部署に所属している社員がいるため削除できません');
  }
  departmentRepository.delete(id);
}
