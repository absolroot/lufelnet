import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const here = new URL('./', import.meta.url);
const root = new URL('../../', here);
const output = new URL('dist/', here);
const regionGroups = JSON.parse(await readFile(new URL('_data/tactic_region_groups.json', root), 'utf8'));
const exampleLimit = 6;
const teammateLimit = 5;
const recentPostLimit = 10;
const excludedNames = new Set(['원더', 'Wonder', '-', '']);
const publishedUrl = 'https://tactic-parties.lufel.net/v1/version.json';

export const snapshotSql = [
  'SELECT s.generation, c.part, c.body',
  'FROM tactic_snapshot_state AS s',
  "JOIN tactic_snapshot_chunks AS c ON c.kind = 'library'",
  'WHERE s.id = 1 AND s.generation > 0',
  'ORDER BY c.part'
].join(' ');

function normalizeName(name) {
  return name.normalize('NFC').replace(/\u200b/g, '').trim();
}

function normalizeParty(party, names, version) {
  // Tactic Maker stores [slot1, slot2, slot3, navigator, slot4]. Legacy lists include Wonder.
  const navigatorSlot = version === 'v3' ? 3 : 4;
  const extraSlot = navigatorSlot + 1;
  const navigator = party[navigatorSlot]?.name;
  const hasFuuka = typeof navigator === 'string' && names.get(normalizeName(navigator)) === '후카';
  const members = new Map();

  for (const [slot, member] of party.entries()) {
    // Saved records can retain an occupant after changing away from Fuuka.
    if ((slot === extraSlot && !hasFuuka) || typeof member?.name !== 'string') continue;
    const rawName = normalizeName(member.name);
    if (excludedNames.has(rawName)) continue;
    const name = names.get(rawName);
    if (!name) return [];
    if (members.has(name)) continue;

    const ritual = String(member.ritual ?? '').trim();
    const participant = { name, role: slot === navigatorSlot ? 'navigator' : 'combat' };
    if (/^[0-6]$/.test(ritual)) participant.ritual = Number(ritual);
    members.set(name, participant);
  }

  return [...members.values()];
}

function newSummary() {
  return { posts: 0, teammates: new Map(), recentTeammates: new Map(), examples: [], seenParties: new Set() };
}

function countTeammate(teammates, member) {
  const counts = teammates.get(member.name) || { combat: 0, navigator: 0 };
  counts[member.role] += 1;
  teammates.set(member.name, counts);
}

function addParty(summary, name, party, partyKey, example) {
  summary.posts += 1;
  for (const member of party) {
    if (member.name !== name) {
      countTeammate(summary.teammates, member);
      if (summary.posts <= recentPostLimit) countTeammate(summary.recentTeammates, member);
    }
  }
  if (example && summary.examples.length < exampleLimit && !summary.seenParties.has(partyKey)) {
    summary.seenParties.add(partyKey);
    summary.examples.push(example);
  }
}

