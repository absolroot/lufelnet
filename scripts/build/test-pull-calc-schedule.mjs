import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const sources = Object.fromEntries(['pull-calc', 'pull-calc-schedule', 'pull-calc-plan', 'pull-calc-graph']
    .map(name => [name, source('apps/pull-calc/' + name + '.js')]));
const clean = value => JSON.parse(JSON.stringify(value));
const id = (bannerId, anchorId, position = 'before') => ({ bannerId, anchorId, position });
const row = (name, version, options = {}) => ({ version, plannerBannerId: name, characters: [name], ...options });
const defaults = [
    row('A', '4.1'), row('B', '4.2'), row('C', '4.3'), row('D', '4.4')
];

function timeline(upcoming = defaults) {
    return {
        intervalRules: { beforeV4: 14, afterV4: 21 },
        manualReleases: [row('Start', '4.0', { date: '2027-01-01', days: 14 })],
        autoGenerateCharacters: upcoming
    };
}

function harness({ data = timeline(), today = '2027-01-02', saved = {}, characters, clock } = {}) {
    const storage = new Map(Object.entries(saved));
    const characterData = characters || Object.fromEntries(
        ['Start', 'A', 'B', 'C', 'D', 'X', 'Y'].map(name => [name, { rarity: 5 }])
    );
    const window = { characterData, ReleaseScheduleData: data, addEventListener() {},
        location: { pathname: '/kr/pull-calc/', origin: 'https://example.test' } };
    const plan = {
        innerHTML: '',
        querySelectorAll() { return []; }
    };
    const count = {};
    const document = {
        addEventListener() {},
        getElementById(key) {
            if (key === 'planList') return plan;
            if (key === 'planCount') return count;
            return null;
        }
    };
    const context = vm.createContext({
        localStorage: {
            getItem(key) { return storage.get(key) ?? null; },
            setItem(key, value) { storage.set(key, value); }
        },
        console: { log() {}, warn() {} }, window, document, BASE_URL: '',
        ResponsiveImages: { attributes: () => '' },
        TierImages: { attributes: () => '' },
        Date: clock || Date, URL
    });
    for (const [name, script] of Object.entries(sources)) vm.runInContext(script, context, { filename: name + '.js' });
    const planner = vm.runInContext('Object.create(PullSimulator.prototype)', context);
    Object.assign(planner, {
        scheduleMoves: { global: [], sea: [] }, scheduleReleases: [], targets: [], inactiveTargets: [],
        isSeaServer: false, scheduleScenario: '2weeks',
        assets: { ember: 50000, ticket: 0, paidEmber: 0, weaponTicket: 0, cognigem: 0 },
        income: { dailyMission: 80, versionIncome: 6000, monthlySubEnabled: false, recursive: false },
        pity: { charPity: 10, weaponPity: 20, targetedWeaponPity: 30, weapon5050Failed: true, weaponScenario: 'worst' },
        charPityStats: { median: 110 }, weaponPityStats: { median: 70 },
        extraIncomeRows: [],
        getLang() { return 'kr'; },
        updateTimelineSelection() {},
        renderChart() {}
    });
    if (!clock) planner.getKSTToday = () => planner.parseGameDate(today);
    planner.loadSavedData();
    const resolve = () => planner.refreshPlannerSchedule(window.ReleaseScheduleData, planner.getKSTToday());
    planner.buildSchedule = resolve;
    return {
        planner, context, window, storage, plan, count, resolve,
        targets: () => JSON.parse(storage.get('pullCalc_targets')),
        order: () => Array.from(planner.scheduleReleases, release => release.bannerId),
        goal(name, settings = {}) {
            const release = planner.scheduleReleases.find(item => item.characters.includes(name));
            planner.targets.push({ name, date: release.date, version: release.version, bannerId: release.bannerId,
                characterTarget: 'A0', weaponTarget: 'None', ...settings });
            planner.saveData();
        }
    };
}

