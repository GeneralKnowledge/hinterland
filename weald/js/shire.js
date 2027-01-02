// The forest in squares of 2.56 km. Each square is a shire: which clearings people have made in it, who they are, the ways between them
// and what is left of those who were here before. All of it comes from the square's own numbers, so the forest has no edge.
import { hash, rng, noise, smooth, lerp } from 'base/random.js';
import { route } from 'base/lanes.js';
import { township, acre } from 'base/township.js';
import { settle, households } from 'base/worth.js';
import { tread, around } from 'base/winding.js';
import { origin, fits, holds, where } from 'base/where.js';

export const SIZE = 2560;
const [OX, OZ] = origin('weald'),
  I0 = OX / SIZE,
  J0 = OZ / SIZE; // whole squares
const N = 32,
  CELL = SIZE / N,
  pick = (r, l) => l[Math.floor(r() * l.length)],
  cap = s => s[0].toUpperCase() + s.slice(1);

// ------------------------------------------------------------------ hills and brooks
const roll = (x, z) => (
    (x -= OX),
    (z -= OZ),
    58 * noise(x / 2300, z / 2300, 11) + 23 * noise(x / 790, z / 790, 12)
  ),
  line = (x, z) => (
    (x -= OX),
    (z -= OZ),
    noise(x / 640, z / 640, 15) + 0.22 * noise(x / 171, z / 171, 16) + 0.035 * noise(x / 37, z / 37, 19)
  );
// A brook runs wherever `line` crosses nothing. d: how far it is, level: how high it stands there, w: its half width.
// Meres: here and there a brook has been held up in a hollow and made a lake. At most one to a shire, well inside it, where the ground
// is gentle, so that no gate, road or neighbour ever has to know. { x, z, y: its level, r, wide, long, c, s }
const mires = new Map();
let mi = NaN,
  mj = NaN,
  last = null;
export function mereOf(i, j) {
  const key = i + ',' + j;
  let m = mires.get(key);
  if (m !== undefined) return m;
  if (mires.size > 4000) mires.clear();
  m = null;
  const a = i - I0,
    b = j - J0,
    first = !a && !b,
    was = { ...B }; // whoever asks may be in the middle of using B

  if (mine(i, j) && (first || hash(a, b, 320) < 0.72)) {
    const r = 58 + 62 * hash(a, b, 321);
    let best = 7;
    for (let k = 0; k < 70; k++) {
      const x = (i + 0.24 + 0.52 * hash(a * 71 + k, b, 322)) * SIZE,
        z = (j + 0.24 + 0.52 * hash(a, b * 71 + k, 323)) * SIZE,
        o = stream(x, z);
      if (o === far || o.w < 1) continue;
      const c = o.x,
        d = o.z,
        y = o.even;
      if (tideless(c, d) < 350 + r || !fits('weald', c, d, r + 260) || where.taken?.(c, d, r + 160)) continue;
      let v = 0;
      for (let q = 0; q < 8; q++)
        v = Math.max(
          v,
          Math.abs(roll(c + Math.cos(q * 0.785) * (r + 60), d + Math.sin(q * 0.785) * (r + 60)) - 7 - y),
        );
      if (v < best) {
        best = v;
        const t = hash(a, b, 324) * 3.14,
          wide = 0.72 + 0.6 * hash(a, b, 325);
        m = {
          id: key,
          x: c,
          z: d,
          y: y - 0.3,
          r,
          wide,
          long: 1 / wide,
          c: Math.cos(t),
          s: Math.sin(t),
          seed: hash(a, b, 326),
        };
      }
    }
  }
  Object.assign(B, was);
  mires.set(key, m);
  return m;
}
// The mere that has a say at a place, if any, and how far out from its middle that is: at its own r it is the shore.
export const M = { m: null, e: 1e9 };
export function mere(x, z) {
  const i = Math.floor(x / SIZE),
    j = Math.floor(z / SIZE);
  if (i !== mi || j !== mj) {
    last = mereOf(i, j);
    mi = i;
    mj = j;
  }
  M.m = null;
  M.e = 1e9;
  const m = last;
  if (!m) return M;
  const dx = x - m.x,
    dz = z - m.z,
    q = 1.7 * (m.r + 190);
  if (dx * dx + dz * dz > q * q) return M;
  const u = (dx * m.c + dz * m.s) * m.wide,
    v = (dz * m.c - dx * m.s) * m.long,
    e = Math.hypot(u, v);
  M.e =
    e +
    smooth(0, m.r * 0.6, e) *
      (0.3 * m.r * noise(x / (m.r * 0.8), z / (m.r * 0.8), 327) + 5 * noise(x / 21, z / 21, 328));
  M.m = m;
  return M;
}
export const meresNear = (x, z, d) => {
  const l = [];
  for (let i = Math.floor((x - d) / SIZE); i <= Math.floor((x + d) / SIZE); i++)
    for (let j = Math.floor((z - d) / SIZE); j <= Math.floor((z + d) / SIZE); j++) {
      const m = mereOf(i, j);
      if (m && Math.hypot(m.x - x, m.z - z) < d + m.r * 1.3) l.push(m);
    }
  return l;
};
// A brook goes down by steps: a pool that hardly runs, deepest at its head, and then a short fall into the next. Where the land is
// nearly flat the same step is long, and is a riffle. even: the slope of it all without the steps, which is what everything people made was laid
// out by. pool, fall: 0..1, how much of either it is here. cut: how far the water has eaten into the bank on this side, which stands steep there.
const STEP = 0.62,
  far = { d: 1e9, level: 0, even: 0, w: 0, x: 0, z: 0, pool: 0, fall: 0, cut: 0 },
  B = { ...far };
function steps(y) {
  const k = Math.floor(y / STEP),
    f = y / STEP - k,
    down = smooth(0.92, 1, f);
  B.even = y;
  B.level = STEP * (k + 0.14 * Math.min(1, f / 0.92) + 0.86 * down - 0.02);
  B.pool = smooth(0.3, 0.86, f) * (1 - smooth(0.9, 0.96, f));
  B.fall = smooth(0.92, 0.94, f) * (1 - smooth(0.985, 1, f));
}
function stream(x, z) {
  const s = line(x, z);
  if (s > 0.36 || s < -0.36) return far;
  const e = 3,
    gx = (line(x + e, z) - s) / e,
    gz = (line(x, z + e) - s) / e,
    q = gx * gx + gz * gz + 2e-7,
    d = Math.abs(s) / Math.sqrt(q);
  if (d > 130) return far;
  B.d = d;
  B.x = x - (s * gx) / q;
  B.z = z - (s * gz) / q;
  steps(roll(B.x, B.z) - 7);
  B.w = 2.3 + 1.3 * noise(B.x / 130, B.z / 130, 17);
  B.cut = smooth(0.1, 0.26, Math.sign(s) * noise(B.x / 46, B.z / 46, 18)) * (1 - B.fall);
  if (where.inner) {
    const k = where.inner('weald', B.x, B.z);
    if (k <= 0) return far;
    B.w *= k;
  }
  return B;
}
export function brook(x, z) {
  // it runs into a mere at the mere's own height, and there is no telling it from the rest of the water there
  const b = stream(x, z);
  if (b === far) return b;
  const { m, e } = mere(b.x, b.z);
  if (m && e < m.r + 190) {
    const k = smooth(m.r, m.r + 190, e);
    b.level = lerp(m.y, b.level, k);
    b.even = lerp(m.y, b.even, k);
    b.pool *= k;
    b.fall *= k;
    b.cut *= smooth(m.r + 30, m.r + 90, e);
    b.w *= smooth(m.r - 26, m.r - 8, e);
  }
  return b;
}
export const bed = line;
export let beck = far; // what brook() said where raw() was asked last: whoever has just asked raw() need not ask brook() as well
export function raw(x, z) {
  let h = roll(x, z) + 8 * noise(x / 215, z / 215, 13) + 2.2 * noise(x / 63, z / 63, 14);
  const b = (beck = brook(x, z));
  if (b !== far) h = lerp(b.even + 0.75 + 0.02 * b.d, h, smooth(5, 105, b.d));
  const { m, e } = mere(x, z);
  if (m && e < m.r + 190)
    h = lerp(m.y + 0.6 + 0.03 * Math.max(0, e - m.r), h, smooth(m.r + 10, m.r + 190, e));
  return h;
}

