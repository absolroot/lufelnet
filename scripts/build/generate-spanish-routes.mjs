#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const PROJECT_ROOT = path.resolve(path.dirname(SCRIPT_PATH), '..', '..');
const OUTPUT_PATH = path.join(PROJECT_ROOT, '_data', 'spanish_routes.json');

const SKIP_DIRS = new Set([
  '_site',
  'node_modules',
  '.git',
  'vendor',
  '_private',
  '.jekyll-cache',
  'assets',
  'data',
  'scripts',
  'i18n',
  'sitemaps',
  'social-preview',
  'config_db',
  'supabase'
]);

const SKIP_REL_DIRS = new Set([
  'apps/patch-console',
  'apps/article-editor'
]);

function readFrontMatter(filePath) {
  const fd = fs.openSync(filePath, 'r');
  let head;
  try {
    const buf = Buffer.alloc(4096);
    const bytesRead = fs.readSync(fd, buf, 0, 4096, 0);
    head = buf.toString('utf8', 0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }

  if (!head.startsWith('---')) return null;

  let match = head.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    const full = fs.readFileSync(filePath, 'utf8');
    match = full.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  }
  if (!match) return null;

  try {
    return YAML.parse(match[1]);
  } catch {
    return null;
  }
}

function collectSpanishPages() {
  const pages = [];

  function walk(dir, rel) {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name, 'en'));

    for (const entry of entries) {
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      const childPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        if (
          SKIP_DIRS.has(entry.name) ||
          entry.name.startsWith('_') ||
          entry.name.startsWith('.') ||
          SKIP_REL_DIRS.has(childRel)
        ) {
          continue;
        }
        walk(childPath, childRel);
      } else if (entry.isFile() && /\.(html|md)$/i.test(entry.name)) {
        const fm = readFrontMatter(childPath);
        if (!fm || fm.language !== 'es') continue;
        const url = typeof fm.permalink === 'string' && fm.permalink.length > 0
          ? fm.permalink
          : `/${childRel.replace(/index\.html$/i, '')}`;
        pages.push({ url, fm });
      }
    }
  }

  walk(PROJECT_ROOT, '');
  pages.sort((a, b) => a.url.localeCompare(b.url, 'en'));
  return pages;
}

export function generateSpanishRoutes({ check = false } = {}) {
  const pages = collectSpanishPages();

  const urls = {};
  const navRoutes = {};
  const personaKrNameSet = new Set();
  const characterUrls = {};

  for (const { url, fm } of pages) {
    urls[url] = true;

    if (fm.spanish_nav) {
      const esPath = url.replace('/es', '');
      navRoutes[esPath] = url;
      const altEn = fm.alternate_urls && typeof fm.alternate_urls === 'object' ? fm.alternate_urls.en : null;
      if (typeof altEn === 'string' && altEn.length > 0) {
        const enAlias = altEn.replace('/en', '');
        if (enAlias !== esPath) {
          navRoutes[enAlias] = url;
        }
      }
    }

    if (typeof fm.persona_kr_name === 'string' && fm.persona_kr_name.length > 0) {
      personaKrNameSet.add(fm.persona_kr_name);
    }

    if (typeof fm.character_kr_name === 'string' && fm.character_kr_name.length > 0) {
      characterUrls[fm.character_kr_name] = url;
    }
  }

  const sortObject = (obj) => Object.fromEntries(
    Object.keys(obj)
      .sort((a, b) => a.localeCompare(b, 'en'))
      .map((key) => [key, obj[key]])
  );

  const data = {
    urls: sortObject(urls),
    nav_routes: sortObject(navRoutes),
    persona_kr_names: [...personaKrNameSet].sort((a, b) => a.localeCompare(b, 'ko')),
    character_urls: sortObject(characterUrls)
  };

  const output = `${JSON.stringify(data, null, 2)}\n`;
  const current = fs.existsSync(OUTPUT_PATH)
    ? fs.readFileSync(OUTPUT_PATH, 'utf8').replace(/\r\n?/g, '\n')
    : '';
  const changed = current !== output;

  if (check) {
    if (changed) {
      throw new Error('_data/spanish_routes.json is out of date');
    }
  } else if (changed) {
    fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
    fs.writeFileSync(OUTPUT_PATH, output, 'utf8');
  }

  return { changed, count: pages.length, outputPath: OUTPUT_PATH };
}

if (path.resolve(process.argv[1] || '') === SCRIPT_PATH) {
  const check = process.argv.includes('--check');
  try {
    const result = generateSpanishRoutes({ check });
    const action = check ? 'verified' : (result.changed ? 'updated' : 'unchanged');
    console.log(`Spanish routes ${action}: ${result.count} pages`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
