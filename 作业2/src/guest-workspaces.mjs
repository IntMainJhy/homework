import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const cookieName = '__Host-handover-guest';
const lifetime = 7 * 24 * 60 * 60;
const cookiePattern = /^(\d{10}-[0-9a-f]{64})\.([0-9a-f]{64})$/;
const directoryPattern = /^\d{10}-[0-9a-f]{64}$/;
const expiresAt = name => Number(name.slice(0, 10));
const directoryName = token => token.slice(0, 11) + createHash('sha256').update(token).digest('hex');

export function createGuestWorkspaces(directory, openRecords, emptyRecords) {
  const root = join(directory, 'guests');
  const issuer = randomBytes(32);
  const sign = id => createHmac('sha256', issuer).update(id).digest('hex');
  let entries, nextSweep = 0, queue = Promise.resolve();

  async function resolveWorkspace(request, response, path) {
    if (!entries) {
      await mkdir(root, { recursive: true, mode: 0o700 });
      const children = await readdir(root, { withFileTypes: true });
      entries = new Map(children.filter(child => child.isDirectory() && directoryPattern.test(child.name))
        .map(child => [child.name, null]));
    }
    const now = Math.floor(Date.now() / 1000);
    if (now >= nextSweep) {
      for (const name of entries.keys()) {
        // Allow requests already in flight at expiry to finish before reclaiming storage.
        if (expiresAt(name) < now - 300) {
          await rm(join(root, name), { recursive: true, force: true });
          entries.delete(name);
        }
      }
      nextSweep = now + 300;
    }

    const pair = (request.headers.cookie || '').split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='));
    let token = pair?.slice(cookieName.length + 1) ?? '';
    const match = cookiePattern.exec(token);
    let key = match && directoryName(token);
    // A saved workspace can be resumed after a restart. Unused tickets need no disk entry.
    if (!match || expiresAt(token) <= now || !(entries.has(key) || timingSafeEqual(Buffer.from(sign(match[1]), 'hex'), Buffer.from(match[2], 'hex')))) {
      if (path !== '/api/state') throw Object.assign(new Error('请刷新工作台以恢复访客会话。'), { status: 409, code: 'GUEST_SESSION_REQUIRED' });
      const id = (now + lifetime) + '-' + randomBytes(32).toString('hex');
      token = id + '.' + sign(id);
      key = directoryName(token);
      response.setHeader('Set-Cookie', cookieName + '=' + token + '; Path=/; Max-Age=' + lifetime + '; Secure; HttpOnly; SameSite=Lax');
    }
    const pathOnDisk = join(root, key);
    if (!entries.has(key)) {
      if (request.method === 'GET' || path === '/api/evaluate') return emptyRecords;
      if (entries.size >= 512) throw Object.assign(new Error('访客记录空间已满，请稍后重试。'), { status: 503, code: 'GUEST_LIMIT' });
      await mkdir(pathOnDisk, { mode: 0o700 });
      entries.set(key, null);
    }
    if (!entries.get(key)) entries.set(key, openRecords(pathOnDisk));
    return entries.get(key);
  }
  return (request, response, path) => {
    const next = queue.then(() => resolveWorkspace(request, response, path));
    queue = next.then(() => {}, () => {});
    return next;
  };
}
