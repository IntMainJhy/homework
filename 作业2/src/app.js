import { deskShell, deskResults } from './role-desk.js';
import { icon } from './icons.js';
import { dossier, referenceSheet, escapeText as esc } from './dossier.js';

const root = document.querySelector('#demo-app');
const pageNames = { inbox: '复核待办', traces: '记录查询', queue: '交接总览', workspace: '核对工作台', review: '复核记录', evidence: '来源证据', audit: '执行记录', evaluation: '场景评估' };
const pageIcons = { inbox: 'inbox', traces: 'trace', queue: 'layers', workspace: 'checklist', review: 'archive', evidence: 'file', audit: 'clock', evaluation: 'chart' };
const statusNames = { review: '规则核对完成', 'needs-info': '待补资料', manual: '转人工核对', blocked: '请求被拒', degraded: '来源不可用' };
const fieldIds = {
  'demo-scenario': 'scenario', 'demo-identity': 'identity', 'demo-module': 'moduleId',
  'demo-record': 'recordId', 'handover-training': 'trainingVersion', 'handover-state': 'trainingState',
  'handover-receiver': 'receiver', 'demo-request': 'request',
};
let state, product, input, result, resultScenario, evaluation, currentDraft;
let page = 'queue', queueFilter = 'all', pending = '', error = '', notice = '', advanced = false;
let records = [], recent = [], search = '', reviewOperation;
let draftEdit = { opinion: '', reasons: [], confirmed: false };

const teamPage = new URL('.', import.meta.url).pathname.endsWith('/team/');
const loginUrl = new URL(teamPage ? '../login' : 'login', import.meta.url);
const allowed = permission => state?.workspace !== 'team' || state.account.permissions.includes(permission);
const desk = { drafts: [], query: '', status: 'all', page: 1 };
let deskRow = null, deskLoadFailed = false;
const isDesk = () => page === 'inbox' || page === 'traces';
function navigation() {
  if (!teamPage) return ['queue', 'workspace', 'review', 'evidence', 'audit', 'evaluation'];
  if (allowed('run')) return ['workspace', 'queue', 'review', 'evidence', 'audit'];
  if (allowed('review')) return ['inbox', 'review', 'queue'];
  return ['traces', 'evaluation'];
}
window.addEventListener('pageshow', event => { if (teamPage && event.persisted) location.reload(); });

const $ = id => document.getElementById(id);
const optionList = (items, value) => items.map(([id, label]) =>
  `<option value="${esc(id)}" ${value === id ? 'selected' : ''}>${esc(label)}</option>`).join('');
const labelOf = (items, value) => items.find(([id]) => id === value)?.[1] ?? value;
const scenarios = () => state.scenarios.map(([id, label]) => [id, id === 'normal' ? '按当前资料核对' : label]);
const timestamp = value => new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Shanghai',
}).format(new Date(value));
const badge = status => `<span class="badge ${esc(status || 'idle')}"><i></i>${esc(statusNames[status] ?? '尚未核对')}</span>`;
const btn = (text, action, glyph, classes = 'button', disabled = false) =>
  `<button type="button" class="${classes}" data-action="${action}" ${disabled ? 'disabled' : ''}>${glyph ? icon(glyph) : ''}${text}</button>`;
const alert = (message, type = 'error') => message ? `<p class="notice ${type}" role="${type === 'error' ? 'alert' : 'status'}">${esc(message)}</p>` : '';

async function api(path, payload, identity = input?.identity ?? 'operator') {
  const headers = { 'X-Demo-Identity': identity };
  if (teamPage && state?.account) headers['X-Handover-Account'] = state.account.username;
  const options = { headers, cache: 'no-store', signal: AbortSignal.timeout(15000) };
  if (payload !== undefined) {
    options.method = 'POST';
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(payload);
  }
  const response = await fetch(new URL(path, import.meta.url), options);
  const envelope = await response.json().catch(() => null);
  if (!response.ok || envelope?.ok !== true) {
    if (teamPage && envelope?.error?.code === 'LOGIN_REQUIRED') location.replace(loginUrl);
    if (teamPage && envelope?.error?.code === 'ACCOUNT_CHANGED') location.reload();
    throw Object.assign(new Error(envelope?.error?.msg || (response.status === 401 ? '访问凭证已失效，请重新打开页面。' : '服务暂不可用，请稍后重试。')), { code: envelope?.error?.code });
  }
  return envelope.data;
}

function apiInput(path, fields) {
  return api(path, {
    projectId: state.projectId,
    input: { identity: input.identity, moduleId: input.moduleId, recordId: input.recordId, ...fields },
  });
}

function coverage(product) {
  const required = product.sample.requiredItems;
  const complete = required.filter(code => product.defaults.completedItems.includes(code)).length;
  return { complete, total: required.length };
}

