import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const window = { location: { search: '', pathname: '/es/maps/' } };
const document = { createElement: () => ({}), head: { appendChild() {} } };
for (const path of ['i18n/pages/maps/es.js', 'i18n/pages/maps/es-preview.js',
    'apps/maps/maps-i18n.js', 'apps/maps/object-click-handler.js']) {
    vm.runInNewContext(read(path), { window, document, URLSearchParams }, { filename: path });
}

const checkedFiles = new Set();
const checkedNames = new Set();
function assertSpanish(value, context) {
    assert.ok(value && !/[가-힣]|\((?:EN|KO)\)/.test(value), context + ': ' + value);
}

function checkMap(item) {
    assertSpanish(window.MapsI18n.getMapName(item, 'es'), item.id);
    checkedNames.add(item.id);
    const children = [...(item.categories || []), ...(item.submaps || [])];
    if (children.length) {
        for (const child of children) checkMap(child);
    }
    const lang = item.file_en?.length ? 'en' : 'kr';
    for (const file of (lang === 'en' ? item.file_en : item.file) || []) {
        if (!file) continue;
        const path = 'apps/maps/map_json/' + lang + '/' + file;
        if (checkedFiles.has(path)) continue;
        checkedFiles.add(path);
        const data = JSON.parse(read(path));
        for (const object of [...(data.objects || []), ...(data.enemies || [])]) {
            const encounter = object?.enemy_data;
            if (!encounter) continue;
            const context = file + ' / ' + encounter.instSn;
            const handler = window.ObjectClickHandler;
            const tutorial = handler.getTutorial(encounter, lang);
            if (encounter.tutorial?.title || tutorial?.title) {
                assertSpanish(tutorial.title, context);
            }
            if (encounter.tutorial?.content || tutorial?.content) {
                assertSpanish(tutorial.content, context);
            }
            for (const enemy of (encounter.enemies || []).flat()) {
                if (enemy?.name || enemy?.name_en) assertSpanish(handler.getLocalizedField(enemy, 'name'), context);
            }
        }
    }
}

const encounter = { instSn: 20609 };
assert.match(window.ObjectClickHandler.getTutorial(encounter, 'en').content, /20 acumulaciones/);
assert.match(window.ObjectClickHandler.getTutorial(encounter, 'kr').content, /20 acumulaciones/);
assert.equal(window.ObjectClickHandler.getTutorial({ instSn: 20804 }, 'kr'), null);
assert.equal(window.ObjectClickHandler.getTutorial({ ...encounter, tutorial: { content_es: 'Texto de esta variante.' } }, 'en').content,
    'Texto de esta variante.');
for (const map of JSON.parse(read('apps/maps/maps_list.json')).maps) checkMap(map);
console.log(`Spanish maps: ${checkedNames.size} area IDs, ${checkedFiles.size} regional map files.`);
