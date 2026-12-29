// What an animal leaves besides its meat: a hide, and what a large bird has lost where it stood. People who live by the road pay for both, and it is what somebody
// who is out there alone lives on. A hide is as good as the season: in winter the fur is thick, in summer hardly worth the knife. Raw it lasts a few days; scraped
// and dried by a fire it keeps, and is worth half as much again.
//   st.bag.skins    [{ kind, day, g: how good, 0.4 to 1.6, dry }]      st.bag.plumes  { heron: 2 }
import { Mesh } from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { stick, rag } from 'base/goods.js';
import { YEAR } from 'base/world.js';
import { hash } from 'base/random.js';
import { sample, water } from './map.js';

const { floor, round, hypot, max } = Math,
  KEEPS = 5, // days that a raw one lasts
  MOST = 12, // on one back
  // what it is called, coin for a fair one, and how much the season makes of it: 1 for fur, less for leather
  HIDES = {
    deer: ['deer hide', 4, 0.3], wolf: ['wolf skin', 7, 1], bear: ['bear skin', 15, 0.8], fox: ['fox skin', 5, 1], boar: ['boar hide', 4, 0.1], boarlet: ['boar hide', 1, 0.1], rabbit: ['rabbit skin', 1, 0.6], hare: ['hare skin', 1, 0.6],
    squirrel: ['squirrel skin', 1, 1], marmot: ['marmot skin', 3, 0.6], ibex: ['goat hide', 5, 0.2], nanny: ['goat hide', 3, 0.2], gazelle: ['gazelle hide', 4, 0], cow: ['cowhide', 6, 0], sheep: ['sheepskin', 3, 0.7], goat: ['goat hide', 3, 0.2],
  }, // prettier-ignore
  // what one is worth, and what is said on finding one
  PLUMES = {
    heron: [2, 'A long grey feather. Whoever makes hats would have it.'],
    swan: [2, 'A white one, as long as a hand and a half. People write with these.'],
    vulture: [3, 'As long as a forearm. It smells of what it has been eating.'],
    crow: [0.5, 'A black one, blue when it is turned.'],
  },
  LIES = 6, // of them at once, within sight
  DYE = { heron: 9, swan: 3, vulture: 1, crow: 14 },
  many = (n, w) => (n === 1 ? `a ${w}` : `${n} ${w}s`),
  D = (a, b) => hypot(a.x - b.x, a.z - b.z);