function concern(item) {
  if (!item.product) return { label: '来源不可用', detail: '暂时无法读取交接包', glyph: 'file' };
  const { sample, defaults } = item.product;
  const counts = coverage(item.product);
  const issues = [];
  if (defaults.trainingVersion !== sample.instructionVersion) issues.push(`培训 ${defaults.trainingVersion} / 指引 ${sample.instructionVersion}`);
  if (counts.complete < counts.total) issues.push(`缺 ${counts.total - counts.complete} 项检查`);
  if (!defaults.receiver) issues.push('缺接收人');
  if (sample.openExceptions) issues.push(`${sample.openExceptions} 项未结异常`);
  if (defaults.trainingState !== 'confirmed') issues.push('培训未确认');
  if (item.historyUnavailable) issues.push('历史暂不可用');
  return issues.length ? { label: sample.title, detail: issues.join(' · '), glyph: 'flag' } : null;
}

function queueActions(item) {
  if (!item.product) return '—';
  const record = esc(item.id);
  const history = item.latest
    ? `<button class="text-action" type="button" data-action="open-queued-draft" data-record="${record}" data-draft="${esc(item.latest.draftId)}">查看复核</button>` : '';
  if (!allowed('run') && item.latest) return history;
  const label = allowed('run') ? (item.latest ? '重新核对' : '打开核对') : '查看记录';
  return history + `<button class="text-action" type="button" data-action="open-record" data-record="${record}">${label} ${icon('arrow')}</button>`;
}

function queueView() {
  const busy = pending === 'queue';
  const waiting = records.filter(item => item.latest?.reviewStatus === 'pending');
  const action = allowed('run') ? btn('进入核对', 'nav:workspace', 'arrow', 'button primary', busy)
    : btn('查看复核待办', 'nav:inbox', 'inbox', 'button primary', busy);
  const tools = `<div class="page-actions">${btn('刷新', 'queue-refresh', 'reset', 'button', busy)}${action}</div>`;
  const title = `<div class="view-header"><div><h1>交接总览</h1><p>${esc(state.product.name)}</p></div>${tools}</div>`;
  if (busy || error) return title + (error ? alert(error) : '<div class="surface empty" role="status">正在读取交接包…</div>');
  const available = records.filter(item => item.product);
  const counts = available.reduce((sum, item) => {
    const { complete, total } = coverage(item.product);
    return { complete: sum.complete + complete, total: sum.total + total };
  }, { complete: 0, total: 0 });
  const flagged = records.map(item => ({ item, issue: concern(item) })).filter(row => row.issue);
  const shown = queueFilter === 'attention' ? flagged.map(row => row.item) : queueFilter === 'pending' ? waiting : records;
  const filters = [['all', '全部', records.length], ['attention', '需关注', flagged.length], ['pending', '待复核', waiting.length]];
  return title + `<div class="overview-grid">
    <section class="surface overview-summary"><div class="surface-title"><h2>检查项登记</h2><span class="caption">原始交接包</span></div>
      <div class="number-and-chart"><div class="big-count"><strong>${counts.complete}</strong><span> / ${counts.total}</span><p>已登记 / 应登记</p></div>
      <div class="coverage-chart" aria-label="各工序检查项登记情况">${available.map(({ product: item }) => {
        const { complete, total } = coverage(item);
        return `<div class="coverage-row"><span>${esc(item.sample.title)}</span><meter class="${complete < total ? 'short' : ''}" min="0" max="${total || 1}" value="${complete}" aria-label="${esc(item.sample.title)}，已登记 ${complete} 项，共 ${total} 项"></meter><code>${complete}/${total}</code></div>`;
      }).join('')}</div></div><div class="summary-foot">${icon('layers')} ${available.length} 份可读交接包 <span>·</span> ${waiting.length} 份草稿待复核</div></section>
    <section class="surface attention-panel"><div class="surface-title"><h2>需关注 <span class="count-tag">${flagged.length}</span></h2>${icon('flag')}</div>
      <div class="attention-list">${flagged.map(({ item, issue }) => {
        const row = `<span class="alert-mark">${icon(issue.glyph)}</span><span><strong>${esc(issue.label)}</strong><small>${esc(issue.detail)}</small></span>`;
        return item.product
          ? `<button class="attention-row" type="button" data-action="open-record" data-record="${esc(item.id)}">${row}${icon('arrow')}</button>`
          : `<div class="attention-row">${row}</div>`;
      }).join('') || '<p class="hint">当前资料没有待处理缺口。</p>'}</div></section></div>
    <section class="ledger" aria-label="交接台账"><div class="ledger-heading"><h2>交接台账 <span class="count-tag">${records.length}</span></h2>
      <div class="filter-group" aria-label="筛选交接包">${filters.map(([key,label,count]) => `<button type="button" data-action="queue-filter" data-filter="${key}" aria-pressed="${queueFilter === key}">${label} <span>${count}</span></button>`).join('')}</div></div>
    <div class="surface ledger-surface">${shown.length ? `<div class="table-wrap"><table class="queue-table"><thead><tr><th>交接包</th><th>批次 / 工序</th><th>培训 / 指引</th><th>最新草稿</th><th>操作</th></tr></thead><tbody>
    ${shown.map(item => {
      const sample = item.product?.sample;
      const different = sample && item.product.defaults.trainingVersion !== sample.instructionVersion;
      const issue = concern(item);
      return `<tr><th scope="row"><div class="package-cell"><span class="package-mark">${icon('layers')}</span><span><strong>${esc(sample?.title ?? item.id)}</strong>${sample ? `<small>${esc(item.id)}</small>` : ''}${issue && sample && !different ? `<small class="case-warning">${esc(issue.detail)}</small>` : ''}</span></div></th>
        <td>${esc(sample?.batch || '—')}<small>${esc(sample?.process || '')}</small></td>
        <td><span class="mobile-label">培训 / 指引</span><span class="${different ? 'version-gap' : ''}">${esc(item.product?.defaults.trainingVersion || '—')} / ${esc(sample?.instructionVersion || '—')}</span>${different ? '<small>版本不同</small>' : ''}</td>
        <td>${item.latest ? badge(item.latest.status) + `<small>${item.latest.revision ? '已复核 · ' + item.latest.revision + ' 条意见' : '待人工复核'}</small>` : `<span class="plain-state">${item.unavailable ? '来源不可用' : item.historyUnavailable ? '历史不可用' : '尚未核对'}</span>`}</td>
        <td><div class="row-actions">${queueActions(item)}</div></td></tr>`;
    }).join('')}</tbody></table></div>` : '<div class="empty"><h3>暂无符合条件的交接包</h3><button class="button" type="button" data-action="queue-filter" data-filter="all">查看全部</button></div>'}</div></section>`;
}

