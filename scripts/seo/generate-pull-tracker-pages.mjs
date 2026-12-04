#!/usr/bin/env node

/**
 * generate-pull-tracker-pages.mjs
 *
 * Generates static SEO pages for pull-tracker (individual/global/guide) in each supported language.
 *
 * Usage:
 *   node scripts/seo/generate-pull-tracker-pages.mjs
 *   node scripts/seo/generate-pull-tracker-pages.mjs --check
 */

import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'pull-tracker');
const LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const IMAGE_PATH = '/assets/img/home/SEO.png';

const PAGE_MODES = [
  {
    key: 'individual',
    include: 'pull-tracker-body.html',
    fileName: 'index.html',
    permalink: (lang) => `/${lang}/pull-tracker/`
  },
  {
    key: 'global',
    include: 'pull-tracker-global-stats-body.html',
    fileName: 'global-stats.html',
    permalink: (lang) => `/${lang}/pull-tracker/global-stats/`
  },
  {
    key: 'guide',
    include: 'pull-tracker-url-guide-body.html',
    fileName: 'url-guide.html',
    permalink: (lang) => `/${lang}/pull-tracker/url-guide/`
  }
];

const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'pull-tracker', 'seo-meta.json');

function ensureSeoMetaShape(meta) {
  for (const lang of LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }

    for (const mode of PAGE_MODES) {
      const modeMeta = langMeta?.[mode.key];
      if (!modeMeta || typeof modeMeta !== 'object') {
        throw new Error(`i18n/pages/pull-tracker/seo-meta.json missing "${mode.key}" entry for ${lang}.`);
      }
      if (typeof modeMeta.title !== 'string' || !modeMeta.title) {
        throw new Error(`i18n/pages/pull-tracker/seo-meta.json missing valid ${mode.key}.title for ${lang}.`);
      }
      if (typeof modeMeta.description !== 'string' || !modeMeta.description) {
        throw new Error(`i18n/pages/pull-tracker/seo-meta.json missing valid ${mode.key}.description for ${lang}.`);
      }
    }
  }
}

function renderPage({ lang, modeKey, include, title, description, permalink }) {
  const altKo = permalink('kr');
  const altEn = permalink('en');
  const altJp = permalink('jp');

  return [
    '---',
    'layout: default',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    'i18n_scope: pull-tracker',
    'spanish_alternate: true',
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    `pull_tracker_page: ${modeKey}`,
    `permalink: ${permalink(lang)}`,
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ja: ${altJp}`,
    `  zh-CN: ${permalink('cn')}`,
    `  es: ${permalink('es')}`,
    '---',
    `{% include ${lang === 'es' && modeKey === 'guide' ? 'pull-tracker-import-guide-es.html' : include} %}`,
    ''
  ].join('\n');
}

function buildExpectedFiles(seoMeta) {
  const expected = new Map();

  for (const lang of LANGS) {
    for (const mode of PAGE_MODES) {
      const title = seoMeta[lang][mode.key].title;
      const description = seoMeta[lang][mode.key].description;
      const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, mode.fileName)));
      const content = normalizeNewline(
        renderPage({
          lang,
          modeKey: mode.key,
          include: mode.include,
          title,
          description,
          permalink: mode.permalink
        })
      );
      expected.set(fileRel, content);
    }
  }

  return expected;
}

function main() {
  const mode = parseMode();

  const seoMeta = readJson(seoMetaPath);
  ensureSeoMetaShape(seoMeta);

  const expectedFiles = buildExpectedFiles(seoMeta);

  if (mode.check) {
    runCheck(expectedFiles, OUTPUT_DIR, 'Pull-tracker');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'pull-tracker');
}

main();