test('default dates, slot versions and reward rules match the selected interval', () => {
    const h = harness();
    h.resolve();
    assert.deepEqual(h.order(), ['Start', 'A', 'B', 'C', 'D']);
    assert.equal(h.planner.scheduleReleases[2].date, '2027-01-29');
    h.planner.scheduleScenario = '3weeks';
    h.resolve();
    assert.equal(h.planner.scheduleReleases[2].date, '2027-02-05');
    assert.equal(h.planner.scheduleReleases[2].version, '4.2');
});

test('can move before and after, keeps dates and income rules on slots, saves just moves', () => {
    const h = harness({ data: timeline([row('A', '4.1', { incomeVersion: '4.8' }), ...defaults.slice(1)]) });
    const dates = Array.from(h.resolve(), release => release.date);
    assert.equal(h.planner.movePlannerBanner(id('C', 'A')), true);
    assert.deepEqual(h.order(), ['Start', 'C', 'A', 'B', 'D']);
    assert.equal(h.planner.movePlannerBanner(id('C', 'B', 'after')), true);
    assert.deepEqual(h.order(), ['Start', 'A', 'B', 'C', 'D']);
    assert.equal(h.planner.movePlannerBanner(id('B', 'A')), true);
    assert.equal(h.planner.scheduleReleases[1].bannerId, 'B');
    assert.equal(h.planner.scheduleReleases[1].incomeVersion, '4.8');
    assert.deepEqual(Array.from(h.planner.scheduleReleases, release => release.date), dates);
    const saved = JSON.parse(h.storage.get('pullCalc_scheduleMoves'));
    assert.deepEqual(saved, { global: [id('C', 'A'), id('C', 'B', 'after'), id('B', 'A')], sea: [] });
});

test('reload and repeated application are idempotent and never change the source schedule', () => {
    const h = harness();
    const original = clean(h.window.ReleaseScheduleData);
    h.resolve();
    h.planner.movePlannerBanner(id('C', 'A'));
    h.goal('C', { characterTarget: 'A5', weaponTarget: 'R2', extraTicket: 24 });
    const reopened = harness({ saved: Object.fromEntries(h.storage) });
    reopened.resolve();
    const saved = reopened.targets();
    reopened.resolve();
    assert.deepEqual(reopened.order(), ['Start', 'C', 'A', 'B', 'D']);
    assert.deepEqual(reopened.targets(), saved);
    assert.equal(saved[0].characterTarget, 'A5');
    assert.equal(saved[0].weaponTarget, 'R2');
    assert.equal(saved[0].extraTicket, 24);
    assert.deepEqual(h.window.ReleaseScheduleData, original);
});

test('newly inserted X remains in the live schedule and is not selected automatically', () => {
    const h = harness();
    h.resolve();
    h.planner.movePlannerBanner(id('C', 'A'));
    h.goal('C');
    h.window.ReleaseScheduleData = timeline([defaults[0], row('X', '4.1.1'), ...defaults.slice(1)]);
    h.resolve();
    assert.deepEqual(h.order(), ['Start', 'C', 'A', 'X', 'B', 'D']);
    assert.equal(h.planner.targets.length, 1);
    assert.equal(h.planner.targets[0].name, 'C');
    assert.equal(h.planner.scheduleReleases[3].date, '2027-02-12');
});

test('rebases on official swaps and independent moves without freezing the old order', () => {
    const h = harness({ saved: { pullCalc_scheduleMoves: JSON.stringify({ global: [id('C', 'A')], sea: [] }) } });
    h.window.ReleaseScheduleData = timeline([defaults[1], defaults[0], defaults[3], defaults[2]]);
    h.resolve();
    assert.deepEqual(h.order(), ['Start', 'B', 'C', 'A', 'D']);
});

