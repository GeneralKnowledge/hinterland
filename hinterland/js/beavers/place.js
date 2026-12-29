// The beavers' place in the wood west of the lake, as a part of the game: g.beavers. How far the dam is follows the day, unless a film says otherwise.
//   g.beavers.built = 0.4     so far and no further, until it is null again. g.beavers.flood = 1: as in the wettest spring. g.beavers.awake = 1: they are out by day as well.
//   g.beavers.shy = false     nobody frightens them; nor does anybody while a film is being watched
//   g.beavers.spots()         places from which there is something to see: { what, x, y, z, yaw, pitch }
//   g.beavers.drink()         where deer come down to the water: { x, z, yaw: which way they look }
// The ground and the water ask pond.js themselves (map.js), so ducks, swans and whoever wades in need not be told.
import { Bodies } from 'base/bodies.js';
import { wet as rained } from 'base/climate.js';
import { Rings } from 'base/splash.js';
import { hash, smooth } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { START } from '../peoples.js';
import { sample, water } from '../map.js';
import {
  DAM,
  now,
  set,
  byDay,
  across,
  on,
  reach,
  deep,
  lodge,
  shore,
  middle,
  flood,
  homely,
  swamp,
} from './pond.js';
import { Works } from './works.js';
import { Family } from './family.js';

const { hypot, sin, cos, atan2, abs, max, min, floor, random } = Math,
  SEEN = 420, // from here on the dam is there
  LIVE = 170, // and from here on they move
  STEP = 0.02, // how much more of the dam before the ground is made again
  LIFE = 0.12; // and before lilies, reeds and whoever sits in them look for their places again

