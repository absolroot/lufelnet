#!/usr/bin/env node

/**
 * generate-maps-pages.mjs
 *
 * Generates static SEO pages for the maps app in each supported language.
 *
 * Usage:
 *   node scripts/seo/generate-maps-pages.mjs
 *   node scripts/seo/generate-maps-pages.mjs --check
 */

import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import path from 'path';
import { initialPageLabels } from './localized-pages.mjs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'maps');
const LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const IMAGE_PATH = '/assets/img/home/SEO.png';

const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'maps', 'seo-meta.json');

function ensureSeoMetaShape(meta) {
  for (const lang of LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    const listMeta = langMeta.list;
    const detailMeta = langMeta.detail;
    if (!listMeta || typeof listMeta !== 'object') {
      throw new Error(`i18n/pages/maps/seo-meta.json missing list mode for ${lang}.`);
    }
    if (!detailMeta || typeof detailMeta !== 'object') {
      throw new Error(`i18n/pages/maps/seo-meta.json missing detail mode for ${lang}.`);
    }
    if (typeof listMeta.title !== 'string' || !listMeta.title.trim()) {
      throw new Error(`i18n/pages/maps/seo-meta.json missing valid list.title for ${lang}.`);
    }
    if (typeof listMeta.description !== 'string' || !listMeta.description.trim()) {
      throw new Error(`i18n/pages/maps/seo-meta.json missing valid list.description for ${lang}.`);
    }
    if (typeof detailMeta.title !== 'string' || !detailMeta.title.includes('{path}')) {
      throw new Error(`i18n/pages/maps/seo-meta.json missing valid detail.title with {path} for ${lang}.`);
    }
    if (typeof detailMeta.description !== 'string' || !detailMeta.description.includes('{path}')) {
      throw new Error(`i18n/pages/maps/seo-meta.json missing valid detail.description with {path} for ${lang}.`);
    }
  }
}

function renderMapsPage({ lang, title, description }) {
  const initialControls = ['loading', 'objectFilter', 'zoom', 'reset', 'selectAll',
    'resetFilter', 'moveControl', 'zoomControl', 'palace', 'mementoes', 'filter', 'map', 'mapSelect'];
  const permalink = `/${lang}/maps/`;
  const altKo = '/kr/maps/';
  const altEn = '/en/maps/';
  const altJp = '/jp/maps/';

  return [
    '---',
    'layout: maps',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    ...initialPageLabels('maps', lang, initialControls, 'map_labels'),
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    `permalink: ${permalink}`,
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ja: ${altJp}`,
    "  'zh-CN': /cn/maps/",
    '  es: /es/maps/',
    '---',
    '{% include maps-body.html %}',
    ''
  ].join('\n');
}

function buildExpectedFiles(seoMeta) {
  const expected = new Map();

  for (const lang of LANGS) {
    const title = seoMeta[lang].list.title;
    const description = seoMeta[lang].list.description;

    const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, 'index.html')));
    const content = normalizeNewline(
      renderMapsPage({ lang, title, description })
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
    runCheck(expectedFiles, OUTPUT_DIR, 'Maps');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'maps');
}

main();
