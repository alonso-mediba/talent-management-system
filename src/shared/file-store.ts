import * as fs from 'fs';
import * as path from 'path';

// Resolve data directory — can be overridden via DATA_DIR env variable (used in tests)
function getDataDir(): string {
  return process.env.DATA_DIR || path.join(process.cwd(), 'data');
}

function ensureDataDir(): void {
  const dir = getDataDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function readJson<T>(filename: string): T[] {
  ensureDataDir();
  const filePath = path.join(getDataDir(), filename);
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as T[];
}

export function writeJson<T>(filename: string, data: T[]): void {
  ensureDataDir();
  const filePath = path.join(getDataDir(), filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}
