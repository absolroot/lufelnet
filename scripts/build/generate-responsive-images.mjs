import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { personaCardScaleRules, personaCardPixelRatio } from './persona-card-sizes.mjs';

const imageRoot = 'assets/img';
const cacheFile = 'scripts/build/_responsive-images.json';
const widthsFile = '_data/responsive_images.json';
const runtimeFile = 'assets/js/responsive-images.js';
const iconWidths = [16, 24, 32, 48, 64, 96];
const navIcons = new Set('article astrolabe critical defense-calc gallery guaidao home jiaohu-dollMachine maps material persona2 pull-calc pull-stat pull qishi schedule synergy tactic-maker tactic tier velvet-trial wonder-weapon'.split(' ').map(name => name + '.png'));

const personaIconDirectory = 'apps/persona/persona_icon';
const portraitIcons = new Set((await readdir(path.join(imageRoot, 'persona')))
  .filter(name => name.endsWith('.webp'))
  .map(name => name.slice(0, -5) + '.png'));

// Localized item, recipe, reward and map data determine which sprites are used.
const synergySprites = new Set();
function collectSprites(value) {
  if (typeof value === 'string' && value.endsWith('.png')) synergySprites.add(value);
  else if (value && typeof value === 'object') Object.values(value).forEach(collectSprites);
}
const friends = 'apps/synergy/friends';
for (const dir of ['', 'kr', 'en', 'jp', 'cn']) {
  for (const name of await readdir(path.join(friends, dir))) {
    if (name.endsWith('.json')) collectSprites(JSON.parse(await readFile(path.join(friends, dir, name), 'utf8')));
  }
}

const synergyGroups = [
  ['synergy/item', synergySprites, [24, 30, 40, 48, 60, 80, 90, 120]],
  ['synergy/reward', synergySprites, [32, 64, 96]],
  ['synergy/place', synergySprites, [], 28],
  ['synergy', /^dushi-jiangli-coop-(GF|BF|MLP)\.png$/, [20, 24, 40, 48, 60, 72]],
  ['synergy', /^(wuwei2-(lingqiao|meili|titie|yongqi|zhishi)|item-500218)\.png$/, [], 16],
  ['item-little-icon', /^item-huobi-(1038|22|16|53)\.png$/, [], 16],
  ['pay', /^이계 엠버\.png$/, [18, 36, 54]]
];

const groups = [
  [personaIconDirectory, portraitIcons, [24, 32, 48]],
  ['tier', /\.webp$/, [32, 64, 96, 144]],
  ['character-cards', /^card_skeleton\.webp$/, [120, 160, 240, 320, 480]],
  ['character-cards', /^(?:(?:속성_|직업_).+|filter|reset)\.png$/, iconWidths],
  ['character-detail', /^star[45]\.png$/, iconWidths],
  ['character-detail/innate', /^core\.png$/, iconWidths],
  ['pay', /^(?:정해진 운명|미래의 운명(?: ASIA)?)\.png$/, iconWidths],
  ['etc', /^(?:p5x|p5r|p3r|p5d)\.png$/, iconWidths],
  ['stat-icon', /^(?:크리티컬 확률|방어력 감소|관통|효과 명중|실드|화상|풍습|감전|동결|생명|적합성 저하)\.png$/, iconWidths],
  ['nav', navIcons, [24, 48, 80, 96, 144]],
  ['revelation', /\.webp$/, [24, 48, 64, 96, 144, 180, 272]],
  ['revelation', /^(?!icon-).*\.png$/, [24, 36, 48, 72, 108]],
  ['persona', /^persona-(?:card-|cover-star).*\.webp$/, [64, 80, 96, 144, 160]],
  ['persona', /^(?!persona-(?:grade|card-|cover-star)|star[3-5]\.webp$).*\.webp$/, [32, 64, 96, 144, 192, 288, 320, 384]]
];

async function readOptional(file, encoding = 'utf8') {
  try {
    return await readFile(file, encoding);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return '';
  }
}

async function publish(file, bytes) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = file + '.' + randomUUID() + '.tmp';
  await writeFile(temporary, bytes);
  await rename(temporary, file);
}

async function publishText(file, value) {
  if (await readOptional(file) !== value) await publish(file, value);
}

function variantPath(folder, name, width) {
  if (folder === 'tier') return path.join(imageRoot, folder, String(width), name);
  const filename = name.endsWith('.webp') ? name : name + '.webp';
  return path.join(imageRoot, 'responsive', String(width), folder, filename);
}

// Derive eligible still images from background fields only.
const bannerGroups = new Map();
const slides = JSON.parse(await readFile('apps/home/js/custom-slides.json', 'utf8'));
for (const slide of slides) {
  for (const [field, src] of Object.entries(slide)) {
    if (!/^background_image(?:_\w+)?$/.test(field) || !/^\/assets\/img\/.+\.(webp|png|jpe?g)$/i.test(src)) continue;
    const key = src.slice('/assets/img/'.length);
    const folder = path.posix.dirname(key);
    if (!bannerGroups.has(folder)) bannerGroups.set(folder, new Set());
    bannerGroups.get(folder).add(path.posix.basename(key));
  }
}
const bannerDimensions = {};
for (const [folder, names] of bannerGroups) groups.push([folder, names, [400, 480, 640, 800, 960, 1200, 1440]]);
groups.push(...synergyGroups);
const synergyFiles = {};
const synergySlotWidths = {};

