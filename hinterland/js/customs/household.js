// What people of a village do besides their work on a day on which nothing happens: lives/ordinary.js says who, when and why in Birchholt and Ashcote, js/towndays.js in all the
// other towns; here is where they stand, what they have in their hands, and what stands about for it. They say why when they are asked.
import { Mason } from 'base/blocks.js';
import { DOES, says } from 'base/ordinary.js';
import { chopped, put, stool } from 'base/goods.js';
import { sheet, washtub } from 'base/housework.js';
import { wellOf } from 'base/wells.js';
import { ASHLAR, shares } from '../lands.js';
import { seatOn } from 'base/seat.js';
import { hash } from 'base/random.js';
import { today } from '../towndays.js';

const { hypot, atan2, floor } = Math,
  SLOT = 0.03, // a day there goes by in such pieces, for everybody a little shifted (base/people.js)
  GREETS = 5, // seconds
  CARRIES = 45, // metres: so far somebody goes to the well with the washing; whoever lives further off washes before the door
  DRY = 0.68, // and then it is taken in
  // where: metres to the right of whoever comes out of the door, and out from the wall. Two who are there together stand there and there.
  AT = {
    sweeps: [0.5, 1.2],
    washes: [3.2, 1.5],
    mends: [1.7, 0.9],
    repairs: [2.3, 1.6],
    minds: [-0.9, 1.3],
    tends: [0, 0.6],
    rests: [1.5, 0.8],
    visits: [-2.7, 2.3], // out of the way of whoever goes in and out
    gossips: [-2.7, 2.2],
    dice: [-2.7, 2.5],
    quarrels: [0.9, 2.4],
    makesup: [0.9, 1.9],
    looksin: [-2.1, 1.7],
    splits: [3, 2.2],
    oils: [1.7, 0.9],
    whets: [2.3, 1.5],
  },
  OTHER = { hosts: 1.3, listens: 1.3, dice: 1.5, quarrels: 1.3, makesup: 1.4 }, // and whoever they have come to, before the door
  // what stands there for it, and how far before whoever is at it
  SET = { mends: [0, stool], washes: [0.42, washtub], splits: [0.8, b => chopped(b)] };

