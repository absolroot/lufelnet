#!/usr/bin/env node

import { generateLocalizedPages, IMAGE_PATH, yamlQuote } from './localized-pages.mjs';

function renderAstrolabePage({ lang, title, description }) {
  const permalink = `/${lang}/astrolabe/`;
  const altKo = '/kr/astrolabe/';
  const altEn = '/en/astrolabe/';
  const altJp = '/jp/astrolabe/';
  const altZhCn = '/cn/astrolabe/';

  return [
    '---',
    'layout: default',
    'custom_css: []',
    'custom_js: []',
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
    `  'zh-CN': ${altZhCn}`,
    '---',
    '{% include astrolabe-body.html %}',
    ''
  ].join('\n');
}

generateLocalizedPages('astrolabe', renderAstrolabePage);
