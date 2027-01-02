// The harbour's day, which is not the sun's but the tide's. Boats can only leave and come home while there is water over the mud: they go out just after
// high water, are carried off by the ebb, and come back with the next flood, by night if need be. While the sea is away their keels lie in the mud, the
// people who own no boat walk out over the sand after it with baskets, and turn round when it turns. Where everybody is follows from the date alone.
import { hash, lerp, smooth } from 'base/random.js';
import { HAVEN, MEAN, level, turn, shore } from '../coast.js';

const { hypot, floor, min, max, sin, cos, atan2, PI } = Math,
  SECS = 2100, // in a day
  WALK = 1.25,
  SAIL = 2.4, // metres a second
  Q = HAVEN.quay;
export const BOATS = 8,
  GLEANERS = 8,
  SALTERS = 3;
// Where each boat lies: five along the quay, the others drawn up on the sand inside the long mole. yaw: its bow looks to (-sin, -cos).
export const BERTHS = Array.from(
  { length: BOATS },
  (_, k) =>
  k < 5
    ? { x: Q.x - 3.6, z: Q.from + 13 + k * 20.5 + 4 * hash(k, 1, 2940), yaw: hash(k, 2, 2940) < 0.5 ? 0 : PI, side: 1 }
    : { x: Q.x - 7.5 - 3 * hash(k, 3, 2940), z: 2958 + (k - 5) * 17 + 4 * hash(k, 1, 2940), yaw: -PI / 2 + 0.5 * (hash(k, 4, 2940) - 0.5), side: hash(k, 5, 2940) < 0.5 ? 1 : -1 }, // prettier-ignore
);
const D = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
const MOUTH = [-5101, 2903];
// The way from its berth to where it fishes, in steps of a few metres.
const ways = new Map();
function way(k, n) {
  const key = `${k},${n}`;
  let w = ways.get(key);
  if (w) return w;
  const b = BERTHS[k],
    h = q => hash(k * 31 + q, n, 2941),
    far = [-5420 - 420 * h(1), 2900 + 900 * (h(2) - 0.5)],
    P = [
      [b.x, b.z],
      k < 5 ? [b.x - 9, b.z + 12 * (b.yaw ? 1 : -1)] : [b.x - 16, b.z - 6],
      [-5010, 2880 + 5 * k],
      [-5062, 2892 + 2 * k],
      MOUTH,
      [-5190, 2904 + 40 * (h(3) - 0.5)],
      far,
    ],
    l = [];
  let run = 0;
  for (let i = 0; i < P.length - 1; i++) {
    // one bend into the next
    const [a, p, q, c] = [P[max(0, i - 1)], P[i], P[i + 1], P[min(P.length - 1, i + 2)]],
      m = max(2, Math.round(hypot(q[0] - p[0], q[1] - p[1]) / 5));
    for (let j = i ? 1 : 0; j <= m; j++) {
      const t = j / m,
        at = d => 0.5 * (2 * p[d] + (q[d] - a[d]) * t + (2 * a[d] - 5 * p[d] + 4 * q[d] - c[d]) * t * t + (3 * p[d] - a[d] - 3 * q[d] + c[d]) * t ** 3), // prettier-ignore
        o = { x: at(0), z: at(1) };
      if (l.length) run += hypot(o.x - l.at(-1).x, o.z - l.at(-1).z);
      l.push({ ...o, s: run });
    }
  }
  w = { l, long: run };
  if (ways.size > 200) ways.clear();
  ways.set(key, w);
  return w;
}
function along({ l, long }, s) {
  s = max(0, min(long, s));
  let a = 0,
    b = l.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (l[m].s > s) b = m;
    else a = m;
  }
  const t = (s - l[a].s) / (l[b].s - l[a].s || 1);
  return [lerp(l[a].x, l[b].x, t), lerp(l[a].z, l[b].z, t)];
}
const turned = (a, b, t) => a + t * (b - a - 2 * PI * Math.round((b - a) / (2 * PI)));

