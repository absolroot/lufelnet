#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUTPUT = path.join(ROOT, 'data', 'persona', 'index.js');
const LEGACY_SEARCH_OUTPUT = path.join(ROOT, 'data', 'persona', 'search.json');
const SEARCH_LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const lists = [
  { file: path.join(ROOT, 'data', 'persona', 'order.js'), directory: 'data/persona' },
  { file: path.join(ROOT, 'data', 'persona', 'nonorder.js'), directory: 'data/persona/nonorder' }
];

const SKILL_FIELDS_BY_LANG = {
  kr: ['name', 'desc'],
  en: ['name_en', 'desc_en'],
  jp: ['name_jp', 'desc_jp'],
  cn: ['name_cn', 'desc_cn'],
  es: ['name_es', 'desc_es', 'name_en', 'desc_en']
};

function runFile(file, sandbox) {
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { timeout: 5000 });
}

function getRecommendedSkillTerms(lang, skillName, info) {
  if (lang === 'kr') {
    return [skillName, info.description];
  }
  if (lang === 'es') {
    // Keep skillName key so Spanish clients expand name_es/description_es/aliases_es via window.personaSkillList.
    return [skillName, info.name_es, info.description_es, info.name_en, info.description_en];
  }
  const nameField = `name_${lang}`;
  const descField = `description_${lang}`;
  return [info[nameField] || skillName, info[descField] || info.description];
}

function buildIndex() {
  const skillSandbox = { window: {} };
  runFile(path.join(ROOT, 'data', 'kr', 'wonder', 'skills.js'), skillSandbox);
  const recommendedSkills = skillSandbox.window.personaSkillList;
  const spanishSkillSandbox = { window: { personaSkillList: Object.fromEntries(
    Object.entries(recommendedSkills).map(([key, { description_es }]) => [key, { description_es }])
  ) } };
  runFile(path.join(ROOT, 'data', 'es', 'wonder', 'skills.js'), spanishSkillSandbox);
  const spanishSkills = spanishSkillSandbox.window.personaSkillList;

  const index = {};
  const searchByLang = Object.fromEntries(
    SEARCH_LANGS.map((lang) => [lang, { strings: new Map(), skillsByPersona: {} }])
  );

  for (const list of lists) {
    const sandbox = { window: {} };
    runFile(list.file, sandbox);
    const names = sandbox.window.personaOrder || sandbox.window.personaNonOrder || [];
    for (const name of names) {
      const file = path.join(ROOT, list.directory, `${name}.js`);
      if (!fs.existsSync(file)) throw new Error(`Missing persona data file: ${file}`);
      const personaSandbox = { window: { personaFiles: {} } };
      runFile(file, personaSandbox);
      const persona = personaSandbox.window.personaFiles[name];
      if (!persona || typeof persona !== 'object') throw new Error(`Invalid persona data: ${file}`);

      const skillFields = ['uniqueSkill', 'highlight', 'innate_skill', 'passive_skill'];
      const skills = skillFields.flatMap(field => {
        const value = persona[field];
        return Array.isArray(value) ? value : (value && typeof value === 'object' ? [value] : []);
      });

      const recommendList = persona.recommendSkill || [];
      for (const skill of recommendList) {
        if (persona.name_es && skill.name && !spanishSkills[skill.name]?.description_es) {
          throw new Error(`Missing Spanish recommended skill ${skill.name} for ${name}`);
        }
      }

      for (const lang of SEARCH_LANGS) {
        const bucket = searchByLang[lang];
        const fields = SKILL_FIELDS_BY_LANG[lang];
        const skillTerms = skills.flatMap((skill) => {
          const vals = fields.map((field) => skill[field]).filter((v) => typeof v === 'string' && v.trim());
          if (vals.length > 0) return vals;
          // Fallback to Korean name/desc if localized fields are missing for this skill
          return [skill.name, skill.desc];
        });
        const recTerms = recommendList.flatMap((skill) => {
          const info = recommendedSkills[skill.name] || {};
          return getRecommendedSkillTerms(lang, skill.name, info);
        });
        const seen = new Set();
        const ids = [];
        for (const value of [...skillTerms, ...recTerms]) {
          if (typeof value !== 'string' || !value.trim()) continue;
          if (!bucket.strings.has(value)) bucket.strings.set(value, bucket.strings.size);
          const id = bucket.strings.get(value);
          if (!seen.has(id)) {
            seen.add(id);
            ids.push(id);
          }
        }
        bucket.skillsByPersona[name] = ids;
      }

      index[name] = {
        name: persona.name || name,
        name_en: persona.name_en || '',
        name_jp: persona.name_jp || '',
        name_cn: persona.name_cn || '',
        element: persona.element || '',
        position: persona.position || '',
        star: persona.star || '',
        grade: persona.grade || '',
        event: persona.event || '',
        wild_emblem_rainbow: !!persona.wild_emblem_rainbow,
        tier: persona.tier || '',
        __path: list.directory,
        __hash: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 16)
      };
    }
  }

  const searches = Object.fromEntries(
    SEARCH_LANGS.map((lang) => [
      lang,
      { strings: [...searchByLang[lang].strings.keys()], skillsByPersona: searchByLang[lang].skillsByPersona }
    ])
  );
  return { index, searches };
}

const check = process.argv.includes('--check');
const { index, searches } = buildIndex();
const targets = [
  [OUTPUT, `window.personaIndex = ${JSON.stringify(index, null, 2)};\n`],
  ...SEARCH_LANGS.map((lang) => [
    path.join(ROOT, 'data', 'persona', `search-${lang}.json`),
    JSON.stringify(searches[lang]) + '\n'
  ])
];

for (const [file, output] of targets) {
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
  if (check && current !== output) throw new Error(`${path.relative(ROOT, file)} is out of date. Run npm run persona:index:generate`);
  if (!check && current !== output) fs.writeFileSync(file, output, 'utf8');
}

if (!check && fs.existsSync(LEGACY_SEARCH_OUTPUT)) {
  fs.unlinkSync(LEGACY_SEARCH_OUTPUT);
}
