import { icon } from './icons.js';

const root = document.querySelector('#demo-app');
const pageNames = { queue: '交接队列', workspace: '核对工作台', review: '复核记录', evidence: '来源证据', audit: '执行记录', evaluation: '场景评估' };
const pageIcons = { queue: 'layers', workspace: 'checklist', review: 'archive', evidence: 'file', audit: 'clock', evaluation: 'chart' };
const statusNames = { review: '规则核对完成', 'needs-info': '待补资料', manual: '转人工核对', blocked: '请求被拒', degraded: '来源不可用' };
const fieldIds = {
  'demo-scenario': 'scenario', 'demo-identity': 'identity', 'demo-module': 'moduleId',
  'demo-record': 'recordId', 'handover-training': 'trainingVersion', 'handover-state': 'trainingState',
  'handover-receiver': 'receiver', 'demo-request': 'request',
};
let state, product, input, result, resultScenario, evaluation, currentDraft;
let page = 'workspace', pending = '', error = '', notice = '', advanced = false;
let records = [], recent = [], search = '', reviewOperation;
let draftEdit = { opinion: '', reasons: [], confirmed: false };

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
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
  const options = { headers, cache: 'no-store', signal: AbortSignal.timeout(15000) };
  if (payload !== undefined) {
    options.method = 'POST';
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(payload);
  }
  const response = await fetch(new URL(path, import.meta.url), options);
  const envelope = await response.json().catch(() => null);
  if (!response.ok || envelope?.ok !== true) {
    throw Object.assign(new Error(envelope?.error?.msg || (response.status === 401 ? '登录已失效，请刷新页面重新登录。' : '服务暂不可用，请稍后重试。')), { code: envelope?.error?.code });
  }
  return envelope.data;
}

function apiInput(path, fields) {
  return api(path, {
    projectId: state.projectId,
    input: { identity: input.identity, moduleId: input.moduleId, recordId: input.recordId, ...fields },
  });
}

function metadata() {
  const { record, sample } = product;
  return `<dl class="docket-meta">
    <div><dt>交接包</dt><dd>${esc(record)}</dd></div>
    <div><dt>生产批次</dt><dd>${esc(sample.batch)}</dd></div>
    <div><dt>工序指引</dt><dd>${esc(sample.process)} <span>${esc(sample.instructionVersion)}</span></dd></div>
  </dl>`;
}

function queueView() {
  const reviewed = records.filter(item => item.latest?.revision > 0).length;
  const pendingReviews = records.filter(item => item.latest?.reviewStatus === 'pending').length;
  return `<section class="docket queue-docket"><div class="docket-copy"><h1>交接队列</h1><p>按交接包核对资料，跟进最新草稿的人工复核。</p></div>
    <dl class="docket-meta"><div><dt>交接包</dt><dd>${pending || error ? '—' : records.length}</dd></div><div><dt>最新草稿待复核</dt><dd>${pending || error ? '—' : pendingReviews}</dd></div><div><dt>最新草稿已复核</dt><dd>${pending || error ? '—' : reviewed}</dd></div></dl></section>
    <section class="surface pad"><div class="surface-title"><h2>交接包列表</h2>${btn('刷新队列', 'queue-refresh', 'reset', 'button', Boolean(pending))}</div>
    ${alert(error)}${pending ? '<p class="hint">正在读取交接队列…</p>' : `<div class="table-wrap"><table class="queue-table"><thead><tr><th>交接包</th><th>生产批次 / 工序</th><th>培训 / 指引</th><th>最新草稿</th><th>操作</th></tr></thead>
    <tbody>${records.map(item => {
      const sample = item.product?.sample;
      const fallback = item.unavailable ? '来源不可用' : item.historyUnavailable ? '历史不可用' : '尚未核对';
      return `<tr><th scope="row"><strong>${esc(sample?.title ?? item.id)}</strong>${sample ? `<small>${esc(item.id)}</small>` : ''}</th>
        <td>${esc(sample?.batch || '—')}<small>${esc(sample?.process || '')}</small></td>
        <td><span class="mobile-label" aria-hidden="true">培训 / 指引</span>
          ${esc(item.product?.defaults.trainingVersion || '—')} / ${esc(sample?.instructionVersion || '—')}
          ${sample && item.product.defaults.trainingVersion && item.product.defaults.trainingVersion !== sample.instructionVersion ? '<small class="version-gap">版本不同</small>' : ''}</td>
        <td>${item.latest ? badge(item.latest.status) + `<small>${item.latest.revision ? '已复核 · ' + item.latest.revision + ' 条意见' : '待记录人工意见'}</small>` : esc(fallback)}</td>
        <td><div class="row-actions">${item.product ? `
          ${item.latest ? `<button class="button" type="button" data-action="open-queued-draft" data-record="${esc(item.id)}" data-draft="${esc(item.latest.draftId)}">查看复核 ${icon('arrow')}</button>` : ''}
          <button class="button ${item.latest ? 'ghost' : ''}" type="button" data-action="open-record" data-record="${esc(item.id)}">${item.latest ? '重新核对' : '打开核对'} ${icon('arrow')}</button>` : '—'}</div></td></tr>`;
    }).join('')}</tbody></table></div>`}</section>`;
}

