#!/usr/bin/env node

import { generateLocalizedPages, IMAGE_PATH, initialPageLabels, yamlQuote } from './localized-pages.mjs';

function renderGalleryPage({ lang, title, description }) {
  const permalink = `/${lang}/gallery/`;
  const altKo = '/kr/gallery/';
  const altEn = '/en/gallery/';
  const altJp = '/jp/gallery/';

  return [
    '---',
    'layout: default',
    'custom_css: []',
    'custom_js: []',
    'custom_data: ["/data/character_info.js"]',
    `title: ${yamlQuote(title)}`,
    `description: ${yamlQuote(description)}`,
    `image: ${yamlQuote(IMAGE_PATH)}`,
    `language: ${lang}`,
    ...initialPageLabels('gallery', lang, ['pageTitle', 'navCurrent', 'tabsLabel', 'tabIllustrations',
      'tabAllOut', 'filterAll', 'filterAllTags', 'searchPlaceholder', 'sortOrderDesc', 'sortOrderAsc',
      'sortNameAsc', 'sortNameDesc', 'modalClose', 'modalPrevious', 'modalNext',
      'searchLabel', 'categoryLabel', 'tagLabel', 'sortLabel', 'viewerLabel']),
    ...(lang === 'es' ? ['spanish_nav: true'] : []),
    `permalink: ${permalink}`,
    'alternate_urls:',
    `  ko: ${altKo}`,
    `  en: ${altEn}`,
    `  jp: ${altJp}`,
    '---',
    '{% include gallery-body.html %}',
    ''
  ].join('\n');
}

generateLocalizedPages('gallery', renderGalleryPage);