// Glades, where something came down once and the light got in; and the very old trees, which let nothing stand near them.
export const glade = (x, z) =>
  smooth(0.62, 0.76, noise(x / 131, z / 131, 31) + 0.35 * noise(x / 41, z / 41, 32));
export const OLD = 290,
  eldest = (i, j) =>
    hash(i, j, 41) > 0.55
      ? null
      : { x: (i + 0.1 + 0.8 * hash(i, j, 42)) * OLD, z: (j + 0.1 + 0.8 * hash(i, j, 43)) * OLD };
export function elder(x, z) {
  const i = Math.floor(x / OLD),
    j = Math.floor(z / OLD);
  let b = null,
    d = 1e9;
  for (let a = -1; a <= 1; a++)
    for (let c = -1; c <= 1; c++) {
      const o = eldest(i + a, j + c);
      if (!o) continue;
      const e = Math.hypot(x - o.x, z - o.z);
      if (e < d) {
        d = e;
        b = o;
      }
    }
  return b && { x: b.x, z: b.z, d };
}
// ------------------------------------------------------------------ names
const ON = [
  [
    'Aethel',
    'Wulf',
    'Os',
    'Ead',
    'Leof',
    'God',
    'Aelf',
    'Wine',
    'Hild',
    'Cuth',
    'Beorn',
    'Ida',
    'Tova',
    'Gunn',
    'Bur',
    'Ceol',
    'Mild',
    'Sige',
  ],
  ['ric', 'wen', 'stan', 'gifu', 'mund', 'a', 'wine', 'burh', 'red', 'helm', 'ild', 'gar', 'ulf', 'wig'],
];
const NEAR = [
    'Ash',
    'Oak',
    'Birch',
    'Wolf',
    'Hart',
    'Raven',
    'Black',
    'Stan',
    'Holl',
    'Mere',
    'Thorn',
    'Elm',
    'Crow',
    'Bever',
    'Lind',
    'Swin',
    'Hazel',
    'Rough',
    'Brock',
    'Eld',
  ],
  END = ['ley', 'den', 'hurst', 'holt', 'stead', 'wick', 'field', 'ham', 'ford', 'cote', 'shaw', 'worth'];
