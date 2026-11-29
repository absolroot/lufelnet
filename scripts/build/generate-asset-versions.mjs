#!/usr/bin/env node

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { generateMapTileBounds } from './generate-map-tile-bounds.mjs';
import { generateHomeGuideIndex } from './generate-home-guide-index.mjs';

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const PROJECT_ROOT = path.resolve(path.dirname(SCRIPT_PATH), '..', '..');
const OUTPUT_PATH = path.join(PROJECT_ROOT, '_data', 'asset_versions.json');
const CHARACTER_INDEX_PATH = '/data/character-resource-hashes.json';
const CHARACTER_RESOURCES = ['setting', 'base_stats', 'review', 'operation', 'party', 'skill', 'ritual', 'weapon', 'innate'];
const HASH_LENGTH = 16;
const TEXT_EXTENSIONS = new Set(['.css', '.csv', '.js', '.json', '.md', '.mjs', '.txt']);

// These sets only define which files are discovered. Every output value is
// calculated from one file's own bytes; no shared/group hash is produced.
const ASSET_SETS = Object.freeze({
  styles: {
    roots: ['assets', 'apps'],
    extensions: new Set(['.css']),
    excludedPrefixes: ['apps/article-editor/', 'apps/patch-console/']
  },
  scripts: {
    roots: ['assets/js', 'apps', 'i18n'],
    extensions: new Set(['.js', '.mjs']),
    excludedPrefixes: ['apps/article-editor/', 'apps/patch-console/']
  },
  runtimeData: {
    roots: ['apps/home/js', 'apps/gallery', 'apps/guides/data', 'apps/velvet_trial/data'],
    extensions: new Set(['.json']),
    excludedPrefixes: ['apps/article-editor/', 'apps/patch-console/']
  },
  data: {
    roots: ['data'],
    extensions: null,
    excludedPrefixes: ['data/external/before/']
  }
});

function normalizePath(value) {
  return String(value || '').replace(/\\/g, '/');
}

function isExcluded(relativePath, excludedPrefixes) {
  return excludedPrefixes.some((prefix) => relativePath.startsWith(prefix));
}

function collectFiles(group) {
  const files = [];

  function visit(absolutePath) {
    const entries = fs.readdirSync(absolutePath, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name, 'en'));

    for (const entry of entries) {
      const childPath = path.join(absolutePath, entry.name);
      const relativePath = normalizePath(path.relative(PROJECT_ROOT, childPath));
      if (isExcluded(relativePath + (entry.isDirectory() ? '/' : ''), group.excludedPrefixes)) continue;
      if (entry.isDirectory()) {
        visit(childPath);
        continue;
      }
      if (!entry.isFile()) continue;
      if (group.extensions && !group.extensions.has(path.extname(entry.name).toLowerCase())) continue;
      files.push({ absolutePath: childPath, relativePath });
    }
  }

  for (const root of group.roots) {
    const absoluteRoot = path.join(PROJECT_ROOT, root);
    if (fs.existsSync(absoluteRoot)) visit(absoluteRoot);
  }

  return files.sort((a, b) => a.relativePath.localeCompare(b.relativePath, 'en'));
}

function hashFile(file) {
  const bytes = fs.readFileSync(file.absolutePath);
  const content = TEXT_EXTENSIONS.has(path.extname(file.relativePath).toLowerCase())
    ? Buffer.from(bytes.toString('utf8').replace(/\r\n?/g, '\n'), 'utf8')
    : bytes;
  return crypto.createHash('sha256')
    .update(content)
    .digest('hex')
    .slice(0, HASH_LENGTH);
}

function buildManifest(check) {
  const filesByPath = new Map();
  for (const assetSet of Object.values(ASSET_SETS)) {
    for (const file of collectFiles(assetSet)) {
      filesByPath.set(file.relativePath, file);
    }
  }

  const serviceWorkerPath = path.join(PROJECT_ROOT, 'sw.js');
  filesByPath.set('sw.js', {
    absolutePath: serviceWorkerPath,
    relativePath: 'sw.js'
  });

  const files = {};
  for (const relativePath of [...filesByPath.keys()].sort((a, b) => a.localeCompare(b, 'en'))) {
    if ('/' + relativePath === CHARACTER_INDEX_PATH) continue;
    files[`/${relativePath}`] = hashFile(filesByPath.get(relativePath));
  }

  const slugs = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, '_data/character_slugs.json'), 'utf8'));
  const characterIndex = {};
  for (const name of Object.keys(slugs)) {
    const resources = {};
    for (const resource of CHARACTER_RESOURCES) {
      const hash = files[`/data/characters/${name}/${resource}.js`];
      if (hash) resources[resource] = hash;
    }
    characterIndex[name] = resources;
  }
  const indexPath = path.join(PROJECT_ROOT, CHARACTER_INDEX_PATH.slice(1));
  const indexOutput = JSON.stringify(characterIndex) + '\n';
  const current = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8').replace(/\r\n?/g, '\n') : '';
  if (current !== indexOutput) {
    if (check) throw new Error(`${CHARACTER_INDEX_PATH} is out of date`);
    fs.writeFileSync(indexPath, indexOutput, 'utf8');
  }
  files[CHARACTER_INDEX_PATH] = hashFile({ absolutePath: indexPath, relativePath: CHARACTER_INDEX_PATH });
  return { schema: 1, files };
}

export function generateAssetVersions({ check = false } = {}) {
  generateMapTileBounds({ check });
  generateHomeGuideIndex({ check });
  const manifest = buildManifest(check);
  const output = `${JSON.stringify(manifest, null, 2)}\n`;
  const current = fs.existsSync(OUTPUT_PATH) ? fs.readFileSync(OUTPUT_PATH, 'utf8') : '';
  const changed = current !== output;

  if (check) {
    if (changed) {
      throw new Error(`${normalizePath(path.relative(PROJECT_ROOT, OUTPUT_PATH))} is out of date`);
    }
  } else if (changed) {
    fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
    fs.writeFileSync(OUTPUT_PATH, output, 'utf8');
  }

  return { changed, manifest, outputPath: OUTPUT_PATH };
}

function runCli() {
  const check = process.argv.includes('--check');
  try {
    const result = generateAssetVersions({ check });
    const action = check ? 'verified' : (result.changed ? 'updated' : 'unchanged');
    console.log(`Asset versions ${action}: ${Object.keys(result.manifest.files).length} files`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (path.resolve(process.argv[1] || '') === SCRIPT_PATH) {
  runCli();
}