test('C is confirmed this week while an old A-before-C move and past cached date exist', () => {
    const saved = {
        pullCalc_scheduleMoves: JSON.stringify({ global: [id('A', 'C'), id('D', 'B')], sea: [] }),
        pullCalc_targets: JSON.stringify([
            { name: 'A', bannerId: 'A', date: '2027-01-15', version: '4.1', characterTarget: 'A2', weaponTarget: 'R1', extraEmber: 700 },
            { name: 'C', bannerId: 'C', date: '2027-02-12', version: '4.3', characterTarget: 'A1' }
        ])
    };
    const h = harness({
        today: '2027-01-16', saved,
        data: timeline([row('C', '4.1', { date: '2027-01-15' }), row('A', '4.2'), row('B', '4.3'), defaults[3]])
    });
    h.resolve();
    assert.deepEqual(h.order(), ['Start', 'C', 'A', 'D', 'B']);
    assert.deepEqual(clean(h.planner.scheduleConflicts), [id('A', 'C')]);
    assert.equal(h.planner.targets.length, 1);
    assert.equal(h.planner.targets[0].date, '2027-01-29');
    assert.equal(h.planner.targets[0].version, '4.2');
    assert.equal(h.planner.targets[0].characterTarget, 'A2');
    assert.equal(h.planner.targets[0].weaponTarget, 'R1');
    assert.equal(h.planner.targets[0].extraEmber, 700);
    assert.equal(h.planner.inactiveTargets[0].goal.name, 'C');
    assert.equal(h.planner.inactiveTargets[0].reason, 'plannerGoalReleased');
    assert.equal(h.targets().length, 2);
});

test('a previously claimed slot becoming today cannot pull another future banner into the past', () => {
    const h = harness({ today: '2027-01-15', saved: {
        pullCalc_scheduleMoves: JSON.stringify({ global: [id('C', 'A')], sea: [] }),
        pullCalc_targets: JSON.stringify([{ name: 'C', bannerId: 'C', date: '2027-01-15', characterTarget: 'A4' }])
    } });
    h.resolve();
    assert.deepEqual(h.order(), ['Start', 'A', 'B', 'C', 'D']);
    assert.equal(h.planner.targets[0].date, '2027-02-12');
    assert.equal(h.planner.targets[0].characterTarget, 'A4');
    assert.equal(h.planner.scheduleConflicts.length, 1);
    assert.equal(h.planner.movePlannerBanner(id('B', 'A')), false);
});

test('legacy A survives a delay when its original saved release date has already passed', () => {
    const h = harness({
        today: '2027-01-16',
        data: timeline([row('A', '4.1', { date: '2027-01-22' }), ...defaults.slice(1)]),
        saved: { pullCalc_targets: JSON.stringify([{ name: 'A', date: '2027-01-15', version: '4.1', characterTarget: 'A3',
            weaponTarget: 'R4', weaponBanner: 'targeted', extraWeaponTicket: 13 }]) }
    });
    h.resolve();
    assert.deepEqual(h.targets(), [{ name: 'A', date: '2027-01-22', version: '4.1', characterTarget: 'A3',
        weaponTarget: 'R4', weaponBanner: 'targeted', extraWeaponTicket: 13, bannerId: 'A' }]);
});

test('an explicitly dated predicted anniversary, a new fixed date, and 4-star-only releases block crossing', () => {
    const h = harness({ data: timeline([
        defaults[0], row('X', '4.1.1', { fixedDate: '2027-01-20' }), defaults[1],
        row('Y', '4.2.1'), defaults[2], defaults[3]
    ]) });
    h.window.characterData.Y.rarity = 4;
    h.resolve();
    for (const move of [id('B', 'A'), id('B', 'X'), id('C', 'B'), id('Y', 'C'), id('C', 'C'), id('B', 'absent')]) {
        assert.equal(h.planner.movePlannerBanner(move), false);
    }
    assert.equal(h.planner.movePlannerBanner(id('D', 'C')), true);
    assert.equal(h.planner.movePlannerBanner(id('D', 'C')), false, 'dropping onto the same position is a no-op');
    assert.equal(h.planner.getScheduleMoves().length, 1);
});

