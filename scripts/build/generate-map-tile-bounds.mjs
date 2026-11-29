import fs from 'node:fs';

const tiles = new URL('../../apps/maps/tiles/', import.meta.url);
const output = new URL('../../_data/map_tile_bounds.json', import.meta.url);

// Conservative size bounds by filename family keep the map page metadata small.
export function generateMapTileBounds({ check = false } = {}) {
  const bounds = {};
  const counts = new Map();
  const header = Buffer.alloc(24);
  for (const name of fs.readdirSync(tiles).sort()) {
    if (!name.endsWith('.png')) continue;
    const fd = fs.openSync(new URL(encodeURIComponent(name), tiles), 'r');
    try {
      if (fs.readSync(fd, header, 0, 24, 0) !== 24 || header.toString('ascii', 12, 16) !== 'IHDR') {
        throw new Error(`Invalid map tile PNG: ${name}`);
      }
      const family = name.toLowerCase().replace(/\d+/g, '#').split('_').slice(0, 2).join('_');
      counts.set(family, (counts.get(family) || 0) + 1);
      const edge = Math.max(header.readUInt32BE(16), header.readUInt32BE(20));
      bounds[family] = Math.max(bounds[family] || 0, edge);
    } finally {
      fs.closeSync(fd);
    }
  }
  // Rare families stay eager, without a per-image table in every map page.
  for (const [family, count] of counts) {
    if (count < 4) delete bounds[family];
  }
  const value = JSON.stringify(bounds) + '\n';
  if (fs.existsSync(output) && fs.readFileSync(output, 'utf8').trimEnd() === value.trimEnd()) return;
  if (check) throw new Error('_data/map_tile_bounds.json is out of date');
  fs.writeFileSync(output, value);
}
