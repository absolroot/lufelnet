import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const names = json('data/es/wonder/skill-names.json');
const aliases = json('data/es/wonder/skill-aliases.json');
const { descriptions, personaSkills } = json('data/es/wonder/skill-descriptions.json');
const context = { window: {} };
vm.runInNewContext(read('data/kr/wonder/skills.js'), context);
const skills = context.window.personaSkillList;
const normalized = value => (value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}%]/gu, '');
function descriptionKey(text) {
  // Preserve rank values when normalizing punctuation and spacing in English sources.
  const numbers = (text || '').match(/\d+(?:\.\d+)?/g) || [];
  return JSON.stringify([normalized(text), numbers.map(Number)]);
}

// Spanish prose may reorder clauses or give one percentage for two effects.
// Rank sequences retain their internal order because the UI indexes them by level.
function mechanicsValues(text) {
  const percentages = new Set();
  const ranks = [];
  for (const [match] of text.matchAll(/\d+(?:[.,]\d+)?\s*%?(?:\s*\/\s*\d+(?:[.,]\d+)?\s*%?)*/g)) {
    const values = match.match(/\d+(?:[.,]\d+)?/g).map(value => Number(value.replace(',', '.')));
    if (values.length > 1) ranks.push(values.join('/'));
    if (match.includes('%')) values.forEach(value => percentages.add(value));
  }
  return { percentages: [...percentages].sort((a, b) => a - b), ranks: ranks.sort() };
}

function checkMechanics(reference, text, label) {
  if (reference?.trim()) assert.deepEqual(mechanicsValues(text), mechanicsValues(reference), 'Check Spanish percentages and ranks: ' + label);
}

const entries = new Map();
const byDescription = new Map();

for (const persona of Object.keys(json('_data/persona_es_names.json'))) {
  const direct = 'data/persona/' + persona + '.js';
  const file = fs.existsSync(path.join(root, direct)) ? direct : 'data/persona/nonorder/' + persona + '.js';
  const sandbox = { window: { personaFiles: {} } };
  vm.runInNewContext(read(file), sandbox);
  const sheet = sandbox.window.personaFiles[persona];
  for (const slot of ['uniqueSkill', 'innate_skill', 'passive_skill', 'highlight']) {
    for (const item of [].concat(sheet[slot] || [])) {
      if (!item.desc_es) continue;
      checkMechanics(sheet.mechanicsRegion === 'kr-cn' ? item.desc : item.desc_en || item.desc,
        item.desc_es, persona + ' / ' + slot + ' / ' + item.name);
      entries.set(JSON.stringify([persona, slot, item.name]), item);
      if (!item.desc_en?.trim()) continue;
      const key = descriptionKey(item.desc_en);
      if (!byDescription.has(key)) byDescription.set(key, []);
      byDescription.get(key).push(item);
    }
  }
}

function description(key, skill) {
  if (descriptions[key]) return descriptions[key];
  const source = personaSkills[key];
  if (source) {
    const item = entries.get(JSON.stringify([source.persona, source.slot, source.name]));
    if (!item) throw new Error('Missing Spanish Persona skill reference: ' + key);
    return item.desc_es;
  }
  if (skill.description_es) return skill.description_es;
  const matches = skill.description_en?.trim() ? byDescription.get(descriptionKey(skill.description_en)) || [] : [];
  const englishName = normalized(skill.name_en);
  const candidates = matches.filter(item => normalized(item.name) === normalized(key) ||
    (englishName && normalized(item.name_en) === englishName));
  const writings = new Set(candidates.map(item => item.desc_es));
  if (writings.size !== 1) throw new Error('Provide a Spanish description or explicit Persona skill reference: ' + key);
  return candidates[0].desc_es;
}

const keys = Object.keys(skills);
for (const key of [...Object.keys(names), ...Object.keys(aliases), ...Object.keys(descriptions), ...Object.keys(personaSkills)]) {
  if (!Object.hasOwn(skills, key)) throw new Error('Unknown Wonder skill: ' + key);
}
const rows = keys.map(key => {
  if (!names[key]) throw new Error('Missing Spanish Wonder skill name: ' + key);
  const skill = skills[key];
  const translated = description(key, skill);
  checkMechanics(skill.mechanicsRegion === 'kr-cn' ? skill.description : skill.description_en || skill.description,
    translated, 'Wonder / ' + key);
  // The base data predates the Spanish edition and already contains some translations.
  const row = [key, names[key] === skill.name_es ? null : names[key],
    translated === skill.description_es ? null : translated];
  if (aliases[key]) {
    if (!Array.isArray(aliases[key]) || aliases[key].some(alias => !alias || typeof alias !== 'string')) {
      throw new Error('Invalid Spanish Wonder skill aliases: ' + key);
    }
    row.push(aliases[key]);
  }
  return row;
});
const output = '// Generated by scripts/build/generate-spanish-wonder-skills.mjs.\n' +
  '((skills) => {\n  for (const [key, name_es, description_es, aliases_es] of ' + JSON.stringify(rows) +
  ') {\n    if (!skills[key]) continue;\n    if (name_es) skills[key].name_es = name_es;\n    if (description_es) skills[key].description_es = description_es;\n    if (aliases_es) skills[key].aliases_es = aliases_es;\n  }\n})(window.personaSkillList);\n';
const file = path.join(root, 'data/es/wonder/skills.js');
const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
if (process.argv.includes('--check')) {
  if (current !== output) throw new Error('Spanish Wonder skill data is stale. Run npm run wonder:es:generate.');
} else if (current !== output) {
  fs.writeFileSync(file, output, 'utf8');
}
console.log('Spanish Wonder skills: ' + rows.length);
