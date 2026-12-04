#!/usr/bin/env node

/**
 * generate-revelations-pages.mjs
 *
 * Generates static SEO pages for the revelations app in each supported language.
 *
 * Usage:
 *   node scripts/seo/generate-revelations-pages.mjs
 *   node scripts/seo/generate-revelations-pages.mjs --check
 */

import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'revelations');
const LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const IMAGE_PATH = '/assets/img/home/SEO.png';

const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'revelation', 'seo-meta.json');

function ensureSeoMetaShape(meta) {
  for (const lang of LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title) {
      throw new Error(`i18n/pages/revelation/seo-meta.json missing valid title for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description) {
      throw new Error(`i18n/pages/revelation/seo-meta.json missing valid description for ${lang}.`);
    }
  }
}

function renderRevelationsPage({ lang, title, description }) {
  const permalink = `/${lang}/revelations/`;
  const altKo = '/kr/revelations/';
  const altEn = '/en/revelations/';
  const altJp = '/jp/revelations/';

  return [
    '---',
    'layout: default',
    'custom_css: [revelations]',
    'custom_js: []',
    'custom_data: []',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    `permalink: ${permalink}`,
    'i18n_scope: revelation',
    'spanish_alternate: true',
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ja: ${altJp}`,
    '  zh-CN: /cn/revelations/',
    '  es: /es/revelations/',
    '---',
    '{% include revelations-body.html %}',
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
      renderRevelationsPage({ lang, title, description })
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
    runCheck(expectedFiles, OUTPUT_DIR, 'Revelations');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'revelations');
}

main();