// Those who have made clearings. The hold keeps the deer for somebody else, the free cut where they like, the brothers pray, and the wood folk were here first.
const SORTS = {
  free: r => ({
    name: `the ${pick(r, ['Axe', 'Swine', 'Honey', 'Ash', 'Coal', 'Bark'])}-${pick(r, ['folk', 'men', 'kin'])} of ${pick(r, NEAR)}${pick(r, END)}`,
    chooses: 'esteem',
    wants: { free: 1, rule: 0.1 },
    arms: 0.35,
    dye: pick(r, [0, 10, 14, 9]),
    first: [
      'You came through the trees? On your own?',
      'If you want warming, there is a fire.',
      'Mind the pigs.',
      'We did not hear you. You walk like one of them.',
    ],
  }),
  hold: r => ({
    name: `${pick(r, ['Lord', 'Lady'])} ${pick(r, ON[0])}${pick(r, ON[1])}'s men`,
    chooses: 'strength',
    wants: { rule: 1 },
    arms: 0.85,
    dye: pick(r, [1, 3, 15]),
    first: [
      'Whose man are you?',
      'The deer are spoken for. So is the wood they stand in.',
      'Keep to the road and we will not have to speak again.',
    ],
  }),
  brothers: r => ({
    name: `the Brothers of ${pick(r, ['the Spring', 'the Bell', 'the Clearing', 'Saint Osgyth', 'the Ninth Hour'])}`,
    chooses: 'age',
    wants: { creed: 1, rule: 0.2 },
    hoods: true,
    arms: 0.05,
    dye: pick(r, [8, 5]),
    first: [
      'Peace. You will have heard the bell.',
      'There is soup, and there is work, in that order.',
      'We came here to be away from people. And yet.',
    ],
  }),
  wood: r => ({
    name: `the ${pick(r, ['Old Wood', 'Hollow', 'Moss', 'Under-leaf', 'Hart'])} people`,
    chooses: 'age',
    wants: { wood: 1, free: 0.3 },
    hoods: true,
    arms: 0.4,
    dye: pick(r, [2, 12]),
    first: [
      'You are louder than you think.',
      'Leave the big ones. The rest will grow again.',
      'We knew you were coming yesterday.',
    ],
  }),
  // Only where a map asks for them (where.more.weald.cult). They live as the rest do, but for one thing, which is under the hill.
  cult: r => ({
    name: `the Open Hand of ${pick(r, NEAR)}${pick(r, END)}`,
    chooses: 'age',
    wants: { wood: 0.4, held: 1 },
    hoods: true,
    robe: true,
    arms: 0.3,
    dye: 13,
    sign: 9,
    first: [
      'You look tired. Everybody does, before.',
      'We keep bees, and barley, and quiet.',
      'There is bread. You need not say anything for it.',
      'You have good hands.',
    ],
  }),
};
const PASSING = {
  outlaw: r => ({
    name: pick(r, ['the Wolfsheads', 'the Green Hoods', 'the Unforgiven', 'the Hungry Company']),
    chooses: 'strength',
    wants: {},
    arms: 0.8,
    few: 2,
    many: 6,
    you: -0.5,
    dye: 2,
    first: ['There is a toll on this road. We are it.'],
  }),
  pilgrim: r => ({
    name: pick(r, ['the walkers to the coast', 'the barefoot', 'the penitents']),
    chooses: 'age',
    wants: { creed: 0.6 },
    hoods: true,
    arms: 0.1,
    few: 4,
    many: 7,
    dye: 13,
    first: ['Is it far? Do not tell us if it is far.'],
  }),
  pedlar: r => ({
    name: pick(r, ['the needle sellers', 'the salt carriers', 'the pack men']),
    chooses: 'esteem',
    wants: { free: 1 },
    arms: 0.45,
    few: 2,
    many: 4,
    goods: true,
    dye: pick(r, [7, 9]),
    first: ['Needles, salt, news. The news is free.'],
  }),
  warden: r => ({
    name: pick(r, ['the verderers', "the king's foresters"]),
    chooses: 'strength',
    wants: { rule: 1 },
    arms: 0.9,
    few: 3,
    many: 5,
    dye: 3,
    first: ['Show me your hands. No blood? Go on, then.'],
  }),
  north: r => ({
    name: pick(r, ['the Northmen', 'the ship people']),
    chooses: 'strength',
    wants: { free: 0.5 },
    arms: 1,
    few: 4,
    many: 7,
    you: -0.35,
    dye: 1,
    names: [
      ['Tor', 'Ulf', 'Sig', 'Rag', 'Ey', 'Sve', 'Hal', 'As'],
      ['stein', 'na', 'ar', 'rid', 'vor', 'geir', 'und', 'a'],
    ],
    first: ['We are a long way from the boats.'],
  }),
};
// Over water everybody goes the shortest way: where a way crosses a brook it is turned square to it for a few steps.
// Gives { way, over: [{ x, z, w: half the width of the water, dx, dz: which way the way goes there }] }.
function square(way) {
  const over = [];
  let out = [way[0]];
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]],
      n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3),
      at = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
    let was = line(...a);
    for (let k = 1; k <= n; k++) {
      const now = line(...at(k / n));
      if (was > 0 !== now > 0) {
        const p = at((k - was / (was - now)) / n),
          o = brook(...p);
        if (o.d < 6 && o.w > 0.6) {
          let dx = line(p[0] + 2, p[1]) - line(p[0] - 2, p[1]),
            dz = line(p[0], p[1] + 2) - line(p[0], p[1] - 2);
          const q = Math.hypot(dx, dz) * (now > was ? 1 : -1) || 1;
          dx /= q;
          dz /= q;
          over.push({ x: o.x, z: o.z, w: o.w, dx, dz });
        }
      }
      was = now;
    }
    out.push(b);
  }
  over.forEach((o, i) => {
    if (over.some((q, j) => j !== i && Math.hypot(q.x - o.x, q.z - o.z) < 34)) return; // two bends of the brook, one after the other
    const r = o.w + 5,
      near = q => Math.hypot(q[0] - o.x, q[1] - o.z) < r + 7,
      e = [way[0], way.at(-1)];
    if (e.some(near)) return;
    let k = out.findIndex(near);
    if (k < 0) {
      // between two points that are both further off
      let best = 1e9;
      for (let j = 1; j < out.length; j++) {
        const d = gap(out[j - 1], out[j], o.x, o.z);
        if (d < best) [best, k] = [d, j];
      }
    }
    const put = [-r, 0, r].map(t => [o.x + o.dx * t, o.z + o.dz * t]),
      rest = out.slice(k).filter(q => !near(q));
    out = [...out.slice(0, k), ...put, ...rest];
  });
  return { way: out, over };
}
// What people going from l.a to l.b keep off, as wind() in base/winding.js asks for it. A brook they do cross, but where it is easy: not at a
// pool, nor where the bank is steep. known: raw() was asked for this very place just now, so the water need not be looked for again.
export function rough(x, z, known = false) {
  let c = 0.95 * (1 - glade(x, z));
  const o = known ? beck : brook(x, z);
  if (o.d < o.w + 10) c += 5 + 5 * o.pool + 3 * o.cut;
  else if (o.d < 28) c += 0.8;
  const t = elder(x, z);
  if (t && t.d < 13) c += 5;
  const { m, e } = known ? M : mere(x, z);
  if (m && e < m.r + 48) c += e < m.r + 24 ? 25 : 1.5;
  return c;
}
const trouble = (places, ruins) => {
  const old = around(ruins.map(q => ({ x: q.x, z: q.z, r: q.hidden ? 62 : q.r + 7 })));
  return (x, z) => {
    let c = rough(x, z, true) + old(x, z);
    for (const p of places)
      if (Math.abs(p.x - x) < 90 && Math.abs(p.z - z) < 90)
        for (const f of p.fields) {
          const u = x - p.x - f.x,
            v = z - p.z - f.z;
          if (Math.abs(u * f.c - v * f.s) < f.w + 3 && Math.abs(u * f.s + v * f.c) < f.d + 3) c += 7;
        }
    return c;
  };
};
// Where a hill can be that has a way down in it: a quarter of an hour from the clearing, off every road, with its mouth turned away. Nothing says that it is there.
function hide(p, ruins, places, lines, key) {
  let best = null,
    least = 1e9;
  for (let i = 0; i < 90; i++) {
    const a = i * 2.399963,
      d = 185 + 0.9 * i,
      x = p.x + Math.sin(a) * d,
      z = p.z + Math.cos(a) * d;
    if (
      brook(x, z).d < 40 ||
      !fits('weald', x, z, 40) ||
      places.some(q => q !== p && D(q, { x, z }) < 260) ||
      ruins.some(q => D(q, { x, z }) < q.r * 1.6 + 60)
    )
      continue;
    let road = 1e9;
    for (const l of lines) for (const q of l.way) road = Math.min(road, Math.hypot(q[0] - x, q[1] - z));
    if (road < 55) continue;
    let bad = 0;
    for (let k = 0; k < 6; k++)
      bad = Math.max(
        bad,
        Math.abs(raw(x + Math.sin(k * 1.05) * 18, z + Math.cos(k * 1.05) * 18) - raw(x, z)),
      );
    const t = i % 2 ? 1 : -1,
      f = a + t * 1.0,
      F = [Math.sin(f), Math.cos(f)],
      P = k => [
        p.x + (x - p.x) * k + Math.cos(a) * t * 26 * Math.sin(Math.PI * k),
        p.z + (z - p.z) * k - Math.sin(a) * t * 26 * Math.sin(Math.PI * k),
      ],
      S = [Math.sin(a) * 6 + Math.cos(a) * t * 17, Math.cos(a) * 6 - Math.sin(a) * t * 17],
      way = [
        [p.x, p.z],
        ...[0.12, 0.25, 0.4, 0.55, 0.7, 0.82].map(P),
        [x + S[0], z + S[1]],
        [x + F[0] * 18, z + F[1] * 18],
        [x + F[0] * 12.5, z + F[1] * 12.5],
        [x + F[0] * 8.3, z + F[1] * 8.3],
      ];
    let long = 0;
    for (let k = 1; k < way.length; k++) {
      const l = Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]);
      for (let m = 0; m < l; m += 4) {
        const X = way[k - 1][0] + ((way[k][0] - way[k - 1][0]) * m) / l,
          Z = way[k - 1][1] + ((way[k][1] - way[k - 1][1]) * m) / l;
        if (brook(X, Z).d < 7) bad += 99;
      }
      long += l;
    }
    if (bad < least) {
      least = bad;
      best = {
        type: 'den',
        hidden: true,
        x,
        z,
        r: 15,
        yaw: f + Math.PI,
        seed: 0.37,
        id: key + '/den',
        near: p,
        way,
        long,
      };
    }
  }
  if (best) best.y = mild(best.x, best.z, 14);
  return best && least < 50 ? best : null;
}
const cache = new Map(),
  gateX = (i, j) => ({ x: i * SIZE, z: (j + 0.3 + 0.4 * hash(i - I0, j - J0, 301)) * SIZE }),
  gateZ = (i, j) => ({ x: (i + 0.3 + 0.4 * hash(i - I0, j - J0, 302)) * SIZE, z: j * SIZE });
