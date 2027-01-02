// The stories the world has told by itself and has to go on being able to tell (Reuben, 1 January 2027): which of the seven kinds turn up in the worlds longrun.mjs
// has played, and which of the seven faults found with them. It looks for the kind of story and not for the same people, for any change to the rules makes other worlds of the same seeds.
//   node hinterland/tools/canon.mjs <folder> [worlds: 1-8 or 3,7]
// `possible` is the story as it was found. `anything that came of it` is what Reuben wants to be possible besides, seldom and never certain.
// The stories themselves, with seeds and days: canonical-stories.md in the project's files.
import fs from 'node:fs';
import path from 'node:path';
const [dir, which] = process.argv.slice(2),
  on = f => !which || which.split(',').some(w => (([a, b = a]) => parseInt(f) >= a && parseInt(f) <= b)(w.split('-').map(Number))),
  files = dir ? fs.readdirSync(dir).filter(f => /^\d+\.jsonl$/.test(f) && on(f)).sort((a, b) => parseInt(a) - parseInt(b)) : []; // prettier-ignore
if (!files.length) {
  console.log('node hinterland/tools/canon.mjs <folder> [worlds]: no <world>.jsonl there');
  process.exit(1);
}

// Every story gives [what was found, ...], the best first, each { day, says }.
const STORIES = {
  'Yorick: one is killed as the monster, and another was it': ({ land }) => {
    const clawed = land.filter(o => o.e.kind === 'clawed');
    return land
      .filter(
        o =>
          o.e.kind === 'it was a man' &&
          !clawed.some(c => c.e.band === o.e.band && c.e.day <= o.e.day) &&
          clawed.some(c => c.e.day < o.e.day) &&
          clawed.some(c => c.e.day > o.e.day),
      ) // prettier-ignore
      .map(o => ({ id: o.e.id, day: o.e.day, says: o.says }));
  },
  // `right`: it was found out. Until evidence came into the game that was written down by itself ('came out'); since then somebody has to know and say so, and it ends with
  // 'their name was cleared', whose causes lead back to the blame, and where there was a rope, to that. A name cleared of a blame without a rope counts as well.
  'Sigea: somebody is hanged or blamed for what another did': ({ land, lid }) => {
    const roots = o => {
        const all = new Set();
        const go = id => all.has(id) || (all.add(id), [lid.get(id)?.e.why ?? []].flat().forEach(go));
        go(o.e.id);
        return all;
      },
      out = land.filter(o => o.e.kind === 'their name was cleared' || (o.e.what === 'rope' && o.e.did === 'came out')).map(o => ({ o, of: roots(o) })), // prettier-ignore
      rope = land.filter(
        o => o.e.what === 'rope' && o.e.lies && !['came out', 'speak', 'pay'].includes(o.e.did),
      ),
      told = o => ({ id: o.e.id, day: o.e.day, says: o.says });
    return [
      ...rope.map(o => ({ ...told(o), right: out.find(x => x.of.has(o.e.id))?.o.says ?? null })),
      ...out.filter(x => !rope.some(o => x.of.has(o.e.id))).map(x => ({ ...told(x.o), right: x.o.says })),
    ];
  },
  'Gifts on the step: a tie made of things alone, and then nothing on the step': ({ land }) =>
    land
      .filter(o => o.e.kind === 'no more on the step')
      .sort((a, b) => (b.e.n ?? 0) - (a.e.n ?? 0))
      .map(o => ({ day: o.e.day, says: `${o.says} ${o.e.n ?? '?'} times.` })),
  'The turnip feud: a tale told on after one of the two has gone, and not believed by all': ({ village }) => {
    const gone = new Map();
    for (const o of village) if (o.e.kind === 'wentoff' && o.e.by) gone.set(o.e.by, o.e.day);
    else if (o.e.kind === 'died' && o.e.to) gone.set(o.e.to, o.e.day); // prettier-ignore
    const by = new Map(village.map(o => [o.e.id, o.e])),
      tales = new Map();
    for (const o of village) {
      if (o.e.kind !== 'handeddown') continue;
      const of = by.get(o.e.why?.[0]);
      if (!of || ![of.by, of.to].some(p => gone.get(p) < o.e.day)) continue;
      tales.set(of.id, [...(tales.get(of.id) ?? []), o]);
    }
    return [...tales.values()]
      .filter(l => l.length >= 3 && l.some(o => o.e.more?.no))
      .sort((a, b) => b.length - a.length)
      .map(l => ({ day: l.at(-1).e.day, says: `${l.length} times after one of them had gone, ${l.filter(o => o.e.more?.no).length} would not hear it: ${l[0].says}` })); // prettier-ignore
  },
  'The comb: one thing through many hands, and known again': ({ village }) => {
    const open = [], // { what, hand, hands, known }
      done = [];
    for (const { e } of village) {
      if (e.kind === 'soldon' || e.kind === 'gavestolen') {
        let c = open.find(c => c.what === e.what && c.hand === e.by);
        if (!c) open.push((c = { what: e.what, hands: [e.by], known: 0, from: e.day }));
        c.hands.push((c.hand = e.to));
        c.day = e.day;
        if (!done.includes(c)) done.push(c);
      } else if (e.kind === 'knewagain') {
        const c = open.find(c => c.what === e.what && c.hand === e.to);
        if (c) c.known++;
      }
    }
    return done
      .filter(c => c.hands.length >= 4 && c.known)
      .sort((a, b) => b.hands.length - a.hands.length)
      .map(c => ({
        day: c.from,
        says: `a ${c.what} in ${c.hands.length} pairs of hands until day ${Math.round(c.day)}, known again ${c.known} times`,
      }));
  },
  'The road: somebody will not take it any more, for what happened there': ({ land, lid }) =>
    land
      .filter(o => o.e.kind === 'road given up' && (o.e.why ?? []).some(w => /killed|robbed|held up|waylaid|died/.test(lid.get(w)?.e.kind ?? '')))
      .map(o => ({ day: o.e.day, says: `${o.says} (${lid.get(o.e.why.find(w => /killed|robbed|held up|waylaid|died/.test(lid.get(w)?.e.kind ?? ''))).says})` })), // prettier-ignore
};
// What came of it afterwards: every deed of the land that gives this one as its cause. Today there is none where the wrong one died for it; when somebody can find
// out, doubt it, own up or keep silent, it has to name the deed in its `why`, and then it is counted here.
const AFTER = ['Yorick'];
// What must not happen. Each gives what it found.
const FAULTS = {
  'killed, and about again under the same name': ({ land }) => {
    const seen = new Map();
    for (const o of land)
      if (o.e.name && o.e.kind !== 'killed a stranger') seen.set(o.e.name + ' ' + (o.e.by ?? ''), o.e.day);
    return land.filter(
      o => o.e.kind === 'killed a stranger' && seen.get(o.e.name + ' ' + o.e.to) > o.e.day + 1,
    );
  },
  'good to themselves in secret, and thanked for it': ({ village }) =>
    village.filter(o => o.e.kind === 'left' && o.e.by && o.e.by === o.e.to),
  'an inner number in a sentence': ({ all }) =>
    all.filter(o => /\b[pe]\d+\b|#\d|undefined|THREW|\[object/.test(o.says ?? '')),
  'thrown at one and hitting another, and the words name the first': ({ village }) => village.filter(o => o.e.kind === 'threw' && o.e.more?.hit && o.e.more.hit !== o.e.to && / and hit the /.test(o.says)), // prettier-ignore
  'an affair told as if it were behind the back of their own': ({ village }) =>
    village.filter(o => o.e.kind === 'affair' && / seeing somebody else behind the back of /.test(o.says)),
  'broken grammar (there is ducks; an exception, but not)': ({ all }) =>
    all.filter(o => /there is ducks|an exception, but not/.test(o.says ?? '')),
};

const found = {},
  faults = {};
for (const f of files) {
  const w = parseInt(f),
    all = fs.readFileSync(path.join(dir, f), 'utf8').split('\n').flatMap(l => {
      try {
        const o = JSON.parse(l);
        return o.k === 'd' ? [o] : [];
      } catch {
        return []; // the last line of a world that was stopped
      }
    }), // prettier-ignore
    land = all.filter(o => o.at === 'land'),
    W = { all, land, village: all.filter(o => o.at === 'village'), lid: new Map(land.map(o => [o.e.id, o])) };
  for (const k in STORIES)
    for (const o of STORIES[k](W))
      (found[k] ??= []).push({ w, ...o, after: o.id && land.filter(x => x.e.why?.includes?.(o.id)).length });
  for (const k in FAULTS)
    for (const o of FAULTS[k](W)) (faults[k] ??= []).push({ w, day: o.e.day, says: o.says });
}
const line = o => `     world ${o.w}, day ${Math.round(o.day)}: ${String(o.says).slice(0, 230)}`;
console.log(
  `${files.length} worlds: ${files.map(f => parseInt(f)).join(', ')}\n\nStories that have to stay possible`,
);
for (const k in STORIES) {
  const l = found[k] ?? [],
    ws = new Set(l.map(o => o.w));
  console.log(`${l.length ? 'yes' : 'NO '}  ${k}: ${l.length} in ${ws.size} of ${files.length} worlds`);
  for (const w of [...ws].slice(0, 3)) console.log(line(l.find(o => o.w === w)));
  if (l.some(o => 'right' in o))
    console.log(`     found out in the end: ${l.filter(o => o.right).length} of ${l.length}`);
  if (AFTER.includes(k.split(':')[0]))
    console.log(`     anything that came of it afterwards: ${l.filter(o => o.after).length} of ${l.length}`);
}
console.log('\nWhat must not happen');
for (const k in FAULTS) {
  const l = faults[k] ?? [];
  console.log(`${l.length ? 'BAD' : 'ok '}  ${k}: ${l.length}`);
  for (const o of l.slice(0, 2)) console.log(line(o));
}
