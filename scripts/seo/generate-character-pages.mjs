#!/usr/bin/env node

/**
 * generate-character-pages.mjs
 *
 * Generates static SEO pages for character detail pages and language root redirects.
 *
 * Usage:
 *   node scripts/seo/generate-character-pages.mjs
 *   node scripts/seo/generate-character-pages.mjs --check
 */

import { renderDetailRedirectStub } from './detail-redirect.mjs';
import { checkCharacterSpanish } from './check-character-spanish.mjs';
import { initialPageLabels } from './localized-pages.mjs';
import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'character');
const ROOT_STUB_DIR = path.join(OUTPUT_DIR, 'roots');

const DETAIL_LANGS = ['kr', 'en', 'jp', 'cn'];
const LIST_PAGE_LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const ROOT_REDIRECT_LANGS = [];

const characterInfoPath = path.join(ROOT, 'data', 'character_info.js');
const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'character', 'seo-meta.json');
const slugMapPath = path.join(ROOT, '_data', 'character_slugs.json');

function sortByCodePoint(values) {
  return [...values].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function normalizeName(value) {
  return String(value || '')
    .normalize('NFC')
    .replace(/\uCA8C/g, '\u00B7')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugify(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/['".]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function ensureSeoMetaShape(meta) {
  for (const lang of DETAIL_LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title.includes('{name}')) {
      throw new Error(`i18n/pages/character/seo-meta.json missing valid title template for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description.includes('{name}')) {
      throw new Error(`i18n/pages/character/seo-meta.json missing valid description template for ${lang}.`);
    }
    if (typeof langMeta.list_title !== 'string' || !langMeta.list_title.trim()) {
      throw new Error(`i18n/pages/character/seo-meta.json missing valid list_title for ${lang}.`);
    }
    if (typeof langMeta.list_description !== 'string' || !langMeta.list_description.trim()) {
      throw new Error(`i18n/pages/character/seo-meta.json missing valid list_description for ${lang}.`);
    }
  }
}

function ensureSlugValue(rawSlug, contextLabel) {
  const slug = slugify(rawSlug);
  if (!slug) {
    throw new Error(`Invalid slug for ${contextLabel}`);
  }
  if (slug !== rawSlug) {
    throw new Error(`Slug must already be normalized for ${contextLabel}: "${rawSlug}" -> "${slug}"`);
  }
  return slug;
}

function loadCharacterData() {
  const code = fs.readFileSync(characterInfoPath, 'utf8');
  const sandbox = { window: { characterList: null, characterData: {} } };
  vm.runInNewContext(code, sandbox, { timeout: 5000 });

  const characterList = sandbox.window.characterList || { mainParty: [], supportParty: [] };
  const characterData = sandbox.window.characterData || {};

  const allCharacters = [
    ...(characterList.mainParty || []),
    ...(characterList.supportParty || [])
  ].filter((name) => name !== '원더');

  if (allCharacters.length === 0) {
    throw new Error('No characters found in data/character_info.js');
  }

  return { allCharacters, characterData };
}

function loadSlugMap(allCharacters) {
  const mapRaw = readJson(slugMapPath);
  if (!mapRaw || typeof mapRaw !== 'object' || Array.isArray(mapRaw)) {
    throw new Error('_data/character_slugs.json must be an object map.');
  }

  const normalizedMap = {};
  const characterSet = new Set(allCharacters);

  for (const [krName, entry] of Object.entries(mapRaw)) {
    if (!characterSet.has(krName)) {
      throw new Error(`Slug map contains unknown character key: "${krName}"`);
    }
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`Slug map entry must be object for "${krName}"`);
    }

    const slug = ensureSlugValue(String(entry.slug || ''), `${krName}.slug`);
    const aliasesRaw = Array.isArray(entry.aliases) ? entry.aliases : [];
    const aliases = [];
    const aliasSeen = new Set();
    for (const aliasRaw of aliasesRaw) {
      const alias = ensureSlugValue(String(aliasRaw || ''), `${krName}.aliases`);
      if (alias === slug || aliasSeen.has(alias)) continue;
      aliasSeen.add(alias);
      aliases.push(alias);
    }

    normalizedMap[krName] = { slug, aliases };
  }

  for (const krName of allCharacters) {
    if (!normalizedMap[krName]) {
      throw new Error(`Missing slug map entry for "${krName}". Add it to _data/character_slugs.json`);
    }
  }

  return normalizedMap;
}

function getDisplayName(krName, lang, charEntry) {
  if (lang === 'kr') {
    return normalizeName(charEntry?.name) || krName;
  }
  if (lang === 'en') {
    return normalizeName(charEntry?.name_en) || normalizeName(charEntry?.codename) || krName;
  }
  if (lang === 'jp') {
    return normalizeName(charEntry?.name_jp) || normalizeName(charEntry?.name_en) || normalizeName(charEntry?.codename) || krName;
  }
  if (lang === 'cn') {
    return normalizeName(charEntry?.name_cn) || normalizeName(charEntry?.name) || krName;
  }
  return krName;
}

function getImagePath(krName) {
  return `/assets/img/character-cards/${encodeURIComponent(krName)}.webp`;
}

function renderCharacterPage({ lang, slug, characterKrName, displayName, title, description, imagePath, hasSpanish }) {
  const permalink = `/${lang}/character/${slug}/`;
  const altKo = `/kr/character/${slug}/`;
  const altEn = `/en/character/${slug}/`;
  const altJp = `/jp/character/${slug}/`;
  const altCn = `/cn/character/${slug}/`;
  return [
    '---',
    'layout: default',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(imagePath)}`,
    `language: ${lang}`,
    `permalink: ${permalink}`,
    `character_kr_name: ${yamlQuote(characterKrName)}`,
    `character_display_name: ${yamlQuote(displayName)}`,
    `character_slug: ${slug}`,
    ...(hasSpanish ? ['spanish_alternate: true'] : []),
    ...(lang === 'es' ? ['i18n_scope: character'] : []),
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ${hasSpanish ? 'ja' : 'jp'}: ${altJp}`,
    `  'zh-CN': ${altCn}`,
    ...(hasSpanish ? [`  es: /es/character/${slug}/`] : []),
    '---',
    '{% include character-detail-body.html %}',
    ''
  ].join('\n');
}

function renderCharacterListPage({ lang, title, description }) {
  return [
    '---',
    'layout: default',
    'custom_css: [character]',
    'custom_js: [character/spoiler-state]',
    'custom_data: []',
    'preload_character_skeleton: true',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `language: ${lang}`,
    `permalink: /${lang}/character/`,
    ...initialPageLabels('character', lang, ['pageTitle', 'navCurrent', 'rosterShareCta', 'searchPlaceholder',
      'filterElement', 'filterPosition', 'filterType', 'filterTag', 'characterFilterMindscapeCore', 'showSpoilers']),
    'i18n_scope: character',
    'spanish_alternate: true',
    ...(lang === 'es' ? ['spanish_nav: true'] : ['robots: noindex,nofollow', 'sitemap: false']),
    'alternate_urls:',
    '  ko: /kr/character/',
    '  en: /en/character/',
    '  ja: /jp/character/',
    "  'zh-CN': /cn/character/",
    '  es: /es/character/',
    '---',
    '{% include character-list-body.html %}',
    ''
  ].join('\n');
}

function toRedirectStubFilePath(fromPath) {
  let token = String(fromPath || '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/+/g, '--')
    .replace(/[^a-zA-Z0-9\-_.]/g, '_');
  if (token.endsWith('.html')) {
    token = token.slice(0, -5);
  }
  const fileName = `${token || 'root'}.html`;
  return path.join(OUTPUT_DIR, 'redirects', fileName);
}

function buildDetailLangTargets(domain, slug, hasSpanish) {
  return {
    kr: `/kr/${domain}/${slug}/`,
    en: `/en/${domain}/${slug}/`,
    jp: `/jp/${domain}/${slug}/`,
    cn: `/cn/${domain}/${slug}/`,
    ...(hasSpanish ? { es: `/es/${domain}/${slug}/` } : {})
  };
}

function renderRootRedirectPage(lang, permalinkPath = `/${lang}/character/`) {
  return [
    '---',
    'layout: null',
    `permalink: ${permalinkPath}`,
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
    `      params.set("lang", "${lang}");`,
    '      var query = params.toString();',
    '      var next = "/character/" + (query ? ("?" + query) : "");',
    '      window.location.replace(next);',
    '    })();',
    '  </script>',
    `  <noscript><meta http-equiv="refresh" content="0; url=/character/?lang=${lang}"></noscript>`,
    `  <a href="/character/?lang=${lang}">Continue</a>`,
    '</body>',
    '</html>',
    ''
  ].join('\n');
}

function buildExpectedFiles(allCharacters, characterData, seoMeta, slugMap) {
  const spanishNames = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'i18n/common/es-character-names.js'), 'utf8'), spanishNames);
  const expected = new Map();
  const slugOwner = new Map();
  const redirectOwner = new Map();
  const characterNames = sortByCodePoint(allCharacters);
  const addRedirectStub = (fromPath, toPath, languageTargets = null) => {
    const from = fromPath.endsWith('.html')
      ? fromPath
      : (fromPath.endsWith('/') ? fromPath : `${fromPath}/`);
    const to = toPath.endsWith('.html')
      ? toPath
      : (toPath.endsWith('/') ? toPath : `${toPath}/`);
    let normalizedTargets = null;
    if (languageTargets && typeof languageTargets === 'object') {
      normalizedTargets = {};
      for (const [lang, targetPath] of Object.entries(languageTargets)) {
        if (typeof targetPath !== 'string' || !targetPath.trim()) continue;
        normalizedTargets[lang] = targetPath.endsWith('.html')
          ? targetPath
          : (targetPath.endsWith('/') ? targetPath : `${targetPath}/`);
      }
      if (Object.keys(normalizedTargets).length === 0) normalizedTargets = null;
    }
    const previous = redirectOwner.get(from);
    if (previous && previous !== to) {
      throw new Error(`Redirect collision: "${from}" points to both "${previous}" and "${to}".`);
    }
    redirectOwner.set(from, to);

    const fileRel = toPosix(path.relative(ROOT, toRedirectStubFilePath(from)));
    const content = normalizeNewline(
      renderDetailRedirectStub({
        fromPath: from,
        toPath: to,
        languageTargets: normalizedTargets,
        obsoleteParams: ['name']
      })
    );
    expected.set(fileRel, content);
  };

  for (const lang of LIST_PAGE_LANGS) {
    const langMeta = seoMeta[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing character seo-meta language: ${lang}`);
    }
    const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, 'index.html')));
    const content = normalizeNewline(
      renderCharacterListPage({
        lang,
        title: langMeta.list_title,
        description: langMeta.list_description
      })
    );
    expected.set(fileRel, content);
  }

  for (const krName of characterNames) {
    const charEntry = characterData[krName];
    if (!charEntry || typeof charEntry !== 'object') {
      throw new Error(`Missing character data entry for "${krName}" in characterData`);
    }

    const slugEntry = slugMap[krName];
    const slug = slugEntry.slug;
    const aliasSlugs = slugEntry.aliases;

    const previousOwner = slugOwner.get(slug);
    if (previousOwner && previousOwner !== krName) {
      throw new Error(`Character slug collision: "${slug}" is used by "${previousOwner}" and "${krName}".`);
    }
    slugOwner.set(slug, krName);

    for (const alias of aliasSlugs) {
      const aliasOwner = slugOwner.get(alias);
      if (aliasOwner && aliasOwner !== krName) {
        throw new Error(`Character alias collision: "${alias}" is used by "${aliasOwner}" and "${krName}".`);
      }
      slugOwner.set(alias, krName);
    }

    const imagePath = getImagePath(krName);
    const spanishFile = path.join(ROOT, '_data', 'character_es', `${slug}.json`);
    const hasSpanish = fs.existsSync(spanishFile);
    if (hasSpanish) checkCharacterSpanish(ROOT, krName, slug, readJson(spanishFile));

    for (const lang of hasSpanish ? [...DETAIL_LANGS, 'es'] : DETAIL_LANGS) {
      const displayName = lang === 'es'
        ? spanishNames.window.LufelSpanishNames.identity(krName)?.name
        : getDisplayName(krName, lang, charEntry);
      if (!displayName) throw new Error('Missing character display name: ' + lang + ' / ' + krName);
      const titleTemplate = seoMeta[lang].title;
      const descriptionTemplate = seoMeta[lang].description;

      const title = titleTemplate.replaceAll('{name}', displayName);
      const description = descriptionTemplate.replaceAll('{name}', displayName);

      const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, `${slug}.html`)));
      const content = normalizeNewline(
        renderCharacterPage({
          lang,
          slug,
          characterKrName: krName,
          displayName,
          hasSpanish,
          title,
          description,
          imagePath
        })
      );
      expected.set(fileRel, content);
    }

    const canonicalKoPath = `/kr/character/${slug}/`;
    const languageTargets = buildDetailLangTargets('character', slug, hasSpanish);
    addRedirectStub(`/character/${slug}/`, canonicalKoPath, languageTargets);

    for (const alias of aliasSlugs) {
      addRedirectStub(`/character/${alias}/`, canonicalKoPath, languageTargets);
      addRedirectStub(`/kr/character/${alias}/`, canonicalKoPath);
      addRedirectStub(`/en/character/${alias}/`, `/en/character/${slug}/`);
      addRedirectStub(`/jp/character/${alias}/`, `/jp/character/${slug}/`);
      addRedirectStub(`/cn/character/${alias}/`, `/cn/character/${slug}/`);
      if (hasSpanish) addRedirectStub(`/es/character/${alias}/`, `/es/character/${slug}/`);
    }
  }

  for (const lang of ROOT_REDIRECT_LANGS) {
    const rootFileRel = toPosix(path.relative(ROOT, path.join(ROOT_STUB_DIR, `${lang}-index.html`)));
    const rootContent = normalizeNewline(renderRootRedirectPage(lang, `/${lang}/character/`));
    expected.set(rootFileRel, rootContent);
  }

  return expected;
}

function main() {
  const mode = parseMode();

  const { allCharacters, characterData } = loadCharacterData();
  const slugMap = loadSlugMap(allCharacters);
  const seoMeta = readJson(seoMetaPath);
  ensureSeoMetaShape(seoMeta);
  const expectedFiles = buildExpectedFiles(allCharacters, characterData, seoMeta, slugMap);

  if (mode.check) {
    runCheck(expectedFiles, OUTPUT_DIR, 'Character');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'character');
}

main();
