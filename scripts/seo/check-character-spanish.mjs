import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const runtime = fs.readFileSync(new URL('../../assets/js/character/spanish-detail.js', import.meta.url), 'utf8');

const resources = {
  skill: 'enCharacterSkillsData',
  weapon: 'enCharacterWeaponData',
  ritual: 'enCharacterRitualData',
  innate: 'innateData',
  review: 'characterReview',
  operation: 'operationData',
  party: 'recommendParty'
};

function rankSeries(text) {
  return text.normalize('NFKC').match(/\d+(?:\.\d+)?%?(?:\/\d+(?:\.\d+)?%?)+/g) || [];
}

function checkTranslation(source, translation, field, localizedReference) {
  for (const [key, value] of Object.entries(translation)) {
    const label = `${field}.${key}`;
    if (/\.weapon\.weapon\d+-\d+$/.test(field) && key === 'skill_name') {
      assert(typeof value === 'string' && value.trim(), `Missing Spanish weapon effect name: ${field}`);
      continue;
    }
    if (/\.weapon\.weapon\d+-\d+$/.test(field) && ['nameSource', 'nameOriginal', 'namePatch'].includes(key)) {
      assert(typeof translation.nameSource === 'string' && translation.nameSource.trim(), `Missing weapon name source: ${label}`);
      assert.equal(translation.nameOriginal, source.name, `Weapon source name mismatch: ${label}`);
      if (key === 'namePatch') assert(typeof value === 'string' && value.trim(), label);
      continue;
    }
    const sourceKey = localizedReference && Object.hasOwn(source, key + '_en') ? key + '_en' : key;
    assert(Object.hasOwn(source, sourceKey), `Unknown source field: ${label}`);
    if (typeof value === 'string') {
      assert.equal(typeof source[sourceKey], 'string', label);
      assert.deepEqual(rankSeries(value), rankSeries(source[sourceKey]), `Rank values changed: ${label}`);
    } else {
      checkTranslation(source[sourceKey], value, label, localizedReference);
    }
  }
}

export function checkCharacterSpanish(root, character, slug, translation) {
  const region = translation.mechanicsRegion ?? 'global';
  assert(['global', 'kr-cn'].includes(region), `${slug}: unknown mechanicsRegion ${region}`);
  const globals = vm.createContext({});
  globals.window = globals;
  vm.runInContext(runtime, globals);
  if (translation.battleEntryStats !== undefined) {
    const text = translation.battleEntryStats;
    assert(typeof text === 'string' && text.trim() && !/[가-힣]/.test(text), `${slug}: invalid battleEntryStats`);
    assert(!/<(?!\/?b>)/.test(text), `${slug}: unexpected markup in battleEntryStats`);
    const file = path.join(root, 'data', 'characters', character, 'setting.js');
    if (fs.existsSync(file)) {
      vm.runInContext(fs.readFileSync(file, 'utf8'), globals, { filename: file });
      const setting = globals.characterSetting?.[character];
      const reference = (region === 'global' && setting?.battle_plus_stats_en) || setting?.battle_plus_stats;
      if (reference && reference !== 'nan') {
        const numbers = value => (value.replace(/(\d),(?=\d)/g, '$1.').match(/\d+(?:\.\d+)?/g) || []).map(Number);
        assert.deepEqual(numbers(text), numbers(reference), `${slug}: battle entry stat values changed`);
      }
    }
  }
  for (const [resource, globalName] of Object.entries(resources)) {
    const localized = translation[resource];
    const required = ['skill', 'weapon', 'ritual'].includes(resource);
    if (!required && !localized) continue;
    assert(localized, `${slug}: missing ${resource} translations`);
    if (resource === 'review') {
      for (const [field, value] of Object.entries(localized)) {
        assert(['review', 'pros', 'cons'].includes(field), `${slug}: unknown Spanish review field ${field}`);
        assert(typeof value === 'string' || (field !== 'review' && Array.isArray(value) &&
          value.every(item => typeof item === 'string')), `${slug}: invalid review.${field}`);
      }
      continue;
    }
    // Rotation notes are editorial prose. Their number and wording can differ by language.
    if (resource === 'operation' && localized.note !== undefined) {
      assert(Array.isArray(localized.note) && localized.note.every(note => typeof note === 'string'),
        `${slug}: invalid Spanish rotation notes`);
    }
    const fields = resource === 'operation'
      ? Object.fromEntries(Object.entries(localized).filter(([key]) => key !== 'note'))
      : localized;
    if (!Object.keys(fields).length) continue;
    const file = path.join(root, 'data', 'characters', character, `${resource}.js`);
    vm.runInContext(fs.readFileSync(file, 'utf8'), globals, { filename: file });
    const source = required ? globals.getSpanishCharacterMechanics(character, resource, region)?.data : globals[globalName]?.[character];
    assert(source, `${slug}: no ${region} mechanics for ${resource}`);
    checkTranslation(source, fields, `${slug}.${resource}`, region === 'global' && !required);
    if (resource === 'skill' || resource === 'weapon') {
      for (const [slot, entry] of Object.entries(source)) {
        if (!entry?.description) continue;
        assert(localized[slot]?.description, `${slug}: missing ${resource}.${slot}.description`);
        if (resource === 'weapon' && entry.skill_name) {
          assert(localized[slot]?.skill_name, `${slug}: missing weapon effect name for ${slot}`);
        }
      }
    }
    if (resource === 'ritual') {
      for (const key of Object.keys(source).filter(key => /^r\d+_detail$/.test(key))) {
        assert(localized[key], `${slug}: missing ritual.${key}`);
      }
    }
  }
}
