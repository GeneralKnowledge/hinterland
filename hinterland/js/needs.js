// What people by the road are short of, and what they would like a stranger to do about it. Who lacks what, and until when, is base/needs.js; here are
// the people themselves, what they say, a stall outside every town, whatever lies about because of it, and what one can do.
//
// An errand kind like the others (errands.js), but of many at once: st.task keeps { stalls: { node: seat } }, all the rest is in the asks.
import { bearing } from 'base/world.js';
import { GEAR } from 'base/crowd.js';
import { SWORD } from 'base/arms.js';
import { GOODS, SMALL, some } from 'base/needs.js';
import { D, any, wind, seat } from './asking.js';
import { says } from './turns.js';
import { disarm } from './wares.js';
import { residents } from './residents.js';
import { annals } from './annals.js';
import { Sheds } from './sheds.js';
import { Strays } from './strays.js';
import { Troubled } from './troubles.js';
import { CROPS } from 'base/garden.js';
import * as load from './life/goods.js'; // grain and wood cost the same here as on a merchant's cart

const FAR = 520, // from here on somebody has a place to stand
  SEEN = 170,
  LOCKED = ['wood:-1,1:2', 'wood:-1,1:3'],
  FIRST = 510000, // ids of these people
  dark = day => day % 1 > 0.72,
  cap = s => s[0].toUpperCase() + s.slice(1),
  low = s => s.replace(/^\d+ /, ''),
  // whether the traveller has been given a to carry to n, which is a farm: a town takes it at its stall
  comes = (a, n) => n.kind === 'farm' && a.to === n.id && a.dir === 'carry' && !!a.given && !a.over;
// Why somebody wants it: three for each, and the last one is for many. n: how many, as words.
const WHY = {
  eggs: [
    n => `I need ${n}. The hens have stopped. All of them, the same morning. They have talked about it.`,
    n =>
      `It is a cake. It is a birthday. I have said there will be a cake, and I have flour, and I have a bowl. ${cap(n)}, that is all that is between me and a cake.`,
    n => `${cap(n)}. For the whole street, not for me. I said I would see to it. I say that sort of thing.`,
  ],
  fish: [
    n => `I am after ${n}. The doctor said fish. I said which fish, and the doctor said, any fish.`,
    n => `${cap(n)}, for the cat. I know. But it is an old cat, and it looks at me.`,
    n =>
      `Fish pies. There is a wedding. I have promised fish pies, I have made the lids, there are lids all over the house, and there is nothing to put under them. ${cap(n)}.`,
  ],
  tea: [
    n =>
      `There is no tea. I have been drinking hot water and telling people that I like it. ${cap(n)}, and I can stop.`,
    n =>
      `My mother is coming. She will say, is there tea. She will say it before she has sat down. I need ${n}.`,
    n =>
      `I sit up with somebody who is ill, and one of us has to stay awake, and it had better be me. ${cap(n)} would see us through.`,
  ],
  milk: [
    n => `I had milk. I put it down. I have a cat, and I had forgotten that I have a cat. I need ${n}.`,
    n =>
      `The little one takes nothing else, and it is a very loud little one. ${cap(n)}. Listen. That is from here to the well.`,
    n =>
      `I have told somebody that I would make them a pudding. ${cap(n)} should do it. I do not even like them.`,
  ],
  carrots: [
    n =>
      `Something has been in the garden and had them all. It left the leaves, in a row. ${cap(n)}, that would be a soup.`,
    n =>
      `There is a donkey that will not go. It is standing in my kitchen. ${cap(n)} would do it, I think, one after another, up to the door.`,
    n =>
      `I need ${n}. The children have been told that they are good for the eyes, and now they want to see in the dark.`,
  ],
  cheese: [
    n => `I used to sell cheese. I sold all of it. It was a very good day and I did not think. I need ${n}.`,
    n => `I want to say sorry to somebody, and I cannot do it with my mouth. ${cap(n)}.`,
    n =>
      `My son has walked home from the city to see us, and there is bread. There is only bread. ${cap(n)}, and it is a supper.`,
  ],
  honey: [
    n =>
      `It is for a cough. Not mine. I can hear it through the wall, and nobody in there has said anything, and I would like to put ${n} on the step and go away.`,
    n =>
      `The bees went off last week. They just went, all together, like people leaving a wedding. I need ${n}, until I find some new ones.`,
    n => `I have to be nice to somebody on market day. It will take ${n}.`,
  ],
  wax: [
    n =>
      `I do my sewing at night, and I have begun to sew by feel. There are two left sleeves now. ${cap(n)}, for candles.`,
    n =>
      `There is a hole in the boat. It is a small hole. It is a small boat, too. ${cap(n)} would settle it.`,
    n =>
      `Somebody has died, and there ought to be a light in the window until morning. I said I would see to it. I need ${n}.`,
  ],
  mushrooms: [
    n => `I used to know where they grow. I told somebody. Now I need ${n}.`,
    n => `${cap(n)}. Brown ones. If they are red with spots, then no, thank you, we have done that.`,
    n =>
      `There are eleven of us, and it is the day when we have mushrooms. It has always been that day. ${cap(n)}.`,
  ],
  sword: [
    () =>
      'They rob us on that road, and I have a rake. I have thought about it for a long time and I do not think it is going to be enough. I need a sword.',
    () =>
      'They will take me into the guard, if I bring my own sword. I have told everybody already. I have not told them about the sword.',
    () =>
      "It was my father's, over the fireplace, and I sold it, and he is coming for the winter. It does not have to be the same sword. He does not see very well.",
  ],
};
const THANKS = [
    'You have really brought them. People say they will, and then it rains.',
    'I had already thought of what to say if you came back without. I shall have to save it.',
    'Good. Good! Wait, take this, before I start counting it.',
  ],
  GUARD = [
    w =>
      `I am on this post until dark. The one who relieves me has married. I have had nothing since yesterday, and I may not go further than that stone. Do you have ${w}?`,
    w =>
      `They told me: do not leave the road. So I am not leaving the road. I can smell somebody's kitchen. I would give a good deal for ${w}.`,
    w =>
      `You do not look dangerous. Pity, I would have had something to do. If you should have ${w} about you, I would look the other way while you gave it to me.`,
    w => `Do you know what I think about, all day? Not enemies. ${cap(w)}.`,
  ];
