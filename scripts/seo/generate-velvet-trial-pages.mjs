#!/usr/bin/env node

/**
 * generate-velvet-trial-pages.mjs
 *
 * Generates static SEO pages for velvet-trial list/detail pages.
 *
 * Usage:
 *   node scripts/seo/generate-velvet-trial-pages.mjs
 *   node scripts/seo/generate-velvet-trial-pages.mjs --check
 */

import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'velvet-trial');
const LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const DETAIL_STAGE_LABEL = {
  kr: '\uC2A4\uD14C\uC774\uC9C0',
  en: 'Stage',
  es: 'Fase',
  jp: '\u30B9\u30C6\u30FC\u30B8',
  cn: '\u5173\u5361'
};

const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'velvet-trial', 'seo-meta.json');
const trialDataDir = path.join(ROOT, 'apps', 'velvet_trial', 'data');

function ensureSeoMetaShape(meta) {
  for (const lang of LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title.includes('{name}')) {
      throw new Error(`i18n/pages/velvet-trial/seo-meta.json missing valid title template for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description.includes('{name}')) {
      throw new Error(`i18n/pages/velvet-trial/seo-meta.json missing valid description template for ${lang}.`);
    }
    if (typeof langMeta.list_title !== 'string' || !langMeta.list_title.trim()) {
      throw new Error(`i18n/pages/velvet-trial/seo-meta.json missing valid list_title for ${lang}.`);
    }
    if (typeof langMeta.list_description !== 'string' || !langMeta.list_description.trim()) {
      throw new Error(`i18n/pages/velvet-trial/seo-meta.json missing valid list_description for ${lang}.`);
    }
  }
}

function applyTemplate(value, vars) {
  return String(value || '').replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) => {
    if (!Object.prototype.hasOwnProperty.call(vars, key)) return `{${key}}`;
    return String(vars[key] || '');
  });
}

function stagePath(lang, chapterSn, stageNum) {
  return `/${lang}/velvet-trial/chapter-${chapterSn}/stage-${stageNum}/`;
}

function buildEntityName(lang, entry) {
  if (lang === 'es') return `${entry.chapterName} · Fase ${entry.stageNum}`;
  if (lang === 'cn') {
    return `${entry.chapterName} \u7b2c${entry.stageNum}\u5173`;
  }

  const stageLabel = DETAIL_STAGE_LABEL[lang] || 'Stage';
  return `${entry.chapterName} ${stageLabel} ${entry.stageNum}`;
}

function readTrialEntries(lang) {
  const filePath = path.join(trialDataDir, `${lang === 'es' ? 'en' : lang}.json`);
  const localization = lang === 'es' ? readJson(path.join(trialDataDir, 'es-text.json')) : null;
  const payload = readJson(filePath);
  const chapters = Array.isArray(payload?.chapters) ? payload.chapters : [];
  const entries = [];
  const keySet = new Set();

  for (const chapter of chapters) {
    const chapterSn = Number(chapter?.sn);
    if (!Number.isFinite(chapterSn)) {
      throw new Error(`${lang}.json has chapter with invalid sn: ${chapter?.sn}`);
    }

    const chapterName = localization ? localization.chapters[chapterSn].name : String(chapter?.name || '').trim() || `Chapter ${chapterSn}`;
    const levels = Array.isArray(chapter?.levels) ? chapter.levels : [];

    for (const level of levels) {
      const levelSn = Number(level?.sn);
      const stageNum = Number(level?.levelNum);
      if (!Number.isFinite(levelSn) || !Number.isFinite(stageNum)) {
        throw new Error(`${lang}.json has level with invalid sn/levelNum in chapter ${chapterSn}`);
      }

      const key = `${chapterSn}:${stageNum}`;
      if (keySet.has(key)) {
        throw new Error(`${lang}.json duplicate chapter/stage pair: ${key}`);
      }
      keySet.add(key);

      entries.push({
        chapterSn,
        levelSn,
        stageNum,
        chapterName,
        key
      });
    }
  }

  entries.sort((a, b) => {
    if (a.chapterSn !== b.chapterSn) return a.chapterSn - b.chapterSn;
    return a.stageNum - b.stageNum;
  });

  return entries;
}

function toEntryMap(entries) {
  const map = new Map();
  for (const entry of entries) {
    map.set(entry.key, entry);
  }
  return map;
}

function renderRootPage({ lang, title, description, stageMeta }) {
  return [
    '---',
    'layout: default',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `language: ${lang}`,
    `permalink: /${lang}/velvet-trial/`,
    'spanish_alternate: true',
    ...(lang === 'es' ? ['stage_meta:', '  title: ' + yamlQuote(stageMeta.title), '  description: ' + yamlQuote(stageMeta.description)] : []),
    ...(lang === 'es' ? ['i18n_scope: velvet-trial', 'spanish_nav: true'] : []),
    'alternate_urls:',
    '  ko: /kr/velvet-trial/',
    '  en: /en/velvet-trial/',
    '  ja: /jp/velvet-trial/',
    '  es: /es/velvet-trial/',
    "  'zh-CN': /cn/velvet-trial/",
    '---',
    '{% include velvet-trial-body.html %}',
    ''
  ].join('\n');
}

function renderDetailPage({
  lang,
  chapterSn,
  levelSn,
  stageNum,
  entityKey,
  entityName,
  title,
  description,
  alternateUrls,
  stageMeta
}) {
  const permalink = stagePath(lang, chapterSn, stageNum);
  return [
    '---',
    'layout: default',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `language: ${lang}`,
    `permalink: ${permalink}`,
    'spanish_alternate: true',
    ...(lang === 'es' ? ['stage_meta:', '  title: ' + yamlQuote(stageMeta.title), '  description: ' + yamlQuote(stageMeta.description)] : []),
    ...(lang === 'es' ? ['i18n_scope: velvet-trial'] : []),
    `velvet_trial_chapter_sn: ${chapterSn}`,
    `velvet_trial_level_sn: ${levelSn}`,
    `velvet_trial_stage_num: ${stageNum}`,
    `velvet_trial_entity_key: ${yamlQuote(entityKey)}`,
    `velvet_trial_entity_name: ${yamlQuote(entityName)}`,
    'alternate_urls:',
    `  ko: ${alternateUrls.ko}`,
    `  en: ${alternateUrls.en}`,
    `  ja: ${alternateUrls.jp}`,
    `  es: ${alternateUrls.es}`,
    `  'zh-CN': ${alternateUrls['zh-CN']}`,
    '---',
    '{% include velvet-trial-body.html %}',
    ''
  ].join('\n');
}

function buildExpectedFiles(seoMeta) {
  const expected = new Map();
  const entriesByLang = {};
  const entryMapsByLang = {};

  for (const lang of LANGS) {
    entriesByLang[lang] = readTrialEntries(lang);
    entryMapsByLang[lang] = toEntryMap(entriesByLang[lang]);
  }

  for (const lang of LANGS) {
    const langMeta = seoMeta[lang];
    const rootRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, 'index.html')));
    expected.set(rootRel, normalizeNewline(renderRootPage({
      lang,
      stageMeta: langMeta,
      title: langMeta.list_title,
      description: langMeta.list_description
    })));
  }

  for (const lang of LANGS) {
    const langMeta = seoMeta[lang];

    for (const entry of entriesByLang[lang]) {
      const entityName = buildEntityName(lang, entry);
      const entityKey = `chapter-${entry.chapterSn}/stage-${entry.stageNum}`;
      const key = entry.key;

      const krAlt = entryMapsByLang.kr.get(key);
      const enAlt = entryMapsByLang.en.get(key);
      const jpAlt = entryMapsByLang.jp.get(key);
      const cnAlt = entryMapsByLang.cn.get(key);

      const alternateUrls = {
        es: enAlt ? stagePath('es', enAlt.chapterSn, enAlt.stageNum) : '/es/velvet-trial/',
        ko: krAlt ? stagePath('kr', krAlt.chapterSn, krAlt.stageNum) : '/kr/velvet-trial/',
        en: enAlt ? stagePath('en', enAlt.chapterSn, enAlt.stageNum) : '/en/velvet-trial/',
        jp: jpAlt ? stagePath('jp', jpAlt.chapterSn, jpAlt.stageNum) : '/jp/velvet-trial/',
        'zh-CN': cnAlt ? stagePath('cn', cnAlt.chapterSn, cnAlt.stageNum) : '/cn/velvet-trial/'
      };

      const title = applyTemplate(langMeta.title, { name: entityName });
      const description = applyTemplate(langMeta.description, { name: entityName });
      const fileRel = toPosix(path.relative(
        ROOT,
        path.join(OUTPUT_DIR, lang, `chapter-${entry.chapterSn}`, `stage-${entry.stageNum}.html`)
      ));

      expected.set(fileRel, normalizeNewline(renderDetailPage({
        lang,
        chapterSn: entry.chapterSn,
        levelSn: entry.levelSn,
        stageNum: entry.stageNum,
        entityKey,
        entityName,
        title,
        description,
        alternateUrls,
        stageMeta: langMeta
      })));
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
    runCheck(expectedFiles, OUTPUT_DIR, 'Velvet-trial');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'velvet-trial');
}

main();
