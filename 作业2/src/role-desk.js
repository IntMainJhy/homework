import { icon } from './icons.js';
import { escapeText as esc } from './dossier.js';

const pageSize = 12;
const statusOptions = [['all', '全部状态'], ['pending', '待复核'], ['opinion-recorded', '已复核']];
const date = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Shanghai',
});
const time = row => `<time datetime="${esc(row.createdAt)}">${date.format(new Date(row.createdAt))}</time>`;

export function selectDrafts(drafts, { inbox, query, status, page }) {
  const term = query.trim().toLowerCase();
  const filtered = drafts.filter(draft =>
    (inbox ? draft.reviewStatus === 'pending' : status === 'all' || draft.reviewStatus === status) &&
    (!term || [draft.packageTitle, draft.recordId, draft.draftId, draft.batch, draft.finding].some(value => value?.toLowerCase().includes(term))));
  filtered.sort((a, b) => (inbox ? 1 : -1) * a.createdAt.localeCompare(b.createdAt) || a.draftId.localeCompare(b.draftId));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const number = Math.min(Math.max(1, page), pages);
  return { rows: filtered.slice((number - 1) * pageSize, number * pageSize), total: filtered.length, number, pages };
}

export function deskShell(inbox, model, refreshButton) {
  const name = inbox ? '复核待办' : '记录查询';
  return `<section aria-labelledby="desk-title" class="role-desk">
    <div class="view-header"><div class="desk-title"><span class="desk-mark ${inbox ? 'warm' : ''}">${icon(inbox ? 'inbox' : 'trace')}</span><h1 id="desk-title" tabindex="-1">${name}</h1></div>${refreshButton}</div>
    <div class="surface desk-surface">
      <div class="desk-toolbar">${inbox ? '<h2>待处理草稿</h2>' : '<h2>交接记录</h2>'}
        <label class="desk-search">${icon('search')}<input type="search" id="desk-query" aria-label="搜索草稿、交接包或批次" title="可输入草稿编号、交接包名称、编号或批次" placeholder="搜索记录" value="${esc(model.query)}"></label>
        ${inbox ? '' : `<select id="desk-status" aria-label="复核状态">${statusOptions.map(([value, label]) => `<option value="${value}" ${value === model.status ? 'selected' : ''}>${label}</option>`).join('')}</select>`}
      </div><div id="desk-results"></div>
    </div></section>`;
}

function action(row, action, label, glyph) {
  return `<button type="button" class="button ${action === 'desk-export' ? '' : 'ghost'}" data-action="${action}" data-draft="${esc(row.draftId)}" aria-label="${label}，${esc(row.packageTitle)}，${esc(row.draftId.slice(0, 8))}">${label} ${icon(glyph)}</button>`;
}

function inboxRow(row) {
  return `<li class="todo-row"><span class="todo-mark">${icon('file')}</span><div class="todo-main"><h3>${esc(row.packageTitle)}</h3>
    <p>${esc(row.finding)}</p><small><code>${esc(row.recordId)}</code> · <code>${esc(row.draftId.slice(0, 8))}</code></small></div>
    ${time(row)}${action(row, 'desk-open', '去复核', 'arrow')}</li>`;
}

function traceRow(row) {
  return `<tr><th scope="row"><strong>${esc(row.packageTitle)}</strong><small><code>${esc(row.recordId)}</code></small></th>
    <td><span class="trace-label">草稿 </span><code>${esc(row.draftId.slice(0, 8))}</code><small>${esc(row.batch)}</small></td>
    <td><span class="trace-label">提交 </span>${time(row)}</td><td><span class="trace-state ${row.revision ? 'done' : ''}">${row.revision ? '已复核' : '待复核'}</span></td>
    <td><div class="row-actions">${action(row, 'desk-open', '查看', 'arrow')}${action(row, 'desk-export', '导出', 'download')}</div></td></tr>`;
}

export function deskResults(inbox, model) {
  const { rows, total, number, pages } = selectDrafts(model.drafts, { ...model, inbox });
  const filtered = model.query.trim() || (!inbox && model.status !== 'all');
  if (!rows.length) return `<div class="empty" role="status"><span class="empty-icon">${icon(filtered ? 'search' : inbox ? 'inbox' : 'trace')}</span>
    <h3>${filtered ? '没有匹配的记录' : inbox ? '待办已清空' : '暂无交接记录'}</h3>
    ${filtered ? '<button type="button" class="button" data-action="desk-clear">清除筛选</button>' : `<p>${inbox ? '新提交的草稿会出现在这里。' : '经办生成草稿后可在这里查询。'}</p>`}</div>`;
  const list = inbox ? `<ul class="todo-list">${rows.map(inboxRow).join('')}</ul>` : `<div class="table-wrap"><table class="trace-table"><thead><tr><th>交接包</th><th>草稿 / 批次</th><th>提交时间</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows.map(traceRow).join('')}</tbody></table></div>`;
  return `${list}<div class="desk-foot"><span role="status">共 ${total} 条 · ${inbox ? '最早提交优先' : '最近提交优先'}</span>
    ${pages > 1 ? `<div class="desk-pages"><button type="button" class="button ghost" data-action="desk-prev" data-page="${number - 1}" ${number === 1 ? 'disabled' : ''}>上一页</button><span>${number} / ${pages}</span><button type="button" class="button ghost" data-action="desk-next" data-page="${number + 1}" ${number === pages ? 'disabled' : ''}>下一页</button></div>` : ''}</div>`;
}
