import { cp, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadConfig, createSnapshotReader } from './config.mjs';
import { evaluateProjectDemo } from './runtime.js';

const output = process.argv[2];
if (!output) throw new Error('Usage: node build-demo.mjs OUTPUT_DIRECTORY');
const config = await loadConfig();
const snapshot = await createSnapshotReader(config)();
const sampleConfig = { project: { projectId: config.project.projectId }, access: config.access, rules: config.rules, data: config.data };
const evaluation = await evaluateProjectDemo({ config: sampleConfig, readSnapshot: async () => snapshot });
if (evaluation.passed !== evaluation.total) throw new Error('Public demo failed the rule checks');

const target = resolve(output);
await mkdir(target, { recursive: true });
for (const file of ['index.html', 'demo.css', 'demo.js']) {
  await cp(new URL('../../作业3/demo/' + file, import.meta.url), resolve(target, file));
}
for (const file of ['runtime.js', 'objects.mjs', 'review-policy.mjs']) {
  await cp(new URL(file, import.meta.url), resolve(target, file));
}
await writeFile(resolve(target, 'sample.json'), JSON.stringify({ config: sampleConfig, snapshot }));
