#!/usr/bin/env node

/**
 * generate-revelation-setting-pages.mjs
 *
 * Generates static SEO pages for the revelation-setting app in each supported language.
 * Also emits legacy redirect pages for /{lang}/revelation-setting/.
 *
 * Usage:
 *   node scripts/seo/generate-revelation-setting-pages.mjs
 *   node scripts/seo/generate-revelation-setting-pages.mjs --check
 */

import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'revelation-setting');
const CANONICAL_LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const LEGACY_LANGS = ['kr', 'en', 'jp', 'cn'];
const IMAGE_PATH = '/assets/img/home/SEO.png';

const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'revelation-setting', 'seo-meta.json');

function ensureSeoMetaShape(meta) {
  for (const lang of CANONICAL_LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title) {
      throw new Error(`i18n/pages/revelation-setting/seo-meta.json missing valid title for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description) {
      throw new Error(`i18n/pages/revelation-setting/seo-meta.json missing valid description for ${lang}.`);
    }
  }
}

function renderPage({ lang, title, description }) {
  const permalink = `/${lang}/share/revelation/`;
  const altKo = '/kr/share/revelation/';
  const altEn = '/en/share/revelation/';
  const altJp = '/jp/share/revelation/';
  const altCn = '/cn/share/revelation/';

  return [
    '---',
    'layout: default',
    'custom_css: [character]',
    'custom_js: [character/spoiler-state, character/character-list]',
    'custom_data: [/data/character_info.js]',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    `permalink: ${permalink}`,
    'i18n_scope: revelation-setting',
    'spanish_alternate: true',
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ja: ${altJp}`,
    `  zh-CN: ${altCn}`,
    '  es: /es/share/revelation/',
    '---',
    '{% include revelation-setting-body.html %}',
    ''
  ].join('\n');
}

function renderRedirectPage({ permalink, language, requestedTab, noticeOnFallback }) {
  return [
    '---',
    'layout: share-redirect',
    `language: ${language}`,
    `permalink: ${permalink}`,
    `share_requested_tab: ${requestedTab}`,
    `share_notice_on_fallback: ${noticeOnFallback || ''}`,
    '---',
    '{% include share-redirect-body.html %}',
    ''
  ].join('\n');
}

function buildExpectedFiles(seoMeta) {
  const expected = new Map();

  for (const lang of CANONICAL_LANGS) {
    const title = seoMeta[lang].title;
    const description = seoMeta[lang].description;

    const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, 'canonical', lang, 'index.html')));
    const content = normalizeNewline(
      renderPage({ lang, title, description })
    );
    expected.set(fileRel, content);
  }

  for (const lang of LEGACY_LANGS) {
    const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, 'legacy', lang, 'index.html')));
    expected.set(fileRel, normalizeNewline(renderRedirectPage({
      language: lang,
      permalink: `/${lang}/revelation-setting/`,
      requestedTab: 'revelation',
      noticeOnFallback: 'revelation-unavailable'
    })));
  }

  return expected;
}

function main() {
  const mode = parseMode();

  const seoMeta = readJson(seoMetaPath);
  ensureSeoMetaShape(seoMeta);

  const expectedFiles = buildExpectedFiles(seoMeta);

  if (mode.check) {
    runCheck(expectedFiles, OUTPUT_DIR, 'Revelation Setting');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'revelation-setting');
}

main();
