// The paths nobody laid (base/treads.js): the traveller's own, wherever they go often enough, and those of the people who live off the land, from
// their door to the water and into the wood (offland.js), and of every homestead: to the well, the field, the oven (homesteads/work.js). Where nobody walks any more they grow over: after somebody has died, or moved away.
// The traveller's are kept with the game. Everybody else's are said again whenever their house is near.
import { fensNear } from 'weald/js/shire.js';
import { treads, today } from './map.js';
import { net } from './roads.js';
import { trodden } from './offland.js';
import { trodden as farmed } from './homesteads/work.js';

const LOOKS = 1.6, // seconds between two looks at what has changed
  NEAR = 125, // as far as the ground is fine enough to show a path
  AT_ONCE = 14; // places drawn again by themselves; if there are more, they are in the background

export class Paths {
  constructor(g) {
    this.g = g;
    this.t = 0;
    this.laid = new Map(); // by house: { ids, lived }
  }
  update(dt, playing) {
    const { g } = this,
      { st, stage } = g,
      day = (today.day = g.date());
    if (playing && !g.inside() && !g.flight.on && !g.life?.aboard && g.body.ground && !st.out)
      treads.step('you', st.x, st.z, day);
    else treads.lift('you');
    if ((this.t -= dt) > 0) return;
    this.t = LOOKS;
    this.#homes(day);
    this.#cabins(day);
    this.#farms(day);
    this.#short(day);
    const l = treads
      .changed(day)
      ?.filter(b => Math.hypot((b[0] + b[2]) / 2 - g.eye.x, (b[1] + b[3]) / 2 - g.eye.z) < NEAR);
    if (!l?.length) return;
    for (const b of l) l.length > AT_ONCE ? stage.clip.renew(...b) : stage.clip.patch(...b);
  }
  // Those who live alone, one house at a time.
  #homes(day) {
    const { edge } = this.g;
    for (const [id, o] of this.laid)
      if (!/^(farm|bog|privy) /.test(id) && !edge.lone.has(id)) {
        for (const k of o) treads.lay(k, null, 0, day);
        this.laid.delete(id);
      }
    for (const [id, e] of edge.lone) {
      const lives = !!edge.loners.who(e, 0, day),
        o = this.laid.get(id);
      if (lives === !!o) continue;
      if (o) {
        for (const k of o) treads.lay(k, null, 0.7, day);
        this.laid.delete(id);
      } else {
        const ways = trodden(e);
        this.laid.set(
          id,
          ways.map(([k]) => `${id} ${k}`),
        );
        for (const [k, l, share] of ways) treads.lay(`${id} ${k}`, l, share, day);
      }
      return;
    }
  }
  // Behind the cabins that somebody has moved into (privies.js).
  #cabins(day) {
    const { shown } = this.g.edge.privies,
      { made } = this.g.ledger.s;
    for (const [id, { way, at }] of shown) {
      const key = `privy ${id}`,
        lives = way && made[id]?.lives?.length ? at : -1;
      if ((this.laid.get(key)?.at ?? -1) === lives) continue;
      treads.lay(key, lives < 0 ? null : way, 0.7, day);
      if (lives < 0) this.laid.delete(key);
      else this.laid.set(key, Object.assign([key], { at }));
    }
    for (const key of this.laid.keys())
      if (key.startsWith('privy ') && !shown.has(key.slice(6))) {
        treads.lay(key, null, 0, day);
        this.laid.delete(key);
      }
  }
  // Through a wet hollow instead of round it, and across the bend of a road where the land itself has no path (apart() in roads.js).
  #short(day) {
    const { st } = this.g,
      l = [
        ...fensNear(st.x, st.z, 260).filter(f => f.short),
        ...net()
          .cuts.filter(c => c.grass && Math.hypot(c.way[0][0] - st.x, c.way[0][1] - st.z) < 400)
          .map(c => ({ id: `bog ${c.way[0].map(Math.round)}`, short: c.way })),
      ];
    for (const id of this.laid.keys())
      if (id.startsWith('bog ') && !l.some(f => f.id === id)) {
        treads.lay(id, null, 0, day);
        this.laid.delete(id);
      }
    for (const f of l)
      if (!this.laid.has(f.id)) {
        treads.lay(f.id, f.short, 0.8, day);
        this.laid.set(f.id, [f.id]);
      }
  }
  // The homesteads near by, one at a time; the ways change when somebody builds a house, or the last of a family is gone.
  #farms(day) {
    const { near = [], life } = this.g.farms,
      give = id => {
        for (const k of this.laid.get(id) ?? []) treads.lay(k, null, 0, day);
        this.laid.delete(id);
      };
    for (const id of this.laid.keys())
      if (id.startsWith('farm ') && !near.some(o => id.startsWith(`farm ${o.id} `))) give(id);
    for (const o of near) {
      const homes = life.s.at[o.id].homes.filter(h => h.built >= 1 && h.folk.length),
        id = `farm ${o.id} ${homes.map(h => h.i)}`;
      if (this.laid.has(id)) continue;
      for (const k of this.laid.keys()) if (k.startsWith(`farm ${o.id} `)) give(k);
      const ways = farmed(o, homes);
      this.laid.set(id, ways.map(([k]) => `${o.id} ${k}`)); // prettier-ignore
      for (const [k, l, share, wide] of ways) treads.lay(`${o.id} ${k}`, l, share, day, wide);
      return;
    }
  }
  // How bare it is there: for whoever wants to know whether people come by.
  worn = (x, z) => treads.at(x, z, today.day);
  save() {
    return treads.save(this.g.date());
  }
  load(o) {
    treads.load(o);
    this.laid.clear();
    today.day = this.g.date();
  }
}