test('removed anchor pauses its move while a still-valid move is applied; returning anchor can recover', () => {
    const h = harness({ saved: { pullCalc_scheduleMoves: JSON.stringify({ global: [id('C', 'A'), id('D', 'B')], sea: [] }) } });
    h.window.ReleaseScheduleData = timeline(defaults.slice(1));
    h.resolve();
    assert.deepEqual(h.order(), ['Start', 'D', 'B', 'C']);
    assert.deepEqual(clean(h.planner.scheduleConflicts), [id('C', 'A')]);
    h.window.ReleaseScheduleData = timeline();
    h.resolve();
    assert.deepEqual(h.order(), ['Start', 'C', 'A', 'D', 'B']);
    assert.equal(h.planner.scheduleConflicts.length, 0);
});

test('a removed goal is retained and resumes when the same banner ID comes back under another version', () => {
    const h = harness();
    h.resolve();
    h.goal('C', { weaponTarget: 'R3', extraWeaponTicket: 17 });
    h.window.ReleaseScheduleData = timeline([defaults[0], defaults[1], row('C-rerun', '4.3', { characters: ['C'] }), defaults[3]]);
    h.resolve();
    assert.equal(h.planner.inactiveTargets[0].reason, 'plannerGoalUnavailable');
    assert.equal(h.planner.targets.length, 0);
    assert.equal(h.targets()[0].bannerId, 'C');
    h.window.ReleaseScheduleData = timeline([defaults[0], defaults[1], row('C', '9.2'), defaults[3]]);
    h.resolve();
    assert.equal(h.planner.inactiveTargets.length, 0);
    assert.equal(h.planner.targets[0].version, '9.2');
    assert.equal(h.planner.targets[0].weaponTarget, 'R3');
    assert.equal(h.planner.targets[0].extraWeaponTicket, 17);
});

test('a legacy goal with two equally plausible appearances is kept out of the calculations', () => {
    const h = harness({
        data: timeline([defaults[0], row('A-rerun', '4.2', { characters: ['A'] }), ...defaults.slice(2)]),
        saved: { pullCalc_targets: JSON.stringify([{ name: 'A', date: '2027-02-10', characterTarget: 'A6' }]) }
    });
    h.resolve();
    assert.equal(h.planner.targets.length, 0);
    assert.equal(h.planner.inactiveTargets[0].reason, 'plannerGoalUnavailable');
    assert.equal(h.planner.inactiveTargets[0].goal.characterTarget, 'A6');
});

test('an updated character name only inherits settings when its canonical code is unique in the same banner', () => {
    const h = harness();
    h.planner.recalculate = () => {};
    h.window.characterData.A.codename = 'SAME-A';
    h.resolve();
    h.planner.toggleTarget('A', '4.1', '2027-01-15', 'A');
    h.planner.targets[0].characterTarget = 'A5';
    h.planner.targets[0].extraEmber = 123;
    delete h.window.characterData.A;
    h.window.characterData.X.codename = 'SAME-A';
    h.window.characterData.Y.codename = 'SAME-A';
    h.window.ReleaseScheduleData = timeline([row('A', '4.1', { characters: ['X', 'Y'] }), ...defaults.slice(1)]);
    h.resolve();
    assert.equal(h.planner.targets.length, 0);
    delete h.window.characterData.Y.codename;
    h.resolve();
    assert.equal(h.planner.targets[0].name, 'X');
    assert.equal(h.planner.targets[0].characterTarget, 'A5');
    assert.equal(h.planner.targets[0].extraEmber, 123);
});