function field(label, control) {
  return `<label class="field"><span>${label}</span>${control}</label>`;
}
function inputField(id, value, maxlength, readonly = false) {
  return `<input id="${id}" value="${esc(value)}" maxlength="${maxlength}" ${readonly ? 'readonly' : ''}>`;
}

function formView() {
  const run = `<button class="button ${result?.draftId ? '' : 'primary'}" id="run-button" form="demo-form" type="submit" ${pending ? 'disabled' : ''}>${icon('checklist')}<span>${pending === 'run' ? '正在核对…' : result ? '重新核对' : '运行核对'}</span></button>`;
  return `<section class="surface"><div class="section-head">
    <div class="section-icon">${icon('sliders')}</div><div><h2>交接资料</h2></div>
    ${teamPage ? run : btn('恢复默认', 'reset', 'reset', 'button ghost', Boolean(pending))}
  </div><form id="demo-form" class="form-body">
    ${field('核对场景', `<select id="demo-scenario">${optionList(scenarios(), input.scenario)}</select>`)}
    <div class="fields">
      ${field('培训版本', inputField('handover-training', input.trainingVersion, state.limits.field))}
      ${field('培训确认', `<select id="handover-state">${optionList([['confirmed','已确认'],['unconfirmed','未确认'],['missing','记录缺失']], input.trainingState)}</select>`)}
      ${field('已记录的检查项', inputField('handover-items', input.completedItems.join(', '), 200))}
      ${field('接收人', inputField('handover-receiver', input.receiver, state.limits.field))}
    </div>
    <details id="advanced" class="advanced" ${advanced ? 'open' : ''}>
      <summary>核对设置</summary>
      <div class="advanced-body">
        ${teamPage ? '<input hidden type="hidden" id="demo-identity" value="operator">' : field('演示身份', `<select id="demo-identity">${optionList([['operator','样本经办人'],['unknown','未授权访客']], input.identity)}</select>`)}
        <div class="fields">
          ${field('交接包编号', inputField('demo-record', input.recordId, state.limits.field, true))}
          ${field('项目模块', inputField('demo-module', input.moduleId, state.limits.field, true))}
        </div>
        ${field('核对任务', `<textarea id="demo-request" rows="2" maxlength="${state.limits.request}">${esc(input.request)}</textarea>`)}
        <p class="hint">仅填写合成资料。</p>
      </div>
    </details>
    <div class="form-actions">${teamPage ? btn('恢复默认', 'reset', 'reset', 'button ghost', Boolean(pending)) : run}</div>
  </form></section>`;
}

