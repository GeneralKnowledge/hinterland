// Whose lives does a place change? node hinterland/tools/reach.mjs [worlds, as 1,2,3] [years] [place] [chains to tell]
// The worlds of alone.mjs, with nobody playing. Every deed that happened at the place is a beginning; whatever names one of them as its cause, and whatever names
// that, is followed out of it (`why`, ledger.js). Counted are the people elsewhere whom something of it came to: by their own id where they have one, and
// not those who only drove the cart. Beside it the same world with that place cut off: it sends nobody and nothing, and nobody hears of it.
import { world, whys, say } from './causes.mjs';
import { run } from './alone.mjs';
const DROVE = new Set(['held up', 'came again', 'came spoilt']); // whoever is named there only brought it

// The deeds that come of what happened at `place`, those elsewhere among them, and who is in them.
export function reach({ all, by, sys }, place) {
  const from = new Map(), // deed: the cause of it nearest to the place
    far = [],
    people = new Map();
  const files = c => new Set(c.map(e => sys.get(e.id))).size,
    chain = e => {
      const l = [e];
      for (let id = from.get(e.id); id != null; id = from.get(id)) l.unshift(by.get(id));
      return l;
    };
  for (const e of all) {
    // of several causes the one with the longest way behind it
    const ids = whys(e).filter(id => from.has(id)),
      rate = id => ids.length > 1 && files(chain(by.get(id))),
      w = ids.sort((a, b) => rate(b) - rate(a))[0];
    if (e.node === place || (w === undefined && e.to === place && e.node === undefined))
      from.set(e.id, w ?? null);
    else if (w !== undefined) {
      from.set(e.id, w);
      far.push(e);
      if (DROVE.has(e.kind)) continue;
      const ids = [e.who, e.by, e.mind].filter(id => typeof id === 'string' && /[:~]/.test(id) && !id.startsWith('port:')); // prettier-ignore
      for (const id of ids) people.set(id, [...(people.get(id) ?? []), e]);
      if (!ids.length && typeof e.name === 'string') people.set(`${e.name} of ${e.node ?? e.to}`, [e]);
    }
  }
  const chains = far.map(chain);
  return { far, people, chains, files, systems: chains.reduce((m, c) => Math.max(m, files(c)), 0) };
}

const ends = (w, place) => {
  const t = w.set.nodes.filter(n => n.kind === 'town' && n.id !== place);
  return { folk: Math.round(t.reduce((v, n) => v + w.s.nodes[n.id].folk, 0)), empty: t.filter(n => w.s.nodes[n.id].folk < 6).length, here: Math.round(w.s.nodes[place].folk) }; // prettier-ignore
};
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [, , worlds = '1,2', years = 5, place = 'saltwick', tell = 2] = process.argv;
  for (const seed of worlds.split(',').map(Number)) {
    const R = world(seed, years * 96),
      r = reach(R, place),
      has = ends(R.w, place),
      kinds = {};
    for (const e of r.far) kinds[e.kind] = (kinds[e.kind] ?? 0) + 1;
    // the same without it
    const cut = run(seed, years, true, null, w => { for (const P of w.ports?.all.values() ?? []) if (P.id === place) P.sends = () => {}; }); // prettier-ignore
    const not = ends(cut.w, place);
    console.log(`world ${seed}: ${R.all.length} deeds, ${r.far.length} elsewhere came of ${place}; ${r.people.size} people elsewhere; most systems ${r.systems}; longest ${r.chains.reduce((m, c) => Math.max(m, c.length), 0)}; towns ${has.folk} (cut off: ${not.folk}), left empty ${has.empty} (${not.empty}), ${place} itself ${has.here} (${not.here}); deeds cut off ${cut.all.length}`); // prettier-ignore
    console.log('   ' + Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([k, n]) => `${k} ${n}`).join(', ')); // prettier-ignore
    const told = new Set();
    for (const c of r.chains.sort((a, b) => r.files(b) - r.files(a) || b.length - a.length)) {
      if (told.size >= +tell || told.has(c[0].id)) continue;
      told.add(c[0].id);
      console.log(say(R, c).join('\n') + '\n');
    }
  }
}
