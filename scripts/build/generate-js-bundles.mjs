#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const PROJECT_ROOT = path.resolve(path.dirname(SCRIPT_PATH), '..', '..');

export const JS_BUNDLES = Object.freeze([
  {
    output: 'assets/js/bundle-core.min.js',
    sources: [
      'assets/js/version-manifest.js',
      'assets/js/version-runtime.js',
      'assets/js/version.js',
      'assets/js/slug-maps.js',
      'assets/js/responsive-images.js',
      'assets/js/language-router.js',
      'i18n/service/i18n-service.js',
      'i18n/service/i18n-compat.js',
      'assets/js/nav.js'
    ]
  },
  {
    output: 'assets/js/seo/bundle-seo.min.js',
    sources: [
      'assets/js/seo/context-resolver.js',
      'assets/js/seo/url-normalizer.js',
      'assets/js/seo/engine.js'
    ]
  },
  {
    output: 'assets/js/character/bundle-character-detail.min.js',
    sources: [
      'assets/js/character/cha_video.js',
      'assets/js/character/cha_detail.js',
      'assets/js/tooltip.js',
      'assets/js/detail/dot-carousel.js',
      'assets/js/character/character-25d-controller.js',
      'assets/js/marked.min.js',
      'assets/js/character/cha_stats.js',
      'assets/js/character/character-i18n.js',
      'assets/js/character/helpmodal.js',
      'assets/js/character/QEVEL.js'
    ]
  },
  {
    output: 'assets/js/character/character-detail-page.min.js',
    sources: [
      'assets/js/character/character-detail-page.js'
    ]
  },
  {
    output: 'apps/revelation-setting/bundle-revelation-setting.min.js',
    sources: [
      'apps/revelation-setting/js/revelation-setting-modified-store.js',
      'apps/revelation-setting/js/revelation-setting-storage-utils.js',
      'apps/revelation-setting/js/revelation-setting-global-presets.js',
      'apps/revelation-setting/js/revelation-setting-dropdown.js',
      'apps/revelation-setting/js/revelation-setting-character-ui.js',
      'apps/revelation-setting/js/revelation-setting-capture.js',
      'apps/revelation-setting/js/revelation-setting-share-backup.js',
      'apps/revelation-setting/js/revelation-setting-tier-estimator.js',
      'apps/revelation-setting/js/revelation-setting-minimum-stats-highlight.js',
      'apps/revelation-setting/revelation-setting.js'
    ]
  },
  {
    output: 'apps/synergy/bundle-synergy.min.js',
    sources: [
      'apps/synergy/responsive-icons.js',
      'apps/synergy/synergy_search.js',
      'apps/synergy/item_from.js',
      'apps/synergy/synergy.js'
    ]
  },
  {
    output: 'apps/material-calc/material-planner.min.js',
    sources: [
      'apps/material-calc/material-planner.js'
    ]
  },
  {
    output: 'apps/schedule/schedule.min.js',
    sources: [
      'apps/schedule/schedule.js'
    ]
  },
  {
    output: 'assets/js/buff-calc.min.js',
    sources: [
      'assets/js/buff-calc.js'
    ]
  },
  {
    output: 'assets/js/character/character-detail-bootstrap.min.js',
    sources: [
      'assets/js/character/character-detail-bootstrap.js'
    ]
  },
  {
    output: 'apps/home/js/bundle-home.min.js',
    sources: [
      'apps/home/js/home-section-state.js',
      'apps/home/tactic-posts-home.js',
      'apps/home/js/popular-characters.js',
      'apps/home/js/guides-home.js',
      'apps/home/js/home-i18n.js',
      'apps/home/js/carousel-motion.js',
      'apps/home/js/carousel.js',
      'assets/js/tooltip.js',
      'apps/home/js/bosses.js',
      'apps/home/js/sos.js',
      'apps/home/js/quick-grid.js',
      'apps/home/js/home-page.js'
    ]
  },
  {
    output: 'apps/pull-tracker/js/bundle-pull-tracker.min.js',
    sources: [
      'apps/pull-tracker/js/merge-engine.js',
      'apps/pull-tracker/js/lostlist.js',
      'apps/pull-tracker/js/charts.js',
      'apps/pull-tracker/js/import.js',
      'apps/pull-tracker/js/record-manager.js',
      'apps/pull-tracker/js/manual-controls.js',
      'apps/pull-tracker/js/pull-tracker.js',
      'apps/pull-tracker/js/export.js',
      'apps/pull-tracker/js/drive-sync.js'
    ]
  },
  {
    output: 'apps/astrolabe/js/bundle-astrolabe.min.js',
    sources: [
      'apps/astrolabe/js/config.js',
      'i18n/pages/astrolabe/kr.js',
      'i18n/pages/astrolabe/en.js',
      'i18n/pages/astrolabe/jp.js',
      'i18n/pages/astrolabe/cn.js',
      'i18n/pages/astrolabe/tw.js',
      'i18n/pages/astrolabe/sea.js',
      'apps/astrolabe/js/i18n.js',
      'apps/astrolabe/js/data-loader.js',
      'apps/astrolabe/js/adapt-sprite.js',
      'apps/astrolabe/js/canvas-renderer.js',
      'apps/astrolabe/js/node-detail.js',
      'apps/astrolabe/js/main.js'
    ]
  },
  ...[
    'auto-action-prompt',
    'capture',
    'data-loader',
    'event-emitter',
    'import-export',
    'main',
    'miku-music',
    'need-stat-data',
    'need-stat-events',
    'need-stat-state',
    'store',
    'ui-critical-card',
    'ui-party',
    'ui-persona-modal',
    'ui-settings',
    'ui-tactic',
    'ui-wonder'
  ].map((mod) => ({
    output: `apps/tactic-maker/js/${mod}.min.js`,
    sources: [`apps/tactic-maker/js/${mod}.js`],
    sourceType: 'module'
  }))
]);

