const model = 'qwen2.5-0.5b-instruct';
const endpoint = 'http://127.0.0.1:8081/v1/chat/completions';

const actions = {
  'check-source': '回查合成快照的版本及采集时间',
  'check-training': '请培训负责人核实适用版本及确认记录',
  'check-list': '请当班人员逐项对照必查清单及原记录',
  'check-receiver': '请班组负责人确认交接接收人',
  'check-exception': '请质量复核人员跟进未结异常及责任人',
  'human-review': '由人工结合来源复核交接草稿并记录意见',
};

// Rules determine the applicable candidates. The model can only prioritize one of them.
const cases = {
  'ready-for-review': ['human-review', 'check-source'],
  'invalid-source-time': ['check-source', 'human-review'],
  'expired-source': ['check-source', 'human-review'],
  'invalid-instruction': ['check-source', 'check-training', 'human-review'],
  'missing-information': ['check-list', 'check-training', 'check-receiver', 'human-review'],
  'version-conflict': ['check-training', 'check-source', 'human-review'],
  'training-unconfirmed': ['check-training', 'human-review'],
  'open-exception': ['check-exception', 'human-review'],
};

export function createReviewAdvisor({
  enabled = false,
  fetchModel = fetch,
  timeoutMs = 6000,
} = {}) {
  // One outstanding call keeps a slow model from consuming concurrent request slots.
  let inFlight = false;
  return async function advise(result) {
    const candidates = Object.hasOwn(cases, result.findingCode) ? cases[result.findingCode] : null;
    if (!enabled || !candidates || result.sources.length !== 1) return { status: 'skipped' };
    // Distinguish simultaneous omissions without sending the original fields or task text.
    const missing = result.findingCode === 'missing-information' ? {
      training: result.details.includes('培训记录或版本缺失'),
      receiver: result.details.includes('接收人缺失'),
      checklist: result.details.some(detail => detail.startsWith('检查项未记录：')),
    } : undefined;
    const allowed = missing ? candidates.filter(id => ({
      'check-training': missing.training, 'check-receiver': missing.receiver,
      'check-list': missing.checklist, 'human-review': true,
    })[id]) : candidates;
    const describe = ids => ids.map(id => ({ id, text: actions[id] }));
    const fallback = reason => ({ status: 'fallback', reason, actions: describe(allowed) });
    if (inFlight) return fallback('busy');
    inFlight = true;
    try {
      const response = await fetchModel(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'error',
        body: JSON.stringify({
          model, temperature: 0, seed: 42, max_tokens: 64, stream: false,
          messages: [
            { role: 'system', content: '为人工复核选择最优先的动作。优先解决已识别的缺项或冲突，再做一般复核。只从候选中返回一个 ID，按 JSON 格式输出。' },
            { role: 'user', content: JSON.stringify({ finding: result.findingCode, missing, actions: describe(allowed) }) },
          ],
          response_format: {
            type: 'json_object',
            schema: {
              type: 'object', properties: { first: { type: 'string', enum: allowed } },
              required: ['first'], additionalProperties: false,
            },
          },
        }),
      });
      if (!response.ok) return fallback('unavailable');
      const completion = (await response.json()).choices?.[0];
      if (completion?.finish_reason !== 'stop') return fallback('invalid-output');
      let choice;
      try { choice = JSON.parse(completion.message?.content); } catch { return fallback('invalid-output'); }
      if (!choice || Object.keys(choice).length !== 1 || !allowed.includes(choice.first)) {
        return fallback('invalid-output');
      }
      return {
        status: 'model', model,
        actions: describe([choice.first, ...allowed.filter(id => id !== choice.first)]),
      };
    } catch (error) {
      return fallback(error.name === 'TimeoutError' ? 'timeout' : 'unavailable');
    } finally {
      inFlight = false;
    }
  };
}
