// Taking what belongs to other people in a city: creeping up behind somebody, a purse, a chest in a room where people sleep. Who hears and who sees it is
// base/unheard.js; what comes of it is the same as for anybody else there (street/thefts.js, base/cases.js), up to standing before the judge (law.js).
// Every coin comes out of a real house, and somebody there will miss it. Only of a street whose people are somebody can anything be taken.
// Kept in st.book.thieving: { hot: [{ what, worth, from, city, day }] things that are worth more than one can explain, here: { city: the day one was last seen
//   about there }, open: { 'city house': day } which chests one has been into, lacks: { 'city house': day } whose dear thing is gone, purse }
import { bearing } from 'base/world.js';
import { WEAR } from 'base/crowd.js';
import { AXE } from 'base/arms.js';
import { hash } from 'base/random.js';
import { steps, ears, sight, Wary } from 'base/unheard.js';
import { toWorld } from 'base/within.js';
import { CLOTHES } from './wares.js';
import { PENCE } from './street/rules.js';

const { hypot, floor, min, max } = Math,
  NEAR = 15, // from how far anybody is asked whether they notice
  REACH = 1.35,
  SEEN = 0.3, // how plainly somebody has to see it to be able to say so
  LOW = 0.42, // how far one goes down
  YEAR = 96,
  // where people keep what they do not want to lose
  CHESTS = { chest: 'the chest', smallChest: 'the small chest', cupboard: 'the cupboard', dresser: 'the dresser', hamper: 'the hamper', crocks: 'the crocks', bed: 'the straw of the bed' }, // prettier-ignore
  // what a house of that rank has one of; worth: in coin, to somebody who may show it
  DEAR = {
    seat: [['a silver cup', 26], ['a pair of candlesticks', 22], ['a ring with a blue stone', 30], ['a small clockwork bird that does not work', 24]],
    key: [['a brass candlestick', 9], ['a good knife with a horn handle', 11], ['a pewter jug', 8], ['a comb of real ivory, very likely', 12]],
  }, // prettier-ignore
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  coins = n => `${n} ${n === 1 ? 'coin' : 'coins'}`;