const mild = (x, z, r) => {
    let s = 0;
    for (let i = 0; i < 7; i++) {
      const d = i ? r : 0;
      s += raw(x + Math.cos(i * 1.05) * d, z + Math.sin(i * 1.05) * d);
    }
    return s / 7;
  },
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const WORDS = {
    hall: "the giants' hall",
    arches: 'the long arches',
    wall: "the giants' wall",
    gate: 'the gate in the trees',
    stair: 'the steps',
    tower: 'the broken tower',
    ring: 'the sunk ring',
    stones: 'the standing stones',
    barrow: 'the green barrow',
  },
  R = { hall: 30, wall: 34, arches: 40, stair: 22, gate: 16, tower: 13, ring: 46, stones: 17, barrow: 15 };

const inCity = (x, z) => where.taken?.(x, z, 160);
const cults = where.more.weald?.cult;
// A map with a coast may put a place of its own there: where.more.weald.haven(i, j) gives { x, z, y, name, plots, most: how far it may spread, folk: what
// its people are called, fields: how many } or nothing. It is one more place of its shire. where.wet(x, z): metres to the water of the map itself.
const haven = (i, j) => where.more.weald?.haven?.(i, j) ?? null,
  tideless = (x, z) => where.wet?.(x, z) ?? 1e9;
