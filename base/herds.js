// The animals of a place in world.js: which house keeps which. They are worked out from the place itself and cost nothing to remember; written down
// (in s.places[id].lost and .got) is only what went another way: one that was taken, eaten or killed, and one that was brought. What is lost comes
// back in time, born or bought. A place that has lost many gets less from its fields. A full herd changes nothing at all.
// A game that wants this sets herding.of = (world, id) => the kinds people there may keep, or null for none.
export const herding = { of: null };

const YEAR = 96,
  BACK = {
    hen: 40,
    cock: 40,
    chick: 60,
    cat: 48,
    dog: 60,
    donkey: 144,
    ox: 192,
    pig: 60,
    goose: 48,
    goat: 72,
    sheep: 72,
    cow: 192,
  }, // days until there is another
  FEEDS = { hen: 1, goat: 3, sheep: 3, donkey: 4, ox: 6, pig: 3, goose: 1, cow: 12 }, // what each is worth to those who live there
  MOST = 48,
  sheets = new WeakMap(),
  text = (s, k) => {
    let n = 2166136261 ^ k;
    for (let i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619);
    n = Math.imul(n ^ (n >>> 15), 2246822507);
    return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
  };
// A number between 0 and 1 that belongs to a name, for a coat or a temper.
export const own = text;

// Everything the place would have if nothing had ever happened: [{ id, kind, house }].
function full(world, id) {
  const q = world.s.places[id],
    P = world.set.places[id],
    may = herding.of?.(world, id);
  if (P.keeps) return P.keeps; // a place where somebody else has settled it: [{ id: 'house.kind.number', kind, house }]
  if (!may || !q?.folk || world.def(q.folk)?.kin === 'machine') return [];
  const n = Math.min(10, q.houses),
    soil = P.soil ?? 0.6,
    l = [],
    r = (h, k) => text(`${id} ${h}`, k),
    add = (kind, h, many) => {
      if (may.includes(kind)) for (let i = 0; i < many; i++) l.push({ id: `${h}.${kind}.${i}`, kind, house: h }); // prettier-ignore
    },
    winter = world.day % YEAR >= 0.75 * YEAR,
    rich = Math.floor(text(id, 1) * Math.min(3, n)); // the house with the cow, if anybody has one
  let cocks = 0;
  for (let h = 0; h < n; h++) {
    const hens = r(h, 2) < 0.65 ? 2 + Math.floor(4 * r(h, 3)) : 0,
      warm = world.day % YEAR < YEAR / 2;
    add('hen', h, hens);
    if (hens > 2 && cocks < 2 && r(h, 4) < 0.5) add('cock', h, (cocks++, 1));
    if (hens > 2 && warm && text(`${id} ${h} ${world.year}`, 5) < 0.35) add('chick', h, 3 + Math.floor(3 * r(h, 6))); // prettier-ignore
    if (h === rich) add('cow', h, r(h, 7) < 0.45 * soil ? (r(h, 8) < 0.2 ? 2 : 1) : 0);
    if (r(h, 9) < 0.25 + 0.3 * (1 - soil)) add('goat', h, 1 + Math.floor(2 * r(h, 10)));
    if (r(h, 11) < 0.28 * soil) add('sheep', h, 3 + Math.floor(3 * r(h, 12)));
    if (r(h, 15) < 0.14) add('donkey', h, 1);
    // pigs are fattened in the woods in autumn, and all but one salted when winter comes
    if (r(h, 16) < 0.3) add('pig', h, winter ? 1 : 2 + Math.floor(2 * r(h, 19)));
    if (r(h, 17) < 0.18 * soil) add('goose', h, 3 + Math.floor(3 * r(h, 20)));
    if (h !== rich && r(h, 18) < 0.09 * soil) add('ox', h, 2);
    if (r(h, 13) < 0.38) add('dog', h, 1);
    if (r(h, 14) < 0.32) add('cat', h, 1);
  }
  return l.slice(0, MOST);
}
function sheet(world, id) {
  let m = sheets.get(world);
  if (!m) sheets.set(world, (m = new Map()));
  const q = world.s.places[id],
    was = m.get(id);
  if (was && was.day === world.day && was.folk === q.folk && was.houses === q.houses) return was;
  for (const k in q.lost) if (world.day - q.lost[k][0] > BACK[k.split('.')[1]] && q.lost[k][0] !== null) q.lost[k] = [null, q.lost[k][1] + 1]; // prettier-ignore
  const all = full(world, id),
    now = { day: world.day, folk: q.folk, houses: q.houses, all };
  // Another one in the same stall is another animal: it has a name of its own.
  now.list = all
    .filter(o => !(q.lost?.[o.id]?.[0] >= 0 && q.lost[o.id][0] !== null))
    .map(o => (q.lost?.[o.id] ? { ...o, id: `${o.id}'${q.lost[o.id][1]}`, stall: o.id } : o))
    .concat(q.folk ? (q.got ?? []).map(o => ({ ...o })) : []);
  m.set(id, now);
  return now;
}
const stale = (world, id) => sheets.get(world)?.delete(id);

