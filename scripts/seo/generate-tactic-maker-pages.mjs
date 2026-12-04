#!/usr/bin/env node

/**
 * generate-tactic-maker-pages.mjs
 *
 * Generates static SEO pages for the tactic-maker app in each supported language.
 *
 * Usage:
 *   node scripts/seo/generate-tactic-maker-pages.mjs
 *   node scripts/seo/generate-tactic-maker-pages.mjs --check
 */

import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'tactic-maker');
const LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const IMAGE_PATH = '/assets/img/home/SEO.png';

const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'tactic-maker', 'seo-meta.json');

function ensureSeoMetaShape(meta) {
  for (const lang of LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title) {
      throw new Error(`i18n/pages/tactic-maker/seo-meta.json missing valid title for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description) {
      throw new Error(`i18n/pages/tactic-maker/seo-meta.json missing valid description for ${lang}.`);
    }
  }
}

function renderTacticMakerPage({ lang, title, description }) {
  const permalink = `/${lang}/tactic-maker/`;
  const altKo = '/kr/tactic-maker/';
  const altEn = '/en/tactic-maker/';
  const altJp = '/jp/tactic-maker/';
  const altCn = '/cn/tactic-maker/';

  return [
    '---',
    'layout: default',
    'custom_css: []',
    'custom_js: [tooltip, character/spoiler-state, character/character-list]',
    'custom_data: [/data/character_info.js, revelations/revelations.js]',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    `permalink: ${permalink}`,
    'spanish_alternate: true',
    'spanish_nav: true',
    'i18n_scope: tactic-maker',
    'alternate_urls:',
    '  es: /es/tactic-maker/',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ja: ${altJp}`,
    `  'zh-CN': ${altCn}`,
    '---',
    '{% include tactic-maker-body.html %}',
    ''
  ].join('\n');
}

function buildExpectedFiles(seoMeta) {
  const expected = new Map();

  for (const lang of LANGS) {
    const title = seoMeta[lang].title;
    const description = seoMeta[lang].description;

    const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, 'index.html')));
    const content = normalizeNewline(
      renderTacticMakerPage({ lang, title, description })
    );
    expected.set(fileRel, content);
  }

  return expected;
}

function main() {
  const mode = parseMode();

  const seoMeta = readJson(seoMetaPath);
  ensureSeoMetaShape(seoMeta);

  const expectedFiles = buildExpectedFiles(seoMeta);

  if (mode.check) {
    runCheck(expectedFiles, OUTPUT_DIR, 'Tactic Maker');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'tactic-maker');
}

main();