function field(label, control) {
  return `<label class="field"><span>${label}</span>${control}</label>`;
}
function inputField(id, value, maxlength, readonly = false) {
  return `<input id="${id}" value="${esc(value)}" maxlength="${maxlength}" ${readonly ? 'readonly' : ''}>`;
}

function formView() {
  return `<section class="surface"><div class="section-head">
    <div class="section-icon">${icon('sliders')}</div><div><h2>交接资料</h2><p>选择场景或修改合成资料后运行核对。</p></div>
    ${btn('恢复默认', 'reset', 'reset', 'button ghost', Boolean(pending))}
  </div><form id="demo-form" class="form-body">
    ${field('核对场景', `<select id="demo-scenario">${optionList(scenarios(), input.scenario)}</select>`)}
    <div class="fields">
      ${field('培训版本', inputField('handover-training', input.trainingVersion, state.limits.field))}
      ${field('培训确认', `<select id="handover-state">${optionList([['confirmed','已确认'],['unconfirmed','未确认'],['missing','记录缺失']], input.trainingState)}</select>`)}
      ${field('已记录检查项', inputField('handover-items', input.completedItems.join(', '), 200))}
      ${field('接收人', inputField('handover-receiver', input.receiver, state.limits.field))}
    </div>
    <details id="advanced" class="advanced" ${advanced ? 'open' : ''}>
      <summary>身份、范围与任务说明</summary>
      <div class="advanced-body">
        ${field('演示身份', `<select id="demo-identity">${optionList([['operator','合成样本经办人'],['unknown','未授权访客']], input.identity)}</select>`)}
        <div class="fields">
          ${field('交接包编号', inputField('demo-record', input.recordId, state.limits.field, true))}
          ${field('项目模块', inputField('demo-module', input.moduleId, state.limits.field, true))}
        </div>
        ${field('核对任务', `<textarea id="demo-request" rows="2" maxlength="${state.limits.request}">${esc(input.request)}</textarea>`)}
        <p class="hint">请使用合成字段，避免填写个人信息。</p>
      </div>
    </details>
    <div class="form-actions"><button class="button ${result?.draftId ? '' : 'primary'}" id="run-button" type="submit" ${pending ? 'disabled' : ''}>${icon('play')}<span>${pending === 'run' ? '正在核对…' : result ? '重新核对' : '运行核对'}</span></button></div>
  </form></section>`;
}

