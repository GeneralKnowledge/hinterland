// A wolf that somebody has brought up by hand: whoever keeps the cub that has taken to them (base/happens.js, happens.js). It is small for some weeks, eats what is
// in the bag, and goes everywhere. Then it is a wolf. It hunts, for itself and beside whoever it is with, goes for those who come at them, and the wild packs keep
// off; and nobody in a town ever quite believes again that it is a dog. Shutters go up, people have to be somewhere else, and after a while the guard comes.
// So one lives outside with it, or tells it to wait in the trees, or goes in without. Now and then there were two cubs, and then, in spring, there are more.
// None of that is a story that is kept somewhere. It eats, it grows, it is feared, it has young: each is a rule below.
// One that has a dog among its fathers or mothers (breeding.js) is here for as long as half of it or more is wolf. The less of a wolf it is, the sooner it takes to people,
// the longer a town takes to mind it, and the less it thinks of hens; and it is no match for a wolf at running, nor at scaring.
//   st.book.wolves   { list: [{ id, name, sex: 1 for a she, born, fed, bond, wait: { x, z }, bore: year, genes }], next, near: { place: how long it has been seen there today, in days }, on }
// How it walks is beside.js.
import { YEAR, bearing } from 'base/world.js';
import { found, paint, traits, wolfish, young } from 'base/strain.js';
import { D } from './asking.js';

const { floor, min, max, atan2 } = Math,
  GROWN = 24, // days
  HUNTS = 0.45, // how far grown before it goes after anything
  FEARED = 0.5, // and before anybody minds
  STARVES = 3, // days without anything before it thinks about leaving
  PACK = 8,
  GREY = 9, // a dog's coat of that number is a wolf's own (WOLVES in base/farmyard.js)
  SEES = 34, // metres to what it goes after
  BITES = 1.1, // seconds from one bite to the next
  PREY = new Set(['deer', 'gazelle', 'ibex', 'nanny', 'boarlet', 'fox', 'rabbit', 'hare', 'marmot']),
  NAMES = [
    'Stop',
    'Ash',
    'Brand',
    'Whin',
    'Burdock',
    'Hush',
    'Sorrel',
    'Grit',
    'Smoke',
    'Teasel',
    'Wisp',
    'Rime',
  ];

