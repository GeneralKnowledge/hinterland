// A family of beavers at their pond, from dusk to dawn: what each of them does next, and how it gets there. Nobody gives them a round to go. Each looks at what
// there is to do (water running over the dam, a trunk with bark left on it, a tree half through) and at how hungry and how tired it is, and picks.
// Two old ones, two from last year who help, two young that mostly follow. By day they sleep in the lodge, whose door is under water. No drawing in it.
//   land: { h(x, z), deep(x, z), level(), dam(): a place at the dam on the pond's side, lodge(): { x, z, r }, bank(): a place in the shallows, pool(): one in open water, near(x, z): the nearest deep water }
import { apart } from 'base/together.js';
const { hypot, sin, cos, atan2, min, max, abs, PI } = Math,
  SWIM = 0.24, // from this depth on they float
  turned = a => atan2(sin(a), cos(a));

export class Family {
  constructor({
    land,
    wood,
    fell,
    say = () => {},
    rand = Math.random,
    sizes = [1.05, 1, 0.74, 0.7, 0.42, 0.4],
  }) {
    Object.assign(this, { land, wood, fell, say, rand });
    this.list = sizes.map((size, i) => ({
      id: i,
      size,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      v: 0,
      step: 0,
      do: 'sleep',
      wait: 0,
      under: 1,
      tail: 0,
      load: 0,
      tip: 0,
      food: 0.2 + 0.5 * rand(),
      out: false,
    }));
    this.up = false;
  }
  get out() {
    return this.list.filter(b => b.out);
  }
  // awake 0..1: how dark it is, or how much they feel like it. who: { x, z, still }: somebody they might see, or null.
  update(dt, awake, who) {
    const up = awake > (this.up ? 0.3 : 0.45);
    if (up !== this.up) {
      this.up = up;
      // they come out one after another, the old ones first
      if (up) for (const b of this.list) b.wait = (2 + 9 * b.id) * (0.4 + this.rand());
    }
    for (const b of this.list) this.#one(b, dt, who);
  }
  // As if they had been at it for a while, all over the pond, when somebody arrives in the night.
  settle(awake) {
    this.up = awake > 0.4;
    for (const b of this.list) {
      if (!this.up) {
        Object.assign(b, { do: 'sleep', out: false, load: 0 });
        continue;
      }
      const p = this.rand() < 0.3 ? this.land.bank() : this.land.pool();
      Object.assign(b, { ...p, out: true, under: 0, do: 'think', load: 0, wait: 0, yaw: this.rand() * 6.28 });
    }
  }
  #home(b) {
    const o = this.land.lodge(),
      a = o.door + 0.5 * (this.rand() - 0.5);
    return { x: o.x + sin(a) * (o.r + 0.6), z: o.z + cos(a) * (o.r + 0.6) };
  }
  // Towards a place, swimming where it is deep and walking where it isn't; true when it is there.
  #go(b, to, dt, near = 0.5) {
    const { land } = this,
      dx = to.x - b.x,
      dz = to.z - b.z,
      d = hypot(dx, dz),
      deep = land.deep(b.x, b.z) > SWIM;
    if (d < near) {
      b.v *= Math.exp(-dt * 6);
      return true;
    }
    let want = atan2(-dx, -dz);
    // round the lodge, and round a corner of land if there is water beside it
    const o = land.lodge(),
      lx = o.x - b.x,
      lz = o.z - b.z,
      l = hypot(lx, lz);
    if (l < o.r + 2 && l < d && hypot(to.x - o.x, to.z - o.z) > o.r) {
      const off = turned(want - atan2(-lx, -lz));
      if (abs(off) < 1.35) want = atan2(-lx, -lz) + (off < 0 ? -1.45 : 1.45);
    } else if (
      deep &&
      d > 4 &&
      land.deep(b.x - sin(want) * 3, b.z - cos(want) * 3) < SWIM &&
      land.deep(to.x, to.z) > SWIM
    )
      for (const e of [0.5, -0.5, 1, -1, 1.5, -1.5])
        if (land.deep(b.x - sin(want + e) * 3, b.z - cos(want + e) * 3) > SWIM) {
          want += e;
          break;
        }
    // nobody swims along a ruler
    if (d > 3 && b.do !== 'flee') want += 0.35 * sin(b.step * 0.11 + b.id * 2.4) * min(1, (d - 3) / 5);
    const turn = turned(want - b.yaw),
      quick = deep ? 2 : 3;
    b.yaw += max(-quick * dt, min(quick * dt, turn));
    const top =
      (deep ? (b.load ? 0.75 : 1.0) : b.load ? 0.5 : 0.7) *
      (0.75 + 0.25 * b.size) *
      (b.do === 'flee' ? 2.4 : 1) *
      (1 - 0.75 * min(1, abs(turn)));
    b.v += (min(top, d * 1.5 + 0.1) - b.v) * (1 - Math.exp(-dt * 3));
    const s = min(b.v * dt, d);
    b.x -= sin(b.yaw) * s;
    b.z -= cos(b.yaw) * s;
    b.step += (s / 0.4 / b.size) * PI;
    return false;
  }
  #set(b, what, wait = 0, o = {}) {
    Object.assign(b, { do: what, wait, to: null, ...o });
  }
  #flee(b) {
    const w = this.land.near(b.x, b.z);
    if (b.do === 'gnaw' && !b.at.lies) b.half = { t: b.at.t, left: b.wait }; // it will go on where it left off
    b.load = b.swim ? b.load : 0; // on land it lets go of what it has
    this.#set(b, 'flee', 7 + 9 * this.rand(), { to: w });
  }
  #one(b, dt, who) {
    const { land, rand } = this;
    b.tail = max(0, b.tail - dt * 1.7);
    if (b.do === 'sleep') {
      b.out = false;
      b.food -= dt / 4000;
      if (this.up && (b.wait -= dt) < 0) {
        Object.assign(b, this.#home(b), { out: true, under: 1, v: 0.4, yaw: rand() * 6.28 });
        b.yaw = atan2(-(b.x - land.lodge().x), -(b.z - land.lodge().z));
        this.#set(b, 'rise', 2 + 2 * rand());
      }
      return;
    }
    const h = land.deep(b.x, b.z);
    b.swim = h > SWIM * (0.5 + 0.5 * b.size);
    const down = (b.do === 'flee' && h > 0.5) || b.do === 'dive' || (b.do === 'rise' && b.wait > 1.4) ? 1 : 0;
    b.under += (down - b.under) * (1 - Math.exp(-dt * (down ? 3 : 1.6)));
    b.y = b.swim ? land.level() - 0.2 * b.size - min(0.75, h * 0.7) * b.under : land.h(b.x, b.z);
    const tip =
      b.do === 'gnaw' && !b.at?.lies
        ? 0.75
        : b.do === 'eat' || b.do === 'groom'
          ? 0.62
          : b.do === 'push'
            ? 0.28
            : 0;
    b.tip += (tip * (b.swim ? 0 : 1) - b.tip) * (1 - Math.exp(-dt * 3.5));
    b.food -= dt / 260;
    if (who && b.do !== 'flee' && b.do !== 'dive' && hypot(who.x - b.x, who.z - b.z) < (who.still ? 5 : 11)) {
      // one slap of the tail tells the others, and all of them are gone
      if (b.swim) b.tail = 1;
      this.say(b.swim ? 'slap' : 'run', b);
      for (const o of this.list)
        if (o.out && o.do !== 'flee' && hypot(o.x - b.x, o.z - b.z) < 32) this.#flee(o);
    }
    if (!this.up && !b.load && !['flee', 'home', 'dive'].includes(b.do) && rand() < dt * 0.12)
      this.#set(b, 'home');
    b.wait -= dt;
    switch (b.do) {
      case 'rise':
        this.#go(b, { x: b.x - sin(b.yaw) * 3, z: b.z - cos(b.yaw) * 3 }, dt);
        if (b.wait < 0) this.#set(b, 'think');
        return;
      case 'flee':
        if (this.#go(b, b.to, dt, 1.2)) b.v *= 0.9;
        if (b.wait < 0) this.#set(b, b.load ? 'carry' : 'drift', 5 + 8 * rand());
        return;
      case 'home':
        b.to ??= this.#home(b);
        if (this.#go(b, b.to, dt, 0.7)) this.#set(b, 'dive', 2.2);
        return;
      case 'dive':
        // in at the door
        this.#go(b, land.lodge(), dt, land.lodge().r * 0.75);
        if (b.wait < 0) this.#set(b, 'sleep', 20);
        return;
      case 'drift': // floats about, looks round
        b.to ??= land.pool();
        if (this.#go(b, b.to, dt, 1)) b.to = rand() < dt * 0.4 ? null : b.to;
        if (b.wait < 0) this.#set(b, 'think');
        return;
      case 'follow': {
        const m = this.list[b.id % 2];
        if (!m.out || !m.swim || b.wait < 0) return this.#set(b, 'think');
        this.#go(
          b,
          { x: m.x + sin(m.yaw) * (0.9 + 0.5 * (b.id - 4)), z: m.z + cos(m.yaw) * (0.9 + 0.5 * (b.id - 4)) },
          dt,
          0.35,
        );
        return;
      }
      case 'graze': // to a place in the shallows, with a twig or a lily root; then it sits and eats
        b.to ??= land.bank();
        if (this.#go(b, b.to, dt, 0.4)) this.#set(b, 'eat', 14 + 22 * rand());
        return;
      case 'eat':
        b.v = 0;
        b.food = min(1, b.food + dt / 24);
        if (b.wait < 0) this.#set(b, rand() < 0.5 ? 'groom' : 'think', 5 + 8 * rand());
        return;
      case 'groom':
        b.v = 0;
        if (b.wait < 0) this.#set(b, 'think');
        return;
      case 'fetch': {
        const w = b.at;
        if (!this.#go(b, w, dt, 0.42 + w.r)) return;
        b.v = 0;
        this.#set(b, 'gnaw', w.lies ? 5 + 6 * rand() : b.half?.t === w.t ? b.half.left : 26 + 90 * w.r, {
          at: w,
        });
        return;
      }
      case 'gnaw':
        b.v = 0;
        b.yaw += max(-2 * dt, min(2 * dt, turned(atan2(-(b.at.x - b.x), -(b.at.z - b.z)) - b.yaw)));
        if ((b.chew = (b.chew ?? 0) + dt) > 0.5) {
          b.chew = -0.25 * rand();
          this.say('gnaw', b);
        }
        if (b.wait > 0) return;
        if (!b.at.lies) {
          this.fell(b.at.t);
          this.#flee(b); // it runs when the tree begins to go, and comes back for the branches
          b.wait = 9;
          return;
        }
        this.#set(b, 'carry', 0, { load: 0.7 + 1.0 * rand() * b.size });
        return;
      case 'carry':
        if (!b.to) {
          // not where another one is already pushing its stick in
          const f = rand() < 0.76 ? () => land.dam() : () => land.heap();
          b.to = apart([f(), f(), f()], this.list.flatMap(o => (o !== b && o.out ? [o.to ?? o] : [])), rand); // prettier-ignore
        }
        if (!this.#go(b, b.to, dt, 0.5)) return;
        this.#set(b, 'push', 2.6 + 1.6 * rand());
        return;
      case 'push':
        // it shoves the stick in between the others, with its whole weight
        b.v = 0.12 * max(0, sin(b.wait * 4));
        if (b.wait > 0) return;
        b.load = 0;
        this.say('set', b);
        this.done = (this.done ?? 0) + 1;
        this.#set(b, rand() < 0.35 ? 'mud' : 'think', 4);
        return;
      case 'mud': // down to the bottom for a paw full, and up against the dam with it
        b.to ??= { x: b.x, z: b.z };
        b.under = max(b.under, 0.75 * min(1, max(0, b.wait - 1)));
        if (b.wait < 0) this.#set(b, 'think');
        return;
      default:
        return this.#choose(b);
    }
  }
  // What next? Everything there is, weighed for this one; and some luck, as nobody always does the sensible thing.
  #choose(b) {
    const { rand } = this,
      old = b.size > 0.9,
      young = b.size < 0.5,
      woods = young ? [] : this.wood(),
      busy = this.list.filter(o => o !== b && o.at && ['fetch', 'gnaw'].includes(o.do)).map(o => o.at.t),
      lying = woods.filter(w => w.lies && !busy.includes(w.t)),
      tree = woods.find(w => !w.lies && !busy.includes(w.t)),
      l = [
        ['graze', 1.5 * (1 - b.food) + (young ? 0.2 : 0)],
        ['drift', young ? 0.6 : 0.3],
        ['follow', young ? 0.95 : 0],
        ['fetch', lying.length ? 0.95 : 0],
        ['fell', old && tree ? 0.8 : 0],
      ].map(([k, v]) => [k, v > 0 ? v * (0.45 + rand()) : -1]);
    const k = l.reduce((a, c) => (c[1] > a[1] ? c : a))[0];
    if (k === 'fetch')
      return this.#set(b, 'fetch', 0, {
        at: lying.sort(
          (p, q) => hypot(p.x - b.x, p.z - b.z) * (0.6 + rand()) - hypot(q.x - b.x, q.z - b.z),
        )[0],
      });
    if (k === 'fell') return this.#set(b, 'fetch', 0, { at: tree });
    this.#set(b, k, 12 + 22 * rand(), { at: null });
  }
}