function resultView() {
  let content;
  if (!result) {
    content = error ? alert(error) : pending === 'run'
      ? `<div class="empty"><span class="spinner"></span><h3>正在核对…</h3></div>`
      : referenceSheet(product.sample, product.defaults.receiver);
  } else {
    const advice = result.advice;
    const source = result.sources[0];
    const saved = result.reviewStatus === 'opinion-recorded';
    content = `<div class="result-copy"><h3>${esc(result.title)}</h3><p>${esc(result.summary)}</p>
      <span class="context-label">场景 · ${esc(resultScenario)}</span></div>
      ${result.details.length ? `<ul class="finding-list">${result.details.map(item => `<li>${icon(result.status === 'review' ? 'check' : 'flag')}<span>${esc(item)}</span></li>`).join('')}</ul>` : ''}
      ${source ? `<div class="source-line"><span>${icon('file')}<span><strong>核对来源</strong><small>${esc(source.id)}</small></span></span>${btn('查看证据', 'nav:evidence', 'arrow', 'button ghost')}</div>` : ''}
      ${advice?.actions?.length ? `<details class="advanced"><summary>${advice.status === 'model' ? '本地模型建议' : '规则回退建议'}</summary><ol class="text-list">${advice.actions.map(item => `<li>${esc(item.text)}</li>`).join('')}</ol></details>` : ''}
      ${result.draftId ? `<p class="hint">${saved ? '已记录 ' + result.reviewRevision + ' 条人工意见。' : '草稿已保存，待人工复核。'}</p>` : ''}
      <div class="result-actions">
        ${result.draftId ? btn(saved || !allowed('review') ? '查看复核记录' : '人工复核', 'review-current', 'arrow', 'button primary') : ''}
        ${btn('导出结果', 'export-result', 'download')}
        ${btn('执行记录', 'nav:audit', 'clock', 'button ghost')}
      </div>`;
  }
  return `<section class="surface result-surface" aria-busy="${pending === 'run'}" data-status="${esc(result?.status)}" id="result-area"><div class="section-head">
    <div class="section-icon">${icon('checklist')}</div><div><h2 id="result-heading" tabindex="-1">核对结果</h2></div>
    ${result ? badge(result.status) : !pending && !error ? '<span class="badge idle"><i></i>待核对</span>' : ''}</div><div class="result-body" aria-live="polite">${content}</div></section>`;
}

function empty(title, copy, glyph = 'archive') {
  return `<div class="empty"><span class="empty-icon">${icon(glyph)}</span><h3>${title}</h3>${copy ? `<p>${copy}</p>` : ''}</div>`;
}
function rawDetails(label, data) {
  return `<details class="advanced"><summary>${label}</summary><pre>${esc(JSON.stringify(data, null, 2))}</pre></details>`;
}
function sourceView() {
  return `<section class="surface pad"><h2>核对来源</h2>${result?.sources.length
    ? result.sources.map(source => `<article class="source-card"><h3>${esc(source.title)}</h3>
       <dl class="docket-meta"><div><dt>来源编号</dt><dd>${esc(source.id)}</dd></div><div><dt>采集时间（北京时间）</dt><dd>${esc(timestamp(source.capturedAt))}</dd></div><div><dt>数据位置</dt><dd>${esc(source.location)}</dd></div></dl>
       ${rawDetails('原始快照（JSON）', source.snapshot)}</article>`).join('')
    : empty('暂无来源证据', '运行核对后可查看来源。', 'file')}${btn('返回工作台', 'nav:workspace', 'arrow', 'button ghost')}</section>`;
}
function timeline(items) {
  return `<ol class="timeline">${items.map(item => `<li><span class="timeline-dot">${esc(item.step)}</span><div><h3>${esc(item.title)}</h3><p>${esc(item.detail)}</p>${item.caption ? `<small>${esc(item.caption)}</small>` : ''}</div></li>`).join('')}</ol>`;
}
function auditView() {
  return `<section class="surface pad"><h2>本次执行步骤</h2>${result ? timeline(result.trace.map(item => ({
    step: item.step, title: item.action, detail: item.detail, caption: item.agent,
  }))) + rawDetails('接口响应（JSON）', result) : empty('尚无执行记录', '运行核对后可查看步骤。', 'clock')}</section>`;
}
function evaluationView() {
  return `<section class="surface pad"><div class="surface-title"><div><h2>规则回归</h2><p>基准交接包 HND-DEMO-001</p></div>
    ${btn(pending === 'evaluate' ? '正在评估…' : '运行评估', 'evaluate', 'play', 'button primary', Boolean(pending))}</div>${alert(error)}
    ${evaluation ? `<p class="eval-score"><strong>${evaluation.passed}</strong><span> / ${evaluation.total} 场景通过</span></p>
      <div class="table-wrap"><table><thead><tr><th>场景</th><th>预期</th><th>实际</th><th>结果</th></tr></thead><tbody>
      ${evaluation.cases.map(item => `<tr><td>${esc(item.label)}</td><td>${esc(statusNames[item.expected] ?? item.expected)}</td><td>${esc(statusNames[item.actual] ?? item.actual)}</td><td class="${item.passed ? 'good-text' : 'bad-text'}">${item.passed ? '通过' : '失败'}</td></tr>`).join('')}</tbody></table></div>`
    : empty(pending === 'evaluate' ? '正在执行场景评估' : '尚未运行评估', '', 'chart')}</section>`;
}

