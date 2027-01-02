// The churchyards of Birchholt and Ashcote as one can see and visit them. Who lies there, who comes by today, and whose church it is and how well it is
// kept is lives/graves.js; where the yards are is lone.js, and how they look is base/graves.js. Here they are drawn as they stand today, the people of the
// two places are told where to stand, and the traveller reads the markers and lays down flowers.
import { Mason } from 'base/blocks.js';
import { Leaf } from 'base/leaf.js';
import { hash } from 'base/random.js';
import { CHURCH, YARD, church, grave, green, place, plot, wall } from 'base/graves.js';
import { put } from 'base/goods.js';
import { lightHall } from 'base/hall.js';
import { FOR, words } from 'base/rites.js';
import { YEAR } from 'lives/days.js';
import { built, churchyards } from './lone.js';
import { sample } from './map.js';

const SEEN = 480,
  WAIT = 0.03, // as long as one slot of base/people.js: they come together before the gate first
  FRESH = 9, // days that flowers last
  GATE = [0, -YARD.deep / 2],
  DOOR = [0, CHURCH.z - 1.4],
  up = s => s[0].toUpperCase() + s.slice(1),
  many = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`;

export class Churchyard {
  constructor(g) {
    this.g = g;
    this.look = 0;
    this.drawn = new Map(); // what is drawn, and how it stood then
    this.leaf = new Leaf({ title: () => this.head, onShut: () => g.shell.play(), lines: () => this.#page() });
  }
  get sim() {
    const v = this.g.village;
    return v.ready && v.L.graves.on ? v.L.graves : null;
  }
  clear() {
    for (const id of this.drawn.keys()) this.g.edge.homes.drop(id);
    this.drawn.clear();
  }
  #to(o, [u, v]) {
    const c = Math.cos(o.yaw),
      s = Math.sin(o.yaw);
    return [o.x + u * c + v * s, o.z - u * s + v * c];
  }
  #from(o, x, z) {
    const c = Math.cos(o.yaw),
      s = Math.sin(o.yaw);
    return [(x - o.x) * c - (z - o.z) * s, (x - o.x) * s + (z - o.z) * c];
  }
  // What is known of the yard o: { place, graves, church, today }, or null.
  #of(o) {
    const { village } = this.g,
      s = village.at(o.of),
      y = this.sim?.yard(s);
    return y ? { ...y, place: s } : null;
  }

  // ---------------------------------------------------------------- how it stands
  update(dt) {
    if ((this.look -= dt) > 0) return;
    this.look = 0.5;
    const { g, drawn } = this,
      { eye } = g;
    let left = 1;
    this.#dim(eye);
    for (const o of churchyards()) {
      const y = Math.hypot(o.x - eye.x, o.z - eye.z) < SEEN && this.#of(o),
        ids = [o.id + ' church', o.id + ' graves'];
      if (!y) {
        for (const id of ids) if (drawn.delete(id)) g.edge.homes.drop(id);
        continue;
      }
      // Whoever has nothing to do there walks round it.
      const h = g.woods.villages.find(v => v.id === o.of);
      if (h && !h.shut?.some(q => q.yard)) h.shut = [...(h.shut ?? []), { x: o.x - h.x, z: o.z - h.z, r: 22, yard: true }]; // prettier-ignore
      if (y.church && !o.church) built(o);
      const { church: c } = y,
        day = g.village.b.day,
        kept = r => r.near.some(p => g.village.b.is(p)),
        age = n => (n < 48 ? Math.floor(n / 6) : n < YEAR ? 8 : 8 + Math.floor((2 * n) / YEAR)),
        sigs = [
          c ? [c.sign, Math.round(c.done * 16), Math.round(c.cared * 8)].join() : 'none',
          y.graves.map(r => [r.n, r.p, r.mark[0], age(day - r.day), +kept(r), +(r.flowers !== null && day - r.flowers < FRESH)].join(' ')).join(), // prettier-ignore
        ];
      ids.forEach((id, i) => {
        if (drawn.get(id) === sigs[i] || left < 1) return;
        left--;
        drawn.set(id, sigs[i]);
        (i ? this.#graves : this.#church).call(this, id, o, y, kept);
      });
    }
  }
  #ground(o) {
    return (x, z) => {
      const [X, Z] = this.#to(o, [x, z]);
      return sample(X, Z) - o.y;
    };
  }
  #church(id, o, { church: c }) {
    const b = new Mason(hash(o.k, 1, 1801)),
      g = this.#ground(o),
      cared = c ? c.cared : 0.75;
    let leaves;
    if (c) {
      church(b, { to: c.sign, done: c.done, cared, k: o.k });
      if (c.done === 1) leaves = green(b, { cared, seed: 0.3, g });
    }
    wall(b, YARD, g, Math.max(0, 0.5 - cared));
    this.g.edge.homes.thing(id, o, b, { reach: 24, green: leaves });
  }
  #graves(id, o, { graves }, kept) {
    const b = new Mason(hash(o.k, 2, 1801)),
      g = this.#ground(o),
      { b: book } = this.g.village;
    for (const r of graves) {
      const at = plot(r.n),
        days = book.day - r.day,
        old = r.p ? (book.get(r.p).dead - book.get(r.p).born) / YEAR : 40;
      grave(put(b, at.x, g(at.x, at.z), at.z, at.yaw), { days, mark: r.mark, kept: kept(r), k: r.n + o.k, small: old < 3 ? 0.55 : old < 13 ? 0.75 : 1, flowered: r.flowers !== null && book.day - r.flowers < FRESH }); // prettier-ignore
    }
    this.g.edge.homes.thing(id, o, b, { reach: 24 });
  }
  // It is darker under a roof that holds: the nearest church, if it has one.
  #dim({ x, z }) {
    const { stage } = this.g,
      far = o => Math.hypot(o.x - x, o.z - z),
      o = churchyards().filter(o => far(o) < 60).sort((a, b) => far(a) - far(b))[0], // prettier-ignore
      c = o && this.#of(o)?.church;
    if (!c || c.done < 1 || c.cared < 0.45) return void (this.dark && ((this.dark = false), lightHall(stage, this, null))); // prettier-ignore
    this.dark = true;
    const { W, L, z: z0 } = CHURCH,
      h = [W / 2 - 0.25, 3.8, L / 2 - 0.2], // into the walls, which lean
      altar = z0 + L - 1.5;
    lightHall(stage, this, {
      d: o,
      plan: { hall: { c: [0, 3.4, z0 + L / 2], h, dark: 0.7, mouth: [0, 1.9, z0 + 1.5] }, lamps: [[-0.5, 1.5, altar, 0.5], [0.5, 1.5, altar, 0.5]] }, // prettier-ignore
      day: 2.6 * (1 - stage.sky.night),
    });
  }
  // The windows while people are in there after dark.
  lit(day) {
    const t = day % 1,
      l = [];
    if (t < 0.56 || t > 0.76) return l;
    for (const o of churchyards()) {
      const y = this.drawn.size && this.#of(o);
      if (y?.church?.done === 1 && this.#served(o, y)) {
        const [x, z] = this.#to(o, [0, CHURCH.z + CHURCH.L - 2.6]);
        l.push({ x, y: o.y + 1.5, z });
      }
    }
    return l;
  }

  // ---------------------------------------------------------------- the people of the two places
  // Who is in the church today and when, whether it is their weekly day or they have come for something: { who, when }.
  #served(o, y) {
    if (!y.church || y.church.done < 1) return null;
    const r = this.g.village.L.faith.rites().find(x => x.id === y.church.belief && x.at);
    return r ? { who: r.who, when: r.when === 'dawn' ? 'dawn' : 'dusk' } : y.today.service;
  }
  // For village.js: where p is at t of the day, if it is here. As base/people.js wants it.
  abouts(p, t) {
    const { sim, g } = this,
      place_ = sim && g.village.b.place(p),
      o = place_ && churchyards().find(c => g.village.at(c.of) === place_),
      y = o && this.#of(o);
    if (!y) return null;
    const { today } = y,
      from = (start, long, inside) => {
        if (t < start || t >= start + WAIT + long) return null;
        if (t >= start + WAIT) return { within: o.id, ...inside() };
        const k = hash(+p.slice(1), 1, 1802),
          at = [(k - 0.5) * 5, GATE[1] - 1.8 - 2.4 * hash(+p.slice(1), 2, 1802)];
        return { doing: 'there', at: this.#to(o, at), look: this.#to(o, GATE) };
      },
      b = today.burial;
    if (b?.who.includes(p)) {
      const i = b.who.indexOf(p),
        r = from(0.33, 0.09, () => {
          const q = plot(b.n),
            a = Math.PI * (1.06 + (0.88 * (i + 0.5)) / b.who.length),
            R = i % 2 ? 1.6 : 2.2;
          return this.#beside(o, b.n, [q.x + Math.cos(a) * R, q.z + Math.sin(a) * R], [q.x, q.z + 0.6]);
        });
      if (r) return r;
    }
    const s = this.#served(o, y);
    if (s?.who.includes(p)) {
      const first = g.village.L.faith.head(sim.of(place_)),
        who = s.who.includes(first) ? [first, ...s.who.filter(q => q !== first)] : [null, ...s.who],
        i = who.indexOf(p),
        r = from(s.when === 'dawn' ? 0.03 : 0.57, 0.09, () => {
          const q = place(i),
            way = [GATE, DOOR, [0, CHURCH.z + 1.2]].map(c => this.#to(o, c));
          return { doing: 'there', at: this.#to(o, [q.x, q.z]), look: this.#to(o, [i ? 0 : q.x, i ? CHURCH.z + CHURCH.L : CHURCH.z]), way }; // prettier-ignore
        });
      if (r) return r;
    }
    const v = today.visits.find(x => x.q === p);
    if (!v) return null;
    return from(0.12 + 0.36 * hash(+p.slice(1), g.village.b.day, 1803), 0.06, () => {
      const q = plot(v.n),
        gone = y.graves.find(x => x.n === v.n)?.p,
        near = gone && g.village.L.kin.of(p, gone)?.near >= 0.7,
        side = 0.35 * (hash(+p.slice(1), 3, 1802) - 0.5);
      const there = this.#beside(o, v.n, [q.x + side, q.z - (near ? 0.75 : 1.4)], [q.x, q.z + 1]);
      return { ...there, ...(near ? { doing: 'on their knees' } : { act: 'crosses' }) };
    });
  }
  #beside(o, n, at, look) {
    const q = plot(n),
      way = [GATE, ...(q.z > CHURCH.z - 2 ? [[Math.sign(q.x) * (CHURCH.W / 2 + 1.5), CHURCH.z - 1.6]] : [])];
    return {
      doing: 'there',
      at: this.#to(o, at),
      look: this.#to(o, look),
      way: way.map(c => this.#to(o, c)),
    };
  }

  // ---------------------------------------------------------------- the one button
  hands(st) {
    const out = [];
    for (const o of this.sim ? churchyards() : []) {
      if (Math.hypot(o.x - st.x, o.z - st.z) > 24) continue;
      const y = this.#of(o),
        [u, v] = this.#from(o, st.x, st.z);
      if (!y) continue;
      let best = null,
        d = 1.7;
      for (const r of y.graves) {
        const q = plot(r.n),
          e = Math.hypot(q.x - u, q.z + 0.3 - v);
        if (e < d) [best, d] = [r, e];
      }
      if (best) out.push({ d, label: best.mark === 'cairn' ? 'Look at the stones' : 'Read the marker', stay: true, act: () => this.open(o, best.n) }); // prettier-ignore
      const e = Math.hypot(u, v - (CHURCH.z + CHURCH.L - 1.5));
      if (y.church?.done === 1 && e < 2.2) out.push({ d: e, label: 'Look round', stay: true, act: () => this.open(o, null) }); // prettier-ignore
    }
    return out;
  }
  open(o, n) {
    Object.assign(this, { at: o, n, head: n === null ? 'The church' : 'A grave' });
    this.g.shell.aside(this.leaf);
  }
  #page() {
    const y = this.#of(this.at);
    if (!y) return [];
    return this.n === null ? this.#inside(y) : this.#reads(y);
  }
  #reads(y) {
    const { g } = this,
      { L, b, said } = g.village,
      r = y.graves.find(x => x.n === this.n),
      l = [];
    if (!r) return l;
    if (!r.p)
      l.push({ text: 'The stone is worn smooth.', small: 'There was a name on it. Nobody here can tell you whose.' }); // prettier-ignore
    else {
      const p = b.get(r.p),
        e = b.w.events.find(x => x.kind === 'died' && x.to === r.p && x.day === p.dead),
        of = e?.what ?? (p.more?.of === 'an illness' ? 'illness' : null),
        old = Math.floor((p.dead - p.born) / YEAR),
        how = { age: 'Died of old age', illness: 'Died of an illness', violence: 'Killed', birth: 'Died in childbirth' }[of] ?? 'Died', // prettier-ignore
        near = r.near.filter(q => b.is(q)),
        kin = q => L.kin.of(r.p, q)?.word,
        one = near[0];
      l.push({ text: r.mark === 'cairn' ? `Stones, and no name. It is ${p.name} who lies here.` : `${p.name}.`, small: `${old < 1 ? 'Not a year old' : `${many(old, 'year')} old`}. ${how}, ${said.ago(p.dead)}.` }); // prettier-ignore
      const [q, day] = r.last ?? [];
      l.push({ text: q ? `${b.get(q).name} was here ${said.ago(day)}.` : one ? 'Nobody has been here for a long time.' : 'There is nobody left who would come.', small: one ? `${near.slice(0, 3).map(x => `${b.get(x).name}${kin(x) ? `, ${p.sex === 1 ? 'her' : 'his'} ${kin(x)},` : ''}`).join(' and ').replace(/,$/, '')} still ${near.length > 1 ? 'live' : 'lives'} here.` : '' }); // prettier-ignore
    }
    if (r.flowers !== null && b.day - r.flowers < FRESH) l.push({ text: 'Somebody has laid down flowers.' });
    else if (g.healing.mine.flowers > 0)
      l.push({ act: [`Lay down flowers (you have ${many(g.healing.mine.flowers, 'handful')})`, () => {
        g.healing.mine.flowers--;
        L.graves.honours(y.place, this.n);
        this.look = 0;
        this.leaf.start();
      }] }); // prettier-ignore
    return l;
  }
  #inside({ church: c, place: s }) {
    const { L, b, said } = this.g.village,
      x = L.graves.of(s),
      l = [];
    if (x) {
      const n = L.faith.believers(x, 0.15).filter(p => b.place(p) === s).length,
        head = L.faith.head(x);
      l.push({ text: `For ${FOR[x.rite.for].wish}, they ${words(x.rite, x.rite.who && b.get(x.rite.who).name)}.`, small: `${up(many(n, 'person', 'people'))} in ${b.get(s).name} hold${n === 1 ? 's' : ''} to it${b.is(head) ? `, and ${b.get(head).name} speaks for them` : ''}.` }); // prettier-ignore
    } else l.push({ text: 'Whatever this was for, nobody comes any more.' });
    l.push({ text: c.cared > 0.7 ? 'The floor is swept, and the roof is sound.' : c.cared > 0.35 ? 'Somebody still sweeps here, but the roof has been let go.' : 'Leaves have blown in, and one can see the sky.', small: `${b.get(c.by).name} began it, ${said.ago(c.day)}.` }); // prettier-ignore
    return l;
  }
}