export function shire(i, j) {
  const key = i + ',' + j,
    was = cache.get(key);
  if (was) return was;
  if (cache.size > 260) cache.delete(cache.keys().next().value);
  const X = i * SIZE,
    Z = j * SIZE,
    r = rng(hash(i - I0, j - J0, 310)),
    first = i === I0 && j === J0,
    H = new Float32Array((N + 1) ** 2),
    W = new Float32Array((N + 1) ** 2);
  for (let v = 0; v <= N; v++)
    for (let u = 0; u <= N; u++) {
      const k = v * (N + 1) + u,
        x = X + u * CELL,
        z = Z + v * CELL;
      H[k] = raw(x, z);
      W[k] = brook(x, z).d;
    }
  const lake = mereOf(i, j),
    ashore = (x, z, d) => !lake || (mere(x, z).m ? M.e > lake.r + d : true);
  const at = (A, u, v) => A[Math.max(0, Math.min(N, v)) * (N + 1) + Math.max(0, Math.min(N, u))],
    steep = (u, v) => {
      let m = 0;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        m = Math.max(m, Math.abs(at(H, u + a, v + b) - at(H, u, v)));
      return m;
    };
  // Nobody has said where a village is to be. There were ways through the wood first, from one side to the other round the hills, and people
  // stayed where it was good to stay: where the ways meet, by a brook, on level ground, near a lake with fish in it.
  const gates = [gateX(i, j), gateX(i + 1, j), gateZ(i, j), gateZ(i, j + 1)],
    ways = [route(H, N, CELL, X, Z, gates[0], gates[1]), route(H, N, CELL, X, Z, gates[2], gates[3])],
    grid = A => (x, z) => {
      const u = Math.max(0, Math.min(N - 0.001, (x - X) / CELL)),
        v = Math.max(0, Math.min(N - 0.001, (z - Z) / CELL)),
        a = Math.floor(u),
        b = Math.floor(v);
      return lerp(
        lerp(at(A, a, b), at(A, a + 1, b), u - a),
        lerp(at(A, a, b + 1), at(A, a + 1, b + 1), u - a),
        v - b,
      );
    },
    spots = [];
  for (let v = 6; v <= N - 6; v++)
    for (let u = 6; u <= N - 6; u++)
      if (at(W, u, v) > 85) {
        const x = X + u * CELL,
          z = Z + v * CELL,
          luck = 0.5 * r() - 0.03 * steep(u, v) - (first ? Math.hypot(u - 16, v - 16) * 0.04 : 0);
        if (ashore(x, z, 125) && !inCity(x, z)) spots.push([x, z, luck]); // nor under the walls of a city
      }
  const want = first ? 4 : 2 + Math.floor(2.6 * r()),
    shore = (x, z) => (lake ? Math.max(0, Math.hypot(x - lake.x, z - lake.z) - lake.r) : Infinity),
    brooks = grid(W),
    places = settle(
      want,
      spots,
      {
        height: grid(H),
        wet: () => 0, // what is wet all year looks for its place after they have (fenOf), and never near them
        water: (x, z) => Math.min(brooks(x, z), shore(x, z)),
        ways,
        near: lake ? [{ x: lake.x, z: lake.z, gives: 'fish' }] : [],
      },
      { r: 48, apart: 720, cares: { fork: 1.8 } },
    ).map(({ x, z, why, from }) => ({ x, z, why, from }));
  const port = haven(i, j);
  if (port) places.push({ x: port.x, z: port.z, why: {}, from: [], port });
  while (places.length < 2) {
    const p = { x: X + (0.25 + 0.5 * r()) * SIZE, z: Z + (0.25 + 0.5 * r()) * SIZE };
    if (places.every(q => D(p, q) > 600) && ashore(p.x, p.z, 125) && tideless(p.x, p.z) > 200)
      places.push({ ...p, why: {}, from: [] });
  }
  if (lake || port)
    for (let v = 0; v <= N; v++)
      for (let u = 0; u <= N; u++)
        if (!ashore(X + u * CELL, Z + v * CELL, 48) || tideless(X + u * CELL, Z + v * CELL) < 20)
          H[v * (N + 1) + u] -= 90; // roads go round
  const sorts = first
      ? ['free', 'hold', 'brothers', 'wood']
      : ['free', 'hold', 'brothers', 'wood', 'free']
          .map(s => [r(), s])
          .sort((a, b) => a[0] - b[0])
          .map(q => q[1])
          .slice(0, places.length),
    folks = {};
  const held =
    cults?.(i - I0, j - J0, hash(i - I0, j - J0, 320)) && !first ? Math.min(1, sorts.length - 1) : -1;
  if (held >= 0) sorts[held] = 'cult';
  sorts.forEach((s, k) => {
    const f = SORTS[s](r),
      sign = Math.floor(r() * 9);
    f.sort = s;
    f.sign ??= sign;
    f.regard = {};
    folks[s[0] + k] = f;
  });
  if (port) folks[Object.keys(folks)[places.length - 1]] = Object.assign(folks[Object.keys(folks)[places.length - 1]], { ...SORTS.free(r), ...port.people, sort: 'free' }); // prettier-ignore
  const ids = Object.keys(folks);
  for (const a of ids)
    for (const b of ids)
      if (a !== b) {
        const [p, q] = [folks[a].sort, folks[b].sort],
          bad = (s, t) => (p === s && q === t) || (p === t && q === s);
        folks[a].regard[b] =
          (bad('hold', 'free')
            ? -0.25
            : bad('hold', 'wood')
              ? -0.45
              : bad('free', 'wood')
                ? -0.1
                : bad('brothers', 'wood')
                  ? -0.2
                  : bad('cult', 'brothers')
                    ? -0.55
                    : bad('cult', 'hold')
                      ? -0.35
                      : bad('cult', 'free')
                        ? -0.15
                        : 0.1) -
          0.3 * r();
      }
  const set = {
    key,
    names: ON,
    sun: 0,
    folks,
    places: {},
    roads: [],
    ruins: {},
    mouth: key + ':out',
    most: 44,
  };
  places.forEach((p, k) => {
    p.id = key + ':' + k;
    p.y = mild(p.x, p.z, 45);
    p.name = pick(r, NEAR) + pick(r, END);
    p.R = 42;
    p.plots = households(p.why, 3, 11, hash(i - I0, j - J0, 330 + k)); // so many houses the place has a living for
    p.folk = !first && k && r() < 0.18 && k !== held && !p.port ? undefined : ids[k];
    if (p.port) Object.assign(p, { y: p.port.y, name: p.port.name, plots: p.port.plots });
    p.side = r() < 0.5 ? 1 : -1;
    const s = folks[p.folk]?.sort,
      n = s === 'wood' ? 1 : s === 'free' ? 3 : 2,
      a0 = r() * 6.283;
    p.fields = Array.from({ length: n }, (_, q) => {
      const a = a0 + q * 1.15 + 0.2 * r(),
        d = 57 + 4 * r();
      return {
        x: Math.cos(a) * d,
        z: Math.sin(a) * d,
        w: 11 + 2 * r(),
        d: 13 + 3 * r(),
        c: Math.cos(a),
        s: Math.sin(a),
        strips: 4.4, // each family has its own
        used: !!p.folk,
      };
    });
    set.places[p.id] = {
      name: p.name,
      at: [p.x, p.z],
      folk: p.folk,
      people: p.folk ? Math.round(1.6 * p.plots) + Math.floor(3 * r()) + (k === held ? 7 : 0) : 0,
      ...(p.port && { houses: p.port.houses }),
      soil: s === 'free' ? 0.95 : 0.55 + 0.35 * r(),
      woods: 1,
      herbs: s === 'wood' ? 1 : 0.6,
      fields: 4 + n * 2.5,
      room: Math.max(k === held ? 26 : 14, 2.4 * p.plots),
      forge: s === 'hold' ? 0.8 : 0.3,
    };
  });
  const lines = [],
    join = (a, b, use) => {
      const way = route(H, N, CELL, X, Z, a, b);
      lines.push({ a, b, way, use });
      return way;
    };
  const inn = [places[0]],
    rest = places.slice(1);
  while (rest.length) {
    let b = null;
    for (const p of inn) for (const q of rest) if (!b || D(p, q) < b[0]) b = [D(p, q), p, q];
    const [, p, q] = b;
    rest.splice(rest.indexOf(q), 1);
    inn.push(q);
    set.roads.push({ id: `${p.id}>${q.id}`, a: p.id, b: q.id, way: join(p, q, 0.6 + 0.3 * r()) });
  }
  set.places[set.mouth] = {
    name: pick(r, ['the coast', "the king's town", 'the open country', 'the minster', 'beyond the trees']),
    at: null,
  };
  let m = 1e9;
  for (const g of gates) {
    const p = places.reduce((a, b) => (D(b, g) < D(a, g) ? b : a)),
      d = D(p, g),
      way = join(p, g, 0.7);
    if (d < m) {
      m = d;
      set.places[set.mouth].at = [g.x, g.z];
      set.roads = set.roads.filter(q => q.id !== 'out');
      set.roads.push({ id: 'out', a: p.id, b: set.mouth, way });
    }
  }
  // what stood here when all this was fields and there was a road from one sea to the other
  const ruins = [],
    clear = (x, z, d) =>
      brook(x, z).d > d * 0.6 + 8 &&
      ashore(x, z, d + 40) &&
      places.every(p => D(p, { x, z }) > d + 85) &&
      ruins.every(p => D(p, { x, z }) > p.r + d + 90),
    wild = [
      'stones',
      'hall',
      'arches',
      'barrow',
      'gate',
      'wall',
      'tower',
      'stair',
      'ring',
      'stones',
      'barrow',
      'hall',
      'wall',
    ],
    n = first ? 9 : 4 + Math.floor(4 * r());
  for (let k = 0, g = 0; k < n && g < 120; g++) {
    const type = first ? wild[k] : pick(r, wild),
      L = pick(r, lines).way,
      q = L[Math.floor(r() * L.length)],
      along = r() < 0.5,
      x = along ? q[0] + (r() - 0.5) * 150 : X + (0.05 + 0.9 * r()) * SIZE,
      z = along ? q[1] + (r() - 0.5) * 150 : Z + (0.05 + 0.9 * r()) * SIZE,
      e = R[type];
    if (
      !clear(x, z, e) ||
      !fits('weald', x, z, e) ||
      Math.abs(raw(x + e, z) - raw(x - e, z)) > e * 0.7 ||
      Math.abs(raw(x, z + e) - raw(x, z - e)) > e * 0.7
    )
      continue;
    const o = { type, x, z, r: e, yaw: r() * 6.283, seed: r(), id: key + '/' + k };
    o.near = places.reduce((a, b) => (D(b, o) < D(a, o) ? b : a));
    o.y = mild(x, z, e * 0.8);
    ruins.push(o);
    k++;
  }
  for (const q of ruins) set.ruins[q.id] = { at: [q.x, q.z], iron: 30 };
  set.words = {
    ruins: Object.fromEntries(ruins.map(q => [q.id, WORDS[q.type]])),
    stones: [
      'Giants made it. Ask anyone.',
      'My grandmother said there were roads then with no trees on them. Think of that.',
      'We had the hearth stone from there. It has writing on the underside.',
      'Whoever they were, the wood had them.',
    ],
  };
  const pass = first
    ? Object.keys(PASSING)
    : ['outlaw', ...['pilgrim', 'pedlar', 'warden', 'north'].filter(() => r() < 0.6)];
  for (const k of pass) {
    const f = PASSING[k](r),
      id = 'x' + k;
    f.sort = k;
    f.names ??= ON;
    f.sign = Math.floor(r() * 9);
    f.regard = {};
    for (const o in folks) {
      const s = folks[o].sort,
        v =
          k === 'outlaw'
            ? s === 'hold' || s === 'warden'
              ? -0.8
              : s === 'wood'
                ? 0.1
                : -0.35
            : k === 'north'
              ? s === 'brothers'
                ? -0.8
                : -0.5
              : k === 'warden'
                ? s === 'hold'
                  ? 0.5
                  : s === 'free' || s === 'wood'
                    ? -0.35
                    : 0
                : 0.15;
      f.regard[o] = v;
      folks[o].regard[id] = v;
    }
    folks[id] = f;
  }
  set.roam = {
    box: [X, Z, SIZE],
    folks: pass.map(k => 'x' + k),
    spots: [
      ...ruins.map(q => {
        const a = Math.atan2(q.near.x - q.x, q.near.z - q.z),
          d = q.r + 6;
        return [q.x + Math.sin(a) * d, q.z + Math.cos(a) * d];
      }),
    ],
    solid: [
      ...ruins.map(q => [q.x, q.z, q.r + 4]),
      ...places.map(p => [p.x, p.z, 62]),
      ...(lake ? [[lake.x, lake.z, lake.r * 1.3 + 10]] : []),
    ],
  };
  if (held >= 0) {
    const den = hide(places[held], ruins, places, lines, key);
    if (den) {
      ruins.push(den);
      folks[ids[held]].rite = {
        home: places[held].id,
        way: den.way,
        from: 0.655,
        until: 0.885,
        walk: den.long / 1.3 / 2100,
      };
    }
  }
  // Only now, when everything is there that they go round, are the ways walked: through the glades, off the steep ground and round water.
  const others = l => around(places.filter(p => p !== l.a && p !== l.b).map(p => ({ x: p.x, z: p.z, r: 78 })), 4), // prettier-ignore
    walked = tread(lines.map(l => ({ way: l.way, keep: others(l) })), { height: raw, hard: trouble(places, ruins), rounds: 3 }); // prettier-ignore
  for (const [k, l] of lines.entries()) {
    const { way, over } = square(walked[k]);
    l.way.splice(0, 1e9, ...way);
    l.over = over; // where it crosses a brook, for whoever lays a bridge there
  }
  // And the villages on them, each house where it suited somebody.
  const lanes = [];
  for (const p of places) {
    const wet = (x, z) => Math.min(brook(x, z).d, lake ? Math.max(0, Math.hypot(x - lake.x, z - lake.z) - lake.r) : 1e9, tideless(x, z)); // prettier-ignore
    lanes.push(...township(p, lines, { height: p.port?.height ?? raw, wet }, { most: p.port?.most ?? Math.min(60, wet(p.x, p.z) - 42), small: { w: [4.9, 6.8], d: [4, 5.1], h: p.port?.high ?? [1.9, 2.4] }, ...(p.port && { keep: p.port.keep }) })); // prettier-ignore
    // the last of a road was laid anew among the houses: where that goes over a brook somebody has to lay a bridge too
    for (const l of lines)
      if (l.a === p || l.b === p) {
        const { way, over } = square(l.way);
        if (over.every(o => l.over.some(q => D(q, o) < 11))) continue;
        l.way.splice(0, 1e9, ...way);
        l.over = over;
      }
    const ways = [...lines, ...lanes].map(l => l.way),
      had = [];
    for (const [k, f] of p.fields.entries())
      had.push(
        acre(p, f, k, ways, had, (x, z, big) => wet(x, z) > big + (p.port ? 45 : 8), p.port ? 90 : 26) ?? f,
      ); // a harbour keeps them behind its houses
  }
  // along: which of the spots stand for a whole road. Strangers are met anywhere on it
  set.roam.along = {};
  for (const l of lines)
    if (l.way.length > 4) {
      set.roam.along[set.roam.spots.length] = l.way;
      set.roam.spots.push(l.way[l.way.length >> 1]);
    }
  const COMPASS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'],
    where = (a, b) => COMPASS[Math.round(Math.atan2(b.z - a.z, b.x - a.x) / 0.7854 + 8) % 8],
    ago = d => (d < 350 ? 'a short walk' : d < 1000 ? 'half a morning' : 'a long day');
  const den = ruins.find(q => q.hidden),
    HILL = [
      "The hill is not on anybody's way.",
      'We go when it is dark. You could go when it is dark.',
      'You have heard it, then. The singing. It is easier to hear from below.',
      'It has never hurt one of us.',
    ],
    TALE = n => [
      `I would not be in the wood by ${n} after dark. We found one shoe.`,
      `They are good neighbours, at ${n}. They never ask for help. They never ask where anybody went, either.`,
      `My sister heard singing under the ground, past ${n}. She does not talk about it now.`,
      `There is something in the trees by ${n} that walks on its hands.`,
    ];
  set.near = (w, p, h) => {
    const a = places.find(q => q.id === p.home);
    if (!a) return null;
    if (den && h(14, 5) < 0.4)
      return folks[p.folk]?.sort === 'cult'
        ? HILL[Math.floor(h(15, 1) * 4)]
        : TALE(den.near.name)[Math.floor(h(15, 1) * 4)];
    if (h(11, 2) < 0.5 && ruins.length) {
      const q = ruins[Math.floor(h(12, 3) * ruins.length)];
      return `${cap(set.words.ruins[q.id])}? ${cap(ago(D(a, q)))} to the ${where(a, q)}. ${['Go by day.', 'You will hear it before you see it. The birds stop.', 'My brother says there is a floor under the leaves with a face on it.', 'Leave something. Anything will do.'][Math.floor(h(13, 1) * 4)]}`;
    }
    const q = places[Math.floor(h(12, 3) * places.length)];
    if (q === a) return null;
    const f = w.s.places[q.id].folk;
    return f
      ? `${q.name} is ${ago(D(a, q))} to the ${where(a, q)}. That is ${w.def(f).name}.`
      : `Nobody is left at ${q.name}. The birches are in the houses.`;
  };
  const o = { i, j, key, X, Z, set, places, ruins, lines, lanes, folks };
  cache.set(key, o);
  return o;
}
const ours = new Map(),
  mine = (i, j) => {
    const k = i + ',' + j;
    let v = ours.get(k);
    if (v === undefined) {
      if (ours.size > 4000) ours.clear();
      ours.set(k, (v = holds('weald', i * SIZE, j * SIZE, SIZE)));
    }
    return v;
  };
