// The traveller's own room: what they have made for it and set down where they wanted it, what each piece is good for, what lies in the chest, and who has been
// at it while they were away. The rules are base/ownroom.js, the cabin itself is craft.js, how it is drawn base/household.js by way of indoors.js.
//   ownroom.here        the cabin of their own they are standing in, or null
//   ownroom.carry       the piece they hold before them: { o, kind, from: the piece that is being moved, turn, at }
//   ownroom.dawn(o)     a day has gone by at that cabin (craft.js)
// Kept with the cabin in the ledger: o.has, o.lost (base/ownroom.js says what they are).
import { Mesh } from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { Leaf } from 'base/leaf.js';
import { Exchange } from 'base/exchange.js';
import { ARMS, AXE } from 'base/arms.js';
import {
  PIECES,
  ROOM,
  full,
  held,
  looksIn,
  puts,
  reach,
  sorry,
  space,
  tempted,
  words,
  yields,
} from 'base/ownroom.js';
import { home, holds } from 'base/chambers.js';
import { furnish } from 'base/household.js';
import { GOODS, SMALL, some } from 'base/everyday.js';
import { dug } from 'base/showcase.js';
import { because } from 'base/ledger.js';
import { hash } from 'base/random.js';
import { OPEN } from 'base/ruin.js';
import { indoors as under } from 'base/works.js';
import { ICON } from './life.js';
import { built } from './indoors.js';
import { arm, disarm } from './wares.js';
import { wind } from './asking.js';

const { hypot, floor, round, min, max, sin, cos } = Math,
  CABINS = ['cabin', 'shaped'],
  DYES = [3, 0, 5, 8],
  MEAL = 0.02, // of a day at the table
  ASKED = 1500, // metres from the cabin where anybody knows whom one is talking about
  LATE = 40, // days after which nobody thinks of it any more
  gun = i => ARMS[i].name,
  say = l => words(l, gun),
  cap = s => s[0].toUpperCase() + s.slice(1),
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  // somebody the trade knows, as base/ownroom.js weighs them
  mind = (F, p) => ({ care: p.care ?? 0.5, hungry: F.hungry(p), poor: F.poor(p) });

