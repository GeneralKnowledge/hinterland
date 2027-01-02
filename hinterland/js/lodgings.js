// Who of a city's thousand lives with whom, and behind which of the doors. Nobody is given a bed by themselves: first there are households, which are the same for as
// long as the city is, and then each of them finds a house that suits what it has. So a child is never alone, and what one sees in a room is who sleeps there.
//   household  { id, kind, folk: [numbers], rich: 0 to 1 }. kind: 'family'; 'poor', who share a house with others, a room each; 'bunk', somebody alone among
//              many; 'watch', the same for guards; 'orphans', all of them and who looks after them
//   lodge(doors, look, { taken }) → { beds: the door of each, by number; nth: the how manieth each is behind that door; use: Map(number of a door → { kind, folk, homes }),
//              shops: Map(number of a door → whoever works there), offices: Map(number of a door → 'court', 'hall', 'records', 'scribe' or 'post') }
//              A door that is not in `use` is no home: one of the city's own houses (offices.js), a workshop, or else a store
//   fits(d)    could it be one of the city's own houses: on the street, and not half inside a hill
//   taken(d)   doors that are no bunkhouse and no workshop, because somebody else keeps that street
// It all follows from the numbers and the doors, so nothing is kept, and it is the same whether the city was ever drawn or not. When a house comes or goes, few move.
import { hash } from 'base/random.js';

const { max, min, floor, abs, hypot, ceil } = Math,
  ORPHANS = 20,
  KEEP = 2, // look after them
  FULL = { bunk: 28, watch: 24, poor: 3 }, // people, people, households behind one door
  MONEY = { guard: 0.45, trader: 0.75, maker: 0.6, faithful: 0.4, carrier: 0.25, townsman: 0.35, child: 0 },
  OFFICES = ['court', 'hall', 'records', 'post', 'scribe'],
  known = new Map();

// The part of the city a household lives in, as far as houses allow: 0 to QUARTERS - 1, going round from the north-west.
export const QUARTERS = 6,
  quarter = (id, look) => floor(QUARTERS * hash(id + look, 1, 2081));
// And the one a door is in.
export const side = d => min(QUARTERS - 1, floor((QUARTERS * (Math.atan2(d.z, d.x) + Math.PI)) / (2 * Math.PI))); // prettier-ignore
const LIVES = 0.9; // how much that counts, where how well a house suits them is 0 to 2
// jobOf: what each of them does, set: how many there are; both from thousand.js.
export function households(look, jobOf, set) {
  const key = `${look}/${set}`;
  if (known.has(key)) return known.get(key);
  const u = (i, n) => hash(i + look, n, 2077),
    all = Array.from({ length: set }, (_, i) => i),
    by = n => (a, b) => u(a, n) - u(b, n) || a - b,
    l = [],
    of = new Int16Array(set),
    add = (kind, folk, rich) => {
      for (const i of folk) of[i] = l.length;
      l.push({ id: l.length, kind, folk, rich });
    },
    kids = all.filter(i => jobOf(i) === 'child').sort(by(1)),
    faithful = all.filter(i => jobOf(i) === 'faithful').sort(by(2)),
    gone = new Set([...kids, ...faithful.slice(0, KEEP)]);
  add('orphans', [...faithful.slice(0, KEEP), ...kids.slice(0, ORPHANS)], 0.2);
  // who came to the city alone, for work: most porters are, some labourers, and guards who have not married. The last ten of all are at court.
  for (const i of all) {
    const job = jobOf(i),
      alone = { carrier: 0.45, townsman: 0.12, guard: i < 104 ? 0.42 : 0 }[job] ?? 0;
    if (gone.has(i) || u(i, 3) >= alone) continue;
    gone.add(i);
    add(job === 'guard' ? 'watch' : 'bunk', [i], 0.15);
  }
  const grown = all.filter(i => !gone.has(i)).sort(by(4)),
    // makers begin a household of their own, so that nobody has to share a bench
    heads = [...grown.filter(i => jobOf(i) === 'maker'), ...grown.filter(i => jobOf(i) !== 'maker')],
    left = new Set(heads),
    rest = grown.filter(i => jobOf(i) !== 'maker'),
    homes = [];
  for (const i of heads) {
    if (!left.delete(i)) continue;
    const v = u(i, 5),
      n = v < 0.1 ? 0 : v < 0.52 ? 1 : v < 0.82 ? 2 : 3,
      folk = [i];
    while (folk.length <= n && rest.length) {
      const k = rest.pop();
      if (left.delete(k)) folk.push(k);
    }
    homes.push(folk);
  }
  // children: one, two or three to a couple
  const fit = homes.filter(f => f.length > 1).sort((a, b) => u(a[0], 6) - u(b[0], 6)),
    mine = kids.slice(ORPHANS);
  for (const f of fit) for (let n = 1 + floor(3 * u(f[0], 7)); n > 0 && mine.length; n--) f.push(mine.pop());
  for (const [n, i] of mine.entries()) fit[n % fit.length].push(i);
  for (const folk of homes) {
    const grown = folk.filter(i => jobOf(i) !== 'child'),
      rich = min(1, max(...grown.map(i => MONEY[jobOf(i)])) + 0.5 * (u(folk[0], 8) - 0.5));
    add(rich < 0.3 && folk.length < 5 && !folk.some(i => jobOf(i) === 'maker') ? 'poor' : 'family', folk, rich); // prettier-ignore
  }
  const r = { list: l, of };
  known.set(key, r);
  return r;
}