test('same-day reruns with distinct IDs support independent selection and settings', () => {
    const releaseDate = '2027-01-16';
    const h = harness({ data: timeline([
        row('A', '4.1', { date: releaseDate }),
        row('A-rerun', '4.1.1', { date: releaseDate, characters: ['A'] })
    ]) });
    h.planner.recalculate = () => {};
    h.resolve();
    h.planner.toggleTarget('A', '4.1', releaseDate, 'A');
    h.planner.toggleTarget('A', '4.1.1', releaseDate, 'A-rerun');
    h.resolve();
    assert.deepEqual(h.targets().map(goal => goal.bannerId), ['A', 'A-rerun']);
    h.planner.toggleTarget('A', '4.1', releaseDate, 'A');
    assert.deepEqual(h.targets().map(goal => goal.bannerId), ['A-rerun']);
});

test('ambiguous placeholder reveal waits for an exact character and avoids duplicate goals', () => {
    const mystery = row('mystery', '4.1.1', { date: '2027-01-20', placeholderId: 'anniversary',
        plannerPlaceholder: true, characters: ['???'] });
    const h = harness({ saved: { pullCalc_targets: JSON.stringify([{
        name: '???', placeholderId: 'anniversary', characterTarget: 'A3', weaponTarget: 'R1'
    }]) }, data: timeline([defaults[0], mystery, ...defaults.slice(1)]) });
    h.resolve();
    assert.equal(h.planner.targets[0].bannerId, 'mystery');
    h.window.ReleaseScheduleData = timeline([defaults[0], { ...mystery, characters: ['X', 'Y'] }, ...defaults.slice(1)]);
    h.resolve();
    assert.equal(h.planner.targets.length, 0);
    assert.equal(h.planner.inactiveTargets[0].goal.name, '???');
    h.window.ReleaseScheduleData = timeline([
        defaults[0], { ...mystery, characters: ['X', 'Y'], plannerPlaceholderResolvedCharacter: 'Y' }, ...defaults.slice(1)
    ]);
    h.resolve();
    assert.equal(h.planner.targets[0].name, 'Y');
    assert.equal(h.planner.targets[0].characterTarget, 'A3');
    assert.equal(h.planner.targets[0].weaponTarget, 'R1');
    h.planner.targets.push({ name: 'Y', bannerId: 'mystery', characterTarget: 'A6' });
    h.resolve();
    assert.equal(h.planner.targets.length, 1);
    assert.equal(h.planner.targets[0].characterTarget, 'A3');
});

test('switching 2/3 weeks keeps authored moves and settings, and reset only resets current-region ordering', () => {
    const h = harness();
    h.resolve();
    h.planner.movePlannerBanner(id('C', 'A'));
    h.goal('B', { characterTarget: 'A4', extraTicket: 12 });
    h.planner.scheduleScenario = '3weeks';
    h.resolve();
    assert.equal(h.planner.targets[0].date, '2027-02-26');
    assert.equal(h.planner.targets[0].characterTarget, 'A4');
    h.planner.isSeaServer = true;
    h.resolve();
    h.planner.movePlannerBanner(id('D', 'B'));
    h.planner.isSeaServer = false;
    h.planner.setScheduleMoves([]);
    h.resolve();
    assert.deepEqual(h.order(), ['Start', 'A', 'B', 'C', 'D']);
    assert.equal(h.planner.targets[0].name, 'B');
    assert.equal(h.planner.targets[0].extraTicket, 12);
    assert.deepEqual(JSON.parse(h.storage.get('pullCalc_scheduleMoves')).sea, [id('D', 'B')]);
});

test('malformed saved moves and duplicate IDs cannot cross or replace released dates', () => {
    const h = harness({ data: timeline([...defaults, row('B', '5.0')]), saved: {
        pullCalc_scheduleMoves: JSON.stringify({ global: [null, {}, id('B', 'C', 'sideways'), id('B', 'C')], sea: 'invalid' }),
        pullCalc_targets: JSON.stringify([null, {}, { name: 'X', date: 'bad date' }])
    } });
    h.resolve();
    assert.deepEqual(h.order(), ['Start', 'A', 'B', 'C', 'D', 'B']);
    assert.deepEqual(clean(h.planner.scheduleConflicts), [id('B', 'C')]);
    assert.equal(h.planner.movePlannerBanner(id('C', 'B')), false);
    assert.equal(h.planner.inactiveTargets.length, 1);
});

