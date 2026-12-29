// One year by the water: a film of the wild things of this land in one flight, and of what each of them has to do with the others. The places are the land's
// own, looked for when it begins; the animals do as they do at that hour (flow.js: nobody acts, and nobody is told what to do). What is said is only said while
// it is to be seen.
import { sample, water, deep } from '../map.js';
import { herdAt, SQUARE } from '../deer.js';
import { herdsNear } from '../ibex.js';
import { oasesNear } from '../oasis.js';
import { middle, downstream } from '../downstream.js';
import { shore } from 'base/shore.js';
import { waters } from '../waterfowl.js';
import { tonight } from '../starlings.js';
import { YEAR } from 'base/season.js';
import { glade } from 'weald/js/land.js';
import { LAKE } from '../lands.js';
import { beds } from '../underwater.js';
import { passing } from '../journeys.js';
import { sealed } from '../seals.js';
import { turn } from '../coast.js';
import { pupAge } from 'base/seals.js';
import { own } from 'base/herds.js';
import { copse, copsesNear, meresNear } from 'weald/js/shire.js';
import { DAM, now, on } from '../beavers/pond.js';
import { Flow, round, open } from './flow.js';

const LEAD = 32, // seconds that the camera is there before the cranes
  DAY = 2100;
const { abs, sin, cos, atan2, hypot, PI, max, min, floor } = Math,
  top = (x, z) => max(sample(x, z), water(x, z)),
  mix3 = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }),
  spot = (x, z, up = 0) => ({ x, y: top(x, z) + up, z }),
  soft = u => ((u = max(0, min(1, u))), u * u * (3 - 2 * u)),
  // Beside the beavers' dam: metres downstream of it and along it, and over the pond.
  rel = (s, t, up) => {
    const [x, z] = on(s, t);
    return { x, y: now.level + up, z };
  },
  // The middle of some of them, going over slowly from one to another as they move.
  mean = l => {
    const n = l.length || 1,
      p = { x: 0, y: 0, z: 0 };
    for (const b of l) ((p.x += b.x / n), (p.y += b.y / n), (p.z += b.z / n));
    return p;
  },
  // The one that is followed: the same one for as long as it is there; when it is gone, the next.
  keep = (it, k, l, fits = () => true) => {
    if (!it[k] || !l.includes(it[k])) it[k] = l.find(fits) ?? l[0];
    return it[k];
  };

// Goes after somebody slowly, as a hand does that holds a camera: it[k] is where it has got to.
const follow = (it, k, p, dt, quick) => {
  const at = (it[k] ??= { x: p.x, y: p.y, z: p.z }),
    q = hypot(p.x - at.x, p.z - at.z) > 60 ? 1 : 1 - Math.exp(-dt * quick);
  for (const c of ['x', 'y', 'z']) at[c] += (p[c] - at[c]) * q;
  return at;
};
// Up or down the middle of a brook, a metre at a time.
const line = (p, n, up = false) => {
    const l = [];
    for (let i = 0, a = null; i < n; i++) {
      const to = downstream(p.x, p.z) + (up ? PI : 0);
      a = a === null ? to : a + 0.6 * Math.atan2(sin(to - a), cos(to - a));
      const q = middle(p.x + sin(a), p.z + cos(a));
      if (!(q.d < 1e9)) break;
      l.push((p = { x: q.x, z: q.z }));
    }
    return l;
  },
  // Its bends taken wide.
  eased = l =>
    l.map((_, i) => {
      const w = l.slice(max(0, i - 4), i + 5);
      return { x: w.reduce((a, q) => a + q.x / w.length, 0), z: w.reduce((a, q) => a + q.z / w.length, 0) };
    }),
  upon = (l, f) => {
    f = max(0, min(l.length - 1.001, f));
    const i = floor(f),
      k = f - i,
      [a, b] = [l[i], l[i + 1]];
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  };

// Round here it is told: where a stream runs that deer, a bear and salmon share.
const HERE = { x: -2500, z: 3850 };