export { mine, gateX, gateZ };
// ------------------------------------------------------------------ marshes
// Where water comes down to level ground and finds no way out, a fen: a deep pool or two, shallows between hummocks, and wet ground all round.
// At most one to a shire. It is looked for last, clear of everything people have made, so nothing else in the shire has moved because of it.
// { id, x, z, y: its level, r, wide, long, c, s, pools: [{ x, z, r, deep }] }
const fens = new Map();
export function fenOf(i, j) {
  const key = i + ',' + j;
  let f = fens.get(key);
  if (f !== undefined) return f;
  if (fens.size > 2000) fens.clear();
  f = null;
  const a = i - I0,
    b = j - J0,
    h = q => hash(a * 13 + q, b, 341),
    was = { ...B };
  if (mine(i, j) && (h(0) < 0.62 || (a === 0 && b <= 1))) {
    const o = shire(i, j),
      r = 44 + 30 * h(1),
      lake = mereOf(i, j),
      t = h(2) * 3.14,
      wide = 0.78 + 0.5 * h(3);
    let best = 6;
    for (let k = 0; k < 150; k++) {
      const x = (i + 0.08 + 0.84 * hash(a * 151 + k, b, 342)) * SIZE,
        z = (j + 0.08 + 0.84 * hash(a, b * 151 + k, 343)) * SIZE,
        w = stream(x, z).d;
      // water has to come from somewhere, but a brook that ran straight through would drain it
      if (w < r * 1.25 + 14 || w > 128) continue;
      const free = r * 1.35;
      if (lake && Math.hypot(lake.x - x, lake.z - z) < lake.r * 1.7 + free + 60) continue;
      if (o.places.some(p => D(p, { x, z }) < free + 190)) continue;
      if (o.ruins.some(q => D(q, { x, z }) < free + q.r * 1.6 + 26)) continue;
      if (
        tideless(x, z) < 350 + free ||
        !fits('weald', x, z, free + 90) ||
        where.taken?.(x, z, free) ||
        where.crossed?.(x, z, free + 24)
      )
        continue;
      let y = 0,
        low = 1e9,
        high = -1e9;
      for (let q = 0; q < 12; q++) {
        const e = raw(x + Math.cos(q * 0.5236) * (r + 30), z + Math.sin(q * 0.5236) * (r + 30));
        y += e / 12;
        low = Math.min(low, e);
        high = Math.max(high, e);
      }
      const v = high - low + 0.25 * Math.max(0, y - raw(x, z)) * -1;
      if (v >= best) continue;
      const way = l => l.some(q => Math.hypot(q[0] - x, q[1] - z) < free + 62);
      if (o.lines.some(l => way(l.way)) || o.ruins.some(q => q.way && way(q.way))) continue;
      best = v;
      f = { x, z, y: Math.min(y, low + 1.2) - 0.8 };
    }
    if (f) {
      const pools = [0, 1].map(q => {
        const e = h(5 + q) * 6.283,
          g = q ? r * 0.52 : r * 0.2;
        return { x: f.x + Math.cos(e) * g, z: f.z + Math.sin(e) * g, r: q ? 6 + 4 * h(8) : 12 + 4 * h(9), deep: q ? 0.95 : 1.9 }; // prettier-ignore
      });
      f = { id: 'fen ' + key, ...f, r, wide, long: 1 / wide, c: Math.cos(t), s: Math.sin(t), pools };
    }
  }
  Object.assign(B, was);
  fens.set(key, f);
  return f;
}
// And perhaps a small wet hollow inside the bend of a road. Carts go round it; whoever is on foot goes straight through, and
// has laid planks over the wettest of it. Like a fen, and with `short`: [the way through], and `from`, `to`: where it leaves the road and comes back.
const bogs = new Map();
export function bogOf(i, j) {
  const key = i + ',' + j;
  let f = bogs.get(key);
  if (f !== undefined) return f;
  if (bogs.size > 2000) bogs.clear();
  const was = { ...B };
  f = mine(i, j) ? bog(i, j, key) : null;
  Object.assign(B, was);
  bogs.set(key, f);
  return f;
}
function bog(i, j, key) {
  const o = shire(i, j),
    big = fenOf(i, j),
    lake = mereOf(i, j),
    bends = [];
  for (const { way } of o.lines) {
    const far = [0];
    for (let k = 1; k < way.length; k++)
      far.push(far[k - 1] + Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]));
    for (let a = 1; a < way.length - 1; a++)
      for (let b = a + 2; b < way.length - 1 && far[b] - far[a] < 380; b++) {
        const [A, C] = [way[a], way[b]],
          c = Math.hypot(C[0] - A[0], C[1] - A[1]),
          saves = (far[b] - far[a]) / c - 1,
          v = saves / Math.sqrt(c);
        if (c >= 56 && saves >= 0.07) bends.push({ way, a, b, A, C, c, v });
      }
  }
  // the best bend first: whether a hollow fits there takes long to find out
  let best = null;
  for (const { way, a, b, A, C, c } of bends.sort((p, q) => q.v - p.v)) {
    const u = 0.42 + 0.16 * hash(a, b, 1351),
      x = A[0] + (C[0] - A[0]) * u,
      z = A[1] + (C[1] - A[1]) * u,
      off = Math.min(...way.slice(a, b).map((q, n) => gap(q, way[a + n + 1], x, z))),
      r = Math.min(17, 0.24 * c, off - 9); // and the road stays on firm ground
    if (r < 10 || stream(x, z).d < r + 20) continue;
    let brook = false;
    for (let t = 0; t <= c && !brook; t += 9)
      brook = stream(A[0] + ((C[0] - A[0]) * t) / c, A[1] + ((C[1] - A[1]) * t) / c).d < 13;
    if (brook) continue;
    if (o.lines.some(l => l.way !== way && l.way.some(q => Math.hypot(q[0] - x, q[1] - z) < r + 34)))
      continue;
    if (big && D(big, { x, z }) < 1.35 * big.r + 130) continue;
    if (o.places.some(p => D(p, { x, z }) < 110 + c / 2)) continue;
    if (o.ruins.some(q => D(q, { x, z }) < q.r * 1.6 + c / 2 + 10)) continue;
    if (lake && Math.hypot(lake.x - x, lake.z - z) < lake.r * 1.7 + c) continue;
    if (
      tideless(x, z) < 350 + c ||
      !fits('weald', x, z, c) ||
      where.taken?.(x, z, c / 2) ||
      where.crossed?.(x, z, r)
    )
      continue;
    let low = 1e9,
      high = -1e9;
    for (let q = 0; q < 8; q++) {
      const e = raw(x + Math.cos(q * 0.785) * (r + 9), z + Math.sin(q * 0.785) * (r + 9));
      low = Math.min(low, e);
      high = Math.max(high, e);
    }
    if (high - low > 2.4) continue;
    best = { x, z, r, y: low - 0.15, A, C, c };
    break;
  }
  if (!best) return null;
  const { x, z, r, y, A, C, c } = best,
    [ux, uz] = [(C[0] - A[0]) / c, (C[1] - A[1]) / c],
    side = hash(i, j, 1352) < 0.5 ? 1 : -1,
    n = Math.ceil(c / 5),
    short = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n,
      s = Math.sin(t * Math.PI) * 3.5 * noise((t * c) / 24, i * 7 + j, 1353);
    short.push([A[0] + ux * c * t - uz * s, A[1] + uz * c * t + ux * s]);
  }
  return {
    id: 'bog ' + key, x, z, y, r, wide: 1.12, long: 1 / 1.12, c: ux, s: uz, short, from: A, to: C,
    pools: [{ x: x - uz * side * r * 0.5, z: z + ux * side * r * 0.5, r: 4.2, deep: 0.6 }],
  }; // prettier-ignore
}
// How far the water of the fens stands above the level they were made for, in metres. Whoever has a year sets it (`high` in base/foliage.js).
export const tide = { y: 0 };
export const F = { f: null, e: 1e9 }; // the fen that has a say at a place, and how far out from its middle that is: at its own r it ends
let fi = NaN,
  fj = NaN,
  lately = [];
