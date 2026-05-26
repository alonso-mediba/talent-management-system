import * as http from 'http';
import * as fs from 'fs';
import * as path from 'path';
import { IncomingMessage, ServerResponse } from 'http';

import { handleLogin, handleLogout, handleMe } from './src/auth/auth-handler';
import { handleEmployees, handleEmployee } from './src/employees/employee-handler';
import { handleDepartments, handleDepartment } from './src/departments/department-handler';
import {
  handleSkills,
  handleSkillsPending,
  handleSkillsAggregations,
  handleSkill,
  handleSkillApprove,
  handleSkillReject,
  handleSkillMerge,
  handleSkillClaimApprove,
  handleSkillClaimReject,
} from './src/skills/skill-handler';
import { AppError } from './src/shared/errors';

const PORT = parseInt(process.env.PORT || '3000', 10);
const PUBLIC_DIR = path.join(process.cwd(), 'public');

// MIME types for static file serving
const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png':  'image/png',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
};

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk.toString(); });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function sendError(res: ServerResponse, statusCode: number, message: string): void {
  sendJson(res, statusCode, { error: message });
}

function serveStaticFile(res: ServerResponse, filePath: string): void {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      // For SPA: fall back to index.html for non-existent paths
      const indexPath = path.join(PUBLIC_DIR, 'index.html');
      fs.readFile(indexPath, (_err2, indexData) => {
        if (_err2) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(indexData);
      });
      return;
    }
    const ext = path.extname(filePath);
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

// Extract path segments after removing query string
function parsePath(url: string): string {
  return url.split('?')[0];
}

// Extract query params from URL
function parseQuery(url: string): Record<string, string | string[]> {
  const parts = url.split('?');
  if (parts.length < 2) return {};
  const params: Record<string, string | string[]> = {};
  for (const [key, value] of new URLSearchParams(parts[1])) {
    const existing = params[key];
    if (existing === undefined) {
      params[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      params[key] = [existing, value];
    }
  }
  return params;
}

async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = req.method || 'GET';
  const rawUrl = req.url || '/';
  const pathname = parsePath(rawUrl);
  const query = parseQuery(rawUrl);

  // Set security headers on all responses
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');

  // Route API requests
  if (pathname.startsWith('/api/')) {
    let body: unknown = {};
    if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
      const raw = await readBody(req);
      if (raw) {
        try {
          body = JSON.parse(raw);
        } catch {
          sendError(res, 400, 'リクエストボディが不正です');
          return;
        }
      }
    }

    try {
      // Auth routes
      if (pathname === '/api/auth/login' && method === 'POST') {
        await handleLogin(req, res, body);
        return;
      }
      if (pathname === '/api/auth/logout' && method === 'POST') {
        await handleLogout(req, res);
        return;
      }
      if (pathname === '/api/auth/me' && method === 'GET') {
        await handleMe(req, res);
        return;
      }

      // Skills routes (specific paths before generic /:id)
      if (pathname === '/api/skills' && method === 'GET') {
        await handleSkills(req, res, query);
        return;
      }
      if (pathname === '/api/skills' && method === 'POST') {
        await handleSkills(req, res, query, body);
        return;
      }
      if (pathname === '/api/skills/pending' && method === 'GET') {
        await handleSkillsPending(req, res);
        return;
      }
      if (pathname === '/api/skills/aggregations' && method === 'GET') {
        await handleSkillsAggregations(req, res);
        return;
      }

      // Skills /:id routes
      const skillIdMatch = pathname.match(/^\/api\/skills\/([^/]+)$/);
      if (skillIdMatch) {
        const skillId = skillIdMatch[1];
        if (method === 'PUT') {
          await handleSkill(req, res, skillId, body);
          return;
        }
        if (method === 'DELETE') {
          await handleSkill(req, res, skillId);
          return;
        }
      }
      const skillApproveMatch = pathname.match(/^\/api\/skills\/([^/]+)\/approve$/);
      if (skillApproveMatch && method === 'PUT') {
        await handleSkillApprove(req, res, skillApproveMatch[1]);
        return;
      }
      const skillRejectMatch = pathname.match(/^\/api\/skills\/([^/]+)\/reject$/);
      if (skillRejectMatch && method === 'PUT') {
        await handleSkillReject(req, res, skillRejectMatch[1]);
        return;
      }
      const skillMergeMatch = pathname.match(/^\/api\/skills\/([^/]+)\/merge$/);
      if (skillMergeMatch && method === 'POST') {
        await handleSkillMerge(req, res, skillMergeMatch[1], body);
        return;
      }

      // Department routes
      if (pathname === '/api/departments' && (method === 'GET' || method === 'POST')) {
        await handleDepartments(req, res, body);
        return;
      }
      const deptIdMatch = pathname.match(/^\/api\/departments\/([^/]+)$/);
      if (deptIdMatch) {
        await handleDepartment(req, res, deptIdMatch[1], body);
        return;
      }

      // Employee routes
      if (pathname === '/api/employees' && (method === 'GET' || method === 'POST')) {
        await handleEmployees(req, res, query, body);
        return;
      }
      const empIdMatch = pathname.match(/^\/api\/employees\/([^/]+)$/);
      if (empIdMatch) {
        await handleEmployee(req, res, empIdMatch[1], body);
        return;
      }

      // Skill claim approve/reject routes
      const skillClaimApproveMatch = pathname.match(/^\/api\/skill-claims\/([^/]+)\/([^/]+)\/approve$/);
      if (skillClaimApproveMatch && method === 'PUT') {
        await handleSkillClaimApprove(req, res, skillClaimApproveMatch[1], skillClaimApproveMatch[2]);
        return;
      }
      const skillClaimRejectMatch = pathname.match(/^\/api\/skill-claims\/([^/]+)\/([^/]+)\/reject$/);
      if (skillClaimRejectMatch && method === 'PUT') {
        await handleSkillClaimReject(req, res, skillClaimRejectMatch[1], skillClaimRejectMatch[2]);
        return;
      }

      // No route matched
      sendError(res, 404, 'エンドポイントが見つかりません');
    } catch (err) {
      if (err instanceof AppError) {
        sendError(res, err.statusCode, err.message);
      } else {
        console.error('Unexpected error:', err);
        sendError(res, 500, 'サーバーエラーが発生しました');
      }
    }
    return;
  }

  // Serve static files from public/
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405);
    res.end();
    return;
  }

  // Map / to index.html
  const filePath = pathname === '/'
    ? path.join(PUBLIC_DIR, 'index.html')
    : path.join(PUBLIC_DIR, pathname);

  // Prevent path traversal
  const resolvedPath = path.resolve(filePath);
  if (!resolvedPath.startsWith(path.resolve(PUBLIC_DIR))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  serveStaticFile(res, resolvedPath);
}

// Export handleRequest for testing
export { handleRequest };

// Export handler for Lambda (production) and local server
export async function handler(event: unknown, _context: unknown): Promise<unknown> {
  // Placeholder for Lambda adapter — implemented in infrastructure layer
  return { statusCode: 200, body: JSON.stringify({ message: 'Lambda handler' }) };
}

// Start local HTTP server only when run directly (not when imported as a module)
if (require.main === module) {
  const localServer = http.createServer((req, res) => {
    handleRequest(req, res).catch((err) => {
      console.error('Unhandled error:', err);
      if (!res.headersSent) {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
    });
  });

  localServer.listen(PORT, () => {
    console.log(`talent-management-system listening on http://localhost:${PORT}`);
  });
}