const deer = {
  place() {
    let best = null;
    const ci = floor(HERE.x / SQUARE),
      cj = floor(HERE.z / SQUARE);
    for (let i = ci - 2; i <= ci + 2; i++)
      for (let j = cj - 2; j <= cj + 2; j++) {
        const h = herdAt(i, j),
          at = h && shore(h.x, h.z, 160, { wet: deep, h: sample }, 5);
        if (!at) continue;
        const d = hypot(h.x - HERE.x, h.z - HERE.z);
        if (!best || d < best.d) best = { d, i, j, home: h, at, x: at[0].x, z: at[0].z, yaw: at[0].yaw };
      }
    if (!best) return null;
    // the water in front of them: from there they are seen, over no grass
    const p = middle(best.x - sin(best.yaw) * 1.5, best.z - cos(best.yaw) * 1.5),
      up = line(p, 16, true).reverse();
    best.way = eased([...up, p, ...line(p, 16)]);
    best.n = up.length;
    return best;
  },
  day: 27,
  T: 0.012,
  aside: (g, it) => ({ x: it.x - sin(it.yaw + 0.5) * 34, z: it.z - cos(it.yaw + 0.5) * 34 }),
  herd: (g, it) => g.woods.beasts.herds.get(`${it.i},${it.j}`)?.list.filter(b => !b.hid) ?? [],
  say: [
    [2, 'Everything that lives here lives by the water.'],
    [13, (g, it) => (deer.herd(g, it).some(b => b.doing === 'drink') ? 'At first light the hinds bring their calves down to it.' : 'At first light the deer are never far from it.')],
    [27, (g, it) => (deer.herd(g, it).some(b => b.doing === 'look') ? 'One of them always looks up.' : null)],
  ], // prettier-ignore
  shots: [
    {
      secs: 13,
      wide: 46,
      eye: (it, f, u) => { const p = upon(it.way, it.n + 13 - 6 * u); return spot(p.x, p.z, 1.3 - 0.4 * u); }, // prettier-ignore
      look: it => spot(it.x, it.z, 0.6),
    },
    {
      secs: 13,
      wide: 26,
      eye: (it, f, u) => { const p = upon(it.way, it.n + 6 - 1.5 * u); return spot(p.x, p.z, 0.75); }, // prettier-ignore
      look: (it, f) => {
        const b = keep(it, 'one', deer.herd(f.g, it), b => b.doing === 'drink' || b.doing === 'look');
        return b
          ? { x: b.x - sin(b.yaw) * 0.7, y: b.y + 0.75, z: b.z - cos(b.yaw) * 0.7 }
          : spot(it.x, it.z, 0.8);
      },
    },
    {
      secs: 10,
      wide: 36,
      eye: (it, f, u) => { const p = upon(it.way, it.n + 5 + 7 * u); return spot(p.x, p.z, 0.9 + 3.4 * u * u); }, // prettier-ignore
      look: (it, f) => {
        const p = mean(deer.herd(f.g, it));
        return p.x ? { ...p, y: p.y + 0.6 } : spot(it.x, it.z, 0.6);
      },
    },
  ],
};
// Down a stretch of the stream, close over it: over its steps, round the stones, to where it stands still.
const stream = {
  place(g) {
    const fall = (g.habitats.near('fall', HERE.x, HERE.z, 330) ?? []).filter(f => {
      const s = g.habitats.near('stream', f.x, f.z, 22).length;
      return s > 2 && ((f.stones = s), true);
    });
    fall.sort((a, b) => b.stones - a.stones);
    if (!fall[0]) return null;
    const p = middle(fall[0].x, fall[0].z),
      way = eased([...line(p, 14, true).reverse(), p, ...line(p, 50)]);
    if (way.length < 40) return null;
    return { ...way[0], way };
  },
  on: (it, u) => upon(it.way, max(0, u) * (it.way.length - 1)),
  day: 33,
  T: 0.2,
  aside(g, it, f) {
    const p = stream.on(it, f && f.stop?.it === it ? min(1, f.t / 24) : 0);
    return { x: p.x + 9, z: p.z + 9 };
  },
  say: [
    [3, 'It comes down over stones and round them.'],
    [15, 'Below each step it stands almost still, and there the trout wait.'],
  ],
  shots: [
    {
      secs: 24,
      wide: 52,
      eye: (it, f, u) => {
        const p = stream.on(it, u * 0.72);
        return spot(p.x, p.z, 0.75 + 0.35 * sin(u * 5));
      },
      look: (it, f, u) => {
        const p = stream.on(it, u * 0.72 + 0.17);
        return spot(p.x, p.z, 0.15);
      },
    },
  ],
};
// Where a wood was cut last the light wakes what was waiting: the most flowers there are, and what lives by them.
const flowers = {
  place(g) {
    let best = null;
    const lit = (x, z) => {
      const q = copse(x, z);
      return q.c && q.part === 0 && q.e < q.c.r - 2;
    };
    for (const c of copsesNear(HERE.x, HERE.z, 900))
      for (let x = c.x - 40; x <= c.x + 40; x += 4)
        for (let z = c.z - 40; z <= c.z + 40; z += 4) {
          let n = 0;
          for (let a = 0; a < 6.2; a += 0.52)
            for (const r of [4, 9, 14]) n += lit(x + sin(a) * r, z + cos(a) * r) ? 1 : r < 10 ? -1 : 0;
          if (!best || n > best.n) best = { n, x, z };
        }
    if (!best || best.n < 12) return null;
    best.y = sample(best.x, best.z);
    best.a = 1.2; // the sun beside the camera
    best.nest = g.nests
      .places(best.x, best.z, 40, flowers.day + flowers.T)
      .filter(n => n.chicks)
      .sort((a, b) => hypot(a.x - best.x, a.z - best.z) - hypot(b.x - best.x, b.z - best.z))[0];
    return best;
  },
  day: 35,
  T: 0.3,
  sky: 'blue',
  aside: (g, it) => ({ x: it.x + sin(it.a + 0.35) * 7, z: it.z + cos(it.a + 0.35) * 7 }), // butterflies are about whoever walks there
  each(g, it, f, dt) {
    const l = (g.butterflies?.list ?? []).filter(b => hypot(b.x - it.x, b.z - it.z) < 13),
      b = keep(it, 'one', l, b => b.does === 'courts') ?? null;
    if (b) follow(it, 'fly', b, dt, 3.5);
    const n = it.nest && g.nests.on.get(it.nest.id);
    if (n && f.t > 29 && n.old.some(b => b.at === 'rim' && b.fed)) it.fed = true;
  },
  // on past the butterfly to the nest, until somebody has come with a worm
  done: (g, it) => !it.nest || it.fed,
  waits: 40,
  say: [
    [2, 'Where the woodcutters were, the light gets in.'],
    [9, 'Flowers come that had waited years for it, and whatever lives by flowers.'],
    [
      27,
      (g, it) => {
        const n = it.nest && g.nests.on.get(it.nest.id)?.young.length;
        return n
          ? `On a stump, a pair of blackbirds with ${n === 3 ? 'three' : 'four'} mouths to fill.`
          : null;
      },
    ],
  ],
  shots: [
    { secs: 10, wide: 46, eye: (it, f, u) => { const p = round(13 - 6 * u, 0, it.a, 0.7)(it, u); return spot(p.x, p.z, 0.7); }, look: it => spot(it.x, it.z, 0.3) },
    { secs: 15, wide: 24, eye: (it, f, u) => { const c = it.fly ?? it, p = round(it.fly ? 0.85 : 4, 0, it.a + 0.3, 0.8)(c, u), q = spot(p.x, p.z, 0.3); return { ...q, y: max(q.y, it.fly ? it.fly.y + 0.22 : 0) }; }, look: it => it.fly ?? spot(it.x, it.z, 0.25) },
    { secs: 14, wide: 26, eye: (it, f, u) => { const n = it.nest; if (!n) return flowers.shots[1].eye(it, f, u); const p = round(1.1 - 0.4 * u, 0, it.a + 0.2, 0.6)(n, u); return { ...p, y: max(n.y + 0.36, top(p.x, p.z) + 0.3) }; }, look: it => (it.nest ? { ...it.nest, y: it.nest.y + 0.09 } : flowers.shots[1].look(it)) },
  ], // prettier-ignore
};
const meadow = {
  place(g) {
    const l = new Map();
    for (const b of g.habitats.near('burrow', HERE.x, HERE.z, 900))
      (l.get(b.warren) ?? l.set(b.warren, []).get(b.warren)).push(b);
    const best = [...l.values()]
      .filter(w => glade(w[0].x, w[0].z) > 0.9 && !g.rovers.earths(w[0].x, w[0].z, 60).length) // a fox in one of the holes, and there are none
      .sort((a, b) => b.length - a.length)[0];
    if (!best) return null;
    const p = mean(best.map(b => ({ ...b, y: sample(b.x, b.z) })));
    return { ...p, holes: best, a: open(g, p, 1, 12) };
  },
  day: 36,
  T: 0.42, // the sun over the trees
  sky: 'blue',
  aside: (g, it) => ({ x: it.x + sin(it.a + 0.5) * 42, z: it.z + cos(it.a + 0.5) * 42 }),
  each(g, it, f, dt) {
    const b = keep(it, 'one', meadow.rabbits(g, it), b => hypot(b.x - it.x, b.z - it.z) < 9);
    if (b) follow(it, 'near', b, dt, 1.1);
  },
  rabbits: (g, it) =>
    (g.smalls.shown ?? []).filter(b => b.kind === 'rabbit' && hypot(b.x - it.x, b.z - it.z) < 30),
  say: [
    [3, 'Where an old tree has fallen there is grass, and those who keep it short.'],
    [15, (g, it) => (meadow.rabbits(g, it).some(b => b.sit) ? 'Somebody always sits up and listens.' : null)],
  ], // prettier-ignore
  shots: [
    { secs: 9, wide: 44, eye: (it, f, u) => { const p = round(17 - 7 * u, 0, it.a, 0.8)(it, u); return spot(p.x, p.z, 0.75); }, look: it => spot(it.x, it.z, 0.5) },
    {
      secs: 18,
      wide: 27,
      eye: (it, f, u) => { const p = round(it.near ? 2.9 : 8.5, 0, it.a + 0.4, 0.5)(it.near ?? it, u); return spot(p.x, p.z, it.near ? 0.85 : 0.5); },
      look: it => (it.near ? { ...it.near, y: it.near.y + 0.1 } : spot(it.x, it.z, 0.2)),
    },
  ], // prettier-ignore
};
// It pours, and everybody waits; then it is over, and they shake the water out.
const downpour = {
  place() {
    let best = null;
    const ci = floor(HERE.x / SQUARE),
      cj = floor(HERE.z / SQUARE);
    for (let i = ci - 2; i <= ci + 2; i++)
      for (let j = cj - 2; j <= cj + 2; j++) {
        const h = herdAt(i, j),
          d = h && hypot(h.x - HERE.x, h.z - HERE.z) + 600 * glade(h.x, h.z);
        if (h && d > 200 && (!best || d < best.d)) best = { d, i, j, x: h.x, z: h.z, a: 0 };
      }
    return best;
  },
  day: 37,
  T: 0.25,
  sky: 'rain',
  aside: (g, it) => ({ x: it.x - 52, z: it.z - 40 }), // further off than they let anybody come
  each(g, it, f, dt) {
    const l = deer.herd(g, it),
      c = g.woods.beasts.herds.get(`${it.i},${it.j}`)?.cover;
    if (c?.tree) it.tree = c;
    if (l.length) follow(it, 'mid', mean(l), dt, 0.7);
    if (it.a === 0 && it.tree) it.a = open(g, it.tree, 1, 11);
    if (f.mode === 'stop' && f.t > 24) g.skies.set('fair');
    it.shakes ||= f.t > 24 && l.some(b => b.doing === 'shake');
  },
  say: [
    [2, (g, it) => (it.tree ? 'When it pours, even the deer wait under a tree.' : 'Then it pours.')],
    [14, (g, it) => (it.tree ? 'They stand with their backs to the wind.' : null)],
    [30, (g, it) => (it.shakes ? 'And when it is over, each of them shakes itself.' : 'Then it is over.')],
  ], // prettier-ignore
  shots: [
    { secs: 13, wide: 40, eye: (it, f, u) => { const p = round(11 - 2 * u, 0, it.a, 0.25)(it.tree ?? it, u); return spot(p.x, p.z, 1.2); }, look: it => (it.mid ? { ...it.mid, y: it.mid.y + 1 } : spot(it.x, it.z, 1)) },
    { secs: 26, wide: 27, eye: (it, f, u) => { const p = round(8, 0, it.a + 0.25, 0.4)(it.tree ?? it, u); return spot(p.x, p.z, 1); }, look: (it, f) => { const b = keep(it, 'one', deer.herd(f.g, it), b => !b.mum); if (b) follow(it, 'aim', b, 0.05, 1.5); return it.aim ? { ...it.aim, y: it.aim.y + 0.8 } : spot(it.x, it.z, 1); } },
  ], // prettier-ignore
  done: (g, it) => it.shakes,
  waits: 12,
};
const SHOALS = ['roach', 'perch', 'bream'];
// The cranes go south. When and where a line of them comes over is settled (journeys.js), so the camera can be there before them.
const cranes = {
  place() {
    let best = null;
    for (let d = 56; d < 60; d += 0.004)
      for (const p of passing(HERE.x, HERE.z, d, 700)) {
        if (p.kind !== 'crane' || p.n < 16 || abs(p.z - HERE.z) > 30) continue;
        const k = p.n - 0.03 * abs(p.x - HERE.x);
        if (!best || k > best.k) best = { k, day: d - LEAD / DAY, from: p, id: p.id };
      }
    if (!best) return null;
    // a clearing under their way
    let open = -1;
    for (let i = -6; i <= 6; i++)
      for (let j = -8; j <= 8; j++) {
        const [x, z] = [best.from.x + i * 14, HERE.z + j * 22],
          k = glade(x, z) - 0.02 * abs(i) - (water(x, z) > sample(x, z) ? 0.5 : 0);
        if (k > open) [open, best.x, best.z] = [k, x, z];
      }
    return best;
  },
  T: 0,
  sky: 'fair',
  // below them, so that there is land under them all the way
  aside: (g, it) => (it.up ? { x: it.up.x, z: it.up.z } : { x: it.x, z: it.z }),
  each(g, it, f, dt) {
    const s = g.journeys.near.get(it.id);
    if (!s || f.mode !== 'stop') return;
    const { x, y, z, yaw } = s.first;
    it.line = s;
    it.first = { x, y, z, yaw };
    // the middle of the line, and the one that is looked at
    follow(it, 'mid', { ...mean(s.birds), y }, dt, 3);
    if (f.t > 26) it.up = it.first;
  },
  say: [
    [2, 'One morning there are voices in the air.'],
    [15, (g, it) => (it.line ? 'The cranes are leaving.' : null)],
    [28, (g, it) => (it.line ? 'Each flies on the air that the one before it has lifted.' : null)],
    [42, (g, it) => (it.line ? 'Whoever is in front has the hardest of it, so they take turns.' : null)],
  ], // prettier-ignore
  shots: [
    { secs: 12, wide: 44, eye: (it, f, u) => spot(it.x + 1.5 * u, it.z, 0.7 + 0.5 * u), look: it => spot(it.x, it.z - 14, 4) },
    { secs: 14, wide: 34, eye: (it, f, u) => spot(it.x + 1.5 + u, it.z, 1.2 + 0.4 * u), look: it => it.mid ?? { ...spot(it.x, it.z - 60, 60) } },
    { secs: 30, wide: 42, soft: 0.002, eye: (it, f, u) => { const p = it.first ?? spot(it.x, it.z, 60), a = (p.yaw ?? PI) + 2.4 - 1.5 * u, d = 15 - 4 * u; return { x: p.x + sin(a) * d, y: p.y + 1 + 3 * u, z: p.z + cos(a) * d }; }, look: it => (it.first ? { ...mix3(it.first, it.mid, 0.4) } : spot(it.x, it.z, 60)) },
  ], // prettier-ignore
};
// At the sea, on one of the first days that a white pup lies on the sand, while the tide is out.
const seals = {
  place() {
    const banks = new Map();
    for (let z = -1500; z < 3000; z += 300) for (const p of sealed(-5200, z, 420)) if (p.kind === 'bank') banks.set(p.id, p); // prettier-ignore
    let best = null;
    for (let d = 57.8; d < 61.9; d += 0.1) {
      const { date } = turn(d, false),
        T = date - floor(date);
      if (T < 0.16 || T > 0.44) continue;
      for (const p of banks.values()) {
        const white = Array.from({ length: p.n - 1 }, (_, i) => pupAge(own(`${p.id}:${i + 1}`, 3311), date, YEAR)).filter(a => a !== null && a > 0.3 && a < 4.5).length, // prettier-ignore
          k = p.n + 4 * white;
        if (!best || k > best.k) best = { k, day: date - 0.01, id: p.id, x: p.x, z: p.z, a: p.yaw };
      }
    }
    return best;
  },
  T: 0,
  sky: 'fair',
  aside: (g, it) => ({ x: it.x + sin(it.a) * 105, z: it.z + cos(it.a) * 105 }), // behind the dunes, or they would go
  each(g, it, f, dt) {
    const all = g.seals.groups.get(it.id)?.list.filter(b => b.mode === 'ashore') ?? [],
      l = all.filter(b => hypot(b.x - it.x, b.z - it.z) < 16 && !b.young);
    it.n = l.length;
    if (!l.length) return;
    follow(it, 'mid', mean(l), dt, 0.8);
    const one = keep(it, 'one', l, b => !b.bull),
      pup = all.find(b => b.coat === 4);
    follow(
      it,
      'near',
      { x: one.x - sin(one.yaw) * 0.5, y: one.y + 0.3, z: one.z - cos(one.yaw) * 0.5 },
      dt,
      2,
    );
    it.way ??= one.yaw;
    if (!pup) return;
    it.pup = follow(it, 'small', { x: pup.x, y: pup.y + 0.14, z: pup.z }, dt, 2);
    it.turned ??= pup.yaw;
  },
  say: [
    [2, 'Where the land ends, the tide has gone out.'],
    [13, (g, it) => (it.n ? 'They sleep on the sand until it comes back.' : null)],
    [27, (g, it) => (it.pup ? 'This one was born here, a few days ago. It does not go into the sea yet.' : null)],
  ], // prettier-ignore
  shots: [
    { secs: 12, wide: 40, eye: (it, f, u) => { const p = round(17 - 4 * u, 0, it.a + 0.75, 0.35)(it.mid ?? it, u); return spot(p.x, p.z, 1.5 - 0.5 * u); }, look: it => ({ ...(it.mid ?? spot(it.x, it.z)), y: (it.mid ?? spot(it.x, it.z)).y + 0.7 }) },
    { secs: 13, wide: 24, eye: (it, f, u) => { const p = round(4.6 - 0.8 * u, 0, (it.way ?? it.a) + PI + 0.75, 0.3)(it.near ?? it, u); return spot(p.x, p.z, 0.65); }, look: it => it.near ?? spot(it.x, it.z, 0.3) },
    { secs: 15, wide: 21, eye: (it, f, u) => { const p = round(3.4 - 0.7 * u, 0, (it.turned ?? it.way ?? it.a) + PI - 0.5, 0.35)(it.pup ?? it.near ?? it, u); return spot(p.x, p.z, 0.5); }, look: it => it.pup ?? it.near ?? spot(it.x, it.z, 0.3) },
  ], // prettier-ignore
};
// Under the lake in summer: down among the weed, to whichever shoal is there, and a look up at the light.
const under = {
  place(g) {
    // where a shoal lives among the weed, out in the lake
    let best = null;
    for (const q of g.shoals.water.schools(LAKE.x, LAKE.z, LAKE.r * 1.9)) {
      const deep = water(q.x, q.z) - sample(q.x, q.z);
      if (!SHOALS.includes(q.kind) || deep < 1.7) continue;
      const k = beds(q.x, q.z, 9, 41).length - 20 * Math.abs(deep - 2.4);
      if (!best || k > best.k)
        best = { k, x: q.x, z: q.z, kind: q.kind, a: atan2(q.x - LAKE.x, q.z - LAKE.z) };
    }
    return best;
  },
  day: 41,
  T: 0.27,
  sky: 'blue',
  dives: true,
  aside: (g, it) => ({ x: it.x + sin(it.a) * 24, z: it.z + cos(it.a) * 24 }),
  each(g, it, f, dt) {
    const own = g.shoals.near(it.x, it.z, 12, it.kind);
    if (own.length) follow(it, 'fish', mean(own), dt, 0.5);
  },
  say: [
    [2, 'From above, the lake is a mirror.'],
    [12, 'Below it there is another wood.'],
    [27, (g, it) => (it.fish ? 'They keep a length from one another, and turn when one of them turns.' : null)],
    [41, 'And from down here, all the sky fits into one round window.'],
  ], // prettier-ignore
  shots: [
    { secs: 9, wide: 44, eye: (it, f, u) => spot(it.x + sin(it.a) * (15 - 8 * u), it.z + cos(it.a) * (15 - 8 * u), 1.5 - 0.8 * u), look: it => spot(it.x, it.z, -0.6) },
    { secs: 15, wide: 50, eye: (it, f, u) => { const d = 6 - 5 * u; return spot(it.x + sin(it.a + 0.3 * u) * d, it.z + cos(it.a + 0.3 * u) * d, -0.7 - 0.8 * u); }, look: it => (it.fish ? it.fish : spot(it.x, it.z, -1.6)) },
    { secs: 15, wide: 26, eye: (it, f, u) => { const p = it.aim ?? it, q = round(2.6, 0, it.a + 0.6, 0.7)(p, u); return spot(q.x, q.z, (it.aim ? min(it.aim.y - top(q.x, q.z), -0.5) : -1.5) - 0.1); }, look: (it, f) => { const b = keep(it, 'one', f.g.shoals.near(it.x, it.z, 12, it.kind)); if (b) follow(it, 'aim', b, 0.05, 1.6); return it.aim ?? spot(it.x, it.z, -1.3); } },
    { secs: 13, wide: 62, eye: it => spot(it.x, it.z, -2.2), look: (it, f, u) => spot(it.x - sin(it.a) * (3.4 - 2 * u), it.z - cos(it.a) * (3.4 - 2 * u), 0.4) },
    { secs: 7, wide: 48, eye: (it, f, u) => spot(it.x + sin(it.a) * 2 * u, it.z + cos(it.a) * 2 * u, -2 + 5 * u), look: (it, f, u) => spot(it.x - sin(it.a) * 14, it.z - cos(it.a) * 14, 1.5 * u) },
  ], // prettier-ignore
};
// A fox comes to where the ducks are, in the last of the sun.
const fox = {
  place(g) {
    let best = null;
    for (const e of g.rovers.earths(HERE.x, HERE.z, 420))
      for (const p of waters(g, e.x, e.z, 100)) {
        const d = hypot(e.x - p.x, e.z - p.z);
        if (p.ducks && d > 25 && (!best || d < best.d))
          best = { d, x: p.x, z: p.z, r: p.r, home: e, id: e.id };
      }
    if (!best) return null;
    best.a = Math.atan2(best.home.x - best.x, best.home.z - best.z); // it comes from there
    return best;
  },
  day: 38,
  T: 0.555,
  sky: 'blue',
  aside: (g, it) => ({ x: it.x - sin(it.a + 0.6) * 48, z: it.z - cos(it.a + 0.6) * 48 }),
  ducks: (g, it) =>
    [...g.fowl.on.values()]
      .flatMap(e => e.ducks ?? [])
      .filter(d => hypot(d.b.x - it.x, d.b.z - it.z) < it.r + 5),
  each(g, it, f, dt) {
    const b = g.rovers.foxes.get(it.id)?.b,
      l = fox.ducks(g, it).filter(d => d.b.down);
    if (l.length) follow(it, 'mid', mean(l), dt, 0.8);
    if (!b) return;
    b.hungry = !it.went; // so it goes for the ducks, and not for mice
    if (!it.went && b.in > 1) b.in = 1; // about now it comes out
    if (b.in) return;
    if (b.mood === 'stalk' || b.mood === 'shore') {
      it.b = b;
      // over the ducks to the bank, until it comes out of the wood there
      const m = it.mid ?? it,
        d = hypot(b.x - m.x, b.z - m.z),
        k = it.went ? 1 : d < 14 ? 0.8 : 4 / d; // and close on it alone while it stands there
      it.out ||= d < 14;
      follow(it, 'aim', { x: m.x + (b.x - m.x) * k, y: spot(b.x, b.z).y, z: m.z + (b.z - m.z) * k }, dt, 1.6);
    }
    if (b.mood === 'shore') it.went = (it.went ?? 0) + dt;
    if (it.out) it.tight = min(it.went ? 1 : 0.5, (it.tight ?? 0) + dt / 4);
  },
  end(g, it) {
    const b = g.rovers.foxes.get(it.id)?.b;
    if (b) b.hungry = false;
  },
  say: [
    [2, (g, it) => (fox.ducks(g, it).length ? 'Ducks stay out on the water, and there is a reason for it.' : null)],
    [13, (g, it) => (it.b && !it.went ? 'It is hungry, and it takes its time.' : null)],
    [16, (g, it) => (it.went ? 'They have seen it in time.' : null)],
  ], // prettier-ignore
  shots: [
    { secs: 12, wide: 27, eye: (it, f, u) => { const c = it.mid ?? it, p = round(6.5 - 1.5 * u, 0, it.a + PI + 0.7, 0.4)(c, u); return spot(p.x, p.z, 0.8); }, look: it => (it.mid ? { ...it.mid, y: it.mid.y + 0.15 } : spot(it.x, it.z, 0.2)) },
    { secs: 14, wide: it => 34 - 17 * soft(it.tight ?? 0), eye: (it, f, u) => { const p = round(6, 0, it.a + PI + 0.35, 0.3)(it.mid ?? it, u); return spot(p.x, p.z, 1.7); }, look: it => (it.aim ? { ...it.aim, y: it.aim.y + 0.25 } : spot((it.mid ?? it).x + sin(it.a) * 3, (it.mid ?? it).z + cos(it.a) * 3)) },
  ], // prettier-ignore
  done: (g, it) => it.went > 5,
  waits: 45,
};
const goats = {
  place(g) {
    const l = herdsNear(-300, 1200, 1500).filter(h => !h.males && h.n > 5 && h.meadows.length);
    l.sort((a, b) => hypot(a.x - HERE.x, a.z - HERE.z) - hypot(b.x - HERE.x, b.z - HERE.z));
    const h = l[0],
      m = h?.meadows[0];
    return m && { h, x: m.x, z: m.z, y: sample(m.x, m.z), a: 0 };
  },
  day: 41,
  T: 0.4,
  sky: 'blue',
  herd: (g, it) => (g.ibex.shown ?? []).filter(b => b.of === it.h.id && !b.fall),
  each(g, it, f, dt) {
    const l = goats.herd(g, it);
    if (!l.length) return;
    if (!it.found) {
      // from above them, and the whole land behind
      const m = mean(l);
      it.a = Math.atan2(
        sample(m.x + 9, m.z) - sample(m.x - 9, m.z),
        sample(m.x, m.z + 9) - sample(m.x, m.z - 9),
      );
    }
    Object.assign(it, follow(it, 'all', mean(l), dt, 0.3));
    follow(
      it,
      'kid',
      keep(it, 'one', l, b => b.kid && !(b.lie > 0.5)),
      dt,
      0.8,
    );
    it.found = true;
  },
  aside: (g, it) => ({ x: it.x + sin(it.a + 0.7) * 40, z: it.z + cos(it.a + 0.7) * 40 }),
  say: [
    [2, 'It begins up here, as rain and as snow.'],
    [10, (g, it) => (goats.herd(g, it).some(b => b.kid) ? 'The kids were born in spring. By winter they will climb like their mothers.' : 'Up here the grass is short and good, and nothing can follow them onto the ledges.')],
  ], // prettier-ignore
  shots: [
    { secs: 13, wide: 46, eye: (it, f, u) => { const p = round(17 - 5 * u, 0, it.a, 0.6)(it, u); return spot(p.x, p.z, 1.9); }, look: it => ({ x: it.x, y: it.y + 1.2, z: it.z }) },
    {
      secs: 15,
      wide: 27,
      eye: (it, f, u) => { const p = round(7, 0, it.a + 0.7, 0.5)(it.kid ?? it, u); return spot(p.x, p.z, 1.1); },
      look: it => { const p = it.kid ?? it; return { x: p.x, y: p.y + 0.55, z: p.z }; },
    },
  ], // prettier-ignore
  over: {
    days: 2,
    say: 'Every day the sun lifts some of it out of the lakes and the leaves, and lets it fall somewhere else.',
  },
};
const desert = {
  place() {
    const o = oasesNear(1788, 5576, 900)[0];
    return o && { o, x: o.x, z: o.z, a: o.beach ?? 0 };
  },
  day: 51,
  T: 0.035,
  herd: g => g.edge.watering.herd.shown.filter(b => b.kind === 'gazelle' && !b.fall),
  aside: (g, it) => ({ x: it.x + sin(it.a + PI) * (it.o.r + 24), z: it.z + cos(it.a + PI) * (it.o.r + 24) }),
  each(g, it) {
    const l = desert.herd(g);
    if (l.length > 2 && !it.b) {
      it.b = mean(l);
      it.a = Math.atan2(it.b.x - it.x, it.b.z - it.z);
    }
  },
  say: [
    [2, 'Here none of it falls. One pool, and the desert on every side.'],
    [10, g => (desert.herd(g).some(b => b.doing === 'drink') ? 'They walk for hours to stand here for a few minutes, and one keeps watch.' : 'Everything for a day’s walk around knows the way to it.')],
  ], // prettier-ignore
  shots: [
    { secs: 12, wide: 50, eye: (it, f, u) => { const p = round(it.o.r + 5 - 6 * u, 0, it.a + PI - 0.5, 0.5)(it, u); return spot(p.x, p.z, 2.4 - u); }, look: it => (it.b ? { ...it.b, y: it.b.y + 0.4 } : spot(it.x, it.z, 0.5)) },
    {
      secs: 13,
      wide: 19,
      eye: (it, f, u) => {
        const p = round(it.o.r * 0.72, 0, it.a + 0.3, 0.3)(it, u);
        return spot(p.x, p.z, 0.7);
      },
      look: (it, f) => {
        const b = keep(it, 'one', desert.herd(f.g), b => b.doing === 'drink');
        return b ? { x: b.x - sin(b.yaw) * 0.4, y: b.y + 0.55, z: b.z - cos(b.yaw) * 0.4 } : spot(it.x, it.z, 0.4);
      },
    },
  ], // prettier-ignore
  over: { days: 2 },
};
// On some evenings from autumn on, starlings come together over the reeds in which they will sleep.
const starlings = {
  place(g) {
    const year = floor(g.date() / YEAR) * YEAR + (g.date() % YEAR > deer.day ? YEAR : 0);
    let best = null;
    for (const m of g.habitats.near('marsh', HERE.x, HERE.z, 1500))
      for (let day = 54; day < 62; day++) {
        const far = hypot(m.x - HERE.x, m.z - HERE.z);
        if ((!best || far < best.far) && tonight(m, year + day))
          best = { far, x: m.x, z: m.z, y: top(m.x, m.z), day };
      }
    return best;
  },
  T: 0.607,
  aside: (g, it) => ({ x: it.x + 70, z: it.z + 25 }),
  each(g, it, f, dt) {
    if (!g.starlings.nearest()) return;
    follow(it, 'all', mean(g.starlings.flock.birds), dt, 0.9);
  },
  say: [
    [3, (g, it) => (it.all ? 'A thousand starlings will sleep in these reeds tonight.' : 'Reeds stand wherever the water does.')],
    [13, (g, it) => (it.all ? 'Nobody leads them. Each keeps to the seven nearest.' : null)],
  ], // prettier-ignore
  shots: [
    { secs: 26, wide: 52, eye: (it, f, u) => { const p = round(56 - 16 * u, 0, PI / 2 + 0.2, 0.5)(it, u); return spot(p.x, p.z, 1.6 + u); }, look: it => { const p = it.all; return p ? { x: p.x, y: it.y + (p.y - it.y) * 0.75, z: p.z } : { x: it.x, y: it.y + 12, z: it.z }; } },
  ], // prettier-ignore
  over: { days: 1 },
};
// What comes up overnight when the year grows old: red ones round a birch. The wood is the same in every world, but is only planted where somebody is, so which
// tree it is was looked for beforehand.
const toadstools = {
  place: () => ({ ...spot(-1945.2, 3645.1), a: 0.35 }),
  day: 62,
  T: 0.36,
  sky: 'blue',
  aside: (g, it) => ({ x: it.x + sin(it.a + 0.6) * 9, z: it.z + cos(it.a + 0.6) * 9 }),
  each(g, it) {
    const l = it.one ? [] : g.under.near(it.x, it.z, 1.6).filter(o => o.name === 'agaric');
    if (l.length) it.one = l.reduce((a, o) => (o.s > a.s ? o : a));
  },
  say: [
    [
      2,
      (g, it) =>
        it.one
          ? 'When the year grows old the wood sends these up in a night, always beside a birch, a fir or a pine.'
          : null,
    ],
  ],
  shots: [
    { secs: 7, wide: 42, eye: (it, f, u) => { const p = round(5.5 - 2.6 * u, 0, it.a - 0.2, 0.3)(it, u); return spot(p.x, p.z, 0.85 - 0.45 * u); }, look: it => spot(it.x, it.z, 0.1) },
    { secs: 14, wide: 31, eye: (it, f, u) => { const p = round(1.65 - 0.4 * u, 0, it.a + 0.25, 0.75)(it, u); return spot(p.x, p.z, 0.2 - 0.04 * u); }, look: it => spot(it.x, it.z, 0.1) },
  ], // prettier-ignore
};
const bear = {
  place(g) {
    const { wild } = g.woods;
    let best = null;
    for (let i = -4; i <= -2; i++)
      for (let j = 3; j <= 5; j++) {
        const d = wild.land.den(i, j);
        if (!d) continue;
        for (const q of g.shoals.falls(d.x, d.z, 240)) {
          const p = q.way[q.at],
            k = hypot(p.x - d.x, p.z - d.z) - 200 * d.cubs;
          if (!best || k < best.k) best = { k, den: d, x: p.x, z: p.z };
        }
      }
    return best;
  },
  day: 63,
  T: 0.598,
  of: (g, it) => {
    const e = [...g.woods.wild.bears.values()].filter(e => e && !e.b.fall && !e.b.asleep).sort((a, b) => hypot(a.b.x - it.x, a.b.z - it.z) - hypot(b.b.x - it.x, b.b.z - it.z))[0]; // prettier-ignore
    return e && hypot(e.b.x - it.x, e.b.z - it.z) < 260 ? e : null;
  },
  set(g, it) {
    it.b = null;
    it.near = null;
  },
  each(g, it, f, dt) {
    const e = bear.of(g, it),
      b = e?.b;
    if (!b) return;
    it.b = b;
    b.calm = true; // nobody walks here
    it.kids = e.kids;
    // where it stands to fish, and the side it is seen from: from below the fall, over the water
    const w = b.fish?.run ?? b.fish?.at;
    if (w && !it.stand) {
      it.stand = { x: b.fish.at.x, z: b.fish.at.z, y: top(b.fish.at.x, b.fish.at.z), bank: b.fish.bank };
      it.a = b.fish.run ? b.fish.run.yaw : w.yaw + PI;
      Object.assign(it, { x: it.stand.x, z: it.stand.z });
    }
    it.mid ??= { x: b.x, y: b.y + 0.7, z: b.z };
    const k = 1 - Math.exp(-dt * 1.6);
    for (const c of ['x', 'y', 'z']) it.mid[c] += ((c === 'y' ? b.y + 0.75 : b[c]) - it.mid[c]) * k;
  },
  aside: (g, it) => ({ x: it.x + sin((it.a ?? 0) + 0.35) * 27, z: it.z + cos((it.a ?? 0) + 0.35) * 27 }),
  say: [
    [2, 'In autumn the salmon come home, up every fall, to the gravel they were born in.'],
    [12, (g, it) => ({ look: 'Somebody has been waiting for them.', in: 'Somebody has been waiting for them.', snap: 'Mostly they are quicker.', pounce: 'Mostly they are quicker.', out: 'Not always.', eat: it.kids?.length ? 'What she leaves on the bank, the cubs eat. What they leave, the trees.' : 'What it leaves on the bank feeds the trees.' })[it.b?.fish?.stage] ?? null],
  ], // prettier-ignore
  shots: [
    {
      secs: 16,
      wide: 38,
      eye: (it, f, u) => {
        const c = it.stand ?? it,
          a = (it.a ?? 0) - 0.55 + 0.35 * u,
          r = 13 - 4 * u;
        return spot(c.x + sin(a) * r, c.z + cos(a) * r, 1.5 - 0.5 * u);
      },
      look: it => (it.stand ? { ...it.stand, y: it.stand.y + 0.35 } : spot(it.x, it.z, 0.6)),
    },
    {
      secs: 34,
      wide: 30,
      eye: (it, f, u) => {
        const c = it.mid ?? spot(it.x, it.z),
          a = (it.a ?? 0) + 0.25 + 0.5 * u,
          p = spot(c.x + sin(a) * 7.5, c.z + cos(a) * 7.5, 1.1);
        return p;
      },
      look: it => it.mid ?? spot(it.x, it.z, 0.6),
    },
  ],
  // until it has eaten one, if that does not take too long
  done: (g, it) => it.b?.fish?.stage === 'eat' && it.b.fish.t > 9,
  waits: 45,
  over: { days: 2, aurora: 0.9, high: 120, say: 'Then the nights grow long.' },
};
const wolves = {
  place() {
    let best = null;
    const ci = floor(HERE.x / SQUARE),
      cj = floor((HERE.z - 500) / SQUARE);
    for (let i = ci - 2; i <= ci + 4; i++)
      for (let j = cj - 2; j <= cj + 2; j++) {
        const h = herdAt(i, j);
        if (!h) continue;
        const d = hypot(h.x + 2950, h.z - 2600);
        if (!best || d < best.d) best = { d, i, j, x: h.x, z: h.z };
      }
    return best;
  },
  day: 84,
  T: 0.77,
  sky: 'white',
  aurora: 0.75,
  set(g, it) {
    const B = g.woods.beasts;
    if (!B.pack) B.packIn = min(B.packIn, 1); // they are abroad by now
  },
  pack: g => g.woods.beasts.pack,
  each(g, it, f, dt) {
    const P = wolves.pack(g);
    if (P && !P.prey && !P.fed) P.look = min(P.look ?? 2, 2);
    const run = P?.prey?.b,
      l = P?.list ?? [];
    if (run?.fall) it.dead = true;
    if (run) it.ran = true;
    if (!l.length) return;
    const chase = run && run.v > 3,
      // first one of them; then whoever is hunted, with the nearest behind it
      one = keep(it, 'one', l),
      next =
        run && [...l].sort((a, b) => hypot(a.x - run.x, a.z - run.z) - hypot(b.x - run.x, b.z - run.z))[0],
      gap = run ? hypot(run.x - next.x, run.z - next.z) : 99,
      // far behind, it is they who are looked at; close, both
      p = !run ? one : run.fall ? run : gap < 15 ? mean([run, run, next]) : next;
    follow(it, 'mid', p, dt, chase ? 5 : 1.6);
    // seen from the side and a little from ahead, whichever way it goes
    const yaw = (chase ? next : one).yaw;
    it.way ??= yaw;
    it.way += Math.atan2(sin(yaw - it.way), cos(yaw - it.way)) * (1 - Math.exp(-dt * 0.5));
    it.far = (it.far ?? 9) + ((chase ? 10 : 7.5) - (it.far ?? 9)) * (1 - Math.exp(-dt * 0.5));
  },
  aside: (g, it) => {
    const c = it.mid ?? it;
    return { x: c.x + 55, z: c.z + 40 };
  },
  say: [
    [2, 'In the snow every step can be read.'],
    [9, (g, it) => { const P = wolves.pack(g); return !P ? null : it.dead ? 'One deer, and tomorrow the crows, the fox, and in spring the grass.' : P.prey ? (P.prey.rush ? 'Most hunts fail. They take the one that is slowest.' : 'They have found the herd.') : it.ran ? 'This time the deer were faster.' : 'They have eaten nothing for days.'; }],
  ], // prettier-ignore
  shots: [
    {
      secs: 60,
      wide: 40,
      eye: it => {
        const c = it.mid ?? spot(it.x, it.z),
          a = (it.way ?? 0) + PI - 0.95,
          r = it.far ?? 12;
        return spot(c.x + sin(a) * r, c.z + cos(a) * r, 1.3);
      },
      look: it => (it.mid ? { ...it.mid, y: it.mid.y + 0.6 } : spot(it.x, it.z, 0.6)),
    },
  ],
  done: (g, it) => !wolves.pack(g)?.prey || it.dead,
  waits: 40,
  over: { days: 2, aurora: 1, high: 150, say: 'Still water lies under ice by now.' },
};
// A mere in the last of the winter: ice with a hole that the ducks have kept open, and three days in which it goes.
const thaw = {
  place(g) {
    let best = null;
    for (const m of meresNear(DAM.x, DAM.z, 2200))
      for (const p of waters(g, m.x, m.z, m.r, 1)) {
        const d = hypot(m.x - DAM.x, m.z - DAM.z);
        if (p.ducks > 2 && p.id.startsWith('bay') && (!best || d < best.d))
          best = { d, x: p.x, z: p.z, a: Math.atan2(p.x - m.x, p.z - m.z) };
      }
    return best;
  },
  day: 91,
  T: 0.2,
  sky: 'blue',
  passes: t => 3 * soft((t - 10) / 15),
  aside: (g, it) => ({ x: it.x + sin(it.a) * 42, z: it.z + cos(it.a) * 42 }),
  set: g => (g.ice.shown = { line: -400, gone: 0 }),
  each(g, it, f) {
    if (f.mode !== 'stop') return;
    const u = (f.t - 10) / 15;
    g.ice.shown = { line: g.ice.goes(it.x, it.z, max(0, min(1, u))), gone: soft((f.t - 9) / 2) };
  },
  end: g => (g.ice.shown = null),
  say: [
    [2, 'All winter the ducks have kept one hole open, only by swimming in it.'],
    [12, 'Then come three mild days.'],
    [24, 'And the water is water again.'],
  ],
  shots: [
    { secs: 10, wide: 32, eye: (it, f, u) => { const p = round(17 - 3 * u, 0, it.a + 0.3, 0.3)(it, u); return spot(p.x, p.z, 2.6); }, look: it => spot(it.x, it.z, 0.2) },
    { secs: 21, wide: 46, eye: (it, f, u) => { const p = round(15 + 9 * u, 0, it.a + 0.6, 0.8)(it, u); return spot(p.x, p.z, 3 + 13 * u); }, look: (it, f, u) => spot(it.x - sin(it.a) * 14 * u, it.z - cos(it.a) * 14 * u, 0) },
  ], // prettier-ignore
};
// What holds them all together: one family stops the water, and everybody else moves in.
const beavers = {
  place: g => ({ x: DAM.x - 40, z: DAM.z, g }),
  day: 21, // the swans' young are out
  T: 0.35,
  passes: t => 3.255 * soft((t - 3) / 15), // a month's work, for three days and nights that are seen
  aside: () => ({ x: DAM.x - 60, z: DAM.z + 34 }),
  set(g, it) {
    g.beavers.built = 0;
    g.beavers.awake = null;
    it.t = 0;
  },
  each(g, it, f, dt) {
    if (f.mode !== 'stop') return;
    g.beavers.built = soft((f.t - 3) / 15);
    const l = beavers.herd(g);
    if (l.length) follow(it, 'deer', mean(l), dt, 0.8);
    const s = beavers.swans(g);
    if (s) {
      follow(it, 'swan', keep(it, 'she', s.old, b => s.young.some(y => y.up && hypot(y.x - b.x, y.z - b.z) < 0.6)), dt, 2); // prettier-ignore
      it.rides ||= f.t > 49 && s.young.some(y => y.up > 0.9);
    }
    const b = keep(it, 'one', beavers.out(g), b => b.do === 'push' || b.do === 'carry' || b.swim);
    if (!b) return;
    it.at ??= { x: b.x, y: b.y, z: b.z };
    const k = 1 - Math.exp(-dt * 1.5);
    for (const c of ['x', 'y', 'z']) it.at[c] += (b[c] - it.at[c]) * k;
  },
  end: g => (g.beavers.built = null),
  swans: g =>
    [...g.fowl.on.values()].flatMap(e => e.families).find(q => q.kind === 'swan' && q.young.length && hypot(q.old[0].x - DAM.x + 60, q.old[0].z - DAM.z) < 90), // prettier-ignore
  out: g => (g.beavers.family?.out ?? []).filter(b => b.under < 0.4),
  herd: g =>
    [...g.woods.beasts.herds.values()]
      .flatMap(h => h.list)
      .filter(b => !b.hid && !b.fall && hypot(b.x - DAM.x + 80, b.z - DAM.z + 34) < 60),
  say: [
    [2, 'One family begins to lay sticks across the brook.'],
    [11, 'They want deep water at their own front door, and nothing more.'],
    [21, 'But the pond stays when the summer is dry, and others find it.'],
    [34, g => (beavers.herd(g).length ? 'Swans, ducks, frogs, trout. And before dark the deer come down to it.' : 'Swans, ducks, frogs and trout, and deer in the wood behind.')],
    [53, (g, it) => (!beavers.swans(g) ? null : it.rides ? 'When the young swans have swum enough, they ride.' : 'The swans bring out their young on it.')],
    [64, 'Nobody here knows of all the others. The water does.'],
  ], // prettier-ignore
  shots: [
    { secs: 20, wide: 48, eye: (it, f, u) => rel(30 - 24 * u, 22 - 8 * u, 34 - 15 * u), look: () => rel(-20, -4, 0) },
    {
      secs: 13,
      wide: 26,
      eye: (it, f, u) => {
        const c = it.at ?? rel(-3, 0, 0),
          a = 1.9 + 0.5 * u;
        return spot(c.x + sin(a) * 6.5, c.z + cos(a) * 6.5, 0.8);
      },
      look: it => (it.at ? { ...it.at, y: it.at.y + 0.15 } : rel(-3, 0, 0.2)),
    },
    {
      secs: 16,
      wide: 30,
      eye: (it, f, u) => {
        // over the water before them
        const p = it.deer ?? { x: DAM.x - 80, z: DAM.z - 32 }, x = DAM.x - 48 - p.x, z = DAM.z - p.z, d = hypot(x, z), k = min(11 - 3 * u, d) / d;
        return spot(p.x + x * k, p.z + z * k, 2.3); // over the reeds
      },
      look: (it, f) => { const p = it.deer; return p ? { ...p, y: p.y + 0.7 } : { x: DAM.x - 80, y: now.level + 0.6, z: DAM.z - 32 }; },
    },
    { secs: 14, wide: 24, eye: (it, f, u) => { const p = it.swan ?? { x: DAM.x - 80, z: DAM.z - 20 }, q = round(7 - 1.5 * u, 0, 0.9, 0.6)(p, u); return spot(q.x, q.z, 0.75); }, look: it => (it.swan ? { ...it.swan, y: it.swan.y + 0.3 } : spot(DAM.x - 80, DAM.z - 20, 0.4)) },
    { secs: 17, wide: 48, eye: (it, f, u) => ({ x: DAM.x - 62 + 74 * u, y: now.level + 1.1 + 52 * u ** 1.8, z: DAM.z + 34 * u }), look: (it, f, u) => ({ x: DAM.x - 76 - 60 * u, y: now.level + 0.7 + 34 * soft(u * 1.1 - 0.25), z: DAM.z - 30 + 26 * u }) }, // into the evening
  ], // prettier-ignore
};
export const nature = {
  id: 'nature',
  part: 'Nature',
  title: 'A year by the water',
  about: 'One flight through a year in the wild: who drinks, who hunts, and what holds them all together.',
  sky: 'clear',
  own: true,
  flow: (g, w) =>
    new Flow(g, w, [
      deer,
      stream,
      flowers,
      meadow,
      downpour,
      under,
      fox,
      goats,
      desert,
      starlings,
      cranes,
      seals,
      toadstools,
      bear,
      wolves,
      thaw,
      beavers,
    ]),
};