export class Wolves {
  constructor(g, happens) {
    Object.assign(this, { g, happens, wait: 0, t: 0, prey: new Map(), bit: new Map() });
    const hunt = g.craft?.beasts?.hunt ?? g.rovers.hunt;
    // no wild pack comes near somebody who has a grown one beside them
    if (hunt?.brave) {
      const was = hunt.brave;
      hunt.brave = pack => (this.grown.length ? -0.08 : was(pack));
    }
  }
  get s() {
    const { book } = this.g.st;
    return (book.wolves ??= { list: [], next: 1, near: {} });
  }
  get list() {
    return this.g.st.book?.wolves?.list ?? [];
  }
  get day() {
    return this.g.date();
  }
  size(w) {
    return min(1, max(0, (this.day - w.born) / GROWN));
  }
  // Those that are here and that somebody would call a wolf.
  get grown() {
    return this.list.filter(w => !w.wait && this.size(w) >= FEARED);
  }
  keep() {
    return this.list.map(w => 'wolf ' + w.id);
  }
  // What it was born with (base/strain.js), and how much of it is wolf: all, or down to half.
  genes(w) {
    return w.genes ?? found('wolf', `wolf ${w.id} ${w.name}`, { she: !!w.sex });
  }
  blood(w) {
    return w.genes?.wolf ?? 1;
  }
  #made = new WeakMap();
  made(w) {
    let m = this.#made.get(w);
    if (!m) {
      const g = this.genes(w),
        p = paint('wolf', g, !!w.sex),
        t = traits('wolf', g);
      this.#made.set(
        w,
        (m = {
          ...t,
          look: { ...p, coat: p.coat === GREY ? 0 : p.coat + 1, pace: t.pace, top: t.top, from: t.from },
        }),
      );
    }
    return m;
  }
  get room() {
    return max(0, PACK - this.list.length);
  }
  body(w) {
    const { st } = this.g,
      m = this.made(w),
      b = this.happens.beside.put('wolf ' + w.id, { kind: 'wolf', ...m.look, size: (0.34 + 0.66 * this.size(w)) * m.size, x: w.wait?.x ?? st.x + 2, z: w.wait?.z ?? st.z + 2 }); // prettier-ignore
    b.with = () => (w.wait ? w.wait : { x: st.x, z: st.z, yaw: this.g.facing() });
    return b;
  }

  // ---------------------------------------------------------------- how one comes by it
  // h: the traveller's own happening, or null where they have bought the cub of somebody else (of).
  adopt(h, of) {
    const { H } = this.happens,
      two = Math.random() < 0.08;
    if (h) {
      H.choose(h, 'keep');
      H.ends(h, 'raised');
    }
    const old = 3,
      w = this.comes({ born: this.day - old, x: h?.at?.x, z: h?.at?.z, name: of ? 'Stop' : null });
    if (two) {
      const o = this.comes({ born: this.day - old, sex: 1 - w.sex, x: w.x, z: w.z });
      this.g.hint(
        `There is another one behind it. There were two all the time. You call them ${w.name} and ${o.name}.`,
        8,
      );
    } else this.g.hint(`You call it ${w.name}. It does not look up. It is eating your bootlace.`, 7);
    return w;
  }
  // One more of them, from wherever: found, or born.
  comes({ born, sex = +(Math.random() < 0.5), x, z, name, genes }) {
    const { s } = this,
      free = NAMES.filter(n => n !== 'Stop' && !s.list.some(w => w.name === n)),
      w = { id: s.next++, name: name ?? free[floor(Math.random() * free.length)] ?? 'Another', sex, born, fed: this.day, bond: genes ? min(0.8, 0.85 - 0.4 * genes.wolf) : 0.4, ...(genes && { genes }) }; // prettier-ignore
    s.list.push(w);
    const b = this.body(w);
    if (x !== undefined) Object.assign(b, { x, z });
    return w;
  }
  #goes(w, said) {
    this.s.list = this.list.filter(o => o !== w);
    this.happens.beside.drop('wolf ' + w.id);
    this.g.hint(said, 8);
  }

  // ---------------------------------------------------------------- what it does
  update(dt) {
    this.t += dt;
    if (!this.list.length || (this.wait -= dt) > 0) return;
    this.wait = 0.25;
    const { st } = this.g,
      today = floor(this.day);
    for (const w of this.list) this.#thinks(w, this.body(w));
    this.#town();
    if (this.s.on !== today) {
      const first = this.s.on === undefined;
      this.s.on = today;
      this.s.near = {};
      if (!first) this.#morning(today);
    }
    // who has been waiting comes by itself, once one is back
    for (const w of this.list)
      if (w.wait && D(this.body(w), st) < 14 && this.day - w.wait.since > 0.012 && !this.#place(st)) {
        delete w.wait;
        this.g.hint(`${w.name} has waited. ${w.name} would like it to be known how long.`, 5);
      }
  }
  #morning(today) {
    const { list } = this,
      year = (this.day % YEAR) / YEAR;
    for (const w of [...list]) {
      const k = this.size(w);
      if (w.wait && k >= HUNTS) w.fed = this.day; // it sees to itself, out there
      const without = this.day - w.fed;
      w.bond = min(1, w.bond + 0.03 + 0.05 * (1 - this.blood(w)));
      if (without > STARVES) {
        w.bond -= 0.25 * this.blood(w); // a dog would starve beside its master
        if (w.bond <= 0) {
          this.#goes(w, `${w.name} is gone this morning. There was nothing to eat for days. The tracks go up into the trees, and they do not stop to look back.`); // prettier-ignore
          continue;
        }
        this.g.hint(`${w.name} has had nothing for days, and has begun to look at the hills.`, 6);
      }
      if (today - w.born > 7 * YEAR) this.#goes(w, `${w.name} was old, and has not got up this morning. You sit there until noon.`); // prettier-ignore
      if (!w.big && k >= 1) {
        w.big = true;
        this.g.hint(this.blood(w) < 0.8 ? `${w.name} is grown. From one side it is a dog, and from the other it is not.` : `${w.name} stands up, and goes on standing up. That is not a cub any more. Nobody is going to believe that it is a dog.`, 8); // prettier-ignore
      }
    }
    // a pack makes itself
    const she = this.list.find(
        w => w.sex && !w.wait && this.day - w.born > 60 && w.bore !== floor(this.day / YEAR),
      ),
      he = she && this.list.find(w => !w.sex && !w.wait && this.day - w.born > 60);
    if (
      he &&
      !she.with &&
      year > 0.12 &&
      year < 0.4 &&
      this.list.length < PACK &&
      !this.#place(this.g.st, 400) &&
      Math.random() < 0.2
    ) {
      she.bore = floor(this.day / YEAR);
      const n = min(PACK - this.list.length, 2 + floor(Math.random() * 3)),
        b = this.body(she),
        l = Array.from(
          { length: n },
          (_, i) => this.comes({ born: this.day, x: b.x + Math.random(), z: b.z + Math.random(), genes: young(this.genes(she), this.genes(he), `den ${she.id} ${she.bore}.${i}`) }).name, // prettier-ignore
        );
      this.g.hint(`${she.name} was not to be found all night. Now there are ${n} more, and they have no eyes yet, and ${he.name} will not let you near, and then does. ${l.join(', ')}.`, 10); // prettier-ignore
    }
  }
  // Which of the things about it goes after now. It wants to eat, or it sees somebody coming.
  #thinks(w, b) {
    const { g, t } = this,
      { st } = g,
      k = this.size(w);
    b.job = null;
    if (k < HUNTS || g.busy()) return;
    const l = g.crowd.marks({ x: b.x, z: b.z, y: b.y }, 60),
      foe = l.filter(m => m.foe).sort((p, q) => D(p, b) - D(q, b))[0];
    let m = foe && D(foe, st) < 40 ? foe : null;
    if (!m) {
      const hungry = this.day - w.fed > 0.55,
        was = this.prey.get(w.id),
        fits = o => o.id && typeof o.id === 'object' && PREY.has(o.id.kind) && !o.id.fall,
        mine = o =>
          o.id === was?.id || (hungry ? D(o, b) < SEES : o.id.hp !== undefined && o.id.hurt && D(o, b) < 60);
      // what it has brought down is eaten where it lies, and there is enough left for two
      if (was?.id.fall) {
        if (was.id.meat > 0) {
          if (D(was.id, b) < 2.2) {
            this.prey.delete(w.id);
            w.fed = this.day;
            w.bond = min(1, w.bond + 0.05);
            for (const o of this.list) if (D(this.body(o), b) < 60) o.fed = this.day;
            if (was.id.meat > 1) was.id.meat -= 1;
            this.#once('kill', `${w.name} has something, and lies down beside it, and looks at you. There is enough for two.`); // prettier-ignore
          } else b.job = { x: was.id.x, z: was.id.z, stop: 1.2, v: 7 };
          return;
        }
        this.prey.delete(w.id);
      }
      m = l.filter(o => fits(o) && mine(o) && D(o, st) < 120).sort((p, q) => D(p, b) - D(q, b))[0];
      if (m) this.prey.set(w.id, { id: m.id });
      else {
        this.prey.delete(w.id);
        if (hungry && k > 0.7 && !w.wait && this.blood(w) > 0.6) this.#hen(w, b); // one that is half a dog has learned whose they are
        return;
      }
    }
    b.job = { x: m.x, z: m.z, stop: 1, v: this.made(w).top };
    if (D(m, b) < 2 && t - (this.bit.get(w.id) ?? -9) > BITES) {
      this.bit.set(w.id, t);
      const yaw = atan2(b.x - m.x, b.z - m.z);
      b.yaw = yaw;
      g.crowd.struck(
        { x: b.x, z: b.z, y: b.y, yaw },
        yaw,
        2.4,
        (foe === m ? 0.16 : 0.34) * k * this.made(w).size ** 2,
        m,
      );
      if (foe === m)
        this.#once(
          'foe',
          `${w.name} has not made a sound. ${w.name} is simply there, and has hold of a sleeve.`,
        );
    }
  }
  // Somebody's hen, if there is nothing else. It is a wolf.
  #hen(w, b) {
    const { yard } = this.g,
      hen = yard.farm.shown.find(o => o.kind === 'hen' && !o.fall && D(o, b) < 28);
    if (!hen) return;
    b.job = { x: hen.x, z: hen.z, stop: 0.8, v: 8 };
    if (D(hen, b) > 1.6 || !yard.eaten(hen.id, 'wolf')) return;
    w.fed = this.day;
    const n = this.happens.trade.nearNode(this.g.st),
      side = this.happens.trade.s.nodes[n.id].side;
    bearing.of?.add(side, -0.06);
    this.happens.trade.want(side, 'you', 0.4, b.x, b.z);
    this.g.hint(
      `There are feathers. ${w.name} is looking somewhere else. At the house a door has opened.`,
      6,
    );
  }
  #once(id, s) {
    const { seen } = this.g.st;
    if (seen['wolf ' + id]) return;
    seen['wolf ' + id] = 1;
    this.g.hint(s, 7);
  }

  // ---------------------------------------------------------------- what people make of it
  // The place one is in, or at the edge of.
  #place(p, more = 25) {
    const { trade } = this.happens,
      n = trade?.nearNode(p, n => trade.s.nodes[n.id].folk > 0);
    return n && D(n, p) < (n.r ?? 30) + more ? n : null;
  }
  // Nobody sells anything there, or stands about, with that beside them.
  feared(id) {
    return !!this.grown.length && (this.g.st.book.wolves.near?.[id] ?? 0) > 0;
  }
  #town() {
    const { g, s } = this,
      { st } = g,
      w = this.grown.find(w => D(this.body(w), st) < 60),
      n = w && this.#place(st);
    if (!n) return;
    const was = s.near[n.id] ?? 0,
      now = (s.near[n.id] =
        was + 0.25 * (1 / 1800) * (this.blood(w) < 0.95 ? max(0.1, 1.6 * this.blood(w) - 0.75) : 1)),
      { side } = this.happens.trade.s.nodes[n.id],
      past = d => was < d && now >= d;
    if (!was) {
      bearing.of?.add(side, -0.02 * this.blood(w));
      g.hint(`“Is that a dog?” says somebody in ${n.name}, and then a door shuts, and another.`, 6);
    }
    if (past(0.025)) g.hint(`${n.name} has gone very quiet. Behind one of the shutters somebody is counting ${w.name}’s teeth aloud.`, 6); // prettier-ignore
    if (past(0.06)) {
      bearing.of?.add(side, -0.05);
      this.happens.trade.want(side, 'you', 1.1, st.x, st.z);
      g.hint('Somebody has run for the guard. It would be as well to be under the trees when they come.', 7);
    }
  }

  // ---------------------------------------------------------------- what can be done
  hands(st) {
    const l = [];
    for (const w of this.list) {
      const b = this.happens.beside.get('wolf ' + w.id);
      if (!b || D(b, st) > 2.8 || b.job) continue;
      const hungry = this.day - w.fed > 0.4;
      if (hungry && st.bag.food >= 1)
        l.push({ d: 1.5, label: `Feed ${w.name}`, act: () => {
          st.bag.food--;
          w.fed = this.day;
          w.bond = min(1, w.bond + 0.08);
          this.g.one.play('kneel', {});
          this.g.hint(this.size(w) < 0.4 ? `${w.name} eats with all four feet in it.` : `${w.name} takes it out of your hand as if it were made of glass.`, 5); // prettier-ignore
        } }); // prettier-ignore
      else if (this.size(w) > 0.3)
        l.push(
          w.wait
            ? { d: 2.1, label: `Call ${w.name}`, act: () => delete w.wait }
            : { d: 2.2, label: `Tell ${w.name} to wait here`, act: () => {
                for (const o of this.list) if (D(this.body(o), st) < 20) o.wait = { x: this.body(o).x, z: this.body(o).z, since: this.day }; // prettier-ignore
                this.g.hint(`${w.name} lies down, with a sigh, and will be here.`, 5);
              } },
        ); // prettier-ignore
      if (this.g.breeding) l.push({ d: 2.5, label: `Look ${w.name} over`, act: () => this.g.breeding.look(this.g.breeding.wolf(w)) }); // prettier-ignore
    }
    return l;
  }
  notes() {
    const { list } = this;
    if (!list.length) return [];
    if (list.length > 2) return [`You have a pack: ${list.map(w => w.name).join(', ')}.`];
    return list.map(w => `${w.name}, ${this.blood(w) < 1 ? wolfish(this.blood(w)) : this.size(w) < 0.4 ? 'a wolf cub' : this.size(w) < 1 ? 'a young wolf' : 'a wolf'}, ${w.wait ? 'is waiting for you' : 'goes with you'}${this.day - w.fed > 1 ? ', and is hungry' : ''}.`); // prettier-ignore
  }
  clear() {
    this.prey.clear();
    this.bit.clear();
  }
}
