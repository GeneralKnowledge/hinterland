// What somebody on a homestead does with a day, and where that is: a list of places with the hour they set off for each. It follows from who they
// are, the season and what stands in their garden, so nobody has to be watched, and whoever comes by at the same hour finds the same.
//   place: { t: when they set off, p: [x, z], act, yaw, gear, in: indoors }
import { GEAR } from 'base/crowd.js';
import { hash, lerp } from 'base/random.js';
import { BEDS, PEN, inside, turn } from '../steading.js';
import { season } from './life.js';
import { WELL, BENCHES } from './look.js';

const WALK = 1.25,
  D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  FIELDWORK = [
    ['shovel-dig', 'farm-plantseed'], // spring
    ['farm-watering', 'fixing-kneeling'],
    ['farm-harvest', 'farm-harvest'],
  ];
const door = p => turn(p, (p.seed - 0.5) * p.w * 0.35, -p.d / 2 - 0.5),
  front = p => turn(p, 0, -Math.max(p.d / 2 + 2.6, Math.hypot(p.w, p.d) / 2 + 0.9));
// The way from one place to another without going through anybody's house or garden: round the house's own corner, and round other homesteads.
// p, q: whose ground each is on, or none.
function route(o, a, p, b, q) {
  const kind = (r, x) => {
      const [u, v] = inside(o, r, ...x);
      return v > r.d / 2 + 0.3 ? 2 : v > -r.d / 2 - 0.3 && Math.abs(u) > r.w / 2 ? Math.sign(u) : 0; // behind it, to one side, before it
    },
    out = (r, x) => {
      const k = kind(r, x),
        corner = (e, v) => turn(r, e * (r.w / 2 + 1.2), v);
      return k === 2
        ? [corner(1, r.d / 2 + 0.9), corner(1, -r.d / 2 - 1)]
        : k
          ? [corner(k, -r.d / 2 - 1)]
          : [];
    };
  if (p && p === q) return kind(p, a) === kind(p, b) ? [a, b] : [a, ...out(p, a), ...out(p, b).reverse(), b];
  const l = [a];
  if (p) l.push(...out(p, a), front(p));
  const to = q ? front(q) : b;
  l.push(...past(o, l.at(-1), to, p, q, 4), to);
  if (q) l.push(...out(q, b).reverse(), b);
  return l;
}
// The steps aside between two places: round whatever homestead lies in the way, and then the same again for each half.
function past(o, a, b, p, q, deep) {
  const len = D(a, b);
  if (!deep || len < 0.5) return [];
  const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  let worst = null;
  for (const r of o.plots) {
    const own = r === p || r === q,
      [cx, cz] = own ? [r.x, r.z] : [r.mx, r.mz],
      R = own ? Math.hypot(r.w, r.d) / 2 + 0.3 : 9,
      u = (cx - a[0]) * ux + (cz - a[1]) * uz;
    if (u < 0.3 || u > len - 0.3) continue;
    const off = (cz - a[1]) * ux - (cx - a[0]) * uz;
    if (Math.abs(off) < R && (!worst || R - Math.abs(off) > worst.in))
      worst = { in: R - Math.abs(off), cx, cz, s: off > 0 ? 1 : -1, R };
  }
  if (!worst) return [];
  const { cx, cz, s, R } = worst,
    c = [cx + uz * s * (R + 0.7), cz - ux * s * (R + 0.7)];
  return [...past(o, a, c, p, q, deep - 1), c, ...past(o, c, b, p, q, deep - 1)];
}
const long = l => l.reduce((v, q, i) => v + (i ? D(q, l[i - 1]) : 0), 0);
export function along(l, m) {
  for (let i = 1; i < l.length; i++) {
    const d = D(l[i], l[i - 1]);
    if (m <= d && d > 0) {
      const u = m / d;
      return { x: lerp(l[i - 1][0], l[i][0], u), z: lerp(l[i - 1][1], l[i][1], u), yaw: Math.atan2(l[i - 1][0] - l[i][0], l[i - 1][1] - l[i][1]) }; // prettier-ignore
    }
    m -= d;
  }
  return { x: l.at(-1)[0], z: l.at(-1)[1], yaw: 0, there: true };
}

