// What people of a village do besides their work on a day on which nothing happens: lives/ordinary.js says who, when and why in Birchholt and Ashcote, js/towndays.js in all the
// other towns; here is where they stand, what they have in their hands, and what stands about for it. They say why when they are asked.
import { Mason } from 'base/blocks.js';
import { DOES, says } from 'base/ordinary.js';
import { chopped, stool } from 'base/goods.js';
import { washtub } from 'base/housework.js';
import { seatOn } from 'base/seat.js';
import { hash } from 'base/random.js';
import { today } from '../towndays.js';

const { hypot, atan2, floor } = Math,
  SLOT = 0.03, // a day there goes by in such pieces, for everybody a little shifted (base/people.js)
  GREETS = 5, // seconds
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
  #hours(l, x, id, date) {
    const off = hash(id, 1, 895) * SLOT + date,
      at = u => Math.round((u + off) / SLOT),
      a = at(x.from),
      next = Math.min(...l.filter(o => o.p === x.p && o.from > x.from).map(o => at(o.from)), Infinity),
      n = Math.max(1, Math.min(next - a, Math.max(x.with ? 1 : 2, Math.round((x.to - x.from) / SLOT))));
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
    for (const x of d?.plan ?? []) {
      if (!SET[x.task] || t < x.from - 2 * SLOT || t > x.to + 2 * SLOT) continue;
      const [from, to] = this.#hours(d.plan, x, d.who(x.p), date);
      if (t < from + 0.4 * SLOT || t > to) continue; // they are on their way there first
      const i = d.house(d.home(x.p));
      if (i === undefined || i >= v.n || i === this.busy(v, date)) continue;
      const q = this.#spot(v, i, AT[x.task]),
        [X, Z] = q.at,
        look = x.task === 'mends' ? q.away : q.wall,
        [ahead, build] = SET[x.task],
        yaw = atan2(X - look[0], Z - look[1]),
        [u, w] = [X - Math.sin(yaw) * ahead, Z - Math.cos(yaw) * ahead];
      l.push({
        id: `${x.task} ${v.h.id} ${i}`,
        sig: date,
        make: () => {
          const b = new Mason(hash(v.K, i, 2321));
          build(b);
          return { at: { x: u, y: v.ground(u, w), z: w, yaw }, b, reach: 0.6 };
        },
      });
    }
    return l;
  }
  hands() {
    return [];
  }
}