/**
 * Spec-safe JS minifier powered by @babel/parser:
 * - Strips comments using exact AST comment ranges (preserving newlines for ASI).
 * - Trims leading/trailing whitespace and blank lines ONLY outside template literals
 *   and string literals so HTML/multiline templates remain byte-identical.
 * - Validates the resulting code with vm.Script (classic) or @babel/parser (module).
 */
export function minifyJs(source, filename = 'bundle.js', { sourceType = 'script' } = {}) {
  const input = String(source || '').replace(/\r\n?/g, '\n');
  const ast = parse(input, {
    sourceType,
    tokens: true,
    errorRecovery: false
  });

  // 1. Strip comments using exact Babel ranges.
  const comments = (ast.comments || []).slice().sort((a, b) => a.start - b.start);
  let noComments = '';
  let cursor = 0;
  for (const comment of comments) {
    if (comment.start < cursor) continue;
    noComments += input.slice(cursor, comment.start);
    if (comment.type === 'CommentBlock') {
      const raw = input.slice(comment.start, comment.end);
      noComments += raw.includes('\n') ? '\n' : ' ';
    }
    cursor = comment.end;
  }
  noComments += input.slice(cursor);

  // 2. Re-parse comment-free source to locate template literal spans verbatim.
  const cleanAst = parse(noComments, {
    sourceType,
    tokens: true,
    errorRecovery: false
  });

  const protectedSpans = [];
  for (const token of cleanAst.tokens || []) {
    const label = token.type?.label;
    if (label === 'template' || label === 'string') {
      protectedSpans.push([token.start, token.end]);
    }
  }

  // Mark lines that overlap a multi-line string/template token so we don't alter their indentation.
  const lineStarts = [0];
  for (let i = 0; i < noComments.length; i += 1) {
    if (noComments[i] === '\n') lineStarts.push(i + 1);
  }
  const lines = noComments.split('\n');
  const protectedLines = new Set();

  let lineIdx = 0;
  for (const [start, end] of protectedSpans) {
    while (lineIdx + 1 < lineStarts.length && lineStarts[lineIdx + 1] <= start) {
      lineIdx += 1;
    }
    let idx = lineIdx;
    while (idx < lineStarts.length && lineStarts[idx] < end) {
      if (idx > lineIdx) {
        protectedLines.add(idx);
      }
      idx += 1;
    }
  }

  const outLines = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (protectedLines.has(i)) {
      outLines.push(lines[i]);
      continue;
    }
    const trimmed = lines[i].trim();
    if (trimmed.length > 0) {
      outLines.push(trimmed);
    }
  }

  const result = outLines.join('\n');
  if (sourceType === 'module') {
    parse(result, { sourceType: 'module', errorRecovery: false });
  } else {
    new vm.Script(result, { filename });
  }
  return result;
}

export function buildJsBundle(bundle) {
  const sourceType = bundle.sourceType || 'script';
  const parts = bundle.sources.map((relativePath) => {
    const absolutePath = path.join(PROJECT_ROOT, relativePath);
    const raw = fs.readFileSync(absolutePath, 'utf8');
    return minifyJs(raw, relativePath, { sourceType });
  });
  const output = `${parts.join(';\n')}\n`;
  if (sourceType === 'module') {
    parse(output, { sourceType: 'module', errorRecovery: false });
  } else {
    new vm.Script(output, { filename: bundle.output });
  }
  return output;
}

export function generateJsBundles({ check = false } = {}) {
  const results = [];

  for (const bundle of JS_BUNDLES) {
    const outputPath = path.join(PROJECT_ROOT, bundle.output);
    const expected = buildJsBundle(bundle);
    const current = fs.existsSync(outputPath)
      ? fs.readFileSync(outputPath, 'utf8').replace(/\r\n?/g, '\n')
      : '';
    const changed = current !== expected;

    if (check) {
      if (changed) {
        throw new Error(`${bundle.output} is out of date`);
      }
    } else if (changed) {
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, expected, 'utf8');
    }

    const rawBytes = bundle.sources.reduce(
      (sum, rel) => sum + fs.statSync(path.join(PROJECT_ROOT, rel)).size,
      0
    );

    results.push({
      output: bundle.output,
      changed,
      rawBytes,
      bytes: Buffer.byteLength(expected, 'utf8')
    });
  }

  return results;
}

function runCli() {
  const check = process.argv.includes('--check');
  try {
    const results = generateJsBundles({ check });
    for (const item of results) {
      const action = check ? 'verified' : (item.changed ? 'updated' : 'unchanged');
      const savedPct = Math.round((1 - item.bytes / item.rawBytes) * 100);
      console.log(
        `JS bundle ${action}: ${item.output} (${item.rawBytes} -> ${item.bytes} bytes, -${savedPct}%)`
      );
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (path.resolve(process.argv[1] || '') === SCRIPT_PATH) {
  runCli();
}
