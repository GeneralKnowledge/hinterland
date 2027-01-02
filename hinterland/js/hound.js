// A dog that hunts with the traveller. It is one of the animals of js/keeping.js like any other, only that it is no use in a yard: a hunter who lives alone has one too
// many, or it was lost and nobody came for it. It walks beside whoever has it. What it does out there is what it smells: game that the wind brings to it, long before
// anybody sees it, and then it stands with its nose that way; what has been hit and ran on, which it follows and stays with; and whoever comes in the night.
// It kills no deer, and nothing is written on the screen about where the game is: one looks at the dog.
// What it was born with makes a difference (base/strain.js), and that is all a breed is here. A quick one is after every hare and rabbit it sees, and has some of them; it is
// blown after a few hundred metres, and for a while no use to anybody. A heavy one catches nothing, but wolves that see it mostly think better of it; and it eats
// what two would.
//   g.hound.guard     0 to 1: what wolves think of it (js/nerve.js)      threats()   it, for hares, while it runs
//   g.hound.dog       { o, b }: which it is (st.book.yard.away) and its body, or null
import { WIND } from 'base/dunes.js';
import { YEAR } from 'base/world.js';
import { hash } from 'base/random.js';
import { found, paint, traits } from 'base/strain.js';

const { hypot, max, min, floor, round, atan2 } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  NOSE = 45, // metres, with no help from the wind
  BLOWN = 95, // and so many more if the wind comes from there
  HOLDS = 24, // so near to it the dog goes no further
  AHEAD = 9, // and no further than this before whoever it is with
  PRICE = 9,
  QUICK = 14.5, // metres a second: from here on it has a chance of a hare, and knows it
  SEES = 42, // and so far off it sees one
  LASTS = 14, // seconds flat out, for one with ordinary lungs
  // What a hunter may have that is not just a dog, how often, and what it costs. They were not meant to have it.
  ODD = [
    ['greyhound', 0.16, 24, 'The mother belongs at the castle, and I do not know how she got out, and you have not heard it from me. It is quicker than anything you have seen. It is also quicker tired than anything you have seen.'],
    ['mastiff', 0.16, 20, 'The father stands on a chain at a mill. Look at the feet. It will not catch you anything, it will eat you poor, and you will sleep at night.'],
  ], // prettier-ignore
  NAMES = ['Bracken', 'Soot', 'Thistle', 'Rook', 'Burr', 'Nettle', 'Flint', 'Tansy', 'Moss', 'Ember'],
  PREY = new Set(['deer', 'gazelle', 'ibex', 'nanny', 'boar', 'boarlet', 'fox', 'rabbit', 'hare', 'marmot']),
  num = s => [...String(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 7);

export class Hound {
  constructor(g) {
    Object.assign(this, {
      g,
      wait: 0,
      on: null,
      course: null,
      blown: 0,
      found: new Set(),
      hit: null,
      warned: -99,
      t: 0,
    });
  }
  get s() {
    return this.g.yard.s.away;
  }
  get dog() {
    const o = this.s?.find(o => o.kind === 'dog' && o.led === 'you' && !o.held),
      b = o && this.g.yard.farm.loose.get(o.id);
    return b ? { o, b } : null;
  }
  // What it was born with.
  #born = null;
  get like() {
    const o = this.dog?.o;
    if (!o) return null;
    if (this.#born?.id !== o.id)
      this.#born = { id: o.id, t: traits('dog', o.genes ?? found('dog', o.id, { coat: o.coat })) };
    return this.#born.t;
  }
  get guard() {
    const t = this.like;
    return t && !this.dog.o.young ? max(0, min(1, (t.weight - 40) / 28)) * (t.weak ? 0.5 : 1) : 0;
  }
  threats() {
    const b = this.course && this.dog?.b;
    return b ? [{ x: b.x, z: b.z, speed: b.v }] : [];
  }
  get name() {
    return this.dog?.o.name ?? 'The dog';
  }
  // How far it smells something at p: against the wind hardly, with it a long way. A wet day helps, a dry noon does not.
  reach(b, p) {
    const d = D(b, p) || 1,
      w = hypot(...WIND) || 1,
      from = ((b.x - p.x) * WIND[0] + (b.z - p.z) * WIND[1]) / d / w; // 1: straight from there to here
    return NOSE + BLOWN * max(0, from) + 25 * (this.g.air?.rain > 0.1 ? 1 : 0);
  }
  #game(b) {
    const l = [];
    for (const m of this.g.crowd.marks(this.g.st, NOSE + BLOWN + 30)) {
      const o = m.id;
      if (!o || typeof o !== 'object' || o.fall) continue;
      if (m.foe && (o.kind === 'wolf' || o.kind === 'bear')) l.push({ o, foe: true, d: D(b, o) });
      else if (PREY.has(o.kind)) l.push({ o, d: D(b, o) });
    }
    return l.sort((p, q) => p.d - q.d);
  }
  #say(what, s = 5) {
    this.g.hint(what, s);
  }
  #once(id, f) {
    const { seen } = this.g.st;
    if (seen['hound ' + id]) return;
    seen['hound ' + id] = 1;
    f();
  }
  #bark(b) {
    this.g.yard.farm.say('bark', b);
  }
  // What it does next, some times a second.
  #think({ b }) {
    const { g, t } = this,
      { st } = g,
      name = this.name,
      l = this.#game(b),
      near = l.find(e => e.foe && e.d < 60 + 0.4 * (this.reach(b, e.o) - NOSE)); // prettier-ignore
    // what has been hit and is still on its legs
    const hurt = l.find(e => !e.foe && (e.o.hp !== undefined || e.o.hurt) && D(e.o, st) < 170)?.o;
    if (hurt && this.hit?.o !== hurt) {
      this.hit = { o: hurt, t };
      this.#once('hit', () =>
        this.#say(`${name} has the blood in its nose, and is gone. Follow the barking.`, 6),
      );
    }
    if (this.hit) {
      const { o } = this.hit,
        there = D(b, o);
      if (t - this.hit.t > 90 || D(o, st) > 260 || !o) this.hit = null;
      else {
        if (o.fall && o.meat === 0) return (this.hit = null);
        // it stays with one that lies there, and beside one that runs
        if (there < 14 && t - (this.barked ?? -9) > (o.fall ? 2.4 : 1.1)) {
          this.barked = t;
          this.#bark(b);
        }
        return (b.job = { x: o.x, z: o.z, stop: o.fall ? 1.6 : 4, v: 8.5, look: o });
      }
    }
    if (near && t - this.warned > 40) {
      this.warned = t;
      this.#bark(b);
      this.#say(near.o.kind === 'bear' ? `${name} has gone stiff, and growls at the trees.` : `${name} growls, with the hair up all along its back.`, 4); // prettier-ignore
    }
    if (near) return (b.job = { x: st.x, z: st.z, stop: 1.6, v: 6, look: near.o });
    if (this.#courses(b, name)) return;
    const scent = l.find(e => !e.foe && e.d < this.reach(b, e.o));
    if (!scent || g.crowd.hunted || g.evening?.sit) return (b.job = null);
    const { o, d } = scent;
    if (!this.found.has(o)) {
      this.found.add(o);
      if (this.found.size > 60) this.found.clear();
      this.#once('scent', () => this.#say(`${name} has stopped, one foot in the air. Something is out there, where it looks.`, 7)); // prettier-ignore
    }
    // a little way towards it, never so near that it is seen, and there it stands and points
    const a = atan2(o.x - st.x, o.z - st.z),
      ahead = max(1.5, min(AHEAD, D(o, st) - HOLDS));
    b.job = d < HOLDS ? { x: b.x, z: b.z, stop: 1, v: 0, look: o, points: true } : { x: st.x + Math.sin(a) * ahead, z: st.z + Math.cos(a) * ahead, stop: 1.2, v: 3.2, look: o, points: true }; // prettier-ignore
  }
  // A quick one and a hare. Whether it gets it is between the two of them: how fast each is, and how the hare turns.
  #courses(b, name) {
    const { g, t, like } = this;
    if (this.course) return true;
    if (t < this.blown || !like || like.top < QUICK || this.dog.o.young || g.evening?.sit) return false;
    const o = g.smalls?.quarry?.(b, SEES);
    if (!o) return false;
    this.course = { o, till: t + LASTS * like.wind };
    b.job = { x: o.x, z: o.z, stop: 0, v: like.top, runs: true };
    this.#once('course', () => this.#say(`${name} is gone before you have seen anything. Then you see it: ${o.kind === 'hare' ? 'a hare' : 'a rabbit'}.`, 5)); // prettier-ignore
    return true;
  }
  #runs({ b }) {
    const { o, till } = this.course,
      { g, t, name } = this,
      over = rest => {
        this.course = b.job = null;
        this.blown = t + rest;
      };
    if (o.fall || o.in || D(b, g.st) > 210) return over(20);
    if (D(b, o) < 0.9) {
      g.smalls.kill(o);
      over(75);
      this.#bark(b);
      return this.#say(`${name} has it: ${o.kind === 'hare' ? 'a hare' : 'a rabbit'}. It lies where it was caught.`, 6); // prettier-ignore
    }
    if (t > till) {
      over(90);
      return this.#once('blown', () => this.#say(`${name} gives it up, and comes back with its tongue hanging out. For a while there is no more to be had from it.`, 6)); // prettier-ignore
    }
    b.job.x = o.x;
    b.job.z = o.z;
  }
  update(dt) {
    this.t += dt;
    if (this.course) {
      const e = this.dog;
      if (e) this.#runs(e);
      else this.course = null;
    }
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.4;
    const e = this.dog;
    if (e) this.#think(e);
    if (this.on && this.on !== e?.b) this.on.job = null;
    this.on = e?.b ?? null;
  }
  // Its share of what is roasted (evening.js): what is said, or null.
  fed() {
    const e = this.dog;
    if (!e || D(e.b, this.g.st) > 12) return null;
    e.o.fed = floor(this.g.date());
    const { bag } = this.g.st;
    if (this.like.feed > 1.7 && bag.food >= 1) {
      bag.food -= 1;
      return `${this.name} has had its half, and looks at you. It gets something out of the bag as well.`;
    }
    return `${this.name} has not taken its eyes off it. Half of it goes to the dog.`;
  }
  // ------------------------------------------------------------------ how one comes by it
  // A hunter has young ones one year in two, and one of them is over.
  offers(p) {
    const y = floor(this.g.date() / YEAR);
    return hash(num(p.name), y, 3081) < 0.55 && !this.#had(y).includes(`${p.name} ${y}`);
  }
  // One of ODD, or null for a dog like other dogs.
  odd(p) {
    let r = hash(num(p.name), floor(this.g.date() / YEAR), 3084);
    return ODD.find(([, often]) => (r -= often) < 0) ?? null;
  }
  // Everybody one has had a dog from this year: two hunters asked in turn are not to sell the same one twice.
  #had(y) {
    return (this.g.st.book.pup ?? '').split('|').filter(s => s.endsWith(` ${y}`));
  }
  hands(st) {
    const { g } = this;
    if (g.crowd.hunted || g.flight.on || this.s?.filter(o => o.kind === 'dog' && o.yours).length > 2)
      return []; // one may want a second, to breed from
    let best = null,
      least = 2.4;
    for (const o of g.crowd.list) {
      if (o.dead || !o.p?.name || (o.p.trade ?? o.p.job) !== 'hunter') continue;
      const d = D(o, st);
      if (d < least) [best, least] = [o, d];
    }
    return best
      ? [{ d: least + 0.9, label: `Ask ${best.p.name} about a dog`, act: () => this.#asks(best) }]
      : [];
  }
  #asks({ p, x, z }) {
    const { g } = this,
      { st } = g,
      k = num(p.name),
      hide = g.skins?.l.find(
        s => s.dry && s.g > 0.7 && ['deer', 'wolf', 'bear', 'boar', 'ibex'].includes(s.kind),
      );
    g.errands.talk(() => {
      if (!this.offers(p)) return { name: p.name, text: ['“There are none this year. She is old, and she thinks about it, and then she lies down again. Come by when it is spring once more.”'], replies: [] }; // prettier-ignore
      const y = floor(g.date() / YEAR),
        name = NAMES[floor(hash(k, y, 3082) * NAMES.length)],
        odd = this.odd(p),
        price = odd?.[2] ?? PRICE,
        gets = pays => () => {
          pays();
          this.adopt(name, p, x, z, odd?.[0]);
          return {
            name: p.name,
            text: [
              `“${name}, that is what it listens to. Do not shout. Look where it looks.”`,
              `${name} smells your hand, then your boots, for quite a long time, and sits down on them.`,
            ],
            replies: [],
          };
        },
        replies = [];
      if (st.bag.coin >= price)
        replies.push([`Give ${price} coin for the dog`, gets(() => (st.bag.coin -= price))]);
      if (hide && !odd)
        replies.push([
          'Give a dried hide for the dog',
          gets(() => g.skins.l.splice(g.skins.l.indexOf(hide), 1)),
        ]);
      return {
        name: p.name,
        text: [
          odd ? `“This one is a ${odd[0]}, or as good as. ${odd[3]}”` : `“There were five. Four have gone to people who asked. This one is a year old and has a nose, and I have one nose in the house already, and it is enough.”`, // prettier-ignore
          odd ? `${p.name} wants ${price} coin for it, and no hides.` : `${p.name} wants ${PRICE} coin for it, or a good hide that has been dried.`, // prettier-ignore
        ],
        replies,
      };
    });
  }
  adopt(name, p, x = this.g.st.x, z = this.g.st.z, breed) {
    const { g } = this,
      day = floor(g.date()),
      y = floor(day / YEAR),
      id = `hound/${day}/${num(p.name)}`,
      genes = breed && found('dog', id, { breed });
    g.st.book.pup = [...this.#had(y), `${p.name} ${y}`].join('|');
    g.yard.adopt({ id, kind: 'dog', young: 0, coat: genes ? paint('dog', genes).coat : floor(4 * hash(num(p.name), day, 3083)), ...(genes && { genes }), mark: -1, name, x: round(x + 1), z: round(z + 1), yours: true, led: 'you', since: day, from: { key: null, owner: p.name, person: null, folk: null, stolen: false } }); // prettier-ignore
  }
  clear() {
    this.on = this.hit = this.course = null;
    this.found.clear();
  }
}