// The trip a boat is on, was last on, or will go on next: { off: when it casts off, home: when it is tied up again, n }. after: which one from now.
export function trip(k, date, stay = null) {
  let h = turn(date - 0.62, true);
  for (let i = 0; i < 9; i++) {
    const n = Math.round(h.date / 0.5714),
      part = h.date - floor(h.date),
      off = h.date + 0.008 + 0.028 * hash(k, n, 2942),
      next = turn(h.date + 0.1, true),
      home = next.date - 0.045 + 0.05 * hash(k, n, 2943);
    if ((part < 0.46 || part > 0.985) && hash(k, n, 2944) < 0.86 && stay?.(k, n) !== true && home > date)
      return { off, home, n };
    h = next;
  }
  return null;
}
// Where a boat is: { x, z, yaw, out: 0 tied up, 1 at sea, sails: whether its sail is up, trip }.
export function boat(k, date, stay) {
  const t = trip(k, date, stay),
    b = BERTHS[k];
  if (!t || date < t.off) return { ...b, out: 0, sails: false, trip: t };
  const w = way(k, t.n),
    there = (date - t.off) * SECS * SAIL,
    back = (t.home - date) * SECS * SAIL,
    s = min(there, back, w.long),
    [x, z] = along(w, s),
    homeward = back < there;
  if (s >= w.long) {
    // it lies to its nets, and drifts a little
    const a = (date - t.off) * SECS * 0.013 + k,
      e = smooth(0, 60, min(there, back) - w.long);
    return { x: x + 16 * sin(a) * e, z: z + 16 * (cos(a * 0.8) - 1) * e, yaw: 1.1 + 0.3 * sin(a * 0.7) + k, out: 1, sails: false, nets: true, trip: t }; // prettier-ignore
  }
  const p = along(w, s - 5),
    q = along(w, s + 5),
    d = homeward ? [p[0] - q[0], p[1] - q[1]] : [q[0] - p[0], q[1] - p[1]];
  let yaw = atan2(-d[0], -d[1]);
  yaw = turned(b.yaw, yaw, smooth(1, 16, s));
  return { x, z, yaw, out: 1, sails: s > 60, nets: false, trip: t };
}

// ------------------------------------------------------------------ the people
// Places along the quay: before the huts, at the tables, and where the road into the town begins.
export const HUT = i => [Q.x + 19.6, Q.from + 9 + (i % 7) * 7.6 + 0.8],
  TOWN = [-4908, 2893],
  BEACH = [-4912, 3000];
