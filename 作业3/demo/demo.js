import { demoScenarios, runProjectDemo } from './runtime.js';
import { canReview, opinions } from './review-policy.mjs';

const form = document.querySelector('#run');
const scenario = document.querySelector('#scenario');
const panel = document.querySelector('#result');
const status = document.querySelector('#status');
const title = document.querySelector('#title');
const summary = document.querySelector('#summary');
const findings = document.querySelector('#findings');
const evidence = document.querySelector('#evidence');
const trace = document.querySelector('#trace');
const reviewForm = document.querySelector('#review');
const opinion = document.querySelector('#opinion');
const acknowledgement = document.querySelector('#acknowledgement');
const receipt = document.querySelector('#review-receipt');
let draft = null;
let review = null;

opinion.append(...opinions.map(([id, label]) => new Option(label, id)));

function clearReview() {
  draft = review = null;
  reviewForm.reset();
  reviewForm.hidden = receipt.hidden = true;
}

scenario.addEventListener('change', () => {
  clearReview();
  panel.removeAttribute('data-status');
  status.textContent = '等待核对';
  title.textContent = '查看本次交接结果';
  summary.textContent = '运行核对后可以查看所选场景的结果。';
  evidence.hidden = findings.hidden = true;
});

reviewForm.addEventListener('submit', event => {
  event.preventDefault();
  const selection = opinions.find(([id]) => id === opinion.value);
  if (!draft || review || !acknowledgement.checked || !selection) return;
  const [id, label] = selection;
  review = { draftId: draft.id, opinion: id, acknowledgement: true, recordedAt: new Date().toISOString() };
  reviewForm.hidden = true;
  document.querySelector('#receipt').textContent = '已记录“' + label + '”。下载后可保留本次记录。';
  receipt.hidden = false;
});

document.querySelector('#export').addEventListener('click', () => {
  if (!draft || review?.draftId !== draft.id) return;
  const payload = { mode: 'browser-demo', synthetic: true, draft, review };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'handover-review-' + draft.id + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

try {
  const response = await fetch('./sample.json');
  if (!response.ok) throw new Error('Sample unavailable');
  const { config, snapshot } = await response.json();
  const context = { config, readSnapshot: async () => snapshot };
  const labels = { review: '待人工复核', manual: '转人工核对', 'needs-info': '需要补资料', blocked: '已拒绝', degraded: '来源不可用' };
  scenario.append(...demoScenarios.map(([id, label]) => new Option(label, id)));
  scenario.disabled = form.querySelector('button').disabled = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    clearReview();
    const selectedScenario = scenario.value;
    const result = await runProjectDemo(config.project.projectId, {
      identity: config.access.identity, scenario: selectedScenario,
    }, context);
    panel.dataset.status = result.status;
    status.textContent = labels[result.status];
    title.textContent = result.title;
    summary.textContent = result.summary;
    findings.replaceChildren(...result.details.map(detail => {
      const item = document.createElement('li');
      item.textContent = detail;
      return item;
    }));
    findings.hidden = result.details.length === 0;
    evidence.hidden = false;
    trace.textContent = [
      ...result.sources.map(source => '来源 ' + source.id + '，采集时间 ' + source.capturedAt),
      ...result.trace.map(step => step.step + '. ' + step.action),
    ].join('\n');
    if (canReview(result)) {
      draft = { id: crypto.randomUUID(), scenario: selectedScenario, result };
      reviewForm.hidden = false;
    }
  });
} catch {
  status.textContent = '样本加载失败';
  summary.textContent = '请刷新页面重试，或从仓库启动本地完整版。';
}
