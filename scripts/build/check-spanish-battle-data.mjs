import { buildCards } from './generate-spanish-revelations.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = file => fs.readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const natureSkills = json('data/es/nature-skills.json');
const seen = new Set();
const ranks = text => (text.match(/\d+(?:\.\d+)?%?(?:\s*\/\s*\d+(?:\.\d+)?%?)+/g) || [])
  .map(series => series.split('/').map(value => Number(value.trim().replace('%', ''))).join('/')).sort();

function checkText(text, label) {
  assert(typeof text === 'string' && text.trim() && !/\(EN\)|AAAAAA==|\[SkillTips_/.test(text), label);
}

for (const [locale, region] of [['en', 'global'], ['kr', 'kr-cn']]) {
  const source = json(`data/skills/nature_skill_${locale}.json`);
  const rows = source.data ?? (Array.isArray(source[0]) ? source[0] : source);
  for (const { innateType, skill } of rows) {
    if (![501, 502].includes(innateType)) continue;
    const id = String(skill.sn);
    const spanish = natureSkills[id];
    assert(spanish, 'Missing Spanish elemental Mindscape skill ' + id);
    seen.add(id);
    const text = { ...spanish, ...spanish.regions?.[region] };
    checkText(text.name, id);
    checkText(text.desc, id);
    assert.deepEqual(ranks(text.desc), ranks(skill.desc), `Check ${region} rank values for nature skill ${id}`);
  }
}
assert.deepEqual(new Set(Object.keys(natureSkills)), seen, 'Unknown Spanish nature skill ID');

const window = {};
vm.runInNewContext(read('data/kr/wonder/weapons.js'), { window });
// Spanish-only page keys must resolve even if that scope has no English bundle.
const localeWindow = {
  __LUFEL_SPANISH_PAGE__: {},
  location: { search: '' },
  I18N_PAGE_PREVIEW_ES: { menu: { notes: 'Notas' } }
};
vm.runInNewContext(read('i18n/service/i18n-service.js'), { window: localeWindow, document: {}, URLSearchParams });
const localeService = localeWindow.I18nService;
localeService._loadScript = async () => { throw new Error('Unexpected locale dependency'); };
assert.equal((await localeService.loadPageTranslations('preview', 'es')).menu.notes, 'Notas');

// Loading other editions first must not inject their text into the Spanish dictionary.
localeWindow.I18N_PAGE_LATE_EN = { menu: { label: 'English only' } };
localeService._loadScript = async () => {};
assert.equal((await localeService.loadPageTranslations('late', 'es')).menu, undefined);
localeWindow.I18N_PAGE_LATE_ES = { menu: { heading: 'Título' } };
const recovered = await localeService.loadPageTranslations('late', 'es');
assert.equal(recovered.menu.heading, 'Título');
assert.equal(recovered.menu.label, undefined);

// An unpublished global character can have a complete Spanish page using KR/CN mechanics.
const character = 'preview';
const original = { skill1: { name: '원본', sp: 12 } };
const preview = {
  __CHARACTER_DEFAULT: character,
  __CHARACTER_ES_TEXT: { mechanicsRegion: 'kr-cn', skill: { skill1: { name: 'Luz' } },
    operation: { note: ['Primero, activa la habilidad.'] } },
  characterSkillsData: { [character]: original }
};
vm.runInNewContext(read('assets/js/character/spanish-detail.js'), { window: preview });
assert.equal(preview.getSpanishCharacterResource(character, 'skill').skill1.sp, 12);
assert.equal(preview.getSpanishCharacterResource(character, 'skill').skill1.name, 'Luz');
assert.equal(original.skill1.name, '원본');
assert.equal(preview.getSpanishCharacterResource(character, 'operation').note[0], 'Primero, activa la habilidad.');
assert.equal(preview.getSpanishCharacterResource('different-character', 'skill'), null);
preview.enCharacterSkillsData = { [character]: { skill1: { sp: 24 } } };
delete preview.__CHARACTER_ES_TEXT.mechanicsRegion;
assert.equal(preview.getSpanishCharacterResource(character, 'skill').skill1.sp, 24);
preview.operationData = { [character]: { note_en: ['One', 'Two'] } };
assert.equal(preview.getSpanishCharacterResource(character, 'operation').note.length, 1);

// Each release group can validate its own mechanics even with one client missing.
delete preview.enCharacterSkillsData;
preview.jpCharacterSkillsData = { [character]: { skill1: { sp: 16 } } };
assert.equal(preview.getSpanishCharacterResource(character, 'skill').skill1.sp, 16);
assert.equal(preview.getSpanishCharacterMechanics(character, 'skill').locale, 'ja');
preview.__CHARACTER_ES_TEXT.mechanicsRegion = 'kr-cn';
delete preview.characterSkillsData;
preview.cnCharacterSkillsData = { [character]: { skill1: { sp: 28 } } };
assert.equal(preview.getSpanishCharacterResource(character, 'skill').skill1.sp, 28);
assert.equal(preview.getSpanishCharacterResource(character, 'skill').skill1.name, 'Luz');

const esOnlyCards = buildCards([], {
  main: { A: ['B'] }, sub_effects: { B: { type: [] } }, set_effects: { A: {} }
}, { A: { name: 'Alba', combos: { B: 'Aumenta el Ataque.' }, krCnPreviewCombos: ['B'] }, B: { name: 'Bruma', set2: 'Dos piezas.', set4: 'Cuatro piezas.' } }, { cn: { B: '雾' } });
assert.deepEqual(esOnlyCards.A.previewCombos, ['B']);
assert.deepEqual(esOnlyCards.B.aliases, { cn: '雾' });
assert(!esOnlyCards.B.types.includes('미출시'));

let engravings = 0;
for (const [weapon, text] of Object.entries(json('_data/wonder_weapon_es.json'))) {
  const source = window.matchWeapons[weapon];
  assert(source, 'Unknown Spanish Wonder weapon ' + weapon);
  const stamps = source.lightning_stamp || [];
  assert.deepEqual(Object.keys(text.stamps || {}).sort(), Array.from(stamps, stamp => String(stamp.item_id)).sort(),
    `Unexpected or missing Spanish engraving for ${weapon}`);
  for (const stamp of stamps) {
    assert(Number.isInteger(stamp.item_id), `Missing engraving item ID for ${weapon}`);
    const localized = text.stamps?.[stamp.item_id];
    assert(localized, `Missing Spanish engraving for ${weapon} / ${stamp.name_en}`);
    checkText(localized.name, stamp.name_en);
    checkText(localized.effect, stamp.name_en);
    assert.deepEqual(ranks(localized.effect), ranks(stamp.effect_en || stamp.effect), stamp.name_en);
    engravings++;
  }
}
console.log(`Spanish elemental Mindscape: ${seen.size} skills. Wonder weapons: ${engravings} engravings.`);
