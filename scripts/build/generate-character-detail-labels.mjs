import fs from 'node:fs';
import vm from 'node:vm';

const read = file => fs.readFileSync(file, 'utf8');
const template = read('_includes/character-detail-body.html');
const keys = [...new Set(Array.from(template.matchAll(/{{\s*detail_labels\.(\w+)\s*\|/g), match => match[1]))].sort();
const languages = {};
for (const lang of ['kr', 'en', 'jp', 'cn', 'es']) {
  const window = {};
  for (const file of [`i18n/common/${lang}.js`, `i18n/pages/character/${lang}.js`]) {
    vm.runInNewContext(read(file), { window }, { filename: file });
  }
  const labels = window['I18N_PAGE_CHARACTER_' + lang.toUpperCase()];
  const common = window['I18N_COMMON_' + lang.toUpperCase()];
  languages[lang] = Object.fromEntries(keys.map(key => {
    const value = key === 'revelations' ? common.nav.revelations : labels[key];
    if (typeof value !== 'string' || !value.trim()) throw new Error(`Missing initial character label ${lang}.${key}`);
    return [key, value];
  }));
}

const output = '_data/character_detail_labels.json';
const content = JSON.stringify(languages, null, 2) + '\n';
if (!fs.existsSync(output) || read(output) !== content) {
  if (process.argv.includes('--check')) throw new Error('Character detail labels are out of date');
  fs.writeFileSync(output, content);
}
console.log(`Character detail: ${keys.length} initial labels in ${Object.keys(languages).length} languages.`);
