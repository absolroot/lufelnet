#!/usr/bin/env node

/**
 * generate-wonder-weapon-pages.mjs
 *
 * Generates static SEO pages for wonder weapons and language root redirects.
 *
 * Usage:
 *   node scripts/seo/generate-wonder-weapon-pages.mjs
 *   node scripts/seo/generate-wonder-weapon-pages.mjs --check
 */

import { renderDetailRedirectStub } from './detail-redirect.mjs';
import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'wonder-weapon');
const ROOT_STUB_DIR = path.join(OUTPUT_DIR, 'roots');

const DETAIL_LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const LIST_PAGE_LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const ROOT_REDIRECT_LANGS = [];

const wonderPath = path.join(ROOT, 'data', 'kr', 'wonder', 'weapons.js');
const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'wonder-weapon', 'seo-meta.json');
const slugMapPath = path.join(ROOT, '_data', 'wonder_weapon_slugs.json');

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
      throw new Error(`i18n/pages/wonder-weapon/seo-meta.json missing valid title template for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description.includes('{name}')) {
      throw new Error(`i18n/pages/wonder-weapon/seo-meta.json missing valid description template for ${lang}.`);
    }
    if (typeof langMeta.list_title !== 'string' || !langMeta.list_title.trim()) {
      throw new Error(`i18n/pages/wonder-weapon/seo-meta.json missing valid list_title for ${lang}.`);
    }
    if (typeof langMeta.list_description !== 'string' || !langMeta.list_description.trim()) {
      throw new Error(`i18n/pages/wonder-weapon/seo-meta.json missing valid list_description for ${lang}.`);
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

function loadSlugMap(wonderData) {
  const mapRaw = readJson(slugMapPath);
  if (!mapRaw || typeof mapRaw !== 'object' || Array.isArray(mapRaw)) {
    throw new Error('_data/wonder_weapon_slugs.json must be an object map.');
  }

  const normalizedMap = {};
  const optionSet = new Set(wonderData.options);

  for (const [krName, entry] of Object.entries(mapRaw)) {
    if (!optionSet.has(krName)) {
      throw new Error(`Slug map contains unknown weapon key: "${krName}"`);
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

  for (const krName of wonderData.options) {
    if (!normalizedMap[krName]) {
      throw new Error(`Missing slug map entry for "${krName}". Add it to _data/wonder_weapon_slugs.json`);
    }
  }

  return normalizedMap;
}

function loadWonderData() {
  const code = fs.readFileSync(wonderPath, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox, { timeout: 5000 });

  const optionsRaw = typeof sandbox.getWonderWeaponOptions === 'function'
    ? sandbox.getWonderWeaponOptions()
    : [];
  const options = Array.isArray(optionsRaw)
    ? optionsRaw.map((name) => normalizeName(name)).filter(Boolean)
    : [];
  if (options.length === 0) {
    throw new Error('No wonder weapon options found in data/kr/wonder/weapons.js');
  }

  const matchWeaponsRaw = sandbox.window && typeof sandbox.window === 'object'
    ? sandbox.window.matchWeapons
    : null;
  if (!matchWeaponsRaw || typeof matchWeaponsRaw !== 'object' || Array.isArray(matchWeaponsRaw)) {
    throw new Error('window.matchWeapons is missing or invalid in data/kr/wonder/weapons.js');
  }

  return {
    options,
    matchWeapons: matchWeaponsRaw
  };
}

const spanishWeapons = readJson(path.join(ROOT, '_data', 'wonder_weapon_es.json'));

function getDisplayName(krName, lang, weaponEntry) {
  if (lang === 'es') return spanishWeapons[krName].name;
  if (lang === 'kr') return krName;
  if (lang === 'en') {
    return normalizeName(weaponEntry?.name_en) || krName;
  }
  if (lang === 'jp') {
    return normalizeName(weaponEntry?.name_jp) || normalizeName(weaponEntry?.name_en) || krName;
  }
  if (lang === 'cn') {
    return normalizeName(weaponEntry?.name_cn) || krName;
  }
  return krName;
}

function getImagePath(krName) {
  return `/assets/img/wonder-weapon/${encodeURIComponent(krName)}.webp`;
}

function renderWeaponPage({ lang, slug, weaponKrName, title, description, imagePath }) {
  const permalink = lang === 'kr'
    ? `/kr/wonder-weapon/${slug}/`
    : `/${lang}/wonder-weapon/${slug}/`;
  const altKo = `/kr/wonder-weapon/${slug}/`;
  const altEn = `/en/wonder-weapon/${slug}/`;
  const altJp = `/jp/wonder-weapon/${slug}/`;
  const altCn = `/cn/wonder-weapon/${slug}/`;
  return [
    '---',
    'layout: default',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(imagePath)}`,
    `language: ${lang}`,
    'i18n_scope: wonder-weapon',
    'spanish_alternate: true',
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    `permalink: ${permalink}`,
    `wonder_weapon_key: ${yamlQuote(weaponKrName)}`,
    `wonder_weapon_slug: ${slug}`,
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ja: ${altJp}`,
    `  es: /es/wonder-weapon/${slug}/`,
    `  'zh-CN': ${altCn}`,
    '---',
    '{% include wonder-weapon-body.html %}',
    ''
  ].join('\n');
}

function renderWeaponListPage({ lang, title, description }) {
  const permalink = `/${lang}/wonder-weapon/`;
  return [
    '---',
    'layout: default',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    'image: "/assets/img/home/SEO.png"',
    `language: ${lang}`,
    'i18n_scope: wonder-weapon',
    'spanish_alternate: true',
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    `permalink: ${permalink}`,
    'alternate_urls:',
    '  ko: /kr/wonder-weapon/',
    '  en: /en/wonder-weapon/',
    '  ja: /jp/wonder-weapon/',
    '  es: /es/wonder-weapon/',
    "  'zh-CN': /cn/wonder-weapon/",
    '---',
    '{% include wonder-weapon-body.html %}',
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

function buildDetailLangTargets(domain, slug) {
  return {
    kr: `/kr/${domain}/${slug}/`,
    en: `/en/${domain}/${slug}/`,
    jp: `/jp/${domain}/${slug}/`,
    es: `/es/${domain}/${slug}/`,
    cn: `/cn/${domain}/${slug}/`
  };
}

function renderRootRedirectPage(lang, permalinkPath = `/${lang}/wonder-weapon/`) {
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
    '      var next = "/wonder-weapon/" + (query ? ("?" + query) : "");',
    '      window.location.replace(next);',
    '    })();',
    '  </script>',
    `  <noscript><meta http-equiv="refresh" content="0; url=/wonder-weapon/?lang=${lang}"></noscript>`,
    `  <a href="/wonder-weapon/?lang=${lang}">Continue</a>`,
    '</body>',
    '</html>',
    ''
  ].join('\n');
}

function buildExpectedFiles(wonderData, seoMeta, slugMap) {
  const expected = new Map();
  const slugOwner = new Map();
  const redirectOwner = new Map();
  const optionNames = sortByCodePoint(wonderData.options);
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
        obsoleteParams: ['weapon']
      })
    );
    expected.set(fileRel, content);
  };

  for (const lang of LIST_PAGE_LANGS) {
    const langMeta = seoMeta[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing wonder-weapon seo-meta language: ${lang}`);
    }
    const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, 'index.html')));
    const content = normalizeNewline(
      renderWeaponListPage({
        lang,
        title: langMeta.list_title,
        description: langMeta.list_description
      })
    );
    expected.set(fileRel, content);
  }

  for (const krName of optionNames) {
    const weaponEntry = wonderData.matchWeapons?.[krName];
    if (!weaponEntry || typeof weaponEntry !== 'object') {
      throw new Error(`Missing weapon entry for "${krName}" in window.matchWeapons`);
    }

    const slugEntry = slugMap[krName];
    const slug = slugEntry.slug;
    const aliasSlugs = slugEntry.aliases;

    const previousOwner = slugOwner.get(slug);
    if (previousOwner && previousOwner !== krName) {
      throw new Error(`Wonder weapon slug collision: "${slug}" is used by "${previousOwner}" and "${krName}".`);
    }
    slugOwner.set(slug, krName);

    for (const alias of aliasSlugs) {
      const aliasOwner = slugOwner.get(alias);
      if (aliasOwner && aliasOwner !== krName) {
        throw new Error(`Wonder weapon alias collision: "${alias}" is used by "${aliasOwner}" and "${krName}".`);
      }
      slugOwner.set(alias, krName);
    }

    const imagePath = getImagePath(krName);

    for (const lang of DETAIL_LANGS) {
      const displayName = getDisplayName(krName, lang, weaponEntry);
      const titleTemplate = seoMeta[lang].title;
      const descriptionTemplate = seoMeta[lang].description;

      const title = titleTemplate.replaceAll('{name}', displayName);
      const description = descriptionTemplate.replaceAll('{name}', displayName);

      const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, `${slug}.html`)));
      const content = normalizeNewline(
        renderWeaponPage({
          lang,
          slug,
          weaponKrName: krName,
          title,
          description,
          imagePath
        })
      );
      expected.set(fileRel, content);
    }

    const canonicalKoPath = `/kr/wonder-weapon/${slug}/`;
    addRedirectStub(`/wonder-weapon/${slug}/`, canonicalKoPath, buildDetailLangTargets('wonder-weapon', slug));

    for (const alias of aliasSlugs) {
      addRedirectStub(`/wonder-weapon/${alias}/`, canonicalKoPath, buildDetailLangTargets('wonder-weapon', slug));
      addRedirectStub(`/kr/wonder-weapon/${alias}/`, canonicalKoPath);
      addRedirectStub(`/en/wonder-weapon/${alias}/`, `/en/wonder-weapon/${slug}/`);
      addRedirectStub(`/jp/wonder-weapon/${alias}/`, `/jp/wonder-weapon/${slug}/`);
    }
  }

  for (const lang of ROOT_REDIRECT_LANGS) {
    const rootFileRel = toPosix(path.relative(ROOT, path.join(ROOT_STUB_DIR, `${lang}-index.html`)));
    const rootContent = normalizeNewline(renderRootRedirectPage(lang, `/${lang}/wonder-weapon/`));
    expected.set(rootFileRel, rootContent);
  }

  return expected;
}

function main() {
  const mode = parseMode();

  const wonderData = loadWonderData();
  const slugMap = loadSlugMap(wonderData);
  const seoMeta = readJson(seoMetaPath);
  ensureSeoMetaShape(seoMeta);
  const expectedFiles = buildExpectedFiles(wonderData, seoMeta, slugMap);

  if (mode.check) {
    runCheck(expectedFiles, OUTPUT_DIR, 'Wonder Weapon');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'wonder-weapon');
}

main();
