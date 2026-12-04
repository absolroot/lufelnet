#!/usr/bin/env node

import { generateLocalizedPages, IMAGE_PATH, initialPageLabels, yamlQuote } from './localized-pages.mjs';

function renderSchedulePage({ lang, title, description }) {
  const permalink = `/${lang}/schedule/`;
  const altKo = '/kr/schedule/';
  const altEn = '/en/schedule/';
  const altJp = '/jp/schedule/';

  return [
    '---',
    'layout: default',
    'custom_css: []',
    'custom_js: [tooltip]',
    'custom_data: [/data/character_info.js]',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    ...initialPageLabels('schedule', lang, ['pageTitle', 'navCurrent', 'futureScheduleDisclaimer', 'noticeHtml']),
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    `permalink: ${permalink}`,
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  jp: ${altJp}`,
    '---',
    '{% include schedule-body.html %}',
    ''
  ].join('\n');
}

generateLocalizedPages('schedule', renderSchedulePage);
