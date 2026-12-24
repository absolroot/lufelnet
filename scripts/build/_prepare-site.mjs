import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { generateAssetManifest } from './generate-asset-versions.mjs';
import { generateCssBundles } from './generate-css-bundles.mjs';
import { generateJsBundles } from './generate-js-bundles.mjs';
import { generateMapTileBounds } from './generate-map-tile-bounds.mjs';
import { generateHomeGuideIndex } from './generate-home-guide-index.mjs';
import { generateSpanishRoutes } from './generate-spanish-routes.mjs';
import { generateSlugMaps } from './generate-slug-maps.mjs';

function run(script, ...args) {
  const file = fileURLToPath(new URL(script, import.meta.url));
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [file, ...args], { stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${script} exited with ${signal ?? code}`));
    });
  });
}

// These generators have disjoint outputs. Hash the finished assets only
// after every writer and validator has returned successfully.
await run('generate-spanish-wonder-skills.mjs');
await run('generate-config-tooltips.mjs', '--generate-es');
await Promise.all([
  run('../seo/test-localized-pages.mjs'),
  run('generate-spanish-character-weapons.mjs'),
  run('generate-spanish-revelations.mjs'),
  run('generate-pull-weapon-names.mjs'),
  run('check-spanish-battle-data.mjs'),
  run('check-spanish-synergy.mjs'),
  run('generate-character-detail-labels.mjs'),
  run('generate-synergy-weapon-indexes.mjs'),
  run('generate-responsive-images.mjs'),
  run('generate-config-tooltips.mjs', '--validate'),
  run('generate-persona-list-index.mjs'),
  run('generate-revelation-character-index.mjs'),
  run('generate-social-images.mjs'),
  Promise.resolve().then(() => {
    generateMapTileBounds();
    generateHomeGuideIndex();
    generateCssBundles();
    generateSpanishRoutes();
    generateSlugMaps();
    generateJsBundles();
  })
]);
const { manifest, changed } = generateAssetManifest();
console.log(`Asset versions ${changed ? 'updated' : 'unchanged'}: ${Object.keys(manifest.files).length} files`);
