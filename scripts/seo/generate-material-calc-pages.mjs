#!/usr/bin/env node

import { generateLocalizedPages, IMAGE_PATH, yamlQuote } from './localized-pages.mjs';

function renderMaterialCalcPage({ lang, title, description }) {
  const permalink = `/${lang}/material-calc/`;
  const altKo = '/kr/material-calc/';
  const altEn = '/en/material-calc/';
  const altJp = '/jp/material-calc/';

  return [
    '---',
    'layout: default',
    'custom_css: [character]',
    'custom_js: [character/spoiler-state]',
    'custom_data: []',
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
    '{% include material-calc-body.html %}',
    ''
  ].join('\n');
}

generateLocalizedPages('material-calc', renderMaterialCalcPage);