const by = (k, i) => {
  // on the quay beside a boat, or on the sand beside it, and not both of them on the same stone
  const b = BERTHS[k];
  return k < 5 ? [Q.x - 0.2, b.z + 0.5 - 1.2 * i] : [b.x + 5.6, b.z + 1.2 + 1.2 * i];
};
// Where each of them mends nets: a stool of their own before the huts.
export const bench = (k, i) => [Q.x + 14.6 - 1.4 * i, Q.from + 7 + k * 8.4 + 1.1 * i];
// One day of whoever belongs to a boat (i: which of the two) as a list of places: { t: when they set off for it, p, act, does: what it is (reasons.js), ... }; away: nobody sees them.
function plan(k, i, day, stay) {
  const h = q => hash(k * 17 + i * 7 + q, day, 2945),
    both = q => hash(k * 17 + q, day, 2949),
    seat = bench(k, i),
    rise = 0.02 + 0.05 * both(1) + 0.004 * i,
    l = [{ t: 0, p: TOWN, away: true }],
    rests = 0.585 + 0.04 * both(2) + 0.004 * i,
    // what there is to do ashore, between two times: the two of a boat have the same work, so that one who talks has somebody who answers
    ashore = (a, b) => {
      for (let t = 0, n = 0, till; t < b - 0.03; t = till, n++) {
        till = t + 0.05 + 0.07 * both(30 + n);
        if (till < a + 0.02) continue;
        const u = both(10 + n),
          at = { t: max(t, a) };
        l.push(
          u < 0.5 || (u < 0.68 && i)
            ? { ...at, p: seat, act: 'mend', yaw: PI / 2 + 0.6 * (i - 0.5), seat: true, does: 'mendsnet' }
            : u < 0.68
              ? { ...at, p: by(k, i), act: 'interact', yaw: PI / 2, does: 'looksover' }
              : u < 0.84
                ? {
                    ...at,
                    p: [Q.x + 7.5, Q.from + 9.5 + k * 8.4 + 1.3 * i],
                    act: 'idle-talking',
                    yaw: i ? 0 : PI,
                    does: 'chats',
                  }
                : { ...at, p: [Q.x + 17.6, seat[1]], act: 'bundle', yaw: -PI / 2, does: 'putsaway' },
        );
      }
    },
    trips = [];
  for (let d = day; d < day + 1;) {
    const t = trip(k, d, stay);
    if (!t || t.off > day + 1) break;
    trips.push(t);
    d = t.home + 0.001;
  }
  let from = rise,
    first = true;
  for (const t of trips) {
    const off = t.off - day,
      home = t.home - day;
    if (off > 0) {
      const ready = max(0, off - 0.042);
      if (ready > from + 0.03 && from < rests) {
        l.push({ t: from, p: [Q.x + 9, seat[1]], act: 'idle-a', does: 'skies' });
        ashore(from + 0.02, min(ready, rests));
      }
      l.push({ t: ready, p: by(k, i), act: 'pick-up', yaw: PI / 2, gear: 'pack', does: 'setsout' });
    } else if (first) l.length = 0;
    l.push({ t: max(0, off), p: by(k, i), aboard: true });
    first = false;
    if (home < 1) {
      // ashore with the fish, two or three times to the huts and back
      let u = home;
      l.push({ t: u, p: by(k, i), act: 'pick-up', yaw: PI / 2, does: 'lands' });
      for (let n = 0; n < 2 + (i ? 1 : 0); n++) {
        l.push({
          t: (u += 0.007),
          p: [Q.x + 17.4, HUT(k)[1] + 1.1 * i],
          act: 'pick-up',
          gear: 'basket',
          does: 'lands',
        });
        if (n < 1 + (i ? 1 : 0))
          l.push({ t: (u += k < 5 ? 0.016 : 0.05), p: by(k, i), act: 'pick-up', yaw: PI / 2, does: 'lands' });
        u += k < 5 ? 0.012 : 0.045;
      }
      from = u + 0.012;
    } else from = 2;
  }
  if (from < rests - 0.03) ashore(from, rests);
  if (from < 1) l.push({ t: max(from, rests), p: TOWN, away: true });
  return l;
}
const plans = new Map();
function walked(l, part, pace = WALK) {
  let k = l.length - 1;
  while (k > 0 && l[k].t > part) k--;
  const s = l[k],
    w = l[k - 1] ?? s,
    far = D(w.p, s.p),
    u = far < 0.1 || w.aboard ? 1 : min(1, ((part - s.t) * SECS * pace) / far);
  if (s.aboard) return { aboard: true };
  if (u >= 1) return s.away ? null : { x: s.p[0], z: s.p[1], yaw: s.yaw ?? atan2(w.p[0] - s.p[0], w.p[1] - s.p[1]), act: s.act, sits: s.seat, gear: 'none', does: s.does }; // prettier-ignore
  return { x: lerp(w.p[0], s.p[0], u), z: lerp(w.p[1], s.p[1], u), yaw: atan2(w.p[0] - s.p[0], w.p[1] - s.p[1]), gear: s.gear ?? 'none', goes: true, does: s.does }; // prettier-ignore
}
export function hand(k, i, date, stay) {
  const day = floor(date),
    key = `${k},${i},${day},${stay?.key ?? ''}`;
  let l = plans.get(key);
  if (!l) {
    if (plans.size > 90) plans.clear();
    l = plan(k, i, day, stay);
    // nobody sets off again before they have come to where they were going
    for (let q = 2; q < l.length; q++)
      if (!l[q].aboard && !l[q - 2].aboard)
        l[q].t = max(l[q].t, l[q - 1].t + D(l[q - 2].p, l[q - 1].p) / WALK / SECS + 0.001);
    plans.set(key, l);
  }
  return walked(l, date - day);
}