// The animals that are there today.
export const herd = (world, id) => sheet(world, id).list;
// One less. Says whether it was there.
export function lose(world, id, beast) {
  const q = world.s.places[id],
    o = herd(world, id).find(x => x.id === beast);
  if (!o) return false;
  const i = (q.got ?? []).findIndex(x => x.id === beast);
  if (i >= 0) q.got.splice(i, 1);
  else {
    const k = o.stall ?? o.id;
    (q.lost ??= {})[k] = [world.day, q.lost[k]?.[1] ?? 0];
  }
  stale(world, id);
  return true;
}
// One more, which keeps its name: sold to them, given, or brought back. A name from somewhere else has a / in it, so that no two are alike.
export function gain(world, id, { id: name, kind, ...more }) {
  const q = world.s.places[id],
    n = Math.max(1, Math.min(10, q.houses)),
    back = Object.keys(q.lost ?? {}).find(k => k === name && q.lost[k][0] !== null);
  if (back) delete q.lost[back];
  else {
    q.got = (q.got ?? []).slice(-11);
    q.got.push({ id: name, kind, ...more, house: Math.floor(text(name, 15) * n) });
  }
  stale(world, id);
}
// How much of what its animals are worth to it a place has lost, 0..1.
export function lack(world, id) {
  const q = world.s.places[id];
  if (!herding.of || !q.lost) return 0;
  const { all, list } = sheet(world, id),
    sum = l => l.reduce((n, o) => n + (FEEDS[o.kind] ?? 0), 0),
    most = sum(all);
  return most ? Math.max(0, 1 - sum(list) / most) : 0;
}
// They have nothing else left, or somebody rode off with it: the smallest go first when they are eaten, the best when they are taken.
export function spend(world, id, { best = false, many = 1 } = {}) {
  const l = herd(world, id)
    .filter(o => FEEDS[o.kind])
    .sort((a, b) => (best ? -1 : 1) * (FEEDS[a.kind] - FEEDS[b.kind]) || (a.id < b.id ? -1 : 1))
    .slice(0, many);
  for (const o of l) lose(world, id, o.id);
  return l;
}
// Who of those who live there it belongs to: the oldest in that house, as people.js gives everybody a house.
export function keeper(world, id, house) {
  if (world.keeper) return world.keeper(id, house);
  const q = world.s.places[id],
    n = Math.max(1, Math.min(10, q.houses)),
    at = p => (p.house ?? (p.partner ? Math.min(p.id, p.partner) : p.parents[0] ? Math.min(...p.parents) : p.id)) % n, // prettier-ignore
    l = world.at(id).filter(p => p.job !== 'child');
  return l.filter(p => at(p) === house).sort((a, b) => a.born - b.born)[0] ?? l.sort((a, b) => a.id - b.id)[house % Math.max(1, l.length)] ?? null; // prettier-ignore
}
