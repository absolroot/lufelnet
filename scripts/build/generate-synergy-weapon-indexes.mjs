import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const read = file => fs.readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file).replace(/^\uFEFF/, ''));
const root = 'apps/synergy/friends';
const locales = {};
for (const lang of ['kr', 'en', 'jp', 'cn']) {
  const entries = {};
  for (const file of fs.readdirSync(path.join(root, lang)).sort()) {
    if (!file.endsWith('.json')) continue;
    const record = json(path.join(root, lang, file));
    const data = record.data || record;
    entries[path.basename(file, '.json')] = { name: data.name || '', time: data.time || '' };
  }
  locales[lang] = entries;
}

const roster = {};
vm.runInNewContext(read('data/character_info.js'), { window: roster });
const weapons = {};
for (const name of [...roster.characterList.mainParty, ...roster.characterList.supportParty]) {
  const base = path.join('data/characters', name, 'party');
  const window = { recommendParty: {} };
  if (fs.existsSync(base + '.js')) vm.runInNewContext(read(base + '.js'), { window });
  const config = window.recommendParty[name] || (fs.existsSync(base + '.json') && json(base + '.json'));
  const names = config?.weapon?.filter(weapon => typeof weapon === 'string' && weapon.trim());
  if (names?.length) weapons[name] = names;
}
for (const [name, entries] of Object.entries({ synergy_tabs: locales, wonder_weapon_recommendations: weapons })) {
  const file = '_data/' + name + '.json';
  const content = JSON.stringify(entries, null, 2) + '\n';
  if (!fs.existsSync(file) || read(file) !== content) fs.writeFileSync(file, content);
}