test('SEA confirmation keeps region orders separate and applies the existing server date rules', () => {
    const h = harness({ data: timeline([
        row('X', '4.1.1', { date: '2027-01-18', dateSeaShift: false }), ...defaults.slice(1)
    ]) });
    h.resolve();
    h.goal('B', { characterTarget: 'A2' });
    h.planner.movePlannerBanner(id('D', 'B'));
    const checkbox = { checked: true };
    h.context.document.getElementById = name => name === 'inputSeaServer' ? checkbox : null;
    h.planner.updateTargetedWeaponSettings = () => {};
    h.context.confirm = () => false;
    h.planner.handleServerChange();
    assert.equal(checkbox.checked, false);
    assert.equal(h.planner.targets[0].characterTarget, 'A2');
    checkbox.checked = true;
    h.context.confirm = () => true;
    h.planner.handleServerChange();
    assert.deepEqual(h.order(), ['Start', 'X', 'B', 'C', 'D']);
    assert.equal(h.planner.scheduleReleases[0].date, '2027-01-09');
    assert.equal(h.planner.scheduleReleases[1].date, '2027-01-18');
    assert.equal(h.planner.targets.length, 0);
    assert.deepEqual(JSON.parse(h.storage.get('pullCalc_scheduleMoves')).global, [id('D', 'B')]);
    checkbox.checked = false;
    h.planner.handleServerChange();
    assert.deepEqual(h.order(), ['Start', 'X', 'D', 'B', 'C']);
});

test('a pending release with no slot waits for dates and does not consume a resource interval', () => {
    const h = harness({ data: timeline([
        defaults[0], row('X', '???', { schedulePending: true }), ...defaults.slice(1)
    ]) });
    h.resolve();
    assert.deepEqual(h.order(), ['Start', 'A', 'B', 'C', 'D']);
    assert.equal(h.planner.scheduleReleases[2].date, '2027-01-29');
    assert.equal(h.planner.movePlannerBanner(id('D', 'X')), false);
    h.window.ReleaseScheduleData = timeline([defaults[0], row('X', '4.1.1'), ...defaults.slice(1)]);
    h.resolve();
    assert.equal(h.planner.scheduleReleases[2].bannerId, 'X');
    assert.equal(h.planner.scheduleReleases[3].date, '2027-02-12');
});

test('all 11,520 combinations of official order, inserted slot, lock, day and drag preserve the calendar', () => {
    function permutations(items) {
        if (!items.length) return [[]];
        return items.flatMap(item => permutations(items.filter(other => other !== item))
            .map(tail => [item, ...tail]));
    }
    const h = harness();
    const previous = ['A', 'B', 'C', 'D'];
    const first = h.planner.parseGameDate('2027-01-15');
    let checked = 0;
    for (const permutation of permutations(previous)) {
        for (let insertAt = 0; insertAt <= permutation.length; insertAt++) {
            const newest = [...permutation];
            newest.splice(insertAt, 0, 'X');
            const dates = newest.map((_, index) => h.planner.formatGameDate(h.planner.addDays(first, 14 * index)));
            for (const lockX of [false, true]) {
                const incoming = timeline(newest.map((name, index) => row(name, '4.' + (index + 1),
                    lockX && name === 'X' ? { date: dates[index] } : {})));
                for (const today of ['2027-01-02', '2027-01-29']) {
                    for (const bannerId of previous) {
                        for (const anchorId of previous.filter(name => name !== bannerId)) {
                            for (const position of ['before', 'after']) {
                                const move = id(bannerId, anchorId, position);
                                h.planner.scheduleMoves.global = [move];
                                const { releases, conflicts } = h.planner.buildPlannerOrder(incoming, h.planner.parseGameDate(today));
                                const source = newest.indexOf(bannerId);
                                const anchor = newest.indexOf(anchorId);
                                const crossesFixed = lockX && (source < insertAt) !== (anchor < insertAt);
                                const blocked = dates[source] <= today || dates[anchor] <= today || crossesFixed;
                                const expected = [...newest];
                                if (!blocked) {
                                    expected.splice(source, 1);
                                    expected.splice(expected.indexOf(anchorId) + (position === 'after' ? 1 : 0), 0, bannerId);
                                }
                                assert.deepEqual(Array.from(releases.slice(1), release => release.bannerId), expected);
                                assert.deepEqual(Array.from(releases.slice(1), release => release.date), dates);
                                assert.equal(conflicts.length, Number(blocked));
                                checked++;
                            }
                        }
                    }
                }
            }
        }
    }
    assert.equal(checked, 11520);
});

