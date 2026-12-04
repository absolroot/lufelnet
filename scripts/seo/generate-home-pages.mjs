#!/usr/bin/env node

/**
 * generate-home-pages.mjs
 *
 * Generates static SEO pages for the homepage in each supported language.
 *
 * Source priority:
 *   1. SEO meta: i18n/pages/home/seo-meta.json
 *   2. Image: /assets/img/home/share-home.png (shared across all languages)
 *
 * Usage:
 *   node scripts/seo/generate-home-pages.mjs
 *   node scripts/seo/generate-home-pages.mjs --check
 */

import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'home');
const LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const IMAGE_PATH = '/assets/img/home/share-home.png';

const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'home', 'seo-meta.json');

function ensureSeoMetaShape(meta) {
  for (const lang of LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title) {
      throw new Error(`i18n/pages/home/seo-meta.json missing valid title for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description) {
      throw new Error(`i18n/pages/home/seo-meta.json missing valid description for ${lang}.`);
    }
  }
}

function renderHomePage({ lang, title, description }) {
  const permalink = `/${lang}/`;
  const altKo = '/kr/';
  const altEn = '/en/';
  const altJp = '/jp/';

  return [
    '---',
    'layout: default',
    'custom_css: [tactic-posts]',
    'custom_data: [/data/character_info.js]',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    `permalink: ${permalink}`,
    'spanish_alternate: true',
    ...(lang === 'es' ? ['spanish_nav: true', 'i18n_scope: home'] : []),
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ja: ${altJp}`,
    '  zh-CN: /cn/',
    '  es: /es/',
    '---',
    '{% include home-body.html %}',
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
      renderHomePage({ lang, title, description })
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
    runCheck(expectedFiles, OUTPUT_DIR, 'Home');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'home');
}

main();
