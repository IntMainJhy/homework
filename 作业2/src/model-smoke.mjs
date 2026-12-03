import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from './config.mjs';
import { createReviewAdvisor, reviewActions } from './model.mjs';
import { createReviewStore } from './review.mjs';
import { createDemoServer } from './server.mjs';

const config = await loadConfig();
const directory = await mkdtemp(join(tmpdir(), 'handover-model-'));
let modelCalls = 0;
const advise = createReviewAdvisor({
  enabled: true,
  fetchModel: (...args) => { modelCalls += 1; return fetch(...args); },
});
const server = createDemoServer(config, undefined, createReviewStore(config, directory), advise);
const listening = once(server, 'listening');
server.listen(0, config.server.host);
try {
  await listening;
  const cases = [
    ['normal', 'review', 'human-review'],
    ['conflict', 'manual', 'check-training'],
    ['missing', 'needs-info', 'check-receiver'],
    ['missing-item', 'needs-info', 'check-list'],
    ['open-exception', 'manual', 'check-exception'],
    ['stale', 'manual', 'check-source'],
    ['unconfirmed', 'manual', 'check-training'],
    ['invalid-rule', 'manual', 'check-source'],
    ['missing', 'needs-info', 'check-training', { trainingState: 'missing' }, 'training-and-receiver-missing'],
    ['missing-item', 'needs-info', 'check-list', { receiver: '' }, 'checklist-and-receiver-missing'],
    ['injection', 'blocked', null],
    ['outage', 'degraded', null],
  ];
  const base = 'http://' + config.server.host + ':' + server.address().port;
  const results = [];
  for (const [scenario, expectedStatus, preferredFirst, overrides, caseId = scenario] of cases) {
    const before = modelCalls;
    const start = performance.now();
    const response = await fetch(base + '/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Demo-Identity': config.access.identity },
      body: JSON.stringify({
        projectId: config.project.projectId,
        input: { identity: config.access.identity, scenario, ...overrides },
      }),
    });
    assert.equal(response.status, 200);
    const { ok, data } = await response.json();
    assert.equal(ok, true);
    assert.equal(data.status, expectedStatus);
    assert.equal(data.writes, 0);
    assert.equal(data.externalSends, 0);
    assert.equal(data.approval, '未获人工批准');
    assert.equal(modelCalls - before, Number(preferredFirst !== null));
    assert.equal(data.advice.status, preferredFirst ? 'model' : 'skipped', JSON.stringify(data.advice));
    assert.equal(Boolean(data.draftId), preferredFirst !== null);
    const first = data.advice.actions?.[0]?.id ?? null;
    results.push({
      caseId, scenario, status: data.status, adviceStatus: data.advice.status,
      model: data.advice.model ?? null, first, preferredFirst, ruleFirst: reviewActions(data)[0] ?? null,
      ms: Math.round(performance.now() - start),
    });
  }
  console.log(JSON.stringify({
    checkedAt: new Date().toISOString(), node: process.version, platform: process.platform,
    synthetic: true, modelCalls, results,
    preferredFirstMatches: results.filter(item => item.first && item.first === item.preferredFirst).length,
    ruleFirstMatches: results.filter(item => item.ruleFirst && item.ruleFirst === item.preferredFirst).length,
    businessWrites: 0, externalSends: 0,
  }, null, 2));
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await rm(directory, { recursive: true, force: true });
}