export class Household {
  constructor(g, busy = () => undefined) {
    Object.assign(this, { g, busy, shares: true });
  }
  // The day there: { plan: [{ p, from, to, task, why, of, ... }], home(p): at whose house they live, house(h): which of the houses that is, who(p): their number }.
  #today(v, date, free) {
    const { village: V } = this.g,
      L = V?.ready && V.L;
    if (L && v.h.world.kept?.[v.h.id]) {
      const own =
          L.ordinary?.s && [L.at.town, L.at.village].includes(V.at(v.h.id)) && L.b.day + V.from === date,
        house = L.rest.house[V.at(v.h.id)] ?? {};
      return own ? { plan: L.ordinary.s.plan, home: p => L.home(p), house: h => house[h], who: p => V.number(p) } : null; // prettier-ignore
    }
    if (v.h.world.kept?.[v.h.id]) return null;
    const was = (v.ordinary ??= new Map());
    let d = was.get(date);
    if (!d) {
      if (!free) return null; // it has not been laid out yet
      if (was.size > 2) was.clear();
      const homes = new Map(v.h.world.at(v.h.id).map(p => [`p${p.id}`, `h${v.home(p)}`]));
      was.set(date, (d = { plan: today(v, date, free), home: p => homes.get(p), house: h => +h.slice(1), who: p => +p.slice(1) })); // prettier-ignore
    }
    return d;
  }
  // Before which house, and where there: [x, z] in the world, and where one looks who works there.
  #spot(v, i, [x, out]) {
    const p = v.h.plots[i],
      z = -p.d / 2 - out;
    return { at: v.to(p, x, z), wall: v.to(p, x, -p.d / 2 + 1), away: v.to(p, x, z - 4) };
  }
  plan(v, date, free, clear = () => true) {
    const { village: V } = this.g,
      day = this.#today(v, date, free),
      out = [];
    if (!day?.plan.length) return out;
    const today = day.plan,
      by = new Map(free.map(p => [p.id, p])),
      goes = x => {
        const p = by.get(day.who(x.p)),
          t = p && this.#hours(today, x, p.id, date);
        const c = V?.calls?.get(x.p); // somebody is in the house with them then, or they are in somebody's (village.js)
        return p && clear(p, ...t) && !(c && t[0] < c.at + 0.08 && t[1] > c.at - 0.005) ? { p, t } : null;
      };
    for (const x of today) {
      const me = goes(x),
        other = x.with && today.find(o => o.p === x.with && o.with === x.p && o.from === x.from),
        i = day.house(x.at ?? day.home(x.p));
      if (!me || i === undefined || i >= v.n || i === this.busy(v, date)) continue;
      const they = other && goes(other);
      if (other && !they) continue; // they have been called away, and one cannot talk alone
      if (x.task === 'washes') {
        const w = this.#laundry(v, date, today, x, i, by.get(day.who(x.p)), clear);
        if (w) {
          out.push(...w);
          continue;
        }
      }
      const { p, t } = me,
        host =
          other && (x.at ?? day.home(x.p)) === day.home(x.p) && x.task in OTHER && (x.at || x.p > x.with),
        place = AT[x.task] ?? AT[other?.task] ?? [0, 1],
        q = this.#elsewhere(v, x) ?? this.#spot(v, i, host ? [place[0], OTHER[x.task]] : place),
        facing =
          other &&
          this.#spot(v, i, host ? (AT[other.task] ?? place) : [place[0], OTHER[other.task] ?? 1.3]).at,
        { act, seat } = DOES[x.task],
        kin = ['parent', 'child'].includes((host ? other : x).why),
        // who has come shakes hands or puts an arm round them, both at once, and then they talk
        greets = other && ['visits', 'hosts', 'makesup'].includes(x.task) && (kin || x.task === 'makesup' ? 'hugs' : 'shakeshands'), // prettier-ignore
        what = {
          at: q.at,
          look: facing || (['sweeps', 'rests', 'mends', 'minds'].includes(x.task) ? q.away : q.wall),
          act: act ?? 'idle-subtle',
          says: says(x),
          task: x.task,
          plain: !['oils', 'looksin', 'grave'].includes(x.task), // whoever does the washing has hung up the helmet
        };
      if (seat) what.seat = this.#stool(v, q, what.look);
      if (x.task === 'visits' && x.x === 'food') what.carry = 'dinner';
      if (x.task === 'minds') what.carry = 'cradles';
      if (greets) {
        const begin = Math.max(t[0], they.t[0]) + 0.85 * SLOT, // by then both are there
          [a, b] = host ? [q.at, facing] : [facing, q.at],
          k = { hugs: 0.36, shakeshands: 0.95 }[greets] / (hypot(b[0] - a[0], b[1] - a[1]) || 1),
          near = host ? a : [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
        what.live = (day, secs) => {
          const s = (day - floor(day) - begin) * secs,
            m = Math.max(0, Math.min(1, (s - GREETS) / 1.5)), // then a step back
            now = s > 0 && s < GREETS;
          return { x: near[0] + (q.at[0] - near[0]) * m, z: near[1] + (q.at[1] - near[1]) * m, look: what.look, act: now ? greets : m < 1 ? 'idle-listening' : what.act, time: now ? s : undefined, exact: s > -2 && m < 1 }; // prettier-ignore
        };
      }
      out.push([p, t[0] + 1e-6, t[1], what]);
    }
    return out;
  }
  // The washing is carried to the well, washed there, carried back and spread on the grass: four pieces of a day, or three, if they have them. Otherwise nothing,
  // and it is done before the door. What was settled is kept for the day, for things().
  #laundry(v, date, l, x, i, p, clear) {
    const { h } = v;
    if (v.laundry?.date !== date) v.laundry = { date, l: [] };
    if (!h.well) return null;
    const mid = [h.x + h.well.x, h.z + h.well.z],
      home = this.#spot(v, i, [4.3, 2.7]),
      door = this.#spot(v, i, [0.6, 1.1]),
      r = 1.7 + Math.max(...wellOf(h, shares(h.x, h.z)[ASHLAR] > 0.5).stands.map(([x, z]) => hypot(x - h.well.x, z - h.well.z))), // prettier-ignore
      free = ([x, z]) => h.plots.every((m, j) => j === i || hypot(h.x + m.x - x, h.z + m.z - z) > m.r + 0.9),
      tub = [0, 1, 2, 3, 4, 5].map(k => 1.047 * (k + hash(p.id, 2, 2354)) + 2.1 * i).map(a => [mid[0] + r * Math.sin(a), mid[1] + r * Math.cos(a)]).find(free), // prettier-ignore
      n = [4, 3].find(n => {
        const [a, b] = this.#hours(l, x, p.id, date, n);
        return b - a > (n - 0.5) * SLOT && b < DRY - 0.02 && clear(p, a, b);
      });
    if (!n || !tub || !free(home.at) || hypot(tub[0] - home.at[0], tub[1] - home.at[1]) > CARRIES)
      return null;
    const [from] = this.#hours(l, x, p.id, date, n),
      own = { says: says(x), task: x.task, plain: true },
      part = (k, m, what) => [p, from + k * SLOT + 1e-6, from + m * SLOT, { ...own, ...what }];
    v.laundry.l.push({ i, put: tub, mid, from: from + (n - 3) * SLOT, home });
    return [
      ...(n > 3 ? [part(0, 1, { at: door.at, look: door.wall, act: 'pick-up' })] : []),
      part(n - 3, n - 1, { at: tub, look: mid, act: 'rub', carry: 'washing' }),
      part(n - 1, n, { at: home.at, look: home.wall, act: 'pick-up', carry: 'washing' }),
    ];
  }
  // What is not done before a house: at the store, and at the graves, where each has a place of their own.
  #elsewhere(v, x) {
    const o = { stores: v.h.store, grave: v.h.graves }[x.task];
    if (!o || x.at) return null;
    const a = 6.283 * hash(+x.p.slice(1), 1, 2353),
      r = x.task === 'stores' ? 2.9 : 2.2,
      mid = [v.h.x + o.x, v.h.z + o.z];
    return { at: [mid[0] + r * Math.sin(a), mid[1] + r * Math.cos(a)], wall: mid, away: mid };
  }
  // When somebody really does it: the pieces of their day that are nearest to it, counted as base/people.js counts them, through all the days. They walk there in
  // the first of them, and that may take most of it; so whoever does something alone has a second one where nothing of their own comes after it.
  #hours(l, x, id, date, long = x.with ? 1 : 2) {
    const off = hash(id, 1, 895) * SLOT + date,
      at = u => Math.round((u + off) / SLOT),
      a = at(x.from),
      next = Math.min(...l.filter(o => o.p === x.p && o.from > x.from).map(o => at(o.from)), Infinity),
      n = Math.max(1, Math.min(next - a, Math.max(long, Math.round((x.to - x.from) / SLOT))));
    return [a * SLOT - off, (a + n) * SLOT - off];
  }
  #stool(v, q, look) {
    return seatOn('stool', { x: q.at[0], y: v.ground(...q.at), z: q.at[1], yaw: atan2(q.at[0] - look[0], q.at[1] - look[1]) }); // prettier-ignore
  }
  // A stool for whoever sews, a tub for whoever washes and a trunk for whoever splits wood, while they are at it.
  things(v, day) {
    const date = floor(day),
      t = day - date,
      l = [],
      d = this.#today(v, date);
    const stands = (id, at, [X, Z], look, ahead, build) => {
      const yaw = atan2(X - look[0], Z - look[1]),
        [u, w] = [X - Math.sin(yaw) * ahead, Z - Math.cos(yaw) * ahead];
      l.push({
        id: `${id} ${v.h.id} ${at}`,
        sig: date,
        make: () => {
          const b = new Mason(hash(v.K, at, 2321));
          build(b, { yaw, u, w });
          return { at: { x: u, y: v.ground(u, w), z: w, yaw }, b, reach: 0.6 };
        },
      });
    };
    const out = v.laundry?.date === date ? v.laundry.l : [];
    for (const o of out) {
      if (t > o.from + 0.4 * SLOT && t < o.from + 2 * SLOT)
        stands('washes', o.i, o.put, o.mid, 0.42, washtub);
      if (t > o.from + 2.8 * SLOT && t < DRY) stands('dries', o.i, o.home.at, o.home.wall, 0.75, (b, { yaw, u, w }) => {
        for (const k of [-1, 0, 1]) {
          const X = 0.72 * k, // beside each other, each on the ground where it lies
            y = v.ground(u + X * Math.cos(yaw), w - X * Math.sin(yaw)) - v.ground(u, w) - 0.03;
          sheet(put(b, X, y, 0.1 * k), o.i + k + 1);
        }
      }); // prettier-ignore
    }
    for (const x of d?.plan ?? []) {
      if (!SET[x.task] || t < x.from - 2 * SLOT || t > x.to + 2 * SLOT) continue;
      const [from, to] = this.#hours(d.plan, x, d.who(x.p), date);
      if (t < from + 0.4 * SLOT || t > to) continue; // they are on their way there first
      const i = d.house(d.home(x.p));
      if (i === undefined || i >= v.n || i === this.busy(v, date)) continue;
      if (x.task === 'washes' && out.some(o => o.i === i)) continue;
      const q = this.#spot(v, i, AT[x.task]);
      stands(x.task, i, q.at, x.task === 'mends' ? q.away : q.wall, ...SET[x.task]);
    }
    return l;
  }
  hands() {
    return [];
  }
}
