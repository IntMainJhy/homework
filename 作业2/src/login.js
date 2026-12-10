import { icon } from './icons.js';
import { escapeText as esc } from './dossier.js';

const $ = id => document.getElementById(id);
let accounts = [];
document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });

function selectAccount(username) {
  const selected = accounts.find(account => account.username === username);
  if (!selected) return;
  $('username').value = selected.username;
  $('password').value = selected.password;
  $('login-error').textContent = '';
  markSelection();
}
function markSelection() {
  const selected = accounts.find(account => account.username === $('username').value && account.password === $('password').value);
  $('role-detail').textContent = selected?.description ?? '';
  document.querySelectorAll('[data-account]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.account === selected?.username));
  });
}
$('roles').addEventListener('click', event => {
  const button = event.target.closest('[data-account]');
  if (button) selectAccount(button.dataset.account);
});
$('sign-in').addEventListener('input', () => { $('login-error').textContent = ''; markSelection(); });
$('show-password').addEventListener('click', () => {
  const show = $('password').type === 'password';
  $('password').type = show ? 'text' : 'password';
  $('show-password').textContent = show ? '隐藏' : '显示';
  $('show-password').setAttribute('aria-pressed', String(show));
});

async function auth(path, options = {}) {
  const response = await fetch(new URL('api/auth/' + path, import.meta.url), { ...options, cache: 'no-store', signal: AbortSignal.timeout(12000) });
  const body = await response.json();
  if (!response.ok || !body.ok) throw new Error(body.error?.msg || '登录服务暂时不可用。');
  return body.data;
}
$('sign-in').addEventListener('submit', async event => {
  event.preventDefault();
  if ($('login-submit').disabled) return;
  $('login-submit').disabled = true;
  $('sign-in').setAttribute('aria-busy', 'true');
  $('login-error').textContent = '';
  try {
    await auth('login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: $('username').value.trim(), password: $('password').value }) });
    location.replace(new URL('team/', import.meta.url));
  } catch (cause) {
    $('login-error').textContent = cause.name === 'TypeError' || cause.name === 'TimeoutError' ? '连接失败，请重试。' : cause.message;
    $('login-submit').disabled = false;
    $('sign-in').removeAttribute('aria-busy');
  }
});

try {
  const data = await auth('accounts');
  accounts = data.accounts;
  const glyphs = { 'shift.demo': 'checklist', 'quality.demo': 'shield', 'audit.demo': 'archive' };
  $('roles').innerHTML = accounts.map(account => `<button type="button" class="role-option" data-account="${esc(account.username)}" aria-pressed="false">
    <span class="role-symbol">${icon(glyphs[account.username])}</span><span><strong>${esc(account.label)}</strong><small>${esc(account.description)}</small></span>
    <span class="role-tick">${icon('check')}</span></button>`).join('');
  if (!$('username').value && !$('password').value) selectAccount(data.current?.username || accounts[0]?.username);
  if (data.current) {
    $('current-login').hidden = false;
    $('current-login').innerHTML = `当前账号：${esc(data.current.label)} · <a href="./team/">返回工作区</a>`;
  }
} catch {
  $('login-error').textContent = '演示账号加载失败，请刷新重试。';
}
