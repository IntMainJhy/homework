import { demoScenarios, runProjectDemo } from './runtime.js';
import { canReview, opinions } from './review-policy.mjs';
import { icon } from './icons.js';

const $ = id => document.getElementById(id);
const form = $('run');
const sample = $('sample');
const scenario = $('scenario');
const panel = $('result');
const status = $('status');
const findings = $('findings');
const evidence = $('evidence');
const reviewForm = $('review');
const opinion = $('opinion');
const acknowledgement = $('acknowledgement');
const receipt = $('review-receipt');
const buttons = [...document.querySelectorAll('[data-scenario]')];
const labels = { review: '待人工复核', manual: '转人工核对', 'needs-info': '待补资料', blocked: '请求被拒', degraded: '来源不可用' };
let draft, review, available = new Map(), running = false;

document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });
opinion.append(...opinions.map(([id, label]) => new Option(label, id)));

function clearReview() {
  draft = review = null;
  reviewForm.reset();
  reviewForm.hidden = receipt.hidden = true;
}

function showSelection() {
  const snapshot = available.get(sample.value)?.snapshot;
  if (!snapshot) return;
  $('sample-id').textContent = snapshot.id;
  $('sample-batch').textContent = snapshot.batch;
  $('sample-instruction').textContent = snapshot.process + ' ' + snapshot.instructionVersion;
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.scenario === scenario.value)));
  clearReview();
  panel.removeAttribute('data-status');
  status.className = 'badge idle';
  status.lastElementChild.textContent = '尚未核对';
  $('initial').hidden = false;
  $('outcome').hidden = evidence.hidden = findings.hidden = true;
}

sample.addEventListener('change', showSelection);
scenario.addEventListener('change', showSelection);
buttons.forEach(button => button.addEventListener('click', () => {
  scenario.value = button.dataset.scenario;
  showSelection();
}));

reviewForm.addEventListener('submit', event => {
  event.preventDefault();
  const selection = opinions.find(([id]) => id === opinion.value);
  if (!draft || review || !acknowledgement.checked || !selection) return;
  const [id, label] = selection;
  review = { draftId: draft.id, opinion: id, acknowledgement: true, recordedAt: new Date().toISOString() };
  reviewForm.hidden = true;
  $('receipt').textContent = '已记录“' + label + '”。下载后可保留本次记录。';
  receipt.hidden = false;
  $('export').focus();
});

$('export').addEventListener('click', () => {
  if (!draft || review?.draftId !== draft.id) return;
  const payload = { mode: 'browser-demo', synthetic: true, draft, review };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'handover-review-' + draft.id + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (running) return;
  const selected = available.get(sample.value);
  if (!selected) return;
  clearReview();
  running = true;
  const selectedScenario = scenario.value;
  const { config, snapshot } = selected;
  try {
    const result = await runProjectDemo(config.project.projectId, {
      identity: config.access.identity, recordId: snapshot.id, scenario: selectedScenario,
    }, { config, readSnapshot: async () => snapshot });
    panel.dataset.status = result.status;
    status.className = 'badge ' + result.status;
    status.lastElementChild.textContent = labels[result.status];
    $('title').textContent = result.title;
    $('summary').textContent = result.summary;
    $('initial').hidden = true;
    $('outcome').hidden = false;
    findings.replaceChildren(...result.details.map(detail => {
      const item = document.createElement('li');
      item.textContent = detail;
      return item;
    }));
    findings.hidden = result.details.length === 0;
    evidence.hidden = false;
    $('trace').textContent = [
      ...result.sources.map(source => '来源 ' + source.id + '，采集时间 ' + source.capturedAt),
      ...result.trace.map(step => step.step + '. ' + step.action),
    ].join('\n');
    if (canReview(result)) {
      draft = { id: crypto.randomUUID(), scenario: selectedScenario, result };
      reviewForm.hidden = false;
    }
  } catch {
    showSelection();
    $('initial').querySelector('h3').textContent = '核对未完成';
    $('initial').querySelector('p').textContent = '请刷新页面后重试。';
  } finally {
    running = false;
    $('result-heading').focus({ preventScroll: true });
    if (matchMedia('(max-width: 820px)').matches) $('result-heading').scrollIntoView({ block: 'start' });
  }
});

try {
  const response = await fetch('./sample.json');
  if (!response.ok) throw new Error('Sample unavailable');
  const payload = await response.json();
  available = new Map((payload.samples ?? [payload]).map(item => [item.snapshot.id, item]));
  sample.append(...Array.from(available.values(), ({ snapshot }) => new Option((snapshot.title ?? '基础工位交接') + ' · ' + snapshot.id, snapshot.id)));
  scenario.append(...demoScenarios.map(([id, label]) => new Option(id === 'normal' ? '按保存的样本核对' : label, id)));
  sample.disabled = scenario.disabled = form.querySelector('button[type="submit"]').disabled = false;
  buttons.forEach(button => { button.disabled = false; });
  showSelection();
} catch {
  $('initial').querySelector('h3').textContent = '样本加载失败';
  $('initial').querySelector('p').textContent = '请刷新页面重试，或登录工作台。';
}
