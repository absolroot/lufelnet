import fs from 'node:fs';

const source = new URL('../../apps/guides/data/guides-list.json', import.meta.url);


export function generateHomeGuideIndex({ check = false } = {}) {
  const guides = JSON.parse(fs.readFileSync(source, 'utf8'));
  const cards = guides.map(({ searchContent, ...card }) => card);
  writeIndex('home-guides.json', cards, check);
  for (const lang of ['kr', 'en', 'jp', 'cn']) {
    const text = Object.fromEntries(guides.map(guide => [
      guide.id, guide.searchContent?.[lang] || guide.searchContent?.kr || ''
    ]));
    writeIndex(`search-${lang}.json`, text, check);
  }
}

function writeIndex(file, data, check) {
  const target = new URL(file, source);
  const output = JSON.stringify(data) + '\n';
  if (fs.existsSync(target) && fs.readFileSync(target, 'utf8').trimEnd() === output.trimEnd()) return;
  if (check) throw new Error(`apps/guides/data/${file} is out of date`);
  fs.writeFileSync(target, output, 'utf8');
}
