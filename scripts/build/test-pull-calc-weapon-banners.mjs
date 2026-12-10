import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({
    console,
    document: { addEventListener() {} },
    window: {}
});
vm.runInContext(fs.readFileSync(new URL('../../apps/pull-calc/pull-calc.js', import.meta.url), 'utf8'), context);
vm.runInContext(fs.readFileSync(new URL('../../apps/pull-calc/pull-calc-schedule.js', import.meta.url), 'utf8'), context);
const planner = vm.runInContext('Object.create(PullSimulator.prototype)', context);
planner.charPityStats = { median: 110 };
planner.weaponPityStats = { median: 70 };
planner.income = { recursive: false };
planner.pity = {
    charPity: 10,
    weaponPity: 20,
    targetedWeaponPity: 30,
    weapon5050Failed: true,
    weaponScenario: 'worst'
};

planner.targets = [
    { characterTarget: 'A0', weaponTarget: 'None', weaponBanner: 'targeted' },
    { characterTarget: 'A0', weaponTarget: 'R0' },
    { characterTarget: 'A0', weaponTarget: 'R0', weaponBanner: 'targeted' },
    { characterTarget: 'A0', weaponTarget: 'R1', weaponBanner: 'targeted' },
    { characterTarget: 'A0', weaponTarget: 'R0', weaponBanner: 'chance' },
    { characterTarget: 'A0', weaponTarget: 'R2', weaponBanner: 'targeted' }
];
const costs = Array.from(planner.calculateTargetCosts());
assert.deepEqual(costs.map(cost => cost.charCost), [15000, 16500, 16500, 16500, 16500, 16500]);
assert.deepEqual(costs.map(cost => cost.weaponCost), [0, 5000, 6500, 19000, 14000, 19000]);
assert.deepEqual(costs.map(cost => cost.weaponMaterials), [0, 0, 0, 0, 0, 1]);
assert.deepEqual(planner.targets.map(target => target.cost), [15000, 21500, 23000, 35500, 30500, 35500]);

const wallet = vm.runInContext('new Wallet(0, 110, 0, 40, 0)', context);
const spend = planner.simulateWalletSpend(wallet, costs[2]);
assert.equal(spend.weapon.result.used.weaponTicket, 40);
assert.equal(spend.weapon.result.shortage, 2500);
assert.equal(spend.remainingWallet.weaponTicket, -25);

planner.income.recursive = true;
assert.equal(planner.calculateWeaponCost('R1', true, 'targeted'), 16000);
assert.equal(planner.calculateWeaponCost('R0', true, 'chance'), 4570);
planner.pity.targetedWeaponPity = 95;
assert.equal(planner.calculateWeaponCost('R0', true, 'targeted'), 100);
delete planner.pity.targetedWeaponPity;
assert.equal(planner.calculateWeaponCost('R0', true, 'targeted'), 9500);

planner.income.recursive = false;
planner.pity.targetedWeaponPity = 30;
planner.isSeaServer = true;
const seaCosts = Array.from(planner.calculateTargetCosts());
assert.deepEqual(seaCosts, costs, 'SEA supports independent Chance and Targeted pity, costs and material rewards');

const pendingImages = [];
const requestedImages = [];
context.Image = class {
    set src(url) {
        requestedImages.push(url);
        pendingImages.push(() => this.onload());
    }
};
const canvas = { getContext: () => ({}) };
context.document.getElementById = id => id === 'balanceChart' ? canvas : null;
vm.runInContext(fs.readFileSync(new URL('../../apps/pull-calc/pull-calc-graph.js', import.meta.url), 'utf8'), context);
const chartBalances = [];
planner.formatDateShort = () => '2026-11-26';
planner.createChartWithImages = (_ctx, _labels, balances) => chartBalances.push(balances[0]);
planner.balanceHistory = [{ balance: 9500, charNames: ['first'] }];
planner.renderChart();
planner.balanceHistory = [{ balance: 6500, charNames: ['second'] }];
planner.renderChart();
pendingImages.reverse().forEach(load => load());
await new Promise(resolve => setImmediate(resolve));
assert.deepEqual(chartBalances, [6500]);

vm.runInContext(fs.readFileSync(new URL('../../apps/schedule/data.js', import.meta.url), 'utf8'), context);
planner.targets = [];
planner.updateTimelineSelection = () => {};
planner.recalculate = () => {};
let savedTargets;
planner.saveData = () => { savedTargets = JSON.stringify(planner.targets); };
for (const scenario of ['2weeks', '3weeks']) {
    planner.scheduleScenario = scenario;
    planner.scheduleReleases = planner.parseScheduleData(context.window.ReleaseScheduleData);
    const index = planner.scheduleReleases.findIndex(release => release.placeholderId === 'global-1-5-anniversary-unit');
    assert.ok(index > 0);
    const release = planner.scheduleReleases[index];
    assert.equal(release.date, '2026-12-24');
    assert.match(planner.scheduleReleases[index - 1].version, /^5\.0/);
    assert.match(planner.scheduleReleases[index + 1].version, /^5\.2/);
    assert.deepEqual(Array.from(planner.getRenderableScheduleCharacters(release)), ['???']);
    planner.toggleTarget('???', release.version, release.date);
    planner.targets = JSON.parse(savedTargets);
    assert.equal(planner.targets[0].placeholderId, release.placeholderId);
    assert.ok(Number.isFinite(planner.calculateTargetCosts()[0].charCost));
    planner.toggleTarget('???', release.version, release.date);
    assert.deepEqual(JSON.parse(savedTargets), []);
}
const release = planner.scheduleReleases.find(release => release.placeholderId === 'global-1-5-anniversary-unit');
planner.toggleTarget('???', release.version, release.date);
planner.balanceHistory = [{ balance: 5000, charNames: ['???'] }];
planner.renderChart();
assert.equal(requestedImages.at(-1), '/assets/img/character-cards/card_skeleton.webp');
pendingImages.at(-1)();
await new Promise(resolve => setImmediate(resolve));
assert.equal(chartBalances.at(-1), 5000);
planner.targets[0].characterTarget = 'A2';
context.window.characterData = { Revealed: { rarity: 5 } };
const revealed = { ...release, characters: ['Revealed'] };
planner.resolvePlannerGoals([revealed], [revealed], planner.parseGameDate('2026-12-01'));
assert.equal(JSON.parse(savedTargets)[0].name, 'Revealed');
assert.equal(JSON.parse(savedTargets)[0].characterTarget, 'A2');

console.log('PASS: weapon banners, wallet spending, chart rendering, and anniversary placeholder selection, costs, and migration');