function drawRecent() {
  if (!$('review-list')) return;
  const query = search.trim().toLowerCase();
  const rows = recent.filter(draft => [draft.draftId, statusNames[draft.status], draft.status].some(value => value?.toLowerCase().includes(query)));
  $('review-list').innerHTML = rows.length ? rows.map(draft => `<button type="button" class="record-row ${draft.draftId === currentDraft?.draftId ? 'selected' : ''}" data-action="open-draft" data-draft="${esc(draft.draftId)}" ${pending ? 'disabled' : ''}>${icon('file')}<span><strong>${esc(statusNames[draft.status])}</strong><small>${esc(timestamp(draft.createdAt))} · ${draft.revision ? draft.revision + ' 条意见已保存' : '待记录人工意见'}</small></span>${icon('arrow')}</button>`).join('')
    : `<p class="hint list-empty">${pending === 'list' ? '正在读取草稿…' : query ? '没有匹配的草稿。' : '暂无已保存草稿。'}</p>`;
}

function reviewDetail() {
  const draft = currentDraft;
  return draft ? `<div class="surface pad"><div class="surface-title"><div><h2 id="review-heading" tabindex="-1">${esc(draft.result.title)}</h2>
    <p>草稿 <code>${esc(draft.draftId.slice(0, 8))}</code> · 已记录 ${draft.revision} 条意见</p></div>${badge(draft.result.status)}</div>
    ${alert(notice, 'success')}${alert(error)}<p>${esc(draft.result.summary)}</p>
    ${draft.result.details.length ? `<ul class="finding-list">${draft.result.details.map(item => `<li>${icon('flag')}<span>${esc(item)}</span></li>`).join('')}</ul>` : ''}
    ${rawDetails('来源与核对快照', { sourceHash: draft.sourceHash, resultHash: draft.resultHash, result: draft.result, simulation: draft.simulation })}
    ${allowed('review') ? `<form id="review-form" class="review-form">
      <h3>人工复核</h3>
      ${field('复核意见', `<select id="review-opinion" required><option value="">请选择意见</option>${optionList(state.reviewOptions.opinions, draftEdit.opinion)}</select>`)}
      <fieldset><legend>复核原因（必选 1–${state.reviewOptions.maxReasons} 项）</legend><div class="choice-grid">
      ${state.reviewOptions.reasons.map(([id, label]) => `<label class="choice"><input type="checkbox" name="review-reason" value="${esc(id)}" ${draftEdit.reasons.includes(id) ? 'checked' : ''}> ${esc(label)}</label>`).join('')}</div></fieldset>
      <p id="review-error" class="field-error" role="alert"></p>
      <label class="choice confirm"><input type="checkbox" id="review-ack" required ${draftEdit.confirmed ? 'checked' : ''}> 我已核阅来源与结论。</label>
      <div class="result-actions"><button type="submit" class="button primary" ${pending ? 'disabled' : ''}>${icon('check')}${pending === 'save' ? '正在保存…' : '保存复核意见'}</button>
      ${btn('导出追溯记录', 'export-history', 'download', 'button', Boolean(pending))}</div>
    </form>` : btn('导出追溯记录', 'export-history', 'download', 'button', Boolean(pending))}
    <div class="review-log"><h3>意见历史</h3>${draft.reviews.length ? timeline(draft.reviews.map(item => ({
      step: item.revision, title: labelOf(state.reviewOptions.opinions, item.opinion),
      detail: item.reasonCodes.map(code => labelOf(state.reviewOptions.reasons, code)).join('、'),
      caption: timestamp(item.createdAt) + ' · ' + item.reviewer + ' · ' + item.reviewId.slice(0, 8),
    }))) : '<p class="hint">暂无意见。</p>'}
    <p class="hint">日志链${draft.chain.verified ? '已验证' : '不可用'} · ${draft.chain.eventCount} 个事件</p></div>
    </div>` : `<section class="surface pad">${alert(notice)}${alert(error)}${empty(pending === 'draft' ? '正在载入复核记录' : '请选择草稿', '')}</section>`;
}
function reviewView() {
  return `<div class="review-grid"><section class="surface record-pane"><div class="surface-title"><h2>最近草稿</h2>
    ${btn('刷新', 'refresh', 'reset', 'button ghost', Boolean(pending))}</div>
    ${field('交接包', `<select id="review-record">${optionList((records.length ? records : [{ id: product.record, product }]).filter(item => item.product).map(item => [item.id,item.id]), product.record)}</select>`)}
    ${field('按编号或状态搜索', `<input id="review-search" type="search" value="${esc(search)}" placeholder="例如：待补资料">`)}
    <div id="review-list"></div></section><section class="review-detail">${reviewDetail()}</section></div>`;
}

