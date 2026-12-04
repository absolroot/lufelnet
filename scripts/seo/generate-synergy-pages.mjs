#!/usr/bin/env node

/**
 * generate-synergy-pages.mjs
 *
 * Generates static SEO pages for synergy characters and language root redirects.
 *
 * Usage:
 *   node scripts/seo/generate-synergy-pages.mjs
 *   node scripts/seo/generate-synergy-pages.mjs --check
 */

import { renderDetailRedirectStub } from './detail-redirect.mjs';
import { normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix, yamlQuote } from './page-files.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const OUTPUT_DIR = path.join(ROOT, 'pages', 'synergy');
const ROOT_STUB_DIR = path.join(OUTPUT_DIR, 'roots');

const CHARACTER_LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const LIST_PAGE_LANGS = ['kr', 'en', 'jp', 'cn', 'es'];
const ROOT_REDIRECT_LANGS = [];

const friendNumPath = path.join(ROOT, 'apps', 'synergy', 'friends', 'friend_num.json');
const cyberFriendNumPath = path.join(ROOT, 'apps', 'synergy', 'friends', 'cyber_freind_num.json');
const charInfoPath = path.join(ROOT, 'data', 'character_info.js');
const seoMetaPath = path.join(ROOT, 'i18n', 'pages', 'synergy', 'seo-meta.json');
const spanishTabs = readJson(path.join(ROOT, '_data', 'synergy_tabs.json')).es;

// Characters not in characterData that need name overrides
const NAME_OVERRIDES = {
  메로페: { name_en: 'Merope', name_jp: 'メロペ' }
};

function sortByCodePoint(values) {
  return [...values].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return readJson(filePath);
}

function mergeFriendNum(...sources) {
  const merged = {};
  for (const source of sources) {
    for (const [name, entry] of Object.entries(source || {})) {
      merged[name] = {
        ...(merged[name] || {}),
        ...(entry || {})
      };
    }
  }
  return merged;
}

function parseCharacterData(src) {
  const match = src.match(/Object\.assign\(\s*window\.characterData\s*,\s*(\{[\s\S]*\})\s*\)\s*;/);
  if (!match) {
    throw new Error('Could not parse data/character_info.js (Object.assign block not found).');
  }
  const fn = new Function(`return (${match[1]});`);
  return fn();
}

