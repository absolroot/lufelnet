#!/usr/bin/env node

/**
 * generate-pay-calc-pages.mjs
 *
 * Generates static SEO pages for the pay-calc app.
 *
 * Usage:
 *   node scripts/seo/generate-pay-calc-pages.mjs
 *   node scripts/seo/generate-pay-calc-pages.mjs --check
 */

import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'pay-calc');
const LANGS = ['kr'];
const IMAGE_PATH = '/assets/img/home/SEO.png';

const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'pay-calc', 'seo-meta.json');

function ensureSeoMetaShape(meta) {
  for (const lang of LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title) {
      throw new Error(`i18n/pages/pay-calc/seo-meta.json missing valid title for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description) {
      throw new Error(`i18n/pages/pay-calc/seo-meta.json missing valid description for ${lang}.`);
    }
  }
}

function renderPayCalcPage({ lang, title, description }) {
  const permalink = `/${lang}/pay-calc/`;
  const altKo = '/kr/pay-calc/';

  return [
    '---',
    'layout: default',
    'custom_css: []',
    'custom_js: [tooltip]',
    'custom_data: [calc/pay-data.js]',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    `permalink: ${permalink}`,
    'alternate_urls:',
    `  ko: ${altKo}`,
    '---',
    '{% include pay-calc-body.html %}',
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
      renderPayCalcPage({ lang, title, description })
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
    runCheck(expectedFiles, OUTPUT_DIR, 'Pay-calc');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'pay-calc');
}

main();
