import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const data = read('apps/schedule/data.js');
const schedule = read('apps/schedule/schedule.js');
const planner = read('apps/pull-calc/pull-calc.js');

function load(source, expose = '') {
    const context = vm.createContext({
        window: {},
        document: { readyState: 'loading', addEventListener() {} }
    });
    vm.runInContext(data, context);
    vm.runInContext(expose ? source.replace(/\}\)\(\);\s*$/, expose + '\n})();') : source, context);
    return code => vm.runInContext(code, context);
}

const scheduleRun = load(schedule, 'window.scheduleTest = { generateFullSchedule, applyServerDelayToData };');
const plannerRun = load(planner);
const dates = releases => Object.fromEntries(Array.from(releases, ({ version, characters, date }) => [version + ':' + characters[0], date]));
const junpei = '4.14(4.7.2):준페이';
const nextRelease = '5.0(5.0.1):모토하·청광';
const anniversary = '5.1:???';

for (const sea of [false, true, true, false]) {
    const timeline = scheduleRun(`window.scheduleTest.applyServerDelayToData(${sea}); window.scheduleTest.generateFullSchedule(${sea})`);
    const row = timeline.find(release => release.characters.includes('준페이'));
    assert.equal(dates(timeline)[junpei], sea ? '2026-12-04' : '2026-11-26');
    assert.equal(dates(timeline)[nextRelease], sea ? '2026-12-16' : '2026-12-10');
    assert.equal(dates(timeline)[anniversary], '2026-12-24');
    assert.equal(row.mindscape_core.length, 4);

    for (const scenario of ['2weeks', '3weeks']) {
        const plan = plannerRun(`applyServerDelayToData(${sea}); PullSimulator.prototype.parseScheduleData.call(
            { isSeaServer: ${sea}, scheduleScenario: '${scenario}' }, window.ReleaseScheduleData)`);
        assert.equal(dates(plan)[junpei], sea ? '2026-12-04' : '2026-11-26');
        assert.equal(dates(plan)[nextRelease], scenario === '2weeks'
            ? (sea ? '2026-12-18' : '2026-12-10')
            : (sea ? '2026-12-25' : '2026-12-17'));
        assert.equal(dates(plan)[anniversary], '2026-12-24');
    }
}

console.log('PASS: SEA 4.14 date, EN/JP restoration, forecast dates, and shared anniversary.');
