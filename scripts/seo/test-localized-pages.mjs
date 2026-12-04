import assert from 'node:assert/strict';
import { buildExpectedFiles } from './localized-pages.mjs';
import { buildSyncedSlugMap } from './sync-character-slugs.mjs';
import { extendPersonaSlugs } from './generate-persona-pages.mjs';
import { buildArticleFiles } from './generate-article-pages.mjs';

const es = { title: 'Guía', description: 'Guía de prueba' };
const jp = { title: '攻略', description: 'テスト用の攻略' };
const render = ({ lang, title }) => [
  '---', 'language: ' + lang, 'title: ' + title, 'permalink: /' + lang + '/test/',
  'alternate_urls:', '  en: /en/test/', '---', ''
].join('\n');
const generate = meta => [...buildExpectedFiles(meta, 'pages/test', render, 'test').values()];

const [solo] = generate({ es, published_languages: ['es'] });
assert.match(solo, /alternate_urls:\n  es: \/es\/test\/\n---/);
assert.doesNotMatch(solo, /\/en\//);
const bilingual = generate({ jp, es, published_languages: ['jp', 'es'] });
assert.equal(bilingual.length, 2);
for (const page of bilingual) assert.match(page, /alternate_urls:\n  ja: \/jp\/test\/\n  es: \/es\/test\/\n---/);
for (const languages of [[], ['es', 'es'], ['zz'], ['jp', 'es']]) {
  assert.throws(() => generate({ es, published_languages: languages }));
}
assert.throws(() => generate({ es }), /Missing seo meta language entry/);
const listMeta = Object.fromEntries(['kr', 'en', 'jp', 'cn', 'es'].map(lang => [lang, es]));
const article = { id: 'prueba', languages: ['es'], titles: { es: 'Guía' }, descriptions: { es: 'Una prueba' } };
const files = buildArticleFiles(listMeta, [article], {});
assert.equal(files.size, 6);
const spanishArticle = files.get('pages/article/es/prueba.html');
assert.match(spanishArticle, /alternate_urls:\n  es: \/es\/article\/prueba\/\n---/);
assert.doesNotMatch(spanishArticle, /\/en\//);
const previewCharacters = buildSyncedSlugMap(['primera', 'segunda'], {
  primera: { name: 'primera' }, segunda: { name: 'segunda', id: 14 }
}, { primera: { slug: 'primera', aliases: ['antigua'] } });
assert.deepEqual(previewCharacters.primera, { slug: 'primera', aliases: ['antigua'] });
assert.equal(previewCharacters.segunda.slug, 'character-14');
const registered = { hada: { slug: 'hada', aliases: ['fairy'] } };
const joined = extendPersonaSlugs(['hada', 'nueva'], {
  hada: { id: 4, name_en: 'Revised name' }, nueva: { id: 5, name_es: 'Nueva' },
}, registered);
assert.deepEqual(joined.hada, registered.hada);
assert.deepEqual(joined.nueva, { slug: 'persona-5', aliases: [] });
assert.throws(() => extendPersonaSlugs(['hada', 'nueva'], { nueva: { name_en: 'Fairy' } }, registered), /collision/);
console.log('Localized page generation passed for independent and shared editions.');
