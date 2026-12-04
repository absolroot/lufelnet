#!/usr/bin/env node

import { generateLocalizedPages, IMAGE_PATH, yamlQuote } from './localized-pages.mjs';

function renderDefenseCalcPage({ lang, title, description }) {
  const permalink = `/${lang}/defense-calc/`;
  const altKo = '/kr/defense-calc/';
  const altEn = '/en/defense-calc/';
  const altJp = '/jp/defense-calc/';

  return [
    '---',
    'layout: default',
    'custom_css: []',
    'custom_js: [tooltip, character/spoiler-state, character/character-list, defense/defense-i18n]',
    'custom_data: [tooltip.js, calc/boss.js, calc/defense-data.js,',
    '  /data/character_info.js]',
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
    '{% include defense-calc-body.html %}',
    ''
  ].join('\n');
}

generateLocalizedPages('defense-calc', renderDefenseCalcPage);
