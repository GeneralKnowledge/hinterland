// Household work on the homesteads: the washing days of a place, the mornings on which a house makes cheese, and butter, spinning and the cheeses on
// the shelf in between. days.js asks morning() once and chore() whenever somebody has nothing better to do; both are written like the days there.
// What can be seen of it at an hour (the linen on the line, the milk in the vat, the wheels on the shelf) is seen(), drawn by house() and dairyAt().
// How much milk and cheese there really is: dairy.js. The things themselves, and how they are held: base/housework.js.
import { washplace, line, dairy, churn, block, sheet, AT, SHELF } from 'base/housework.js';
import { Mason } from 'base/blocks.js';
import { rough } from 'base/handmade.js';
import { put } from 'base/goods.js';
import { hash } from 'base/random.js';
import { turn } from '../steading.js';
import { sample, water } from '../map.js';
import { way as dry } from '../offland.js';
import { spots, stand, way } from './spots.js';
import { milk, RIPE } from './dairy.js';

const { floor, min, max, sin, cos, hypot } = Math,
  GRASS = 7, // pieces laid out on the grass when the line is full
  FAR = 105; // as far as anybody carries washing to running water
export const washes = (o, date, winter) => (date + o.k) % (winter ? 6 : 3) === 0;

// Where they beat and rinse it, if there is water near: { at: the block there, l: the way from the wash place }, or null.
const known = new WeakMap();
export function brook(o) {
  if (known.has(o)) return known.get(o);
  let found = null;
  const { washing } = spots(o);
  for (let r = 30; washing && !found && r < FAR; r += 4)
    for (let i = 0; i < 40 && !found; i++) {
      const a = i * 0.157 + o.k,
        [ux, uz] = [cos(a), sin(a)],
        at = q => [o.x + ux * q, o.z + uz * q],
        wet = q => water(...at(q)) - sample(...at(q));
      if (wet(r) < 0.05) continue;
      let q = r;
      while (q > r - 6 && wet(q) > -0.12) q -= 0.25;
      if (q <= r - 6 || o.plots.some(p => hypot(p.mx - at(q)[0], p.mz - at(q)[1]) < 12)) continue;
      const b = [...at(q - 0.5), Math.atan2(-ux, -uz)], // looking at the water
        l = way(o, stand(washing, [0, -2.1]), stand(b, [0, 0.62]));
      if (l.every((p, j) => water(...p) < sample(...p) && (!j || dry(l[j - 1], p)))) found = { at: b, l };
    }
  known.set(o, found);
  return found;
}

// ------------------------------------------------------------------ what they do. P: the Place in days.js; s: one of its people
const note = P => (P.house ??= { cloths: [], vat: [], press: null, wash: false });
// To a station of something, in through its front, or by one of the gaps beside the trough when it is on the far side.
function inside(P, s, at, p, stay, o) {
  const to = stand(at, p),
    l = way(P.o, s.at, stand(at, [s.gap ?? 0, -2.1])),
    far = s.gap;
  if (far) l.push(stand(at, [far, -1]).slice(0, 2), stand(at, [far, 1.25]).slice(0, 2));
  l.push(to.slice(0, 2));
  P.to(s, to, stay, { ...o, l });
  s.gap = 0;
}
// From one station to the next of the same thing
const round = (P, s, at, l, stay, o) =>
  P.to(s, stand(at, l.at(-1)), stay, { ...o, l: [s.at, ...l.map(p => stand(at, p).slice(0, 2))] });

