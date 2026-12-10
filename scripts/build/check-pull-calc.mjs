import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

function run(...args) {
    const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
}

const sources = ['apps/schedule/data.js'];
for (const directory of ['apps/pull-calc', 'i18n/pages/pull-calc']) {
    for (const file of readdirSync(new URL(`../../${directory}/`, import.meta.url))) {
        if (file.endsWith('.js')) sources.push(`${directory}/${file}`);
    }
}
for (const file of sources) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url));
    if (source.subarray(0, 3).toString('hex') === 'efbbbf') throw new Error(`${file} contains a UTF-8 BOM`);
    new TextDecoder('utf-8', { fatal: true }).decode(source);
    run('--check', file);
}
console.log(`PASS: syntax and UTF-8 for ${sources.length} JavaScript files`);

run('scripts/build/test-pull-calc-weapon-banners.mjs');
run('--experimental-vm-modules', 'scripts/build/test-reported-planner-tactic-feedback.mjs');
run('--test', 'scripts/build/test-pull-calc-schedule.mjs');
