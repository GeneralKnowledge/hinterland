// One year by the water: a film of the wild things of this land in one flight, and of what each of them has to do with the others. The places are the land's
// own, looked for when it begins; the animals do as they do at that hour (flow.js: nobody acts, and nobody is told what to do). What is said is only said while
// it is to be seen.
import { sample, water, deep } from '../map.js';
import { herdAt, SQUARE } from '../deer.js';
import { herdsNear } from '../ibex.js';
import { oasesNear } from '../oasis.js';
import { middle, downstream } from '../downstream.js';
import { shore } from 'base/shore.js';
import { glade } from 'weald/js/land.js';
import { Flow, round, open } from './flow.js';

const { sin, cos, hypot, PI, max, min, floor } = Math,
  top = (x, z) => max(sample(x, z), water(x, z)),
  spot = (x, z, up = 0) => ({ x, y: top(x, z) + up, z }),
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
  },
  // From the water, looking back at whoever stands on the bank
  over = (it, far, up) => ({
    x: it.x - sin(it.yaw) * far,
    y: water(it.x - sin(it.yaw) * 2, it.z - cos(it.yaw) * 2) + up,
    z: it.z - cos(it.yaw) * far,
  });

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
      eye: (it, f, u) => {
        const p = over(it, 13 - 5 * u, 1.5 - 0.7 * u),
          s = 8 - 7 * u;
        return { x: p.x + cos(it.yaw) * s, y: p.y, z: p.z - sin(it.yaw) * s };
      },
      look: it => spot(it.x, it.z, 0.6),
    },
    {
      secs: 13,
      wide: 26,
      eye: (it, f, u) => {
        const p = over(it, 5.5, 0.6);
        return { x: p.x - cos(it.yaw) * (2 + 2 * u), y: p.y, z: p.z + sin(it.yaw) * (2 + 2 * u) };
      },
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
      eye: (it, f, u) => {
        const p = over(it, 7 + 3 * u, 1 + 3.5 * u * u);
        return { x: p.x - cos(it.yaw) * 5, y: p.y, z: p.z + sin(it.yaw) * 5 };
      },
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
    let p = middle(fall[0].x, fall[0].z);
    const l = [];
    // from a little above it
    for (const [up, n] of [[PI, 14], [0, 50]]) {
      if (!up) p = l.length ? { ...l.reverse().at(-1) } : p;
      let a = null;
      for (let i = 0; i < n; i++) {
        const to = downstream(p.x, p.z) + up;
        a = a === null ? to : a + 0.6 * Math.atan2(sin(to - a), cos(to - a));
        const q = middle(p.x + sin(a), p.z + cos(a));
        if (!(q.d < 1e9)) break;
        l.push((p = { x: q.x, z: q.z }));
      }
    } // prettier-ignore
    if (l.length < 40) return null;
    // the bends are taken wide
    const way = l.map((_, i) => {
      const w = l.slice(max(0, i - 4), i + 5);
      return { x: w.reduce((a, q) => a + q.x / w.length, 0), z: w.reduce((a, q) => a + q.z / w.length, 0) };
    });
    return { ...way[0], way };
  },
  on(it, u) {
    const f = max(0, min(0.999, u)) * (it.way.length - 1),
      i = floor(f),
      k = f - i,
      [a, b] = [it.way[i], it.way[i + 1]];
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  },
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
const meadow = {
  place(g) {
    const l = new Map();
    for (const b of g.habitats.near('burrow', HERE.x, HERE.z, 420))
      (l.get(b.warren) ?? l.set(b.warren, []).get(b.warren)).push(b);
    const best = [...l.values()]
      .filter(w => glade(w[0].x, w[0].z) > 0.9)
      .sort((a, b) => b.length - a.length)[0];
    if (!best) return null;
    const p = mean(best.map(b => ({ ...b, y: sample(b.x, b.z) })));
    return { ...p, holes: best, a: open(g, p, 1, 12) };
  },
  day: 35,
  T: 0.56,
  aside: (g, it) => ({ x: it.x + sin(it.a + 0.5) * 30, z: it.z + cos(it.a + 0.5) * 30 }),
  rabbits: (g, it) =>
    (g.smalls.shown ?? []).filter(b => b.kind === 'rabbit' && hypot(b.x - it.x, b.z - it.z) < 30),
  say: [
    [2, 'Where an old tree has fallen, the light gets in.'],
    [9, 'Flowers come, and whatever lives by flowers.'],
    [19, (g, it) => (meadow.rabbits(g, it).length > 1 ? 'And towards evening those who keep the grass short.' : null)],
  ], // prettier-ignore
  shots: [
    { secs: 11, wide: 44, eye: (it, f, u) => { const p = round(17 - 7 * u, 0, it.a, 0.8)(it, u); return spot(p.x, p.z, 0.75); }, look: it => spot(it.x, it.z, 0.5) },
    {
      secs: 16,
      wide: 25,
      eye: (it, f, u) => {
        const p = round(8.5, 0, it.a + 0.4, 0.5)(it, u);
        return spot(p.x, p.z, 0.55);
      },
      look: (it, f) => {
        const b = keep(it, 'one', meadow.rabbits(f.g, it), b => hypot(b.x - it.x, b.z - it.z) < 9);
        return b ? { x: b.x, y: b.y + 0.12, z: b.z } : spot(it.x, it.z, 0.2);
      },
    },
  ], // prettier-ignore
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
  T: 0.1,
  herd: (g, it) => (g.ibex.shown ?? []).filter(b => b.of === it.h.id && !b.fall),
  set(g, it) {
    // they choose the meadow, half a day at a time
    const go = () => {
      const l = goats.herd(g, it);
      if (l.length) Object.assign(it, mean(l));
      return l.length;
    };
    it.go = go;
  },
  each(g, it, f, dt) {
    const l = goats.herd(g, it);
    if (!l.length) return;
    const p = mean(l),
      k = it.found ? 1 - Math.exp(-dt * 0.3) : 1;
    for (const c of ['x', 'y', 'z']) it[c] += (p[c] - it[c]) * k;
    if (!it.found) it.a = open(g, it, 2.4, 13);
    it.found = true;
  },
  aside: (g, it) => ({ x: it.x + sin(it.a + 0.7) * 40, z: it.z + cos(it.a + 0.7) * 40 }),
  say: [
    [2, 'It begins up here, as rain and as snow.'],
    [10, (g, it) => (goats.herd(g, it).some(b => b.kid) ? 'The kids were born in spring. By winter they will climb like their mothers.' : 'Up here the grass is short and good, and nothing can follow them onto the ledges.')],
  ], // prettier-ignore
  shots: [
    { secs: 12, wide: 40, eye: (it, f, u) => { const p = round(17 - 5 * u, 0, it.a, 0.5)(it, u); return spot(p.x, p.z, 1.6); }, look: it => ({ x: it.x, y: it.y + 0.6, z: it.z }) },
    {
      secs: 15,
      wide: 24,
      eye: (it, f, u) => {
        const p = round(10, 0, it.a + 0.5, 0.35)(it, u);
        return spot(p.x, p.z, 1);
      },
      look: (it, f) => {
        const b = keep(it, 'one', goats.herd(f.g, it), b => b.kid);
        return b ? { x: b.x, y: b.y + 0.5 * b.size, z: b.z } : { x: it.x, y: it.y + 0.5, z: it.z };
      },
    },
  ], // prettier-ignore
  over: {
    days: 2,
    say: 'Every day the sun lifts some of it out of the sea and the lakes, and lets it fall somewhere else.',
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
    { secs: 12, wide: 50, eye: (it, f, u) => { const p = round(it.o.r + 13 - 6 * u, 0, it.a + PI - 0.6, 0.5)(it, u); return spot(p.x, p.z, 2.4 - u); }, look: it => (it.b ? { ...it.b, y: it.b.y + 0.4 } : spot(it.x, it.z, 0.5)) },
    {
      secs: 13,
      wide: 22,
      eye: (it, f, u) => {
        const p = round(it.o.r * 0.35, 0, it.a + 0.5, 0.7)(it, u);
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
  day: 62,
  T: 0.625,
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
        const d = hypot(h.x + 1900, h.z - 3400);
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
      l = P ? [...P.list, ...(run ? [run] : [])] : [];
    const p = run ? mean([run, run, ...P.list.slice(0, 2)]) : P ? mean(P.list) : null;
    if (run?.fall) it.dead = true;
    if (run) it.ran = true;
    if (!p) return;
    it.mid ??= { ...p };
    const k = 1 - Math.exp(-dt * (run?.v > 3 ? 2.2 : 0.7));
    for (const c of ['x', 'y', 'z']) it.mid[c] += (p[c] - it.mid[c]) * k;
    it.wide = Math.max(5, ...l.map(b => hypot(b.x - it.mid.x, b.z - it.mid.z)));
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
      wide: 42,
      eye: (it, f, u) => {
        const c = it.mid ?? spot(it.x, it.z),
          r = 11 + min(16, (it.wide ?? 8) * 0.55),
          a = 0.6 + u * 1.1;
        return spot(c.x + sin(a) * r, c.z + cos(a) * r, 2.2 + r * 0.13);
      },
      look: it => (it.mid ? { ...it.mid, y: it.mid.y + 0.6 } : spot(it.x, it.z, 0.6)),
    },
  ],
  done: (g, it) => !wolves.pack(g)?.prey || it.dead,
  waits: 40,
  over: { days: 2, aurora: 1, high: 150, say: 'And then the ice breaks, and the water runs again.' },
};
export const nature = {
  id: 'nature',
  part: 'Nature',
  title: 'A year by the water',
  about: 'One flight through a year in the wild: who drinks, who hunts, and what holds them all together.',
  sky: 'clear',
  own: true,
  flow: (g, w) => new Flow(g, w, [deer, stream, meadow, goats, desert, bear, wolves]),
};
