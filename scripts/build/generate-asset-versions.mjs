#!/usr/bin/env node

import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { generateMapTileBounds } from './generate-map-tile-bounds.mjs';
import { generateHomeGuideIndex } from './generate-home-guide-index.mjs';
import { generateSlugMaps } from './generate-slug-maps.mjs';
import { generateJsBundles } from './generate-js-bundles.mjs';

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
    roots: ['apps/home/js', 'apps/gallery', 'apps/guides/data', 'apps/synergy/friends', 'apps/velvet_trial/data'],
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

  function visit(absolutePath, relativeDir) {
    const entries = fs.readdirSync(absolutePath, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name, 'en'));

    for (const entry of entries) {
      const relativePath = relativeDir + '/' + normalizePath(entry.name);
      if (entry.isDirectory()) {
        if (!isExcluded(relativePath + '/', group.excludedPrefixes)) {
          visit(path.join(absolutePath, entry.name), relativePath);
        }
        continue;
      }
      if (!entry.isFile()) continue;
      if (group.extensions && !group.extensions.has(path.extname(entry.name).toLowerCase())) continue;
      if (!isExcluded(relativePath, group.excludedPrefixes)) {
        files.push({ absolutePath: path.join(absolutePath, entry.name), relativePath });
      }
    }
  }

  for (const root of group.roots) {
    const absoluteRoot = path.join(PROJECT_ROOT, root);
    if (fs.existsSync(absoluteRoot)) visit(absoluteRoot, root);
  }

  return files;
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

  for (const relativePath of ['sw.js', 'apps/maps/maps_list.json']) {
    filesByPath.set(relativePath, { absolutePath: path.join(PROJECT_ROOT, relativePath), relativePath });
  }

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

// The authoring checkout may also contain ignored preview assets. On a clean
// PR checkout, verify every public entry and reject deleted public paths.
function publicManifest(current, files) {
  const saved = JSON.parse(current);
  const missing = Object.keys(saved.files).filter(key => !Object.hasOwn(files, key));
  if (missing.length === 0) return current;
  const result = spawnSync('git', ['check-ignore', '-z', '--stdin'], {
    cwd: PROJECT_ROOT,
    input: missing.map(key => key.slice(1) + '\0').join(''),
    encoding: 'utf8'
  });
  if (result.status !== 0) return current;
  for (const ignored of result.stdout.split('\0').filter(Boolean)) {
    if (!fs.existsSync(path.join(PROJECT_ROOT, ignored))) delete saved.files['/' + ignored];
  }
  return JSON.stringify(saved, null, 2) + '\n';
}

export function generateAssetVersions({ check = false, publicOnly = false } = {}) {
  generateMapTileBounds({ check });
  generateHomeGuideIndex({ check });
  generateSlugMaps({ check });
  generateJsBundles({ check });
  return generateAssetManifest({ check, publicOnly });
}

export function generateAssetManifest({ check = false, publicOnly = false } = {}) {
  const manifest = buildManifest(check);
  const output = `${JSON.stringify(manifest, null, 2)}\n`;
  const current = fs.existsSync(OUTPUT_PATH) ? fs.readFileSync(OUTPUT_PATH, 'utf8').replace(/\r\n/g, '\n') : '';
  const compared = check && publicOnly && current ? publicManifest(current, manifest.files) : current;
  const changed = compared !== output;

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
    const result = generateAssetVersions({ check, publicOnly: process.argv.includes('--public') });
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
