// Where there are bees in Hinterland, whose they are, and what comes of their honey. How they fly and sting is base/bees.js.
// Wild ones live in the thickest trunk of here and there a piece of forest, kept ones in straw hives behind a house of some villages. What is saved
// is only the day somebody last took their honey: st.book.bees = { nest: day }. A nest needs half a year to fill again, and has most in autumn.
import { Bees, jars, MOST, FULL } from 'base/bees.js';
import { cry } from 'base/calls.js';
import { Leaf } from 'base/leaf.js';
import { hash, smooth } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { some } from 'base/needs.js';
import { YEAR } from 'base/world.js';
import { Beecare } from './beekeeping.js';
import { shares, ERG, ASHLAR, ASHCOTE } from './land.js';
import { sample, water } from './map.js';

const VILLAGE = 'wood:' + ASHCOTE, // the village that sells to Birchholt always has some
  CELL = 200, // one piece of forest in three this wide has a nest: far more than in life, or nobody would ever find one
  HIGH = 1.55,
  up = s => s[0].toUpperCase() + s.slice(1);
const own = s => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
export class Hives extends Bees {
  constructor(g) {
    super(
      g.stage,
      g.woods.homes.U,
      {
        h: sample,
        warm: () =>
          this.season >= 3 ? 0 : smooth(0.02, 0.3, g.sky.sun.y) * (1 - Math.min(1, 1.6 * (g.air?.rain ?? 0))),
        nests: (x, z, r) => [...this.#wild(x, z, r), ...this.#kept(x, z, r), ...this.care.nests(x, z, r)],
        swarms: (x, z, r) => this.care.near(x, z, r),
        busy: () => [0.7, 1, 0.75, 0][Math.floor(this.season)],
        mouth: n =>
          n.kind === 'skep'
            ? { x: n.x - Math.sin(n.yaw) * 0.3, y: n.y + 0.46, z: n.z - Math.cos(n.yaw) * 0.3 }
            : { x: n.x - Math.sin(n.yaw) * 0.08, y: n.y, z: n.z - Math.cos(n.yaw) * 0.08 },
        flower: (x, z) =>
          shares(x, z)[ERG] + shares(x, z)[ASHLAR] < 0.4 &&
          water(x, z) < sample(x, z) &&
          !g.solidAt(x, sample(x, z) + 0.4, z), // solid() says no to everything near a village
        smoke: (x, z) => this.fires.some(f => Math.hypot(f.x - x, f.z - z) < 5) || this.care.quiet(x, z),
        safe: () => g.st.out || g.look.inside > 0.5 || water(g.st.x, g.st.z) > sample(g.st.x, g.st.z) + 0.7,
      },
      {
        share: TOUCH ? 0.6 : 1,
        say: (what, b, angry) => this.#say(what, b, angry),
        sting: () => this.#stung(),
        warn: () => g.hint('Bees fly at your face, and turn away again. You are too close.', 4),
      },
    );
    this.g = g;
    this.care = new Beecare(this);
    this.leaf = new Leaf({ title: () => 'A hive of straw', onShut: () => g.shell.play(), lines: () => this.#page() }); // prettier-ignore
  }
  get s() {
    return (this.g.st.book.bees ??= {});
  }
  get season() {
    return (this.g.date() % YEAR) / (YEAR / 4);
  }
  get fires() {
    return this.g.woods.wild.lit ?? [];
  }
  has(n) {
    return jars(n.kind, this.g.date(), this.s[n.id]);
  }
  update(dt, who, v) {
    super.update(dt, who, v);
    this.care.update();
  }
  nest(id, o) {
    return this.#nest(id, o);
  }
  // The thickest trunk near a chosen point in that piece of forest. Nobody's.
  #wild(x, z, r) {
    const { g } = this,
      l = [];
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        if (hash(i, j, 991) > 0.33) continue;
        const X = (i + 0.15 + 0.7 * hash(i, j, 992)) * CELL,
          Z = (j + 0.15 + 0.7 * hash(i, j, 993)) * CELL;
        if (Math.hypot(X - x, Z - z) > r + 20 || shares(X, Z)[ERG] + shares(X, Z)[ASHLAR] > 0.3) continue;
        let best = null;
        for (const t of g.grove.about(X, Z, 20)) {
          const w = g.grove.trunk(t, HIGH);
          if (w.r > (best?.w.r ?? 0.16)) best = { t, w };
        }
        if (!best || Math.hypot(best.w.x - x, best.w.z - z) > r) continue;
        const { w } = best,
          yaw = 6.2832 * hash(i, j, 994);
        l.push(this.#nest(`${i},${j}`, { kind: 'comb', x: w.x - Math.sin(yaw) * w.r, y: w.y, z: w.z - Math.cos(yaw) * w.r, yaw })); // prettier-ignore
      }
    return l;
  }
  // Two to four hives behind a house, in every third village where anything flowers.
  #kept(x, z, r) {
    const l = [],
      { yard } = this.g;
    for (const { key, h } of yard.places()) {
      if (Math.hypot(h.x - x, h.z - z) > r + 60 || !this.keeps(key, h) || !h.plots.length) continue;
      for (const n of this.row(key, h)) if (Math.hypot(n.x - x, n.z - z) < r) l.push(this.#nest(n.id, n));
    }
    return l;
  }
  // Where the hives of a village stand: behind one house, or the next that has room behind it.
  row(key, h) {
    this.rows ??= new Map();
    const was = this.rows.get(key),
      many = Math.min(h.plots.length, h.world.s.places[h.id].houses);
    if (was && was.plots === h.plots && was.many === many) return was.l;
    const clear = (X, Z) => [...h.plots, ...(h.spots ?? [])].every(q => Math.hypot(q.x - X, q.z - Z) > q.r + 0.4) && h.fields.every(f => Math.abs(X - f.x) > f.w || Math.abs(Z - f.z) > f.d), // prettier-ignore
      first = Math.floor(own(key + 'bees') * many);
    let l = [];
    for (let t = 0; t < many && !l.length; t++) {
      const i = (first + t) % many,
        p = h.plots[i],
        s = Math.sin(p.yaw),
        c = Math.cos(p.yaw);
      for (let k = 0; k < 2 + Math.floor(3 * own(key + 'skeps')); k++) {
        const a = p.d / 2 + 5.5 - (t % 3),
          b = (k - 1.2) * 1.15,
          X = h.x + p.x + s * a + c * b,
          Z = h.z + p.z + c * a - s * b;
        if (!clear(X - h.x, Z - h.z) || water(X, Z) > sample(X, Z)) continue;
        l.push({ id: `${key}/${k}`, kind: 'skep', x: X, y: sample(X, Z), z: Z, yaw: p.yaw + Math.PI + 0.3 * Math.sin(k * 5), coat: k % 2, of: { key, h, i } }); // prettier-ignore
      }
    }
    this.rows.set(key, { plots: h.plots, many, l });
    return l;
  }
  keeps(key, h) {
    if (h.pen) return false;
    const l = shares(h.x, h.z);
    return l[ERG] + l[ASHLAR] < 0.4 && (own(key + ' hives') < 0.34 || key === ASHCOTE);
  }
  // The same object for the same nest, so that it remembers who stands before it.
  #nest(id, o) {
    this.known ??= new Map();
    const n = this.known.get(id) ?? { id, v: 0, step: 0, low: 0, size: 1, seed: 0.5 };
    this.known.set(id, n);
    return Object.assign(n, o);
  }
  // One jar less in it: each is a third of the time it takes to fill.
  sip(n) {
    this.s[n.id] = Math.max(this.s[n.id] ?? -1e9, this.g.date() - FULL) + FULL / MOST.skep;
  }
  // What a jar costs where they keep bees: by how much there is, and how many want it (base/needs.js).
  price(key) {
    const N = this.g.needs?.needs;
    return N?.trade.node[key] ? Math.max(3, Math.round(N.price(key, 'honey'))) : 6;
  }
  // What the hives of a village give in a day, for whoever counts such things (base/needs.js).
  makes(key) {
    const p = this.g.countryfolk.land(key) && this.g.roads.trade.node[key];
    if (!p) return null;
    const n = this.keeps(key, p) ? 2 + Math.floor(3 * own(key + 'skeps')) : 0,
      jar = (n * MOST.skep) / FULL;
    return { honey: Math.round(jar * 100) / 100, wax: Math.round(jar * 50) / 100 };
  }

  // ---- what the traveller can do
  hands(st) {
    const l = this.care.hands(st);
    for (const n of this.nests) {
      const d = Math.hypot(n.x - st.x, n.z - st.z);
      if (d > 1.9) continue;
      l.push(
        n.kind === 'skep'
          ? { d: Math.max(0.6, d), label: 'Look at the hive', stay: true, act: () => ((this.at = n), this.g.shell.aside(this.leaf)) }
          : { d: Math.max(0.4, d), label: this.has(n) ? 'Reach in for honey' : 'Look into the tree', stay: true, act: () => this.take(n) },
      ); // prettier-ignore
    }
    return l;
  }
  // Whoever breaks it open gets the honey, the wax and the bees. Says how many jars it was.
  take(n) {
    const { g } = this,
      jar = this.has(n),
      quiet = this.land.smoke(n.x, n.z);
    if (!jar) {
      g.hint(this.season >= 3 ? 'They hang together in there, and hum. There is nothing to spare.' : 'Empty comb. They have only begun to fill it again.', 5); // prettier-ignore
      return 0;
    }
    const wax = Math.ceil(jar / 2);
    this.s[n.id] = Math.floor(g.date());
    g.needs.add('honey', jar);
    g.needs.add('wax', wax);
    g.one.play('pick-up', {});
    this.rob(n);
    let more = quiet ? ' The smoke has made them slow.' : this.warm > 0.05 ? ' Run!' : '';
    if (n.of) {
      const { key, h } = n.of,
        seen = g.yard.sees(key),
        { village } = g;
      if (h.world.kept[h.id]) {
        const house = village.L && this.#house(n);
        if (house) village.robs(house, { what: 'food', n: jar, seen });
      } else if (seen) h.world.wrong(h.world.s.places[h.id].folk, -0.05 - 0.02 * jar);
      if (seen) more += ' And somebody saw you.';
    }
    g.hint(`${up(some('honey', jar))}, and ${some('wax', wax)}.${more}`, 6);
    return jar;
  }
  get warm() {
    return this.land.warm();
  }
  #house({ of: { h, i } }) {
    const { L } = this.g.village,
      at = Object.values(L.rest.house ?? {}).find(m => m && Object.keys(m).length && this.g.village.b.place(Object.keys(m)[0]) === this.g.village.at(h.id)) ?? {}; // prettier-ignore
    return Object.keys(at).find(q => at[q] === i) ?? Object.keys(at)[0];
  }
  #page() {
    const { g, at: n } = this,
      { st } = g;
    if (n.own) {
      const l = [];
      return this.care.page(
        n,
        (label, f, quiet) => l.push({ act: [label, () => (g.shell.play(), f())], quiet }),
        l,
      );
    }
    const { h, key } = n.of,
      { world, id } = h,
      place = world.s.places[id],
      jar = this.has(n),
      kept = world.kept[id],
      cold = !kept && world.you(place.folk) < -0.3,
      coin = Math.floor(st.bag.coin),
      PRICE = this.price(key),
      l = [
        { text: `It belongs to a house in ${up(world.set.places[id].name)}. You can hear them inside.`, small: ['They have eaten most of what they had.', 'It is getting heavy.', 'It is as heavy as it will be this year.', 'They are asleep, or nearly. It is warm if you lay your hand on it.'][Math.floor(this.season)] }, // prettier-ignore
      ],
      act = (label, f, quiet) => l.push({ act: [label, () => (g.shell.play(), f())], quiet });
    if (!jar) l.push({ text: 'There is no honey in it to spare.' });
    else if (g.date() % 1 > 0.72) l.push({ text: 'Everybody is asleep. There is nobody to ask.' });
    else if (cold) l.push({ text: 'They would not sell you anything here.' });
    else if (coin < PRICE) l.push({ text: `A jar would be ${PRICE} coins. You have ${coin}.` });
    else
      act(`Buy a jar of honey for ${PRICE} coins (you have ${coin})`, () => {
        this.sip(n);
        st.bag.coin -= PRICE;
        const house = kept && g.village.L && this.#house(n);
        if (house) g.village.L.sell(g.village.L.head(house), 'food', 1, PRICE);
        else if (!kept) place.coin += PRICE;
        g.needs.add('honey', 1);
        g.hint('They lift the straw a little, and take it out with a wooden spoon. Not one bee minds.', 5);
      });
    if (!cold && g.date() % 1 <= 0.72) this.care.sells(act, h, kept);
    if (jar) act('Take the honey without asking', () => this.take(n), true);
    return l;
  }

  #stung() {
    const { g } = this,
      { st } = g;
    if (st.out) return;
    if (st.hp > 0.25) st.hp -= 0.015; // they hurt, and will not be what kills you
    g.one.feel?.({ part: 'head', side: Math.random() < 0.5 ? -1 : 1 }, 0, 0, 0.12);
    const now = performance.now();
    if (now < (this.told ?? 0)) return;
    this.told = now + 15e3;
    g.hint('You are stung. Get away from here, or into water, or to smoke.', 5);
  }
  #say(what, b, angry) {
    const { eye } = this.g.stage,
      d = Math.hypot(b.x - eye.x, b.z - eye.z);
    cry(this.g.sound, what, b.seed, (angry ? 1 : 0.4) / (1 + (d / 4) ** 2), Math.sin(Math.atan2(b.x - eye.x, eye.z - b.z) + eye.yaw) * 0.7); // prettier-ignore
  }
}
