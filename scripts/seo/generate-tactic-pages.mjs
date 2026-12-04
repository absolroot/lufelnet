#!/usr/bin/env node

/**
 * generate-tactic-pages.mjs
 *
 * Generates static SEO pages for tactic (maker/upload/tactics) in each supported language.
 * Also generates legacy redirects for old tactic URLs.
 *
 * Usage:
 *   node scripts/seo/generate-tactic-pages.mjs
 *   node scripts/seo/generate-tactic-pages.mjs --check
 */

import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'tactic');
const LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const IMAGE_PATH = '/assets/img/home/SEO.png';

const PAGE_MODES = [
  {
    key: 'maker',
    include: 'tactic-body.html',
    fileName: 'index.html',
    customCss: '[tactic]',
    customJs: '[tooltip, tactic/share, tactic/library-loader, tactic/import, tactic/export, tactic/setwonder, tactic/setparty, tactic/partyimg, tactic/createAction, tactic/renderTurns, tactic/updateAuto, tactic/findPattern, tactic/capture]',
    customData: '[/data/character_info.js, tooltip.js, tactic/pattern.js, revelations/revelations.js]',
    permalink: (lang) => `/${lang}/tactic/`
  },
  {
    key: 'upload',
    include: 'tactic-upload-body.html',
    fileName: 'tactic-upload.html',
    customCss: '[tactic-upload]',
    customJs: '[tooltip, tactic-preview]',
    customData: '[tooltip.js, /data/character_info.js]',
    permalink: (lang) => lang === 'es' ? '/es/tactic/upload/' : `/${lang}/tactic/tactic-upload.html`
  },
  {
    key: 'tactics',
    include: 'tactics-body.html',
    fileName: 'library.html',
    customCss: '[tactic, tactic-share]',
    customJs: '[tooltip, character/spoiler-state, tactic-preview]',
    customData: '[tooltip.js, /data/character_info.js]',
    permalink: (lang) => `/${lang}/tactic/library/`
  }
];

const LEGACY_REDIRECTS = [
  {
    fileName: 'legacy-tactics.html',
    from: (lang) => `/${lang}/tactic/tactics.html`,
    to: (lang) => `/${lang}/tactic/library/`
  },
  {
    fileName: 'legacy-tactic-share.html',
    from: (lang) => `/${lang}/tactic/tactic-share.html`,
    to: (lang) => `/${lang}/tactic/library/`
  }
];

const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'tactic', 'seo-meta.json');

function ensureSeoMetaShape(meta) {
  for (const lang of LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }

    for (const mode of PAGE_MODES) {
      const modeMeta = langMeta?.[mode.key];
      if (!modeMeta || typeof modeMeta !== 'object') {
        throw new Error(`i18n/pages/tactic/seo-meta.json missing "${mode.key}" entry for ${lang}.`);
      }
      if (typeof modeMeta.title !== 'string' || !modeMeta.title) {
        throw new Error(`i18n/pages/tactic/seo-meta.json missing valid ${mode.key}.title for ${lang}.`);
      }
      if (typeof modeMeta.description !== 'string' || !modeMeta.description) {
        throw new Error(`i18n/pages/tactic/seo-meta.json missing valid ${mode.key}.description for ${lang}.`);
      }
    }
  }
}

function renderPage({ lang, mode, title, description }) {
  const altKo = mode.permalink('kr');
  const altEn = mode.permalink('en');
  const altJp = mode.permalink('jp');
  const altCn = mode.permalink('cn');

  return [
    '---',
    'layout: default',
    `custom_css: ${mode.customCss}`,
    `custom_js: ${mode.customJs}`,
    `custom_data: ${mode.customData}`,
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    `tactic_page: ${mode.key}`,
    `permalink: ${mode.permalink(lang)}`,
    'spanish_alternate: true', 'spanish_nav: true', `i18n_scope: ${mode.key === 'maker' ? 'tactic' : mode.key === 'upload' ? 'tactic-upload' : 'tactics'}`,
    'alternate_urls:',
    `  es: ${mode.permalink('es')}`,
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ja: ${altJp}`,
    `  'zh-CN': ${altCn}`,
    '---',
    `{% include ${mode.include} %}`,
    ''
  ].join('\n');
}

function renderLegacyRedirectPage({ from, to }) {
  return [
    '---',
    'layout: null',
    `permalink: ${from}`,
    'sitemap: false',
    '---',
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="robots" content="noindex,nofollow">',
    '  <title>Redirecting...</title>',
    '</head>',
    '<body>',
    '  <script>',
    '    (function () {',
    '      var params = new URLSearchParams(window.location.search || "");',
    `      var target = "${to}";`,
    '      params.delete("lang");',
    '      params.delete("v");',
    '      var query = params.toString();',
    '      window.location.replace(target + (query ? ("?" + query) : ""));',
    '    })();',
    '  </script>',
    `  <noscript><meta http-equiv="refresh" content="0; url=${to}"></noscript>`,
    `  <a href="${to}">Continue</a>`,
    '</body>',
    '</html>',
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
          mode,
          title,
          description
        })
      );
      expected.set(fileRel, content);
    }

    if (lang === 'es') continue;
    for (const redirect of LEGACY_REDIRECTS) {
      const from = redirect.from(lang);
      const to = redirect.to(lang);
      const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, redirect.fileName)));
      const content = normalizeNewline(renderLegacyRedirectPage({ from, to }));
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
    runCheck(expectedFiles, OUTPUT_DIR, 'Tactic');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'tactic');
}

main();
