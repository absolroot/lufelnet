#!/usr/bin/env node

import { generateLocalizedPages, IMAGE_PATH, yamlQuote } from './localized-pages.mjs';

function renderPullCalcPage({ lang, title, description }) {
  const permalink = `/${lang}/pull-calc/`;
  const altKo = '/kr/pull-calc/';
  const altEn = '/en/pull-calc/';
  const altJp = '/jp/pull-calc/';

  return [
    '---',
    'layout: default',
    'custom_css: []',
    'custom_js: [tooltip, character/character-list]',
    'custom_data: [/data/character_info.js]',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    `permalink: ${permalink}`,
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  jp: ${altJp}`,
    '---',
    '{% include pull-calc-body.html %}',
    ''
  ].join('\n');
}

generateLocalizedPages('pull-calc', renderPullCalcPage);