function resultView() {
  let content;
  if (!result) {
    content = error ? alert(error) : pending === 'run'
      ? `<div class="empty"><span class="spinner"></span><h3>正在核对交接资料</h3><p>正在读取来源、检查版本和交接项。</p></div>`
      : `<div class="empty"><span class="empty-icon">${icon('checklist')}</span><h3>等待运行核对</h3><p>结果、来源和下一步操作会显示在这里。</p></div>
         <ul class="check-areas"><li>${icon('layers')}培训与指引版本</li><li>${icon('check')}必查项及接收人</li><li>${icon('flag')}未结异常与责任人</li></ul>`;
  } else {
    const advice = result.advice;
    const source = result.sources[0];
    const saved = result.reviewStatus === 'opinion-recorded';
    content = `<div class="result-copy"><h3>${esc(result.title)}</h3><p>${esc(result.summary)}</p>
      <span class="context-label">场景 · ${esc(resultScenario)}</span></div>
      ${result.details.length ? `<ul class="finding-list">${result.details.map(item => `<li>${icon(result.status === 'review' ? 'check' : 'flag')}<span>${esc(item)}</span></li>`).join('')}</ul>` : ''}
      ${source ? `<div class="source-line"><span>${icon('file')}<span><strong>核对来源</strong><small>${esc(source.id)}</small></span></span>${btn('查看证据', 'nav:evidence', 'arrow', 'button ghost')}</div>` : ''}
      ${advice?.actions?.length ? `<details class="advanced"><summary>${advice.status === 'model' ? '本地模型建议' : '规则回退建议'}</summary><ol class="text-list">${advice.actions.map(item => `<li>${esc(item.text)}</li>`).join('')}</ol></details>` : ''}
      ${result.draftId ? `<p class="hint">${saved ? '已记录 ' + result.reviewRevision + ' 条人工意见。' : '已保存核对草稿，等待人工复核。'}</p>` : ''}
      <div class="result-actions">
        ${result.draftId ? btn(saved ? '查看复核记录' : '开始人工复核', 'review-current', 'arrow', 'button primary') : ''}
        ${btn('导出核对结果', 'export-result', 'download')}
        ${btn('执行记录', 'nav:audit', 'clock', 'button ghost')}
      </div>`;
  }
  return `<section class="surface result-surface" aria-busy="${pending === 'run'}" id="result-area"><div class="section-head">
    <div class="section-icon">${icon('checklist')}</div><div><h2 id="result-heading" tabindex="-1">核对结果</h2><p>查看规则判断与复核入口</p></div>
    ${result || !pending ? badge(result?.status) : ''}</div><div class="result-body" aria-live="polite">${content}</div></section>`;
}

function empty(title, copy, glyph = 'archive') {
  return `<div class="empty"><span class="empty-icon">${icon(glyph)}</span><h3>${title}</h3><p>${copy}</p></div>`;
}
function rawDetails(label, data) {
  return `<details class="advanced"><summary>${label}</summary><pre>${esc(JSON.stringify(data, null, 2))}</pre></details>`;
}
function sourceView() {
  return `<section class="surface pad"><h2>核对来源</h2>${result?.sources.length
    ? result.sources.map(source => `<article class="source-card"><h3>${esc(source.title)}</h3>
       <dl class="docket-meta"><div><dt>来源编号</dt><dd>${esc(source.id)}</dd></div><div><dt>采集时间（北京时间）</dt><dd>${esc(timestamp(source.capturedAt))}</dd></div><div><dt>数据位置</dt><dd>${esc(source.location)}</dd></div></dl>
       ${rawDetails('查看原始快照 JSON', source.snapshot)}</article>`).join('')
    : empty('当前没有可查看的来源', '运行核对后，可查看有权限读取的合成来源。', 'file')}${btn('返回核对工作台', 'nav:workspace', 'arrow', 'button ghost')}</section>`;
}
function timeline(items) {
  return `<ol class="timeline">${items.map(item => `<li><span class="timeline-dot">${esc(item.step)}</span><div><h3>${esc(item.title)}</h3><p>${esc(item.detail)}</p>${item.caption ? `<small>${esc(item.caption)}</small>` : ''}</div></li>`).join('')}</ol>`;
}
function auditView() {
  return `<section class="surface pad"><h2>本次执行步骤</h2>${result ? timeline(result.trace.map(item => ({
    step: item.step, title: item.action, detail: item.detail, caption: item.agent,
  }))) + rawDetails('查看接口返回 JSON', result) : empty('尚无执行记录', '运行核对后会显示服务端实际完成的步骤。', 'clock')}</section>`;
}
function evaluationView() {
  return `<section class="surface pad"><div class="surface-title"><div><h2>规则回归</h2><p>以基准交接包 HND-DEMO-001 检查规则状态与权限边界。</p></div>
    ${btn(pending === 'evaluate' ? '正在评估…' : '运行评估', 'evaluate', 'play', 'button primary', Boolean(pending))}</div>${alert(error)}
    ${evaluation ? `<p class="eval-score"><strong>${evaluation.passed}</strong><span> / ${evaluation.total} 场景通过</span></p>
      <div class="table-wrap"><table><thead><tr><th>场景</th><th>预期</th><th>实际</th><th>结果</th></tr></thead><tbody>
      ${evaluation.cases.map(item => `<tr><td>${esc(item.label)}</td><td>${esc(statusNames[item.expected] ?? item.expected)}</td><td>${esc(statusNames[item.actual] ?? item.actual)}</td><td class="${item.passed ? 'good-text' : 'bad-text'}">${item.passed ? '通过' : '失败'}</td></tr>`).join('')}</tbody></table></div>`
    : empty(pending === 'evaluate' ? '正在执行场景评估' : '尚未运行评估', '本页只展示当前运行的结果。', 'chart')}</section>`;
}