function sessionActions() {
  if (teamPage) return `<a class="account-link role-identity" href="../login" title="切换演示账号" aria-label="切换演示账号，当前为${esc(state.account.label)}">${esc(state.account.label)} ${icon('switch')}</a>${btn('退出', 'logout', '', 'button ghost')}`;
  if (new URL('.', import.meta.url).pathname.endsWith('/archive/')) return '';
  return state.account ? '<a class="account-link" href="./team/">返回角色工作区</a>' : '<a class="account-link" href="./login">角色登录</a>';
}

function render() {
  const nav = navigation().map(key =>
    `<button type="button" class="nav-item" data-action="nav:${key}" ${page === key ? 'aria-current="page"' : ''} ${pending ? 'disabled' : ''}>${icon(pageIcons[key])}<span>${pageNames[key]}</span></button>`).join('');
  const content = page === 'workspace' ? `${dossier(product)}<div class="work-grid">${formView()}<div id="result-slot">${resultView()}</div></div>`
    : isDesk() ? deskView() : page === 'queue' ? queueView()
      : `<div class="page-title"><h1>${pageNames[page]}</h1></div>${{ review: reviewView, evidence: sourceView, audit: auditView, evaluation: evaluationView }[page]()}`;
  root.innerHTML = `<header class="site-header"><div class="site-bar">
    <div class="brand"><span class="brand-mark">${icon('handover')}</span><span>岗位交接</span></div>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="workspace-nav" aria-label="工作区导航，当前页面为${pageNames[page]}"><span class="nav-current">${pageNames[page]}</span> ${icon('menu')}</button>
    <nav id="workspace-nav" class="workspace-nav" aria-label="工作区">${nav}</nav>
    <a class="docs-link" href="https://github.com/IntMainJhy/homework" target="_blank" rel="noopener" aria-label="项目文档">${icon('file')}<span>项目文档</span></a>
    <div class="session-actions">${sessionActions()}</div>
    </div></header><main class="main-content" id="main-view">${content}<footer class="footnote"><span>合成培训数据 · ${state.workspace === 'guest' ? '本浏览器记录保留 7 天' : teamPage ? '角色共享台账' : '只读核对'}</span><code>${esc(state.ruleVersion)}</code></footer></main>`;
  if (page === 'review') drawRecent();
  if (isDesk() && !deskRow) drawDesk();
  if (pending) root.querySelectorAll('input, select, textarea, button[data-action], button[type="submit"]').forEach(control => { control.disabled = true; });
}

