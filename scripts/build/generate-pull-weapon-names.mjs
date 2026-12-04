import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const roster = { window: {} };
vm.runInNewContext(read('data/character_info.js'), roster);
const slugs = JSON.parse(read('_data/character_slugs.json'));
const fields = ['WeaponData', 'enCharacterWeaponData', 'jpCharacterWeaponData', 'cnCharacterWeaponData'];
const rows = [];
for (const owner of Object.keys(roster.window.characterData)) {
  const file = 'data/characters/' + owner + '/weapon.js';
  const window = {};
  if (fs.existsSync(file)) vm.runInNewContext(read(file), { window }, { filename: file });
  const sheets = fields.map(field => window[field]?.[owner] || {});
  const esFile = '_data/character_es/' + slugs[owner]?.slug + '.json';
  const spanish = fs.existsSync(esFile) ? JSON.parse(read(esFile)).weapon || {} : {};
  const slots = new Set([...sheets,spanish].flatMap(Object.keys).filter(key => /^weapon\d+-\d+$/.test(key)));
  for (const slot of slots) {
    const names = sheets.map(sheet => sheet[slot]?.name || null);
    if (!names.some(Boolean) && !spanish[slot]?.name) continue;
    const row = [owner, slot, ...names];
    if (sheets[0][slot]?.id != null) row.push(sheets[0][slot].id);
    rows.push(row);
  }
}

const file = 'data/pull-tracker-weapon-names.json';
const content = '[\n' + rows.map(row => '  ' + JSON.stringify(row)).join(',\n') + '\n]\n';
if (process.argv.includes('--check')) assert.equal(read(file), content, 'Regenerate ' + file);
else if (!fs.existsSync(file) || read(file) !== content) fs.writeFileSync(file, content);
console.log('Pull tracker weapon names: ' + rows.length + ' slots.');
