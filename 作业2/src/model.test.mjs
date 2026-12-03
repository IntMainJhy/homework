import assert from 'node:assert/strict';
import test from 'node:test';
import { createReviewAdvisor, reviewActions } from './model.mjs';
import { loadConfig, createSnapshotReader } from './config.mjs';
import { runProjectDemo } from './runtime.js';

const result = {
  findingCode: 'missing-information',
  status: 'needs-info',
  missingFields: { training: false, receiver: true, checklist: false },
  details: ['界面文案可独立修改'],
  sources: [{ excerpt: 'should-never-be-sent' }],
};
const complete = (value, finish = 'stop') => Response.json({
  choices: [{ finish_reason: finish, message: { content: JSON.stringify(value) } }],
});

test('模型：仅发送必要标记，按受控 ID 排序且保留其他建议', async () => {
  const advise = createReviewAdvisor({ enabled: true, fetchModel: async (url, options) => {
    assert.equal(url, 'http://127.0.0.1:8081/v1/chat/completions');
    assert.equal(options.redirect, 'error');
    assert.doesNotMatch(options.body, /should-never-be-sent/);
    const input = JSON.parse(options.body);
    assert.deepEqual(input.response_format.schema.properties.first.enum, ['check-receiver', 'human-review']);
    return complete({ first: 'human-review' });
  } });
  const answer = await advise(result);
  assert.equal(answer.status, 'model');
  assert.deepEqual(answer.actions.map(action => action.id), ['human-review', 'check-receiver']);
});

test('模型：拒绝超范围、额外键、截断输出', async () => {
  for (const [value, finish] of [
    [{ first: 'approve' }, 'stop'], [{ first: 'human-review', approve: true }, 'stop'],
    [{ first: 'human-review' }, 'length'],
  ]) {
    const advise = createReviewAdvisor({ enabled: true, fetchModel: async () => complete(value, finish) });
    const answer = await advise(result);
    assert.equal(answer.reason, 'invalid-output');
    assert.equal(answer.actions[0].id, 'check-receiver');
  }
});

test('模型：关闭、拒绝和来源故障不触发模型', async () => {
  const fetchModel = async () => assert.fail('不得调用模型');
  assert.equal((await createReviewAdvisor({ fetchModel })(result)).status, 'skipped');
  const advise = createReviewAdvisor({ enabled: true, fetchModel });
  for (const input of [{ ...result, sources: [] }, { ...result, status: 'blocked' }, { ...result, findingCode: 'unknown' }]) {
    assert.equal((await advise(input)).status, 'skipped');
  }
});

test('规则到模型：并发缺失保留每个候选，排序不读取界面文案', async () => {
  const config = await loadConfig();
  const output = await runProjectDemo(config.project.projectId, {
    identity: config.access.identity, trainingState: 'missing', receiver: '', completedItems: [],
  }, { config, readSnapshot: createSnapshotReader(config) });
  assert.equal(output.status, 'needs-info');
  assert.deepEqual(output.missingFields, { training: true, receiver: true, checklist: true });
  assert.deepEqual(reviewActions({ ...output, details: [] }), ['check-list', 'check-training', 'check-receiver', 'human-review']);
});

test('模型：超时与并发走规则建议，释放后可继续', async () => {
  let calls = 0;
  const advise = createReviewAdvisor({
    enabled: true, timeoutMs: 20,
    fetchModel: async (_, { signal }) => {
      if (++calls > 1) return complete({ first: 'check-receiver' });
      await new Promise((_, reject) => {
        const timer = setTimeout(() => reject(new Error('unavailable')), 100);
        signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
      });
    },
  });
  const pending = advise(result);
  assert.equal((await advise(result)).reason, 'busy');
  assert.equal((await pending).reason, 'timeout');
  assert.equal((await advise(result)).status, 'model');
});
