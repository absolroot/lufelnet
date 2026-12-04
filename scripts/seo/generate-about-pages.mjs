#!/usr/bin/env node

import { generateLocalizedPages, IMAGE_PATH, yamlQuote } from './localized-pages.mjs';

function renderAboutPage({ lang, title, description }) {
  const permalink = `/${lang}/about/`;
  const altKo = '/kr/about/';
  const altEn = '/en/about/';
  const altJp = '/jp/about/';

  return [
    '---',
    'layout: default',
    'custom_css: [about]',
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
    `  ja: ${altJp}`,
    '  zh-CN: /cn/about/',
    '---',
    '{% include about-body.html %}',
    ''
  ].join('\n');
}

generateLocalizedPages('about', renderAboutPage);
