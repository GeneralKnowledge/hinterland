// What the traveller's own body wants (base/wants.js has the rules): told in words, felt in the legs and arms and in how wounds close, and seen by others, some of
// whom ask them in. Who did is remembered, and can be paid back.
//   wants.eats(n, hot)      they have eaten: 1 a great meal, 0.3 something in passing
//   wants.sleeps(days, bed) a night is over, or an hour: { rest, says } (game/going.js)
//   wants.legs, arms, mends what the walker and the fight ask each frame
//   wants.seen              what somebody says who looks at them, or null
// Saved in st.wants: { full, rest, chill, wet, owes: [{ id, name, day, e }] }
import {
  arms,
  asksIn,
  cold,
  eats,
  goes,
  hungry,
  legs,
  mends,
  night,
  puffs,
  skips,
  tired,
  weathers,
  well,
} from 'base/wants.js';
import { GOODS } from 'base/everyday.js';
import { because } from 'base/ledger.js';
import { hash } from 'base/random.js';
import { LEAKS } from 'base/ruin.js';
import { ERG } from './lands.js';

const { hypot, floor, min, max } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  SKIP = 0.012, // of a day in one frame: that was no frame
  WARMS = 4.5, // metres from a fire
  OWED = 6, // as many as anybody remembers
  // from the first to the worst of it: how it feels, and what somebody says who sees it
  FEELS = {
    hungry: [
      'It is a good while since you ate. Running takes more out of you than it did.',
      'You are very hungry. You cannot run for long, and you keep thinking of bread.',
    ],
    cold: [
      'The cold has got into your clothes. Small wounds take longer to close.',
      'You are chilled through, and your hands are slow. A fire, or a room with one, would help.',
    ],
    tired: [
      'You have been on your feet for a long time. Your arms have grown heavy.',
      'You could fall asleep standing. Every blow comes late.',
    ],
  },
  SEEN = {
    hungry: ['“When did you last eat? No, do not tell me.”', '“One can hear your stomach from over here.”'],
    cold: ['“You look frozen. Stand nearer to the fire.”', '“Your lips are blue. Sit down. Sit down first.”'],
    tired: [
      '“You were asleep just now. You were talking, and you were asleep.”',
      '“Those are not eyes, those are two holes.”',
    ],
  },
  ASK = {
    hungry: '“You have had nothing today, have you? There is a pot on. It is not much of a pot.”',
    cold: '“You are blue. Come in to the fire, and mind the step.”',
    tired: '“Sit down in our house for an hour, before you lie down in the road.”',
  },
  WHY = {
    cold: 'You woke again and again, because of the cold.',
    wet: 'It rained in on you half the night.',
    hungry: 'It is hard to sleep on an empty stomach.',
    bed: '',
  };