function* wash(P, s) {
  P.for(s, 'washes', 'dirty');
  const { washing, linen } = P.at,
    H = note(P),
    A = AT.washplace,
    dirty = { carry: 'washing' };
  H.wash = true;
  inside(P, s, washing, A.soak, 0.016, { ...dirty, act: 'stir', use: 'tub' });
  yield;
  // whichever board is free first, so that two are across from each other before anybody is alone
  const n = [0, 1, 2, 3].sort((a, b) => (P.busy['rub' + a] ?? 0) - (P.busy['rub' + b] ?? 0) || a - b)[0],
    front = n % 2 === 1,
    gap = A.rub[n][0] < 0 ? -1.5 : 1.5;
  round(P, s, washing, front ? [[-1.5, 1.1], [-1.5, -1.1], A.rub[n]] : [[-1.5, 1.1], [A.rub[n][0], 1.1], A.rub[n]], 0.045 + 0.02 * s.r(601), { ...dirty, act: 'rub', use: 'rub' + n }); // prettier-ignore
  yield;
  // a word with whoever is across the water
  P.to(s, stand(washing, A.rub[n]), 0.008, { act: s.r(602) < 0.5 ? 'idle-talking' : 'idle-listening', l: [s.at, s.at] }); // prettier-ignore
  yield;
  const b = brook(P.o),
    out = front ? [A.rub[n][0], -1.4] : [gap, 1.1];
  if (b && !P.winter) {
    const l = [
      s.at,
      stand(washing, out).slice(0, 2),
      ...(front ? [] : [stand(washing, [gap, -1.2]).slice(0, 2)]),
      ...b.l.slice(1),
    ];
    const side = (P.brook = (P.brook ?? 0) + 1) % 2 ? -0.5 : 0.5,
      to = stand(b.at, [side, 0.6]);
    l[l.length - 1] = to.slice(0, 2);
    P.to(s, to, 0.04, { ...dirty, act: 'beat', l, use: 'brook' + side });
    yield;
    P.to(s, to, 0.012, { act: 'wring', l: [s.at, s.at] });
    yield;
    if (s.t > 0.26) {
      // nobody walks home for a piece of bread
      P.to(s, to, 0.014, { act: 'munch', l: [s.at, s.at] });
      yield;
    }
    P.to(s, stand(washing, [0, -2.1]), 0, { ...dirty, l: [s.at, ...b.l.slice(1, -1).reverse()].concat([stand(washing, [0, -2.1]).slice(0, 2)]) }); // prettier-ignore
  } else {
    const q = A.beat[+front];
    round(P, s, washing, front ? [out, [2.15, -1.3], q] : [[A.rub[n][0], 1.1], [2.15, 1.1], q], 0.03, { ...dirty, act: 'beat', use: 'block' + +front }); // prettier-ignore
    yield;
    P.to(s, stand(washing, q), 0.012, { act: 'wring', l: [s.at, s.at] });
    yield;
    round(
      P,
      s,
      washing,
      front
        ? [[2.15, -1.6]]
        : [
            [2.15, 1.1],
            [1.5, 1.1],
            [1.5, -1.6],
          ],
      0,
      dirty,
    );
  }
  yield;
  if (!linen) return;
  const many = 3 + floor(3 * s.r(603));
  for (let i = 0; i < many; i++) {
    const k = H.cloths.length;
    if (k >= AT.line.n + GRASS) break;
    const on = k < AT.line.n,
      c = { k, by: s.who.id, up: 0, down: 0.7 };
    H.cloths.push(c);
    P.to(s, stand(linen, on ? AT.line.at(k) : AT.line.grass(k - AT.line.n)), 0.0033, { act: on ? 'hang' : 'pick-up', carry: i ? undefined : 'washing' }); // prettier-ignore
    c.up = s.t;
    yield;
  }
  s.washed = true;
}
// In the afternoon it is dry, and whoever hung it up takes it home.
function* fold(P, s) {
  P.for(s, 'washes', 'dirty');
  const mine = note(P).cloths.filter(c => c.by === s.who.id);
  s.washed = false;
  for (const c of mine) {
    const on = c.k < AT.line.n;
    P.to(s, stand(P.at.linen, on ? AT.line.at(c.k) : AT.line.grass(c.k - AT.line.n)), 0.0022, {
      act: on ? 'tie' : 'pick-up',
    });
    c.down = s.t - 0.0008;
    yield;
  }
  P.to(s, s.home.door, 0.008, { carry: 'washing', in: true });
  yield;
}
function* cheese(P, s) {
  P.for(s, 'dairy', 'milk');
  const { dairy } = P.at,
    H = note(P),
    A = AT.dairy;
  P.to(s, s.home.wash, 0.004, { act: 'pick-up' });
  yield;
  inside(P, s, dairy, A.stir, 0.006, { act: 'pour', carry: 'buckets', use: 'vat' });
  const v = { from: s.t, curd: 0, until: 0 };
  H.vat.push(v);
  P.busy.vat = s.t + 0.082;
  // it is warmed and stirred until it sets, then cut, and stirred again
  P.to(s, stand(dairy, A.stir), 0.045, { act: 'stir', l: [s.at, s.at] });
  v.curd = s.t;
  P.to(s, stand(dairy, A.stir), 0.03, { act: 'ladle', l: [s.at, s.at] });
  v.until = s.t;
  yield;
  round(P, s, dairy, [[-1.15, -1.3], [A.press[0], -1.3], A.press], 0.016, { act: 'press', use: 'press' }); // prettier-ignore
  H.press = min(H.press ?? 9, s.t);
  yield;
  yield* turned(P, s);
}
// Every day each wheel is turned over and rubbed with salt.
function* turned(P, s) {
  P.for(s, 'dairy', 'milk');
  const { dairy } = P.at,
    H = note(P);
  (H.salted ??= {})[s.h.i] = true;
  if (!s.h.cheese?.some(d => d < P.date && P.date - d < RIPE)) return;
  inside(P, s, dairy, AT.dairy.salt, 0.022, { act: 'salt', use: 'salt' });
  yield;
  P.to(s, stand(dairy, AT.dairy.take), 0.002, { carry: 'cheese', act: 'pick-up' });
  yield;
}
// Once, after the water has been fetched. true if there was something.
export function* morning(P, s) {
  const { at, date, o } = P,
    day = at.washing && washes(o, date, P.winter),
    maker = !day ? min(1, s.grown - 1) : s.grown > 2 ? 2 : 0;
  if (at.dairy && s.h.cheese?.includes(date) && s.k === maker) yield* cheese(P, s);
  else if (day && s.k === min(1, s.grown - 1) && !(s.h.i % 2 && P.winter)) yield* wash(P, s);
}
export function* chore(P, s) {
  const { at, date } = P,
    { h } = s,
    H = note(P),
    n = s.l.length;
  if (s.washed && s.t > 0.47) {
    yield* fold(P, s);
    return true;
  }
  if (at.dairy && !H.salted?.[h.i] && h.cheese?.some(d => d < date && date - d < RIPE)) {
    yield* turned(P, s);
    return true;
  }
  if (milk(P.o, h, date) > 1 && !H['butter' + h.i]) {
    H['butter' + h.i] = true;
    P.for(s, 'dairy', 'milk');
    P.to(s, s.home.churn, 0.035, { act: 'churn' });
    yield;
    return true;
  }
  // mostly the women, and whoever is too old for the fields; where somebody spins already, another comes to stand with them
  if (s.r(610 + n) < (s.who.sex ? 0.7 : s.age > 62 ? 0.3 : 0.05)) {
    const near = H.spins && H.spins.until > s.t + 0.012 && H.spins,
      [x, z, a] = near?.at ?? s.home.yard,
      e = near ? 1.3 : 0,
      p = near ? [x + e * cos(a + 0.4), z - e * sin(a + 0.4), a + 0.9] : [x, z, a];
    P.for(s, 'spins', 'wool');
    P.to(s, p, 0.026, { act: 'spin', carry: 'spin' });
    if (!near) H.spins = { at: p, until: s.t };
    yield;
    return true;
  }
  return false;
}