export class Days {
  // farms: life.js; secs: how long a day lasts.
  constructor(farms, secs) {
    Object.assign(this, { farms, secs, kept: new Map() });
  }
  clear() {
    this.kept.clear();
  }
  // Who of a house walks to market when it is its day: a grown one, and mostly the same.
  seller(h) {
    const l = h.folk.filter(p => this.farms.age(p) > 15 && this.farms.age(p) < 66);
    return l.length > 1 ? l[1] : l[0];
  }
  plan(o, h, who, date) {
    const old = this.kept.get(who.id);
    if (old && old.date === date && old.built === h.built >= 1) return old.l;
    const { farms } = this,
      p = o.plots[h.i],
      age = farms.age(who),
      r = q => hash(who.id, q + 40 * (date % 97), 1651),
      f = season(date),
      l = [],
      at = door(p),
      green = (x, z) => [o.x + x, o.z + z], // what stands there is not turned with the place (commons() in look.js)
      add = (t, q, on, more = {}) => l.push({ t, p: q, on, ...more }),
      face = (q, x, z) => Math.atan2(q[0] - x, q[1] - z),
      // round the fire on the green: two on each bench, everybody else on the ground in between
      round = n => {
        const i = n % 16,
          a = BENCHES[(i >> 1) % 4] + (i < 8 ? 0 : 0.785 + (i & 1 ? 0.2 : -0.2)),
          u = i < 8 ? (i & 1 ? 0.36 : -0.36) : 0;
        return {
          p: green(Math.sin(a) * 2.7 + Math.cos(a) * u, Math.cos(a) * 2.7 - Math.sin(a) * u),
          sits: { yaw: a, ...(i < 8 ? { seat: 'bench' } : { act: 'sit-ground-idle' }) },
        };
      };
    add(-1, at, p, { in: true });
    if (h.built < 1) {
      // everybody who can puts up the house
      for (let i = 0; i < 9; i++) {
        const side = Math.floor(4 * r(i)),
          u = (r(20 + i) - 0.5) * 0.8,
          q = [[u * p.w, -p.d / 2 - 0.9], [p.w / 2 + 0.9, u * p.d], [u * p.w, p.d / 2 + 0.9], [-p.w / 2 - 0.9, u * p.d]][side]; // prettier-ignore
        const w = turn(p, ...q);
        add(0.03 + i * 0.075 + 0.02 * r(40 + i), w, p, age < 12 ? { act: 'idle-listening', yaw: face(w, p.x, p.z) } : { act: ['hammering', 'hammering', 'shovel-dig'][i % 3], yaw: face(w, p.x, p.z), gear: GEAR.tool }); // prettier-ignore
      }
    } else if (age < 12) {
      // children: about the green, and in between where somebody works
      for (let i = 0; i < 13; i++) {
        const a = r(i) * 6.283,
          d = 3.5 + 4.5 * r(20 + i),
          q = r(40 + i) < 0.7 ? [green(Math.sin(a) * d, Math.cos(a) * d), null] : [turn(p, PEN.x - PEN.w / 2 - 0.8, PEN.z - 1 + 2 * r(60 + i)), p]; // prettier-ignore
        add(0.05 + i * 0.05 + 0.02 * r(60 + i), ...q, { act: ['idle-subtle', 'kneel', 'idle-listening', 'sit-ground-idle'][Math.floor(4 * r(80 + i))], fast: r(90 + i) < 0.5 }); // prettier-ignore
      }
    } else if (farms.sells(h, date) && this.seller(h) === who && o.way.length > 2) {
      const end = o.way.at(-1),
        a = r(1) * 6.283,
        stand = [end[0] + 2.5 * Math.cos(a), end[1] + 2.5 * Math.sin(a)],
        T = long(o.way) / WALK / this.secs,
        go = 0.03 + 0.02 * r(2),
        back = Math.max(go + T + 0.06, Math.min(0.44, 0.7 - T));
      add(go, stand, null, { way: 1, act: 'idle-talking', gear: GEAR.pack, yaw: r(3) * 6.283 });
      add(back, green(1.5, 7), null, { way: -1, gear: GEAR.basket });
      add(back + T + 0.03, at, p, { act: 'idle-foldarms', yaw: p.yaw });
    } else {
      const beds = h.beds.slice(0, h.few ?? 9),
        n = 11,
        old_ = age > 62,
        q = Math.min(2, Math.floor(f * 4)),
        fields = o.fields;
      for (let i = 0; i < n; i++) {
        const t = 0.02 + 0.055 * i + 0.022 * r(i),
          v = r(20 + i),
          winter = f > 0.75;
        let done = false;
        const noon = i === 5;
        if (noon) {
          const q = round(who.id + Math.floor(3 * r(30)));
          add(t, q.p, null, { ...q.sits, act: q.sits.act ?? 'sitting-idle' });
          continue;
        }
        if (!winter && !old_ && fields.length && v < (o.estate ? 0.72 : 0.42)) {
          // a family's strips lie side by side; whoever works for the landlord works all over the field
          const F = fields[(o.estate ? Math.floor(3 * r(100 + (i >> 1))) : h.i) % fields.length],
            m = F.strips ? Math.floor((2 * F.w) / F.strips) : 0,
            u = m ? ((h.i % m) + 0.5) * F.strips - F.w : (r(120 + i) - 0.5) * 1.8 * F.w,
            z = (r(140 + i) - 0.5) * 1.8 * F.d,
            w = [o.x + F.x + u * F.c + z * F.s, o.z + F.z - u * F.s + z * F.c];
          add(t, w, null, { act: FIELDWORK[q][i % 2], yaw: F.yaw + (r(160 + i) < 0.5 ? 0 : Math.PI), gear: q === 1 ? GEAR.none : GEAR.tool }); // prettier-ignore
          done = true;
        } else if (v < 0.78 && !winter) {
          const k = Math.floor(r(180 + i) * beds.length),
            b = beds[k],
            B = BEDS[k],
            s = k % 3 === 2 ? 1 : -1,
            w = turn(p, B.x + (B.w / 2 + 0.3) * s, B.z + (r(200 + i) - 0.5) * 2.4);
          add(t, w, p, { act: !b.c ? 'shovel-dig' : b.g >= 1 ? (b.c === 'tea' ? 'fixing-kneeling' : 'farm-harvest') : b.g < 0.15 ? 'farm-plantseed' : i % 2 ? 'farm-watering' : 'fixing-kneeling', yaw: p.yaw + (s * Math.PI) / 2 }); // prettier-ignore
          done = true;
        }
        if (done) continue;
        const z = Math.floor(5 * r(220 + i)),
          w = [green(WELL[0] - 1.3, WELL[1] + 0.3), green(-4.6, 4.5), turn(p, PEN.x - PEN.w / 2 - 0.7, PEN.z), turn(p, 1.7, -p.d / 2 - 1.1), turn(p, -p.w / 2 - 1.9, 0.2)][z]; // prettier-ignore
        add(t, w, z > 1 ? p : null, [
          { act: 'interact', yaw: face(w, ...green(...WELL)), gear: GEAR.basket },
          { act: 'chop-wood', yaw: face(w, ...green(-4.6, 3.4)), gear: GEAR.tool },
          { act: 'farm-watering', yaw: p.yaw - Math.PI / 2 },
          { act: old_ ? 'sit-ground-idle' : 'idle-foldarms', yaw: p.yaw },
          { act: winter ? 'chop-wood' : 'interact', yaw: p.yaw - Math.PI / 2, gear: GEAR.tool },
        ][z]); // prettier-ignore
      }
    }
    // the evening on the green, for as long as it is warm
    if (l.at(-1).t < 0.66 && f < 0.8) {
      const q = round(who.id);
      add(0.655 + 0.012 * r(300), q.p, null, {
        ...q.sits,
        act: q.sits.act ?? (r(301) < 0.3 ? 'sitting-talking' : 'sitting-idle'),
      });
    }
    add(0.725 + 0.03 * r(302), at, p, { in: true });
    // Nobody sets off again before they have arrived.
    let free = -1;
    for (const [i, e] of l.entries()) {
      const w = l[i - 1];
      e.l = !w ? [e.p] : e.way > 0 ? [...route(o, w.p, w.on, o.way[0], null), ...o.way.slice(1), e.p] : e.way < 0 ? [w.p, ...[...o.way].reverse(), e.p] : route(o, w.p, w.on, e.p, e.on); // prettier-ignore
      e.long = long(e.l);
      e.speed = WALK * (e.fast ? 1.9 : 1);
      e.from = Math.max(e.t, free);
      free = e.from + e.long / e.speed / this.secs;
    }
    this.kept.set(who.id, { date, built: h.built >= 1, l });
    if (this.kept.size > 600) this.kept.clear();
    return l;
  }
  // Where somebody is now, or null when they are indoors.
  where(o, h, who, day) {
    const date = Math.floor(day),
      part = day - date,
      l = this.plan(o, h, who, date);
    let k = l.length - 1;
    while (k > 0 && l[k].from > part) k--;
    if (!k) return null;
    const s = l[k],
      m = (part - s.from) * this.secs * s.speed;
    if (m < s.long) {
      const q = along(s.l, m),
        side = s.way ? 0.9 : 0;
      return {
        x: q.x + side * Math.cos(q.yaw),
        z: q.z - side * Math.sin(q.yaw),
        yaw: q.yaw,
        gear: s.gear ?? GEAR.none,
        going: true,
        market: s.way,
      };
    }
    if (s.in) return null;
    return { x: s.p[0], z: s.p[1], yaw: s.yaw ?? 0, act: s.act, seat: s.seat, gear: s.act?.startsWith('farm') || s.gear === GEAR.basket ? GEAR.none : (s.gear ?? GEAR.none), market: s.way && 2 }; // prettier-ignore
  }
}
