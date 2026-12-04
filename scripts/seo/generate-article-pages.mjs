#!/usr/bin/env node

/**
 * generate-article-pages.mjs
 *
 * Generates static SEO pages for guides/article list + detail pages in each supported language.
 *
 * Usage:
 *   node scripts/seo/generate-article-pages.mjs
 *   node scripts/seo/generate-article-pages.mjs --check
 */

import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import { publishedLanguages } from './localized-pages.mjs';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'article');
const LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const IMAGE_PATH = '/assets/img/home/SEO.png';

const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'guides', 'seo-meta.json');
const guidesListPath = path.join(ROOT, 'apps', 'guides', 'data', 'guides-list.json');
const guidesI18nPaths = {
  es: path.join(ROOT, 'i18n', 'pages', 'guides', 'es.js'),
  kr: path.join(ROOT, 'i18n', 'pages', 'guides', 'kr.js'),
  en: path.join(ROOT, 'i18n', 'pages', 'guides', 'en.js'),
  jp: path.join(ROOT, 'i18n', 'pages', 'guides', 'jp.js'),
  cn: path.join(ROOT, 'i18n', 'pages', 'guides', 'cn.js')
};

function cleanText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickFirstText(...values) {
  for (const value of values) {
    const cleaned = cleanText(value);
    if (cleaned) return cleaned;
  }
  return '';
}

function ensureSeoMetaShape(meta) {
  for (const lang of LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title) {
      throw new Error(`i18n/pages/guides/seo-meta.json missing valid title for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description) {
      throw new Error(`i18n/pages/guides/seo-meta.json missing valid description for ${lang}.`);
    }
  }
}

function loadGuidesSiteNames() {
  const siteNames = {};

  for (const lang of LANGS) {
    const filePath = guidesI18nPaths[lang];
    const code = fs.readFileSync(filePath, 'utf8');
    const sandbox = { window: {} };
    vm.runInNewContext(code, sandbox, { timeout: 5000 });

    const key = `I18N_PAGE_GUIDES_${lang.toUpperCase()}`;
    const dict = sandbox.window?.[key];
    if (!dict || typeof dict !== 'object') {
      throw new Error(`Failed to parse guides i18n dictionary: ${path.relative(ROOT, filePath)}`);
    }

    const siteName = cleanText(dict.siteName);
    siteNames[lang] = siteName || 'Lufelnet';
  }

  return siteNames;
}

function loadGuides() {
  const raw = readJson(guidesListPath);
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('apps/guides/data/guides-list.json is empty or invalid.');
  }

  const lowerIdMap = new Map();
  const guides = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      throw new Error('Invalid guide entry in guides-list.json (must be object).');
    }

    const id = cleanText(item.id);
    if (!id) {
      throw new Error('Guide entry missing non-empty id in guides-list.json.');
    }

    const lowerId = id.toLowerCase();
    const existingId = lowerIdMap.get(lowerId);
    if (existingId && existingId !== id) {
      throw new Error(`Guide id collision by case-insensitive path: "${existingId}" and "${id}"`);
    }
    lowerIdMap.set(lowerId, id);

    if (item.hasPage === false) continue;

    const languages = publishedLanguages(item.published_languages, LANGS.filter(lang => lang !== 'es' || item.spanishBody));
    const titles = {};
    const descriptions = {};
    for (const lang of languages) {
      if ((item.published_languages || lang === 'es') && !cleanText(item.titles?.[lang])) {
        throw new Error('Missing article title for ' + id + ' / ' + lang);
      }
      const title = pickFirstText(item.titles?.[lang], item.titles?.kr, item.title, id);
      titles[lang] = title;
      descriptions[lang] = pickFirstText(item.excerpts?.[lang],
        !item.published_languages && lang !== 'es' ? item.excerpts?.kr : '', title);
    }
    if (item.published_languages || languages.includes('es')) {
      const post = readJson(path.join(ROOT, 'apps/guides/data/posts', id + '.json'));
      for (const lang of item.published_languages || ['es']) {
        if (!post.contents?.[lang]?.trim()) throw new Error('Missing article body for ' + id + ' / ' + lang);
      }
    }
    const thumbnail = pickFirstText(item.thumbnail);
    guides.push({
      id,
      titles,
      languages,
      descriptions,
      image: thumbnail || IMAGE_PATH
    });
  }

  if (guides.length === 0) {
    throw new Error('No guides with hasPage != false were found in guides-list.json.');
  }

  return guides;
}

function articleAlternates(languages, suffix) {
  const codes = { kr: 'ko', en: 'en', jp: 'ja', cn: 'zh-CN', es: 'es' };
  return ['alternate_urls:', ...languages.map(lang => '  ' + codes[lang] + ': /' + lang + suffix)];
}

function renderArticleListPage({ lang, title, description }) {
  const permalink = `/${lang}/article/`;

  return [
    '---',
    'layout: default',
    'custom_css: []',
    'custom_js: []',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    `permalink: ${permalink}`,
    'spanish_alternate: true',
    'i18n_scope: guides',
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    ...articleAlternates(LANGS, '/article/'),
    '---',
    '{% include guides-body.html %}',
    ''
  ].join('\n');
}

function renderArticleDetailPage({ lang, languages, guideId, title, description, image }) {
  const permalink = `/${lang}/article/${guideId}/`;
  return [
    '---',
    'layout: default',
    'custom_css: []',
    'custom_js: []',
    'custom_data: ["/data/character_info.js"]',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(image)}`,
    `language: ${lang}`,
    `guide_id: ${yamlQuote(guideId)}`,
    `permalink: ${permalink}`,
    ...(languages.includes('es') ? ['spanish_alternate: true', 'i18n_scope: guides'] : []),
    ...articleAlternates(languages, '/article/' + guideId + '/'),
    '---',
    '{% include guides-article-body.html %}',
    ''
  ].join('\n');
}

export function buildArticleFiles(seoMeta, guides, siteNames) {
  const expected = new Map();

  for (const lang of LANGS) {
    {
      const title = seoMeta[lang].title;
      const description = seoMeta[lang].description;
      const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, 'index.html')));
      const content = normalizeNewline(
        renderArticleListPage({ lang, title, description })
      );
      expected.set(fileRel, content);
    }

    for (const guide of guides) {
      if (!guide.languages.includes(lang)) continue;
      const displayTitle = guide.titles[lang];
      const siteName = siteNames[lang] || 'Lufelnet';
      const pageTitle = cleanText(`${displayTitle} - ${siteName}`);
      const description = guide.descriptions[lang] || displayTitle;
      const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, `${guide.id}.html`)));
      const content = normalizeNewline(
        renderArticleDetailPage({
          lang,
          guideId: guide.id,
          languages: guide.languages,
          title: pageTitle,
          description,
          image: guide.image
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
  const guides = loadGuides();
  const siteNames = loadGuidesSiteNames();

  const expectedFiles = buildArticleFiles(seoMeta, guides, siteNames);

  if (mode.check) {
    runCheck(expectedFiles, OUTPUT_DIR, 'Article');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'article');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) main();
