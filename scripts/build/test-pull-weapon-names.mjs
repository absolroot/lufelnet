import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const url = '/data/pull-tracker-weapon-names.json?h=test';
const rows = [
  ['existing', 'weapon4-1', '한국어', 'English', null, null, 24],
  ['spanish-only', 'weapon5-1', null, null, null, null],
];
const detail = { name: '한국어', effect: 'full record' };
const window = { WeaponData: { existing: { 'weapon4-1': detail } } };
const warnings = [];
let requests = 0;
vm.runInNewContext(fs.readFileSync(new URL('../../apps/pull-tracker/js/weapon-names.js', import.meta.url), 'utf8'), {
  document: { currentScript: { dataset: { index: url } } },
  window,
  console: { warn: (...args) => warnings.push(args) },
  fetch: async request => {
    assert.equal(request, url);
    requests++;
    return requests === 1 ? { ok: false, status: 503 } : { ok: true, json: async () => rows };
  },
});
await window.loadPullTrackerWeaponNames();
assert.equal(warnings.length, 1);
const retry = window.loadPullTrackerWeaponNames();
assert.equal(window.loadPullTrackerWeaponNames(), retry);
await retry;
await window.loadPullTrackerWeaponNames();
assert.equal(requests, 2);
assert.equal(window.WeaponData.existing['weapon4-1'], detail);
assert.equal(detail.id, 24);
assert.equal(window.WeaponData['spanish-only']['weapon5-1'].name, '');
assert.equal(window.enCharacterWeaponData['spanish-only'], undefined);
assert.equal(window.jpCharacterWeaponData.existing, undefined);
assert.equal(window.enCharacterWeaponData.existing['weapon4-1'].name, 'English');
console.log('Pull Tracker weapon index passed retry, concurrent reads and Spanish-only slot checks.');