function drawRecent() {
  if (!$('review-list')) return;
  const query = search.trim().toLowerCase();
  const rows = recent.filter(draft => [draft.draftId, statusNames[draft.status], draft.status].some(value => value?.toLowerCase().includes(query)));
  $('review-list').innerHTML = rows.length ? rows.map(draft => `<button type="button" class="record-row ${draft.draftId === currentDraft?.draftId ? 'selected' : ''}" data-action="open-draft" data-draft="${esc(draft.draftId)}" ${pending ? 'disabled' : ''}>${icon('file')}<span><strong>${esc(statusNames[draft.status])}</strong><small>${esc(timestamp(draft.createdAt))} · ${draft.revision ? draft.revision + ' 条意见已保存' : '待记录人工意见'}</small></span>${icon('arrow')}</button>`).join('')
    : `<p class="hint list-empty">${pending === 'list' ? '正在读取草稿…' : query ? '没有匹配的草稿。' : '暂无已保存草稿。'}</p>`;
}

function reviewView() {
  const draft = currentDraft;
  const detail = draft ? `<div class="surface pad"><div class="surface-title"><div><h2 id="review-heading" tabindex="-1">${esc(draft.result.title)}</h2>
    <p>草稿 <code>${esc(draft.draftId.slice(0, 8))}</code> · 已记录 ${draft.revision} 条意见</p></div>${badge(draft.result.status)}</div>
    ${alert(notice, 'success')}${alert(error)}<p>${esc(draft.result.summary)}</p>
    ${draft.result.details.length ? `<ul class="finding-list">${draft.result.details.map(item => `<li>${icon('flag')}<span>${esc(item)}</span></li>`).join('')}</ul>` : ''}
    ${rawDetails('查看来源、规则指纹与核对快照', { sourceHash: draft.sourceHash, resultHash: draft.resultHash, result: draft.result, simulation: draft.simulation })}
    <form id="review-form" class="review-form">
      <h3>填写复核意见</h3>
      ${field('复核意见', `<select id="review-opinion" required><option value="">请选择意见</option>${optionList(state.reviewOptions.opinions, draftEdit.opinion)}</select>`)}
      <fieldset><legend>复核原因（必选 1–${state.reviewOptions.maxReasons} 项）</legend><div class="choice-grid">
      ${state.reviewOptions.reasons.map(([id, label]) => `<label class="choice"><input type="checkbox" name="review-reason" value="${esc(id)}" ${draftEdit.reasons.includes(id) ? 'checked' : ''}> ${esc(label)}</label>`).join('')}</div></fieldset>
      <p id="review-error" class="field-error" role="alert"></p>
      <label class="choice confirm"><input type="checkbox" id="review-ack" required ${draftEdit.confirmed ? 'checked' : ''}> 我已核阅来源与结论。本意见仅用于复核记录。</label>
      <div class="result-actions"><button type="submit" class="button primary" ${pending ? 'disabled' : ''}>${icon('check')}${pending === 'save' ? '正在保存…' : '保存复核意见'}</button>
      ${btn('导出追溯记录', 'export-history', 'download', 'button', Boolean(pending))}</div>
    </form>
    <div class="review-log"><h3>意见历史</h3>${draft.reviews.length ? timeline(draft.reviews.map(item => ({
      step: item.revision, title: labelOf(state.reviewOptions.opinions, item.opinion),
      detail: item.reasonCodes.map(code => labelOf(state.reviewOptions.reasons, code)).join('、'),
      caption: timestamp(item.createdAt) + ' · ' + item.reviewer + ' · ' + item.reviewId.slice(0, 8),
    }))) : '<p class="hint">此草稿尚未记录意见。</p>'}
    <p class="hint">日志链${draft.chain.verified ? '已验证' : '不可用'} · ${draft.chain.eventCount} 个事件</p></div>
    </div>` : `<section class="surface pad">${alert(notice)}${alert(error)}${empty(pending === 'draft' ? '正在载入复核记录' : '选择一份草稿', '核对工作台也可以直接打开当前草稿。')}</section>`;
  return `<div class="review-grid"><section class="surface record-pane"><div class="surface-title"><h2>最近草稿</h2>
    ${btn('刷新', 'refresh', 'reset', 'button ghost', Boolean(pending))}</div>
    ${field('交接包', `<select id="review-record">${optionList((records.length ? records : [{ id: product.record, product }]).filter(item => item.product).map(item => [item.id,item.id]), product.record)}</select>`)}
    ${field('按编号或状态搜索', `<input id="review-search" type="search" value="${esc(search)}" placeholder="例如：待补资料">`)}
    <div id="review-list"></div></section><section class="review-detail">${detail}</section></div>`;
}