const reaches = (f, x, z) => (x - f.x) ** 2 + (z - f.z) ** 2 <= (1.35 * f.r + 70) ** 2;
export function fen(x, z) {
  const i = Math.floor(x / SIZE),
    j = Math.floor(z / SIZE);
  if (i !== fi || j !== fj) {
    lately = [fenOf(i, j), bogOf(i, j)].filter(Boolean);
    fi = i;
    fj = j;
  }
  F.f = null;
  F.e = 1e9;
  const f = lately.find(f => reaches(f, x, z));
  if (!f) return F;
  const dx = x - f.x,
    dz = z - f.z;
  const e = Math.hypot((dx * f.c + dz * f.s) * f.wide, (dz * f.c - dx * f.s) * f.long);
  F.e = e + smooth(0, f.r * 0.5, e) * Math.min(1, f.r / 44) * (9 * noise(x / 27, z / 27, 344) + 3 * noise(x / 9, z / 9, 345)); // prettier-ignore
  F.f = f;
  return F;
}
export const fensNear = (x, z, d) => {
  const l = [];
  for (let i = Math.floor((x - d) / SIZE); i <= Math.floor((x + d) / SIZE); i++)
    for (let j = Math.floor((z - d) / SIZE); j <= Math.floor((z + d) / SIZE); j++) {
      for (const f of [fenOf(i, j), bogOf(i, j)]) if (f && Math.hypot(f.x - x, f.z - z) < d + f.r) l.push(f);
    }
  return l;
};
// ------------------------------------------------------------------ worked woods
// Near a village, a wood that is cut over and over for poles, a third of it at a time: one part cut this winter and full of light and flowers, one
// half grown, one ready to cut. A low bank with a ditch outside it keeps cattle off the young shoots, and one gap lets a cart in. Like a fen
// it is looked for last and nothing makes way for it. { id, x, z, r, turn, gate: which way the gap looks, of: the village }
const copses = new Map(),
  NOBODY = [];
