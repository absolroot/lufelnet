#!/usr/bin/env node

/**
 * generate-persona-pages.mjs
 *
 * Generates static SEO pages for persona detail pages and language root redirects.
 *
 * Usage:
 *   node scripts/seo/generate-persona-pages.mjs
 *   node scripts/seo/generate-persona-pages.mjs --check
 *   node scripts/seo/generate-persona-pages.mjs --generate-slugs
 */

import { renderDetailRedirectStub } from './detail-redirect.mjs';
import { normalizeNewline, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'persona');
const ROOT_STUB_DIR = path.join(OUTPUT_DIR, 'roots');

const DETAIL_LANGS = ['kr', 'en', 'jp', 'cn'];
const LIST_PAGE_LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const ROOT_REDIRECT_LANGS = [];

const orderPath = path.join(ROOT, 'data', 'persona', 'order.js');
const nonorderPath = path.join(ROOT, 'data', 'persona', 'nonorder.js');
const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'persona', 'seo-meta.json');
const slugMapPath = path.join(ROOT, '_data', 'persona_slugs.json');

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
  for (const lang of LIST_PAGE_LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title.includes('{name}')) {
      throw new Error(`i18n/pages/persona/seo-meta.json missing valid title template for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description.includes('{name}')) {
      throw new Error(`i18n/pages/persona/seo-meta.json missing valid description template for ${lang}.`);
    }
    if (typeof langMeta.list_title !== 'string' || !langMeta.list_title.trim()) {
      throw new Error(`i18n/pages/persona/seo-meta.json missing valid list_title for ${lang}.`);
    }
    if (typeof langMeta.list_description !== 'string' || !langMeta.list_description.trim()) {
      throw new Error(`i18n/pages/persona/seo-meta.json missing valid list_description for ${lang}.`);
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

/**
 * Load persona data from order.js, nonorder.js, and individual persona files.
 */
function loadPersonaData() {
  // Load order list
  const orderCode = fs.readFileSync(orderPath, 'utf8');
  const orderSandbox = { window: {} };
  vm.runInNewContext(orderCode, orderSandbox, { timeout: 5000 });
  const personaOrder = orderSandbox.window.personaOrder || [];

  // Load nonorder list
  const nonorderCode = fs.readFileSync(nonorderPath, 'utf8');
  const nonorderSandbox = { window: {} };
  vm.runInNewContext(nonorderCode, nonorderSandbox, { timeout: 5000 });
  const personaNonOrder = nonorderSandbox.window.personaNonOrder || [];

  // Build mapping of name -> file path
  const allPersonas = [];
  const personaFilePaths = new Map();

  for (const name of personaOrder) {
    allPersonas.push(name);
    personaFilePaths.set(name, path.join(ROOT, 'data', 'persona', `${name}.js`));
  }
  for (const name of personaNonOrder) {
    allPersonas.push(name);
    personaFilePaths.set(name, path.join(ROOT, 'data', 'persona', 'nonorder', `${name}.js`));
  }

  if (allPersonas.length === 0) {
    throw new Error('No personas found in order.js / nonorder.js');
  }

  // Load individual persona data files via VM sandbox
  const personaData = {};
  for (const [name, filePath] of personaFilePaths.entries()) {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing persona data file: ${filePath}`);
    }
    const code = fs.readFileSync(filePath, 'utf8');
    const sandbox = { window: { personaFiles: {} } };
    vm.runInNewContext(code, sandbox, { timeout: 5000 });
    const entry = sandbox.window.personaFiles[name];
    if (!entry || typeof entry !== 'object') {
      throw new Error(`Persona data file did not set personaFiles["${name}"]: ${filePath}`);
    }
    personaData[name] = entry;
  }

  return { allPersonas, personaData };
}