const previous = JSON.parse(await readOptional(cacheFile) || '{}');
const cache = {};
const files = {};
const personaRatios = {};
const scaleRules = personaCardScaleRules(await readFile('apps/persona/persona-img.css', 'utf8'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const recipe = digest((await readFile(new URL(import.meta.url), 'utf8')).replace(/\r\n/g, '\n'));
let generated = 0;
async function buildVariants(group, sourceFolder, name) {
  const [folder, , sizes, displayHeight] = group;
  const key = folder + '/' + name;
  const source = await readFile(path.join(sourceFolder, name));
  const isBanner = bannerGroups.get(folder)?.has(name);
  const options = isBanner ? { quality: 100 } : name.endsWith('.png') ? { lossless: true } : { quality: 80 };
  const signature = createHash('sha256').update(source).update(JSON.stringify([options, sharp.versions, recipe])).digest('hex');
  const { width, height } = await sharp(source).metadata();

  const ratio = folder === 'persona' && !name.startsWith('persona-')
    ? personaCardPixelRatio(name, width, height, scaleRules) : 1;
  const slot = displayHeight && Math.ceil(width * displayHeight / height);
  const widths = (slot ? [slot, slot * 2, slot * 3] : sizes).filter(size => size < width);
  const saved = previous[key]?.signature === signature ? previous[key].outputs : {};
  const outputs = {};
  const candidates = [];
  for (const size of widths) {
    const output = variantPath(folder, name, size);
    if (saved[size] === null) {
      outputs[size] = null;
      continue;
    }
    let variant = saved[size] && await readOptional(output, null);
    if (!variant || digest(variant) !== saved[size]) {
      variant = await sharp(source).resize({ width: size }).webp(options).toBuffer();
      if (isBanner && variant.length >= source.length) {
        outputs[size] = null;
        continue;
      }
      await publish(output, variant);
      generated++;
    }
    outputs[size] = digest(variant);
    if (variant.length < source.length) candidates.push(size);
  }
  return { key, name, signature, outputs, widths: [...candidates, width], ratio, slot, dimensions: isBanner && [width, height] };
}

for (const group of groups) {
  const [folder, match] = group;
  const sourceFolder = folder === personaIconDirectory ? folder : path.join(imageRoot, folder);
  const names = (await readdir(sourceFolder)).sort().filter(name =>
    match instanceof Set ? match.has(name) : match.test(name));
  // Bound decoded buffers and keep manifest ordering independent of worker completion.
  for (let start = 0; start < names.length; start += 8) {
    const batch = await Promise.all(names.slice(start, start + 8).map(name => buildVariants(group, sourceFolder, name)));
    for (const { key, name, signature, outputs, widths, ratio, slot, dimensions } of batch) {
      cache[key] = { signature, outputs };
      files[key] = widths;
      if (ratio !== 1) personaRatios[name] = ratio;
      if (slot) synergySlotWidths[name] = slot;
      if (dimensions) bannerDimensions[key] = dimensions;
      if (synergyGroups.includes(group)) synergyFiles[key] = widths;
    }
  }
}

// Limit cleanup to variants previously recorded by this generator.
for (const [key, record] of Object.entries(previous)) {
  // Only generated paths below the two variant roots may be removed.
  if (key.includes('\\') || key.includes(':') || key.split('/').some(part => !part || part === '.' || part === '..')) continue;
  const folder = path.posix.dirname(key);
  const name = path.posix.basename(key);
  for (const [width, oldHash] of Object.entries(record.outputs)) {
    if (!oldHash || !/^[1-9]\d*$/.test(width) || cache[key]?.outputs[width]) continue;
    await unlink(variantPath(folder, name, width)).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
}

const json = value => JSON.stringify(value, null, 2) + '\n';
await publishText(widthsFile, json(files));
const runtime = await readFile('scripts/build/responsive-images-runtime.js', 'utf8');
await publishText(runtimeFile, '// Generated by scripts/build/generate-responsive-images.mjs\n' +
  runtime.replace('/* IMAGE_WIDTHS */ {}', () => JSON.stringify(Object.fromEntries(
    Object.entries(files).filter(([key]) => !Object.hasOwn(synergyFiles, key)))))
    .replace('/* BANNER_DIMENSIONS */ {}', () => JSON.stringify(bannerDimensions))
    .replace('/* PERSONA_RATIOS */ {}', () => JSON.stringify(personaRatios)));
await publishText('apps/synergy/responsive-icons.js', `// Generated by scripts/build/generate-responsive-images.mjs
(() => {
    const files = ${JSON.stringify(synergyFiles)};
    const slotWidths = ${JSON.stringify(synergySlotWidths)};
    window.SynergyImages = {
        attributes(src, sizes) {
            const name = src.slice(src.lastIndexOf('/') + 1);
            return ResponsiveImages.attributes(src, sizes || slotWidths[name] + 'px', files);
        }
    };
})();
`);
await publishText(cacheFile, json(cache));
console.log('Responsive images:', Object.keys(files).length, 'originals,', generated, 'variants generated');