function rankTeammates(teammates, countFor) {
  return [...teammates]
    .map(([name, counts]) => ({ name, count: countFor(counts) }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'))
    .slice(0, teammateLimit);
}

function rankByRole(teammates) {
  return {
    combat: rankTeammates(teammates, counts => counts.combat),
    navigator: rankTeammates(teammates, counts => counts.navigator)
  };
}

function publicSummary(summary) {
  return {
    posts: summary.posts,
    teammates: rankTeammates(summary.teammates, counts => counts.combat + counts.navigator),
    teammatesByRole: rankByRole(summary.teammates),
    ...(summary.posts > recentPostLimit && {
      recent: { posts: recentPostLimit, teammatesByRole: rankByRole(summary.recentTeammates) }
    }),
    examples: summary.examples
  };
}

export function buildPartyIndex(tactics, roster, slugMap, group) {
  if (!Object.hasOwn(regionGroups, group)) throw new Error('Unknown tactic region group');
  const regions = new Set(regionGroups[group]);
  if (!Array.isArray(tactics)) throw new Error('Snapshot tactics are missing');
  const names = new Map();
  for (const name of roster) {
    if (excludedNames.has(name)) continue;
    names.set(normalizeName(name), name);
    const entry = slugMap[name];
    for (const alias of [entry?.slug, ...(entry?.aliases || [])]) {
      if (alias) names.set(normalizeName(alias), name);
    }
  }

  const characters = new Map();
  const seenPosts = new Set();
  // The source snapshot preserves created_at DESC, id DESC.
  for (const tactic of tactics) {
    if (!tactic || tactic.id == null || !Array.isArray(tactic.party)) throw new Error('Invalid snapshot tactic row');
    const id = String(tactic.id);
    if (seenPosts.has(id)) throw new Error('Duplicate tactic in the snapshot');
    seenPosts.add(id);
    const region = String(tactic.region || '').trim().toLowerCase();
    if (!regions.has(region)) continue;
    const party = normalizeParty(tactic.party, names, tactic.tactic_version);
    if (party.length < 2) continue;
    const lineup = party.map(({ name, ritual }) => [name, ritual ?? null]);
    lineup.sort(([a], [b]) => a.localeCompare(b, 'ko'));
    const partyKey = JSON.stringify(lineup);
    const example = typeof tactic.url === 'string' && tactic.url.trim() ? {
      date: String(tactic.created_at || '').slice(0, 10),
      party: party.map(({ role, ...member }) => member)
    } : null;

    for (const { name, ritual } of party) {
      if (!characters.has(name)) characters.set(name, { overall: newSummary(), byRitual: new Map() });
      const { overall, byRitual } = characters.get(name);
      addParty(overall, name, party, partyKey, example);
      if (ritual !== undefined) {
        const filter = ritual === 0 || ritual === 6 ? String(ritual) : '1+';
        if (!byRitual.has(filter)) byRitual.set(filter, newSummary());
        addParty(byRitual.get(filter), name, party, partyKey, example);
      }
    }
  }

  return { characters: Object.fromEntries([...characters].sort(([a], [b]) => a.localeCompare(b, 'ko')).map(([name, entry]) => [
    name, {
      ...publicSummary(entry.overall),
      byRitual: Object.fromEntries([...entry.byRitual].map(([ritual, summary]) => [ritual, publicSummary(summary)]))
    }
  ])) };
}

export function readSnapshotChunks(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new Error('The D1 library snapshot is empty');
  const { generation } = rows[0];
  if (!Number.isInteger(generation) || generation < 1 ||
      !rows.every((row, part) => row.generation === generation && row.part === part && typeof row.body === 'string')) {
    throw new Error('The D1 library snapshot chunks are incomplete');
  }
  return JSON.parse(rows.map(row => row.body).join('')).tactics;
}

async function readD1Snapshot() {
  const { CLOUDFLARE_ACCOUNT_ID, TACTIC_PARTIES_D1_READ_TOKEN } = process.env;
  if (!CLOUDFLARE_ACCOUNT_ID || !TACTIC_PARTIES_D1_READ_TOKEN) throw new Error('Cloudflare D1 read credentials are missing');
  const config = await readFile(new URL('../tactic-cache/wrangler.toml', here), 'utf8');
  const databaseId = config.match(/^database_id\s*=\s*"([0-9a-f-]+)"/m)?.[1];
  if (!databaseId) throw new Error('The tactic cache database ID is missing');
  const endpoint = ['https://api.cloudflare.com/client/v4/accounts', CLOUDFLARE_ACCOUNT_ID, 'd1/database', databaseId, 'query'].join('/');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TACTIC_PARTIES_D1_READ_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql: snapshotSql }),
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error('D1 snapshot read failed (HTTP ' + response.status + ')');
  const payload = await response.json();
  const result = payload.result?.[0];
  if (!payload.success || !result?.success) throw new Error('D1 did not return a successful snapshot result');
  console.log('D1 metering:', JSON.stringify({
    rows_read: result.meta?.rows_read, rows_written: result.meta?.rows_written
  }));
  return readSnapshotChunks(result.results);
}

