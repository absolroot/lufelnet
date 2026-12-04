import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../apps/synergy/friends/', import.meta.url);
const read = file => JSON.parse(readFileSync(new URL(file, root), 'utf8'));
const sharedGifts = read('gifts-es.json');
const roster = { ...read('friend_num.json'), ...read('cyber_freind_num.json') };
const files = readdirSync(new URL('kr/', root)).filter(file => file.endsWith('.json'));
let choices = 0;
let gifts = 0;
for (const [name, entry] of Object.entries(roster)) {
  if (!entry.inactive) assert(files.includes(name + '.json'), name + ': missing source detail');
}
const list = value => Array.isArray(value) ? value : value ? [value] : [];
for (const file of files) {
  const original = read('kr/' + file).data;
  const spanish = read('es/' + file).data;
  const owner = file.slice(0, -5);
  if (roster[owner]?.tip_kr) assert(roster[owner].tip_es?.trim(), owner + ': missing tip');
  for (const [key, fields] of Object.entries({
    unlock_quest: ['name', 'details'],
    special_award: ['name', 'description'],
    friend_lover_dialog: ['content']
  })) {
    const source = list(original[key]);
    const localized = list(spanish[key]);
    assert(localized.length >= source.length, owner + ': missing ' + key);
    for (const [i, row] of source.entries()) {
      for (const field of fields) {
        if (row[field]?.trim()) assert(localized[i][field]?.trim(), owner + ': missing ' + key + '.' + field);
      }
    }
  }
  for (const note of original.unlock_notes || []) {
    assert(spanish.unlock_notes?.some(n => n.type === note.type && n.text?.trim()), owner + ': missing unlock note');
  }
  const items = [...spanish.item, ...(spanish.krCnGiftIds || []).map(id => sharedGifts[id])];
  const byId = new Map(items.map(item => [item.image, item]));
  assert.equal(byId.size, items.length, owner + ': duplicate gift');
  for (const item of original.item) {
    const es = byId.get(item.image);
    assert(es?.name?.trim(), owner + ': missing gift ' + item.image);
    for (const field of ['synergy', 'bonus_synergy', 'new_gift_synergy']) {
      assert.equal(es[field], item[field], owner + ': ' + item.image + ' / ' + field);
    }
    gifts++;
  }
  for (const field of ['advance_dialog', 'visit_dialog', 'romance_dialog']) {
    const dialogs = spanish[field] || [];
    for (const [i, row] of (original[field] || []).entries()) {
      const translated = dialogs[i];
      assert(translated, owner + ': missing ' + field);
      if (row.rank_up) {
        const rank = translated.krCnRank || translated.rank_up;
        assert.equal(rank.from, row.rank_up.from, owner);
        assert.equal(rank.to, row.rank_up.to, owner);
      }
      for (const [j, group] of (row.good_answers || []).entries()) {
        for (const [k, answer] of group.entries()) {
          const es = translated.good_answers[j]?.[k];
          assert(es?.content?.trim(), owner + ': missing choice');
          assert.equal(es.reward, answer.reward, owner + ': wrong choice reward');
          choices++;
        }
      }
    }
  }
  assert.doesNotMatch(JSON.stringify(spanish), /[가-힣]/, owner + ': Korean in Spanish data');
}
console.log(`Spanish Synergy: ${files.length} confidants, ${choices} answers, ${gifts} gift associations checked.`);
