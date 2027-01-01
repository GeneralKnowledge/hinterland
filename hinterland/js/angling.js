// Fishing for everybody: a rod cut with a knife (js/traps.js), and any water with fish in it. The line, the float and the fight with the fish are those of
// the fisherman's life (js/life/water.js); which kinds bite follows from the shoals one can see there (js/shoals.js), and how many are left from the same
// book as the fish traps (`pool` and `stock` in js/traps.js), so that a pool that is fished out stays so for weeks.
//   st.kit.rod     whether there is a rod        st.bag.fish    what has been caught and not eaten yet, { trout: 1 }
//   st.bag.fresh   the day of the oldest of it: raw fish does not keep
import { Water } from './life/water.js';
import { KINDS, count, named } from './life/fish.js';
import { sample, water } from './map.js';

export const KEEPS = 2.5; // days until raw fish is only good for crows
const NEAR = 20,
  LEAST = 0.28, // how deep it has to be for a hook
  // what is caught where one sees something that has no line of its own in fish.js. Minnows are too small for the hook.
  AS = { bream: 'roach', minnow: null, salmon: null },
  BIG = {
    roach: 'It would go in a cup, nearly.',
    perch: 'Mind the fin on its back.',
    trout: 'Spotted all over, and very cold.',
    pike: 'As long as your arm, and it is looking at you.',
  },
  cap = s => s[0].toUpperCase() + s.slice(1);

// Which kinds of KINDS live at a place, out of the shoals near it, [{ kind, x, z }] nearest first: { lives: Set, shoal }.
export function living(near) {
  const shoal = near
    .map(q => ({ ...q, kind: q.kind in AS ? AS[q.kind] : q.kind }))
    .filter(q => q.kind && q.kind in KINDS);
  return { lives: new Set(shoal.map(q => q.kind)), shoal };
}
// How long it has been in the bag: 'fresh', 'soon' (it had better be eaten today) or 'off'.
export const state = (since, day) =>
  day - since > KEEPS ? 'off' : day - since > KEEPS - 1 ? 'soon' : 'fresh';

