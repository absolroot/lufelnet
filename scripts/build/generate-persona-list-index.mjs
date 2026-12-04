#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUTPUT = path.join(ROOT, 'data', 'persona', 'index.js');
const SEARCH_OUTPUT = path.join(ROOT, 'data', 'persona', 'search.json');
const lists = [
  { file: path.join(ROOT, 'data', 'persona', 'order.js'), directory: 'data/persona' },
  { file: path.join(ROOT, 'data', 'persona', 'nonorder.js'), directory: 'data/persona/nonorder' }
];

function runFile(file, sandbox) {
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { timeout: 5000 });
}

function buildIndex() {
  const skillSandbox = { window: {} };
  runFile(path.join(ROOT, 'data', 'kr', 'wonder', 'skills.js'), skillSandbox);
  const recommendedSkills = skillSandbox.window.personaSkillList;
  // The shared index keeps its existing search terms. Spanish clients expand the
  // stable skill keys through their locale overlay without shipping it to other locales.
  const spanishSkillSandbox = { window: { personaSkillList: Object.fromEntries(
    Object.entries(recommendedSkills).map(([key, { description_es }]) => [key, { description_es }])
  ) } };
  runFile(path.join(ROOT, 'data', 'es', 'wonder', 'skills.js'), spanishSkillSandbox);
  const spanishSkills = spanishSkillSandbox.window.personaSkillList;
  const index = {};
  const strings = new Map();
  const skillsByPersona = {};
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
      const searchableFields = ['name', 'name_en', 'name_es', 'name_jp', 'name_cn', 'desc', 'desc_en', 'desc_es', 'desc_jp', 'desc_cn'];
      const skills = skillFields.flatMap(field => {
        const value = persona[field];
        return Array.isArray(value) ? value : (value && typeof value === 'object' ? [value] : []);
      });
      const recommendations = (persona.recommendSkill || []).flatMap(skill => {
        const info = recommendedSkills[skill.name] || {};
        if (persona.name_es && skill.name && !spanishSkills[skill.name]?.description_es) {
          throw new Error(`Missing Spanish recommended skill ${skill.name} for ${name}`);
        }
        return [skill.name, ...['name_en', 'name_es', 'name_jp', 'name_cn', 'description', 'description_en', 'description_es', 'description_jp', 'description_cn'].map(field => info[field])];
      });
      skillsByPersona[name] = [...skills.flatMap(skill => searchableFields.map(field => skill[field])), ...recommendations]
        .filter(value => typeof value === 'string' && value.trim())
        .map(value => {
          if (!strings.has(value)) strings.set(value, strings.size);
          return strings.get(value);
        });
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
  return { index, search: { strings: [...strings.keys()], skillsByPersona } };
}

const check = process.argv.includes('--check');
const { index, search } = buildIndex();
for (const [file, output] of [
  [OUTPUT, `window.personaIndex = ${JSON.stringify(index, null, 2)};\n`],
  [SEARCH_OUTPUT, JSON.stringify(search) + '\n']
]) {
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
  if (check && current !== output) throw new Error(`${path.relative(ROOT, file)} is out of date. Run npm run persona:index:generate`);
  if (!check && current !== output) fs.writeFileSync(file, output, 'utf8');
}