function render() {
  const nav = Object.entries(pageNames).map(([key, title]) =>
    `<button type="button" class="nav-item" data-action="nav:${key}" ${page === key ? 'aria-current="page"' : ''} ${pending ? 'disabled' : ''}>${icon(pageIcons[key])}<span>${title}</span></button>`).join('');
  const content = page === 'workspace' ? `<section class="docket"><div class="docket-copy"><h1>岗位交接核对</h1><p>${esc(product.sample.title)} · 核对培训版本、检查项与交接责任</p></div>${metadata()}</section>
    <div class="work-grid">${formView()}<div id="result-slot">${resultView()}</div></div>`
    : page === 'queue' ? queueView()
      : `<div class="page-title"><h1>${pageNames[page]}</h1></div>${{ review: reviewView, evidence: sourceView, audit: auditView, evaluation: evaluationView }[page]()}`;
  root.innerHTML = `<div class="shell"><aside class="sidebar"><div class="brand"><span class="brand-mark">${icon('handover')}</span><span>交接核对<small>生产岗位工作台</small></span>
    <a class="mobile-docs" href="https://github.com/IntMainJhy/homework" aria-label="项目文档">${icon('file')}</a></div>
    <nav aria-label="工作区">${nav}</nav><div class="sidebar-footer">${icon('shield')}<div>合成培训数据<small>只读核对 · 人工复核</small></div></div></aside>
    <div class="app-body"><header class="topbar"><span>${esc(state.product.name)}</span><a href="https://github.com/IntMainJhy/homework" target="_blank" rel="noopener">${icon('file')} 项目文档</a></header>
    <main class="main-content" id="main-view">${content}<footer class="footnote">规则版本 <code>${esc(state.ruleVersion)}</code><span> · 核对意见用于课堂演练</span></footer></main></div></div>`;
  if (page === 'review') drawRecent();
  if (pending) root.querySelectorAll('input,select,textarea').forEach(control => { control.disabled = true; });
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
    draftId: currentDraft.draftId, expectedRevision: currentDraft.revision,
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
      currentDraft = await apiInput('api/reviews/history', { draftId: fields.draftId });
      recent = await readRecent();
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
  if (event.target.id === 'review-search') {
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
  if (event.target.id === 'review-record' && !pending && selectRecord(event.target.value)) void refreshReviews();
});

root.addEventListener('click', async event => {
  const control = event.target.closest('[data-action]');
  if (!control || pending) return;
  const { action } = control.dataset;
  if (action.startsWith('nav:')) {
    readFields();
    page = action.slice(4);
    error = notice = '';
    if (page === 'review') await refreshReviews();
    else if (page === 'queue') await loadQueue();
    else render();
    return;
  }
  switch (action) {
    case 'reset':
      advanced = false;
      result = null;
      error = '';
      input = structuredClone(product.defaults);
      render();
      $('demo-scenario').focus();
      break;
    case 'refresh': await refreshReviews(currentDraft?.draftId); break;
    case 'queue-refresh': await loadQueue(); break;
    case 'open-record':
      if (selectRecord(control.dataset.record)) {
        page = 'workspace';
        render();
        $('demo-scenario').focus();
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
  product = state.product;
  input = structuredClone(product.defaults);
  render();
} catch (cause) {
  root.innerHTML = `<main class="startup">${empty('工作台无法加载', esc(cause.message), 'flag')}<a class="button" href="./">重新加载</a></main>`;
}
