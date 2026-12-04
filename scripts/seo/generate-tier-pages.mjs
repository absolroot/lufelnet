#!/usr/bin/env node

/**
 * generate-tier-pages.mjs
 *
 * Generates static SEO pages for the tier app in each supported language.
 *
 * Usage:
 *   node scripts/seo/generate-tier-pages.mjs
 *   node scripts/seo/generate-tier-pages.mjs --check
 */

import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import { initialPageLabels } from './localized-pages.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'tier');
const LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const IMAGE_PATH = '/assets/img/logo/lufel.png';
const MODES = ['list', 'maker'];

const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'tier', 'seo-meta.json');

function ensureSeoMetaShape(meta) {
  for (const lang of LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title) {
      throw new Error(`i18n/pages/tier/seo-meta.json missing valid title for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description) {
      throw new Error(`i18n/pages/tier/seo-meta.json missing valid description for ${lang}.`);
    }
  }
}

function getPermalink(lang, mode) {
  return mode === 'maker'
    ? `/${lang}/tier-maker/`
    : `/${lang}/tier/`;
}

function renderLegacyTierRedirectPage(lang) {
  const fallback = getPermalink(lang, 'list');

  return [
    '---',
    'layout: null',
    `permalink: /${lang}/tier/position-tier/`,
    'sitemap: false',
    ...(lang === 'es' ? [`redirect_path: ${yamlQuote(fallback)}`] : []),
    '---',
    '<!doctype html>',
    `<html lang="${lang === 'es' ? 'es' : 'en'}">`,
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="robots" content="noindex,nofollow">',
    `  <title>${lang === 'es' ? 'Redirigiendo…' : 'Redirecting...'}</title>`,
    '</head>',
    '<body>',
    '  <script>',
    '    (function () {',
    '      var params = new URLSearchParams(window.location.search || "");',
    '      var mode = (params.get("list") === "false") ? "maker" : "list";',
    `      var target = mode === "maker" ? "/${lang}/tier-maker/" : "/${lang}/tier/";`,
    '      params.delete("lang");',
    '      params.delete("v");',
    '      params.delete("list");',
    '      var query = params.toString();',
    '      window.location.replace(target + (query ? ("?" + query) : "") + window.location.hash);',
    '    })();',
    '  </script>',
    `  <noscript><meta http-equiv="refresh" content="0; url=${fallback}"></noscript>`,
    `  <a href="${fallback}">${lang === 'es' ? 'Continuar' : 'Continue'}</a>`,
    '</body>',
    '</html>',
    ''
  ].join('\n');
}

function renderTierPage({ lang, title, description, mode }) {
  const permalink = getPermalink(lang, mode);
  const altKo = getPermalink('kr', mode);
  const altEn = getPermalink('en', mode);
  const altJp = getPermalink('jp', mode);
  const altCn = getPermalink('cn', mode);

  return [
    '---',
    'layout: default',
    'custom_css: [position-tiers]',
    'custom_js: [character/spoiler-state]',
    'custom_data: [/data/character_info.js]',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    `tier_mode: ${mode}`,
    ...initialPageLabels('tier', lang, ['tierListTitle', 'tierMakerTitle', 'pageDescription']),
    `permalink: ${permalink}`,
    'i18n_scope: tier',
    'spanish_alternate: true',
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ja: ${altJp}`,
    `  es: ${getPermalink('es', mode)}`,
    `  'zh-CN': ${altCn}`,
    '---',
    '{% include tier-position-body.html %}',
    ''
  ].join('\n');
}

function buildExpectedFiles(seoMeta) {
  const expected = new Map();

  for (const lang of LANGS) {
    for (const mode of MODES) {
      const title = mode === 'maker'
        ? (seoMeta[lang].maker_title || seoMeta[lang].title)
        : seoMeta[lang].title;
      const description = mode === 'maker'
        ? (seoMeta[lang].maker_description || seoMeta[lang].description)
        : seoMeta[lang].description;

      const fileName = mode === 'maker' ? 'tier-maker.html' : 'index.html';
      const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, fileName)));
      const content = normalizeNewline(
        renderTierPage({ lang, title, description, mode })
      );
      expected.set(fileRel, content);
    }

    const legacyRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, 'legacy-position-tier.html')));
    const legacyContent = normalizeNewline(renderLegacyTierRedirectPage(lang));
    expected.set(legacyRel, legacyContent);
  }

  return expected;
}

function main() {
  const mode = parseMode();

  const seoMeta = readJson(seoMetaPath);
  ensureSeoMetaShape(seoMeta);

  const expectedFiles = buildExpectedFiles(seoMeta);

  if (mode.check) {
    runCheck(expectedFiles, OUTPUT_DIR, 'Tier');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'tier');
}

main();
