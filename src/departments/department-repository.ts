import { Department } from '../shared/types';
import { readJson, writeJson } from '../shared/file-store';
import { NotFoundError } from '../shared/errors';

const FILE = 'departments.json';

export class DepartmentRepository {
  findAll(): Department[] {
    return readJson<Department>(FILE);
  }

  findById(id: string): Department | null {
    return this.findAll().find((d) => d.id === id) ?? null;
  }

  save(department: Department): Department {
    const all = this.findAll();
    const idx = all.findIndex((d) => d.id === department.id);
    if (idx >= 0) {
      all[idx] = department;
    } else {
      all.push(department);
    }
    writeJson(FILE, all);
    return department;
  }

  delete(id: string): boolean {
    const all = this.findAll();
    const idx = all.findIndex((d) => d.id === id);
    if (idx < 0) return false;
    all.splice(idx, 1);
    writeJson(FILE, all);
    return true;
  }
}
