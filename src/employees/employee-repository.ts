import { Employee } from '../shared/types';
import { readJson, writeJson } from '../shared/file-store';

const FILE = 'employees.json';

export class EmployeeRepository {
  findAll(): Employee[] {
    return readJson<Employee>(FILE);
  }

  findById(id: string): Employee | null {
    return this.findAll().find((e) => e.id === id) ?? null;
  }

  findByEmail(email: string): Employee | null {
    return this.findAll().find((e) => e.email === email) ?? null;
  }

  findByDepartment(departmentId: string): Employee[] {
    return this.findAll().filter((e) => e.departmentId === departmentId);
  }

  save(employee: Employee): Employee {
    const all = this.findAll();
    const idx = all.findIndex((e) => e.id === employee.id);
    if (idx >= 0) {
      all[idx] = employee;
    } else {
      all.push(employee);
    }
    writeJson(FILE, all);
    return employee;
  }

  delete(id: string): boolean {
    const all = this.findAll();
    const idx = all.findIndex((e) => e.id === id);
    if (idx < 0) return false;
    all.splice(idx, 1);
    writeJson(FILE, all);
    return true;
  }

  saveAll(employees: Employee[]): void {
    writeJson(FILE, employees);
  }
}
