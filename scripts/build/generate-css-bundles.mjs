#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const PROJECT_ROOT = path.resolve(path.dirname(SCRIPT_PATH), '..', '..');

export const CSS_BUNDLES = Object.freeze([
  {
    output: 'assets/css/default/bundle-base.min.css',
    sources: [
      'assets/css/default/common.css',
      'assets/css/default/allowlist-guide.css',
      'assets/css/default/nav.css',
      'assets/css/default/version-update.css'
    ]
  },
  {
    output: 'assets/css/default/bundle-ui.min.css',
    sources: [
      'assets/css/default/character-tile.css',
      'assets/css/default/search-field.css',
      'assets/css/default/select.css',
      'assets/css/default/section-card.css',
      'assets/css/default/spoiler-checkbox.css',
      'assets/css/default/toolbar-action.css',
      'assets/css/page-entrance.css'
    ]
  },
  {
    output: 'assets/css/bundle-character-detail.min.css',
    sources: [
      'assets/css/cha_detail.css',
      'assets/css/cha_detail_img.css',
      'assets/css/tactic-posts.css',
      'assets/css/tactic-share.css'
    ]
  },
  {
    output: 'apps/tactic-maker/bundle-tactic-maker.min.css',
    sources: [
      'apps/tactic-maker/tactic-maker.css',
      'apps/tactic-maker/tactic-board.css'
    ]
  },
  {
    output: 'apps/revelation-setting/revelation-setting.min.css',
    sources: [
      'apps/revelation-setting/revelation-setting.css'
    ]
  }
]);

/**
 * Conservative, spec-safe CSS minifier:
 * - Preserves strings ('...', "...") and url(...) verbatim.
 * - Strips /* ... *\/ comments.
 * - Preserves whitespace around + and - inside calc()/min()/max()/clamp() and
 *   never removes whitespace before ':' so descendant pseudo-classes (e.g. "a :hover") stay intact.
 */
export function minifyCss(source) {
  const input = String(source || '').replace(/\r\n?/g, '\n');
  let out = '';
  let i = 0;
  const len = input.length;
  let pendingSpace = false;

  const isSpace = (ch) => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\f' || ch === '\r';
  const noSpaceBefore = new Set(['{', '}', ';', ',', ')', '>']);
  const noSpaceAfter = new Set(['{', '}', ';', ',', ':', '(', '>']);

  while (i < len) {
    const ch = input[i];

    // Comments
    if (ch === '/' && input[i + 1] === '*') {
      i += 2;
      while (i < len && !(input[i] === '*' && input[i + 1] === '/')) {
        i += 1;
      }
      i += 2;
      pendingSpace = true;
      continue;
    }

    // Quoted strings
    if (ch === '"' || ch === "'") {
      if (pendingSpace && out.length > 0 && !noSpaceAfter.has(out[out.length - 1])) {
        out += ' ';
      }
      pendingSpace = false;
      const quote = ch;
      out += quote;
      i += 1;
      while (i < len) {
        const c = input[i];
        out += c;
        i += 1;
        if (c === '\\' && i < len) {
          out += input[i];
          i += 1;
        } else if (c === quote) {
          break;
        }
      }
      continue;
    }

    // url(...) without quotes
    if (
      (ch === 'u' || ch === 'U') &&
      input.slice(i, i + 4).toLowerCase() === 'url('
    ) {
      if (pendingSpace && out.length > 0 && !noSpaceAfter.has(out[out.length - 1])) {
        out += ' ';
      }
      pendingSpace = false;
      out += 'url(';
      i += 4;
      while (i < len && isSpace(input[i])) i += 1;
      if (input[i] === '"' || input[i] === "'") {
        // Let the quoted string branch handle it on next iteration
        continue;
      }
      while (i < len && input[i] !== ')') {
        if (!isSpace(input[i])) out += input[i];
        i += 1;
      }
      if (i < len && input[i] === ')') {
        out += ')';
        i += 1;
      }
      continue;
    }

    // Whitespace
    if (isSpace(ch)) {
      pendingSpace = true;
      i += 1;
      continue;
    }

    // Remove redundant ';' immediately before '}'
    if (ch === '}' && out.endsWith(';')) {
      out = out.slice(0, -1);
    }

    // Emit at most one space when semantically needed
    if (pendingSpace && out.length > 0) {
      const prev = out[out.length - 1];
      const keepSpaceForMediaAnd =
        ch === '(' && (out.endsWith('and') || out.endsWith('or') || out.endsWith('not'));
      if (
        keepSpaceForMediaAnd ||
        (!noSpaceBefore.has(ch) && !noSpaceAfter.has(prev))
      ) {
        out += ' ';
      }
    }
    pendingSpace = false;

    out += ch;
    i += 1;
  }

  return out.trim() + '\n';
}

export function generateCssBundles({ check = false } = {}) {
  const results = [];
  let changedCount = 0;

  for (const bundle of CSS_BUNDLES) {
    const parts = bundle.sources.map((relPath) => {
      const absPath = path.join(PROJECT_ROOT, relPath);
      return fs.readFileSync(absPath, 'utf8');
    });
    const combined = parts.join('\n');
    const minified =
      `/* Auto-generated from ${bundle.sources.join(', ')} */\n` +
      minifyCss(combined);

    const outPath = path.join(PROJECT_ROOT, bundle.output);
    const existing = fs.existsSync(outPath)
      ? fs.readFileSync(outPath, 'utf8').replace(/\r\n?/g, '\n')
      : null;
    const isChanged = existing !== minified;

    if (isChanged) {
      changedCount += 1;
      if (!check) {
        fs.writeFileSync(outPath, minified, 'utf8');
      }
    }

    results.push({
      output: bundle.output,
      rawBytes: Buffer.byteLength(combined, 'utf8'),
      minBytes: Buffer.byteLength(minified, 'utf8'),
      changed: isChanged
    });
  }

  return { results, changed: changedCount > 0 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === SCRIPT_PATH) {
  const check = process.argv.includes('--check');
  const { results, changed } = generateCssBundles({ check });
  for (const r of results) {
    const pct = ((1 - r.minBytes / r.rawBytes) * 100).toFixed(1);
    console.log(
      `${r.output}: ${(r.rawBytes / 1024).toFixed(1)}KB -> ${(r.minBytes / 1024).toFixed(1)}KB (-${pct}%)${r.changed ? ' [updated]' : ' [ok]'}`
    );
  }
  if (check && changed) {
    console.error('CSS bundles are out of date. Run: npm run css:bundles:generate');
    process.exit(1);
  }
}
