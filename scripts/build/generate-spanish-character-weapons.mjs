import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const slugs = JSON.parse(read('_data/character_slugs.json'));
const rows = [];

for (const [character, { slug }] of Object.entries(slugs)) {
  const sheetPath = path.join('_data/character_es', slug + '.json');
  if (!fs.existsSync(sheetPath)) continue;
  const sheet = JSON.parse(read(sheetPath));
  const window = {};
  const file = path.join('data/characters', character, 'weapon.js');
  if (fs.existsSync(file)) vm.runInNewContext(read(file), { window }, { filename: file });
  for (const [slot, weapon] of Object.entries(sheet.weapon)) {
    const korean = window.WeaponData?.[character]?.[slot]?.name;
    const global = window.enCharacterWeaponData?.[character]?.[slot]?.name;
    const key = (sheet.mechanicsRegion === 'kr-cn' ? korean : global) || korean || weapon.name;
    assert(weapon.name, `Missing Spanish weapon name for ${character} ${slot}`);
    const row = [character, slot, key, weapon.name];
    if (weapon.namePatch) row.push(weapon.namePatch);
    rows.push(row);
  }
}

const output = 'i18n/pages/pull-tracker/weapon-names-es.js';
const content = `// Generated from _data/character_es by generate-spanish-character-weapons.mjs.
(() => {
  const rows = [
${rows.map(row => '    ' + JSON.stringify(row)).join(',\n')}
  ];
  const slots = Object.create(null);
  const names = Object.create(null);
  const patchNames = Object.create(null);
  function register(index, key, value) {
    if (!value) return;
    index[key] = Object.hasOwn(index, key) && index[key] !== value ? null : value;
  }
  for (const [owner, slot, source, name, patchName] of rows) {
    (slots[owner] ||= Object.create(null))[slot] = { name, patchName };
    register(names, source, name);
    register(patchNames, source, patchName);
  }
  window.LufelSpanishWeaponSlots = slots;
  window.LufelSpanishWeaponNames = names;
  window.LufelSpanishWeaponPatchNames = patchNames;
})();
`;
if (process.argv.includes('--check')) assert.equal(read(output), content, 'Regenerate ' + output);
else if (!fs.existsSync(output) || read(output) !== content) fs.writeFileSync(output, content);
console.log(`Spanish character weapons: ${rows.length} names, ${rows.filter(row => row.length === 5).length} alternate translations.`);
