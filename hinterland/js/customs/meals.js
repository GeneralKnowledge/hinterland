// The meals of a village, for as long as the year is warm: something in the morning and pottage in the evening on the ground before their own door, round the
// pot, and at noon bread, cheese and ale at the edge of the field, which somebody brings out from the houses in a basket. In winter they eat indoors and by
// the fire. How they hold what they eat with: base/mealtools.js. The same on the farms: js/homesteads/days.js.
import { Mason } from 'base/blocks.js';
import { spread } from 'base/mealtools.js';
import { season } from 'base/season.js';
import { hash } from 'base/random.js';

const { sin, cos, hypot, floor, max } = Math,
  MORNING = [0.03, 0.068],
  NOON = [0.27, 0.35],
  EVENING = [0.6, 0.692],
  FIT = 7; // round one pot

export class Meals {
  // busy(v, date): the house before which something else is going on, if there is one
  constructor(g, busy = () => undefined) {
    Object.assign(this, { g, busy, shares: true });
  }
  warm(date) {
    const { cold } = season(date);
    return cold < 0.5;
  }
  #free(v, x, z, but, r = 1.5) {
    const { h } = v,
      X = h.x + x,
      Z = h.z + z,
      y = v.ground(X, Z);
    return (
      h.plots.every((m, j) => hypot(m.x - x, m.z - z) > (j === but ? 0 : m.r + r * 0.6)) &&
      h.fields.every(f => Math.abs(x - f.x) > f.w + r * 0.6 || Math.abs(z - f.z) > f.d + r * 0.6) &&
      (h.spots ?? []).every(s => hypot(s.x - x, s.z - z) > s.r + r * 0.7) &&
      hypot(x, z) > 4.5 &&
      this.g.edge.road(X, Z) > r + 1 &&
      [0, 1.57, 3.14, 4.71].every(a => Math.abs(v.ground(X + r * cos(a), Z + r * sin(a)) - y) < 0.4)
    );
  }
  // Where the pot of a house stands: beside its door, or null where there is no room.
  pot(v, i) {
    const l = (v.pots ??= []);
    if (l[i] !== undefined) return l[i];
    const p = v.h.plots[i];
    l[i] = null;
    for (let k = 0; k < 14 && !l[i]; k++) {
      const e = k % 2 ? -1 : 1,
        q = v.to(p, e * (1.7 + 0.35 * floor(k / 4)), -p.d / 2 - 2 - 0.45 * floor(k / 2)),
        [x, z] = [q[0] - v.h.x, q[1] - v.h.z];
      if (this.#free(v, x, z, i) && l.every(o => !o || hypot(o[0] - q[0], o[1] - q[1]) > 3.4)) l[i] = q;
    }
    return l[i];
  }
  // Where those who work in a field sit down: on the side of it nearest the houses, or null.
  edge(v, n) {
    const l = (v.edges ??= []);
    if (l[n] !== undefined) return l[n];
    const f = v.h.fields[n],
      at = [
        [f.x + f.w + 2, f.z],
        [f.x - f.w - 2, f.z],
        [f.x, f.z + f.d + 2],
        [f.x, f.z - f.d - 2],
      ].sort((a, b) => hypot(...a) - hypot(...b));
    const q = at.find(q => this.#free(v, ...q, -1));
    return (l[n] = q ? [v.h.x + q[0], v.h.z + q[1]] : null);
  }
  // n people round a place, i of them: not evenly, since nobody measured it
  #ring(v, at, i, n, k) {
    const a = ((i + 0.35 * (hash(k, i, 2051) - 0.5)) / max(3, n)) * 6.283 + hash(v.K, k, 2052) * 6.283,
      r = 0.95 + 0.05 * max(0, n - 4) + 0.15 * hash(k, i, 2053);
    return { at: [at[0] + r * sin(a), at[1] + r * cos(a)], look: at };
  }
  // Who eats with whom: for each house that has room before it, those of its people who are free.
  #tables(v, date, free) {
    const taken = this.busy(v, date),
      by = new Map();
    for (const p of free) {
      const i = v.home(p);
      if (v.age(p) < 3 || p.job === 'guard' || i === taken || !this.pot(v, i)) continue;
      if (!by.has(i)) by.set(i, []);
      if (by.get(i).length < FIT) by.get(i).push(p);
    }
    return by;
  }
  plan(v, date, free, clear = () => true) {
    const l = [];
    if (!this.warm(date)) return l;
    const { fields } = v.h,
      out = fields.map(() => []),
      tables = this.#tables(v, date, free);
    for (const p of free)
      if (p.job === 'farmer' && clear(p, ...NOON) && fields.length && this.edge(v, p.id % fields.length) && out[p.id % fields.length].length < FIT - 1) out[p.id % fields.length].push(p); // prettier-ignore
    const away = new Set(out.flat().map(p => p.id));
    // one of those who are not in the fields brings the basket: a child, if there is one old enough
    out.forEach((all, n) => {
      if (!all.length) return;
      const who = free
        .filter(p => !away.has(p.id) && p.job !== 'guard' && v.age(p) >= 8 && clear(p, ...NOON))
        .sort((a, b) => (v.age(a) < 14 ? 0 : 1) - (v.age(b) < 14 ? 0 : 1) || hash(a.id, date, 2054) - hash(b.id, date, 2054))[0]; // prettier-ignore
      if (who) {
        away.add(who.id);
        all.push(who);
      }
      const at = this.edge(v, n);
      all.forEach((p, i) => l.push([p, ...NOON, { ...this.#ring(v, at, i, all.length, n + 40), act: 'munch', carry: p === who ? 'dinner' : undefined }])); // prettier-ignore
    });
    for (const [i, all] of tables) {
      const at = this.pot(v, i),
        round = (who, span, act) => who.filter(p => clear(p, ...span)).forEach((p, j, all) => l.push([p, ...span, { ...this.#ring(v, at, j, all.length, i), act }])); // prettier-ignore
      round(all, MORNING, 'munch');
      round(all.filter(p => !away.has(p.id)), NOON, 'munch'); // prettier-ignore
      round(all, EVENING, 'supground');
    }
    return l;
  }
  // The pot, while there is somebody round it.
  things(v, day) {
    const date = floor(day),
      t = day - date,
      l = [];
    if (t < EVENING[0] - 0.02 || t > EVENING[1] + 0.02 || !this.warm(date)) return l;
    const free = v.h.world.at(v.h.id).filter(p => !p.away && p.health > 0.6);
    for (const i of this.#tables(v, date, free).keys()) {
      const [x, z] = this.pot(v, i);
      l.push({
        id: `pot ${v.h.id} ${i}`,
        sig: date,
        make: () => {
          const b = new Mason(hash(v.K, i, 2055));
          spread(b, hash(v.K, i + date, 2056) * 6);
          return { at: { x, y: v.ground(x, z), z, yaw: 0 }, b, reach: 1 };
        },
      });
    }
    return l;
  }
  hands() {
    return [];
  }
}
