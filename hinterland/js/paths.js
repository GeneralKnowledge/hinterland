// The paths nobody laid (base/treads.js): the traveller's own, wherever they go often enough, and those of the people who live off the land, from
// their door to the water and into the wood (offland.js). Where nobody walks any more they grow over: after somebody has died, or moved away.
// The traveller's are kept with the game. Everybody else's are said again whenever their house is near.
import { treads, today } from './map.js';
import { trodden } from './offland.js';

const LOOKS = 1.6, // seconds between two looks at what has changed
  NEAR = 125, // as far as the ground is fine enough to show a path
  AT_ONCE = 14; // places drawn again by themselves; if there are more, the whole ground is, in the background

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
    const l = treads
      .changed(day)
      ?.filter(b => Math.hypot((b[0] + b[2]) / 2 - g.eye.x, (b[1] + b[3]) / 2 - g.eye.z) < NEAR);
    if (!l?.length) return;
    if (l.length > AT_ONCE) stage.clip.stale();
    else for (const b of l) stage.clip.patch(...b);
  }
  // Those who live alone, one house at a time.
  #homes(day) {
    const { edge } = this.g;
    for (const [id, o] of this.laid)
      if (!edge.lone.has(id)) {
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
