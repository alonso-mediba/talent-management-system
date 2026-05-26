import { Skill, SkillStatus } from '../shared/types';
import { readJson, writeJson } from '../shared/file-store';

const FILE = 'skills.json';

export class SkillRepository {
  findAll(): Skill[] {
    return readJson<Skill>(FILE);
  }

  findById(id: string): Skill | null {
    return this.findAll().find((s) => s.id === id) ?? null;
  }

  findByName(name: string): Skill | null {
    return this.findAll().find((s) => s.name === name) ?? null;
  }

  findByStatus(status: SkillStatus): Skill[] {
    return this.findAll().filter((s) => s.status === status);
  }

  save(skill: Skill): Skill {
    const all = this.findAll();
    const idx = all.findIndex((s) => s.id === skill.id);
    if (idx >= 0) {
      all[idx] = skill;
    } else {
      all.push(skill);
    }
    writeJson(FILE, all);
    return skill;
  }

  delete(id: string): boolean {
    const all = this.findAll();
    const idx = all.findIndex((s) => s.id === id);
    if (idx < 0) return false;
    all.splice(idx, 1);
    writeJson(FILE, all);
    return true;
  }

  saveAll(skills: Skill[]): void {
    writeJson(FILE, skills);
  }
}
