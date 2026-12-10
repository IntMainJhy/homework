import { icon } from './icons.js';

export const escapeText = value => String(value ?? '').replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

export function dossier({ record, sample }, publicDemo = false) {
  const action = publicDemo
    ? '<a class="dossier-switch" href="#sample">切换交接包 ' + icon('handover') + '</a>'
    : '<button class="dossier-switch" type="button" data-action="nav:queue">切换交接包 ' + icon('handover') + '</button>';
  const fields = [['layers', '生产批次', sample.batch], ['sliders', '岗位编号', sample.job], ['file', '工序指引', sample.process]];
  return `<section class="dossier" aria-labelledby="case-title"><div class="dossier-cover">
    <img class="station-art" src="./assembly-station.webp" alt="" width="900" height="600">
    <div class="dossier-copy"><p class="case-code">${icon('layers')}交接包<span>${escapeText(record)}</span></p>
    <h1 id="case-title" tabindex="-1">${escapeText(sample.title)}</h1>${action}</div></div>
    <dl class="case-facts">${fields.map(([glyph, label, value]) => `<div><dt>${icon(glyph)}${label}</dt><dd>${escapeText(value)}</dd></div>`).join('')}</dl></section>`;
}

export function referenceSheet(sample, receiver) {
  const codes = sample.requiredItems.map(code => `<code>${escapeText(code)}</code>`).join('');
  return `<div class="reference-intro"><div><h3>原始交接包</h3><span>核对依据</span></div>
    <img src="./handover-tray.webp" width="640" height="427" alt=""></div>
    <dl class="reference-list"><div><dt>指引版本</dt><dd><code>${escapeText(sample.instructionVersion)}</code></dd></div>
    <div><dt>必查项目</dt><dd>${codes || '无'}</dd></div>
    <div><dt>登记接收人</dt><dd>${escapeText(receiver) || '未登记'}</dd></div></dl>`;
}