function deskView() {
  if (deskRow) {
    const back = page === 'inbox' ? '返回待办' : '返回查询';
    return `<div class="desk-detail"><div class="desk-detail-head">${btn(back, 'desk-back', 'back', 'button ghost', Boolean(pending))}
      <span>${esc(deskRow.packageTitle)} · <code>${esc(deskRow.recordId)}</code></span></div>
      <section class="review-detail">${!currentDraft && error ? `<div class="surface pad">${alert(error)}${btn('重新读取', 'desk-retry', 'reset')}</div>` : reviewDetail()}</section></div>`;
  }
  return deskShell(page === 'inbox', desk, btn('刷新', 'desk-refresh', 'reset', 'button', Boolean(pending)));
}
function drawDesk() {
  const pane = $('desk-results');
  if (!pane) return;
  if (pending === 'desk') pane.innerHTML = '<div class="empty" role="status">正在读取草稿…</div>';
  else pane.innerHTML = (pending === 'export' ? '<p class="notice" role="status">正在生成追溯文件…</p>' : '') + alert(error) + alert(notice, 'success') + (deskLoadFailed ? '' : deskResults(page === 'inbox', desk));
}
async function loadDesk() {
  deskRow = currentDraft = null;
  error = notice = '';
  pending = 'desk';
  render();
  try {
    desk.drafts = (await api('api/draft-index')).drafts;
    deskLoadFailed = false;
  } catch (cause) {
    error = cause.message;
    deskLoadFailed = true;
  } finally { pending = ''; render(); }
}
async function deskAction(id, exporting) {
  const row = desk.drafts.find(draft => draft.draftId === id);
  if (!row) return;
  error = notice = '';
  if (!exporting) {
    deskRow = row;
    currentDraft = null;
    resetReview();
  }
  pending = exporting ? 'export' : 'draft';
  render();
  try {
    const history = await apiInput('api/reviews/history', { draftId: row.draftId, recordId: row.recordId });
    if (exporting) {
      download(history, row.recordId + '-' + row.draftId + '.json');
      notice = '已生成追溯文件 · ' + row.draftId.slice(0, 8);
    } else currentDraft = history;
  } catch (cause) { error = cause.message; }
  finally {
    pending = '';
    render();
    if (!exporting) focusHeading('review-heading');
    else root.querySelector(`[data-action="desk-export"][data-draft="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }
}

function readFields() {
  if (!$('demo-form')) return;
  for (const [id, field] of Object.entries(fieldIds)) input[field] = $(id).value;
  input.completedItems = $('handover-items').value.split(/[,，]/).map(value => value.trim()).filter(Boolean);
  advanced = $('advanced').open;
}
function focusHeading(id) {
  const node = $(id);
  if (!node) return;
  node.focus({ preventScroll: true });
  if (window.matchMedia('(max-width: 820px)').matches) node.scrollIntoView({ block: 'start' });
}
function resetReview() {
  draftEdit = { opinion: '', reasons: [], confirmed: false };
  reviewOperation = null;
}
function download(value, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ ok: true, data: value, error: { code: '', msg: '' } }, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function runTask() {
  readFields();
  result = null;
  error = '';
  pending = 'run';
  resultScenario = labelOf(scenarios(), input.scenario);
  render();
  try { result = await api('api/run', { projectId: state.projectId, input }); }
  catch (cause) { error = cause.message; }
  finally { pending = ''; render(); focusHeading('result-heading'); }
}
async function refreshReviews(draftId) {
  pending = draftId ? 'draft' : 'list';
  error = notice = '';
  currentDraft = null;
  resetReview();
  render();
  try {
    if (!records.length) records = (await api('api/records')).records;
    recent = await readRecent();
    if (draftId) currentDraft = await apiInput('api/reviews/history', { draftId });
  } catch (cause) { recent = []; error = cause.message; }
  finally { pending = ''; render(); if (draftId) focusHeading('review-heading'); }
}
async function readRecent() {
  return (await api('api/reviews?recordId=' + encodeURIComponent(product.record))).drafts;
}
async function loadQueue() {
  pending = 'queue';
  error = '';
  render();
  try { records = (await api('api/records')).records; }
  catch (cause) { records = []; error = cause.message; }
  finally { pending = ''; render(); }
}
function selectRecord(id) {
  const selected = records.find(item => item.id === id)?.product;
  if (!selected) return false;
  product = selected;
  input = structuredClone(selected.defaults);
  result = currentDraft = null;
  advanced = false;
  search = '';
  return true;
}
async function saveReview() {
  if (!currentDraft) return;
  draftEdit = {
    opinion: $('review-opinion').value, confirmed: $('review-ack').checked,
    reasons: Array.from(root.querySelectorAll('input[name="review-reason"]:checked'), node => node.value).sort(),
  };
  if (!draftEdit.reasons.length || draftEdit.reasons.length > state.reviewOptions.maxReasons) {
    $('review-error').textContent = `请选择 1–${state.reviewOptions.maxReasons} 项复核原因。`;
    root.querySelector('input[name="review-reason"]').focus();
    return;
  }
  const fields = {
    recordId: currentDraft.result.recordId, draftId: currentDraft.draftId, expectedRevision: currentDraft.revision,
    opinion: draftEdit.opinion, reasonCodes: draftEdit.reasons, acknowledgement: draftEdit.confirmed,
  };
  const fingerprint = JSON.stringify(fields);
  if (reviewOperation?.fingerprint !== fingerprint) reviewOperation = { fingerprint, operationId: crypto.randomUUID() };
  pending = 'save';
  error = notice = '';
  render();
  try {
    const saved = await apiInput('api/reviews', { ...fields, operationId: reviewOperation.operationId });
    notice = saved.replayed ? '这条意见已保存，未重复写入。' : '复核意见已保存。';
    resetReview();
    if (result?.draftId === fields.draftId) {
      result.reviewStatus = 'opinion-recorded';
      result.reviewRevision = saved.revision;
    }
    try {
      currentDraft = await apiInput('api/reviews/history', { draftId: fields.draftId, recordId: fields.recordId });
      if (!isDesk()) recent = await readRecent();
    } catch {
      currentDraft = null;
      notice += '未能刷新历史，请重新打开草稿。';
    }
  } catch (cause) {
    error = cause.message;
    if (['REVISION_CONFLICT', 'DRAFT_STALE'].includes(cause.code)) {
      resetReview();
      currentDraft = null;
    }
  } finally { pending = ''; render(); focusHeading('review-heading'); }
}

root.addEventListener('submit', event => {
  event.preventDefault();
  if (pending) return;
  if (event.target.id === 'demo-form') void runTask();
  if (event.target.id === 'review-form') void saveReview();
});

root.addEventListener('input', event => {
  if (event.target.id === 'desk-query') {
    desk.query = event.target.value;
    desk.page = 1;
    notice = '';
    drawDesk();
  } else if (event.target.id === 'review-search') {
    search = event.target.value;
    drawRecent();
  } else if (event.target.closest('#demo-form') && (result || error)) {
    result = null;
    error = '';
    $('result-slot').innerHTML = resultView();
    $('run-button').classList.add('primary');
    $('run-button').querySelector('span').textContent = '运行核对';
  } else if (event.target.closest('#review-form')) {
    $('review-error').textContent = '';
  }
});

root.addEventListener('change', event => {
  if (event.target.id === 'desk-status') {
    desk.status = event.target.value;
    desk.page = 1;
    notice = '';
    drawDesk();
  }
  if (event.target.id === 'review-record' && !pending && selectRecord(event.target.value)) void refreshReviews();
});

function closeNavigation(returnFocus = false) {
  const toggle = root.querySelector('.nav-toggle[aria-expanded="true"]');
  if (!toggle) return;
  toggle.setAttribute('aria-expanded', 'false');
  if (returnFocus) toggle.focus();
}
document.addEventListener('click', event => {
  if (!event.target.closest('.site-bar')) closeNavigation();
});
root.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeNavigation(true);
});
root.addEventListener('focusout', event => {
  if (event.relatedTarget && !event.relatedTarget.closest('.site-bar')) closeNavigation();
});

root.addEventListener('click', async event => {
  const toggle = event.target.closest('.nav-toggle');
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
    return;
  }
  const control = event.target.closest('[data-action]');
  if (!control || pending) return;
  const { action } = control.dataset;
  if (action.startsWith('nav:')) {
    readFields();
    if (control.classList.contains('dossier-switch')) queueFilter = 'all';
    page = action.slice(4);
    error = notice = '';
    if (isDesk()) await loadDesk();
    else if (page === 'review') {
      if (teamPage && !records.find(item => item.id === product.record)?.latest) {
        const populated = records.find(item => item.latest);
        if (populated) selectRecord(populated.id);
      }
      await refreshReviews();
    }
    else if (page === 'queue') await loadQueue();
    else render();
    const heading = root.querySelector('main h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    return;
  }
  switch (action) {
    case 'desk-back':
    case 'desk-refresh':
      await loadDesk();
      focusHeading('desk-title');
      break;
    case 'desk-retry': await deskAction(deskRow.draftId, false); break;
    case 'desk-open':
    case 'desk-export':
      await deskAction(control.dataset.draft, action === 'desk-export');
      break;
    case 'desk-clear':
      Object.assign(desk, { query: '', status: 'all', page: 1 });
      notice = '';
      render();
      $('desk-query').focus();
      break;
    case 'desk-prev':
    case 'desk-next':
      desk.page = Number(control.dataset.page);
      drawDesk();
      focusHeading('desk-title');
      break;
    case 'logout':
      control.disabled = true;
      try {
        await api('api/auth/logout', {});
        location.replace(loginUrl);
      } catch (cause) {
        root.querySelector('main')?.insertAdjacentHTML('afterbegin', alert(cause.message));
        control.disabled = false;
      }
      break;
    case 'reset':
      advanced = false;
      result = null;
      error = '';
      input = structuredClone(product.defaults);
      render();
      $('demo-scenario').focus();
      break;
    case 'refresh': await refreshReviews(currentDraft?.draftId); break;
    case 'queue-filter':
      queueFilter = control.dataset.filter;
      render();
      root.querySelector(`[data-filter="${queueFilter}"]`)?.focus({ preventScroll: true });
      break;
    case 'queue-refresh': await loadQueue(); break;
    case 'open-record':
      if (selectRecord(control.dataset.record)) {
        if (!allowed('run')) {
          page = 'review';
          await refreshReviews(records.find(item => item.id === product.record)?.latest?.draftId);
          break;
        }
        page = 'workspace';
        render();
        $('case-title').focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
      break;
    case 'open-queued-draft':
      if (selectRecord(control.dataset.record)) {
        page = 'review';
        await refreshReviews(control.dataset.draft);
      }
      break;
    case 'review-current':
      readFields();
      page = 'review';
      await refreshReviews(result.draftId);
      break;
    case 'open-draft': await refreshReviews(control.dataset.draft); break;
    case 'export-result': download(result, '交接核对结果.json'); break;
    case 'export-history': download(currentDraft, '人工复核追溯记录.json'); break;
    case 'evaluate':
      pending = 'evaluate';
      error = '';
      evaluation = null;
      render();
      try { evaluation = await apiInput('api/evaluate'); }
      catch (cause) { error = cause.message; evaluation = null; }
      finally { pending = ''; render(); }
      break;
  }
});

try {
  state = await api('api/state');
  page = navigation()[0];
  product = state.product;
  input = structuredClone(product.defaults);
  if (isDesk()) await loadDesk();
  else if (page === 'queue') await loadQueue();
  else render();
} catch (cause) {
  root.innerHTML = `<main class="startup">${empty('工作台无法加载', esc(cause.message), 'flag')}<a class="button" href="./">重新加载</a></main>`;
}