export class BeaverPlace {
  constructor(g) {
    Object.assign(this, { g, own: null, awake: null, shy: true, works: null, clock: 0, laid: -1, wake: 0 });
    set((this.laid = byDay(g.date(), START)));
  }
  get built() {
    return now.built;
  }
  set built(k) {
    this.own = k;
    this.#grow();
  }
  get x() {
    return DAM.x;
  }
  get z() {
    return DAM.z;
  }
  // How dark it has to be: they come out while there is still some light, and stay until the sun is up.
  get up() {
    if (this.awake === null && this.g.ice?.at(...middle()) > 0.6) return 0; // under the ice they live on the branches they have sunk by the lodge
    return this.awake ?? smooth(0.26, 0.1, this.g.sky.sun.y);
  }
  #grow() {
    now.flood = this.flood ?? flood(this.g.date(), d => rained(d, this.g.st.seed));
    const k = this.own ?? byDay(this.g.date(), START);
    if (abs(k - now.built) < STEP && !(k === 1 && now.built < 1)) return;
    set(k);
    if (abs(k - this.laid) > LIFE || (k === 1 && this.laid < 1)) {
      this.laid = k;
      const { things } = this.g.habitats ?? {};
      things?.afresh(things.green);
    }
    if (hypot(this.g.stage.eye.x - DAM.x, this.g.stage.eye.z - DAM.z) < 900) this.g.stage.clip.stale();
  }
  #begin() {
    const { g } = this,
      { stage, woods } = { stage: g.edge.stage, woods: g.woods };
    this.works = new Works(stage, woods.homes.mat, g.grove);
    this.bodies = new Bodies(stage, woods.homes.U, { beaver: [[0x41301f, 0x5d4a36, 0xb7702a, 0x15110e], [0x35281c, 0x51402f, 0xb7702a, 0x15110e]] }, { h: sample, many: 8 }); // prettier-ignore
    this.rings = new Rings(stage, 40);
    const some = (f, n = 60) => {
        let p;
        for (let i = 0; i < n; i++) if ((p = f())) return p;
        const [x, z] = on(-8, 0);
        return { x, z };
      },
      open = (lo, hi, a, b) => () => {
        const [x, z] = on(-(a + (b - a) * random()), -40 + 80 * random()),
          d = deep(x, z);
        return d > lo && d < hi && hypot(x - lodge().x, z - lodge().z) > 5 ? { x, z } : null;
      };
    this.family = new Family({
      land: {
        h: sample,
        deep,
        level: () => now.level,
        lodge,
        // where water runs over it is where they are needed: mostly the middle, sometimes anywhere
        dam: () =>
          some(() => {
            const [a, b] = reach(),
              t = random() < 0.6 ? -10 + 22 * random() : a + (b - a) * random(),
              [x, z] = on(-1.3 - 0.5 * random(), t);
            return deep(x, z) > 0.12 ? { x, z } : null;
          }),
        heap: () => {
          const a = random() * 6.28,
            o = lodge();
          return homely() < 0.05
            ? this.family.land.dam()
            : { x: o.x + sin(a) * (o.r + 0.1), z: o.z + cos(a) * (o.r + 0.1) };
        },
        bank: () =>
          some(() => {
            const p = open(0.02, 0.4, 4, 60)(),
              d = p ? now.level - sample(p.x, p.z) : 0;
            return d > 0.03 && d < 0.15 ? p : null;
          }, 300),
        pool: () => some(open(0.45, 9, 5, 55)),
        near: (x, z) => {
          for (let r = 2; r < 60; r += 2)
            for (let i = 0, a = random() * 6; i < 10; i++)
              if (deep(x + r * sin(a + i * 0.628), z + r * cos(a + i * 0.628)) > 0.6)
                return { x: x + (r + 2) * sin(a + i * 0.628), z: z + (r + 2) * cos(a + i * 0.628) };
          return some(open(0.5, 9, 5, 40));
        },
      },
      wood: () => this.works.wood(),
      fell: t => this.works.fell(t),
      say: (what, b) => this.#say(what, b),
    });
    this.family.settle(this.up);
  }
  #say(what, b) {
    const { g } = this,
      { eye } = g.stage,
      [dx, dz] = [b.x - eye.x, b.z - eye.z],
      d = hypot(dx, dz),
      side = sin(atan2(dx, -dz) + eye.yaw) * 0.7;
    if (what === 'slap') {
      for (const r of [3.4, 2.2, 1.2])
        this.rings.add(b.x + sin(b.yaw) * 0.5, now.level, b.z + cos(b.yaw) * 0.5, r, 0.8, 1.2 + r * 0.5);
      if (d < 120) g.sound?.slap?.(0.9 / (1 + (d / 22) ** 2), side);
      if (!g.st.seen.beaver && g.shell?.playing) {
        g.st.seen.beaver = 1;
        g.hint('A slap of the tail, and they are all gone. Stand still, and they will come back.', 6);
      }
    } else if (what === 'set') this.rings.add(b.x, now.level, b.z, 1.3, 0.5);
    else if (what === 'fall' && d < 160) g.sound?.slap?.(0.5 / (1 + (d / 30) ** 2), side);
  }
  hide() {
    this.bodies?.draw([]);
    this.rings?.update(9);
  }
  step(dt) {
    const { g } = this,
      { eye } = g.stage,
      d = hypot(eye.x - DAM.x, eye.z - DAM.z);
    this.#grow();
    if (d > SEEN) {
      this.away = true;
      if (this.works) this.hide();
      return;
    }
    if (!this.works) this.#begin();
    const f = this.family;
    if (this.away || (this.was ?? 0) + 0.2 < g.date() - 0) f.settle(this.up); // somebody has just come, or hours have gone by at once
    this.away = false;
    this.was = g.date();
    this.clock += dt;
    if (d < LIVE + 90) {
      const { st } = g,
        seen =
          !this.shy || g.watch?.on || g.flight?.on
            ? null
            : { x: st.x, z: st.z, still: hypot(st.x - (this.sx ?? 0), st.z - (this.sz ?? 0)) < 0.4 * dt };
      [this.sx, this.sz] = [st.x, st.z];
      for (let left = min(dt, 0.6); left > 1e-4; left -= 0.1) f.update(min(0.1, left), this.up, seen);
      // a wake behind whoever swims
      if ((this.wake -= dt) < 0) {
        this.wake = 0.42;
        for (const b of f.out)
          if (b.swim && b.v > 0.25 && b.under < 0.5)
            this.rings.add(
              b.x + sin(b.yaw) * 0.25 * b.size,
              now.level,
              b.z + cos(b.yaw) * 0.25 * b.size,
              0.6 + 0.9 * b.v * b.size,
              0.24,
              2.3,
            );
      }
    }
    const T = this.clock,
      out = f.out.filter(b => b.under < 0.93);
    this.works.update(
      dt,
      out
        .filter(b => b.load || (b.do === 'eat' && b.food < 0.97))
        .map(b => {
          const eats = b.do === 'eat',
            k = (eats ? 0.27 : 0.47) * b.size;
          return {
            x: b.x - sin(b.yaw) * k,
            y: b.y + (eats ? 0.44 : b.swim ? 0.2 : 0.19) * b.size,
            z: b.z - cos(b.yaw) * k,
            // a branch in the water trails along its side
            yaw: b.yaw + (b.swim ? 0.55 : 1.3),
            tip: b.swim ? -0.06 : 0,
            long: eats ? 0.45 : b.load * 1.25,
            thick: eats ? 0.02 : 0.045,
          };
        }),
      (x, z) => this.#say('fall', { x, z }),
    );
    this.rings.update(dt);
    this.bodies.draw(
      out.map(b => ({
        kind: 'beaver',
        coat: b.id % 2,
        x: b.x,
        y: b.y + (b.swim ? 0.012 * sin(T * 1.9 + b.id * 2) : 0),
        z: b.z,
        yaw: b.yaw,
        size: b.size,
        step: b.step,
        v: b.swim ? 0.5 : b.v,
        low:
          b.do === 'gnaw'
            ? 0.3 + 0.22 * sin(T * 12 + b.id)
            : b.do === 'eat'
              ? 0.45 + 0.1 * sin(T * 9 + b.id)
              : b.do === 'groom'
                ? 0.6 + 0.3 * sin(T * 2.3)
                : b.do === 'push'
                  ? 0.35
                  : 0,
        look: b.do === 'drift' || b.do === 'groom' ? 0.6 * sin(T * 0.4 + b.id * 3) : 0,
        tail: b.tail,
        tip: b.tip,
        seed: b.id,
      })),
    );
  }
  drink() {
    // on the far side from the dam, where it goes in gently
    const a = atan2(-sin(DAM.way), -cos(DAM.way)) + 0.75,
      p = shore(a, 0.4);
    return { x: p.x, z: p.z, yaw: a };
  }
  spots() {
    const at = (what, x, z, tx, tz, ty, high = 1.5) => {
        const y = max(sample(x, z), deep(x, z) > 0 ? now.level : water(x, z)) + high,
          d = hypot(tx - x, tz - z);
        return { what, x, y, z, yaw: atan2(x - tx, z - tz), pitch: atan2(ty - y, d) };
      },
      o = lodge(),
      m = middle(),
      far = shore(atan2(m[0] - DAM.x, m[1] - DAM.z) + 0.35, 2),
      side = shore(atan2(sin(DAM.way + 1.5), cos(DAM.way + 1.5)), 1.5),
      w = this.works?.wood() ?? [],
      tree = w.find(q => !q.lies) ?? w[0],
      d = this.drink(),
      wet = swamp();
    return [
      at('marsh', wet.x + 9, wet.z + 5, wet.x - 6, wet.z - 4, now.level + 0.2, 1.6),
      at('dam', ...on(15, 1), ...on(0, -1), now.level - 0.7, 0.9),
      at('crest', ...on(-1.5, reach()[1] - 3), ...on(-3, -8), now.level, 1.1),
      at('pond', far.x, far.z, ...on(-6, 0), now.level, 1.7),
      at('lodge', o.x + 9 * sin(o.door + 0.7), o.z + 9 * cos(o.door + 0.7), o.x, o.z, now.level + 0.5, 0.55),
      at('shore', side.x, side.z, o.x, o.z, now.level + 0.3, 1.2),
      ...(tree
        ? [at('tree', tree.x + 3.4, tree.z + 2.6, tree.x, tree.z, sample(tree.x, tree.z) + 0.5, 0.8)]
        : []),
      at('drink', d.x + 7 * cos(d.yaw), d.z - 7 * sin(d.yaw), d.x, d.z, now.level + 0.7, 1.3),
      at('above', ...on(34, 30), ...on(-18, -4), now.level, 26),
    ];
  }
}
