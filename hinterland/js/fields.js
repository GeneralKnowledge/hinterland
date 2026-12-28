// Where people have fought, long after they have gone. Every field here is a fight that really took place between the parties of base/trade.js, whether
// anybody saw it or not: the ledger says where, when, who and how many died. First there are crows and a heap of fresh earth, and what was any good has
// been carried off by the evening; then rust and bones in the grass; at last a mound, and a name people have for the place. How it all looks is
// base/graves.js, and how fast it goes base/wear.js. What is kept (st.book.fields) is one line for each place.
import { Mason } from 'base/blocks.js';
import { Birds } from 'base/birds.js';
import { Leaf } from 'base/leaf.js';
import { TOUCH } from 'base/stage.js';
import { hash } from 'base/random.js';
import { broad, field, grave, mound, relic, strewn } from 'base/graves.js';
import { overgrow } from 'base/climbers.js';
import { put } from 'base/goods.js';
import { YEAR } from 'base/world.js';
import { CITIES, shares, ERG, ASHLAR } from './lands.js';
import { clearings, hallowed, loneNear } from './lone.js';
import { out, sample, water } from './map.js';
import { road, settled } from './outskirts.js';
import { tidy } from './steading.js';

const SEEN = TOUCH ? 200 : 300,
  MANY = 4, // so many dead are put into one grave
  CLOSE = 55, // two fights nearer than that are one place
  NAMED = 7, // so many, and people have a name for it
  OLD = 12, // mounds that were there before
  CROWS = 5, // days
  IRON = ['blade', 'helmet', 'head'],
  LONG = n => (n < MANY ? 2 : n < NAMED ? 12 : 60) * YEAR, // how long anybody can still tell
  NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'], // prettier-ignore
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  up = s => s[0].toUpperCase() + s.slice(1),
  many = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`;

// Adds what the ledger has that is newer than what was seen. s: { seen, list }; deeds: oldest first; free(x, z, r): whether one can dig there.
// An entry: { x, z, day, first, n, by, to, names, fights, k }: the last fight there, and all the dead of all of them.
export function gather(s, deeds, free) {
  for (const e of deeds) {
    if (e.id <= s.seen) continue;
    s.seen = e.id;
    if (!(e.dead > 0)) continue;
    const was = s.list.filter(o => D(o, e) < CLOSE).sort((a, b) => D(a, e) - D(b, e))[0];
    if (was) {
      if (e.dead >= was.most) Object.assign(was, { by: e.by, to: e.to, most: e.dead });
      Object.assign(was, { day: e.day, n: was.n + e.dead, fights: was.fights + 1, names: [...(e.names ?? []), ...was.names].slice(0, 4), taken: [] }); // prettier-ignore
      continue;
    }
    // Beside the road, where there is room for them.
    const r = e.dead < MANY ? 2 : broad(e.dead) * 1.5;
    // First where no trees are, and then anywhere.
    for (let i = 0; i < 100; i++) {
      const a = 6.283 * hash(e.id, i, 1811),
        q = r + 1 + (i % 50) * 0.8,
        x = Math.round(e.x + Math.cos(a) * q),
        z = Math.round(e.z + Math.sin(a) * q);
      if (!free(x, z, r, i < 50 ? 0.3 : 1)) continue;
      s.list.push({ x, z, day: e.day, first: e.day, n: e.dead, most: e.dead, by: e.by, to: e.to, names: e.names ?? [], fights: 1, k: e.id, taken: [], found: false }); // prettier-ignore
      break;
    }
  }
}
// Mounds from before anybody's time: people still walk round them, and nobody can say who fought there. seed: of the world.
export function ancient(s, seed, day, near) {
  s.old = true;
  for (let i = 0, n = 0; i < 9000 && n < OLD; i++) {
    const h = m => hash(i, seed % 9973, 1820 + m),
      x = Math.round(-4200 + 10000 * h(1)),
      z = Math.round(1800 + 4600 * h(2)),
      many = 9 + Math.floor(40 * h(3) ** 2);
    if (!near(x, z, broad(many) * 1.5) || s.list.some(o => D(o, { x, z }) < 500)) continue;
    const then = Math.round(day - (4 + 50 * h(4) ** 1.6) * YEAR);
    s.list.push({ x, z, day: then, first: then, n: many, most: many, by: null, to: null, names: [], fights: 1, k: 1e6 + i, taken: [], found: false }); // prettier-ignore
    n++;
  }
}
export const fades = (s, day) => (s.list = s.list.filter(o => o.by === null || day - o.day < LONG(o.n)));
// What people call it once the fresh graves are green. near: the name of the nearest place.
export function called(o, day, near) {
  if (o.n < NAMED || day - o.first < 0.75 * YEAR) return null;
  const h = hash(o.k, 1, 1812),
    n = NUMBER[o.n],
    l = [
      `${n ? n : 'Many'} Graves`,
      near && `${near} Field`,
      o.names[0] && `${o.names[0]}’s Fall`,
      o.names[1] && `${o.names[1]}’s Rest`,
      ...['Crow Field', 'the Long Mound', 'Bone Acre', 'Widows’ Field', 'the Old Quarrel', 'Nobody’s Field'],
      o.fights > 2 && 'the Bad Mile',
      near && `the ${near} Mound`,
    ].filter(Boolean);
  return up(l[Math.floor(h * l.length)]);
}

export class Fields {
  constructor(g) {
    this.g = g;
    this.look = this.asked = 0;
    this.drawn = new Map(); // by k: how it stood when it was drawn, and what lies there
    this.leaf = new Leaf({ title: () => this.name(this.at) ?? 'Graves by the road', onShut: () => g.shell.play(), lines: () => this.#page() }); // prettier-ignore
  }
  get s() {
    return (this.g.st.book.fields ??= { seen: 0, list: [], scrap: 0 });
  }
  clear() {
    for (const k of this.drawn.keys()) this.g.edge.homes.drop('field ' + k);
    this.drawn.clear();
    this.crows(null);
    this.asked = this.look = 0;
  }
  name(o) {
    const { roads } = this.g,
      plain = n => /^(?!A |An |The |the )\S+( \S+)?$/.test(roads.name1(n.id) ?? ''), // a village or a town, not a farm by one
      near = roads.trade?.nearNode?.(o, plain);
    return called(o, this.g.date(), near && D(near, o) < 900 ? roads.name1(near.id) : null);
  }
  // Whether the dead can be put there: dry and level, off the road, and not among houses.
  #free(x, z, r, open = 1) {
    if (road(x, z) < r + 3 || tidy(x, z) || hallowed(x, z, r + 6) || loneNear(x, z, 22 + r).length)
      return false;
    if (CITIES.some(c => Math.hypot(c.x - x, c.z - z) < 290)) return false;
    if (settled(x, z, 62 + r)) return false;
    const y = sample(x, z);
    if (out.hue > open) return false;
    for (let i = 0; i < 8; i++) {
      const X = x + r * Math.cos(i * 0.785),
        Z = z + r * Math.sin(i * 0.785),
        e = sample(X, Z);
      if (Math.abs(e - y) > 0.25 + 0.16 * r || e < water(X, Z) + 0.35) return false;
    }
    return true;
  }
  // Another game has been taken up, and the roads of its world are known: all that has happened so far.
  begin() {
    this.clear();
    this.asked = 8;
    this.#gather();
  }
  #gather() {
    const { g, s } = this,
      day = g.date();
    gather(s, g.ledger.deeds({ kind: ['fight', 'robbed'] }, 999).reverse(), (...a) => this.#free(...a));
    if (!s.old) ancient(s, g.st.seed, day, (x, z, r) => road(x, z) < 45 && this.#free(x, z, r, 0.3));
    fades(s, day);
    clearings(s.list.filter(o => o.n >= MANY).map(o => ({ x: o.x, z: o.z, r: Math.round(broad(o.n) * 1.45 + 5), bare: Math.max(0, 0.8 - 0.2 * Math.floor((2 * (day - o.day)) / YEAR)) }))); // prettier-ignore
  }

  update(dt) {
    this.#fly(dt);
    if ((this.look -= dt) > 0) return;
    this.look = 0.5;
    const { g, s, drawn } = this,
      { eye } = g,
      day = g.date();
    if ((this.asked -= 0.5) <= 0) {
      this.asked = 8;
      this.#gather();
    }
    let left = 1,
      fresh = null;
    const here = new Set();
    for (const o of s.list) {
      const d = D(o, eye);
      if (d > SEEN) continue;
      here.add(o.k);
      if (!g.flight.on && d < 30 && o.n >= MANY) o.found = true;
      const old = day - o.day;
      if (old < CROWS && o.n >= MANY && (!fresh || d < D(fresh, eye))) fresh = o;
      const sig = [o.n, o.taken.length, old < 2 ? 0 : old < 48 ? 1 + Math.floor(old / 4) : 14 + Math.floor((6 * old) / YEAR), !!this.name(o)].join(); // prettier-ignore
      if (drawn.get(o.k)?.sig === sig || left < 1) continue;
      left--;
      drawn.set(o.k, { sig, lies: this.#draw(o, old) });
    }
    for (const k of drawn.keys())
      if (!here.has(k)) {
        g.edge.homes.drop('field ' + k);
        drawn.delete(k);
      }
    this.crows(fresh);
  }
  #draw(o, days) {
    const b = new Mason(hash(o.k, 2, 1812)),
      y = sample(o.x, o.z),
      yaw = 6.283 * hash(o.k, 3, 1812),
      c = Math.cos(yaw),
      q = Math.sin(yaw),
      g = (x, z) => sample(o.x + x * c + z * q, o.z - x * q + z * c) - y,
      w = shares(o.x, o.z),
      dry = w[ERG] + w[ASHLAR] > 0.5 ? 0.85 : 0.5;
    let lies = [],
      green;
    if (o.n >= MANY) {
      if (days > 30 && dry < 0.6) {
        const m = new Mason(0.4);
        mound(m, { n: o.n, days, k: o.k, g });
        green = overgrow(m.solids, { seed: 0.4, floor: g, strands: 0, ivy: 0, tufts: Math.round(26 + 22 * broad(o.n)) }); // prettier-ignore
      }
      lies = field(b, { n: o.n, days, k: o.k, g, dry, taken: o.taken, named: !!this.name(o) });
    } else {
      for (let i = 0; i < o.n; i++) {
        const x = (i - (o.n - 1) / 2) * 1.5;
        grave(put(b, x, g(x, 0), 0, 0.1 * (hash(i, o.k, 1813) - 0.5)), { days, mark: i % 2 ? 'cairn' : 'board', kept: false, k: o.k + i }); // prettier-ignore
      }
      lies = strewn({ n: 1, days, k: o.k, dry, taken: o.taken }).filter(x => x.i < 7);
      for (const x of lies) relic(put(b, x.x, g(x.x, x.z) + 0.03 - 0.1 * x.sunk, x.z, x.yaw), x);
    }
    this.g.edge.homes.thing('field ' + o.k, { x: o.x, y, z: o.z, yaw }, b, { reach: 10 + broad(o.n) * 4, green }); // prettier-ignore
    return lies.map(x => ({ ...x, x: o.x + x.x * c + x.z * q, z: o.z - x.x * q + x.z * c }));
  }
  // ---- the first days
  crows(o) {
    if (this.over === o) return;
    this.over = o;
    if (!o) {
      if (this.birds) this.birds.flocks.length = 0;
      return;
    }
    this.birds ??= new Birds(this.g.edge.stage, {
      max: 16,
      ground: (x, z) => sample(x, z),
      perches: (x, z, r, n) =>
        Array.from({ length: n }, () => {
          const a = 6.283 * Math.random(),
            q = 3 + 9 * Math.sqrt(Math.random()),
            X = this.over.x + Math.cos(a) * q,
            Z = this.over.z + Math.sin(a) * q;
          return { x: X, y: sample(X, Z) + 0.04, z: Z };
        }),
    });
    this.birds.flocks.length = 0;
    this.birds.flock({ n: Math.min(14, 5 + o.n), look: 'dark', size: 0.55, home: { x: o.x, z: o.z, r: 14 }, high: 13, shy: 11, speed: 8 }); // prettier-ignore
  }
  #fly(dt) {
    const { st, body } = this.g;
    if (this.birds) this.birds.update(this.over ? dt : 0, { x: st.x, y: st.y, z: st.z, v: Math.hypot(body.vx, body.vz) }, 1); // prettier-ignore
  }

  // ---- what the traveller can do there
  hands(st) {
    const out = [];
    for (const o of this.s.list) {
      const e = this.drawn.get(o.k),
        d = D(o, st);
      if (!e || d > 45) continue;
      for (const x of e.lies) {
        const q = D(x, st);
        if (q < 1.5 && IRON.includes(x.what)) out.push({ d: q, label: x.worn > 0.4 ? 'Pick up the rusted iron' : 'Pick up the broken iron', act: () => {
          o.taken.push(x.i);
          this.s.scrap = (this.s.scrap ?? 0) + 1;
          this.look = 0;
          this.g.hint('It will never cut anything again. A smith may still want the iron.', 4);
        } }); // prettier-ignore
      }
      if (d < (o.n < MANY ? 2.6 : broad(o.n) * 1.5 + 1.6)) out.push({ d: 1.6, label: o.n < MANY ? 'Look at the graves' : 'Look at the mound', stay: true, act: () => {
        this.at = o;
        this.g.shell.aside(this.leaf);
      } }); // prettier-ignore
    }
    return out;
  }
  #page() {
    const o = this.at,
      { roads } = this.g,
      side = id => (id === 'you' ? 'you' : (roads.name1(id) ?? 'somebody')),
      old = this.g.date() - o.day,
      y = Math.round(old / YEAR),
      ago = old < 1 ? 'Today' : old < 2 ? 'Yesterday' : old < YEAR * 0.7 ? `${many(Math.floor(old), 'day')} ago` : y <= 1 ? 'About a year ago' : `${y} years ago`; // prettier-ignore
    if (o.by === null)
      return [{ text: 'A mound, with a stone on it that says nothing.', small: 'People were buried here together, a long time ago. Nobody remembers who fought, or what for.' }]; // prettier-ignore
    return [
      { text: `${many(o.n, 'person lies', 'people lie')} here.`, small: o.names.length ? `${o.names.slice(0, 3).join(', ')}${o.n > Math.min(3, o.names.length) ? ', and others whose names nobody wrote down' : ''}.` : 'Nobody wrote down their names.' }, // prettier-ignore
      { text: `${ago} ${side(o.by)} and ${side(o.to)} met here.`, small: o.fights > 1 ? `It was not the first time. People have fought here ${many(o.fights, 'time')}.` : '' }, // prettier-ignore
    ];
  }
  // For whoever works iron: how much of it the traveller has, and what is given for it.
  offers(trade, again) {
    const { s, g } = this;
    if (trade !== 'smith' || !s.scrap) return [];
    return [{ act: [`Sell the old iron (${many(s.scrap, 'piece')}, ${many(s.scrap, 'coin')})`, () => {
      g.st.bag.coin += s.scrap;
      s.scrap = 0;
      again('Rust, mostly. But it melts like any other. I will not ask where you found it.');
    }] }]; // prettier-ignore
  }
  loads() {
    return this.s.scrap ? [`${many(this.s.scrap, 'piece')} of old iron`] : [];
  }
  // On the map, once one has been there and people have a name for it.
  marks() {
    return this.s.list.flatMap(o => {
      const name = o.found && this.name(o);
      return name
        ? [
            {
              x: o.x,
              z: o.z,
              name,
              note: o.by === null ? 'nobody remembers who lies here' : `${o.n} lie here`,
              mark: 'ruin',
            },
          ]
        : [];
    });
  }
}
