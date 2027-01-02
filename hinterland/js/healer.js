// The healer in the wood near Birchholt, as far as one can see and visit them. Who it is, what they have on the shelf, whom they treat and what is
// thought of them is lives/healer.js; here is where the hut's flowers and mushrooms grow, what the day looks like, and what the traveller can do:
// pick, bring, be patched up, and carry a medicine to somebody. loners.js gives them a body, outskirts.js builds the hut (base/cabins.js, healer).
import { standing } from 'base/homes.js';
import { GEAR } from 'base/crowd.js';
import { Mason } from 'base/blocks.js';
import { flowers, mushrooms } from 'base/cabins.js';
import { CREATURES, name as creature } from 'base/cabinet.js';
import { hash } from 'base/random.js';
import { grows, WANT } from 'lives/healer.js';
import { hut } from './lone.js';
import { Visitors } from './feeding.js';
import { sample, water } from './map.js';
import { morning } from './offland.js';

const SEEN = 130, // how near one has to be for a patch to be drawn
  PRICE = 6, // coin for a medicine
  BARTER = 3, // or as many handfuls brought
  TEACH = 4, // handfuls brought, before they show somebody how it is made; whoever was sent away needs half of it
  TOWN = '-1,1:2',
  NAMES = { flowers: 'flowers', mushrooms: 'mushrooms' },
  D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  many = (n, a) => `${n} ${n === 1 ? a : a + 's'}`;
const SAYS = [
  'Mind the baskets. Everything on the left is supper, and everything on the right is not.',
  'It is only willow, and yarrow, and a warm room. I tell them so. They never believe me.',
  'The brown ones are for the cough. The red ones are for looking at.',
  'They come after dark, mostly. As if the path did not know who they were.',
  'I do not cure anybody. I give them something to do while they get better.',
  'If you see smoke, I am in. If you see me, do not talk until I have finished counting.',
];

export class Healing {
  constructor(g) {
    this.g = g;
    this.spots = null;
    this.drawn = new Set();
    this.look = 0;
  }
  // What the traveller carries of it, and which mushrooms they have picked elsewhere: kept in the ledger.
  get mine() {
    return (this.g.st.book.healing ??= { flowers: 0, mushrooms: 0, bottles: 0, credit: 0, picked: {} });
  }
  // The rules behind it, once the people there have lived up to today.
  get sim() {
    const v = this.g.village;
    return v.ready ? v.L.healer : null;
  }
  get id() {
    return this.sim?.id ?? null;
  }
  // Where things grow: round the hut in a ring, on dry ground. In the order of a walk.
  patches() {
    if (this.spots) return this.spots;
    const o = hut();
    if (!o) return (this.spots = []);
    const n = 10,
      ok = (x, z) => sample(x, z) > water(x, z) + 0.2 && Math.abs(sample(x + 1, z) - sample(x - 1, z)) < 0.9 && Math.abs(sample(x, z + 1) - sample(x, z - 1)) < 0.9; // prettier-ignore
    this.spots = Array.from({ length: n }, (_, i) => {
      for (let t = 0; ; t++) {
        const a = ((i + 0.6 * hash(o.k + t, i, 1601)) / n) * 6.283,
          r = 24 + 42 * hash(o.k + t, i, 1602),
          x = o.x + Math.cos(a) * r,
          z = o.z + Math.sin(a) * r;
        if (
          t > 40 ||
          (ok(x, z) && !this.g.grove.around(x, z, 1.2).length && !this.g.edge.things.near(x, z, 2.6).length)
        )
          return { x, z, i };
      }
    });
    return this.spots;
  }

