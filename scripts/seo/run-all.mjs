#!/usr/bin/env node

import process from 'node:process';

const SCRIPT_TARGETS = [
  'home',
  'about',
  'article',
  'astrolabe',
  'velvet-trial',
  'character',
  'critical-calc',
  'defense-calc',
  'gallery',
  'inflation',
  'maps',
  'material-calc',
  'persona',
  'pay-calc',
  'pull-calc',
  'pull-tracker',
  'revelations',
  'revelation-setting',
  'share',
  'share-character',
  'schedule',
  'second-anniversary',
  'two-half-anniversary',
  'synergy',
  'tactic',
  'tactic-maker',
  'tier',
  'wonder-weapon'
];

function parseArgs(argv) {
  const args = new Set(argv.slice(2));
  for (const arg of args) {
    if (arg !== '--check') {
      console.error(`Unknown argument: ${arg}`);
      process.exit(1);
    }
  }
  return { check: args.has('--check') };
}

const { check } = parseArgs(process.argv);
const action = check ? 'check' : 'generate';

// The page generators read their own module-relative inputs and share the
// --check flag. Run them in order without starting npm for every target.
for (const target of SCRIPT_TARGETS) {
  console.log(`\n> seo:${target}:${action}`);
  if (target === 'character') await import('./sync-character-slugs.mjs');
  await import(`./generate-${target}-pages.mjs`);
}

console.log(`\nSEO ${action} finished for ${SCRIPT_TARGETS.length} targets.`);
