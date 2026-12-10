import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildMaskedCharacters, buildPartyIndex, readSnapshotChunks, snapshotSql } from './generate.mjs';

const roster = ['렌', '후카', '코토네', '미나미', '유우미', '원더'];
const slugs = { '코토네': { slug: 'kotone', aliases: ['old-kotone'] } };

function tactic(id, ...names) {
  return {
    id, region: 'kr', party: names.map(name => name ? { name, ritual: '2' } : null),
    title: 'Tactic ' + id, url: 'public-link-' + id,
    tactic_version: 'v3', created_at: '2026-12-' + String(id).padStart(2, '0') + 'T00:00:00Z'
  };
}

test('counts public posts and preserves the newest distinct lineups', () => {
  const tactics = [
    tactic(6, '원더', '코토네', '후카', '후카'),
    tactic(5, '후카', ' old-kotone\u200b '),
    tactic(4, '코토네', '렌'),
    tactic(3, null, '코토네', '미나미'),
    tactic(2, '코토네', '유우미'),
    tactic(1, '코토네', '-', '원더')
  ];
  const { characters } = buildPartyIndex(tactics, roster, slugs, 'kr-cn-tw');
  const kotone = characters['코토네'];
  assert.equal(kotone.posts, 5);
  assert.deepEqual(kotone.teammates[0], { name: '후카', count: 2 });
  assert.equal(kotone.teammates.length, 4);
  assert.deepEqual(kotone.examples.map(example => example.date), ['2026-12-06', '2026-12-04', '2026-12-03', '2026-12-02']);
  assert.deepEqual(kotone.examples[0].party.map(member => member.name), ['코토네', '후카']);
  assert.equal(characters['원더'], undefined);
});

test('excludes unreleased lineups from both examples and teammate counts', () => {
  const tactics = [tactic(3, '코토네', '후카', '미나미'), tactic(2, '코토네', '렌'), tactic(1, '코토네', '???')];
  const regional = buildPartyIndex(tactics, roster, slugs, 'kr-cn-tw').characters['코토네'];
  assert.equal(regional.posts, 2);
  assert.equal(regional.examples[0].date, '2026-12-03');
  const { characters } = buildPartyIndex(tactics, ['코토네', '후카', '렌'], slugs, 'kr-cn-tw');
  assert.equal(characters['코토네'].posts, 1);
  assert.deepEqual(characters['코토네'].teammates, [{ name: '렌', count: 1 }]);
  assert.deepEqual(characters['코토네'].examples.map(example => example.date), ['2026-12-02']);
  assert.deepEqual(characters['코토네'].byRitual['1+'], {
    posts: 1, teammates: characters['코토네'].teammates,
    teammatesByRole: { combat: [{ name: '렌', count: 1 }], navigator: [] },
    examples: characters['코토네'].examples
  });
  assert.equal(Object.hasOwn(characters, '미나미'), false);
});

test('separates server-tagged posts and does not guess unknown regions', () => {
  const labels = ['KR', 'cn', 'tw', 'en', 'glb', 'jp', 'sea', 'global', 'unknown', null];
  const tactics = labels.map((region, index) => ({
    ...tactic(index + 1, '코토네', '후카'),
    region
  }));
  const regional = buildPartyIndex(tactics, roster, slugs, 'kr-cn-tw').characters['코토네'];
  const global = buildPartyIndex(tactics, roster, slugs, 'global').characters['코토네'];
  assert.deepEqual(regional.teammates, [{ name: '후카', count: 3 }]);
  assert.deepEqual(global.teammates, [{ name: '후카', count: 5 }]);
  assert.equal(regional.examples[0].date, '2026-12-01');
  assert.equal(global.examples[0].date, '2026-12-04');
  assert.equal(regional.examples.length, 1);
  assert.equal(global.examples.length, 1);
});

