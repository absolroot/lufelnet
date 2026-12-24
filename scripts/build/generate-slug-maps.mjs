#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const PROJECT_ROOT = path.resolve(path.dirname(SCRIPT_PATH), '..', '..');
const CHARACTER_SLUGS_PATH = path.join(PROJECT_ROOT, '_data', 'character_slugs.json');
const WONDER_WEAPON_SLUGS_PATH = path.join(PROJECT_ROOT, '_data', 'wonder_weapon_slugs.json');
const PERSONA_SLUGS_PATH = path.join(PROJECT_ROOT, '_data', 'persona_slugs.json');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'assets', 'js', 'slug-maps.js');
const PERSONA_OUTPUT_PATH = path.join(PROJECT_ROOT, 'assets', 'js', 'persona-slug-map.js');

function writeIfChanged(targetPath, label, output, check) {
  const current = fs.existsSync(targetPath)
    ? fs.readFileSync(targetPath, 'utf8').replace(/\r\n?/g, '\n')
    : '';
  const changed = current !== output;
  if (check) {
    if (changed) throw new Error(`${label} is out of date`);
  } else if (changed) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, output, 'utf8');
  }
  return changed;
}

export function generateSlugMaps({ check = false } = {}) {
  const lines = [];

  if (fs.existsSync(CHARACTER_SLUGS_PATH)) {
    const characterSlugs = JSON.parse(fs.readFileSync(CHARACTER_SLUGS_PATH, 'utf8'));
    lines.push(`window.__CHARACTER_SLUG_MAP = ${JSON.stringify(characterSlugs)};`);
  }

  if (fs.existsSync(WONDER_WEAPON_SLUGS_PATH)) {
    const wonderWeaponSlugs = JSON.parse(fs.readFileSync(WONDER_WEAPON_SLUGS_PATH, 'utf8'));
    lines.push(`window.__WONDER_WEAPON_SLUG_MAP = ${JSON.stringify(wonderWeaponSlugs)};`);
  }

  const changedCore = writeIfChanged(OUTPUT_PATH, 'assets/js/slug-maps.js', `${lines.join('\n')}\n`, check);

  let changedPersona = false;
  if (fs.existsSync(PERSONA_SLUGS_PATH)) {
    const personaSlugs = JSON.parse(fs.readFileSync(PERSONA_SLUGS_PATH, 'utf8'));
    const personaOutput = `window.__PERSONA_SLUG_MAP = ${JSON.stringify(personaSlugs)};\n`;
    changedPersona = writeIfChanged(PERSONA_OUTPUT_PATH, 'assets/js/persona-slug-map.js', personaOutput, check);
  }

  return { changed: changedCore || changedPersona, outputPath: OUTPUT_PATH };
}

if (path.resolve(process.argv[1] || '') === SCRIPT_PATH) {
  const check = process.argv.includes('--check');
  try {
    const result = generateSlugMaps({ check });
    const action = check ? 'verified' : (result.changed ? 'updated' : 'unchanged');
    console.log(`Slug maps ${action}: assets/js/slug-maps.js, assets/js/persona-slug-map.js`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
