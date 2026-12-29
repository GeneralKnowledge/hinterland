// Herons at the water of the green lands; how they behave is base/waders.js. One keeps to each stretch of shore. On the lake it stands where the shoals are nearest to
// the bank just then (shoals.js), so that it shows a fisherman where to throw the line; elsewhere wherever frogs sit. Nothing of it is saved.
import { Waders, DEEP } from 'base/waders.js';
import { cry } from 'base/calls.js';
import { hash, smooth } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { sample, water } from './map.js';
import { shares, WEALD, VERDURE } from './lands.js';
import { herons as season } from './treetops.js';

const { sin, cos, hypot, floor, min } = Math,
  NEAR = 230,
  SIDE = 320; // one heron to so much water

export class Herons extends Waders {
  constructor(g) {
    super(
      g.edge.stage,
      g.woods.homes.U,
      {
        h: sample,
        level: (x, z) => water(x, z),
        dark: () => smooth(0.02, -0.12, g.sky.sun.y),
        trees: (x, z, r, n) => g.grove.tops(x, z, r, n),
        shore: (x, z) => this.shore(x, z),
        nests: at => this.nests(at),
      },
      {
        many: TOUCH ? 1 : 2,
        ring: (x, z, size) => g.life?.play?.water?.ring?.(x, z, size),
        call: (what, x, y, z) => {
          const { eye } = g.stage,
            [dx, dz] = [x - eye.x, z - eye.z];
          cry(g.sound, what, 0.4, 1 / (1 + (hypot(dx, dz) / 45) ** 2), sin(Math.atan2(dx, -dz) + eye.yaw) * 0.7); // prettier-ignore
        },
      },
    );
    this.g = g;
    this.wait = 0;
    this.onSeen = f => this.#hint(f);
  }
  #hint(f) {
    const { g } = this;
    if (!(f.place?.fish > 0.6) || g.st.seen.heron || !g.shell?.playing) return;
    g.st.seen.heron = 1;
    g.hint('A heron, standing quite still. It knows where the fish are.', 6);
  }
  #banks(x, z, r) {
    const { land } = this.g.smalls;
    return ['bank', 'reeds'].flatMap(k => land.places(k, x, z, r));
  }
  // The tree tops by that water in which they have their nests, from the end of winter until midsummer.
  nests(at) {
    const { treetops } = this.g;
    if (!treetops) return [];
    if (!season(treetops.day)) return [];
    // asked again now and then, and soon while the trees over there are not planted yet; what was found once stays
    const now = performance.now();
    if (!(now < at.until)) {
      const l = treetops.heronry(at);
      if (l.length || !at.own) at.own = l;
      at.until = now + (l.length ? 60e3 : 1e3);
    }
    return at.own;
  }
  // A place in the shallows by the bank nearest to (x, z): out from it as far as a heron's legs are long.
  shore(x, z) {
    const l = this.#banks(x, z, 60);
    if (!l.length) return null;
    const p = l.reduce((a, b) => (hypot(b.x - x, b.z - z) < hypot(a.x - x, a.z - z) ? b : a)),
      depth = (X, Z) => water(X, Z) - sample(X, Z);
    let yaw = 0,
      best = -1e9;
    for (let i = 0; i < 12; i++) {
      const a = i * 0.5236,
        d =
          min(1, depth(p.x - sin(a) * 2, p.z - cos(a) * 2)) +
          min(1, depth(p.x - sin(a) * 4, p.z - cos(a) * 4));
      if (d > best) [best, yaw] = [d, a];
    }
    if (best < 0.25) return null;
    for (let d = -1.5; d < 5; d += 0.25) {
      const X = p.x - sin(yaw) * d,
        Z = p.z - cos(yaw) * d,
        q = depth(X, Z);
      if (q < 0.08) continue;
      if (q > DEEP) return null;
      const s = (this.g.shoals?.lake() ?? []).reduce((m, o) => min(m, hypot(o.x - X, o.z - Z)), 1e9);
      return { x: X, z: Z, yaw, fish: s < 1e9 ? smooth(60, 12, s) : 0.35 };
    }
    return null;
  }
  // Which stretches near here have one: the middle of a square of land in which there is any shore.
  #look() {
    const { st } = this.g,
      w = shares(st.x, st.z),
      want = [];
    if (w[WEALD] + w[VERDURE] > 0.5)
      for (let i = floor((st.x - NEAR) / SIDE); i <= floor((st.x + NEAR) / SIDE); i++)
        for (let j = floor((st.z - NEAR) / SIDE); j <= floor((st.z + NEAR) / SIDE); j++) {
          const id = i + ',' + j;
          if (hash(i, j, 2760) > 0.75) continue;
          const l = this.#banks((i + 0.5) * SIDE, (j + 0.5) * SIDE, SIDE * 0.6);
          if (l.length < 3) continue;
          const p = l[floor(hash(j, i, 2761) * l.length)],
            d = hypot(p.x - st.x, p.z - st.z);
          if (d < NEAR) want.push({ id, d, x: p.x, z: p.z, r: 70 });
        }
    want.sort((a, b) => a.d - b.d).splice(this.list.length);
    for (const f of this.list) if (f.at && !want.some(p => p.id === f.at.id) && hypot(f.birds[0].x - st.x, f.birds[0].z - st.z) > NEAR * 0.8) this.put(f, null); // prettier-ignore
    this.who = st;
    for (const p of want) {
      if (this.list.some(f => f.at?.id === p.id)) continue;
      const f = this.list.find(f => !f.at);
      if (f) this.put(f, p);
    }
  }
  step(dt, v) {
    if ((this.wait -= dt) < 0) {
      this.wait = 2.5;
      this.#look();
    }
    if (this.list.some(f => f.at) || this.shown.length) this.update(dt, this.g.st, v);
  }
}