export class Angling {
  constructor(g) {
    Object.assign(this, { g, wait: 0, at: null });
    // `lake` counts fish as life/fish.js does; here it is put together from the shares in the book of the traps
    this.s = { boat: null, fish: {}, lake: null };
  }
  #water() {
    const { g } = this;
    return (this.w ??= new Water(g, {
      s: this.s,
      least: LEAST,
      far: [5, 19], // whoever stands on a bank can't row to them, so they come to the bait
      casts: [7.5, 5.5, 4, 2.8],
      level: () => this.at?.level ?? 0,
      at: () => this.at ?? { x: 0, z: 0, r: 1 },
      shoals: () => this.at?.shoal ?? [],
      say: (line, n) => g.hint(line, n),
      caught: kind => this.#caught(kind),
      blocked: () => false,
    }));
  }
  get line() {
    return this.w?.line ?? null;
  }
  get fish() {
    return (this.g.st.bag.fish ??= {});
  }
  // What there is to catch at (x, z), as #water wants it; null where nothing lives.
  #look(x, z) {
    const { g } = this,
      pool = g.traps.pool(x, z);
    if (!pool) return null;
    const { lives, shoal } = living(g.shoals.homes(x, z, NEAR));
    if (!lives.size) return null;
    const { n } = g.traps.stock(pool),
      lake = {};
    for (const k in KINDS) lake[k] = lives.has(k) ? n[k] * KINDS[k].most : 0;
    return { x, z, r: NEAR, level: pool.level, pool, shoal, lake };
  }
  // The nearest water in front that a line would reach: [x, z] or null.
  #reach(yaw) {
    const { st } = this.g;
    for (const d of [4, 5.5, 7.5, 2.8]) {
      const x = st.x - Math.sin(yaw) * d,
        z = st.z - Math.cos(yaw) * d;
      if (water(x, z) - sample(x, z) > LEAST) return [x, z];
    }
    return null;
  }
  hands(st) {
    const { g } = this,
      l = [];
    if (this.line || !st.kit.rod || st.savage || g.life.now?.water || g.traps.carve.on || g.crowd.hunted)
      return l;
    if (!this.#reach(st.yaw)) return l;
    l.push({ d: 2.3, label: 'Cast a line', act: () => this.cast() });
    return l;
  }
  // The nearest water to a place that has something in it for a hook: { x, z }, or null.
  nearest(x, z, far = 420) {
    for (let d = 10; d <= far; d += 12)
      for (let i = 0; i < 12 + d / 12; i++) {
        const a = (i / Math.floor(12 + d / 12)) * 6.2832,
          [u, w] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
        if (water(u, w) - sample(u, w) > 0.5 && this.#look(u, w)) return { x: u, z: w };
      }
    return null;
  }
  cast() {
    const { g } = this,
      p = this.#reach(g.st.yaw);
    if (!p) return g.hint('There is no water deep enough there.', 3);
    const at = this.#look(...p);
    if (!at) return g.hint('You look for a while. Nothing lives here that would take a hook.', 5);
    this.at = at;
    this.s.lake = at.lake;
    this.s.fish = this.fish;
    this.arm = g.st.sword;
    g.st.sword = 0;
    if (!this.#water().cast()) return this.#down();
    this.from = { x: g.st.x, z: g.st.z };
  }
  // The hands are free again.
  #down() {
    const { st } = this.g;
    if (this.arm && !st.sword && st.arms.includes(this.arm)) st.sword = this.arm;
    this.arm = null;
  }
  // The big button, while a line is out.
  strike() {
    if (!this.line) return false;
    this.w.pull();
    return true;
  }
  get word() {
    return this.line ? this.w.word : null;
  }
  #caught(kind) {
    const { g, at } = this,
      { bag } = g.st;
    g.traps.stock(at.pool).take(kind);
    this.keep({ [kind]: 1 });
    const n = count(this.fish);
    g.hint(`${cap(KINDS[kind].one)}. ${n > 1 ? `That makes ${named(bag.fish)}.` : BIG[kind]}`, 4);
    if (!g.st.seen.roast) {
      g.st.seen.roast = 1;
      setTimeout(() => g.hint('It wants a fire. By one of your own you can roast it.', 6), 4500);
    }
  }
  // Into the bag, however it was caught.
  keep(got) {
    const { bag } = this.g.st;
    if (!count(this.fish)) bag.fresh = this.g.date();
    for (const k in got) if (got[k]) bag.fish[k] = (bag.fish[k] ?? 0) + got[k];
  }
  // For whoever asks for fish by the road (js/needs.js), and for the fire: how many there are; and n of them gone, the small ones first.
  fishes() {
    return count(this.fish);
  }
  spend(n) {
    for (const k of Object.keys(KINDS)) {
      const m = Math.min(n, this.fish[k] ?? 0);
      if (!m) continue;
      n -= m;
      if (!(this.fish[k] -= m)) delete this.fish[k];
    }
  }
  loads() {
    return this.fishes() ? [named(this.fish)] : [];
  }
  update(dt, how) {
    const { g, w } = this;
    if ((this.wait -= dt) <= 0) {
      this.wait = 5;
      if (this.fishes() && state(g.st.bag.fresh ?? g.date(), g.date()) === 'off') {
        g.st.bag.fish = {};
        g.hint('The fish has turned. You leave it for the crows.', 5);
      }
    }
    if (!w) return;
    const on = !!w.line;
    if (on && (Math.hypot(g.st.x - this.from.x, g.st.z - this.from.z) > 3.5 || g.crowd.hunted || g.st.out))
      w.reel();
    if (on)
      this.rest = 3; // rings and a fish in the air are still to be seen after the line is in
    else {
      this.#down();
      if ((this.rest -= dt) < 0) return w.show(false);
    }
    w.show(true);
    w.update(dt, how);
  }
  // Another game, or a jump to somewhere else.
  clear() {
    this.w?.reel();
    this.arm = null;
    this.w?.show(false);
  }
}