// Four things that people have against each other: how it looks to one of them, how it looks to the other, and what would end it.
const QUARREL = [
  {
    says: (n, f) =>
      `${f} has the ribbon for the best pie. Everybody saw it. What nobody saw is who made the pie. It was ${f}'s mother. I had been up since three.`,
    other: n =>
      `The ribbon? I know it was my mother's pie. She put it on the table and everybody clapped. I have been to ${n}'s door twice to give the thing back, and nobody opens.`,
    peace: f => `“${f} has been trying to give you the ribbon.”`,
    ends: 'That was the ribbon? I thought it was about the pan I borrowed. I hid behind the stove.',
  },
  {
    says: (n, f) =>
      `My father made that bench. He sat on it every evening. And now ${f} sits on it, every evening, as if it had grown there for ${f}.`,
    other: n =>
      `The bench? ${n}'s father asked me to. When he was ill. He said it should not stand there empty, because then they would look at it. So I sit there. My back hurts.`,
    peace: f => `“Your father asked ${f} to sit there.”`,
    ends: 'He asked... He would. He never told us anything, he only arranged it. I think I will go and sit next to somebody.',
  },
  {
    says: (n, f) =>
      `That song that ${f} sings at every wedding, for money. I made that song. I made it in the barn, and I was fool enough to sing it with the door open.`,
    other: n =>
      `I always say whose song it is. Every time. I say, this is by ${n}, and then everybody starts to clap with the first line and nobody has heard it. I have the half of the money here in a sock.`,
    peace: f => `“${f} keeps half the money for you. In a sock.”`,
    ends: 'In a sock? How much is... No. That does not matter. How big is the sock?',
  },
  {
    says: (n, f) =>
      `${f} has put another floor on the house. It is a fine house. It stands between the sun and my beans from noon until supper.`,
    other: n =>
      `It is for my mother, the floor. She cannot do with the damp. I know about the beans. I go over at night and water them. ${n} thinks it is the dew.`,
    peace: f => `“${f} waters your beans, at night.”`,
    ends: 'I said to everybody that it was the dew. I said, look what a little shade and dew can do. Oh, dear.',
  },
];
const DEED = {
  wheel: { ask: f => `There is a pin in the wheel of ${f}'s cart. It would only have to be somewhere else.`, do: 'Pull the pin out of the wheel', done: 'You have the pin in your hand. The wheel is still standing, out of habit.', cry: 'My wheel came off. In front of everybody. I sat there on the axle, going round.' },
  salt: { ask: f => `${f} keeps the flour on that cart. And here is a bag of salt. You see what I am thinking of.`, do: 'Pour salt into the flour', done: 'It looks exactly like flour. That is the terrible thing about it.', cry: 'Salt. In the whole sack. I gave a loaf to the neighbours, and they ate it, and said thank you, and cried.' },
  tea: { ask: f => `${f} has a chest of tea on the cart, for guests. Dried grass looks just the same, until it is too late.`, do: 'Change the tea for dry grass', done: 'It smells of summer, at least.', cry: 'Hay. I gave the priest hay. He had a second cup. That is what I cannot get over.' },
}; // prettier-ignore
export class Wants {
  constructor(g, { hint, all, talk }) {
    Object.assign(this, { g, hint, all, talk, kind: 'needs', wait: 0.7 });
    this.sheds = new Sheds(this);
    this.strays = new Strays(this);
    this.troubled = new Troubled(this);
    if (g.wild) g.wild.troubles = this.troubled;
    g.needs = this; // add(good, n) puts something into the traveller's pack, for whatever gives eggs or tea
  }
  get trade() {
    return this.g.roads.trade;
  }
  get needs() {
    const N = this.trade?.needs;
    if (N && !N.asked) {
      N.asked = true;
      residents(this.g, this.trade);
      annals(this.g, this.trade);
      const V = this.g.village;
      N.from('animals', n => this.g.yard?.makes(n.id));
      N.from('bees', n => this.g.bees?.makes(n.id));
      if (V?.sets) {
        N.ask = (n, kind) => V.sets(n.id, kind);
        N.keyless = n => !!V.keys && LOCKED.includes(n.id); // they lose keys of their own there
      }
      N.onEnd = a => a.how === 'you' && a.who && V?.back?.(a.who, { by: 'you' });
    }
    return N;
  }
  get day() {
    return this.g.date();
  }
  get t() {
    if (!this.all.of('needs')) this.all.put('needs', { stalls: {} });
    return this.all.of('needs');
  }
  // The places that are near enough to matter, and the asks in them.
  get about() {
    const { st } = this.g;
    return (this.here = this.trade.set.nodes.filter(
      n =>
        D(n, st) < FAR + (n.kind === 'city' ? 240 : 0) &&
        (n.kind !== 'farm' ||
          this.needs.s.asks.some(a => (a.node === n.id && a.kind === 'wild') || comes(a, n))),
    ));
  }
  get asks() {
    const ids = new Set((this.here ?? []).map(n => n.id));
    return (this.needs?.s.asks ?? []).filter(a => ids.has(a.node) && (!a.over || this.day - a.over < 1.5));
  }
  node(a) {
    return this.trade.node[a.node];
  }

  // ---------------------------------------------------------------- what the traveller has
  get goods() {
    const { bag } = this.g.st;
    return (bag.goods ??= {});
  }
  get fisher() {
    const now = this.g.life?.now;
    return now?.fishes ? now : (this.g.angling ?? null);
  }
  have(g) {
    const { st } = this.g;
    if (g === 'food' || g === 'wood') return Math.floor(st.bag[g]);
    if (g === 'sword') return st.arms.includes(SWORD) ? 1 : 0;
    return (this.goods[g] ?? 0) + (g === 'fish' ? (this.fisher?.fishes() ?? 0) : 0);
  }
  add(g, n) {
    const { goods } = this;
    goods[g] = (goods[g] ?? 0) + n;
    if (goods[g] <= 0) delete goods[g];
  }
  take(g, n) {
    const { st } = this.g;
    if (g === 'food' || g === 'wood') return void (st.bag[g] -= n);
    if (g === 'sword') {
      st.blade = null;
      return disarm(st, SWORD);
    }
    const own = Math.min(n, this.goods[g] ?? 0);
    if (own) this.add(g, -own);
    if (n > own) this.fisher?.spend(n - own);
  }
  // What n of something cost here, or bring.
  cost(n, k, much) {
    const N = this.trade.s.nodes[n.id];
    return k in load.GOODS
      ? load.buying(n, N, k, much)
      : Math.max(1, Math.ceil(much * this.needs.price(n.id, k)));
  }
  gives(n, k, much) {
    const N = this.trade.s.nodes[n.id];
    return k in load.GOODS
      ? load.selling(n, N, k, much)
      : Math.floor(much * this.needs.price(n.id, k) * 0.75);
  }
  // How dear it is: 1 where there is just enough of it.
  rate(n, k) {
    return k in load.GOODS ? load.price(n, this.trade.s.nodes[n.id], k) / load.GOODS[k] : this.needs.price(n.id, k) / GOODS[k].coin; // prettier-ignore
  }
  words(g, n) {
    return g === 'sword'
      ? 'a sword'
      : g === 'food'
        ? `${n} of grain`
        : g === 'wood'
          ? `${n} of wood`
          : some(g, n);
  }

