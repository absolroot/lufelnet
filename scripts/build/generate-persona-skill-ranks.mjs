import fs from 'node:fs';
import path from 'node:path';
import ranks from '../../apps/persona/persona-skill-ranks.js';

function collectExtensions(skill) {
  if (skill?.level !== '6/7/8/9/10') return {};
  const entries = new Map();
  for (const series of ranks.readSeries(skill.desc)) {
    if (series.values.length !== 5) continue;
    const tail = series.values.slice(3);
    const previous = entries.get(series.key);
    entries.set(series.key, previous === undefined || previous?.join('/') === tail.join('/') ? tail : null);
  }
  return Object.fromEntries([...entries].filter(([, tail]) => tail));
}

export function writePersonaSkillRanks(sourceRoot, destination, regions) {
  for (const region of regions.filter(region => ['kr', 'en', 'jp', 'cn'].includes(region))) {
    const source = path.join(sourceRoot, region);
    const personas = {};
    const skills = new Map();
    for (const file of fs.readdirSync(source).filter(name => /^\d+\.json$/.test(name)).sort()) {
      const payload = JSON.parse(fs.readFileSync(path.join(source, file), 'utf8'));
      const persona = payload.data || payload;
      if (!/\p{L}/u.test(persona.name || '') || !persona.fixed_skill) continue;
      if (persona.fixed_skill.level !== '6/7/8/9/10' && persona.showtime_skill?.level !== '6/7/8/9/10') continue;
      const id = path.basename(file, '.json');
      personas[id] = {
        fixed: collectExtensions(persona.fixed_skill),
        highlight: collectExtensions(persona.showtime_skill)
      };
      for (const skill of persona.innate_skill || []) {
        const name = ranks.skillKey(skill.name);
        if (!name) continue;
        if (!skills.has(name)) skills.set(name, new Map());
        const series = skills.get(name);
        for (const [key, tail] of Object.entries(collectExtensions(skill))) {
          const previous = series.get(key);
          series.set(key, previous === undefined || previous?.join('/') === tail.join('/') ? tail : null);
        }
      }
    }
    const output = path.join(destination, region + '.json');
    const existing = fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : null;
    const existingIds = existing ? Object.keys(JSON.parse(existing).personas) : [];
    const missing = existingIds.filter(id => !Object.hasOwn(personas, id));
    // An ID-limited fetch may leave the surrounding raw cache on the old rank format.
    if (missing.length) {
      console.warn(`Persona skill ranks [${region}]: kept previous snapshot; ${missing.length} cached profiles lack the expanded rank data`);
      continue;
    }
    if (!Object.keys(personas).length) continue;
    const commonSkills = Object.fromEntries([...skills].flatMap(([name, series]) => {
      const entries = [...series].filter(([, tail]) => tail);
      return entries.length ? [[name, Object.fromEntries(entries)]] : [];
    }));
    fs.mkdirSync(destination, { recursive: true });
    const lines = entries => Object.entries(entries).map(([key, value]) => `    ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n');
    const content = `{\n  "personas": {\n${lines(personas)}\n  },\n  "skills": {\n${lines(commonSkills)}\n  }\n}\n`;
    if (existing?.replace(/\r\n/g, '\n') !== content) {
      fs.writeFileSync(output, content, 'utf8');
    }
    console.log(`Persona skill ranks [${region}]: ${Object.keys(personas).length} profiles, ${Object.keys(commonSkills).length} shared skills`);
  }
}