// Where the edge of the sea is on the sand south of the harbour, at a height above the mean.
export function edge(z, up) {
  let x = -5000;
  for (let i = 0; i < 7; i++) x += up / 0.042 - shore(x, z);
  return x;
}
// Those who walk out after the sea for cockles and shrimps, when it goes away by day.
export function gleaner(i, date) {
  const low = turn(date - 0.14, false),
    part = low.date - floor(low.date),
    n = Math.round(low.date / 0.5714),
    h = q => hash(i * 13 + q, n, 2946);
  if (part < 0.08 || part > 0.56 || h(0) > 0.88) return null;
  const z = 3092 + 17 * i + 9 * h(1),
    // when they come to the water and when they leave it: between two spots, so that nobody is ever half way
    whole = t => (Math.ceil((t * SECS) / 26 + i * 0.37) - i * 0.37 + 1e-6) * (26 / SECS),
    start = whole(low.date - 0.09 + 0.02 * h(2)),
    till = whole(low.date + 0.08 + 0.015 * h(3)),
    // a few steps further along the edge every half minute, one after the other
    spot = t => {
      const m = floor((t * SECS) / 26 + i * 0.37),
        Z = z + 13 * (hash(i, m, 2947) - 0.5);
      return [edge(Z, level(t) - MEAN + 0.1 + 0.16 * hash(i, m, 2948)), Z, (t * SECS) / 26 + i * 0.37 - m];
    },
    walks = (a, b, s) => {
      const f = D(a, b) || 1,
        u = min(1, (s * WALK) / f);
      return { x: lerp(a[0], b[0], u), z: lerp(a[1], b[1], u), yaw: atan2(a[0] - b[0], a[1] - b[1]), gear: 'basket', goes: u < 1, u }; // prettier-ignore
    };
  const from = start - D(BEACH, spot(start)) / WALK / SECS;
  if (date < from) return null;
  if (date < start) return walks(BEACH, spot(start), (date - from) * SECS);
  if (date < till) {
    const [x, Z, u] = spot(date),
      was = spot(date - 26 / SECS),
      w = date - start > 26 / SECS ? walks([was[0], was[1]], [x, Z], u * 26) : { u: 1 };
    if (w.u < 1) return w;
    return {
      x,
      z: Z,
      yaw: 1.2 + 0.7 * sin(i * 2.4),
      act: i % 3 ? 'pick-up' : 'rake',
      gear: 'none',
      gleans: true,
    };
  }
  const e = walks(spot(till - 1e-6), BEACH, (date - till) * SECS);
  return e.goes ? e : null;
}
// At the tables before the huts: cleaning and salting, as long as it is light.
export function salter(i, date) {
  const part = date - floor(date),
    from = 0.07 + 0.03 * i,
    till = 0.56 + 0.015 * i,
    p = table(i);
  return walked([{ t: 0, p: TOWN, away: true }, { t: from, p: [p[0], p[1]], act: ['scrape', 'pounds', 'scrape'][i % 3], yaw: p[2] }, { t: till, p: TOWN, away: true }], part); // prettier-ignore
}
export const table = i => [Q.x + 16.3, Q.from + 68 + i * 4.6, -PI / 2];
// Whoever keeps the fire at the end of the long mole goes out there at dusk with an armful of wood, and home when it burns.
const END = HAVEN.moles[0].way,
  OUT = [[Q.x + 12, 2935], [-4930, 3010], ...END.map(p => [...p])]; // prettier-ignore
OUT[OUT.length - 1] = [END.at(-1)[0] + 1.4, END.at(-1)[1] + 8.4];
const LONG = OUT.reduce((a, p, i) => a + (i ? D(p, OUT[i - 1]) : 0), 0),
  TAKES = LONG / WALK / SECS;
export const burns = part => part > 0.6 + TAKES + 0.012 || part < 0.03;
export function keeper(date) {
  const part = date - floor(date),
    on = 0.6,
    there = on + TAKES,
    goes = there + 0.03;
  if (part < on || part > goes + TAKES) return null;
  const s =
    part < there ? (part - on) * SECS * WALK : part < goes ? LONG : LONG - (part - goes) * SECS * WALK;
  let run = 0;
  for (let i = 1; i < OUT.length; i++) {
    const [a, b] = [OUT[i - 1], OUT[i]],
      f = D(a, b);
    if (s <= run + f || i === OUT.length - 1) {
      const u = min(1, (s - run) / f),
        back = part >= goes,
        d = [b[0] - a[0], b[1] - a[1]];
      return {
        x: lerp(a[0], b[0], u),
        z: lerp(a[1], b[1], u),
        yaw: part >= there && !back ? 0 : back ? atan2(d[0], d[1]) : atan2(-d[0], -d[1]),
        act: part >= there && !back ? 'pick-up' : part < there ? 'armful' : undefined,
        gear: 'none',
        goes: part < there || back,
      };
    }
    run += f;
  }
  return null;
}
// How the tide stands, in the words of whoever has to do with it.
export function tells(date) {
  const y = level(date) - MEAN,
    up = level(date + 0.01) > level(date),
    next = turn(date, up),
    hours = (next.date - date) * 24,
    springs = 1.3 + 0.6 * cos((2 * PI * date) / 4),
    when = hours < 1 ? 'any moment now' : hours < 2.5 ? 'before long' : `in ${['three', 'four', 'five', 'six', 'seven'][min(4, max(0, Math.round(hours) - 3))]} hours`; // prettier-ignore
  return {
    y,
    up,
    springs,
    text: up ? `It is coming in. High water ${when}.` : `It is going out. Low water ${when}.`,
    big: springs > 1.7 ? 'Full moon or none at all, that is when it goes furthest.' : springs < 0.9 ? 'Half a moon, so it hardly bothers to go out.' : null, // prettier-ignore
  };
}