export class Wants {
  constructor(g) {
    Object.assign(this, { g, puff: 1, wait: 0, told: {}, T: null, asked: new Map(), spoke: 0 });
    g.feels?.push(
      () => this.#line('hungry'),
      () => this.#line('cold'),
      () => this.#line('tired'),
    );
  }
  get w() {
    return (this.g.st.wants ??= { ...well(), owes: [] });
  }
  // Nobody asks a king whether they have eaten, those who live in the wild have their own ways, and a film is no life.
  get on() {
    const { g } = this;
    return !g.st.savage && g.life.now?.kind !== 'king' && !g.watch?.was && !g.arena?.on;
  }
  get hungry() {
    return this.on ? hungry(this.w) : 0;
  }
  get cold() {
    return this.on ? cold(this.w) : 0;
  }
  get tired() {
    return this.on ? tired(this.w) : 0;
  }
  get legs() {
    return this.on ? legs(this.w, this.puff) : { jog: 1, walk: 1 };
  }
  get arms() {
    return this.on ? arms(this.w) : 1;
  }
  get mends() {
    return this.on ? mends(this.w) : 1;
  }
  // What is worst, and how bad: [what, 0..1].
  get worst() {
    return ['hungry', 'cold', 'tired'].map(k => [k, this[k]]).reduce((a, b) => (b[1] > a[1] ? b : a));
  }
  get seen() {
    const [k, n] = this.worst;
    return n > 0.3 ? SEEN[k][+(n > 0.7)] : null;
  }
  #line(k) {
    const n = this[k];
    return n < 0.12 ? null : FEELS[k][+(n > 0.6)];
  }

  // ------------------------------------------------------------------ eating and sleeping
  eats(n, hot = false) {
    const { w } = this;
    eats(w, n);
    if (hot) w.chill *= 0.4;
  }
  // Whatever there is in the bag that can be eaten as it is: [what it is, eat it], or null.
  get bite() {
    const { bag } = this.g.st,
      k = Object.keys(bag.goods ?? {}).find(k => bag.goods[k] > 0 && GOODS[k] && GOODS[k].food !== false);
    if (bag.food >= 1) return ['some of your food', () => (bag.food--, this.#bites(0.6))];
    return k ? [GOODS[k].one ?? k, () => (--bag.goods[k] > 0 || delete bag.goods[k], this.#bites(0.3))] : null; // prettier-ignore
  }
  #bites(n) {
    const { g } = this;
    this.eats(n);
    g.st.hp = min(1, g.st.hp + 0.1);
    g.one.play('eat', { arms: true });
    g.hint('Cold, and eaten standing. It does what it is for.', 4);
  }
  // Where they are, as base/wants.js asks it.
  #where() {
    const { g } = this,
      { st, body, air } = g,
      o = g.ownroom.here ?? g.ledger.made(st.x, st.z, 8).find(o => o.kind === 'tent' && o.done >= 1),
      own = o && o.kind !== 'tent',
      under = g.inside() || body.room > 0.5 || !!o,
      leaks = own ? min(1, max(0, ((o.worn ?? 0) - LEAKS) / (1 - LEAKS)) * 2) : 0,
      fire = own && o.warm ? true : !g.inside() && g.craft.fire(st.x, st.z) < WARMS;
    return {
      warm: max(g.quarry.warm(), 0.3 * (g.share?.[ERG] ?? 0)), // sand keeps some of the day
      snow: under ? 0 : min(1, air.snow + 0.5 * (g.snow.here ?? 0)),
      roof: !under ? 0 : o ? (o.warm ? 1 : 0.5) : 1,
      leaks,
      fire,
      rain: air.rain * (under ? leaks : 1),
    };
  }
  sleeps(days, bed, long) {
    const { w } = this;
    this.T = this.g.st.T;
    if (!this.on) return { rest: bed, says: '' };
    const at = this.#where(),
      was = w.chill;
    if (!long) {
      goes(w, days, { rests: true });
      weathers(w, days, at);
      return { rest: bed, says: '' };
    }
    const n = night(w, days, bed, { ...at, warm: at.warm - 0.25 }); // the coldest of it comes before the morning
    this.told = {};
    return { ill: !!(n.why && WHY[n.why]), rest: bed * (0.5 + 0.5 * n.rest), says: n.why ? WHY[n.why] : was > 0.6 ? 'You are warm again, right down to the feet.' : '' }; // prettier-ignore
  }

  // ------------------------------------------------------------------ every frame
  update(dt, { playing, v, rate }) {
    const { g, w } = this,
      { st } = g,
      days = this.T === null ? 0 : st.T - this.T;
    this.T = st.T;
    if (!playing || !this.on || days < 0) return;
    if (days > SKIP) return skips(w, days);
    const jogs = v > 2.6 && !g.horses.on && !g.life.aboard,
      rests = rate > 3;
    this.puff = puffs(w, this.puff, dt, jogs);
    goes(w, days, { rests });
    if (((this.sum = (this.sum ?? 0) + days), (this.wait -= dt) > 0)) return;
    this.wait = 0.5;
    weathers(w, this.sum, {
      ...this.#where(),
      go: min(1, v / 5),
      wades: !g.inside() && !g.horses.on && !g.life.aboard && g.water(st.x, st.z) > st.y + 0.45 && !g.ice?.holds(st.x, st.z), // prettier-ignore
    });
    this.sum = 0;
    this.#tells();
    this.#speaks();
  }
  // Said once when it begins and once when it is bad, and again only after it had passed.
  #tells() {
    if (this.g.crowd.hunted) return;
    for (const k of ['hungry', 'cold', 'tired']) {
      const n = this[k],
        was = this.told[k] ?? 0,
        now = n > 0.62 ? 2 : n > 0.14 ? 1 : n < 0.04 ? 0 : was;
      if (now > was) {
        const bite = k === 'hungry' && this.bite;
        this.g.hint(
          FEELS[k][now - 1] +
            (bite
              ? this.g.st.bag.food >= 1
                ? ' There is food in your bag.'
                : ` There is ${bite[0]} in your bag.`
              : ''),
          7,
        );
      }
      this.told[k] = k === 'cold' && now < was && now > 0 ? was : now;
    }
  }

  // ------------------------------------------------------------------ others
  // Whoever stands nearest and is somebody the land knows: { d, n: their place, p: { id, name }, kind: would they, poor, hosts(): { fed, e }, pays(e) }.
  #near(st, far = 2.6) {
    const { g } = this;
    if (g.crowd.hunted || g.inside() || g.flight.on) return null;
    let best = null,
      least = far;
    for (const q of g.crowd.list)
      if (!q.dead && q.p?.name && !q.p.child && D(q, st) < least) [best, least] = [q, D(q, st)];
    if (!best) return null;
    const o = this.#family(best) ?? this.#folk(best.p, st);
    return o && { ...o, d: least };
  }
  // One of a town, a hamlet or a farm.
  #folk({ name }, st) {
    const { roads } = this.g,
      { trade } = roads,
      F = trade.needs?.people,
      n = F && trade.nearNode(st, n => F.at(n.id).some(p => p.name === name)),
      p = n && D(n, st) < (n.r ?? 60) + 250 && F.at(n.id).find(p => p.name === name);
    if (!p) return null;
    const empty = F.hungry(p);
    return {
      p,
      poor: empty > 0.4,
      kind: asksIn({ care: p.care ?? 0.5, hungry: empty }, this.worst[1], roads.opinion(trade.s.nodes[n.id]?.side) || 0), // prettier-ignore
      hosts: () => {
        const fed = this.hungry > 0.14 && p.bread >= 1;
        if (fed) p.bread--;
        return { fed, e: trade.note('took a stranger in', st, { by: p.id, name: p.name, to: 'you', node: n.id, fed, w: 1 }).id }; // prettier-ignore
      },
      pays: e => {
        p.bread += 2;
        trade.note('paid back a meal', st, { by: 'you', to: p.id, name: p.name, node: n.id, w: 1, why: because(e) }); // prettier-ignore
      },
    };
  }
  // One of the families of Birchholt and Ashcote, who have larders and a memory of their own (lives/).
  #family(o) {
    const { L } = this.g.village,
      p = this.g.village.family(o);
    if (!p || !L.home(p) || L.age(p) < 14) return null;
    const empty = max(0, 1 - L.lasts(L.home(p)) / 3);
    return {
      p: { id: p, name: o.p.name },
      poor: empty > 0.4,
      kind: asksIn({ care: L.temper(p).kind, hungry: empty }, this.worst[1], L.feel(p, L.you)),
      hosts: () => ({ fed: L.hosts(p, this.hungry > 0.14), e: null }),
      pays: () => L.give(p, 'bread', 8, L.you),
    };
  }
  #today(p) {
    return this.asked.get(p.id) === floor(this.g.date());
  }
  // Somebody who would have them in says so, once in a day.
  #speaks() {
    const [k, n] = this.worst;
    if (n < 0.3 || this.spoke === floor(this.g.date())) return;
    const o = this.#near(this.g.st, 4);
    if (!o || this.#today(o.p) || !o.kind) return;
    this.spoke = floor(this.g.date());
    this.bids = o.p.id;
    this.g.hint(`${o.p.name}: ${ASK[k]}`, 7);
  }
  hands(st) {
    if (!this.on) return [];
    const l = [],
      bite = this.hungry > 0.14 && !this.g.crowd.hunted && this.bite;
    if (bite) l.push({ d: 2.5, label: `Eat ${bite[0]}`, act: bite[1] });
    if (this.worst[1] < 0.3 && !this.w.owes?.length) return l;
    const o = this.#near(st);
    if (!o) return l;
    // who asks them in is heard before anything else they might say; so is anybody at all once it is bad
    const first = this.worst[1] > 0.6 || o.kind;
    return [...l, ...this.#with(o).map(([label, act, asks]) => ({ d: asks && first ? 0.05 + 0.02 * o.d : o.d + 0.3, label, act }))]; // prettier-ignore
  }
  // What there is between them and this one: [what it says, what it does, is it a question].
  #with(o) {
    const { st } = this.g,
      [k, n] = this.worst,
      owes = this.w.owes?.find(q => q.id === o.p.id),
      { name } = o.p;
    if (owes && st.bag.food >= 2 && floor(this.g.date()) > owes.day)
      return [[`Give ${name} something for the table`, () => this.#pays(o, owes)]];
    if (n < 0.3 || this.#today(o.p)) return [];
    const what = { hungry: `Ask ${name} for something to eat`, cold: `Ask ${name} for a place by the fire`, tired: `Ask ${name} where one can sit down` }; // prettier-ignore
    const bid = this.bids === o.p.id && this.spoke === floor(this.g.date()) && o.kind;
    return [[bid ? `Go in with ${name}` : what[k], () => this.#asks(o, k), true]];
  }
  // The same on the page of somebody they are talking to (village.js).
  lines(name) {
    const o = this.on && this.#near(this.g.st, 4);
    if (!o || o.p.name !== name) return [];
    return this.#with(o).map(([label, act]) => ({ act: [label, () => (this.g.shell.play(), act())] }));
  }
  #asks({ p, kind, poor, hosts }, k) {
    const { g, w } = this;
    this.asked.set(p.id, floor(g.date()));
    if (!kind)
      return g.hint(`${p.name}: ${poor ? '“If I had anything, I would be eating it.”' : hash(floor(g.date()), p.name.length, 2081) < 0.5 ? '“There is an inn. That is what an inn is for.”' : '“I do not know you.” That seems to be the whole of it.'}`, 5); // prettier-ignore
    const asked = this.hungry > 0.14,
      { fed, e } = hosts();
    w.owes = [{ id: p.id, name: p.name, day: floor(g.date()), e }, ...(w.owes ?? []).filter(o => o.id !== p.id)].slice(0, OWED); // prettier-ignore
    g.shell.blink(() => {
      if (fed) this.eats(0.7, true);
      Object.assign(w, { chill: 0, wet: 0, rest: max(w.rest, 0.55) });
      g.st.hp = min(1, g.st.hp + 0.2);
      if (!g.friends) g.st.T += 0.03;
      this.T = g.st.T;
      for (const o of g.folk()) o.advance();
      g.jumped();
      g.hint(fed ? `An hour in ${p.name}’s house, with your back to the wall that the fire is behind. They put a bowl before you and talk about something else.` : !asked ? `An hour in ${p.name}’s house, with your boots off and your feet to the fire. Nobody asks you anything.` : `An hour in ${p.name}’s house. There is nothing on the table, and nobody mentions it. But the fire is good.`, 9); // prettier-ignore
    });
  }
  #pays({ p, pays }, owes) {
    const { g, w } = this;
    g.st.bag.food -= 2;
    pays(owes.e);
    w.owes = w.owes.filter(o => o !== owes);
    g.one.play('interact', { arms: true });
    g.hint(`${p.name}: “That was not necessary.” They have already put it on the shelf. “Come in when you are here. Also when nothing is the matter.”`, 7); // prettier-ignore
  }
}