export class Thieving {
  constructor(g) {
    this.g = g;
    this.creeping = false;
    this.wary = new Wary();
    this.wait = 0;
    this.near = [];
    this.told = new Map(); // who has looked round, and when
    this.clock = 0;
    for (const c of g.cities) if (c.street) c.street.you = () => this.about(c);
  }
  get kept() {
    return (this.g.st.book.thieving ??= { hot: [], here: {}, open: {}, lacks: {} });
  }
  // Have they been seen in that city these last days?
  about(c) {
    return this.g.date() - (this.kept.here[c.name] ?? -99) < 8;
  }
  // The city they are in, if its street is awake.
  get city() {
    const { st } = this.g,
      c = this.g.cities.find(c => c.built && hypot(c.at.x - st.x, c.at.z - st.z) < c.site.most + 5);
    return c?.street?.street ? c : null;
  }
  // How much softer than others they tread. Plates do not help.
  get hush() {
    const { st } = this.g;
    return (CLOTHES.tunic[st.dress.tunic]?.hush ?? 0) - (st.wear & WEAR.plates ? 0.6 : 0);
  }
  toggle() {
    const { g } = this;
    if (this.creeping) return void (this.creeping = false);
    if (!this.#may()) return;
    this.creeping = true;
    g.shell.hands.quick = false; // whoever was hurrying does not any more
  }
  #may() {
    const { g } = this;
    return !g.st.savage && !g.st.out && !g.life.aboard && !g.flight.on && !g.crowd.hunted;
  }
  // Before each step (game/walking.js): lower, slower, and nobody runs like that.
  walks(dt, body) {
    if (this.creeping && !this.#may()) this.creeping = false;
    this.g.fight.unlit = this.creeping; // nobody creeps with a burning torch
    const to = this.creeping ? LOW : 0;
    if (Math.abs(body.low - to) > 0.002) body.low += (to - body.low) * (1 - Math.exp(-dt * 7));
    else body.low = to;
    if (!this.creeping) return;
    body.walk *= 0.62;
    body.jog = body.walk * 1.7;
  }

  // ------------------------------------------------------------------ who notices
  update(dt, playing) {
    const { g } = this,
      { st, body } = g;
    this.clock += dt;
    const c = playing && this.city;
    if (g.ownroom.carry) g.shell.offer('creep', 'Turn it');
    else g.shell.offer('creep', playing && (this.creeping || ((c || g.cabinet?.about) && this.#may())) ? (this.creeping ? 'Stand up' : 'Creep') : null); // prettier-ignore
    if (!c) return void this.wary.clear();
    if ((this.wait += dt) < 0.1) return;
    const gone = this.wait;
    this.wait = 0;
    this.kept.here[c.name] = floor(g.date());
    const dark = g.craft.dark() * (st.sword === AXE && !this.creeping ? 0.4 : 1), // whoever carries a light is seen by it
      room = g.indoors.inside,
      v = hypot(body.vx, body.vz),
      l = c.people.list.filter(o => !o.dead && D(o, st) < NEAR && Math.abs(o.y - st.y) < 2.6),
      din = min(1, 0.75 * g.air.rain + (dark > 0.5 ? 0 : 0.05 * l.length)),
      far = steps({ v, low: body.low, on: room ? 'boards' : g.snow.here > 0.3 ? 'snow' : 'stone', hush: this.hush }); // prettier-ignore
    this.near = l.map(o => {
      const wall = g.indoors.within(o.x, o.z) !== room,
        asleep = c.street.sleeps(o.p.street);
      return {
        o,
        id: o.p.id,
        d: D(o, st),
        asleep,
        hears: ears(far, { din: room ? 0.4 * din : din, wall, asleep }),
        sees: sight(o, st, { dark: room ? dark * 0.75 : dark, low: body.low, wall, asleep }),
      };
    });
    this.wary.step(gone, this.near);
    for (const { o, id, asleep, sees } of this.near) {
      if (this.wary.of(id) < 1 || this.clock - (this.told.get(id) ?? -99) < 40) continue;
      if (asleep) {
        c.street.wakes(o.p.street);
        g.hint('“Who is there?” Somebody has sat up in the dark.', 5);
      } else if (this.creeping && sees < 0.5 && !room) g.hint(`${o.p.name ?? 'Somebody'} looks round.`, 3);
      else if (room && o.p.street && this.#house(c)?.folk.includes(o.p.street))
        g.hint(dark > 0.5 ? '“Out! Get out of my house!”' : `“You are in my house,” says ${o.p.name}. It is not a question.`, 5); // prettier-ignore
      else continue;
      this.told.set(id, this.clock);
    }
  }
  // Whose room they are in: the house as the street has it (street/rules.js), or null.
  #house(c) {
    const { now, inside } = this.g.indoors,
      [name, i] = (inside && now?.h.id.split(':')) || [];
    return name === c.name ? (c.street.owner(+i)?.house ?? null) : null;
  }

  // ------------------------------------------------------------------ what can be taken
  hands(st) {
    const l = [],
      { g } = this,
      c = this.city;
    if (!c || !this.#may() || g.life.now?.kind === 'king') return l;
    const { street } = c.street;
    if (this.creeping && !g.indoors.inside)
      for (const { o, id, d, sees } of this.near) {
        const p = street.s.people[o.p.street];
        if (!p || d > REACH || sees > 0.12 || this.wary.of(id) > 0.9 || street.age(p) < 14) continue;
        l.push({ d: d * 0.2, label: `Take ${p.name}’s purse`, act: () => this.#purse(c, o, p) });
      }
    const h = this.#house(c);
    if (h && !h.folk.some(i => street.guild.has(i) && street.guild.you.in)) this.#rooms(c, h, st, l);
    return l;
  }
  // Those who would be able to say who it was: { ids: as they are in the book of what was done, guard: one of the guard has seen it }
  #seers(c, but = null) {
    const { g } = this,
      l = this.near.filter(q => q.o !== but && q.sees > SEEN);
    return {
      ids: l.filter(q => q.o.p.street).map(q => c.mind(q.o.p)),
      guard: l.some(q => q.o.p.job === 'guard' && !g.law.reigns(c.side)),
      first: l[0]?.o.p.name ?? null,
    };
  }
  // It is done, and now it is one of the things that were done in this city. n: pence, or 0 where it was something else.
  #done(c, h, to, { what, worth, n = 0, felt = false, but }) {
    const { street } = c.street,
      cases = street.thefts.cases,
      { ids, guard, first } = this.#seers(c, but),
      me = street.mind(to.id);
    bearing.of?.wicked(0.02);
    const k = cases.done({ day: street.date, by: 'you', to: me, what, worth, saw: felt ? [...new Set([...ids, me])] : ids, place: street.place }); // prettier-ignore
    k.n = n || Math.round(worth * PENCE);
    if (ids.some(i => h.folk.some(q => street.mind(q) === i))) k.knows[me] = 1; // what one of a house has seen all of them know
    if (k.knows[me] || guard) {
      Object.assign(k, { thinks: 'you', sure: 1 });
      h.likes.you = max(-1, (h.likes.you ?? 0) - 0.5);
    }
    if (guard) cases.brings(k.id, street.date);
    return felt ? '' : guard ? ' There is a guard looking straight at you.' : first ? ` ${first} has seen it.` : ' Nobody saw you. They will find out by themselves.'; // prettier-ignore
  }
  #purse(c, o, p) {
    const { g } = this,
      { st } = g,
      { street } = c.street,
      h = street.of(p),
      n = min(8, floor((h.coin * 0.22) / PENCE)),
      felt = Math.random() < 0.05 + 0.75 * this.wary.of(o.p.id) ** 1.5;
    g.one.play('pick-up', {});
    if (n < 1) return g.hint(felt ? `“That is my handkerchief,” says ${p.name}. “You can have it.”` : 'A button, a bit of string, and a crust in a cloth. You put it back.', 5); // prettier-ignore
    if (felt && this.wary.of(o.p.id) > 0.5) {
      // caught with the hand in it: nothing is gone, and everybody has turned round
      this.wary.k.set(o.p.id, 1);
      const say = this.#done(c, h, p, { what: 'coin', worth: 1, n: PENCE, felt: true, but: o });
      return g.hint(`${p.name} has you by the wrist. “Is that your hand? It is not mine.”${say}`, 6);
    }
    h.coin -= n * PENCE;
    st.bag.coin += n;
    const say = this.#done(c, h, p, { what: 'coin', worth: n, n: n * PENCE, felt, but: o });
    g.hint(felt ? `${coins(n)}. “Hey! HEY! That one there!”` : `${coins(n)}.${say}`, 6);
  }
  // The chest, or what they have instead; and the book, where somebody keeps one.
  #rooms(c, h, st, l) {
    const { g, kept } = this,
      { street } = c.street,
      { now } = g.indoors,
      day = floor(g.date()),
      key = `${c.name} ${h.id}`;
    let best = null,
      least = 1.7;
    for (const { plan } of now.parts)
      for (const o of plan.items) {
        if (!CHESTS[o.kind]) continue;
        const [x, z] = toWorld(now.h.d, o.x, o.z),
          d = hypot(x - st.x, z - st.z) - max(o.w ?? 0.6, o.d ?? 0.6) / 2 + (o.kind === 'bed' ? 0.5 : 0);
        if (d < least) ((least = d), (best = o));
      }
    if (!best) return;
    const head = street.head(h);
    if (street.guild.owe(h).length >= 2 && !kept.hot.some(o => o.book === h.id && o.city === c.name))
      l.push({ d: 0.35 + least * 0.1, label: 'Take the book of debts', act: () => {
        kept.hot.push({ what: `${head.name}’s book of debts`, book: h.id, worth: 0, from: head.name, city: c.name, day }); // prettier-ignore
        g.one.play('pick-up', {});
        const say = this.#done(c, h, head, { what: 'a book', worth: 6 });
        g.hint(`Half the street is in here, in a very small hand.${say}`, 6);
      } }); // prettier-ignore
    if (day - (kept.open[key] ?? -99) < 6) return;
    l.push({ d: 0.4 + least * 0.1, label: `Look into ${CHESTS[best.kind]}`, act: () => this.#opens(c, h, key, day) }); // prettier-ignore
  }
  // What a house has that is worth more than all the rest, or null.
  dear(c, h) {
    const { street } = c.street,
      l = DEAR[street.rank(h)],
      gone = this.kept.lacks[`${c.name} ${h.id}`];
    if (!l || (gone !== undefined && this.g.date() - gone < 2 * YEAR)) return null;
    const [what, worth] = l[floor(hash(parseInt(h.id.slice(1)), c.name.length, 2401) * l.length)];
    return { what, worth };
  }
  #opens(c, h, key, day) {
    const { g, kept } = this,
      { st } = g,
      { street } = c.street,
      head = street.head(h),
      n = min(12, floor((h.coin * 0.15) / PENCE)),
      dear = this.dear(c, h);
    g.one.play('pick-up', {});
    kept.open[key] = day;
    if (!n && !dear) return g.hint('Two blankets and a child’s shoe. There is only the one.', 5);
    h.coin -= n * PENCE;
    st.bag.coin += n;
    if (dear) {
      kept.hot.push({ ...dear, from: head.name, city: c.name, day });
      kept.lacks[key] = day;
    }
    const say = this.#done(c, h, head, { what: dear ? dear.what : 'coin', worth: n + (dear?.worth ?? 0), n: n * PENCE }); // prettier-ignore
    g.hint(`${[n && coins(n), dear?.what].filter(Boolean).join(', and ')}.${say}`, 7);
  }
  // Something is given back, sold or burned.
  drops(o) {
    this.kept.hot = this.kept.hot.filter(q => q !== o);
  }
  // For the page of what one has.
  lines() {
    const { hot } = this.kept;
    return hot.length ? [{ head: 'What you would rather not explain' }, ...hot.map(o => ({ text: o.what[0].toUpperCase() + o.what.slice(1) + '.', small: o.book ? 'It is not worth anything, except to everybody who is in it.' : `From ${o.from}’s house.` }))] : []; // prettier-ignore
  }
}