async function loadRoster(file) {
  const window = {};
  runInNewContext(await readFile(new URL('data/' + file, root), 'utf8'), { window }, { filename: file });
  const list = window.characterList;
  if (!list?.mainParty?.length || !list?.supportParty?.length) throw new Error('Missing release roster in ' + file);
  return new Set([...list.mainParty, ...list.supportParty]);
}

export function buildMaskedCharacters(regional, releasedRegional, globalRoster, slugMap) {
  const maskTeammates = teammates => teammates.map(member => globalRoster.has(member.name)
    ? member : { spoiler: true, count: member.count });
  const maskByRole = ({ combat, navigator }) => ({
    combat: maskTeammates(combat),
    navigator: maskTeammates(navigator)
  });
  const maskSummary = ({ posts, teammates, teammatesByRole, examples, recent }) => ({
    posts,
    teammates: maskTeammates(teammates),
    teammatesByRole: maskByRole(teammatesByRole),
    ...(recent && { recent: { posts: recent.posts, teammatesByRole: maskByRole(recent.teammatesByRole) } }),
    examples: examples.map(({ date, party }) => ({
      date,
      party: party.map(member => globalRoster.has(member.name) ? member : { spoiler: true })
    }))
  });
  return Object.fromEntries(Object.entries(regional.characters)
    .filter(([name, entry]) => slugMap[name]?.slug && entry.posts !== releasedRegional.characters[name]?.posts)
    .map(([name, entry]) => [slugMap[name].slug, {
      ...maskSummary(entry),
      byRitual: Object.fromEntries(Object.entries(entry.byRitual).map(([key, summary]) => [key, maskSummary(summary)]))
    }]));
}

async function main() {
  const local = process.argv[2];
  const tactics = local ? JSON.parse(await readFile(local, 'utf8')).tactics : await readD1Snapshot();
  const slugMap = JSON.parse(await readFile(new URL('_data/character_slugs.json', root), 'utf8'));
  const [regionalRoster, globalRoster] = await Promise.all([
    loadRoster('character_info.js'), loadRoster('character_info_glb.js')
  ]);
  const regional = buildPartyIndex(tactics, regionalRoster, slugMap, 'kr-cn-tw');
  const global = buildPartyIndex(tactics, globalRoster, slugMap, 'global');
  const releasedRegional = buildPartyIndex(tactics, globalRoster, slugMap, 'kr-cn-tw');
  const maskedCharacters = buildMaskedCharacters(regional, releasedRegional, globalRoster, slugMap);
  const results = [
    ['kr-cn-tw', JSON.stringify(regional)],
    ['global', JSON.stringify(global)],
    ['kr-cn-tw-spoiler-free', JSON.stringify({ ...releasedRegional, maskedCharacters })]
  ];
  const headers = await readFile(new URL('headers.txt', here), 'utf8');
  const hash = createHash('sha256').update(JSON.stringify([headers, results])).digest('hex');
  await mkdir(new URL('v1/', output), { recursive: true });
  await Promise.all([
    writeFile(new URL('_headers', output), headers),
    writeFile(new URL('v1/version.json', output), JSON.stringify({ hash })),
    ...results.map(([file, json]) => {
      console.log(file + ': ' + Buffer.byteLength(json) + ' JSON bytes');
      return writeFile(new URL('v1/' + file + '.json', output), json);
    })
  ]);

  if (!local && process.env.GITHUB_OUTPUT) {
    let current;
    try {
      const response = await fetch(publishedUrl, { signal: AbortSignal.timeout(10000), cache: 'no-store' });
      if (response.ok) current = (await response.json()).hash;
    } catch {
      // First deployment or an unavailable static host. The generated data is ready to publish.
    }
    await writeFile(process.env.GITHUB_OUTPUT, 'changed=' + (current !== hash) + '\n', { flag: 'a' });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
