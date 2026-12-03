import { demoScenarios, runProjectDemo } from './runtime.js';

const form = document.querySelector('#run');
const scenario = document.querySelector('#scenario');
const panel = document.querySelector('#result');
const status = document.querySelector('#status');
const title = document.querySelector('#title');
const summary = document.querySelector('#summary');
const findings = document.querySelector('#findings');
const evidence = document.querySelector('#evidence');
const trace = document.querySelector('#trace');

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
    const result = await runProjectDemo(config.project.projectId, {
      identity: config.access.identity, scenario: scenario.value,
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
  });
} catch {
  status.textContent = '样本加载失败';
  summary.textContent = '请刷新页面重试，或从仓库启动本地完整版。';
}
