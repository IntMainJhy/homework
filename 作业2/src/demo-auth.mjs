import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

// These are intentionally published training credentials. They only grant access to the demo team.
export const demoAccounts = [
  { username: 'shift.demo', password: 'ShiftDemo26', label: '现场经办', description: '核对资料，生成草稿', permissions: ['run'] },
  { username: 'quality.demo', password: 'ReviewDemo26', label: '质量复核', description: '核阅草稿，记录意见', permissions: ['review'] },
  { username: 'audit.demo', password: 'AuditDemo26', label: '审计查看', description: '查看记录，导出追溯', permissions: ['evaluate'] },
];

export function profile(account) {
  const { username, label, permissions } = account;
  return { username, label, permissions };
}

const lifetime = 8 * 60 * 60;
const digest = value => createHash('sha256').update(value).digest();

export function createDemoSessions(https) {
  const sessions = new Map();
  const name = https ? '__Host-handover-role' : 'handover-role-local';
  function cookie(request) {
    return (request.headers.cookie || '').split(';').map(value => value.trim()).find(value => value.startsWith(name + '='))?.slice(name.length + 1);
  }
  function setCookie(response, token, maxAge) {
    response.setHeader('Set-Cookie', name + '=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + maxAge + (https ? '; Secure' : ''));
  }
  function account(request) {
    const token = cookie(request);
    const session = sessions.get(token);
    if (!session) return null;
    if (session.expires > Date.now()) return session.account;
    sessions.delete(token);
    return null;
  }
  function login(request, response, input) {
    const candidate = demoAccounts.find(item => item.username === input.username);
    if (!candidate || typeof input.password !== 'string' || !timingSafeEqual(digest(input.password), digest(candidate.password))) return null;
    const now = Date.now();
    for (const [token, session] of sessions) if (session.expires <= now) sessions.delete(token);
    sessions.delete(cookie(request));
    if (sessions.size >= 8192) throw Object.assign(new Error('当前会话已满，请稍后重试。'), { status: 503, code: 'SESSION_LIMIT' });
    const token = randomBytes(32).toString('base64url');
    sessions.set(token, { account: candidate, expires: now + lifetime * 1000 });
    setCookie(response, token, lifetime);
    return candidate;
  }
  function logout(request, response) {
    sessions.delete(cookie(request));
    setCookie(response, '', 0);
  }
  return { account, login, logout };
}