function loadSlugMap(allPersonas, mapRaw = readJson(slugMapPath)) {
  if (!mapRaw || typeof mapRaw !== 'object' || Array.isArray(mapRaw)) {
    throw new Error('_data/persona_slugs.json must be an object map.');
  }

  const normalizedMap = {};
  const personaSet = new Set(allPersonas);

  for (const [krName, entry] of Object.entries(mapRaw)) {
    if (!personaSet.has(krName)) {
      throw new Error(`Slug map contains unknown persona key: "${krName}"`);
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

  for (const krName of allPersonas) {
    if (!normalizedMap[krName]) {
      throw new Error(`Missing slug map entry for "${krName}". Add it to _data/persona_slugs.json`);
    }
  }

  return normalizedMap;
}

function getDisplayName(krName, lang, entry) {
  if (lang === 'kr') {
    return normalizeName(entry?.name) || krName;
  }
  if (lang === 'en') {
    return normalizeName(entry?.name_en) || krName;
  }
  if (lang === 'jp') {
    return normalizeName(entry?.name_jp) || normalizeName(entry?.name_en) || krName;
  }
  if (lang === 'cn') {
    return normalizeName(entry?.name_cn) || normalizeName(entry?.name) || krName;
  }
  return krName;
}

function getImagePath(krName) {
  return `/assets/img/persona/${encodeURIComponent(krName)}.webp`;
}

function renderPersonaPage({ lang, slug, personaKrName, title, description, imagePath, spanish }) {
  const permalink = `/${lang}/persona/${slug}/`;
  const altKo = `/kr/persona/${slug}/`;
  const altEn = `/en/persona/${slug}/`;
  const altJp = `/jp/persona/${slug}/`;
  const altCn = `/cn/persona/${slug}/`;
  return [
    '---',
    'layout: default',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(imagePath)}`,
    `language: ${lang}`,
    `permalink: ${permalink}`,
    `persona_kr_name: ${yamlQuote(personaKrName)}`,
    `persona_slug: ${slug}`,
    ...(spanish ? ['spanish_alternate: true', 'i18n_scope: persona'] : []),
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ${spanish ? 'ja' : 'jp'}: ${altJp}`,
    `  'zh-CN': ${altCn}`,
    ...(spanish ? [`  es: /es/persona/${slug}/`] : []),
    '---',
    '{% include persona-body.html %}',
    ''
  ].join('\n');
}

function renderPersonaListPage({ lang, title, description }) {
  const permalink = `/${lang}/persona/`;
  return [
    '---',
    'layout: default',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    'image: "/assets/img/home/SEO.png"',
    `language: ${lang}`,
    `permalink: ${permalink}`,
    'spanish_alternate: true',
    'i18n_scope: persona',
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    'alternate_urls:',
    '  ko: /kr/persona/',
    '  en: /en/persona/',
    '  ja: /jp/persona/',
    "  'zh-CN': /cn/persona/",
    '  es: /es/persona/',
    '---',
    '{% include persona-body.html %}',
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
    cn: `/cn/${domain}/${slug}/`
  };
}

function renderRootRedirectPage(lang, permalinkPath = `/${lang}/persona/`) {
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
    '      var next = "/persona/" + (query ? ("?" + query) : "");',
    '      window.location.replace(next);',
    '    })();',
    '  </script>',
    `  <noscript><meta http-equiv="refresh" content="0; url=/persona/?lang=${lang}"></noscript>`,
    `  <a href="/persona/?lang=${lang}">Continue</a>`,
    '</body>',
    '</html>',
    ''
  ].join('\n');
}

