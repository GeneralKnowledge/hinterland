// Does everything still belong to somebody? Reads what longrun.mjs has written: node hinterland/tools/owned.mjs <folder>
// A rider who only passes through (horses.js) is nobody's neighbour and not counted as unknown.
// Things in two hands at once, things whose owner nobody knows any more, debts and promises that went without a word, and answers given twice to one deed.
import fs from 'node:fs';
import path from 'node:path';
const SMALL = 3, // coin that a lender lets go
  kind = key => key.slice(0, key.indexOf(':')),
  // what somebody says or does because of one deed, and should not do again
  ONCE = /asked|accused|forgiv|forgave|was not|refus|would not|gave their word|made it good|took over|found their place|had their place|home after all|was taken in|was remembered/; // prettier-ignore
export function owned(lines) {
  const out = {
      twice: new Set(),
      lost: new Map(),
      debts: 0,
      gone: [],
      words: 0,
      broke: [],
      again: [],
      things: {},
      held: 0,
      passed: 0,
    },
    ends = new Map(), // the deeds that name an older one as their cause
    seen = new Map();
  for (const { k, at, e } of lines) {
    if (k !== 'd' || at !== 'land') continue;
    for (const w of [e.why ?? []].flat()) (ends.get(w) ?? ends.set(w, []).get(w)).push(e);
    if (!ONCE.test(e.kind) || !e.why?.length) continue;
    const key = [e.kind, e.why.join(), e.by, e.to, e.who, e.mind, e.key, e.what].join('|');
    if (seen.has(key)) out.again.push([seen.get(key), e]);
    else seen.set(key, e);
  }
  const debts = new Map(),
    words = new Map();
  let was = {};
  for (const { k, day, owned: o } of lines) {
    if (k !== 's' || !o) continue;
    for (const t of o.twice) out.twice.add(t);
    for (const [key, id] of o.lost)
      if (!out.lost.has(key) && !/^rider:/.test(id)) out.lost.set(key, [Math.round(day), id]);
    for (const [key, [own, holder]] of Object.entries(o.things)) {
      if (holder) out.held++;
      if (was[key] && was[key][0] !== own) out.passed++;
    }
    was = o.things;
    const now = new Set(o.debts.map(d => d[0])),
      said = new Set(o.words.map(w => w[0]));
    // a debt may have become a promise of the one who borrowed it: then it goes on there
    for (const [e, d] of debts) if (!now.has(e)) (debts.delete(e), d[3] >= SMALL && !said.has(e) && !ends.has(e) && out.gone.push([Math.round(day), ...d])); // prettier-ignore
    for (const [e, w] of words) if (!said.has(e)) (words.delete(e), !ends.has(e) && out.broke.push([Math.round(day), ...w])); // prettier-ignore
    for (const d of o.debts) (debts.has(d[0]) || out.debts++, debts.set(d[0], d));
    for (const w of o.words) (words.has(w[0]) || out.words++, words.set(w[0], w));
  }
  for (const key in was) out.things[kind(key)] = (out.things[kind(key)] ?? 0) + 1;
  return out;
}
if (process.argv[1] === new URL(import.meta.url).pathname)
  for (const f of fs.readdirSync(process.argv[2]).filter(f => f.endsWith('.jsonl'))) {
    const o = owned(fs.readFileSync(path.join(process.argv[2], f), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l))); // prettier-ignore
    console.log(`world ${f.slice(0, -6)}: at the end ${Object.entries(o.things).map(([k, n]) => `${n} ${k}`).join(', ')}; ${o.passed} went to another owner. In two hands ${o.twice.size}, owner not known ${o.lost.size}, of ${o.debts} debts gone without a word ${o.gone.length}, of ${o.words} promises ${o.broke.length}, answered twice ${o.again.length}`); // prettier-ignore
    for (const [key, l] of [...o.lost].slice(0, 4)) console.log('   owner not known:', key, ...l);
    for (const l of o.gone.slice(0, 4)) console.log('   debt gone:', ...l);
    for (const l of o.broke.slice(0, 4)) console.log('   promise gone:', ...l);
    for (const [a, b] of o.again.slice(0, 6)) console.log('   twice:', JSON.stringify(a), JSON.stringify(b));
  }
