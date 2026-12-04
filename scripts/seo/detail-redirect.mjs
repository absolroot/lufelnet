export function renderDetailRedirectStub({ fromPath, toPath, languageTargets, obsoleteParams }) {
  const fallbackPath = languageTargets?.en || languageTargets?.kr || languageTargets?.jp || toPath;
  return [
    '---',
    'layout: null',
    `permalink: ${fromPath}`,
    'sitemap: false',
    `redirect_path: ${JSON.stringify(fallbackPath)}`,
    `language_targets: ${JSON.stringify(languageTargets ?? null)}`,
    `obsolete_params: ${JSON.stringify(obsoleteParams)}`,
    '---',
    '{% include detail-redirect.html -%}',
    ''
  ].join('\n');
}
