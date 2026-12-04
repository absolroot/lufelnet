import path from 'path';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { yamlQuote } from './page-files.mjs';
import { ROOT, normalizeNewline, parseMode, readJson, runCheck, runGenerate, toPosix } from './page-files.mjs';
export { yamlQuote } from './page-files.mjs';

const LANGS = ['kr', 'en', 'jp', 'cn'];
export const IMAGE_PATH = '/assets/img/home/SEO.png';

export function initialPageLabels(slug, lang, keys, section = 'initial_labels') {
  const filename = path.join(ROOT, 'i18n', 'pages', slug, lang + '.js');
  const window = {};
  vm.runInNewContext(readFileSync(filename, 'utf8'), { window }, { filename });
  const dictionary = window['I18N_PAGE_' + slug.toUpperCase().replaceAll('-', '_') + '_' + lang.toUpperCase()];
  return [section + ':', ...keys.map(key => {
    const value = dictionary?.[key];
    if (typeof value !== 'string' || !value.trim()) throw new Error(`Missing ${slug} label ${lang}.${key}`);
    return `  ${key}: ${yamlQuote(value)}`;
  })];
}

export function publishedLanguages(languages, defaults) {
  if (languages === undefined) return defaults;
  const supported = [...LANGS, 'es'];
  if (!Array.isArray(languages) || !languages.length || new Set(languages).size !== languages.length ||
      !languages.every(lang => supported.includes(lang))) {
    throw new Error('published_languages must contain distinct supported language codes.');
  }
  return languages;
}

function pageLanguages(meta) {
  return publishedLanguages(meta.published_languages, meta.es ? [...LANGS, 'es'] : LANGS);
}

function ensureSeoMetaShape(meta, slug) {
  for (const lang of pageLanguages(meta)) {
    const langMeta = meta?.[lang];
    if (!langMeta || typeof langMeta !== 'object') {
      throw new Error(`Missing seo meta language entry: ${lang}`);
    }
    if (typeof langMeta.title !== 'string' || !langMeta.title) {
      throw new Error(`i18n/pages/${slug}/seo-meta.json missing valid title for ${lang}.`);
    }
    if (typeof langMeta.description !== 'string' || !langMeta.description) {
      throw new Error(`i18n/pages/${slug}/seo-meta.json missing valid description for ${lang}.`);
    }
  }
}

export function buildExpectedFiles(seoMeta, outputDir, renderPage, slug) {
  const expected = new Map();
  ensureSeoMetaShape(seoMeta, slug);
  const languages = pageLanguages(seoMeta);

  for (const lang of languages) {
    const title = seoMeta[lang].title;
    const description = seoMeta[lang].description;

    const fileRel = toPosix(path.relative(ROOT, path.join(outputDir, lang, 'index.html')));
    const content = normalizeNewline(
      renderPage({ lang, title, description, languages })
    );
    expected.set(fileRel, content);
  }

  if (languages.includes('es') || seoMeta.published_languages) {
    const routes = new Map();
    const codes = { kr: 'ko', en: 'en', jp: 'ja', cn: 'zh-CN', es: 'es' };
    for (const content of expected.values()) {
      const lang = content.match(/^language: (.+)$/m)?.[1];
      const url = content.match(/^permalink: (.+)$/m)?.[1];
      if (!codes[lang] || !url?.startsWith('/' + lang + '/')) {
        throw new Error('Invalid localized permalink for ' + slug);
      }
      routes.set(codes[lang], url);
    }
    const alternates = [...routes].map(([code, url]) => '  ' + code + ': ' + url).join('\n');
    for (const [file, content] of expected) {
      const scope = languages.includes('es') ? 'i18n_scope: ' + slug + '\nspanish_alternate: true\n' : '';
      const section = scope + 'alternate_urls:\n' + alternates + '\n';
      if (!/^alternate_urls:\n(?:  [^\n]+\n)+/m.test(content)) throw new Error('Missing alternate_urls in '+file);
      expected.set(file, content.replace(/^alternate_urls:\n(?:  [^\n]+\n)+/m, section));
    }
  }

  return expected;
}

export function generateLocalizedPages(slug, renderPage) {
  const outputDir = path.join(ROOT, 'pages', slug);
  const seoMetaPath = path.join(ROOT, 'i18n', 'pages', slug, 'seo-meta.json');
  const label = slug[0].toUpperCase() + slug.slice(1);
  const mode = parseMode();

  const seoMeta = readJson(seoMetaPath);
  const expectedFiles = buildExpectedFiles(seoMeta, outputDir, renderPage, slug);

  if (mode.check) {
    runCheck(expectedFiles, outputDir, label);
    return;
  }

  runGenerate(expectedFiles, outputDir, slug);
}