// ------------------------------------------------------------------ what can be seen of it
// The state of it at an hour, small enough to be compared: { sign, cloths: [which], wash, vat, press, wheels }.
export function seen(place, o, homes, date, part) {
  const H = place.house ?? { cloths: [], vat: [] },
    cloths = H.cloths.filter(c => c.up <= part && part < c.down).map(c => c.k),
    v = H.vat.find(q => part >= q.from && part < q.until),
    vat = v ? (part < v.curd ? 1 : 2) : 0,
    all = homes.flatMap(h => h.cheese ?? []),
    press = H.press <= part || (all.includes(date - 1) && !(v || H.vat.some(q => q.until <= part))),
    wheels = all.filter(d => d < date - 1).sort((a, b) => a - b).slice(-SHELF).map(d => (date - d) / RIPE), // prettier-ignore
    wash = !!H.wash && part < 0.45;
  return {
    cloths,
    vat,
    press,
    wheels,
    wash,
    date,
    hang: `${cloths}/${+wash}`,
    milk: `${date} ${vat}${+press} ${wheels.length}`,
  };
}
const place = (o, at) => {
    const y = sample(o.x, o.z);
    return [
      (x, z) => sample(...turn({ x: at[0], z: at[1], yaw: at[2] }, x, z)) - y,
      sample(at[0], at[1]) - y,
    ];
  },
  build = (seed, f) => {
    const b = new Mason(seed);
    rough(b, seed, f, 0.03);
    return b;
  };
// The wash place, the line, and the churns by the doors.
export function linen(o, homes, S) {
  const s = spots(o),
    at = (b, p) => put(b, p[0] - o.x, 0, p[1] - o.z, p[2]);
  return build(hash(o.k, 7, 1977), b => {
    if (s.washing) {
      const [g, y] = place(o, s.washing);
      washplace(up(at(b, s.washing), y), hash(o.k, 8, 1977), { g: (x, z) => g(x, z) - y, busy: S.wash });
      const r = brook(o);
      if (r) {
        const [, y] = place(o, r.at);
        for (const x of [-0.5, 0.5]) block(put(at(b, r.at), x, y, 0), S.wash, o.k + x);
      }
    }
    if (s.linen) {
      const [g, y] = place(o, s.linen),
        l = up(at(b, s.linen), y),
        n = floor(S.date / 3) * 31 + o.k;
      line(l, hash(o.k, 9, 1977), {
        g: (x, z) => g(x, z) - y,
        has: S.cloths.filter(k => k < AT.line.n),
        which: n,
      });
      for (const k of S.cloths)
        if (k >= AT.line.n) {
          const [x, z] = AT.line.grass(k - AT.line.n);
          sheet(put(l, x, g(x, z - 0.55) - y, z - 0.55), n + k);
        }
    }
    for (const h of homes) {
      const p = s.plots[h.i];
      if (h.built < 1 || !milk(o, h, S.date + 0.5)) continue;
      const q = turn({ x: p.churn[0], z: p.churn[1], yaw: p.churn[2] }, 0, -0.44);
      churn(put(b, q[0] - o.x, place(o, q)[1], q[1] - o.z), hash(o.k, h.i, 1978));
    }
  });
}
export function milkhouse(o, S) {
  const { dairy: d } = spots(o),
    [g, y] = place(o, d);
  return build(hash(o.k, 10, 1977), b =>
    dairy(put(b, d[0] - o.x, y, d[1] - o.z, d[2]), hash(o.k, 11, 1977), { g: (x, z) => g(x, z) - y, ...S }),
  );
}
const up = (b, y) => put(b, 0, y, 0);