export function lodge(doors, look, { list }, { taken = () => false, fits = () => true, jobOf } = {}) {
  const set = list.reduce((n, h) => n + h.folk.length, 0),
    beds = Array(set),
    nth = new Int16Array(set),
    use = new Map(),
    shops = new Map(),
    offices = new Map();
  if (!doors.length) return { beds: [], nth, use, shops, offices };
  const v = (d, n) => hash(d.i, n, 2078),
    size = new Map(doors.map(d => [d, d.size ?? 20 + 40 * v(d, 1)])),
    means = d => d.means ?? v(d, 2),
    free = new Set(doors),
    enter = (d, kind, l) => {
      const o = use.get(d.i) ?? { kind, folk: [], homes: 0 };
      use.set(d.i, o);
      free.delete(d);
      for (const h of l) {
        o.homes++;
        for (const i of h.folk) {
          beds[i] = d;
          nth[i] = o.folk.length;
          o.folk.push(i);
        }
      }
    },
    of = kind => list.filter(h => h.kind === kind),
    // the largest houses that nobody rich has, at the level of the street
    great = [...doors]
      .filter(d => !d.aloft && !taken(d) && means(d) < 0.8)
      .sort((a, b) => size.get(b) - size.get(a) || a.i - b.i);
  const crowds = [];
  for (const kind of ['orphans', 'bunk', 'watch']) {
    const l = of(kind);
    if (kind === 'orphans') crowds.push([kind, l]);
    else for (let n = ceil(l.length / FULL[kind]), k = 0; k < n; k++) crowds.push([kind, l.filter((_, i) => i % n === k)]); // prettier-ignore
  }
  for (const [kind, l] of crowds) enter(great.find(d => free.has(d)) ?? doors[0], kind, l);
  // Then as many houses as are needed, the larger ones rather than the smaller. What is left over is where people work.
  const poor = of('poor').sort((a, b) => quarter(a.id, look) - quarter(b.id, look)),
    many = ceil(poor.length / FULL.poor),
    lots = [
      ...of('family').map(h => ({ kind: 'family', id: h.id, rich: h.rich, l: [h], q: quarter(h.id, look) })), // prettier-ignore
      ...Array.from({ length: many }, (_, k) => poor.slice(k * FULL.poor, (k + 1) * FULL.poor)).map((l, k) => ({ kind: 'shared', id: 5000 + k, rich: 0.2, l, q: quarter(l[0].id, look) })), // prettier-ignore
    ];
  // The city's own houses: large ones, the nearest to the middle of it, where there are far more houses than anybody lives in.
  if (free.size > lots.length + 80) {
    const l = great.filter(d => free.has(d) && means(d) > 0.2 && fits(d)).slice(0, 40);
    if (l[0]?.x !== undefined) l.sort((a, b) => hypot(a.x, a.z) - hypot(b.x, b.z) || a.i - b.i);
    for (const [n, kind] of OFFICES.entries()) {
      if (!l[n]) break;
      free.delete(l[n]);
      offices.set(l[n].i, kind);
    }
  }
  const good = d => min(1, size.get(d) / 60) + 0.35 * v(d, 3),
    homes = new Set([...free].sort((a, b) => good(b) - good(a) || a.i - b.i).slice(0, lots.length));
  // Whichever two suit each other best first: so when a house is gone, only few others change theirs over it.
  const pairs = [];
  for (const o of lots)
    for (const d of homes) pairs.push([hash(o.id + look, d.i, 947) - 2 * abs(o.rich - means(d)) + (o.kind === 'shared' ? min(1, size.get(d) / 60) : 0) + (d.x !== undefined && side(d) === o.q ? LIVES : 0), o, d]); // prettier-ignore
  pairs.sort((a, b) => b[0] - a[0]);
  const waits = new Set(lots);
  for (const [, o, d] of pairs) {
    if (!waits.has(o) || !homes.has(d)) continue;
    waits.delete(o);
    homes.delete(d);
    enter(d, o.kind, o.l);
    if (!waits.size) break;
  }
  // More households than houses: they move in with whoever has the fewest.
  for (const o of waits) {
    let best = null,
      n = 1e9;
    for (const d of doors) {
      const e = use.get(d.i);
      if (['bunk', 'watch', 'orphans'].includes(e.kind) && doors.length > crowds.length) continue;
      const k = e.folk.length + v(d, 4);
      if (k < n) [best, n] = [d, k];
    }
    use.get(best.i).kind = 'shared';
    enter(best, o.kind, o.l);
  }
  // Whoever makes something has a workshop near home, if a house is to be had for it.
  if (jobOf)
    for (let i = 0; i < set; i++) {
      if (jobOf(i) !== 'maker') continue;
      const h = beds[i];
      let best = null,
        far = 1e9;
      for (const d of free) {
        if (d.aloft || taken(d)) continue;
        const k = h.x === undefined ? hash(i, d.i, 2079) : hypot(d.x - h.x, d.z - h.z);
        if (k < far) [best, far] = [d, k];
      }
      if (!best) break;
      free.delete(best);
      shops.set(best.i, i);
    }
  return { beds, nth, use, shops, offices };
}