  // ---------------------------------------------------------------- where they are
  // A place by a road outside n, clear of everybody else's. The search goes along every road, so it is asked for once and kept.
  sit(n, o = {}) {
    const { trade, g } = this,
      city = n.kind === 'city',
      not = [
        ...this.all.book.flatMap(o => [o, ...Object.values(o.at ?? {}), ...Object.values(o.stalls ?? {})]),
        ...(trade.jobs?.s.list.map(j => j.seat) ?? []),
        ...this.needs.s.asks.flatMap(a => [a.at, a.foeAt, a.holdAt, a.toAt]),
        ...this.needs.s.sheds.map(o => o.at),
        ...this.troubled.list.map(t => t.at),
        ...(this.g.happens?.seated() ?? []),
      ].filter(o => Number.isFinite(o?.x));
    return seat(g, trade, n, trade.nearNode(n, o => o !== n) ?? n, { from: city ? 262 : 58, to: city ? 620 : 210, best: city ? 300 : 80, off: 5, not, clear: true, ...o }); // prettier-ignore
  }
  // One new place at a time.
  #settle() {
    const { t } = this,
      sit = (n, o) => this.sit(n, o);
    for (const n of this.here) {
      if (t.stalls[n.id] === undefined && n.kind !== 'farm')
        return (t.stalls[n.id] = sit(n, { off: 6 }) ?? 0);
      for (const a of this.needs.s.asks) {
        if (comes(a, n) && a.toAt === undefined) return (a.toAt = sit(n) ?? 0);
        if (a.node !== n.id || a.over || a.shed) continue;
        if (a.at === undefined) return (a.at = sit(n) ?? 0);
        if (!a.at) continue;
        if (a.kind === 'spite' && a.foeAt === undefined) return (a.foeAt = sit(n, { best: 130 }) ?? 0);
      }
      if (this.sheds.settle(n, sit)) return;
    }
  }
  update(dt) {
    if (this.needs) this.troubled.update(dt);
    if ((this.wait -= dt) > 0 || !this.needs) return;
    this.wait = 0.8;
    void this.about;
    this.#settle();
    this.troubled.settle();
    this.troubled.hears();
    this.strays.update((n, o) => this.sit(n, o));
    this.sheds.update();
  }
  front(at) {
    return { x: at.x + Math.sin(at.yaw) * 1.5, z: at.z + Math.cos(at.yaw) * 1.5, yaw: at.yaw };
  }
  // Everybody who stands here because of a need: { key, at, a, role }.
  *people() {
    if (!this.needs) return;
    const { stalls } = this.t;
    for (const n of this.here ?? []) if (stalls[n.id] && this.day % 1 < 0.7 && !this.g.happens?.wolves.feared(n.id)) yield { key: 'stall' + n.id, at: stalls[n.id], n, role: 'stall' }; // prettier-ignore
    for (const n of this.here ?? []) for (const a of this.needs.s.asks) if (comes(a, n) && a.toAt) yield { key: 'takes' + a.id, at: a.toAt, a, n, role: 'takes' }; // prettier-ignore
    for (const a of this.asks) {
      if (a.dead || !a.at || this.g.happens?.wolves.feared(a.node)) continue; // nobody stands about with a wolf there
      const p = this.needs.people.person(a.who);
      if (p ? p.gone : a.kind !== 'who') continue; // nobody knows them any more; a foe may be somebody who was never written down
      if (!this.#since(a, a.who)) yield { key: a.kind + a.id, at: a.at, a, n: this.node(a), role: a.kind };
      if (a.kind === 'spite' && a.foeAt && !this.#since(a, a.foeId))
        yield { key: 'foe' + a.id, at: a.foeAt, a, n: this.node(a), role: 'foe' };
    }
    yield* this.strays.people();
    yield* this.troubled.people();
  }
  // Is this one of those who really live somewhere, and stands by the road just now to ask for something? Then they are nowhere else.
  stands(id) {
    const s = this.standing;
    if (s?.day === this.day) return s.ids.has(id);
    const ids = new Set();
    for (const o of this.people()) if (o.a && o.role !== 'takes' && D(o.at, this.g.st) < SEEN) ids.add(o.role === 'foe' ? o.a.foeId : o.role === 'holder' ? o.a.holder : o.a.who); // prettier-ignore
    for (const h of this.g.happens?.open ?? []) if (this.g.happens.stands(h.who)) ids.add(h.who);
    this.standing = { day: this.day, ids };
    return ids.has(id);
  }
  // Whether that person is standing here by now with a newer trouble.
  #since(a, who) {
    return this.asks.some(b => b.id > a.id && b.who === who);
  }
  figures(add) {
    if (!this.needs) return;
    const { g } = this,
      { world } = g.roads;
    this.ids ??= new Map();
    for (const o of this.people()) {
      if (D(o.at, g.st) > SEEN) continue;
      if (!this.ids.has(o.key)) this.ids.set(o.key, FIRST + this.ids.size);
      const id = this.ids.get(o.key),
        name = this.name(o),
        guard = o.role === 'guard';
      let p = world.s.people[id];
      if (p?.name !== name || p.role !== o.key) p = world.s.people[id] = { id, name, folk: this.trade.s.nodes[o.n.id].side, job: guard ? 'guard' : 'elder', home: null, health: 1, bold: guard ? 0.9 : 0.1, born: -20 - (id % 41), grudge: {}, parents: [], keeps: 'needs', role: o.key }; // prettier-ignore
      if (p.dead) {
        if (o.t) this.troubled.slain(o.t);
        else if (o.a && !o.a.dead) this.#slain(o);
        continue;
      }
      if (o.born) p.born = o.born; // a child, whom nobody can strike
      p.dye = id % 8;
      add(world, p, { ...(o.exact ? o.at : this.front(o.at)), gear: guard ? GEAR.spear : GEAR.none, doing: 'wait', act: o.role === 'foe' || guard ? 'idle-foldarms' : 'idle-subtle', ...o.look }); // prettier-ignore
    }
  }
  #slain({ a, n, role }) {
    if (role === 'takes') {
      a.toAt = 0; // whoever sent it is somebody else, and nobody takes it now
      return void this.trade.want(this.trade.s.nodes[n.id].side, 'you', 1.5, n.x, n.z);
    }
    a.dead = true;
    const p = this.needs.people.person(a.who);
    if (p?.real) p.gone = 'dead';
    if (!a.over) this.needs.end(a, 'late');
    this.trade.want(this.trade.s.nodes[n.id].side, 'you', 1.5, a.at.x, a.at.z);
    this.g.ledger.note('killed', Math.floor(this.day), n.x, n.z, { by: 'you', to: n.id, name: a.name, w: 1 });
  }
  name({ a, n, role, t }) {
    if (t) return t.name;
    if (role === 'foe') return a.foe;
    if (role === 'holder') return a.holds;
    if (role === 'takes') return any(['Marda', 'Pellow', 'Osk', 'Hild', 'Jorin', 'Wenna', 'Corra', 'Tam'], a.id); // prettier-ignore
    if (a) return a.name;
    return any(['Marda', 'Pellow', 'Osk', 'Hild', 'Jorin', 'Wenna', 'Corra', 'Tam'], Math.round(n.x + n.z));
  }
  props(at) {
    const l = [];
    if (!this.needs) return l;
    const put = (id, kind, p, o) => p && D(p, at) < 300 && l.push({ id, kind, x: p.x, z: p.z, yaw: p.yaw, done: 1, ...o }); // prettier-ignore
    for (const n of this.here ?? []) {
      const s = this.t.stalls[n.id];
      if (s) put('stall' + n.id, 'stall', { ...this.beside(s, 0, 0.1), yaw: s.yaw });
    }
    for (const a of this.asks)
      if (a.foeAt) put('foe' + a.id, a.did && a.deed === 'wheel' ? 'wreck' : 'bundles', this.cart(a));
    this.sheds.props(put);
    return l;
  }
  beside(at, right, ahead) {
    const s = Math.sin(at.yaw),
      c = Math.cos(at.yaw);
    return { x: at.x + s * ahead + c * right, z: at.z + c * ahead - s * right, yaw: at.yaw };
  }
  cart(a) {
    return this.beside(a.foeAt, 4.6, 0.4);
  }

  // ---------------------------------------------------------------- what can be done
  hands(st) {
    const l = [];
    if (!this.needs || this.g.busy()) return l;
    for (const o of this.people()) {
      const d = D(o.exact ? o.at : this.front(o.at), st);
      if (d > 3.4 || o.t?.led) continue;
      l.push({
        d: 0.12 + d * 0.05,
        label: o.role === 'stall' ? 'See what is for sale' : (o.t ? o.t.met : o.role === 'foe' || o.role === 'holder' ? o.a.metFoe : o.a.met) ? `Talk to ${this.name(o)}` : 'Talk', // prettier-ignore
        act: () => {
          const foe = o.role === 'foe' || o.role === 'holder';
          this.fresh = o.a && !(foe ? o.a.metFoe : o.a.met);
          if (o.a) o.a[foe ? 'metFoe' : 'met'] ??= this.day;
          this.talk(() => ({ name: this.#title(o), ...this[o.role](o.a ?? o.n, o) }));
          this.fresh = false;
        },
      });
    }
    for (const a of this.asks)
      if (a.kind === 'spite' && a.met && !a.did && !a.over && a.foeAt && D(this.cart(a), st) < 3)
        l.push({ d: 0.05, label: DEED[a.deed].do, act: () => this.#deed(a) });
    this.sheds.hands(st, l);
    l.push(...this.troubled.found(st));
    return l;
  }
  #title({ a, n, role, t }) {
    const name = this.name({ a, n, role, t });
    if (t && t.kind === 'lost' && t.fact !== 'home') return `${name}, who lives in the wood`;
    return (
      {
        stall: `${name}, who sells what there is in ${n.name}`,
        guard: `${name}, on guard`,
        dear: `${name}, who buys for ${n.name}`,
      }[role] ?? `${name}, of ${n.name}`
    );
  }
  like(n, v) {
    bearing.of?.add(this.trade.s.nodes[n.id].side, v);
  }

  // ---- the stall
  stall(n) {
    const { needs, g } = this,
      { bag } = g.st,
      replies = [],
      all = ['food', 'wood', ...SMALL],
      rate = k => this.rate(n, k),
      dear = all.filter(k => rate(k) > (k in GOODS ? 1.9 : 1.5)),
      cheap = all.filter(k => rate(k) < 0.8 && needs.spare(n.id, k) > 4),
      name = k => (k === 'food' ? 'grain' : k === 'wood' ? 'wood' : low(some(k, 2))),
      list = l =>
        l
          .map(name)
          .join(', ')
          .replace(/, ([^,]*)$/, ' and $1'),
      text = [
        `You have ${bag.coin} in coin.`,
        dear.length
          ? `We are short of ${list(dear)}. I pay well for that.`
          : 'We are short of nothing, for once.',
        ...(cheap.length ? [`Of ${list(cheap)} there is more than we can eat.`] : []),
      ];
    // the same thing is worth something else in the next town: that is all that trade is
    const other = this.trade.nearNode(n, o => o !== n && o.kind !== 'farm'),
      k = other && all.find(k => rate(k) < 1 && this.rate(other, k) > (k in GOODS ? 1.9 : 1.5));
    if (k) text.push(`They tell me that in ${other.name} they would be glad of ${name(k)}.`);
    for (const k of all) {
      const lot = k === 'food' || GOODS[k]?.coin === 1 ? 5 : k === 'wood' ? 4 : 1,
        cost = this.cost(n, k, lot);
      if (needs.spare(n.id, k) >= lot && bag.coin >= cost)
        replies.push([
          `Buy ${this.words(k, lot)}, ${cost} coin`,
          () => {
            bag.coin -= cost;
            needs.put(n.id, k, -lot);
            if (k === 'food' || k === 'wood') bag[k] += lot;
            else this.add(k, lot);
            return any(['There you are.', 'Mind how you carry that.', 'A pleasure. No, really.'], bag.coin);
          },
        ]);
      const got = this.have(k),
        m = Math.min(got, lot === 1 ? Math.min(got, 3) : 5),
        gives = this.gives(n, k, m);
      if (m > 0 && gives > 0)
        replies.push([
          `Sell ${this.words(k, m)}, ${gives} coin`,
          () => {
            this.take(k, m);
            bag.coin += gives;
            needs.put(n.id, k, m);
            this.#soldOn(n, k);
            return any(['That will be gone by noon.', 'Good. I shall say they are from here.', 'Yes. That we can use.'], bag.coin); // prettier-ignore
          },
        ]);
    }
    this.#carried(n, replies);
    return { text, replies };
  }

  // ---- somebody who is short of something
  want(a) {
    if (a.dir || a.e) return this.#turned(a);
    const n = this.node(a),
      text = [],
      replies = [],
      many = this.words(a.good, a.n),
      why = WHY[a.good] ?? [m => `I need ${m}. It is a long story, and it is mostly about ${low(m)}.`];
    if (a.over) return { text: [this.#ended(a, low(many))], replies: [this.sheds.ask(a)] };
    if (this.fresh || !a.told)
      text.push(why[a.n >= 10 && why[2] ? 2 : a.why % why.length](many), `${a.pay} in coin, if you bring ${a.n > 1 ? 'them' : 'it'}. ${a.until - this.day < 1.5 ? 'By tonight, really.' : `I can wait ${Math.ceil(a.until - this.day)} days.`}`); // prettier-ignore
    else
      text.push(
        a.taken ? 'You said you would look. I have been looking as well, down the road.' : 'Still nothing.',
      );
    a.told = true;
    if (this.have(a.good) >= a.n)
      replies.push([
        `Give ${many}`,
        () => {
          this.take(a.good, a.n);
          this.g.st.bag.coin += this.needs.meet(a);
          this.like(n, 0.04);
          bearing.of?.wicked(-0.04);
          this.g.kind?.(n);
          return [any(THANKS, a.id), `${a.pay} in coin.`];
        },
      ]);
    else {
      if (!a.taken)
        replies.push([
          '“I will see what I can find.”',
          () => {
            a.taken = this.day;
            a.until += 2;
            return ['Would you? Then I will not ask the next one. Well. I will ask, but I will not mean it.'];
          },
        ]);
      replies.push([`Where would I find ${low(many)}?`, () => [this.#where(a)]]);
    }
    replies.push(this.sheds.ask(a));
    return { text, replies };
  }
  // ---- an ask about a thing that came of something, or turned another way than 'I need some' (base/needs.js turn()): the words are put together
  // from the ask (turns.js), and what one can do is the same for any good: help, say no, keep what one was given, sell it elsewhere, tell the other side.
  #turned(a) {
    const { needs, g } = this,
      { bag } = g.st,
      n = this.node(a),
      dir = a.dir ?? 'lack',
      many = this.words(a.good, a.n),
      name = id => this.trade.node[id]?.name ?? id,
      text = [],
      replies = [],
      done =
        (how, coin = 0, say = 'Good.') =>
        () => {
          bag.coin += coin;
          needs.answer(a, how);
          if (how === 'helped') this.like(n, 0.04);
          return [say, ...(coin ? [`${coin} in coin.`] : [])];
        };
    if (a.over)
      return { text: [a.how === 'you' ? 'That is done, then. I shall remember it.' : a.how === 'other' ? `${a.by ?? 'Somebody'} saw to it, in the end.` : 'It is too late now. I have stopped thinking about it. Nearly.'], replies }; // prettier-ignore
    if (this.fresh || !a.told) text.push(...says(a, { name, book: this.trade.ledger, day: this.day }));
    else text.push(a.given ? 'Well?' : 'Still here, and so is all of it.');
    a.told = true;
    if ((dir === 'lack' || dir === 'back') && this.have(a.good) >= a.n)
      replies.push([
        `Give ${many}`,
        () => (this.take(a.good, a.n), done('helped', a.pay, any(THANKS, a.id))()),
      ]);
    if ((dir === 'spare' || dir === 'carry') && !a.given)
      replies.push([dir === 'spare' ? `Take ${many} to sell` : `Carry ${many} to ${name(a.to)}`, () => {
        this.add(a.good, needs.hand(a));
        return [dir === 'spare' ? `There. ${a.pay} in coin when you come back, and the rest is yours.` : `They will be glad of them in ${name(a.to)}. Anybody there will know.`]; // prettier-ignore
      }]); // prettier-ignore
    if (dir === 'spare' && a.given && bag.coin >= a.pay)
      replies.push([`Give ${a.pay} in coin`, () => ((bag.coin -= a.pay), done('helped', 0, 'You came back. People mostly do not.')())]); // prettier-ignore
    if (dir === 'find') {
      const hush = needs.s.asks.find(b => b.e === a.e && b.dir === 'hush' && b.met);
      if (hush) replies.push([`“It was ${hush.foe ?? hush.name}.”`, done('told', a.pay, `${hush.foe ?? hush.name}. I would never have thought it. That is not true: I thought it first.`)]); // prettier-ignore
    }
    if (dir === 'hush') replies.push(['“I saw nothing.”', done('helped', a.pay, 'Nothing at all. Good.')]);
    if (!a.refused)
      replies.push(['“I cannot help you.”', () => {
        a.refused = true;
        needs.answer(a, 'refused');
        return ['No. Well. Somebody else, then.'];
      }]); // prettier-ignore
    if (dir === 'lack') replies.push([`Where would I find ${low(many)}?`, () => [this.#where(a)]]);
    return { text, replies };
  }
  // What was given to the traveller to carry to n, and can be handed over at its stall; and, when it is sold somewhere else, that it was.
  // Somebody of a farm, which has no stall, who has come out to the road for what the traveller was given to carry there.
  takes(a, { n }) {
    const replies = [];
    this.#carried(n, replies);
    return { text: [!comes(a, n) ? 'They are in the house already. Thank you.' : replies.length ? `Is that from ${a.name}? We had heard that somebody was coming.` : `${a.name} was going to send us ${this.words(a.good, a.n)}. You have not got them? No.`], replies }; // prettier-ignore
  }
  #carried(n, replies) {
    const { needs } = this;
    for (const a of needs.s.asks)
      if (a.dir === 'carry' && a.given && !a.over && a.to === n.id && this.have(a.good) >= a.n)
        replies.push([`Hand over ${this.words(a.good, a.n)} from ${a.name}`, () => {
          this.take(a.good, a.n);
          this.g.st.bag.coin += a.pay;
          needs.answer(a, 'helped');
          return [`From ${a.name}? We had none. Here, ${a.pay} in coin, for carrying them.`];
        }]); // prettier-ignore
  }
  #soldOn(n, k) {
    for (const a of this.needs.s.asks)
      if (a.given && !a.over && a.good === k && a.dir === 'carry' && a.to !== n.id && this.have(k) < a.n) this.needs.answer(a, 'sold on'); // prettier-ignore
  }
  #where(a) {
    const n = this.node(a),
      l = this.trade.set.nodes
        .filter(o => o !== n && this.needs.spare(o.id, a.good) >= Math.min(3, a.n))
        .sort((p, q) => D(p, n) - D(q, n));
    if (a.good === 'sword') return 'From a smith, in the city. Or from somebody who has stopped needing one.';
    if (!l.length) return 'If I knew that I would not be standing here.';
    const o = l.find(o => o.kind !== 'farm') ?? l[0];
    return `They have some in ${o.name}, I hear. ${cap(wind(n, o))} of here. ${a.good === 'fish' ? 'Or there is the lake. They are in there. I have seen them.' : ''}`.trim(); // prettier-ignore
  }
  #ended(a, what) {
    return a.how === 'you'
      ? any(['That was kind of you. I have told people. I may have told them twice.', 'All is well here. You can walk past and feel good about it.'], a.id) // prettier-ignore
      : a.how === 'other'
        ? `You are looking for the one who needed ${what}? ${a.by ?? 'Somebody'}${a.from ? ` from ${this.trade.node[a.from].name}` : ''} came by with a basket. I had only just said to myself that nobody would.`
        : `It is too late now for ${what}. It does not matter. It did, but it does not.`;
  }
  guard(a) {
    const n = this.node(a),
      text = [],
      replies = [],
      want = some(a.good, 1);
    if (a.over)
      return { text: [a.how === 'you' ? 'I am a new person. Nobody gets past me now. Well, you do.' : a.how === 'other' ? `${a.by} brought me something. It was a boiled egg. I have thought about it ever since.` : 'I went home, and I ate. Anybody could have walked in here, all night, and I was eating. Do not tell anybody. It was very good.'], replies: a.how === 'late' ? [] : [...this.sheds.accuse(a), this.sheds.ask(a)] }; // prettier-ignore
    text.push(this.fresh || !a.told ? GUARD[a.why % GUARD.length](want) : 'You have not got it with you, have you? No. I could tell from the way you walk.'); // prettier-ignore
    a.told = true;
    for (const g of new Set([a.good, ...a.any]))
      if (this.have(g) >= 1)
        replies.push([
          `Give ${some(g, 1)}`,
          () => {
            this.take(g, 1);
            this.g.st.bag.coin += this.needs.meet(a);
            this.like(n, 0.05);
            const saw = this.sheds.watch(a),
              G = this.trade.s.gangs.toSorted((p, q) => D(p, n) - D(q, n))[0];
            return [
              g === a.good ? `${cap(some(g, 1))}. You have no idea. ${a.pay} in coin, it is all I have on me, and it is not enough.` : `It is not ${want}. It is a great deal better than nothing, though. Here, ${a.pay} in coin.`, // prettier-ignore
              saw
                ? saw
                : G && D(G, n) < 3000
                  ? `Now I will tell you something that I am not supposed to. There is a camp of ${G.men.length}, ${wind(n, G)} of here. ${G.boss ?? 'Somebody'} leads them. We know. We are waiting for somebody to say that we know.` // prettier-ignore
                  : 'It is quiet round here. That is what I am guarding, I suppose. The quiet.',
            ];
          },
        ]);
    replies.push([
      '“Why do you not just go and eat?”',
      () => ['Because then there would be nobody standing here. And somebody would notice. In eleven years nobody has, but that is because I was always standing here.'], // prettier-ignore
    ]);
    return { text, replies };
  }
  // ---- a place that has too little grain
  dear(a) {
    const n = this.node(a),
      N = this.trade.s.nodes[n.id],
      got = this.have('food'),
      text = [],
      replies = [];
    if (a.over) return { text: ['We have enough again. The price is what it was. You should have been here last week.'], replies }; // prettier-ignore
    if (!a.told) a.pay = Math.max(a.pay, Math.ceil(load.price(n, N, 'food') * 1.3)); // more than any stall gives, or why would one come here
    a.told = true;
    text.push(
      N.hunger > 0.2
        ? `They are hungry in ${n.name}, and they have stopped being polite about it. I am to buy grain. I am not to ask what it costs.`
        : `The bakers want more for a loaf every morning. I am to buy grain from anybody who has it, before somebody throws something.`,
      `${a.pay} in coin for each. I can take ${a.n}. In most places you would get one for it.`,
    );
    for (const m of new Set([Math.min(5, got, a.n), Math.min(got, a.n)]))
      if (m > 0)
        replies.push([
          `Sell ${m} of grain, ${m * a.pay} coin`,
          () => {
            this.take('food', m);
            this.g.st.bag.coin += this.needs.meet(a, m);
            this.like(n, 0.004 * m);
            this.g.kind?.(n);
            return [
              'Do not tell me where you bought it. If I knew what you paid for it I should have to be angry.',
            ];
          },
        ]);
    const from = this.trade.set.nodes
      .filter(o => o !== n && this.needs.price(o.id, 'food') < 1.1 && this.needs.spare(o.id, 'food') > 8)
      .sort((p, q) => D(p, n) - D(q, n))[0];
    replies.push(...this.sheds.accuse(a, 'grain'), this.sheds.ask(a));
    if (from) replies.push(['Who has grain to sell?', () => [`${from.name}, ${wind(n, from)} of here. They have so much that they are feeding it to things. We have sent carts. Ask me how many came back.`]]); // prettier-ignore
    return { text, replies };
  }

  // ---- somebody who can't bear somebody else
  spite(a) {
    const n = this.node(a),
      Q = QUARREL[a.quarrel],
      d = DEED[a.deed],
      text = [],
      replies = [];
    if (a.peace) return { text: ['We are having supper together. It is very uncomfortable. I am looking forward to it.'], replies }; // prettier-ignore
    if (a.did) {
      if (a.by === 'you' && !a.paid) {
        a.paid = this.day;
        this.g.st.bag.coin += a.pay;
        text.push(`I saw. I was behind the hedge. I laughed until I had to sit down.`, `Here are your ${a.pay} in coin. It is odd. I thought it would last longer. The laughing.`); // prettier-ignore
      } else text.push(a.by === 'you' ? `${a.foe} said good morning to me today. I wish ${a.foe} would not say good morning to me.` : 'I did it myself, in the end. At night. I fell over the bucket. I think they know.'); // prettier-ignore
      return { text, replies };
    }
    if (a.over) return { text: ['It is too late. I have started to get used to it, and that is the worst of all.'], replies }; // prettier-ignore
    if (this.fresh || !a.told)
      text.push(Q.says(a.name, a.foe), d.ask(a.foe), `There would be ${a.pay} in coin in it. ${a.foe} stands ${wind(a.at, a.foeAt || a.at)} of here all day, being pleased.`); // prettier-ignore
    else text.push(`${a.foe} is still over there. I can feel it from here.`);
    a.told = true;
    if (a.metFoe && a.heard)
      replies.push([
        Q.peace(a.foe),
        () => {
          a.peace = this.day;
          this.needs.end(a, 'you');
          this.like(n, 0.08);
          bearing.of?.wicked(-0.12);
          this.g.st.bag.coin += Math.ceil(a.pay / 2);
          return [Q.ends, `Take half of it. The coin. I do not want to have it in the house, now that I know what it was for.`]; // prettier-ignore
        },
      ]);
    replies.push([
      '“Do it yourself.”',
      () => {
        a.dared = true;
        return ['Me? I live here. I have to look at people. That is what strangers are for.'];
      },
    ]);
    return { text, replies };
  }
  foe(a) {
    const Q = QUARREL[a.quarrel],
      n = this.node(a),
      text = [],
      replies = [];
    if (a.peace) return { text: [`${a.name} came over. We both said sorry at the same time, and then neither of us had anything left to say. It was very nice.`], replies }; // prettier-ignore
    if (a.did) return { text: [DEED[a.deed].cry], replies };
    text.push(this.fresh ? 'Good day! Mind the cart. It is only an old one, but we are fond of each other.' : 'You again. Is it not a fine day? I think it is a fine day.'); // prettier-ignore
    if (a.met && !a.over) {
      replies.push(
        [
          `“What is it between you and ${a.name}?”`,
          () => {
            a.heard = this.day;
            return [Q.other(a.name)];
          },
        ],
        [
          `“${a.name} is paying people to spoil your cart.”`,
          () => {
            a.warned = this.day;
            this.needs.end(a, 'late');
            this.g.st.bag.coin += 5;
            this.like(n, 0.03);
            return [`${a.name}? Is it that bad? I thought we were only not talking.`, 'Five in coin, for telling me. I am going to take the cart in at night. And I am going to have to think of something to say to somebody.']; // prettier-ignore
          },
        ],
      );
    }
    return { text, replies };
  }
  #deed(a) {
    const n = this.node(a),
      seen = !dark(this.day);
    if (seen && !a.dead) {
      a.caught = (a.caught ?? 0) + 1;
      if (a.caught < 2) return this.hint(`${a.foe} is looking straight at you. “Can I help you?” Perhaps after dark.`, 6); // prettier-ignore
    }
    const w = this.needs.spoil(a, 'you');
    this.g.one.play('pick-up', {});
    bearing.of?.wicked(0.12);
    this.hint(DEED[a.deed].done, 7);
    if (seen) {
      w.knows = true;
      this.like(n, -0.12);
    }
    this.g.roads.works.wait = 0;
  }
  // ---- and whoever it was done to
  who(a) {
    if (a.shed) return this.sheds.robbed(a);
    if (a.deed === 'figure' || a.deed === 'cure') return this.#asksAfter(a);
    const n = this.node(a),
      text = [],
      replies = [],
      mine = a.by === 'you';
    if (a.over) return { text: ['I have stopped asking. Now I only look at people.'], replies };
    if (a.knows && mine) {
      text.push(
        'You. I saw you. In the middle of the day! You did not even have the decency to do it at night.',
      );
      const c = Math.min(this.g.st.bag.coin, 10);
      if (c > 3)
        replies.push([
          `Give ${c} in coin, and say sorry`,
          () => {
            this.g.st.bag.coin -= c;
            this.needs.end(a, 'you');
            this.like(n, 0.1);
            return [
              '...',
              'Well. I have never had anybody say that before. I do not know what one says after that.',
            ];
          },
        ]);
      return { text, replies };
    }
    text.push(DEED[a.deed].cry, 'You get about. Do you know who it was?');
    if (mine)
      replies.push([
        '“It was me.”',
        () => {
          this.needs.end(a, 'you');
          this.like(n, -0.05);
          return [
            'You? But you do not even know me.',
            'Somebody asked you to. No, do not tell me. There is only one it can be, and I would rather that you had not said it.',
          ];
        },
      ]);
    replies.push([
      `“Ask ${a.foe}.”`,
      () => {
        this.needs.end(a, 'you');
        this.like(n, mine ? -0.02 : 0.05);
        this.g.st.bag.coin += a.pay;
        if (mine) bearing.of?.wicked(0.08);
        return [
          `${a.foe}. Yes. I think I knew it, and I wanted to hear that it was somebody else.`,
          `${a.pay} in coin. We are going to have a very loud evening.`,
        ];
      },
    ]);
    replies.push([
      '“I saw nobody.”',
      () => {
        if (mine) bearing.of?.wicked(0.05);
        return ['No. Nobody ever does. It is a very busy person, Nobody.'];
      },
    ]);
    return { text, replies };
  }
  // Somebody asks after a name with no face (a 'figure' told in this place), or after whoever sold them a cure that was none (base/follows.js).
  #asksAfter(a) {
    const n = this.node(a),
      replies = [],
      gives = a.way === 'gives';
    if (a.over)
      return { text: ['I have stopped asking. If they want to be found, they know where I live.'], replies };
    if (a.deed === 'cure') {
      const r = this.trade.pedlars?.list.find(r => r.name === a.foe && r.at && r.at !== a.node);
      if (r)
        replies.push([`“${a.foe} was in ${this.trade.node[r.at].name}.”`, () => {
          this.needs.end(a, 'you');
          this.like(n, 0.05);
          this.g.st.bag.coin += a.pay;
          return [`${this.trade.node[r.at].name}. I can walk that. I only want to stand in front of the wagon and see whether they know me.`, `Here, ${a.pay} in coin. It is what the bottle cost.`]; // prettier-ignore
        }]); // prettier-ignore
      replies.push([
        '“I have not seen them.”',
        () => ['Nobody has. A painted wagon, and nobody has seen it.'],
      ]);
      return { text: [`Have you seen ${a.foe}, who sells a cure from a painted wagon? We gave it to my mother. She is up again, but it was not the cure that did it.`], replies }; // prettier-ignore
    }
    if (a.by === 'you')
      replies.push(['“It was me.”', () => {
        this.needs.end(a, 'you');
        this.like(n, gives ? 0.12 : -0.1);
        return gives ? ['You? You do not look like it. Nobody would, I suppose. Thank you.', 'I will not tell anybody. They would only want something.'] : ['You. And you tell me so to my face.', 'I asked, and now I know. I do not feel any better for it.']; // prettier-ignore
      }]); // prettier-ignore
    replies.push(['“I do not know.”', () => ['Nobody does. That is the whole of it.']]);
    return {
      text: [a.way === 'thing' ? `Something comes here at night. ${a.called}, they say, and then they say no more. Have you seen it? Do you know what it is?` : gives ? `They call somebody ${a.called} here, who leaves things and is never seen. I would like to thank them. Do you know who it is?` : `They call somebody ${a.called} here. I would like to see their face, once. Do you know who it is?`], // prettier-ignore
      replies,
    };
  }
  key(a) {
    return this.sheds.lost(a);
  }
  stray(a) {
    return this.strays.looks(a);
  }
  holder(a) {
    return this.strays.has(a);
  }
  wild(a) {
    return this.troubled.asks(a);
  }
  lone(_, { t }) {
    return this.troubled.lone(t);
  }

  // ---------------------------------------------------------------- said, written and carried
  says(o) {
    if (o.p.keeps !== 'needs') return null;
    const r = o.p.role;
    return r.startsWith('stall')
      ? 'Fresh today! Most of it.'
      : r.startsWith('guard')
        ? any(['Nothing to report. Nothing at all to report.', 'You smell of food. Do you have food?'], o.p.id)
        : r.startsWith('foe')
          ? 'Fine day! Mind the cart.'
          : any(['You there. You look like somebody who goes places.', 'Have you a moment? It is only a small thing.', 'Excuse me. You are not from here. That is good.'], o.p.id); // prettier-ignore
  }
  rumour(n) {
    const wild = this.troubled.rumour(n);
    if (wild) return wild;
    const l =
      this.needs?.s.asks.filter(
        a => !a.over && !a.met && !a.dir && ['dear', 'want', 'key', 'stray'].includes(a.kind),
      ) ?? [];
    if (!l.length || n % 3 !== 0) return null;
    const a = l.sort((p, q) => D(this.node(p), this.g.st) - D(this.node(q), this.g.st))[(n / 3) % Math.min(5, l.length)], // prettier-ignore
      at = this.node(a);
    if (!a) return null;
    return {
      dear: `In ${at.name} they are paying ${a.pay} for a measure of grain. ${a.pay}! I would carry it there on my head.`,
      want: `${a.name} in ${at.name} is asking everybody for ${this.words(a.good, a.n)}. ${a.good === 'sword' ? 'We are all a little worried.' : 'I had none.'}`,
      stray: `They have lost a ${a.beast} in ${at.name}. ${a.name} is asking everybody. Even me, and I was asleep.`,
      key: `${a.name} in ${at.name} has lost a key, and is walking about looking at the ground.`,
    }[a.kind];
  }
  notes() {
    if (!this.needs) return [];
    const l = [...this.sheds.notes(), ...this.strays.notes(), ...this.troubled.notes()];
    for (const a of this.needs?.s.asks ?? []) {
      if (a.over || (!a.met && !a.found)) continue;
      const at = this.node(a).name,
        left = Math.max(1, Math.ceil(a.until - this.day)),
        time = left === 1 ? 'today' : `within ${left} days`;
      const them = this.words(a.good, a.n),
        to = a.to && this.trade.node[a.to]?.name;
      if (a.kind === 'want' && a.dir)
        l.push(`${a.name}, outside ${at}, ${{ spare: a.given ? `gave you ${them} to sell, and wants ${a.pay} in coin for them ${time}` : `has ${them} to be rid of`, carry: `${a.given ? 'gave you' : 'has'} ${them} to be carried to ${to} ${time}`, back: `wants ${them} back from ${a.foe} of ${to} ${time}`, find: `wants to know who took ${them}, and pays ${a.pay}`, hush: `would rather you said nothing about ${them}` }[a.dir]}.`); // prettier-ignore
      else if (a.kind === 'want') l.push(`${a.name}, outside ${at}, needs ${them} ${time}, and pays ${a.pay}.`);
      else if (a.kind === 'guard') l.push(`A guard outside ${at} would like ${some(a.good, 1)}, or anything one can eat.`);
      else if (a.kind === 'dear') l.push(`${at} pays ${a.pay} in coin for each measure of grain, for ${a.n} of them.`);
      else if (a.kind === 'spite') l.push(`${a.name}, outside ${at}, wants something to happen to ${a.foe}'s cart, and pays ${a.pay}.`); // prettier-ignore
      else if (a.kind === 'key') l.push(a.found ? (a.met ? `You have ${a.name}'s key. The shed is outside ${at}.` : `You have a key with a rag on it, from the road by ${at}.`) : `${a.name} has lost a key on the road by ${at}.`); // prettier-ignore
    }
    return l;
  }
  marks() {
    return this.asks
      .filter(a => !a.over && a.met && a.at)
      .map(a => ({ x: a.at.x, z: a.at.z, name: a.name, mark: 'wonder', note: 'You have spoken here', m: 40, dot: 60 })); // prettier-ignore
  }
  load() {
    const l = Object.entries(this.g.st.bag.goods ?? {})
      .filter(([k, n]) => n > 0 && k in GOODS && !(k in CROPS)) // homesteads.js says those
      .map(([k, n]) => some(k, n));
    if (this.needs?.s.asks.some(a => a.found && !a.given && !a.over)) l.push('a key with a rag on it');
    return l.join(', ') || null;
  }
  // For the list of places: beside somebody with a need of that kind, waiting days if there is nobody.
  go(kind) {
    const { trade, g, needs } = this;
    if (!needs) return null;
    if (kind === 'stray') this.strays.begin();
    let a = null;
    for (let n = 0; n < 60; n++) {
      const l = needs.s.asks
        .filter(a => !a.over && (kind === 'fish' ? a.good === 'fish' && a.n >= 10 : a.kind === kind))
        .sort((p, q) => D(this.node(p), g.st) - D(this.node(q), g.st));
      for (const o of l.slice(0, 4)) {
        this.here = [this.node(o)];
        for (let i = 0; i < 12 && (!o.at || (o.kind === 'spite' && !o.foeAt)); i++)
          if (!this.#settle()) break;
        if (o.at && (o.kind !== 'spite' || o.foeAt)) {
          a = o;
          break;
        }
      }
      if (a) break;
      g.later(1);
    }
    void trade;
    if (!a) {
      this.hint('Nobody is short of that just now.', 6);
      return null;
    }
    const { at } = a,
      x = at.x - Math.sin(at.yaw) * 5 + Math.cos(at.yaw) * 1.8,
      z = at.z - Math.cos(at.yaw) * 5 - Math.sin(at.yaw) * 1.8;
    return { x, z, yaw: Math.atan2(x - at.x, z - at.z) + 0.5, pitch: 0 };
  }
}