export class OwnRoom {
  constructor(g) {
    Object.assign(this, { g, hint: g.hint, carry: null, sits: null, wait: 0, here: null });
    const shut = () => g.shell.play();
    this.page = new Leaf({ title: 'Your cabin', onShut: shut, lines: () => this.#lines() });
    this.box = new Exchange({ onShut: () => (this.#lid(false), shut()), page: () => this.#inside() });
  }
  get trade() {
    return this.g.roads.trade;
  }
  // Is that one of theirs, with nobody else living in it, and a roof to speak of?
  mine(o) {
    return o.owner === 'you' && o.done >= 1 && CABINS.includes(o.kind) && !o.lives?.length && !((o.worn ?? 0) > OPEN); // prettier-ignore
  }
  #at(st) {
    return this.g.ledger.made(st.x, st.z, 20).find(o => this.mine(o) && under(o, st.x, st.z)) ?? null;
  }
  #room(o) {
    return built(this.g, o, { seed: 0.5, means: 0.3, heads: 0 });
  }
  #touch() {
    this.g.ledger.touch();
    this.g.roads.works.wait = 0;
  }

  // ------------------------------------------------------------------ how it is seen
  sig(o) {
    return [+!!o.warm, ...o.has.map(p => [p.kind[1], p.x, p.z, p.yaw.toFixed(2), +!!p.ajar, +!!p.laid, p.kind === 'chest' ? Math.ceil(full(p.holds) / 8) : 0, p.keeps?.length ?? 0, dug(p), +!!p.colony])].join(); // prettier-ignore
  }
  // What stands in it, as household.js draws it. lives: whoever has moved in has their own things round it.
  plan(o, room, who, lives) {
    const P = lives ? home(room, who) : null,
      bare = { ...who, lit: !!o.warm, dyes: DYES },
      none = { items: [], lamps: [], spots: [], habits: [], doors: [], start: [room.door.x, room.door.z], route: () => null }, // prettier-ignore
      parts = (P?.parts ?? (room.parts ?? [room]).map(r => ({ ...none, room: { posts: [], ...r }, who: bare }))).map(p => ({
        ...p,
        items: [...p.items, ...this.#items(o, p.room)],
        lamps: [...p.lamps, ...(o.warm ? this.#glow(o, p.room) : [])],
      })); // prettier-ignore
    return { ...none, ...P, ...(parts.length > 1 ? { room, who: P?.who ?? bare } : parts[0]), parts, doors: P?.doors ?? [] }; // prettier-ignore
  }
  #items(o, room) {
    return o.has.filter(p => p !== this.carry?.from && holds(room.pts, p.x, p.z)).map(p => this.#item(p));
  }
  #item(p) {
    return { ...p, kind: PIECES[p.kind].draw, top: 2.6, fill: full(p.holds) / ROOM };
  }
  #glow(o, room) {
    const p = o.has.find(p => p.kind === 'hearth') ?? (room.hearth && { ...room.hearth });
    return p && (p.kind ? holds(room.pts, p.x, p.z) : true) ? [[p.x - 0.75 * sin(p.yaw), 0.65, p.z - 0.75 * cos(p.yaw), 0.65]] : []; // prettier-ignore
  }
  // Something in it has changed while they stand there.
  #show(o) {
    const I = this.g.indoors,
      id = `work ${o.id}`,
      h =
        I.now?.h.id === id
          ? I.now.h
          : I.from
              .at(-1)(o.x, o.z, 2)
              ?.find(h => h.id === id);
    I.renew(h);
  }

  // ------------------------------------------------------------------ making a piece, and setting it down
  #lines() {
    const o = this.here,
      { bag } = this.g.st,
      { shell } = this.g;
    if (!o) return [{ text: 'You are not at home.' }];
    const l = [{ text: `You have ${bag.wood} wood.`, small: 'Whatever you make you hold before you, and set it down where you want it.' }, { head: 'Make something' }], // prettier-ignore
      go = f => () => (shell.play(), f());
    for (const [kind, P] of Object.entries(PIECES)) {
      if (kind === 'hearth' && (o.plan?.hearth || o.has?.some(p => p.kind === kind))) continue; // one chimney is enough
      const words = `${cap(P.name)}, ${P.wood} wood${Object.keys(P.also ?? {}).map(k => ` and ${some(k, P.also[k])}`).join('')}`; // prettier-ignore
      l.push(this.#can(P) ? { act: [words, go(() => this.takes(o, kind))] } : { text: words });
      l.push({ text: '', small: P.small });
    }
    if (o.has?.length) l.push({ head: 'What stands here' });
    for (const p of o.has ?? []) {
      const name = PIECES[p.kind].name.replace(/^an? /, '');
      l.push({ act: [`Move the ${name}`, go(() => this.takes(o, p.kind, p))] });
      l.push(
        p.keeps?.length || p.colony
          ? { text: '', small: 'As long as somebody lives or lies in it, it stays in one piece.' }
          : full(p.holds)
          ? { text: '', small: `There is ${say(p.holds)} in it, which stays in it.` }
          : { act: [`Break up the ${name}, for the wood`, this.page.again(() => this.breaks(o, p))], quiet: true }, // prettier-ignore
      );
    }
    l.push({ head: 'Something else' }, { act: ['Build outside, draw or whittle', () => shell.aside(this.g.plans)] }); // prettier-ignore
    return l;
  }
  #can(P) {
    const { needs, st } = this.g;
    return st.bag.wood >= P.wood && Object.entries(P.also ?? {}).every(([k, n]) => needs.have(k) >= n);
  }
  // What is in one of the pieces is not what it was (cabinet.js).
  changed(o) {
    this.#touch();
    this.#show(o);
  }
  takes(o, kind, from = null) {
    this.drops();
    const { g } = this,
      homes = g.roads.works.homes,
      b = new Mason(0.5),
      k = from?.k ?? hash(o.has?.length ?? 0, round(g.date() * 50), 2071),
      at = { x: o.x, y: 0, z: o.z },
      piece = { ...(from ?? { kind, k }), x: 0, z: 0, yaw: 0 };
    furnish(b, { items: [this.#item(piece)], who: { lit: false, dyes: DYES }, room: { pts: [] } });
    const mesh = new Mesh(b.geometry(), g.indoors.of(homes).mat),
      { room, d } = this.#room(o);
    mesh.renderOrder = 1;
    mesh.visible = false;
    this.carry = { o, kind, from, k, turn: 0, mesh, at, put: g.stage.put(mesh, at, false), room, d, spot: null }; // prettier-ignore
    if (from) this.#show(o);
    // one would stand in one's own light
    if (!g.st.first) ((this.carry.over = true), g.view(true), (g.st.pitch = -0.4));
  }
  // Back to where it was, or it was never made.
  drops() {
    const c = this.carry;
    if (!c) return;
    this.carry = null;
    this.g.stage.take(c.put);
    c.mesh.geometry.dispose();
    if (c.over) this.g.view(false);
    if (c.from) this.#show(c.o);
  }
  turn() {
    if (!this.carry) return false;
    this.carry.turn = (this.carry.turn + 1) % 4;
    this.g.sound.thud?.(0.15);
    return true;
  }
  sets() {
    const c = this.carry,
      { st, one, sound } = this.g;
    if (!c?.spot?.ok) return this.hint('It does not fit here. Somebody has to be able to get past it, and through the door.', 4); // prettier-ignore
    const { o, kind, from, k, spot } = c,
      P = PIECES[kind],
      p = from ?? { kind, k, day: floor(this.g.date()) };
    if (!from) {
      if (!this.#can(P)) return this.drops();
      st.bag.wood -= P.wood;
      for (const k in P.also) this.g.needs.take(k, P.also[k]);
      (o.has ??= []).push(p);
      if (!this.g.friends) st.T += 0.012 * P.wood;
      one.play('hammering', { arms: true });
    }
    Object.assign(p, { x: +spot.x.toFixed(2), z: +spot.z.toFixed(2), yaw: +spot.yaw.toFixed(3) });
    sound.thud?.(0.6);
    this.drops();
    this.#touch();
    this.#show(o);
    if (!from) this.hint({ bed: 'Four posts and a heap of straw. Nobody has slept in it yet.', chest: 'It smells of fresh boards. What you put in it stays here when you go.', table: 'It rocks a little. Every table does, at first.', chair: 'You try it. It holds.', case: 'Linen, drawn tight. It looks very empty.', box: 'You put a finger through the grid, and take it out again. It will do.', ants: 'Earth, and nobody in it. There is a hill beside a fir or an oak somewhere. In it is a queen.', hearth: 'The last stone goes on. Now it wants wood, and somebody to come home to it.' }[kind], 5); // prettier-ignore
  }
  breaks(o, p) {
    o.has.splice(o.has.indexOf(p), 1);
    this.g.st.bag.wood += max(1, floor(PIECES[p.kind].wood / 2));
    if (p.kind === 'hearth') delete o.warm;
    this.#touch();
    this.#show(o);
  }
  // The three buttons while something is being carried (game/taking.js).
  offers() {
    const c = this.carry;
    if (!c) return null;
    const name = PIECES[c.kind].name.replace(/^an? /, 'the ');
    return { take: c.spot?.ok ? `Put ${name} here` : 'It does not fit here', push: 'Turn it', make: c.from ? 'Leave it where it was' : 'Leave it' }; // prettier-ignore
  }

  // ------------------------------------------------------------------ what each is good for
  hands(st) {
    const o = this.here,
      l = [];
    if (!o?.has?.length || this.carry) return [...l, ...this.#asks(st)];
    const { bag } = st,
      c = cos(o.yaw),
      s = sin(o.yaw),
      x = (st.x - o.x) * c - (st.z - o.z) * s,
      z = (st.x - o.x) * s + (st.z - o.z) * c,
      late = this.g.craft.dark() > 0.4 || this.g.date() % 1 > 0.5;
    for (const p of o.has) {
      const r = reach(p, x, z);
      if (r > 0.95) continue;
      const d = 0.3 + 0.3 * r,
        add = (label, act, more = 0) => l.push({ d: d + more, label, act });
      if (p.kind === 'bed')
        add(late ? 'Go to bed' : 'Lie down for a while', () => this.g.sleep(late, 'Morning, in your own bed. You lie there a little longer than you have to.')); // prettier-ignore
      if (p.kind === 'chest') add('Open the chest', () => this.opens(o, p));
      if (p.kind === 'table' && (bag.food >= 1 || this.#snack()))
        add(this.#chair(o, p) ? 'Sit down and eat' : 'Eat standing up', () => this.eats(o, p));
      const keeps = this.g.cabinet?.word(p);
      if (keeps) add(keeps, () => this.g.cabinet.opens(o, p));
      if (p.kind === 'chair' && !this.sits) add('Sit down', () => this.#sit(o, p), 0.15);
    }
    return l;
  }
  #chair(o, t) {
    return o.has.find(p => p.kind === 'chair' && hypot(p.x - t.x, p.z - t.z) < 1.25);
  }
  #snack() {
    return Object.keys(this.g.st.bag.goods ?? {}).find(k => this.g.st.bag.goods[k] > 0 && GOODS[k]?.food !== false); // prettier-ignore
  }
  // At one's own table: more good sitting down, and more again beside a fire.
  eats(o, t) {
    const { g } = this,
      { st } = g,
      chair = this.#chair(o, t),
      k = st.bag.food >= 1 ? null : this.#snack();
    if (k) {
      if (--st.bag.goods[k] <= 0) delete st.bag.goods[k];
    } else st.bag.food--;
    if (chair) this.#sit(o, chair, t);
    else g.one.play('eat', { arms: true });
    st.hp = min(1, st.hp + 0.15 + (chair ? 0.15 : 0) + (o.warm ? 0.15 : 0));
    g.wants.eats(0.75, !!o.warm);
    if (!g.friends) st.T += MEAL;
    t.laid = true;
    this.#touch();
    this.#show(o);
    this.hint(
      o.warm
        ? chair
          ? 'Hot, out of a bowl, and at a table. It is a different thing altogether.'
          : 'Hot, and out of a bowl. You eat it standing, as if you had somewhere to be.'
        : chair
          ? 'Cold, but at your own table. Nobody tells you to hurry.'
          : 'You eat it standing, looking at where a chair could be.',
      5,
    );
  }
  #sit(o, p, t) {
    const { st, one, body } = this.g,
      c = cos(o.yaw),
      s = sin(o.yaw),
      x = o.x + p.x * c + p.z * s,
      z = o.z - p.x * s + p.z * c;
    // the back of a chair is at its +z; whoever eats looks at the table
    const yaw = t ? Math.atan2(-(t.x - p.x), -(t.z - p.z)) + o.yaw : o.yaw + p.yaw;
    this.sits = { x, z, arm: st.sword, t: 0 };
    Object.assign(st, { x, z, sword: 0 });
    Object.assign(body, { vx: 0, vz: 0 });
    one.yaw = yaw;
    one.play('sitting-idle', { hold: true });
  }
  #up() {
    const { st, one } = this.g;
    if (one.act?.name === 'sitting-idle') one.act = null;
    if (this.sits.arm && !st.sword && st.arms.includes(this.sits.arm)) st.sword = this.sits.arm;
    this.sits = null;
  }

  // ------------------------------------------------------------------ the chest
  #lid(up) {
    const { o, p } = this.on ?? {};
    if (!p || !!p.ajar === up) return;
    if (up) p.ajar = true;
    else delete p.ajar;
    this.#touch();
    this.#show(o);
  }
  opens(o, p) {
    this.on = { o, p };
    this.#lid(true);
    if (o.lost) o.lost.told = true;
    this.g.shell.aside(this.box);
  }
  // What they have with them that goes into a chest: [[k, n, take it out of the pack by n]…]
  #has() {
    const { st } = this.g,
      { bag } = st,
      l = ['food', 'wood', 'coin'].map(k => [k, floor(bag[k]), n => (bag[k] -= n)]);
    for (const [k, n] of Object.entries(bag.goods ?? {}))
      l.push([k, floor(n), m => (bag.goods[k] -= m) > 0 || delete bag.goods[k]]);
    for (const i of st.arms) if (i && !ARMS[i].throws) l.push([`arm ${i}`, 1, () => disarm(st, i)]);
    return l.filter(([, n]) => n >= 1);
  }
  #gives(k, n) {
    const { st } = this.g,
      { bag } = st;
    if (k.startsWith('arm ')) {
      const was = st.sword;
      arm(st, +k.slice(4));
      st.sword = was;
    } else if (['food', 'wood', 'coin'].includes(k)) bag[k] += n;
    else (bag.goods ??= {})[k] = (bag.goods[k] ?? 0) + n;
  }
  #inside() {
    const { o, p } = this.on,
      left = floor(ROOM - full(p.holds)),
      // the one thing, or how many of them: all, half or one
      item = (k, n, most, word, moves) => ({
        id: k,
        icon: k.startsWith('arm ') ? ICON[k.slice(4)] : ['coin', 'food', 'wood'].includes(k) ? k : 'pack', // prettier-ignore
        name: cap(say({ [k]: n })),
        at: n < 2,
        why: most < 1 && `There is no room for ${n > 1 ? 'them' : 'it'}.`,
        acts: [...new Set([most, round(most / 2), 1])].filter(m => m >= 1).map(m => [m === n ? (n > 1 ? `${word} all of it` : word) : `${word} ${say({ [k]: m })}`, () => (moves(m), this.#touch(), this.#show(o))]), // prettier-ignore
      });
    return {
      title: 'The chest',
      say: o.lost && !o.lost.sure ? this.#gone(o) : undefined,
      halves: [
        {
          head: 'In the chest',
          empty: 'Boards, and the smell of them.',
          items: Object.entries(p.holds ?? {})
            .filter(([k, n]) => n >= 1 && !(k.startsWith('arm ') && this.g.st.arms.includes(+k.slice(4)))) // prettier-ignore
            .map(([k, n]) => item(k, floor(n), floor(n), 'Take', m => this.#gives(k, -puts(p, k, -m)))),
        },
        {
          head: 'On you',
          empty: 'You have nothing on you that goes in.',
          items: this.#has()
            .filter(([k]) => !(k.startsWith('arm ') && p.holds?.[k]))
            .map(([k, n, out]) => item(k, n, min(n, space(p, k)), 'Put in', m => out(puts(p, k, m)))),
        },
      ],
      foot: [{ text: left > 0 ? `There is room for ${left} more, counted in measures of grain.` : 'There is no room for anything more.' }], // prettier-ignore
    };
  }

  // ------------------------------------------------------------------ while nobody is at home
  // A day at one of their cabins. Whoever lives near looks in now and then, and somebody in want may take something along (base/ownroom.js). The same whether
  // anybody watches or not: only how long the traveller has been gone counts.
  dawn(o, day, gone) {
    const { trade } = this,
      F = trade.needs?.people,
      p = o.has?.find(p => p.kind === 'chest');
    if (!F || o.owner !== 'you') return;
    if (o.lost) this.#after(o, p, day, F);
    if (!p || !full(p.holds) || gone < 2) return;
    if (o.lives?.length) {
      // whoever has moved in eats what is there
      const k = Object.keys(p.holds).find(k => k === 'food' || (GOODS[k]?.food !== false && GOODS[k]));
      if (k) ((o.ate = (o.ate ?? 0) + 1), puts(p, k, -min(1, p.holds[k])));
      return;
    }
    if (o.lost && o.lost.back === undefined) return; // one story at a time: whoever was at it last is still to be found
    const n = trade.nearNode(o, n => F.at(n.id).length > 0);
    if (!n || trade.r('chest') > looksIn(max(0, D(n, o) - (n.r ?? 0)), o.open, gone)) return;
    const who = F.one(F.at(n.id)),
      took = who && tempted(p.holds, mind(F, who));
    if (!took) return;
    for (const k in took) puts(p, k, -took[k]);
    p.ajar = true;
    o.open = true; // nobody who has both arms full shuts a door
    this.#spend(n.id, who, took, 1);
    const seen = trade.r('chest') < F.watched(n.id),
      N = trade.s.nodes[n.id],
      e = trade.note('took from a chest', o, { by: who.id, name: who.name, to: 'you', node: n.id, house: o.id, took, ...(!seen && { quiet: true }), w: +seen, why: because(F.hungry(who) > 0.3 ? N.hungry : null) }); // prettier-ignore
    o.lost = { e: e.id, day, by: who.id, name: who.name, node: n.id, took, known: seen };
    this.#touch();
  }
  // What was taken is somebody's now: coin and bread in their house, the rest in the larder of the place. way: -1 takes it out again; gives what there was.
  #spend(node, who, took, way) {
    const { needs } = this.trade,
      got = {};
    for (const [k, n] of Object.entries(took)) {
      let m = n;
      if (k === 'coin') {
        if (way < 0) m = min(n, floor(who.coin));
        who.coin += way * m;
      } else if (k === 'food') {
        if (way < 0) m = min(n, floor(needs.count(node, 'food') / 2));
        if (way > 0) who.bread += m;
        else needs.put(node, 'food', -m);
      } else if (k === 'wood' || SMALL.includes(k)) {
        if (way < 0) m = min(n, floor(needs.count(node, k)));
        needs.put(node, k, way * m);
      }
      if (m > 0) got[k] = m;
    }
    return got;
  }
  // It becomes known, or it weighs on them, or they have been asked for it.
  #after(o, p, day, F) {
    const { trade } = this,
      t = o.lost,
      who = F.person(t.by);
    if (t.back !== undefined) return t.told && day - t.back > 3 ? void delete o.lost : undefined;
    if (day - t.day > LATE && (t.sure || !t.told)) return void delete o.lost;
    const r = trade.r('chest');
    if (!t.known && r < 0.06) t.known = true; // new shoes, or bread in a house that had none
    if (!who || who.gone || !p) return;
    if (t.wants === undefined ? r > 1 - sorry(mind(F, who)) : t.wants === day - 2) {
      const got = this.#spend(t.node, who, t.took, -1);
      const over = {};
      for (const k in got) {
        const n = puts(p, k, got[k]);
        if (n < got[k]) over[k] = got[k] - n;
        if (!(got[k] = n)) delete got[k];
      }
      this.#spend(t.node, who, over, 1); // what the chest will not hold goes home again
      if (!Object.keys(got).length) return;
      delete p.ajar;
      trade.owns.word(who.id, true);
      const e = trade.note('brought it back', o, { by: who.id, name: who.name, to: 'you', node: t.node, house: o.id, took: got, w: 1, why: because(t.asked ?? t.e) }); // prettier-ignore
      Object.assign(t, { back: day, got, told: false, sure: true, e: e.id });
      this.#touch();
    }
  }
  // What one sees standing there.
  #gone(o) {
    const t = o.lost,
      n = this.trade.node[t.node],
      old = this.g.date() - t.day,
      when = old < 2 ? 'Not long ago' : old < 9 ? 'Some days ago' : 'A good while ago';
    if (t.back !== undefined) return `Somebody has been here and has shut the lid again. In the chest lies ${say(t.got)} that was gone. ${t.name} of ${n.name} brought it back.`; // prettier-ignore
    return `${when} somebody has been at the chest. Gone: ${say(t.took)}. ${old < 9 ? `Muddy feet, in and out again, and off to the ${wind(o, n)}, where ${n.name} lies.` : `The nearest people are in ${n.name}, to the ${wind(o, n)}.`}`; // prettier-ignore
  }
  // Somebody who lives there, or near the cabin, can be asked. They say what they know, and it is for the traveller to say what is to become of it.
  #asks(st) {
    const { g } = this;
    if (g.crowd.hunted || g.flight.on || st.savage) return [];
    const mine = this.#owed(st);
    if (mine.length) return mine;
    const o = g.ledger.made(st.x, st.z, ASKED).find(o => o.owner === 'you' && o.lost?.told && !o.lost.sure);
    if (!o) return [];
    let best = null,
      least = 2.4;
    for (const q of g.crowd.list) {
      if (q.dead || !q.p?.name || q.p.child || this.asked?.has(q.p.name + o.lost.e)) continue;
      const d = D(q, st);
      if (d < least) [best, least] = [q, d];
    }
    return best ? [{ d: least + 0.4, label: `Ask ${best.p.name} about your chest`, act: () => this.#talks(o, best.p.name) }] : []; // prettier-ignore
  }
  // Somebody of whom the traveller has something, and who knows it (base/owns.js): they say so, and it is given back or not.
  #owed(st) {
    const { g, trade } = this,
      { owns } = trade;
    for (const y of owns.s.yours) {
      if (y.known === undefined) continue;
      const q = g.crowd.list.find(q => !q.dead && q.p?.name === y.name && D(q, st) < 2.6);
      if (q) return [{ d: D(q, st) + 0.2, label: `${y.name} wants a word`, act: () => this.#faces(y) }];
    }
    return [];
  }
  #faces(y) {
    const { g, trade } = this,
      { owns } = trade,
      { bag } = g.st,
      it = y.what === 'coin' ? `${y.n} ${y.n === 1 ? 'coin' : 'coins'}` : y.what === 'grain' ? `${y.n} of grain` : GOODS[y.what] ? say({ [y.what]: y.n }) : `the ${y.what}`, // prettier-ignore
      pot = { coin: 'coin', grain: 'food' }[y.what],
      has = pot ? bag[pot] >= y.n : y.key ? owns.holds(y.key) === 'you' || trade.horses?.l.some(h => `horse:${h.id}` === y.key && h.by === 'you') : true, // prettier-ignore
      replies = [];
    if (has)
      replies.push([`“Here.” Give back ${it}.`, () => {
        replies.length = 0;
        if (pot) bag[pot] -= y.n;
        owns.returns(y);
        return `${y.name} looks at it, and then for a while at you. “Well. That is more than most would do.”`;
      }]); // prettier-ignore
    replies.push(['“I do not know what you mean.”', () => {
      replies.length = 0;
      owns.keeps(y);
      return `“You know very well.” ${y.name} says it loud enough for the others.`;
    }]); // prettier-ignore
    g.errands.talk(() => ({ name: y.name, text: [`“You have something of mine.” ${y.name} does not step aside. “${cap(it)}. I want it back.”`], replies })); // prettier-ignore
  }
  #talks(o, name) {
    const t = o.lost,
      { g } = this,
      n = this.trade.node[t.node],
      own = name === t.name;
    (this.asked ??= new Set()).add(name + t.e);
    const knows = own || (t.known && hash(t.e, [...name].reduce((a, c) => a + c.charCodeAt(0), 0), 2073) < 0.7); // prettier-ignore
    if (!knows)
      return g.errands.talk(() => ({ name, text: [t.known ? '“I keep out of such things. Ask somebody who does not.”' : '“A chest? No. Nobody has said a word about a chest. But somebody will. They always do.”'], replies: [] })); // prettier-ignore
    t.sure = true;
    this.#touch();
    const who = this.trade.needs.people.person(t.by),
      need = who && this.trade.needs.people.hungry(who) > 0.3,
      text = own
        ? [`“That was me.” ${name} looks at the ground. “I thought nobody was coming back. I took ${say(t.took)}.”`]
        : [`“${t.name} of ${n.name}. Came along the road with both arms full, and looked at nobody. ${cap(say(t.took))}, was it? That would be about right.”`]; // prettier-ignore
    if (need) text.push(own ? '“There was nothing in the house.”' : '“They have had nothing in that house for days. I am only saying.”'); // prettier-ignore
    const replies = [
      [own ? '“I want it back.”' : `“Tell ${t.name} that I want it back.”`, () => ((replies.length = 0), this.#wants(o, who, own))], // prettier-ignore
      [
        own ? '“Keep it.”' : `“Let ${t.name} keep it.”`,
        () => ((replies.length = 0), this.#lets(o, who, own)),
      ],
    ];
    g.errands.talk(() => ({ name, text, replies }));
  }
  #wants(o, who, own) {
    const { trade } = this,
      t = o.lost,
      F = trade.needs.people,
      will = who && !who.gone && trade.r('chest') < yields(mind(F, who)),
      e = trade.note(will ? 'asked for it back' : 'would not give it back', o, { by: 'you', to: t.by, name: t.name, node: t.node, house: o.id, w: 1, why: because(t.e) }); // prettier-ignore
    if (who) trade.lives.happened({ who: [who.id], to: 'you', thing: 'what was in the chest', did: 'was asked for it back', wrong: 0.1, loss: 0.2 }); // prettier-ignore
    if (!will && who) trade.owns.word(who.id, false); // and that is known of them (base/owns.js)
    if (will) Object.assign(t, { wants: floor(this.g.date()) + 1, asked: e.id });
    this.#touch();
    return own
      ? will
        ? '“Yes. Give me two days. It will be in the chest, or what is left of it.”'
        : '“I have not got it any more. And if I had, I would think about it.”'
      : will
        ? '“I will say so. I should not wonder if it was back in your chest by the day after tomorrow.”'
        : '“I will say so. I know what the answer will be, and so do you.”';
  }
  #lets(o, who, own) {
    const { trade } = this,
      t = o.lost;
    trade.note('let them keep it', o, { by: 'you', to: t.by, name: t.name, node: t.node, house: o.id, took: t.took, w: 1, why: because(t.e) }); // prettier-ignore
    if (who) trade.lives.happened({ who: [who.id], to: 'you', thing: 'what was in the chest', did: 'was let off', good: 0.6, relief: 0.5, living: 1 }); // prettier-ignore
    delete o.lost;
    this.#touch();
    return own ? `${t.name} says nothing for a while, and then nods, twice.` : '“I will tell them that. They will not know where to look.”'; // prettier-ignore
  }
  // Robbers, or a fire (craft.js): whoever it was takes what is worth carrying. into: a gang.
  robbed(o, G, day, e) {
    const p = o.has?.find(p => p.kind === 'chest');
    if (!p || !full(p.holds)) return;
    const took = { ...p.holds };
    p.holds = {};
    p.ajar = true;
    G.coin = (G.coin ?? 0) + (took.coin ?? 0);
    G.loot = (G.loot ?? 0) + (took.food ?? 0);
    const n = this.trade.nearNode(o);
    o.lost = { e, day, by: G.id, name: G.boss, node: n.id, took, known: true, gang: true };
  }

  // ------------------------------------------------------------------ every frame
  update(dt, { playing }) {
    const { st, one, body } = this.g;
    if ((this.wait -= dt) < 0) {
      this.wait = 0.3;
      this.here = playing ? this.#at(st) : null;
      if (this.here) this.#notes(this.here, st);
    }
    if (this.sits) {
      const s = this.sits;
      s.t += dt;
      if (!playing || hypot(body.vx, body.vz) > 0.4 || D(s, st) > 0.6 || (s.t > 0.3 && one.act?.name !== 'sitting-idle')) this.#up(); // prettier-ignore
    }
    const c = this.carry;
    if (!c) return;
    if (!playing || this.here !== c.o) {
      if (!playing || (c.away = (c.away ?? 0) + dt) > 1.5) this.drops();
      return;
    }
    c.away = 0;
    const f = this.g.facing() - c.o.yaw,
      k = cos(c.o.yaw),
      s = sin(c.o.yaw),
      dx = st.x - c.o.x,
      dz = st.z - c.o.z,
      me = [dx * k - dz * s, dx * s + dz * k],
      R = (c.room.parts ?? [c.room]).find(r => holds(r.pts, ...me)) ?? c.room,
      has = (c.o.has ?? []).filter(p => p !== c.from),
      p = (c.spot = held({ ...R, taken: null }, has, c.kind, me, [-sin(f), -cos(f)], c.turn));
    c.mesh.visible = true;
    Object.assign(c.at, { x: c.o.x + p.x * k + p.z * s, y: c.d.y + (p.ok ? 0.01 : 0.22), z: c.o.z - p.x * s + p.z * k }); // prettier-ignore
    c.mesh.rotation.y = c.o.yaw + p.yaw;
  }
  // Told once, to whoever stands before it.
  #notes(o, st) {
    const t = o.lost,
      p = t && !t.told && o.has?.find(p => p.kind === 'chest');
    if (!p) return;
    t.told = true;
    this.hint(t.gang ? `${t.name} and the others have been here. The chest is empty: ${say(t.took)}, gone.` : this.#gone(o), 9); // prettier-ignore
    this.#touch();
    if (t.gang) delete o.lost;
  }
}