function ensureSeoMetaShape(meta) {
  for (const lang of CHARACTER_LANGS) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title.includes('{name}')) {
      throw new Error(`i18n/pages/synergy/seo-meta.json missing valid title template for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description.includes('{name}')) {
      throw new Error(`i18n/pages/synergy/seo-meta.json missing valid description template for ${lang}.`);
    }
    if (typeof langMeta.list_title !== 'string' || !langMeta.list_title.trim()) {
      throw new Error(`i18n/pages/synergy/seo-meta.json missing valid list_title for ${lang}.`);
    }
    if (typeof langMeta.list_description !== 'string' || !langMeta.list_description.trim()) {
      throw new Error(`i18n/pages/synergy/seo-meta.json missing valid list_description for ${lang}.`);
    }
  }
}

function slugify(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/['".]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getCodename(krName, friendNum, characterData) {
  const registered = friendNum[krName]?.slug;
  if (registered) {
    if (registered !== slugify(registered)) throw new Error('Invalid synergy slug for ' + krName);
    return registered;
  }

  const charEntry = characterData[krName];
  if (charEntry?.codename) {
    const codename = slugify(charEntry.codename);
    if (!codename) {
      throw new Error(`Invalid codename for "${krName}" in data/character_info.js`);
    }
    return codename;
  }

  const fallbackNameEn = friendNum[krName]?.name_en;
  if (fallbackNameEn) {
    const codename = slugify(fallbackNameEn);
    if (!codename) {
      throw new Error(`Invalid name_en fallback for "${krName}" in apps/synergy/friends/friend_num.json`);
    }
    return codename;
  }

  throw new Error(
    `Cannot resolve codename for "${krName}". Register a stable slug in friend_num.json.`
  );
}

function getCodenameAliases(krName, characterData, canonicalCodename) {
  const charEntry = characterData[krName];
  const aliases = [];
  const seen = new Set();
  const codenameEnSlug = slugify(String(charEntry?.codename_en || '').trim());
  if (codenameEnSlug && codenameEnSlug !== canonicalCodename && !seen.has(codenameEnSlug)) {
    seen.add(codenameEnSlug);
    aliases.push(codenameEnSlug);
  }
  return aliases;
}

function getDisplayName(krName, lang, friendNum, characterData) {
  if (lang === 'kr') return krName;

  const override = NAME_OVERRIDES[krName];
  const fnEntry = friendNum[krName];
  const charEntry = characterData[krName];

  if (lang === 'es') return spanishTabs[krName]?.name || charEntry?.name_es || getDisplayName(krName, 'en', friendNum, characterData);

  if (lang === 'en') {
    return (
      override?.name_en ||
      fnEntry?.name_en ||
      charEntry?.name_en ||
      krName
    );
  }

  if (lang === 'jp') {
    return (
      override?.name_jp ||
      fnEntry?.name_jp ||
      charEntry?.name_jp ||
      override?.name_en ||
      fnEntry?.name_en ||
      charEntry?.name_en ||
      krName
    );
  }

  if (lang === 'cn') {
    return (
      override?.name_cn ||
      fnEntry?.name_cn ||
      charEntry?.name_cn ||
      krName
    );
  }

  return krName;
}

function getImagePath(krName, friendNum) {
  const fnEntry = friendNum[krName];
  if (fnEntry?.img_color) {
    return `/assets/img/synergy/face/${fnEntry.img_color}`;
  }
  if (fnEntry?.img) {
    return `/assets/img/synergy/face_black/${fnEntry.img}`;
  }
  return '/assets/img/logo/lufel.png';
}

function isActiveCharacter(entry) {
  return !(entry?.inactive && entry?.num === 0);
}

function renderCharacterPage({ lang, codename, title, description, imagePath }) {
  const permalink = lang === 'kr' ? `/kr/synergy/${codename}/` : `/${lang}/synergy/${codename}/`;
  const altKo = `/kr/synergy/${codename}/`;
  const altEn = `/en/synergy/${codename}/`;
  const altJp = `/jp/synergy/${codename}/`;
  const altCn = `/cn/synergy/${codename}/`;

  return [
    '---',
    'layout: default',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(imagePath)}`,
    `language: ${lang}`,
    `permalink: ${permalink}`,
    `synergy_character: ${codename}`,
    'i18n_scope: synergy',
    'spanish_alternate: true',
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  ja: ${altJp}`,
    `  'zh-CN': ${altCn}`,
    `  es: /es/synergy/${codename}/`,
    '---',
    '{% include synergy-body.html %}',
    ''
  ].join('\n');
}

function renderListPage({ lang, title, description }) {
  const permalink = lang === 'kr' ? '/kr/synergy/' : `/${lang}/synergy/`;
  return [
    '---',
    'layout: default',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    'image: "/assets/img/home/SEO.png"',
    `language: ${lang}`,
    `permalink: ${permalink}`,
    'i18n_scope: synergy',
    'spanish_alternate: true',
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    'alternate_urls:',
    '  ko: /kr/synergy/',
    '  en: /en/synergy/',
    '  ja: /jp/synergy/',
    "  'zh-CN': /cn/synergy/",
    '  es: /es/synergy/',
    '---',
    '{% include synergy-body.html %}',
    ''
  ].join('\n');
}

function renderRootRedirectPage(lang, permalinkPath = `/${lang}/synergy/`) {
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
    '      var next = "/synergy/" + (query ? ("?" + query) : "");',
    '      window.location.replace(next);',
    '    })();',
    '  </script>',
    `  <noscript><meta http-equiv="refresh" content="0; url=/synergy/?lang=${lang}"></noscript>`,
    `  <a href="/synergy/?lang=${lang}">Continue</a>`,
    '</body>',
    '</html>',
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

function buildExpectedFiles(friendNum, characterData, seoMeta) {
  const expected = new Map();
  const codenameOwner = new Map();
  const redirectOwner = new Map();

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
        obsoleteParams: ['character']
      })
    );
    expected.set(fileRel, content);
  };

  const activeKrNames = sortByCodePoint(
    Object.keys(friendNum).filter((krName) => isActiveCharacter(friendNum[krName]))
  );

  for (const krName of activeKrNames) {
    const codename = getCodename(krName, friendNum, characterData);
    const aliasSlugs = getCodenameAliases(krName, characterData, codename);

    const previousOwner = codenameOwner.get(codename);
    if (previousOwner && previousOwner !== krName) {
      throw new Error(`Codename collision: "${codename}" is used by "${previousOwner}" and "${krName}".`);
    }
    codenameOwner.set(codename, krName);

    for (const alias of aliasSlugs) {
      const aliasOwner = codenameOwner.get(alias);
      if (aliasOwner && aliasOwner !== krName) {
        throw new Error(`Codename alias collision: "${alias}" is used by "${aliasOwner}" and "${krName}".`);
      }
      codenameOwner.set(alias, krName);
    }

    const imagePath = getImagePath(krName, friendNum);

    for (const lang of CHARACTER_LANGS) {
      const displayName = getDisplayName(krName, lang, friendNum, characterData);
      const titleTemplate = seoMeta[lang].title;
      const descriptionTemplate = seoMeta[lang].description;

      const title = titleTemplate.replaceAll('{name}', displayName);
      const description = descriptionTemplate.replaceAll('{name}', displayName);

      const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, `${codename}.html`)));
      const content = normalizeNewline(
        renderCharacterPage({
          lang,
          codename,
          title,
          description,
          imagePath
        })
      );
      expected.set(fileRel, content);
    }

    const canonicalKoPath = `/kr/synergy/${codename}/`;
    addRedirectStub(`/synergy/${codename}/`, canonicalKoPath, buildDetailLangTargets('synergy', codename));
    for (const alias of aliasSlugs) {
      addRedirectStub(`/synergy/${alias}/`, canonicalKoPath, buildDetailLangTargets('synergy', codename));
      addRedirectStub(`/kr/synergy/${alias}/`, canonicalKoPath);
      addRedirectStub(`/en/synergy/${alias}/`, `/en/synergy/${codename}/`);
      addRedirectStub(`/jp/synergy/${alias}/`, `/jp/synergy/${codename}/`);
      addRedirectStub(`/es/synergy/${alias}/`, `/es/synergy/${codename}/`);
      addRedirectStub(`/cn/synergy/${alias}/`, `/cn/synergy/${codename}/`);
    }
  }

  for (const lang of LIST_PAGE_LANGS) {
    const fileRel = toPosix(path.relative(ROOT, path.join(OUTPUT_DIR, lang, 'index.html')));
    const content = normalizeNewline(
      renderListPage({
        lang,
        title: seoMeta[lang].list_title,
        description: seoMeta[lang].list_description
      })
    );
    expected.set(fileRel, content);
  }

  for (const lang of ROOT_REDIRECT_LANGS) {
    const rootFileRel = toPosix(path.relative(ROOT, path.join(ROOT_STUB_DIR, `${lang}-index.html`)));
    const rootContent = normalizeNewline(renderRootRedirectPage(lang, `/${lang}/synergy/`));
    expected.set(rootFileRel, rootContent);
  }

  return expected;
}

function main() {
  const mode = parseMode();

  const friendNum = readJson(friendNumPath);
  const cyberFriendNum = readJsonIfExists(cyberFriendNumPath);
  const mergedFriendNum = mergeFriendNum(friendNum, cyberFriendNum);
  const charInfoSrc = fs.readFileSync(charInfoPath, 'utf8');
  const characterData = parseCharacterData(charInfoSrc);
  const seoMeta = readJson(seoMetaPath);
  ensureSeoMetaShape(seoMeta);

  const expectedFiles = buildExpectedFiles(mergedFriendNum, characterData, seoMeta);

  if (mode.check) {
    runCheck(expectedFiles, OUTPUT_DIR, 'Synergy');
    return;
  }

  runGenerate(expectedFiles, OUTPUT_DIR, 'synergy');
}

main();