test('keeps regional examples visible while replacing unreleased identities with spoiler markers', () => {
  const rows = [tactic(3, '코토네', '렌', null, '미나미'), tactic(2, '코토네', '렌')];
  const globalRoster = new Set(['코토네', '렌']);
  const regional = buildPartyIndex(rows, roster, slugs, 'kr-cn-tw');
  const released = buildPartyIndex(rows, globalRoster, slugs, 'kr-cn-tw');
  const masked = buildMaskedCharacters(regional, released, globalRoster, slugs);
  assert.equal(released.characters['코토네'].posts, 1);
  assert.equal(masked.kotone.posts, 2);
  assert.deepEqual(masked.kotone.examples[0].party, [
    { name: '코토네', ritual: 2 }, { name: '렌', ritual: 2 }, { spoiler: true }
  ]);
  assert.deepEqual(masked.kotone.byRitual['1+'].teammatesByRole.navigator, [{ spoiler: true, count: 1 }]);
  assert.ok(!JSON.stringify(masked).includes('미나미'));
});

test('ranks the last ten matching posts separately from unique examples and masks both sets of stats', () => {
  const ritualZero = tactic(13, '코토네', '유우미');
  ritualZero.party[0].ritual = '0';
  const rows = [
    { ...tactic(14, '코토네', '후카'), region: 'en' },
    ritualZero,
    ...Array.from({ length: 9 }, (_, index) => tactic(12 - index, '코토네', '렌', null, '미나미')),
    tactic(3, '코토네', '유우미', null, '후카'),
    tactic(2, '코토네', '유우미', null, '후카')
  ];
  const regional = buildPartyIndex(rows, roster, slugs, 'kr-cn-tw');
  const entry = regional.characters['코토네'];
  assert.equal(entry.posts, 12);
  assert.equal(entry.examples.length, 3);
  assert.deepEqual(entry.recent, {
    posts: 10,
    teammatesByRole: {
      combat: [{ name: '렌', count: 9 }, { name: '유우미', count: 1 }],
      navigator: [{ name: '미나미', count: 9 }]
    }
  });
  assert.deepEqual(entry.byRitual['1+'].recent.teammatesByRole.navigator, [
    { name: '미나미', count: 9 }, { name: '후카', count: 1 }
  ]);
  assert.equal(entry.byRitual[0].recent, undefined);
  const globalRoster = new Set(roster.filter(name => name !== '미나미'));
  const released = buildPartyIndex(rows, globalRoster, slugs, 'kr-cn-tw');
  const masked = buildMaskedCharacters(regional, released, globalRoster, slugs).kotone;
  assert.deepEqual(masked.recent.teammatesByRole.navigator, [{ spoiler: true, count: 9 }]);
  assert.ok(!JSON.stringify(masked).includes('미나미'));
});

test('preserves original slot order and excludes disabled extra slots', () => {
  const slots = (character, extra) => [
    { name: '렌', order: '4' },
    { name: '코토네', order: '1' },
    null,
    { name: character, order: '-' },
    { name: extra, order: '-' }
  ];
  const rows = [
    { ...tactic(3), party: slots('유우미', '미나미') },
    { ...tactic(2), party: slots('후카', '미나미') },
    { ...tactic(1), tactic_version: 'legacy', party: [{ name: '원더', order: '2' }, ...slots('후카', '미나미')] }
  ];
  const { characters } = buildPartyIndex(rows, roster, slugs, 'kr-cn-tw');
  const kotone = characters['코토네'];
  assert.deepEqual(kotone.examples[0].party, [
    { name: '렌' }, { name: '코토네' }, { name: '유우미' }
  ]);
  assert.deepEqual(kotone.examples[1].party, [
    { name: '렌' }, { name: '코토네' }, { name: '후카' }, { name: '미나미' }
  ]);
  assert.equal(characters['미나미'].posts, 2);
  assert.equal(kotone.examples.length, 2);
  assert.deepEqual(kotone.teammatesByRole, {
    combat: [{ name: '렌', count: 3 }, { name: '미나미', count: 2 }],
    navigator: [{ name: '후카', count: 2 }, { name: '유우미', count: 1 }]
  });
});

