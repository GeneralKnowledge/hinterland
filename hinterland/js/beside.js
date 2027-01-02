// Animals that go with somebody of their own accord, on no rope: a goose that has taken to the traveller, or to one of the people of a village, and a wolf
// that was brought up by hand (happens.js, wolf.js). Only how they walk is here; whose they are and what they eat is for whoever put them here. They are
// drawn with the animals of the yards, and the wolf with the wolves of the wood.
//   put(id, { kind, size, x, z, coat })   one of them, or the same one again, with what has changed
//   b.with = () => ({ x, z, yaw })         whom it goes with; b.job = { x, z, stop, v, look }: what it is about instead, as with the hound
import { habit } from 'base/atease.js';
import { own } from 'base/herds.js';

const { hypot, max, min, sin, cos, atan2, exp } = Math,
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  // walk, run: how fast; stop: how near it keeps; way: whose ways it has when nothing is happening
  HOW = {
    goose: { walk: 0.6, run: 4.2, stop: 1.7, way: 'fowl', flaps: true },
    cat: { walk: 0.8, run: 7, stop: 1.6, way: 'cat' },
    pig: { walk: 0.8, run: 6, stop: 1.8, way: 'boar' },
    goat: { walk: 0.8, run: 7, stop: 1.6, way: 'goat' },
    dog: { walk: 0.9, run: 8, stop: 1.7, way: 'dog' },
    wolf: { walk: 1.1, run: 9.2, stop: 2.1, way: 'wolf' },
  },
  LOST = 75, // further off than this it comes after by itself, and is there again
  SEEN = 150;

export class Beside {
  constructor(g) {
    this.g = g;
    this.all = new Map();
    this.t = 0;
    const near = wolf => () => (this.hidden ? [] : [...this.all.values()].filter(b => (b.kind === 'wolf') === wolf && hypot(b.x - g.st.x, b.z - g.st.z) < SEEN)); // prettier-ignore
    g.yard.farm.guests.push(near(false));
    g.rovers.guests.push(near(true));
  }
  // and whatever else there is to its looks (base/strain.js): pattern, pied, patch, shade, warm, girth; pace: how quick it is beside others of its kind, top: in metres a second, from: how soon
  put(id, { kind, size = 1, x, z, coat = 0, ...look }) {
    let b = this.all.get(id);
    if (!b) {
      const s = own(id, 21);
      b = { id, kind, x, z, y: this.g.sample(x, z), yaw: s * 6.28, v: 0, step: s * 9, low: 0, lie: 0, look: 0, hop: 0, wag: 0, seed: s, coat, mark: -1, pied: 0, o: { id, kind }, calm: 0, near: true }; // prettier-ignore
      this.all.set(id, b);
    }
    b.size = size;
    return Object.assign(b, look);
  }
  get(id) {
    return this.all.get(id) ?? null;
  }
  drop(id) {
    this.all.delete(id);
  }
  clear() {
    this.all.clear();
  }
  step(dt) {
    this.t += dt;
    dt = min(dt, 0.1);
    for (const b of this.all.values()) this.#one(b, dt);
  }
  #one(b, dt) {
    const H = HOW[b.kind],
      { g } = this,
      who = b.with?.();
    if (!who && !b.job) return;
    const goal = b.job ?? who,
      d = hypot(goal.x - b.x, goal.z - b.z),
      stop = b.job ? (b.job.stop ?? 1) : H.stop + 0.5 * b.seed;
    if (!b.job && d > LOST) {
      // it has come after by itself, and nobody saw how
      const a = (who.yaw ?? 0) + 0.9 * (b.seed - 0.5);
      Object.assign(b, { x: who.x + sin(a) * 22, z: who.z + cos(a) * 22 });
      b.y = g.sample(b.x, b.z);
      return;
    }
    // it sets off when they are some way ahead, and is content again beside them
    if (d > stop + 2.4 || (b.job && d > stop + 0.3)) b.going = true;
    if (d < stop) b.going = false;
    if (b.going) {
      b.calm = 0;
      b.doing = null;
      const v = min(
        (b.top ?? H.run * (b.pace ?? 1)) * (0.6 + 0.4 * min(1, b.size)),
        b.job?.v ?? 99,
        0.5 + 0.95 * max(0, d - stop + 0.4),
      );
      return this.#walks(b, dt, v, atan2(b.x - goal.x, b.z - goal.z), H, 0);
    }
    b.calm += dt;
    if (b.job?.look) {
      // it stands, and looks where it looks
      const { look } = b.job;
      return this.#walks(b, dt, 0, atan2(b.x - look.x, b.z - look.z), H, 0, true);
    }
    const how = habit(b, dt, { way: H.way, mood: b.calm > 25 ? 'rest' : b.size < 0.75 && b.kind !== 'goose' ? 'young' : 'graze', mates: [], walk: H.walk, home: { x: goal.x, z: goal.z, r: stop + 1.2 }, sits: true }); // prettier-ignore
    this.#walks(b, dt, max(0, how.v), how.yaw, H, how.low);
    b.lie += (how.lie - b.lie) * (1 - exp(-dt * 2));
    b.hop = how.hop ?? 0;
    b.look += (max(-1, min(1, how.look ?? 0)) - b.look) * (1 - exp(-dt * 3));
  }
  #walks(b, dt, v, to, H, low, turns = false) {
    const { g } = this,
      small = b.kind === 'goose' || b.kind === 'cat';
    if (v > 0.1) {
      b.lie *= exp(-dt * 7);
      b.look *= exp(-dt * 3);
      if ((b.see = (b.see ?? 0) - dt) < 0) {
        b.see = 0.2;
        b.turn = 0;
        for (const { d: t } of g.grove.around(b.x - sin(b.yaw) * 1.6, b.z - cos(b.yaw) * 1.6, 1.4)) {
          const a = wrap(atan2(b.x - t.x, b.z - t.z) - b.yaw);
          if (Math.abs(a) < 1.3) b.turn -= Math.sign(a || 1) * (1.3 - Math.abs(a));
        }
        b.turn = max(-1.2, min(1.2, b.turn));
      }
      to += b.turn ?? 0;
    }
    if (v > 0.1 || b.v > 0.1 || turns) b.yaw += wrap(to - b.yaw) * (1 - exp(-dt * (v > 2 ? 6 : 4)));
    b.v = min(b.v + (v - b.v) * (1 - exp(-dt * 5)), b.v + (b.from ?? 8) * dt);
    if (b.v < 0.02) b.v = 0;
    b.x -= sin(b.yaw) * b.v * dt;
    b.z -= cos(b.yaw) * b.v * dt;
    b.y += (max(g.sample(b.x, b.z), g.water(b.x, b.z) - 0.35 * b.size) - b.y) * (1 - exp(-dt * 14));
    b.low += (low - b.low) * (1 - exp(-dt * 4));
    b.step += dt * (small ? b.v * 16 : b.v < 3 ? b.v * 5.4 : 11 + b.v * 0.5);
    b.hop = H.flaps && b.v > 2 ? 0.16 * Math.abs(sin(b.step * 0.55)) : 0;
  }
}
