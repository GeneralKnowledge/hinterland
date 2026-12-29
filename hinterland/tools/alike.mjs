// How different homes are from each other: furnishes a great many households as the game does and compares every pair of them.
//   node hinterland/tools/alike.mjs homes.json… [out.json]   homes: [{ id, room, who, seed }] as hinterland/js/indoors.js tells them, from any number of worlds
// Two things are the same when they are of one kind, stand within half a metre of the same place as seen from the door, and face the same way. How alike two homes are:
// the share of their furniture for which that holds, of 1. The other way round (a mirror) counts as well. alike(l) is for tests.
import '../tests/hooks.mjs';
const { home } = await import('base/chambers.js'),
  { hypot, cos, sin, PI, abs, atan2 } = Math;

// What one sees of a home on coming in: [{ kind, x, z, yaw }] with the door at 0, 0 and the room before it, and the colours of its cloth.
export function look(o) {
  const plan = home(o.room, o.who),
    p = plan.parts[0],
    { door } = p.room,
    // into the room is the way to where one stands once in
    yaw = atan2(p.start[0] - door.x, p.start[1] - door.z),
    to = q => {
      const a = q.x - door.x,
        b = q.z - door.z;
      return {
        kind: q.kind,
        x: a * cos(yaw) - b * sin(yaw),
        z: a * sin(yaw) + b * cos(yaw),
        yaw: q.yaw - yaw,
      };
    };
  return {
    ...o,
    plan,
    things: p.items.filter(q => q.w || q.hangs).map(to),
    kinds: new Set(plan.items.map(q => q.kind)),
    dyes: plan.who.dyes,
  };
}
// How much of what is in them is the same, wherever it stands: 1 when both have the very same things.
export const stuff = (a, b) => {
  let n = 0;
  for (const k of a.kinds) n += b.kinds.has(k);
  return n / (a.kinds.size + b.kinds.size - n || 1);
};
const turn = a => abs((((a % (2 * PI)) + 3 * PI) % (2 * PI)) - PI);
export function same(a, b) {
  let best = 0;
  for (const m of [1, -1]) {
    const left = b.things.slice();
    let n = 0;
    for (const p of a.things) {
      const i = left.findIndex(q => q.kind === p.kind && hypot(p.x - m * q.x, p.z - q.z) < 0.5 && turn(p.yaw - m * q.yaw) < 0.45); // prettier-ignore
      if (i < 0) continue;
      left.splice(i, 1);
      n++;
    }
    best = Math.max(best, (2 * n) / (a.things.length + b.things.length || 1));
  }
  return best;
}
const PLAIN = new Set(['bed', 'greatBed', 'pallet', 'smallPallet', 'roll', 'board', 'smallBoard', 'wallBoard', 'nook', 'lowTable', 'stool', 'chair', 'bench', 'wallBench', 'settle', 'chest', 'smallChest', 'fireplace', 'openHearth', 'clayOven', 'brazier', 'pegs', 'shelf', 'shoes', 'bucket', 'mess', 'candle', 'rushes']); // prettier-ignore
export function alike(homes, more = {}) {
  const l = homes.map(look),
    next = new Float32Array(l.length), // how like it the likest other is
    who = new Int32Array(l.length),
    pairs = [],
    have = new Float32Array(l.length);
  let sum = 0,
    both = 0,
    n = 0;
  for (let i = 0; i < l.length; i++)
    for (let j = 0; j < i; j++) {
      const v = same(l[i], l[j]),
        u = stuff(l[i], l[j]);
      sum += v;
      both += u;
      have[i] = Math.max(have[i], u);
      have[j] = Math.max(have[j], u);
      n++;
      if (v > next[i]) [next[i], who[i]] = [v, j];
      if (v > next[j]) [next[j], who[j]] = [v, i];
      if (v > 0.5) pairs.push([v, i, j]);
    }
  pairs.sort((a, b) => b[0] - a[0]);
  const share = f => l.filter(f).length / l.length;
  return {
    l,
    pairs,
    next,
    who,
    mean: sum / n,
    stuff: both / n,
    have: [...have].sort((a, b) => a - b),
    doubles: pairs.filter(p => p[0] >= 0.7).length,
    near: [...next].sort((a, b) => a - b),
    // nothing in them but what everybody has
    plain: share(o => [...o.kinds].every(k => PLAIN.has(k))),
    has: k => share(o => o.kinds.has(k)),
    kinds: new Set(l.flatMap(o => [...o.kinds])),
    share,
    ...more,
  };
}
if (process.argv[1] === import.meta.filename) {
  const fs = await import('fs'),
    files = process.argv.slice(2).filter(f => !f.startsWith('out=')),
    out = process.argv.find(f => f.startsWith('out='))?.slice(4),
    all = files.flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8'))),
    step = Math.max(1, Math.floor(all.length / 900)),
    r = alike(all.filter((o, i) => i % step === 0)),
    at = p => r.near[Math.floor(p * (r.near.length - 1))].toFixed(2),
    pct = v => `${(100 * v).toFixed(0)}%`;
  console.log(`${r.l.length} of ${all.length} homes, every pair compared. Two at random share ${pct(r.mean)} of their furniture.`); // prettier-ignore
  console.log(`The likest other of each: half are below ${at(0.5)}, nine in ten below ${at(0.9)}, the worst ${at(1)}.`); // prettier-ignore
  console.log(
    `Near doubles (70% and more the same): ${r.doubles} pairs. Half the same: ${r.pairs.length} pairs.`,
  );
  console.log(
    `Only bed, table, seats, chest and fire: ${pct(r.plain)}. ${r.kinds.size} kinds of things in all.`,
  );
  console.log(`What is in them, wherever it stands: two at random have ${pct(r.stuff)} in common, and the likest other of each ${pct(r.have[r.have.length >> 1])} (half of them), ${pct(r.have.at(-1))} (the worst). The very same things: ${r.have.filter(v => v === 1).length} homes.`); // prettier-ignore
  const often = [...r.kinds].map(k => [k, r.has(k)]).sort((a, b) => b[1] - a[1]);
  console.log(`In most homes: ${often.filter(o => o[1] > 0.6).map(([k, v]) => `${k} ${pct(v)}`).join(', ')}.`); // prettier-ignore
  const beds = ['bed', 'greatBed', 'postBed', 'pallet', 'roll', 'bedAlong', 'greatBedAlong', 'palletAlong'],
    tables = ['board', 'smallBoard', 'wallBoard', 'nook', 'lowTable', 'trestle'];
  console.log(`A table: ${pct(r.share(o => tables.some(k => o.kinds.has(k))))}, somewhere to wash: ${pct(r.share(o => ['washstand', 'sink', 'tub'].some(k => o.kinds.has(k))))}, several rooms: ${pct(r.share(o => o.plan.parts.length > 1))}, a bed or pallet: ${pct(r.share(o => beds.some(k => o.kinds.has(k))))}.`); // prettier-ignore
  const cloth = new Map();
  for (const o of r.l)
    cloth.set(o.dyes?.slice(0, 3).join(), (cloth.get(o.dyes?.slice(0, 3).join()) ?? 0) + 1);
  console.log(
    `${cloth.size} sets of colours; the commonest in ${pct(Math.max(...cloth.values()) / r.l.length)}.`,
  );
  const trades = new Map();
  for (const o of r.l) trades.set(o.who.trade, [...(trades.get(o.who.trade) ?? []), o]);
  console.log([...trades].map(([k, l]) => `${k} ${l.length}`).join(', '));
  for (const [v, i, j] of r.pairs.slice(0, 5)) console.log(v.toFixed(2), r.l[i].seed, r.l[i].id, r.l[i].who.trade, '|', r.l[j].seed, r.l[j].id, r.l[j].who.trade); // prettier-ignore
  if (out) {
    const flat = ({ plan, id, seed, who, dyes }) => ({ id, seed, who, dyes, parts: plan.parts.map(p => ({ use: p.room.use, pts: p.room.pts, door: p.room.door, windows: p.room.windows, items: p.items.filter(q => q.w || q.hangs).map(({ kind, x, z, yaw, w, d }) => ({ kind, x, z, yaw, w, d })) })) }), // prettier-ignore
      order = r.next.map((v, i) => i).sort((a, b) => r.next[a] - r.next[b]);
    fs.writeFileSync(out, JSON.stringify({ alike: r.pairs.slice(0, 6).map(([v, i, j]) => [v, flat(r.l[i]), flat(r.l[j])]), unlike: [...order].slice(0, 12).map(i => [r.next[i], flat(r.l[i])]) })); // prettier-ignore
  }
}