test('an already released goal does not consume pity, and reordering moves first character and weapon pity', () => {
    const h = harness({ saved: { pullCalc_targets: JSON.stringify([
        { name: 'Start', date: '2027-01-01', characterTarget: 'A0', weaponTarget: 'R0' }
    ]) } });
    h.resolve();
    h.goal('A', { weaponTarget: 'R0' });
    h.goal('B', { weaponTarget: 'R0' });
    h.goal('C', { weaponTarget: 'R0', weaponBanner: 'targeted' });
    h.goal('D', { weaponTarget: 'R0', weaponBanner: 'targeted' });
    h.resolve();
    let costs = clean(h.planner.calculateTargetCosts());
    assert.deepEqual(costs.map(cost => [cost.charCost, cost.weaponCost]), [
        [15000, 5000], [16500, 14000], [16500, 6500], [16500, 9500]
    ]);
    h.planner.movePlannerBanner(id('B', 'A'));
    h.planner.movePlannerBanner(id('D', 'B'));
    assert.deepEqual(clean(h.planner.targets).map(goal => goal.name), ['D', 'B', 'A', 'C']);
    costs = clean(h.planner.calculateTargetCosts());
    assert.deepEqual(costs.map(cost => [cost.charCost, cost.weaponCost]), [
        [15000, 6500], [16500, 5000], [16500, 14000], [16500, 9500]
    ]);
    assert.equal(h.planner.inactiveTargets[0].goal.name, 'Start');
});

test('moved group earns one set of rewards; plan and graph use the same dates, income and expenses', () => {
    const h = harness({ data: timeline([defaults[0], row('B', '4.2', { characters: ['B', 'Y'] }), ...defaults.slice(2)]) });
    h.resolve();
    h.goal('A', { extraEmber: 123 });
    h.goal('B', { extraEmber: 456 });
    h.goal('Y');
    h.goal('D');
    h.planner.extraIncomeRows = [
        { frequency: 'once', ember: 50 },
        { frequency: 'daily', ember: 2 },
        { frequency: 'weekly', ember: 3 },
        { frequency: 'monthly', ember: 7 },
        { frequency: 'version', ember: 11 }
    ];
    h.planner.movePlannerBanner(id('B', 'A'));
    const planner = h.planner;
    const costs = planner.calculateTargetCosts();
    const events = planner.collectPlannerIncomeEvents();
    const sharedEnd = events.filter(event => planner.formatGameDate(event.date) === '2027-01-29');
    assert.equal(sharedEnd.length, 1);
    assert.equal(sharedEnd[0].charName, 'B');
    assert.equal(sharedEnd[0].baseIncome, 14 * 80 + 6000);
    assert.equal(sharedEnd[0].ember, 14 * 2 + 2 * 3 + 11);
    planner.renderPlanList(costs, events);
    planner.calculateRunningBalance(events);
    const points = clean(planner.balanceHistory);
    assert.deepEqual(points.slice(1).map(point => point.charNames), [['B', 'Y'], ['A'], ['D']]);
    assert.match(h.plan.innerHTML, /B[\s\S]*Y[\s\S]*A[\s\S]*D/);
    assert.equal(h.count.textContent, '(4)');
    const expenses = planner.targets.reduce((sum, target) => sum + target.cost - (target.extraEmber || 0), 0);
    const income = events.reduce((sum, event) => sum + event.ember + event.baseIncome, 0);
    assert.equal(points.at(-1).balance, planner.assets.ember + income - expenses);
});

