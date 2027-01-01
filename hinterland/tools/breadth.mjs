// How far does one thing reach? Not how long a chain is, but how many different parts of the game, households and named people it touches.
//   node hinterland/tools/breadth.mjs <folder that longrun.mjs wrote> [show=5]
// A story is a deed without a cause and all that came of it, however it branches. Only what came of something else is counted as reached, and a person once.
import fs from 'node:fs';
import path from 'node:path';

// lines: what longrun.mjs wrote of one world. -> [{ first, deeds: [line], files, houses, people, days }], the broadest first
export function stories(lines) {
  const by = new Map(),
    root = new Map(),
    out = new Map();
  for (const o of lines) if (o.k === 'd' && o.at === 'land') by.set(o.e.id, o);
  // where it all began: the first cause of the first cause. A cause is always older than what came of it, so this ends.
  const first = id => {
    if (root.has(id)) return root.get(id);
    const up = [by.get(id).e.why ?? []].flat().filter(w => w < id && by.has(w)),
      r = up.length ? first(up[0]) : id;
    root.set(id, r);
    return r;
  };
  for (const id of by.keys()) {
    const r = first(id);
    (out.get(r) ?? out.set(r, []).get(r)).push(by.get(id));
  }
  return [...out.values()]
    .filter(l => l.length > 1)
    .map(l => {
      const who = Object.assign({}, ...l.map(o => o.named ?? {}));
      return {
        first: l[0],
        deeds: l,
        files: new Set(l.map(o => o.file)).size,
        houses: new Set(Object.values(who)).size,
        people: Object.keys(who).length,
        days: l.at(-1).e.day - l[0].e.day,
      };
    })
    .sort((a, b) => b.houses + b.files - a.houses - a.files);
}
// What a folder says in one line a world: the middle and the top tenth, for a mean hides both.
const at = (l, q) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * q)] ?? 0,
  KEYS = { files: 'parts of the game', houses: 'households', people: 'named people', days: 'days' };
export const sums = S => Object.fromEntries(Object.keys(KEYS).map(k => [k, [at(S.map(s => s[k]), 0.5), at(S.map(s => s[k]), 0.9), at(S.map(s => s[k]), 1)]])); // prettier-ignore

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const all = [],
    say = S => `${S.length} stories, ${S.filter(s => s.houses > 2).length} that reach three households or more, ${S.filter(s => s.files > 2).length} that go through three parts of the game or more; middle, top tenth, most: ` + Object.entries(sums(S)).map(([k, v]) => `${KEYS[k]} ${v.join(', ')}`).join('; '); // prettier-ignore
  for (const f of fs.readdirSync(process.argv[2]).filter(f => f.endsWith('.jsonl'))) {
    const S = stories(fs.readFileSync(path.join(process.argv[2], f), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l))); // prettier-ignore
    console.log(`world ${f.slice(0, -6)}: ${say(S)}`);
    all.push(...S.map(s => ({ ...s, world: f.slice(0, -6) })));
  }
  console.log(`\nall: ${say(all)}`);
  all.sort((a, b) => b.houses + b.files - a.houses - a.files);
  for (const s of all.slice(0, +(process.argv[3] ?? 5))) {
    console.log(`\nworld ${s.world}: ${s.files} parts of the game, ${s.houses} households, ${s.people} people, ${Math.round(s.days)} days`); // prettier-ignore
    for (const o of s.deeds.slice(0, 14)) console.log(`  day ${o.e.day} [${o.file}] ${o.says ?? o.e.kind}`);
  }
}
