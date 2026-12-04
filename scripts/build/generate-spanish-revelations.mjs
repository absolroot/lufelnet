import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

export function buildCards(editions, original, spanish, regionalAliases = {}) {
  const cards = {};
  for (const [key, text] of Object.entries(spanish)) {
    assert(text.name?.trim(), 'Missing Spanish card name for ' + key);
    const section = text.combos ? 'set_effects' : 'sub_effects';
    const native = original[section][key];
    assert(native, 'Unknown Revelation card ' + key);
    if (text.combos) {
      for (const sub of original.main[key]) {
        if (spanish[sub]) assert(text.combos[sub]?.trim(), 'Missing Spanish combination ' + key + ' / ' + sub);
      }
      for (const [sub, effect] of Object.entries(text.combos)) {
        assert(spanish[sub] && original.main[key].includes(sub) && effect.trim(), 'Invalid combination ' + key + ' / ' + sub);
      }
    } else {
      assert(text.set2?.trim() && text.set4?.trim(), 'Missing Spanish piece effects for ' + key);
    }
    const aliases = {};
    for (const [lang, mapping] of Object.entries(regionalAliases)) {
      if (mapping[key]) aliases[lang] = mapping[key];
    }
    let global;
    for (const { lang, mapping, data } of editions) {
      const alias = mapping[key];
      if (alias) {
        aliases[lang] = alias;
        global ??= data[section]?.[alias];
      }
    }
    const { krCnPreview, krCnPreviewCombos = [], ...display } = text;
    for (const sub of krCnPreviewCombos) {
      assert(text.combos?.[sub], 'Unknown KR/CN preview combination ' + key + ' / ' + sub);
    }
    const types = global?.type || [...new Set([...(native.type || []), ...(krCnPreview ? ['미출시'] : [])])];
    const previewCombos = krCnPreviewCombos.filter(sub =>
      !editions.some(({ mapping, data }) => data.set_effects?.[mapping[key]]?.[mapping[sub]]
        && !data.preview_combos?.[mapping[key]]?.includes(mapping[sub])));
    cards[key] = { ...display, aliases, types, ...(previewCombos.length ? { previewCombos } : {}) };
  }
  return cards;
}

// Serialized into the classic browser bundle alongside the compiled card records.
function attachCatalog(cards, exclusions) {
  const names = {}, subEffects = {}, setEffects = {};
  const catalog = { main: {}, sub: {}, sub_effects: {}, set_effects: {}, filter_exclusions: exclusions };
  for (const [key, card] of Object.entries(cards)) {
    const labels = [key, ...Object.values(card.aliases)];
    for (const label of labels) names[label] = card.name;
    if (card.combos) {
      catalog.main[key] = Object.keys(card.combos);
      const effects = Object.fromEntries(Object.entries(card.combos).map(([sub, text]) =>
        [sub, card.previewCombos?.includes(sub) ? text + ' (Avance de KR/CN)' : text]));
      catalog.set_effects[key] = { ...effects, type: card.types };
      setEffects[key] = effects;
      for (const [lang, alias] of Object.entries(card.aliases)) {
        const localized = setEffects[alias] ??= {};
        for (const sub of Object.keys(card.combos)) {
          localized[cards[sub].aliases[lang] || sub] = effects[sub];
        }
      }
    } else {
      const pieces = { set2: card.set2, set4: card.set4 };
      catalog.sub_effects[key] = { ...pieces, type: card.types };
      for (const label of labels) subEffects[label] = pieces;
      catalog.sub[key] = [];
    }
  }
  for (const [main, subs] of Object.entries(catalog.main)) {
    for (const sub of subs) catalog.sub[sub].push(main);
  }
  window.esRevelationText = {
    names, subEffects, setEffects, catalog, cards,
    formatValue(value) {
      return String(value ?? '').replace(/(\d)\.(?=\d)/g, '$1,').replace(/\s*%/g, '\u00a0%');
    }
  };
}

function main() {
  const original = vm.runInNewContext(read('data/kr/revelations/revelations.js') + '\nwindow.revelationData', { window: {} });
  const editions = ['en', 'jp'].flatMap(lang => {
    const file = 'data/' + lang + '/revelations/revelations.js';
    if (!fs.existsSync(file)) return [];
    const data = vm.runInNewContext(read(file) + '\n({mapping:mapping_' + lang + ',data:' + lang + 'RevelationData})', { window: {} });
    return [{ lang, ...data }];
  });
  const cnFile = 'data/cn/revelations/revelations.js';
  const regionalAliases = fs.existsSync(cnFile)
    ? { cn: vm.runInNewContext(read(cnFile) + '\nmapping_cn', { window: {} }) }
    : {};
  const cards = buildCards(editions, original, JSON.parse(read('_data/revelation_es.json')), regionalAliases);
  const file = 'data/es/revelations/revelations.js';
  const output = '// Generated from _data/revelation_es.json.\n(' + attachCatalog.toString() + ')(' +
    JSON.stringify(cards, null, 2) + ', ' + JSON.stringify(original.filter_exclusions) + ');\n';
  // Function#toString preserves the source file's line endings on Windows.
  const normalized = output.replace(/\r\n/g, '\n');
  if (process.argv.includes('--check')) assert.equal(read(file), normalized);
  else if (!fs.existsSync(file) || read(file) !== normalized) fs.writeFileSync(file, normalized);
  console.log('Spanish Revelations: ' + Object.keys(cards).length + ' independently keyed cards.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