export function copsesOf(i, j) {
  const key = i + ',' + j;
  let l = copses.get(key);
  if (l) return l;
  if (copses.size > 2000) copses.clear();
  if (!mine(i, j)) {
    copses.set(key, NOBODY);
    return NOBODY;
  }
  l = [];
  const o = shire(i, j),
    was = { ...B },
    f = fenOf(i, j),
    wet = bogOf(i, j),
    lake = mereOf(i, j);
  o.places.forEach((p, n) => {
    if (!p.folk) return;
    const h = (k, q) => hash((i - I0) * 13 + n, (j - J0) * 61 + k, 350 + q),
      r = 34 + 14 * h(0, 0),
      all = r + 9;
    for (let k = 1; k < 60; k++) {
      const a = h(k, 1) * 6.283,
        d = 118 + 170 * h(k, 2),
        x = p.x + Math.cos(a) * d,
        z = p.z + Math.sin(a) * d;
      if (Math.min(x - o.X, z - o.Z, o.X + SIZE - x, o.Z + SIZE - z) < all + 8) continue;
      if (stream(x, z).d < all + 14) continue;
      // from far off that is only a guess: ask all round it too
      if ([0, 1, 2, 3, 4, 5, 6, 7].some(q => stream(x + Math.cos(q * 0.785) * r, z + Math.sin(q * 0.785) * r).d < 17)) continue; // prettier-ignore
      if (lake && Math.hypot(lake.x - x, lake.z - z) < lake.r * 1.7 + all) continue;
      if ([f, wet].some(o => o && Math.hypot(o.x - x, o.z - z) < o.r * 1.4 + all + 10)) continue;
      if (l.some(c => Math.hypot(c.x - x, c.z - z) < c.r + all + 40)) continue;
      if (o.places.some(q => D(q, { x, z }) < all + 60)) continue;
      if (p.fields.some(q => Math.hypot(p.x + q.x - x, p.z + q.z - z) < all + Math.hypot(q.w, q.d))) continue;
      if (o.ruins.some(q => D(q, { x, z }) < all + q.r * 1.6 + 26)) continue;
      if (
        tideless(x, z) < 350 + all ||
        !fits('weald', x, z, all + 60) ||
        where.taken?.(x, z, all) ||
        where.crossed?.(x, z, all)
      )
        continue;
      const way = w => w.some((q, m) => m && gap(w[m - 1], q, x, z) < all + 9);
      if (o.lines.some(q => way(q.way)) || o.ruins.some(q => q.way && way(q.way))) continue;
      const y = [0, 1, 2, 3, 4, 5].map(q => raw(x + Math.cos(q * 1.047) * r, z + Math.sin(q * 1.047) * r));
      if (Math.max(...y) - Math.min(...y) > 11) continue;
      l.push({ id: `copse ${key}:${n}`, x, z, r, turn: h(0, 3) * 6.283, gate: a + 3.1416, of: p.id });
      break;
    }
  });
  Object.assign(B, was);
  copses.set(key, l);
  return l;
}
const gap = (a, b, x, z) => {
  const u = b[0] - a[0],
    v = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1)));
  return Math.hypot(a[0] + u * t - x, a[1] + v * t - z);
};
// c: the worked wood that has a say here, e: how far out from its middle (its bank stands at its own r), part: 0 just cut, 1 half grown, 2 ready,
// open: 0..1, how much of a gap there is in the bank in this direction
export const C = { c: null, e: 1e9, part: 0, open: 0 };
let ki = NaN,
  kj = NaN,
  those = NOBODY;
export function copse(x, z) {
  const i = Math.floor(x / SIZE),
    j = Math.floor(z / SIZE);
  if (i !== ki || j !== kj) {
    those = copsesOf(i, j);
    ki = i;
    kj = j;
  }
  C.c = null;
  C.e = 1e9;
  for (const c of those) {
    const dx = x - c.x,
      dz = z - c.z,
      q = c.r + 14;
    if (dx * dx + dz * dz > q * q) continue;
    const a = Math.atan2(dz, dx),
      d = Math.hypot(dx, dz),
      off = a - c.gate - 6.28318 * Math.round((a - c.gate) / 6.28318);
    C.c = c;
    C.e = d + 3.2 * Math.sin(a * 2 + c.turn) + 1.6 * Math.sin(a * 5 + 3 * c.turn);
    C.part = Math.floor((((a + c.turn) / 6.28318 + 8) % 1) * 3);
    C.open = smooth(3.4, 1.8, Math.abs(off) * d);
    return C;
  }
  return C;
}
export const copsesNear = (x, z, d) => {
  const l = [];
  for (let i = Math.floor((x - d) / SIZE); i <= Math.floor((x + d) / SIZE); i++)
    for (let j = Math.floor((z - d) / SIZE); j <= Math.floor((z + d) / SIZE); j++)
      for (const c of copsesOf(i, j)) if (Math.hypot(c.x - x, c.z - z) < d + c.r) l.push(c);
  return l;
};
export const shiresNear = (x, z, d) => {
  const l = [];
  for (let i = Math.floor((x - d) / SIZE); i <= Math.floor((x + d) / SIZE); i++)
    for (let j = Math.floor((z - d) / SIZE); j <= Math.floor((z + d) / SIZE); j++)
      if (mine(i, j)) l.push(shire(i, j));
  return l;
};