test('keeps up to six distinct lineups and retains different ritual levels', () => {
  const candidates = ['후카', '렌', '미나미', '유우미', '리코', '미유', '모토하'];
  const newest = tactic(23, '후카', '코토네');
  newest.party[0].ritual = '5';
  newest.party[1].ritual = '4';
  const reordered = tactic(22, '코토네', '후카');
  reordered.party[0].ritual = '4';
  reordered.party[1].ritual = '5';
  const differentTeammateRitual = tactic(21, '후카', '코토네');
  differentTeammateRitual.party[1].ritual = '4';
  const rows = [newest, reordered, differentTeammateRitual,
    ...candidates.map((teammate, index) => tactic(20 - index, '코토네', teammate))];
  const { characters } = buildPartyIndex(rows, [...roster, ...candidates], slugs, 'kr-cn-tw');
  const kotone = characters['코토네'];
  assert.equal(kotone.posts, 10);
  assert.equal(kotone.teammates.length, 5);
  assert.equal(kotone.teammatesByRole.combat.length, 5);
  assert.deepEqual(kotone.teammatesByRole.navigator, []);
  assert.deepEqual(kotone.teammates[0], { name: '후카', count: 4 });
  assert.deepEqual(kotone.examples.map(example => example.date), [
    '2026-12-23', '2026-12-21', '2026-12-20', '2026-12-19', '2026-12-18', '2026-12-17'
  ]);
  assert.deepEqual(kotone.examples[0].party, [{ name: '후카', ritual: 5 }, { name: '코토네', ritual: 4 }]);
  assert.deepEqual(kotone.examples[1].party, [{ name: '후카', ritual: 2 }, { name: '코토네', ritual: 4 }]);
  assert.deepEqual(kotone.examples[2].party, [{ name: '코토네', ritual: 2 }, { name: '후카', ritual: 2 }]);
  assert.deepEqual(kotone.byRitual['1+'].examples, kotone.examples);
  assert.ok(kotone.examples.every(example => !Object.hasOwn(example, 'title')));
});

test('keeps Ritual 0, Ritual 1–5, and Ritual 6 separate for the selected thief', () => {
  const rows = ['0', '', 6, '1', null, 0, '5'].map((ritual, index) => ({
    ...tactic(10 - index, '코토네', '후카'),
    party: [{ name: '코토네', ritual }, { name: index === 6 ? '미나미' : '후카', ritual: '6' }]
  }));
  const { characters } = buildPartyIndex(rows, roster, slugs, 'kr-cn-tw');
  const kotone = characters['코토네'];
  assert.equal(kotone.posts, 7);
  assert.deepEqual(kotone.examples.map(example => example.party[0].ritual), [0, undefined, 6, 1, 5]);
  assert.deepEqual(kotone.byRitual[0].teammates, [{ name: '후카', count: 2 }]);
  assert.equal(kotone.byRitual[6].posts, 1);
  assert.equal(kotone.byRitual['1+'].posts, 2);
  assert.deepEqual(kotone.byRitual['1+'].examples.map(example => example.party[0].ritual), [1, 5]);
  assert.equal(kotone.byRitual[0].examples[0].party[0].ritual, 0);
  assert.equal(kotone.byRitual[6].examples[0].party[0].ritual, 6);
  assert.equal(characters['후카'].byRitual[6].posts, 6);
});

test('exports only the published library chunks with a read-only indexed query', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../tactic-cache/schema.sql', import.meta.url), 'utf8'));
  assert.throws(() => readSnapshotChunks(db.prepare(snapshotSql).all()), /empty/);
  db.exec('UPDATE tactic_snapshot_state SET generation = 7 WHERE id = 1');
  const add = db.prepare('INSERT INTO tactic_snapshot_chunks (kind, part, body) VALUES (?, ?, ?)');
  add.run('library', 1, '[]}');
  add.run('library', 0, '{"tactics":');
  add.run('home-kr', 0, '{"tactics":["ignore"]}');
  assert.deepEqual(readSnapshotChunks(db.prepare(snapshotSql).all()), []);
  assert.match(db.prepare('EXPLAIN QUERY PLAN ' + snapshotSql).all().map(row => row.detail).join('\n'), /SEARCH c USING PRIMARY KEY \(kind=\?\)/);
  db.exec("DELETE FROM tactic_snapshot_chunks WHERE kind = 'library' AND part = 0");
  assert.throws(() => readSnapshotChunks(db.prepare(snapshotSql).all()), /incomplete/);
  db.close();
});