test('separate same-date/version schedule rows have distinct goals and share both version and one-time income', () => {
    const data = timeline([
        row('A', '4.1', { date: '2027-01-15', days: 0 }),
        row('B', '4.1', { date: '2027-01-15', days: 14 }),
        ...defaults.slice(2)
    ]);
    const planned = harness({ data });
    planned.resolve();
    planned.goal('C');
    const plannedIncome = planned.planner.collectPlannerIncomeEvents();
    const patchEnd = plannedIncome.filter(event => planned.planner.formatGameDate(event.date) === '2027-01-29');
    assert.deepEqual(clean(patchEnd).map(event => event.baseIncome), [6000 + 14 * 80]);

    const ongoing = harness({ data, today: '2027-01-16' });
    ongoing.resolve();
    ongoing.goal('C');
    ongoing.planner.extraIncomeRows = [{ frequency: 'once', ember: 200 }];
    const ongoingIncome = ongoing.planner.collectPlannerIncomeEvents();
    assert.deepEqual(clean(ongoingIncome).map(event => [event.baseIncome, event.ember]), [[0, 200], [13 * 80, 0]]);
});

test('KST midnight is independent of browser offset changes across a DST transition', () => {
    let instant = '2027-03-14T14:59:59Z';
    class Clock extends Date {
        constructor(...args) { super(...(args.length ? args : [instant])); }
        getTimezoneOffset() { return 480; }
    }
    const h = harness({ clock: Clock });
    assert.equal(h.planner.formatGameDate(h.planner.getKSTToday()), '2027-03-14');
    instant = '2027-03-14T15:00:00Z';
    assert.equal(h.planner.formatGameDate(h.planner.getKSTToday()), '2027-03-15');
});

test('real data has unique IDs and explicit identities for every movable lineup across both schedules', () => {
    const h = harness({ today: '2026-12-06' });
    vm.runInContext(source('apps/schedule/data.js'), h.context);
    vm.runInContext(source('data/character_info.js'), h.context);
    for (const sea of [false, true]) {
        vm.runInContext('applyServerDelayToData(' + sea + ')', h.context);
        for (const scenario of ['2weeks', '3weeks']) {
            h.planner.scheduleScenario = scenario;
            h.resolve();
            const ids = h.order();
            assert.equal(new Set(ids).size, ids.length);
            assert.ok(ids.includes('global-1-5-anniversary-unit'));
            assert.ok(ids.includes('narumi'));
            for (const banner of h.planner.scheduleReleases) {
                if (banner.orderGroup != null) assert.doesNotMatch(banner.bannerId, /^version-/);
            }
            assert.equal(h.planner.scheduleReleases.find(banner => banner.placeholderId === 'global-1-5-anniversary-unit').date, '2026-12-24');
        }
    }
});

test('every new UI message is present in all five locales and replacement tokens agree', () => {
    const messages = /(?:plannerOrder|plannerGoal)[A-Z][a-zA-Z]+/g;
    const keys = new Set(sources['pull-calc-schedule'].match(messages)
        .filter(key => key !== 'plannerOrderStatus'));
    for (const lang of ['kr', 'en', 'jp', 'cn', 'es']) {
        const context = vm.createContext({ window: {} });
        vm.runInContext(source('i18n/pages/pull-calc/' + lang + '.js'), context);
        const dictionary = context.window['I18N_PAGE_PULL_CALC_' + lang.toUpperCase()];
        for (const key of keys) assert.ok(dictionary[key]?.length, lang + ': ' + key);
        for (const key of ['plannerOrderPrevious', 'plannerOrderNext', 'plannerGoalRemove']) {
            assert.equal(dictionary[key].split('{name}').length, 2, lang + ': ' + key);
        }
    }
});
