import { cp, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadConfig, createSnapshotReader, handoverConfigs } from './config.mjs';
import { evaluateProjectDemo, getDemoProduct } from './runtime.js';

const output = process.argv[2];
if (!output) throw new Error('Usage: node build-demo.mjs OUTPUT_DIRECTORY');
const config = await loadConfig();
const readSnapshot = createSnapshotReader(config);
const samples = await Promise.all(Array.from(handoverConfigs(config), async ([id, scope]) => {
  const snapshot = await readSnapshot(id);
  getDemoProduct(scope, snapshot);
  return {
    config: { project: { projectId: config.project.projectId }, access: scope.access, rules: config.rules, data: { fixturePath: scope.data.fixturePath } },
    snapshot,
  };
}));
const evaluation = await evaluateProjectDemo({ config: samples[0].config, readSnapshot: async () => samples[0].snapshot });
if (evaluation.passed !== evaluation.total) throw new Error('Public demo failed the rule checks');

const target = resolve(output);
await mkdir(target, { recursive: true });
for (const file of ['index.html', 'demo.js']) {
  await cp(new URL('../../作业3/demo/' + file, import.meta.url), resolve(target, file));
}
for (const file of ['runtime.js', 'objects.mjs', 'review-policy.mjs', 'style.css', 'icons.js', 'favicon.webp', 'handover-tray.webp', 'dossier.js', 'assembly-station.webp']) {
  await cp(new URL(file, import.meta.url), resolve(target, file));
}
await writeFile(resolve(target, 'sample.json'), JSON.stringify({ ...samples[0], samples }));
