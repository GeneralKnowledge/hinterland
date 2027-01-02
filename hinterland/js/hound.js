// A dog that hunts with the traveller. It is one of the animals of js/keeping.js like any other, only that it is no use in a yard: a hunter who lives alone has one too
// many, or it was lost and nobody came for it. It walks beside whoever has it. What it does out there is what it smells: game that the wind brings to it, long before
// anybody sees it, and then it stands with its nose that way; what has been hit and ran on, which it follows and stays with; and whoever comes in the night.
// It kills no deer, and nothing is written on the screen about where the game is: one looks at the dog.
// What it was born with makes a difference (base/strain.js), and that is all a breed is here. A quick one is after every hare and rabbit it sees, and has some of them; it is
// blown after a few hundred metres, and for a while no use to anybody. A heavy one catches nothing, but wolves that see it mostly think better of it; and it eats
// what two would.
// One with a nose finds more and stays on it longer. One that reads sheep fetches whatever has strayed and brings it to whoever it is with (from 0.7 on `herds`). And one that is
// small enough goes for rats, and down the hole where a rabbit has gone in.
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
  LOW = 0.4, // metres at the shoulder: what fits down a hole
  FETCHES = 75, // how far off it sees a sheep that belongs somewhere else
  STRAY = new Set(['sheep', 'goat', 'cow', 'pig', 'goose', 'donkey']),
  // What a hunter may have that is not just a dog, how often, and what it costs. They were not meant to have it.
  ODD = [
    ['greyhound', 0.11, 24, 'The mother belongs at the castle, and I do not know how she got out, and you have not heard it from me. It is quicker than anything you have seen. It is also quicker tired than anything you have seen.'],
    ['mastiff', 0.11, 20, 'The father stands on a chain at a mill. Look at the feet. It will not catch you anything, it will eat you poor, and you will sleep at night.'],
    ['scent hound', 0.13, 16, 'It knows who was here yesterday, and what they had in their pockets. When it has its nose down it does not hear you, and everybody else hears it.'],
    ['terrier', 0.13, 11, 'Do not laugh. It has been down every hole between here and the river, and it came out of all of them. Keep it away from your hens.'],
    ['sheepdog', 0.07, 18, 'My brother has sheep, and I have not, and it looks at me all day long as if I were hiding them. Take it somewhere where there are some.'],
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
      earth: null,
      drives: null,
      brought: new Map(),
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
  // A low one that comes through the grass is seen late by a rat.
  threats() {
    const b = this.course && this.dog?.b;
    return b ? [{ x: b.x, z: b.z, speed: this.course.o.kind === 'rat' ? 0 : b.v }] : [];
  }
  get name() {
    return this.dog?.o.name ?? 'The dog';
  }
  // How far it smells something at p: against the wind hardly, with it a long way. A wet day helps, a dry noon does not.
  reach(b, p) {
    const d = D(b, p) || 1,
      w = hypot(...WIND) || 1,
      from = ((b.x - p.x) * WIND[0] + (b.z - p.z) * WIND[1]) / d / w; // 1: straight from there to here
    return (
      (NOSE + BLOWN * max(0, from) + 25 * (this.g.air?.rain > 0.1 ? 1 : 0)) *
      (0.4 + 0.6 * (this.like?.nose ?? 1))
    );
  }
  #game(b) {
    const l = [];
    for (const m of this.g.crowd.marks(this.g.st, (NOSE + BLOWN + 30) * max(1, 0.4 + 0.6 * this.like.nose))) {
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
    const { g, t, like } = this,
      { st } = g,
      name = this.name,
      l = this.#game(b),
      near = l.find(e => e.foe && e.d < 60 + 0.4 * (this.reach(b, e.o) - NOSE)); // prettier-ignore
    // what has been hit and is still on its legs
    const hurt = l.find(
      e => !e.foe && (e.o.hp !== undefined || e.o.hurt) && D(e.o, st) < 170 * max(1, like.nose),
    )?.o;
    if (hurt && this.hit?.o !== hurt) {
      this.hit = { o: hurt, t };
      this.#once('hit', () =>
        this.#say(`${name} has the blood in its nose, and is gone. Follow the barking.`, 6),
      );
    }
    if (this.hit) {
      const { o } = this.hit,
        there = D(b, o);
      if (t - this.hit.t > 90 * like.nose || D(o, st) > 260 * max(1, like.nose) || !o) this.hit = null;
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
    if (this.#courses(b, name) || this.#digs(b, name) || this.#herds(b, name)) return;
    const scent = l.find(e => !e.foe && e.d < this.reach(b, e.o));
    if (!scent || g.crowd.hunted || g.evening?.sit) return (b.job = null);
    const { o, d } = scent;
    if (!this.found.has(o)) {
      this.found.add(o);
      if (this.found.size > 60) this.found.clear();
      // one that lives by its nose cannot keep it to itself
      if (like.nose > 1.6) this.#bark(b);
      this.#once('scent', () => this.#say(`${name} has stopped, one foot in the air. Something is out there, where it looks.`, 7)); // prettier-ignore
    }
    // a little way towards it, never so near that it is seen, and there it stands and points
    const a = atan2(o.x - st.x, o.z - st.z),
      // whoever listens badly goes further from them, and nearer to it
      holds = HOLDS * (0.6 + 0.8 * like.calm),
      ahead = max(1.5, min(AHEAD * (1.6 - 1.2 * like.calm), D(o, st) - holds));
    b.job = d < holds ? { x: b.x, z: b.z, stop: 1, v: 0, look: o, points: true } : { x: st.x + Math.sin(a) * ahead, z: st.z + Math.cos(a) * ahead, stop: 1.2, v: 3.2, look: o, points: true }; // prettier-ignore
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
  // A small one: rats, and whoever is at home in a hole. It goes down, there is a great deal of noise, and then there is either one less or one very quickly out.
  #digs(b, name) {
    const { g, t, like } = this,
      { smalls } = g;
    if (this.earth) return true;
    if (t < this.blown || like.high > LOW || this.dog.o.young || g.evening?.sit || !smalls?.earth)
      return false;
    const rat = smalls.quarry(b, 16, ['rat']);
    if (rat) {
      this.course = { o: rat, till: t + 7 };
      b.job = { x: rat.x, z: rat.z, stop: 0, v: like.top, runs: true };
      this.#once('rat', () => this.#say(`${name} has seen a rat. So has the rat seen ${name}.`, 4));
      return true;
    }
    const e = smalls.earth(b, 24);
    if (!e) return false;
    this.earth = { ...e, since: null, n: (this.dug = (this.dug ?? 0) + 1) };
    b.job = { x: e.hole.x, z: e.hole.z, stop: 0.35, v: 5, look: e.hole, points: true };
    this.#once('earth', () => this.#say(`${name} has its head in a hole, and then there is only a tail.`, 5));
    return true;
  }
  #down({ b }) {
    const { g, t, name } = this,
      e = this.earth,
      up = rest => {
        this.earth = b.job = null;
        this.blown = t + rest;
      };
    if (!e.b.in || e.b.fall || D(e.hole, g.st) > 70) return up(15);
    if (e.since === null) {
      if (D(b, e.hole) < 1.1) ((e.since = t), this.#bark(b));
      else if (t - (e.set ??= t) > 15) up(30);
      return;
    }
    if (t - e.since < 5) return;
    const luck = hash(floor(g.date()), e.n, 3086);
    g.smalls.bolt(e.b);
    if (luck < 0.45) {
      g.smalls.kill(e.b);
      up(70);
      return this.#say(`${name} comes out backwards, covered in earth, and has a rabbit.`, 5);
    }
    up(45);
    this.#once('bolts', () => this.#say(`Something shoots out of the hole between ${name}’s legs, and down another.`, 5)); // prettier-ignore
  }
  // One that reads sheep: whatever has strayed, or was let go by whoever it is with, is fetched from behind and brought to them, without a rope. What is done then is theirs to say.
  #herds(b, name) {
    const { g, t, like } = this,
      { st, yard } = g,
      of = o => yard.farm.loose.get(o.id);
    if (like.herds < 0.7 || this.dog.o.young || !yard.lead) return false;
    let e = this.drives;
    if (!e) {
      if (g.evening?.sit || g.crowd.hunted) return false;
      let least = FETCHES;
      for (const o of this.s) {
        const q = STRAY.has(o.kind) && !o.led && !o.held && !o.pound && !yard.led?.(o.id) && of(o);
        if (!q || q.fall || t < (this.brought.get(o.id) ?? 0) || D(q, st) < 12 || D(q, st) > FETCHES)
          continue;
        if (D(q, b) < least) ((e = { o, since: t, on: false }), (least = D(q, b)));
      }
      if (!e) return false;
      this.drives = e;
      this.#once('herds', () => this.#say(`${name} has seen something that is not where it belongs, and goes round it in a wide circle.`, 6)); // prettier-ignore
    }
    const q = of(e.o),
      over = () => {
        this.brought.set(e.o.id, t + 240);
        if (this.brought.size > 40) this.brought.clear();
        if (e.on) yard.lead(e.o.id, null);
        this.drives = b.job = null;
        return false;
      };
    if (!q || q.fall || e.o.led === 'you' || t - e.since > 90) return over();
    const d = D(q, st) || 1;
    if (e.on && d < 5) {
      over();
      this.#say(`${name} has brought you ${e.o.kind === 'goose' ? 'a goose' : `a ${e.o.kind}`}, and lies down in the grass behind it.`, 5); // prettier-ignore
      return true;
    }
    // behind it, as seen from whoever it is to go to
    const x = q.x + ((q.x - st.x) / d) * 3.2,
      z = q.z + ((q.z - st.z) / d) * 3.2;
    if (!e.on && hypot(b.x - x, b.z - z) < 2.5) {
      e.on = true;
      yard.lead(e.o.id, () => ({ x: st.x, z: st.z, yaw: st.yaw ?? 0, driven: true }));
    }
    b.job = { x, z, stop: 0.6, v: e.on ? 4 : 8, look: q, points: e.on };
    return true;
  }
  #runs({ b }) {
    const { o, till } = this.course,
      { g, t, name } = this,
      over = rest => {
        this.course = b.job = null;
        this.blown = t + rest;
      };
    if (o.fall || o.in > 0 || D(b, g.st) > 210) return over(o.kind === 'rat' ? 3 : 20);
    if (D(b, o) < (o.kind === 'rat' ? 1.5 : 0.9)) {
      g.smalls.kill(o);
      over(o.kind === 'rat' ? 6 : 75);
      this.#bark(b);
      if (o.kind === 'rat') return this.#once('ratted', () => this.#say(`${name} shakes it once, drops it, and looks for the next one.`, 5)); // prettier-ignore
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
    if (this.earth) {
      const e = this.dog;
      if (e) this.#down(e);
      else this.earth = null;
    }
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.4;
    const e = this.dog;
    if (e) this.#think(e);
    else if (this.drives) {
      if (this.drives.on) this.g.yard.lead(this.drives.o.id, null);
      this.drives = null;
    }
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
    if (this.drives?.on) this.g.yard.lead(this.drives.o.id, null);
    this.on = this.hit = this.course = this.earth = this.drives = null;
    this.found.clear();
  }
}