  // ---------------------------------------------------------------- their body and their day
  body() {
    const { sim, g } = this,
      p = sim?.id;
    if (!p) return null;
    const { L, b } = g.village,
      r = b.get(p);
    if (this.who?.of !== p)
      this.who = { id: 199500 + (+p.slice(1) % 400), of: p, folk: 'alone', job: 'healer', home: null, health: 1, grudge: {}, parents: [], hood: 1, dye: 10, seat: hut().id + '/0' }; // prettier-ignore
    return Object.assign(this.who, {
      name: r.name,
      born: -L.age(p),
      bold: L.temper(p).bold,
      ill: !!r.ill,
      hues: L.hues(p),
    });
  }
  // In front of the door of a house in Birchholt, or null while nobody is near enough for it to stand there.
  #door(house, side) {
    const h = this.g.woods.villages.find(v => v.id === TOWN),
      m = h?.plots[house % standing(h)];
    if (!m) return null;
    const b = m.d / 2 + 1.5,
      c = 0.7 * side;
    return [h.x + m.x - Math.sin(m.yaw) * b + Math.cos(m.yaw) * c, h.z + m.z - Math.cos(m.yaw) * b - Math.sin(m.yaw) * c]; // prettier-ignore
  }
  // What loners.js asks for: the day as a list of places. speed: metres in one whole day.
  plan(e, speed) {
    const { sim } = this,
      q = e.stack,
      spot = s => e.to(s[0], s[1]),
      door = spot(q.door),
      yard = spot(q.yard),
      pot = spot(q.pot),
      rack = spot(q.rack),
      seat = spot(q.seat),
      bed = spot(q.bed),
      l = [{ t: -1, p: door, in: true }],
      add = (t, p, more = {}) => l.push({ t, p, ...more }),
      at = (p, look, act, gear) => ({ act, yaw: e.yawTo(p, look), gear });
    this.guest = null;
    this.reach = {};
    // Morning and evening they throw out what they can spare for whatever lives round the hut (feeding.js). It comes whether they do or not.
    const fed = spot([q.yard[0] - 1.6, q.yard[1] + 0.8]);
    this.feed = { x: fed[0], z: fed[1], windows: [] };
    const scatter = (from, long) => {
      add(from, fed, { act: 'scatter', yaw: e.yawTo(fed, [fed[0] - 1, fed[1] + 1]) });
      this.feed.windows.push([from, from + long]);
    };
    if (this.g.village.b.get(sim.id).ill) return l;
    const { call, round } = sim.s;
    const early = morning(this.g.edge.loners, e);
    let t = call ? 0.03 : early.t;
    if (!call) l.push(...early.l);
    if (call) {
      // Whoever came for them stands in the yard, and they go back together, if the hut has anything to give and it is not too far.
      const { L } = this.g.village,
        near = call.place === L.at.town && !call.empty,
        house = L.rest.house?.[call.place]?.[L.home(call.sick)] ?? 0,
        there = near && this.#door(house, 1),
        aside = spot([q.yard[0] + 1.3, q.yard[1] - 0.6]),
        come = 0.05 + (there ? D(there, yard) / speed : 0.12);
      add(t, spot(q.herbs), at(spot(q.herbs), q.herbsAt, 'plants'));
      add(come - 0.012, yard, {
        act: 'idle-talking',
        yaw: Math.atan2(yard[0] - aside[0], yard[1] - aside[1]),
      });
      const go = come + 0.015;
      const stands = { act: 'idle-listening', yaw: Math.atan2(aside[0] - yard[0], aside[1] - yard[1]) };
      if (there) {
        const back = this.#door(house, -1),
          T = D(yard, there) / speed;
        add(go, there, { act: 'interact', yaw: Math.atan2(there[0] - back[0], there[1] - back[1]), gear: GEAR.basket, holds: true }); // prettier-ignore
        t = go + T + 0.05;
        add(t, yard, { gear: GEAR.basket });
        t += T;
        this.guest = { who: call.who, from: 0.05, till: go + T + 0.004, l: [{ t: -1, p: back }, { t: 0.05, p: aside, ...stands }, { t: go, p: back }] }; // prettier-ignore
      } else {
        this.guest = { who: call.who, from: come - 0.01, till: go, l: [{ t: -1, p: aside, ...stands }] };
        t = go + 0.02;
      }
    } else {
      scatter((t += 0.003), 0.03);
      t += 0.03;
      add(t, yard, { gear: GEAR.basket });
      let was = yard;
      for (const i of round) {
        const o = this.patches()[i];
        if (!o) continue;
        const p = [o.x + 0.6, o.z];
        t += 0.004;
        add(t, p, { act: 'kneel', yaw: Math.PI / 2, gear: GEAR.basket });
        this.reach[i] = t + D(was, p) / speed + 0.012; // when it has been picked
        t += D(was, p) / speed + 0.014;
        was = p;
      }
      // When nothing grows there is bark to be had, and roots.
      const day = this.g.village.b.day;
      for (let k = 0; !round.length && k < 3; k++) {
        const o = this.patches()[(day * 3 + k) % 10];
        if (!o) break;
        t += 0.004;
        add(t, [o.x, o.z], {
          act: k % 2 ? 'kneel' : 'idle-listening',
          yaw: (day + k) % 6,
          gear: GEAR.basket,
        });
        t += D(was, [o.x, o.z]) / speed + 0.012;
        was = [o.x, o.z];
      }
      if (was !== yard) add(t, yard, { gear: GEAR.basket });
      t += D(was, yard) / speed;
    }
    const steps = [
      [rack, at(rack, q.rackAt, 'interact'), 0.05],
      [bed, at(bed, q.bedAt, 'fixing-kneeling'), 0.07],
      [pot, at(pot, q.potAt, 'stir'), 0.12],
      [seat, { act: 'sitting-idle', seat: 'bench', yaw: e.o.yaw }, 0.06],
      [pot, at(pot, q.potAt, 'stir'), 0.09],
    ];
    for (const [p, o, long] of steps) {
      if (t + 0.02 > 0.66) break;
      add((t += 0.003), p, o);
      t += long;
    }
    if (!call) {
      t = Math.max(0.61, t + 0.003);
      scatter(t, 0.04);
      t += 0.04;
    }
    add(Math.max(0.67, t), seat, { act: 'sitting-idle', seat: 'bench', yaw: e.o.yaw });
    add(0.77, door, { in: true });
    return l;
  }
  // Whoever has come for them is one of the village, and is seen here instead of at home. add(p, where): from loners.js.
  guests(part) {
    const o = this.guest;
    if (!o || part < o.from || part > o.till || !this.id) return null;
    const { village } = this.g,
      r = village.b.is(o.who) && village.b.get(o.who);
    if (!r) return null;
    const { L } = village;
    if (this.other?.of !== o.who)
      this.other = { id: 199000 + (+o.who.slice(1) % 400), of: o.who, guest: true, folk: 'alone', job: 'guest', home: null, health: 1, grudge: {}, parents: [], hood: +(+o.who.slice(1) % 4 === 0), seat: null }; // prettier-ignore
    return { p: Object.assign(this.other, { name: r.name, born: -L.age(o.who), bold: L.temper(o.who).bold, hues: L.hues(o.who), dye: ((L.rest.house?.[village.b.place(o.who)]?.[L.home(o.who)] ?? 0) * 5 + 3) % 16 }), l: o.l }; // prettier-ignore
  }
  // For the village: this one is out here now.
  away(p, part) {
    const o = this.guest;
    return !!o && !!this.id && o.who === p && this.sim.s.call?.who === p && part > o.from && part < o.till;
  }
  // One of the two has been struck. True: that was the end of them.
  struck(p, hurt) {
    const { L, b } = this.g.village;
    p.health -= hurt;
    const dead = p.health <= 0.05;
    if (!b.is(p.of)) return dead;
    if (!dead) L.did('struck', p.of, { seen: 0.2 });
    else if (p.guest) L.die(p.of, 'violence', [L.did('killed', p.of, { w: 3, seen: 0.2 })]);
    else L.healer.slain();
    if (dead) this.guest = null;
    return dead;
  }

  // ---------------------------------------------------------------- what grows
  // Whether something is there to be seen and picked, on this day and at this hour.
  there(i, part) {
    const { sim } = this,
      o = sim?.s.patches[i];
    if (!o || !grows(o.what, this.g.village.b.day)) return false;
    return o.ready <= this.g.village.b.day || (sim.s.round.includes(i) && part < (this.reach?.[i] ?? 0));
  }
  update(dt) {
    // whatever they feed (feeding.js)
    if (this.g.smalls && this.g.st) (this.visitors ??= new Visitors(this.g)).update(dt, this.sim && this.feed, this.g.date() % 1, this.g.st); // prettier-ignore
    if ((this.look -= dt) > 0) return;
    this.look = 0.5;
    const { g } = this,
      { eye } = g,
      o = hut();
    if (g.edge.things.taken !== this.mine.picked) this.#fresh();
    const near = o && Math.hypot(o.x - eye.x, o.z - eye.z) < SEEN + 80 && this.sim,
      part = g.date() % 1;
    for (const { x, z, i } of near ? this.patches() : []) {
      const on = this.there(i, part) && Math.hypot(x - eye.x, z - eye.z) < SEEN,
        id = 'patch ' + i;
      if (on === this.drawn.has(id)) continue;
      if (!on) {
        g.edge.homes.drop(id);
        this.drawn.delete(id);
        continue;
      }
      const b = new Mason(hash(i, 1, 1603));
      ({ flowers, mushrooms })[this.sim.s.patches[i].what](b, i);
      g.edge.homes.thing(id, { x, y: sample(x, z), z, yaw: i }, b, { reach: 2 });
      this.drawn.add(id);
    }
    if (!near && this.drawn.size) this.#sweep();
  }
  #sweep() {
    for (const id of this.drawn) this.g.edge.homes.drop(id);
    this.drawn.clear();
  }
  // Mushrooms anywhere in the woods can be picked too, and are back after some weeks.
  #fresh() {
    const { picked } = this.mine,
      { things } = this.g.edge,
      day = this.g.date();
    for (const k in picked) if (day - picked[k] > 20) delete picked[k];
    things.taken = picked;
    things.update(true);
  }
  // Another game has been taken up.
  clear() {
    this.who = this.other = this.guest = null;
    this.reach = {};
    this.#sweep();
  }

  // ---------------------------------------------------------------- the one button
  hands(st) {
    const { g, mine } = this,
      out = [],
      say = what => g.hint(`A handful of ${NAMES[what]}. The healer in the wood may have a use for them.`, 4);
    for (const o of g.edge.loners.people.list) {
      if (o.dead || o.fray || !['healer', 'guest'].includes(o.p.job)) continue;
      const d = Math.hypot(o.x - st.x, o.z - st.z);
      if (d < 2.4) out.push({ d: d - 0.6, label: `Talk to ${o.p.name}`, stay: true, act: () => g.village.talk(o.p.of) }); // prettier-ignore
    }
    if (this.drawn.size)
      for (const { x, z, i } of this.patches()) {
        const d = Math.hypot(x - st.x, z - st.z);
        if (d > 1.9 || !this.there(i, g.date() % 1)) continue;
        const { what } = this.sim.s.patches[i];
        out.push({ d, label: `Pick the ${NAMES[what]}`, act: () => {
          if (!this.sim.picks(i)) return;
          delete this.reach[i];
          mine[what]++;
          this.look = 0;
          say(what);
        } }); // prettier-ignore
      }
    for (const o of g.edge.things.near(st.x, st.z, 1.8))
      if (o.kind === 'mushrooms')
        out.push({ d: Math.hypot(o.x - st.x, o.z - st.z), label: 'Pick the mushrooms', act: () => {
          g.edge.things.take(o);
          mine.picked[o.id] = Math.floor(g.date());
          mine.mushrooms++;
          say('mushrooms');
        } }); // prettier-ignore
    return out;
  }
  // Whoever has been shown how makes medicines at any fire, anywhere.
  brews(st) {
    const { g, mine } = this;
    if (!mine.learned || Object.keys(WANT).some(k => mine[k] < WANT[k])) return [];
    const d = g.craft.fire(st.x, st.z);
    if (d > 3) return [];
    return [{ d, label: 'Make a medicine at the fire', act: () => {
      if (Object.keys(WANT).some(k => mine[k] < WANT[k])) return;
      for (const k in WANT) mine[k] -= WANT[k];
      mine.bottles++;
      g.hint(`It smells the way the hut does. ${many(mine.bottles, 'medicine')}, and somebody is always ill somewhere.`, 5);
    } }]; // prettier-ignore
  }
  // What of this one is carrying, for the page that says so.
  loads() {
    const { flowers: f, mushrooms: m, bottles: n } = this.mine;
    return [f && `${many(f, 'handful')} of flowers`, m && `${many(m, 'handful')} of mushrooms`, n && many(n, 'medicine')].filter(Boolean); // prettier-ignore
  }
  // They drink one themselves.
  drink() {
    const { mine, g } = this;
    if (!mine.bottles || g.st.hp > 0.9) return false;
    mine.bottles--;
    g.st.hp = Math.min(1, g.st.hp + 0.6);
    return true;
  }

  // ---------------------------------------------------------------- the page of whoever it is, between the greeting and the rest (village.js)
  page(again) {
    const { g, sim, mine } = this,
      { st } = g,
      { L, b } = g.village,
      { s } = sim,
      name = p => b.get(p).name,
      l = [],
      day = Math.floor(g.date());
    if (st.hp < 0.95 || g.sores.open)
      l.push({ act: ['Ask to have your wounds seen to', () => {
        st.hp = 1;
        g.sores.tended(0.9);
        again('Sit. Hold this. It will sting, and then it will not. There. Try not to do that again.');
      }] }); // prettier-ignore
    const got = mine.flowers + mine.mushrooms;
    if (got)
      l.push({ act: [`Give what you have picked (${this.loads().filter(x => /handful/.test(x)).join(', ')})`, () => {
        const short = Object.keys(s.stock).some(k => s.stock[k] < 2 && mine[k]);
        sim.given({ flowers: mine.flowers, mushrooms: mine.mushrooms });
        mine.credit += got;
        mine.brought = (mine.brought ?? 0) + got;
        mine.flowers = mine.mushrooms = 0;
        again(short ? 'I was nearly out of these. Somebody will sleep tonight because of you, and never know it.' : 'Good ones. You looked before you picked. Most people do not.');
      }] }); // prettier-ignore
    for (const c of g.cabinet?.cures() ?? [])
      l.push({ act: [`Give ${creature(c)}`, () => {
        g.cabinet.gives(c);
        mine.credit += CREATURES[c.k].cures;
        mine.brought = (mine.brought ?? 0) + CREATURES[c.k].cures;
        again(c.k === 'toad' ? 'A toad. Good. I only want what is on its back. Then it can go home, and complain.' : 'You carried that here? In that? Well. It gives me three drops into a cup, and tomorrow it lies on its stone again. For the heart. One drop. Not two.');
      }] }); // prettier-ignore
    if (sim.spare()) {
      const take = () => {
        sim.sells();
        mine.bottles++;
        again(
          'For somebody who is ill in bed. Half in the morning, half at night. It will not mend a quarrel.',
        );
      };
      if (mine.credit >= BARTER)
        l.push({ act: ['Ask for a medicine, for what you have brought', () => {
          mine.credit -= BARTER;
          take();
        }] }); // prettier-ignore
      else if (st.bag.coin >= PRICE)
        l.push({ act: [`Buy a medicine for ${PRICE} coins (you have ${Math.floor(st.bag.coin)})`, () => {
          st.bag.coin -= PRICE;
          L.earns(sim.id, PRICE);
          take();
        }] }); // prettier-ignore
    }
    // They hand the craft on to somebody who has been of use, and sooner to somebody who has nowhere else to go.
    if (!mine.learned && (mine.brought ?? 0) >= (g.law?.sent ? TEACH / 2 : TEACH) && L.feel(sim.id, L.you) > 0)
      l.push({ act: ['Ask to be shown how it is made', () => {
        mine.learned = Math.floor(g.date());
        again(`${g.law?.sent ? 'They sent you away, so you have the time. ' : ''}Two handfuls of flowers, one of mushrooms, and any fire will do. Slowly. If it boils you have made soup. And get used to what they will call you.`);
      }] }); // prettier-ignore
    l.push({ head: 'In the hut' });
    const { flowers: f, mushrooms: m } = s.stock,
      dry = [f && `${many(f, 'bunch').replace('bunchs', 'bunches')} of flowers`, m && `${many(m, 'string')} of mushrooms`].filter(Boolean); // prettier-ignore
    l.push({
      text: s.made ? `There ${s.made === 1 ? 'is one medicine' : `are ${s.made} medicines`} on the shelf.` : 'The shelf is empty.',
      small: dry.length ? `Hung up to dry: ${dry.join(' and ')}.` : 'Nothing is hung up to dry.',
    }); // prettier-ignore
    const lack = f < 2 ? 'flowers' : m < 1 ? 'mushrooms' : null;
    if (!s.made && lack)
      l.push({ text: grows(lack, b.day) ? `I have no ${lack} left. If you see any, I would take them.` : `I have no ${lack} left, and it is not the time of year for them. People do not wait to be ill until it is.` }); // prettier-ignore
    const under = Object.entries(s.under).filter(([, u]) => u.by === sim.id);
    for (const [p] of under.slice(0, 2)) l.push({ text: `${name(p)} in ${b.get(b.place(p)).name} is having my medicine. Now we wait.` }); // prettier-ignore
    if (s.call?.empty) l.push({ text: `${name(s.call.who)} came for something for ${name(s.call.sick)} today, and I had nothing to give.` }); // prettier-ignore
    // Why they live here, once one is not quite a stranger any more, and how they are talked about.
    const w = b.w.events.findLast(e => e.kind === 'withdrew' && e.by === sim.id),
      lost = w?.why[0] && b.get(w.why[0]).to;
    if (L.feel(sim.id, L.you) > 0.1 && w)
      l.push({ head: 'Why they live here' }, { text: {
        grief: `${lost ? `${name(lost)} lay ill, and` : 'One of mine lay ill, and'} nobody knew what to do. I did not either. Now I do, a little.`,
        banished: 'They sent me away, down there. In front of everybody. Now some of the same people come up here after dark, and call me by my name.',
        shunned: 'They had begun to stop talking when I came in. Out here nobody stops talking.',
        quiet: 'I like people. I like them one at a time.',
      }[w.more.reason] }); // prettier-ignore
    const { against } = sim.standing(),
      worst = against[0],
      dead = worst?.why && b.get(worst.why);
    if (worst)
      l.push({ text: `${name(worst.p)} calls me a witch.${dead?.kind === 'lostone' ? ` I gave ${name(dead.to)} what I had, and ${name(dead.to)} died. What am I to say to that?` : ' I have looked, and I cannot find the broom.'}` }); // prettier-ignore
    else l.push({ text: SAYS[day % SAYS.length] });
    return l;
  }
  // On the page of somebody else in the village: a medicine for them, or for whoever is ill at home.
  offers(p, again) {
    const { g, sim, mine } = this,
      { L, b } = g.village;
    if (!sim || p === sim.id) return [];
    const word = this.#word(p);
    if (!mine.bottles) return word;
    return b
      .members(L.home(p))
      .filter(q => b.get(q).ill && !sim.s.under[q])
      .slice(0, 2)
      .map(q => ({ act: [q === p ? 'Give them your medicine' : `Give them your medicine for ${b.get(q).name}`, () => {
        if (!sim.treats(q)) return;
        mine.bottles--;
        L.shift(p, L.you, 0.08);
        again(q === p ? 'For me? It smells dreadful. That is a good sign, is it not?' : `For ${b.get(q).name}? I will go in at once. I will tell you how it went.`);
      }] }))
      .concat(word); // prettier-ignore
  }
  // What they call somebody who makes medicines in the woods, once they have heard of a cure or a death of it: the same word as for the other one,
  // and the same people say it, those who think badly of them.
  #word(p) {
    const { L, b } = this.g.village;
    if (!this.mine.learned || L.age(p) < 12) return [];
    const k = L.known(p).findLast(
      k => ['healed', 'lostone'].includes(b.get(k.of).kind) && b.get(k.of).by === L.you,
    );
    if (!k) return [];
    const e = b.get(k.of),
      who = e.to === p ? 'me' : b.get(e.to).name,
      v = L.feel(p, L.you);
    if (v < -0.12) return [{ text: e.kind === 'healed' ? `You boiled something in the wood and ${who} got up again. My grandmother had a word for people like that. It was witch.` : `${who} drank what you brought, and ${who} is dead. Witch, they say. I do not say it. I only tell you that they say it.` }]; // prettier-ignore
    if (e.kind === 'healed' && v > 0.1) return [{ text: `They say ${who === 'me' ? 'I would not be standing here without you' : `it was you who got ${who} out of bed`}. If one of mine is ever ill, I know whom to look for.` }]; // prettier-ignore
    return [];
  }
}