export class Skins {
  constructor(g) {
    this.g = g;
    this.wait = 0;
    this.stood = new Map(); // where a large bird stands now: what lies there when it has gone
    this.lie = [];
    this.n = 0;
  }
  get l() {
    return (this.g.st.bag.skins ??= []);
  }
  get plumes() {
    return (this.g.st.bag.plumes ??= {});
  }
  // How good a hide is on a day of the year: winter coats come in during autumn and are shed in spring.
  season(kind, day = this.g.date()) {
    const y = (((day % YEAR) + YEAR) % YEAR) / YEAR,
      thick = 0.5 + 0.5 * Math.cos(2 * Math.PI * (y - 0.9)); // the middle of winter is 0.875 of the way
    return 1 + HIDES[kind][2] * (thick - 0.5);
  }
  // On taking the meat of b: what is said besides, or null.
  take(b) {
    const h = HIDES[b.kind];
    if (!h) return null;
    if (this.l.length >= MOST) return `You leave the ${h[0]}. You cannot carry another.`;
    const small = b.mum || (b.size ?? 1) < 0.8 ? 0.5 : 1,
      torn = b.left !== undefined && b.left < b.meat - 0.5 ? 0.6 : 1, // crows and wolves were at it first
      g = round(100 * small * torn * this.season(b.kind)) / 100;
    this.l.push({ kind: b.kind, day: this.g.date(), g });
    return torn < 1 ? `The ${h[0]} has holes in it.` : HIDES[b.kind][2] > 0.5 ? (g > 1.2 ? `The ${h[0]} is thick and soft. It would keep somebody warm.` : g < 0.75 ? `The ${h[0]} is thin, as it is at this time of year.` : `And a ${h[0]}.`) : `And a ${h[0]}.`; // prettier-ignore
  }
  has(b) {
    return b.kind in HIDES && this.l.length < MOST;
  }
  worth(s) {
    return HIDES[s.kind][1] * s.g * (s.dry ? 1.5 : 1);
  }
  // For whoever buys (game/having.js): [[words, coin, sold]]
  sales() {
    const { l, plumes } = this,
      out = [];
    if (l.length) out.push([l.length === 1 ? `a ${HIDES[l[0].kind][0]}` : `all ${l.length} hides and skins`, max(1, round(l.reduce((n, s) => n + this.worth(s), 0))), () => (this.g.st.bag.skins = [])]); // prettier-ignore
    const n = Object.values(plumes).reduce((a, b) => a + b, 0),
      coin = floor(Object.entries(plumes).reduce((a, [k, m]) => a + PLUMES[k][0] * m, 0));
    if (coin)
      out.push([n === 1 ? 'the feather' : `the ${n} feathers`, coin, () => (this.g.st.bag.plumes = {})]);
    return out;
  }
  loads() {
    const n = {};
    for (const s of this.l) n[HIDES[s.kind][0]] = (n[HIDES[s.kind][0]] ?? 0) + 1;
    return [...Object.entries(n).map(([w, m]) => many(m, w)), ...Object.entries(this.plumes).filter(([, m]) => m).map(([k, m]) => many(m, `${k} feather`))]; // prettier-ignore
  }
  // ------------------------------------------------------------------ by one's own fire (evening.js)
  get raw() {
    return this.l.filter(s => !s.dry).length;
  }
  dry() {
    const { g } = this,
      n = this.raw;
    for (const s of this.l) s.dry = 1;
    g.st.T += 0.02 * Math.sqrt(n);
    g.hint(
      n === 1
        ? 'You scrape it with the back of the knife, rub ash into it and hang it where the smoke goes. Now it will keep.'
        : `You scrape them, all ${n}, rub ash into them and hang them where the smoke goes. Now they will keep.`,
      6,
    );
  }
  // ------------------------------------------------------------------ feathers: only where a bird has really been
  #birds() {
    const { herons, vultures, crows, fowl } = this.g,
      l = [];
    for (const f of herons?.list ?? []) if (f.at && f.birds[0].fold > 0.9) l.push(['heron', f, f.birds[0]]);
    for (const f of vultures?.list ?? [])
      if (f.at && f.birds[0].fold > 0.9) l.push(['vulture', f, f.birds[0]]);
    for (const f of crows?.parties ?? []) if (f.at && f.birds[0]?.fold > 0.9) l.push(['crow', f, f.birds[0]]);
    for (const b of fowl?.shown ?? []) if (b.kind === 'swan' && b.y > water(b.x, b.z) + 0.05) l.push(['swan', b, b]); // prettier-ignore
    return l;
  }
  #look() {
    const { st } = this.g,
      now = new Map();
    for (const [kind, id, b] of this.#birds())
      if (D(b, st) < 90 && water(b.x, b.z) < sample(b.x, b.z) + 0.05 && b.y < sample(b.x, b.z) + 0.6)
        now.set(id, { kind, x: b.x, z: b.z });
    for (const [id, o] of this.stood) {
      const p = now.get(id);
      if (p && D(p, o) < 2) continue;
      // it has gone. One time in three it has left something
      const u = n => hash(floor(o.x * 10), floor(o.z * 10) + n, 3071);
      if (u(1) < (o.kind === 'crow' ? 0.2 : 0.34) && !this.lie.some(q => D(q, o) < 4)) this.#lay(o, u);
    }
    this.stood = now;
    for (const o of [...this.lie]) if (D(o, st) > 160) this.#off(o);
  }
  #lay({ kind, x, z }, u) {
    const { woods } = this.g,
      long = { heron: 0.24, swan: 0.3, vulture: 0.36, crow: 0.19 }[kind],
      b = new Mason(u(2)),
      a = 6.28 * u(3),
      [s, c] = [Math.sin(a), Math.cos(a)],
      y = (X, Z) => sample(x + X, z + Z) - sample(x, z) + 0.03,
      at = (v, w, up = 0) => [s * v + c * w, y(s * v, c * v) + up, c * v - s * w];
    // the quill, and the vane to both sides of it, a little curled
    stick(b, at(-long / 2, 0), at(long / 2, 0, 0.02), 0.004, rag(3));
    const vane = side => {
      const l = [at(-long * 0.22, 0, 0.005), at(-long * 0.1, side * 0.026, 0.012), at(long * 0.42, side * 0.02, 0.03), at(long * 0.52, 0, 0.022)]; // prettier-ignore
      b.hex([...l, ...l.map(([X, Y, Z]) => [X, Y + 0.004, Z])], { ...rag(DYE[kind]), solid: false });
    };
    vane(1);
    vane(-1);
    const e = woods.stage.put(new Mesh(b.geometry(), woods.homes.mat), { x, y: sample(x, z), z });
    this.lie.push({ kind, x, z, e });
    if (this.lie.length > LIES) this.#off(this.lie[0]);
  }
  #off(o) {
    this.g.woods.stage.take(o.e);
    o.e.object.geometry.dispose();
    this.lie = this.lie.filter(q => q !== o);
  }
  hands(st) {
    const l = [];
    for (const o of this.lie)
      if (D(o, st) < 1.8)
        l.push({
          d: D(o, st) + 0.4,
          label: 'Pick up the feather',
          act: () => {
            this.plumes[o.kind] = (this.plumes[o.kind] ?? 0) + 1;
            this.#off(o);
            this.g.one.play('pick-up', {});
            this.g.hint(PLUMES[o.kind][1], 5);
          },
        });
    return l;
  }
  update(dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.7;
    this.#look();
    if (this.n++ % 12) return;
    const day = this.g.date(),
      left = this.l.filter(s => s.dry || day - s.day < KEEPS);
    if (left.length < this.l.length) {
      const n = this.l.length - left.length;
      this.g.st.bag.skins = left;
      this.g.hint(n === 1 ? 'One of the hides has begun to smell. You leave it. By a fire one can dry them.' : 'The raw hides have turned. You leave them. By a fire one can dry them.', 6); // prettier-ignore
    }
  }
  clear() {
    for (const o of [...this.lie]) this.#off(o);
    this.stood.clear();
  }
}