function buildExpectedFiles(allPersonas, personaData, seoMeta, slugMap) {
  const spanishNames = readJson(path.join(ROOT, '_data/persona_es_names.json'));
  const skillsContext = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/kr/wonder/skills.js'), 'utf8'), skillsContext);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/es/wonder/skills.js'), 'utf8'), skillsContext);
  const recommendedSkills = skillsContext.window.personaSkillList;
  const expected = new Map();
  const slugOwner = new Map();
  const redirectOwner = new Map();
  const personaNames = sortByCodePoint(allPersonas);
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
        obsoleteParams: ['name', 'persona']
      })
    );
    expected.set(fileRel, content);
  };

  for (const lang of LIST_PAGE_LANGS) {
    const langMeta = seoMeta[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing persona seo-meta language: ${lang}`);
    }
    const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, 'index.html')));
    const content = normalizeNewline(
      renderPersonaListPage({
        lang,
        title: langMeta.list_title,
        description: langMeta.list_description
      })
    );
    expected.set(fileRel, content);
  }

  for (const krName of personaNames) {
    const personaEntry = personaData[krName];
    if (!personaEntry || typeof personaEntry !== 'object') {
      throw new Error(`Missing persona data entry for "${krName}" in personaData`);
    }

    const slugEntry = slugMap[krName];
    const slug = slugEntry.slug;
    const aliasSlugs = slugEntry.aliases;

    const previousOwner = slugOwner.get(slug);
    if (previousOwner && previousOwner !== krName) {
      throw new Error(`Persona slug collision: "${slug}" is used by "${previousOwner}" and "${krName}".`);
    }
    slugOwner.set(slug, krName);

    for (const alias of aliasSlugs) {
      const aliasOwner = slugOwner.get(alias);
      if (aliasOwner && aliasOwner !== krName) {
        throw new Error(`Persona alias collision: "${alias}" is used by "${aliasOwner}" and "${krName}".`);
      }
      slugOwner.set(alias, krName);
    }

    const imagePath = getImagePath(krName);

    const spanish = personaEntry.es_detail_ready === true;
    if (spanish) {
      const requireTranslation = (entry, field) => {
        if (!entry?.[`${field}_es`]?.trim()) throw new Error(`Missing Spanish ${field} for ${krName}: ${entry?.name_en || entry?.name || field}`);
      };
      requireTranslation(personaEntry, 'name');
      if (spanishNames[krName] !== personaEntry.name_es) {
        throw new Error(`Spanish Persona list and detail names differ for ${krName}: ${spanishNames[krName]} / ${personaEntry.name_es}`);
      }
      for (const field of ['tier_desc', 'comment']) {
        if (personaEntry[field]?.trim() || personaEntry[`${field}_en`]?.trim()) requireTranslation(personaEntry, field);
      }
      for (const skill of [...(personaEntry.passive_skill || []), ...(personaEntry.innate_skill || []), personaEntry.uniqueSkill, personaEntry.highlight]) {
        if (!skill) continue;
        if (skill.name || skill.name_en || skill.desc || skill.desc_en) requireTranslation(skill, 'name');
        if (skill.desc || skill.desc_en) requireTranslation(skill, 'desc');
      }
      for (const skill of personaEntry.recommendSkill || []) {
        const displayedSkill = recommendedSkills[skill.name];
        if (!displayedSkill) continue; // The global guide only renders registered skill cards.
        requireTranslation(displayedSkill, 'name');
        requireTranslation(displayedSkill, 'description');
      }
    }
    for (const lang of spanish ? [...DETAIL_LANGS, 'es'] : DETAIL_LANGS) {
      const displayName = lang === 'es' ? personaEntry.name_es : getDisplayName(krName, lang, personaEntry);
      const titleTemplate = seoMeta[lang].title;
      const descriptionTemplate = seoMeta[lang].description;

      const title = titleTemplate.replaceAll('{name}', displayName);
      const description = descriptionTemplate.replaceAll('{name}', displayName);

      const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, `${slug}.html`)));
      const content = normalizeNewline(
        renderPersonaPage({
          lang,
          slug,
          personaKrName: krName,
          title,
          description,
          spanish,
          imagePath
        })
      );
      expected.set(fileRel, content);
    }

    const canonicalKoPath = `/kr/persona/${slug}/`;
    const languageTargets = buildDetailLangTargets('persona', slug);
    if (spanish) languageTargets.es = `/es/persona/${slug}/`;
    addRedirectStub(`/persona/${slug}/`, canonicalKoPath, languageTargets);

    for (const alias of aliasSlugs) {
      addRedirectStub(`/persona/${alias}/`, canonicalKoPath, languageTargets);
      addRedirectStub(`/kr/persona/${alias}/`, canonicalKoPath);
      addRedirectStub(`/en/persona/${alias}/`, `/en/persona/${slug}/`);
      addRedirectStub(`/jp/persona/${alias}/`, `/jp/persona/${slug}/`);
      if (spanish) addRedirectStub(`/es/persona/${alias}/`, languageTargets.es);
    }
  }

  for (const lang of ROOT_REDIRECT_LANGS) {
    const rootFileRel = toPosix(path.relative(ROOT, path.join(ROOT_STUB_DIR, `${lang}-index.html`)));
    const rootContent = normalizeNewline(renderRootRedirectPage(lang, `/${lang}/persona/`));
    expected.set(rootFileRel, rootContent);
  }

  return expected;
}

export function extendPersonaSlugs(allPersonas, personaData, existing) {
  const registered = loadSlugMap(Object.keys(existing), existing);
  const slugMap = {};
  const slugOwners = new Map();
  for (const krName of sortByCodePoint(allPersonas)) {
    const persona = personaData[krName];
    const stableId = String(persona?.id || '');
    const newSlug = slugify(persona?.name_en || '') || (/^\d+$/.test(stableId) ? 'persona-' + stableId : '');
    const entry = registered[krName] || { slug: newSlug, aliases: [] };
    if (!entry.slug) throw new Error('Register a stable Persona slug for ' + krName);
    for (const urlKey of [entry.slug, ...entry.aliases]) {
      if (slugOwners.has(urlKey)) throw new Error('Persona slug or alias collision: ' + urlKey);
      slugOwners.set(urlKey, krName);
    }
    slugMap[krName] = entry;
  }
  for (const krName of Object.keys(registered)) {
    if (!slugMap[krName]) throw new Error('Unknown registered Persona: ' + krName);
  }

  return slugMap;
}

function runGenerateSlugs(allPersonas, personaData) {
  const existing = fs.existsSync(slugMapPath) ? readJson(slugMapPath) : {};
  const slugMap = extendPersonaSlugs(allPersonas, personaData, existing);
  const json = JSON.stringify(slugMap, null, 2) + '\n';
  fs.mkdirSync(path.dirname(slugMapPath), { recursive: true });
  fs.writeFileSync(slugMapPath, json, 'utf8');
  console.log(`Generated ${Object.keys(slugMap).length} persona slugs in ${toPosix(path.relative(ROOT, slugMapPath))}`);
}

function parseMode() {
  const args = process.argv.slice(2);
  const known = new Set(['--check', '--generate-slugs']);
  for (const arg of args) {
    if (!known.has(arg)) {
      console.error(`Unknown argument: ${arg}`);
      process.exit(1);
    }
  }
  return {
    check: args.includes('--check'),
    generateSlugs: args.includes('--generate-slugs')
  };
}

function main() {
  const mode = parseMode();

  const { allPersonas, personaData } = loadPersonaData();

  if (mode.generateSlugs) {
    runGenerateSlugs(allPersonas, personaData);
    return;
  }

  const slugMap = loadSlugMap(allPersonas);
  const seoMeta = readJson(seoMetaPath);
  ensureSeoMetaShape(seoMeta);
  const expectedFiles = buildExpectedFiles(allPersonas, personaData, seoMeta, slugMap);

  if (mode.check) {
    runCheck(expectedFiles, OUTPUT_DIR, 'Persona');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'persona');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) main();
