// The court of a city: a handful of great houses, the posts their people hold, and how much of what a post is for really does as the ruler says.
// Nobody is ever declared to be powerful. A treasurer who has sat there for years, with a cousin at the granary, has clerks who answer to the treasurer; that is
// `grip`, one number for each post. Who has more of the money, bread, spears and good will than whoever wears the crown is added up from it (`power`),
// and what the city then does is a mixture of what both of them are like (`will`). Who rules next is decided by those who hold such a post (`choose`),
// each for a reason: kin, a promise, coin, a secret, or the law. The same sums for everybody; most courts are ordinary.
//
// One Court for each side of a Trade (trade.js), all of it plain data in s.sides[id].court, made when it is first asked for, so that older saves go on:
//   folk    { id: { id, name, born: day, house, of: [parents], mate, just, bold, greed, skill, since: day of the post, took, record: [{ day, w }] } }
//   houses  { id: { id, name, coin, grain, trust: what the people think of them, mood: what they think of the ruler, ties: { house: -1..1 }, why: event, last: the 'died' of
//           whoever of them died last, if that was written down } }
//   posts   { coin | grain | roads | judge | ear: who }, the guard's being S.commander   empty { post: since when }   grip { post: 0..1 }
//   chest   the city's coin   trust  what the people think of the ruler   unpaid  days the guard has waited for its pay
//   wrong   how much the ruler has done to their own people, as it weighs today   dread  how afraid they are of it: that passes sooner   plot  { by, since, why }  who asks round
//   regent  who rules for a child   behind { id, since, seen: 0..1 }  whoever has more power than the ruler, and how far that is known
//   owed    [{ to: house, by: house, what: 'post', day, why }]   secrets [{ of, by, n, why, day }]   held  grain that is kept back on purpose
//   reigns  [{ name, id, house, from, to, means: how they came to it, maker: who put them there, paid, regent, went: how they lost it, by, trust: what was thought
//            of them at the end }]  everybody who ever ruled here, the last one last; to and went are missing for whoever rules now
//   soft    who is loved, who has whose ear, bread for the poor and riots (softly.js)
//   style   what they wear and whose taste it is (fashion.js)
//   bound   how many belong to the great houses, whose land is whose, and the law about it (bound.js)
//   ways    what is done there as in a far land somebody came from, and how far down that goes (manners.js)
//   backers anybody else who has a say when a ruler is chosen, as `#backers` lists them: a faith, a guild, whoever is playing
// Chance comes from the stream 'court'. Events are in the ledger; `quiet` marks what happened behind a door, and is not talked about.
import { YEAR } from './world.js';
import { blood } from './stature.js';
import { hues } from './hues.js';
import { tries } from './law.js';
import { Fashion } from './fashion.js';
import { Manners } from './manners.js';
import { Softly } from './softly.js';
import { sexOf } from './clothes.js';
import { Dear } from './dear.js';
import { Bound } from './bound.js';
import { because } from './ledger.js';

export const POSTS = {
  guard: { title: 'commander', of: 'the guard', w: 0.3 },
  coin: { title: 'treasurer', of: 'the treasury', w: 0.2 },
  grain: { title: 'keeper of the granary', of: 'the granary', w: 0.17 },
  ear: { title: 'chamberlain', of: 'the ruler’s door', w: 0.1 },
  judge: { title: 'judge', of: 'the court of law', w: 0.06 },
  roads: { title: 'warden of the roads', of: 'the roads', w: 0.05 },
};
const TRUST = 0.12, // what the good will of the people weighs beside the posts
  HOUSES = 5,
  AGE = 15, // when a child may rule alone
  GROWN = 18,
  FULL = 8, // people in a house
  WAGE = 0.008,
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  tidy = v => Math.round(v * 1000) / 1000,
  mix = (a, b, k) => a + (b - a) * k,
  TRAITS = ['just', 'bold', 'greed', 'skill'],
  most = (l, f) => l.reduce((a, b) => (a === null || f(b) > f(a) ? b : a), null);

export class Court {
  constructor(trade, side) {
    this.trade = trade;
    this.side = side;
    this.dear = new Dear(this); // how dear they are to the people, and what follows when they die
    this.soft = new Softly(this); // alms, friendships, who is talked round, and the crowd
    const begun = this.S.court;
    this.ways = new Manners(this);
    this.bound = new Bound(this); // who works for a great house for bread and a roof
    this.S.court ?? this.#begin();
    this.fashion = new Fashion(this);
    if (!begun) this.ways.begin();
  }
  get S() {
    return this.trade.s.sides[this.side];
  }
  get c() {
    return this.S.court;
  }
  get seat() {
    return this.trade.set.sides[this.side].seat;
  }
  get N() {
    return this.trade.s.nodes[this.seat];
  }
  r() {
    return this.trade.r('court');
  }
  #note(kind, o) {
    return this.trade.note(kind, this.trade.node[this.seat], { to: this.side, ...this.names(o), ...o });
  }
  // Who somebody of the court is, for a deed: they are known by name here, and two courts may have the same name.
  soul(p) {
    return p?.id === undefined ? undefined : `court:${this.side}:${p.id}`;
  }
  names({ name, by }) {
    const find = n => typeof n === 'string' && this.folk.find(p => p.name === n),
      [a, b] = [find(name), find(by)];
    return { ...(a && { soul: this.soul(a) }), ...(b && { roles: { actor: this.soul(b) } }) };
  }

  // ---------------------------------------------------------------- asking
  who(id) {
    return this.c.folk[id] ?? null;
  }
  get folk() {
    return Object.values(this.c.folk);
  }
  get houses() {
    return Object.values(this.c.houses);
  }
  house(p) {
    return p ? this.c.houses[p.house] : null;
  }
  age(p) {
    return (this.trade.day - p.born) / YEAR;
  }
  get ruler() {
    return this.who(this.S.ruler?.id);
  }
  get regent() {
    return this.who(this.c.regent);
  }
  // Whoever has a post: a person with name, just, bold, greed and skill, or null.
  holder(post) {
    return this.who(post === 'guard' ? this.S.commander?.id : this.c.posts[post]);
  }
  post(p) {
    return Object.keys(POSTS).find(k => this.holder(k) === p) ?? null;
  }
  members(h) {
    return this.folk.filter(p => p.house === h.id);
  }
  head(h) {
    return most(this.members(h), p => -p.born);
  }
  kin(a, b) {
    return !!a && !!b && a !== b && (a.house === b.house || a.mate === b.id || a.of.includes(b.id) || b.of.includes(a.id) || a.of.some(i => b.of.includes(i))); // prettier-ignore
  }
  // Who decides: whoever wears the crown, or the regent of a child.
  get lord() {
    return this.regent ?? this.ruler;
  }
  // How much of a post answers to its holder and not to whoever rules. The ruler's own family is less of a danger, unless one of them is regent.
  hold(post) {
    const p = this.holder(post),
      l = this.lord;
    if (!p || p === l) return 0;
    return this.c.grip[post] * (l && p.house === l.house ? 0.4 : 1);
  }
  // Who has how much of the city: { ruler, houses: { id: share } }, all together about 1. A regent has what the child has not.
  power() {
    const { c } = this,
      R = this.ruler,
      child = this.regent,
      l = { ruler: 0, houses: Object.fromEntries(this.houses.map(h => [h.id, 0])) },
      give = (h, w) => (h in l.houses ? (l.houses[h] += w) : (l.ruler += w));
    for (const k in POSTS) {
      const p = this.holder(k),
        g = this.hold(k),
        { w } = POSTS[k];
      if (p) give(p.house, w * g);
      if (child) give(child.house, w * (1 - g) * 0.85);
      l.ruler += w * (1 - g) * (child ? 0.15 : 1);
    }
    // what the people think: of whoever rules, of each house, and of somebody they love, whatever else that one has or has not
    const loved = h => this.members(h).reduce((v, p) => v + (p === R ? 0 : Math.max(0, (p.dear ?? 0) - 0.4)), 0.5 * h.trust), // prettier-ignore
      of = this.houses.map(h => [h.id, loved(h)]),
      all = of.reduce((v, [, n]) => v + n, c.trust) || 1;
    l.ruler += (TRUST * c.trust) / all;
    for (const [id, n] of of) l.houses[id] += (TRUST * n) / all;
    if (R && !child) {
      // what a ruler's own family holds is theirs
      l.ruler += l.houses[R.house] ?? 0;
      l.houses[R.house] = 0;
    }
    return l;
  }
  // What the city does in a matter: a mixture of whoever rules and whoever has the post, by how much each of them is obeyed. Without a post: in everything
  // else, war for one, where whoever is behind the ruler has their say. null while nobody rules, as S.ruler is.
  will(post) {
    const { S, c } = this;
    if (!S.ruler) return null;
    const a = this.regent ?? S.ruler,
      b = post ? this.holder(post) : this.who(c.behind?.id),
      k = !b || b === a ? 0 : post ? this.hold(post) : 0.6;
    const o = Object.fromEntries(TRAITS.map(t => [t, mix(a[t] ?? 0.5, b?.[t] ?? 0.5, k)]));
    // somebody has asked for lighter taxes, and got them
    if (post === 'coin' && c.soft?.eased) o.greed = Math.max(0, o.greed - 0.25);
    return o;
  }

  // ---------------------------------------------------------------- the first of them
  #begin() {
    const { S, trade } = this,
      c = (S.court = { next: 1, folk: {}, houses: {}, posts: {}, empty: {}, grip: {}, chest: trade.purses.take(this.seat, 40), trust: 0.5, unpaid: 0, regent: null, behind: null, owed: [], secrets: [], backers: [], held: null, reigns: [] }); // prettier-ignore
    for (const k in POSTS) c.grip[k] = 0.1;
    for (let i = 0; i < HOUSES; i++) {
      const o = [S.ruler, S.commander][i],
        h = this.#house(o && { name: o.name, age: o.age + (trade.day - o.since) / YEAR, just: o.just, bold: o.bold, greed: o.greed, skill: o.skill }); // prettier-ignore
      if (o) o.id = this.members(h).find(p => p.name === o.name).id;
    }
    this.#reign({ means: 'before' }, S.ruler?.since);
    for (const k in POSTS)
      if (k !== 'guard') {
        const p = this.#pick(k);
        if (!p) continue;
        c.posts[k] = p.id;
        p.since = tidy(trade.day - 4 * YEAR * this.r());
        c.grip[k] = tidy(0.1 + 0.3 * this.r());
      }
  }
  #reign(o, from = this.trade.day) {
    const { S, c } = this,
      p = this.ruler;
    if (p)
      c.reigns.push({
        name: p.name,
        id: p.id,
        house: S.ruler.you ? undefined : this.house(p).name,
        from: Math.floor(from),
        ...o,
      });
    if (c.reigns.length > 24) c.reigns.shift();
  }
  #ends(went, by) {
    const l = this.c.reigns.at(-1);
    if (l && l.to === undefined)
      Object.assign(l, { to: Math.floor(this.trade.day), went, by, trust: tidy(this.c.trust) });
  }
  // Who rules and who has ruled, for whoever wants to know: statues, songs, graves.
  get reigns() {
    return this.c.reigns;
  }
  person(h, age, o = {}) {
    const { c } = this,
      names = this.folk.map(p => p.name),
      p = { id: 'p' + c.next++, name: this.#named(names, o.not, o.name), born: Math.floor(this.trade.day - age * YEAR), house: h.id, of: [], mate: null, ...Object.fromEntries(TRAITS.map(t => [t, tidy(this.r())])), took: 0, ...o }; // prettier-ignore
    delete p.age;
    delete p.not;
    p.grows ??= blood(c.next, p.of.map(i => this.who(i)?.grows), 2); // prettier-ignore
    p.hues ??= hues(c.next, p.of.map(i => this.who(i)?.hues), { sun: +!!this.trade.set.sides[this.side].sand, folk: this.side, salt: 2 }); // prettier-ignore
    return (c.folk[p.id] = p);
  }
  // Somebody from outside, who is taken into the house of whoever chooses, for want of one of their own.
  joins(name, age, o) {
    const h = this.house(this.chooser) ?? most(this.houses, h => h.coin);
    return this.person(h, age, { name, ...o });
  }
  // As many daughters as sons. not: whom they are to marry, who is mostly of the other kind.
  #named(names, not, name) {
    if (name) return name;
    const she = not ? 1 - sexOf(not) : +(this.r() < 0.5);
    let n;
    for (let i = 0; i < 12; i++) if (sexOf({ name: (n = this.trade.name('court', names)) }) === she) break;
    return n;
  }
  // A great house: somebody who has come to money, whoever they married, and children.
  #house(o = {}) {
    const { c } = this,
      h = { id: 'h' + c.next++, name: '', coin: this.trade.purses.take(this.seat, Math.round(15 + 45 * this.r())), grain: 0, trust: tidy(0.2 + 0.3 * this.r()), mood: 0, ties: {}, why: null }, // prettier-ignore
      age = o?.age ?? 34 + 22 * this.r();
    c.houses[h.id] = h;
    const a = this.person(h, age, o ?? {});
    h.name = a.name;
    if (this.r() < 0.8) {
      const b = this.person(h, Math.max(GROWN, age - 5 + 8 * this.r()), { not: a });
      a.mate = b.id;
      b.mate = a.id;
      for (let i = Math.floor(this.r() * 4); i > 0; i--) {
        const n = this.r() * (age - 19);
        if (n > 0 && n < 30) this.person(h, n, { of: [a.id, b.id] });
      }
    }
    if (this.r() < 0.45) this.person(h, clamp(age - 9 * this.r(), GROWN, 60), { of: [] }); // a brother or a sister
    return h;
  }

  // ---------------------------------------------------------------- once a day
  dawn() {
    this.#lives();
    this.#money();
    this.#bread();
    this.#grips();
    this.#found();
    this.#remembers();
    this.#behind();
    this.#ofAge();
    this.#vacant();
    this.#moods();
    this.soft.dawn();
    this.fashion.dawn();
    this.ways.dawn();
    this.dear.dawn();
    this.bound.dawn();
  }
  #lives() {
    const { c, S } = this;
    for (const p of this.folk) {
      const age = this.age(p);
      if (!p.you && this.r() < 0.0005 * Math.exp((Math.max(age, 5) - 40) * 0.11)) {
        this.dies(p);
        continue;
      }
      if (age > GROWN && age < 50 && !p.mate && !p.you && !p.captive && this.r() < 0.3 / YEAR) {
        const q = most(
          this.folk.filter(q => q.house !== p.house && !q.mate && !q.you && !q.captive && !this.kin(p, q) && Math.abs(this.age(q) - age) < 14 && this.age(q) > GROWN), // prettier-ignore
          q =>
            this.house(q).coin / 80 +
            this.tie(p.house, q.house) +
            (sexOf(p) === sexOf(q) ? -1.5 : 0) +
            0.5 * this.r(),
        );
        if (q && this.tie(p.house, q.house) > -0.3) this.#marry(p, q);
        else if (this.r() < 0.4) {
          // somebody from the city, of no house at all
          const b = this.person(this.house(p), clamp(age - 6 + 9 * this.r(), GROWN, 60), { not: p });
          p.mate = b.id;
          b.mate = p.id;
        }
      }
      if (p.mate && p.id < p.mate && age < 43 && this.r() < 0.36 / YEAR) {
        const m = this.who(p.mate);
        if (m && this.age(m) < 46 && this.members(this.house(p)).length < FULL)
          this.person(this.house(p), 0, { of: [p.id, m.id] });
      }
    }
    for (const h of this.houses)
      if (!this.members(h).length) {
        // a name that is gone, and another that has come to money
        this.trade.purses.put(this.seat, h.coin);
        delete c.houses[h.id];
        c.owed = c.owed.filter(o => o.to !== h.id && o.by !== h.id);
        for (const o of this.houses) delete o.ties[h.id];
        // where others have forced their way in there is no room for a new one
        const n = this.houses.length < HOUSES ? this.#house() : most(this.houses, o => o.coin);
        this.#note('house ended', { name: h.name, by: n.name, why: because(h.last), w: 1 });
      }
    if (S.ruler && !this.ruler) S.ruler = null;
    if (S.commander && !this.holder('guard')) S.commander = null;
  }
  #marry(p, q) {
    const a = this.house(p),
      b = this.house(q);
    const [x, y] = [p, q].sort((m, n) => (this.S.yoke?.chief === n.id) - (this.S.yoke?.chief === m.id) || (this.S.ruler?.id === n.id) - (this.S.ruler?.id === m.id) || this.house(n).coin - this.house(m).coin); // prettier-ignore
    y.mate = x.id;
    x.mate = y.id;
    y.house = x.house;
    this.#tie(a.id, b.id, 0.4);
    this.#note('married', { by: x.name, name: y.name, of: a.name === x.name ? b.name : a.name, w: 0 });
  }
  tie(a, b) {
    return a === b ? 1 : (this.c.houses[a]?.ties[b] ?? 0);
  }
  #tie(a, b, by) {
    if (a === b) return;
    for (const [x, y] of [
      [a, b],
      [b, a],
    ]) {
      const h = this.c.houses[x];
      if (h) h.ties[y] = tidy(clamp((h.ties[y] ?? 0) + by, -1, 1));
    }
  }
  // Somebody is dead, or gone from the city for good. how: null for illness and age. Gives back which post they had.
  // by: who killed them.
  dies(p, how = null, by = null) {
    const { S, c, trade } = this,
      post = this.post(p),
      rules = S.ruler?.id === p.id;
    const what = this.dear.what(p),
      kind = ['mate', 'child', 'loved'].includes(what) && this.dear.title(p, what);
    this.dear.dies(p, how, by);
    delete c.folk[p.id];
    if (this.who(p.mate)) this.who(p.mate).mate = null;
    c.secrets = c.secrets.filter(s => s.of !== p.id && s.by !== p.id);
    if (post === 'guard') S.commander = null;
    if (post) c.empty[post] = trade.day;
    if (post && post !== 'guard') delete c.posts[post];
    if (post === 'guard') (S.empty ??= {}).commander = trade.day;
    if (rules) {
      this.#ends(how ?? 'died');
      S.ruler = null;
      (S.empty ??= {}).ruler = trade.day;
      // whose child, and who was nearest, has to be known when they choose
      c.late = { id: p.id, name: p.name, house: p.house, of: p.of, line: this.folk.filter(q => q.of.includes(p.id)).map(q => q.id), mate: p.mate }; // prettier-ignore
      if (!how) S.uproar = Math.min(1, S.uproar + 0.3);
    }
    if (c.regent === p.id) c.regent = null;
    if (c.behind?.id === p.id) c.behind = null;
    const e =
      !how && (rules || post || kind)
        ? this.#note('died', { what: rules ? 'ruler' : post ? POSTS[post].title : kind, name: p.name, age: Math.round(this.age(p)), w: rules || post === 'guard' ? 2 : 1 }) // prettier-ignore
        : null;
    // if this was the last of them, the end of the house names it
    const H = c.houses[p.house];
    if (H) H.last = e?.id ?? null;
    return post;
  }
  // Coin comes in from the towns, some of it stays on somebody's fingers, and the guard wants its pay.
  #money() {
    const { S, c, trade, side } = this,
      R = this.lord;
    const greed = this.will('coin')?.greed ?? 0.4;
    let n = 0;
    for (const o of trade.set.nodes) {
      const T = trade.s.nodes[o.id];
      if (o.kind !== 'town' || T.side !== side || T.folk <= 5 || c.spared?.[o.id] > trade.day) continue;
      n += (0.24 + 1.03 * greed) * (1 - T.hunger) * (T.loyal > 0.15 ? 1 : 0.3);
    }
    n -= this.#takes('coin', n * 0.8);
    // it has come with the carts, into the purse of the city (purses.js), and goes back there whenever it is spent
    c.chest += trade.purses.take(this.seat, n);
    // the pay, and what a court eats
    const due =
      S.men * WAGE +
      (trade.atWar(
        side,
        trade.s.war?.of.find(o => o !== side),
      )
        ? 2.4
        : 0); // and a war costs more than anything
    if (c.chest >= due) {
      c.chest -= due;
      trade.purses.put(this.seat, due);
      c.unpaid = Math.max(0, c.unpaid - 1);
      S.sour = Math.max(0, (S.sour ?? 0) - 0.01);
    } else {
      c.unpaid++;
      if (c.unpaid > 3) S.sour = clamp((S.sour ?? 0) + 0.02, 0, 0.6);
      if (c.unpaid === 9) c.why = this.#note('not paid', { name: S.ruler?.name, w: 1 })?.id;
    }
    // More than is needed is spent, on the city or on the house, by whoever may
    if (c.chest > 90 && R && !R.you) {
      const v = c.chest * 0.02;
      c.chest -= v;
      const own = R.greed > 0.6 ? v * 0.6 : 0;
      this.house(R).coin += own;
      trade.purses.put(this.seat, v - own);
      if (!own) c.trust = clamp(c.trust + 0.004);
    }
    for (const h of this.houses)
      trade.purses.gives(this.seat, h, 0.05 - 0.0015 * h.coin - 0.012 * Math.max(0, h.coin - 90)); // the rich live like it
  }
  // What sticks to the fingers of whoever has a post, of n that goes through them. Nobody does it who is not at least a little greedy.
  // Never more than `most`, which is what there is of it.
  #takes(post, n, most = Infinity) {
    const p = this.holder(post);
    if (!p || p.you) return 0;
    const v = Math.min(
      most,
      n * clamp((p.greed - 0.4 - 0.3 * p.just) * 1.4) * (0.35 + 0.65 * this.c.grip[post]),
    );
    if (v <= 0) return 0;
    p.took = tidy(p.took + v);
    this.trade.purses.gives(this.seat, this.house(p), v);
    return v;
  }
  #bread() {
    const { N, c, trade } = this,
      K = N.stock,
      p = this.holder('grain'),
      h = this.house(p);
    if (!p) {
      // whoever kept it back is gone, and there is nobody at the door
      if (c.held) {
        K.food += c.held.n;
        c.held = null;
        c.heldOn = Math.floor(trade.day);
      }
      return;
    }
    // done well, less of it is eaten by rats
    K.food += 0.9 * (p.skill - 0.35) * (1 - 0.5 * p.greed);
    const v = this.#takes('grain', 2.2, Math.max(0, K.food * 0.04));
    K.food -= v;
    h.grain = tidy(h.grain + v);
    // When bread is dear, the city can buy its own back
    if (N.hunger > 0.15 && h.grain > 4 && !c.held) {
      const n = Math.min(h.grain, 5);
      h.grain = tidy(h.grain - n);
      K.food += n;
      const paid = Math.min(c.chest, n * 0.4);
      c.chest -= paid;
      h.coin += paid + trade.purses.take(this.seat, n * 0.8 - paid);
      if (this.r() < 0.1) this.#note('sold it back', { by: p.name, name: p.name, n: Math.round(n), quiet: 1, w: 1 }); // prettier-ignore
    }
    // Somebody bold with a reason to want another ruler, and the keys: the bread stays where it is, until people ask what the ruler is for
    if (
      !c.held &&
      this.ruler &&
      h.mood < -0.35 &&
      p.bold > 0.5 &&
      c.grip.grain > 0.4 &&
      K.food > 25 &&
      !(trade.day - c.heldOn < YEAR) &&
      this.r() < 0.02
    ) {
      const e = this.#note('held back', {
        by: p.name,
        name: p.name,
        why: h.why ? [h.why] : [],
        quiet: 1,
        w: 2,
      });
      c.held = { by: p.id, n: 0, day: trade.day, why: e?.id, ruler: this.ruler.id };
    }
    if (c.held) {
      const H = c.held,
        over = H.by !== p.id || H.ruler !== this.S.ruler?.id || trade.day - H.day > 24;
      if (!over) {
        const n = Math.max(0, K.food - 1) * 0.8;
        K.food -= n;
        H.n = tidy(H.n + n);
      } else {
        K.food += H.n;
        if (H.by === p.id) {
          h.trust = clamp(h.trust + 0.25);
          this.#note('opened the granary', { by: p.name, name: p.name, n: Math.round(H.n), why: H.why ? [H.why] : [], w: 2 }); // prettier-ignore
        }
        c.held = null;
        c.heldOn = Math.floor(trade.day);
      }
    }
    K.food = Math.max(0, K.food);
  }
  // While bread is kept back, what comes in goes in at the back, where nobody is told about it. Gives back how much of n that is.
  keeps(n) {
    const H = this.c.held;
    if (!H) return 0;
    H.n = tidy(H.n + n * 0.9);
    return n * 0.9;
  }
  // A cart has come in from the country. Whoever has the roads has a hand in it.
  toll(got, from) {
    if (this.c.held) return this.keeps(got);
    const v = this.#takes('roads', Math.min(3, got * 0.12));
    if (v > 0.05 && from?.loyal !== undefined) from.loyal = clamp(from.loyal - 0.012 * v);
    return v;
  }
  #grips() {
    const { c, trade } = this,
      l = this.lord,
      own = {};
    for (const k in POSTS) {
      const p = this.holder(k);
      if (p) own[p.house] = (own[p.house] ?? 0) + 1;
    }
    for (const k in POSTS) {
      const p = this.holder(k),
        years = p ? Math.max(0, trade.day - (p.since ?? trade.day)) / YEAR : 0,
        want = !p
          ? 0
          : 0.12 +
            0.4 * p.skill +
            Math.min(0.42, 0.075 * years) +
            0.09 * (own[p.house] - 1) +
            0.12 * clamp(this.house(p).coin / 120) -
            (l ? 0.36 * (l.skill ?? 0.5) : 0) -
            0.15 * c.trust;
      c.grip[k] = tidy(c.grip[k] + (clamp(want, 0.04, 0.95) - c.grip[k]) * 0.012);
    }
  }

  // ---------------------------------------------------------------- being found out
  #found() {
    const { trade, c } = this;
    for (const k in POSTS) {
      const p = this.holder(k);
      if (!p || p.took < 6 || c.secrets.some(s => s.of === p.id)) continue;
      const E = this.holder('ear'),
        n = 0.0045 * Math.min(3, p.took / 12) * (0.4 + (E && E !== p ? E.skill : 0.2));
      if (this.r() > n) continue;
      const J = this.holder('judge'),
        by = E && E !== p && this.r() < 0.6 ? E : J && J !== p && this.r() < 0.5 ? J : null,
        e = this.#note('found taking', { by: by?.name ?? 'a clerk', name: p.name, what: POSTS[k].title, n: Math.round(p.took), quiet: 1, w: 2 }); // prettier-ignore
      // Whoever knows can say so, or can be somebody who knows
      if (by && (this.kin(by, p) || this.tie(by.house, p.house) > 0.4 || by.greed - by.just > 0.15)) {
        const v = this.kin(by, p) ? 0 : Math.min(this.house(p).coin * 0.35, 25);
        this.house(p).coin -= v;
        this.house(by).coin += v;
        c.secrets.push({
          of: p.id,
          by: by.id,
          n: Math.round(p.took),
          why: e?.id,
          day: Math.floor(trade.day),
        });
      } else if (this.lord?.you)
        c.told = { post: k, of: p.id, by: by?.name ?? 'a clerk', n: Math.round(p.took), why: e?.id, day: Math.floor(trade.day) }; // prettier-ignore
      else this.accuse(k, by?.name ?? 'a clerk', e?.id);
    }
  }
  // Somebody says before the ruler what the holder of a post has taken. What becomes of it: 'nothing', 'refused' (they can no longer be sent away),
  // or the kind of judgement (law.js). by: a name, or 'you'.
  accuse(k, by, why) {
    const { c, trade } = this,
      p = this.holder(k),
      l = this.lord;
    if (!p || !l) return 'nothing';
    const J = this.holder('judge'),
      judge = J && J !== p ? J : l,
      h = this.house(p),
      lean = clamp((this.kin(judge, p) ? 0.6 : 0) + 0.45 * this.soft.spoken(p, judge) + 0.3 * Math.max(0, this.dear.of(p) - 0.4) + 0.4 * this.tie(judge.house, p.house) + (judge.greed > 0.6 && h.coin > 50 ? 0.3 : 0), -1, 1), // prettier-ignore
      day = Math.floor(trade.day),
      v = tries({
        cases: [{ kind: 'embezzled', worth: p.took }],
        record: p.record ?? [],
        day,
        judge,
        lean,
      });
    const e = this.#note('embezzled', { by: p.name, name: p.name, of: by, what: POSTS[k].title, n: Math.round(p.took), why: why ? [why] : [], w: 2 }), // prettier-ignore
      goes = v.kind === 'shamed' || v.kind === 'banished' || (v.kind === 'fined' && l.just > 0.5);
    if (p.took > 8) this.dear.moved(p, -0.25); // what they gave away was the city's own
    if (p.took > 0) (p.record ??= []).push({ day, w: v.w });
    if (goes && this.stays(k, e?.id)) return 'refused';
    if (v.kind !== 'warned') {
      const n = Math.min(h.coin, v.fine ?? p.took * 0.5);
      h.coin -= n;
      c.chest += n;
      p.took = 0;
    }
    c.secrets = c.secrets.filter(s => s.of !== p.id);
    if (goes) this.dismiss(k, e?.id, v.kind === 'banished');
    else h.mood = clamp(h.mood - 0.1, -1, 1);
    return v.kind;
  }
  // They are told to go, and nobody in the room moves. True if whoever has the post is too strong to be sent away.
  stays(k, why) {
    const { c } = this,
      p = this.holder(k),
      P = this.power();
    if (!p || c.grip[k] < 0.5 || !(P.houses[p.house] * 1.6 > P.ruler)) return false;
    this.#note('would not go', {
      by: this.lord?.name,
      name: p.name,
      what: POSTS[k].title,
      why: why ? [why] : [],
      w: 2,
    });
    if (c.behind) c.behind.seen = clamp(c.behind.seen + 0.25);
    c.trust = clamp(c.trust - 0.08);
    return true;
  }
  // Somebody has to give up a post. gone: and leave the city.
  dismiss(k, why, gone = false) {
    const { c, S, trade } = this,
      p = this.holder(k);
    if (!p) return null;
    const h = this.house(p),
      e = this.#note('dismissed', { by: this.lord?.name, name: p.name, what: POSTS[k].title, gone: gone ? 1 : undefined, why: why ? [why] : [], w: 2 }); // prettier-ignore
    this.angers(h, 0.45, e?.id);
    if (gone) this.dies(p, 'banished');
    else {
      delete p.since;
      if (k === 'guard') {
        S.commander = null;
        (S.empty ??= {}).commander = trade.day;
      } else delete c.posts[k];
      c.empty[k] = trade.day;
    }
    return p;
  }
  // A house has a reason to think badly of whoever rules, and remembers which.
  angers(h, by, why) {
    h.mood = tidy(clamp(h.mood - by, -1, 1));
    if (why) h.why = why;
  }

  // ---------------------------------------------------------------- what a ruler does to their own
  // Whoever rules has struck or killed (dead) one of their own people. name, job: who; post: which they have, if any; hurt: 0..1; seen: how many saw it; e: the
  // event, where there is one; mind: under which id they are in trade.lives. Nobody rises for it there and then: they are afraid, somebody finds an excuse, and what is left over they remember.
  // The only place where such a deed becomes numbers. Gives back { e, by: who spoke for the ruler, believed }.
  wronged({ name, job, post, mind, hurt = 0, dead = false, seen = 0, e }) {
    const { c, S, trade } = this,
      R = this.ruler;
    if (!R) return null;
    const P = post === 'regent' ? this.regent : post ? this.holder(post) : null,
      day = Math.floor(trade.day),
      known = seen / (seen + 2),
      last = c.struck,
      again = !dead && !last?.dead && last?.name === name && last.day === day,
      had = again ? last.hurt : 0,
      me = P ? this.mind(P) : mind;
    if (again) {
      // the same quarrel, and not another one. What was written stays as it is: that it became a beating is a deed of its own, and there is one of those
      if (had < 0.5 && had + hurt >= 0.5) this.#note('struck again', { by: R.you ? 'you' : R.name, name, job, hurt: tidy(had + hurt), seen, quiet: seen ? undefined : 1, w: 1, why: because(last.e) }); // prettier-ignore
    } else e ??= this.#note(dead ? 'murdered' : 'struck', { by: R.you ? 'you' : R.name, name, job, hurt: tidy(hurt), seen, quiet: seen ? undefined : 1, w: 1 }); // prettier-ignore
    const id = e?.id ?? last?.e,
      E = [job === 'guard' ? 'guard' : 'ear', 'ear', 'guard', 'judge'].map(k => this.holder(k)).find(p => p && p !== P); // prettier-ignore
    c.struck = { name, day, e: id, job, dead: dead || undefined, hurt: tidy(had + hurt) };
    // both of them remember it: the first blow, and once more when it has become a beating
    if (dead || !again || (had < 0.5 && had + hurt >= 0.5))
      trade.lives.happened({ who: [R.you ? 'you' : this.mind(R)], to: dead ? undefined : me, thing: dead ? name : undefined, did: 'struck', living: 1, wrong: dead ? 1 : clamp(0.3 + had + hurt), hurt: dead ? 0 : clamp(had + hurt), danger: dead ? 0 : clamp(0.6 * (had + hurt)), seen: seen / (seen + 4), well: -0.5, place: this.seat }); // prettier-ignore
    if (dead && me) trade.lives.forget(me);
    if (dead) c.grave = c.struck; // the last of them who died of it
    if (P) this.angers(this.house(P), dead ? 1.2 : 0.25 + 0.5 * hurt, id);
    if (!seen) return { e, by: null, believed: false }; // somebody will be missed, and that is all
    // Whoever has something to lose by it says that it was not as it looked. How often that is believed goes by how well they say it, and what came before.
    const speaks = E && !again && (this.kin(E, R) ? 0.5 : 0) + this.house(E).mood + 0.4 * E.greed - 0.6 * E.just * (dead ? 1 : 0.4) - 0.15 * (c.wrong ?? 0) > -0.1, // prettier-ignore
      believed = !!speaks && this.r() < ((0.5 + E.skill) * (0.4 + c.trust)) / (1 + 2.5 * (c.wrong ?? 0)),
      w = (dead ? 1 : Math.min(0.5, 0.05 + 0.45 * hurt)) * known * (believed ? 0.45 : 1) * (P ? 1.6 : 1);
    c.wrong = tidy((c.wrong ?? 0) + w);
    c.dread = tidy(clamp((c.dread ?? 0) + 0.3 * w, 0, 1.2));
    c.trust = tidy(clamp(c.trust - 0.07 * w));
    S.sour = clamp((S.sour ?? 0) + (job === 'guard' || post === 'guard' ? 0.1 : 0.03) * w, 0, 0.6);
    for (const h of this.houses) {
      const p = this.head(h);
      if (p && h.id !== R.house) this.angers(h, 0.16 * w * p.just, h.mood < -0.2 ? null : id);
    }
    return { e, by: speaks ? E : null, believed };
  }
  // Under which name somebody of this court is in the book of what happened to people (memory.js).
  mind(p) {
    return `${this.side}:${p.id}`;
  }
  // Whether anybody who has a post has had enough of a ruler who does such things. First they ask round, which can be heard; they do it when enough of the
  // others would stand with them, or when they are too bold and too foolish to have counted. now: it has just been done in front of them.
  // Gives back { plot: who began to ask round today }, { fell: who did it } or { failed: who tried }, or null.
  dares(now = false) {
    const { c, S } = this,
      R = this.ruler;
    if (!R || this.regent || !(c.wrong > 0.15)) return (delete c.plot, null);
    const l = Object.keys(POSTS).map(k => ({ k, p: this.holder(k) })).filter(o => o.p && o.p !== R).map(({ k, p }) => {
      const { mood } = this.house(p),
        push = 0.26 * c.wrong * (0.3 + p.just) + (k === 'guard' ? 1 : 0.3) * (S.sour ?? 0) + 0.6 * Math.max(0, -mood) + 0.4 * (0.5 - c.trust) + 0.6 * Math.max(0, -this.trade.lives.feels(this.mind(p), R.you ? 'you' : this.mind(R))), // prettier-ignore
        holds = 0.25 + (1 - p.bold) * (0.45 + (c.dread ?? 0)) + 0.5 * Math.max(0, mood) + (this.kin(p, R) ? 0.5 : 0); // prettier-ignore
      return { k, p, v: push - holds };
    }); // prettier-ignore
    const best = most(l, o => o.v),
      was = l.find(o => o.p.id === c.plot?.by);
    if (!best || best.v <= 0) return (delete c.plot, null);
    if (!was || was.v <= 0) {
      c.plot = { by: best.p.id, since: tidy(this.trade.day), why: c.struck?.e };
      const e = this.#note('asked round', { by: best.p.name, name: R.name, what: POSTS[best.k].title, why: c.plot.why ? [c.plot.why] : [], quiet: 1, w: 1 }); // prettier-ignore
      c.plot.e = e?.id;
      return { plot: best.p };
    }
    // the longer they have thought about it, and the worse what they have just seen
    // but the others have to be asked, and that takes an hour or two
    const asked = now ? 0.2 + 0.8 * clamp((this.trade.day - c.plot.since) / 0.06) : 1;
    if (this.r() > asked * ((now ? 0.08 : 0.2) * was.p.bold + was.v * (now ? 0.5 : 0.25))) return null;
    const { p, k } = was,
      s = this.#sides(R, p);
    if (s.b > s.a) return { fell: (this.falls(p, c.plot.e), p) };
    if (this.r() < 0.35 + 0.6 * p.skill) return null; // they have counted, and wait
    const h = this.house(p),
      e = this.#note('rose and lost', { by: p.name, name: R.name, what: POSTS[k].title, why: c.plot.e ? [c.plot.e] : [], w: 2 }); // prettier-ignore
    delete c.plot;
    this.dies(p, 'banished');
    this.angers(h, 0.8, e?.id);
    c.dread = tidy(clamp((c.dread ?? 0) + 0.3, 0, 1.2));
    S.uproar = Math.min(1, S.uproar + 0.3);
    return { failed: p };
  }
  // What the ruler has said about it, before the seat. Paid: the family has been given something, and it was called wrong. Denied: p says it for them.
  owns() {
    const { c, S } = this;
    c.wrong = tidy((c.wrong ?? 0) * 0.5);
    c.trust = tidy(clamp(c.trust + 0.03));
    S.sour = Math.max(0, (S.sour ?? 0) - 0.08);
  }
  denies(p) {
    const { c } = this,
      ok = this.r() < ((0.5 + p.skill) * (0.4 + c.trust)) / (1 + c.wrong);
    if (ok) c.wrong = tidy(c.wrong * 0.7);
    else c.trust = tidy(clamp(c.trust - 0.06));
    return ok;
  }
  threatens() {
    const { c, S } = this;
    c.dread = tidy(clamp((c.dread ?? 0) + 0.25, 0, 1.2));
    S.sour = clamp((S.sour ?? 0) + 0.06, 0, 0.6);
  }
  #clean() {
    for (const k of ['wrong', 'dread', 'plot', 'struck', 'grave']) delete this.c[k];
  }
  // Fear passes in days, and what was done in a season.
  #remembers() {
    const { c } = this;
    if (!c.wrong) return;
    c.wrong = tidy(c.wrong * 0.96);
    c.dread = tidy((c.dread ?? 0) * 0.88);
    const o = this.dares();
    if (o && !o.fell) this.trade.onDares?.(this.side, o);
    if (c.wrong < 0.03) this.#clean();
  }

  // ---------------------------------------------------------------- posts
  #vacant() {
    const { c, S, trade } = this;
    if (!this.lord) return;
    for (const k in POSTS) {
      if (this.holder(k)) continue;
      const since = (k === 'guard' ? S.empty?.commander : c.empty[k]) ?? trade.day - 9;
      if (trade.day < since + 3) continue;
      if (this.lord.you && k !== 'guard' && trade.day < since + 12) continue; // whoever plays may choose, and has a while for it
      const up = k === 'guard' && trade.honours.raises(this), // one of those who were there
        p = up || this.#pick(k);
      if (p) this.appoint(k, p.id, up ? 'ranks' : undefined);
      else if (k === 'guard') this.appoint(k, this.person(most(this.houses, h => -this.members(h).length), 28 + 20 * this.r()).id); // prettier-ignore
    }
  }
  // Who really decides about a post: the ruler or the regent, unless somebody has more to say than they do.
  get chooser() {
    return this.who(this.c.behind?.id) ?? this.lord;
  }
  candidates(k) {
    return this.folk.filter(p => {
      const a = this.age(p);
      return a >= GROWN && a < 66 && !p.you && !p.captive && p.id !== this.S.ruler?.id && p.id !== this.c.regent && !this.post(p) && !(p.record?.at(-1)?.w > 1 && this.trade.day - p.record.at(-1).day < 2 * YEAR); // prettier-ignore
    });
  }
  #why(k, p, by) {
    const { c } = this,
      h = this.house(p),
      l = [
        ['able', p.skill * (0.5 + 0.8 * (by?.just ?? 0.5)) + (k === 'guard' ? 0.3 * p.bold : 0)],
        ['kin', by && this.kin(by, p) ? 0.25 + 0.7 * (by.greed ?? 0.5) : 0],
        ['promise', c.owed.some(o => o.to === h.id) ? 1.1 : 0],
        ['paid', clamp(h.coin / 90) * 0.75 * (by?.greed ?? 0.5)],
        ['asked', by ? 0.7 * this.soft.spoken(p, by) : 0], // somebody at home has said a word for them
      ];
    return {
      v: l.reduce((v, x) => v + x[1], 0) + 0.3 * h.mood - this.soft.bars(p) - 0.3 * this.ways.strange(p),
      because: most(l, x => x[1])[0],
    };
  }
  #pick(k) {
    const by = this.chooser;
    return most(this.candidates(k).map(p => ({ p, v: this.#why(k, p, by).v + 0.3 * this.r() })), o => o.v)?.p ?? null; // prettier-ignore
  }
  appoint(k, id, because) {
    const { c, S, trade } = this,
      p = this.who(id),
      by = this.lord?.you ? this.lord : this.chooser;
    if (!p || this.post(p)) return null;
    because ??= this.#why(k, p, by).because;
    const h = this.house(p);
    if (because === 'paid' && by) {
      const n = Math.min(h.coin * 0.4, 30);
      h.coin -= n;
      const B = this.house(by);
      if (B && !by.you) B.coin += n;
      else c.chest += n;
    }
    const i = c.owed.findIndex(o => o.to === h.id),
      debt = i >= 0 ? c.owed.splice(i, 1)[0] : null;
    h.mood = clamp(h.mood + 0.25, -1, 1);
    p.since = trade.day;
    p.took = 0;
    c.grip[k] = tidy(c.grip[k] * 0.3);
    if (k === 'guard') {
      S.commander = { id: p.id, name: p.name, age: this.age(p), bold: p.bold, just: p.just, greed: p.greed, skill: p.skill, since: trade.day, ...(p.ranks && { ranks: p.ranks }) }; // prettier-ignore
      this.#note('crowned', { to: undefined, by: this.side, name: p.name, what: 'commander', from: by?.name, because, why: debt?.why ? [debt.why] : [], sort: p.skill > 0.6 ? 'good' : p.skill < 0.33 ? 'bad' : 'middling', w: 3 }); // prettier-ignore
    } else {
      c.posts[k] = p.id;
      this.#note('appointed', { by: by?.name, name: p.name, what: POSTS[k].title, because, why: debt?.why ? [debt.why] : [], w: 1 }); // prettier-ignore
    }
    return p;
  }

  // ---------------------------------------------------------------- who is really in charge
  #behind() {
    const { c, trade } = this,
      R = this.ruler;
    if (!R) return;
    const P = this.power(),
      top = most(
        this.houses.filter(h => h.id !== R.house || c.regent),
        h => P.houses[h.id],
      ),
      B = this.who(c.behind?.id);
    if (
      c.behind &&
      (!B || (B.house !== top?.id && P.houses[B.house] < P.ruler) || P.houses[B.house] < P.ruler * 0.8)
    ) {
      if (B && c.behind.seen > 0.5) this.#note('lost their hold', { by: R.name, name: B.name, w: 1 });
      c.behind = null;
    }
    if (c.regent) return void (c.behind = null); // everybody knows who rules for a child
    if (!c.behind && top && P.houses[top.id] > P.ruler) {
      const p = most(this.members(top).filter(p => this.post(p)), p => c.grip[this.post(p)] * POSTS[this.post(p)].w); // prettier-ignore
      if (!p) return;
      c.behind = { id: p.id, since: tidy(trade.day), seen: 0 };
      this.#note('behind the seat', {
        by: p.name,
        name: R.name,
        what: POSTS[this.post(p)].title,
        quiet: 1,
        w: 2,
      });
    }
    if (c.behind) {
      const was = c.behind.seen;
      c.behind.seen = tidy(clamp(was + 0.005));
      if (was <= 0.5 && c.behind.seen > 0.5) this.#note('everybody knows', { by: this.who(c.behind.id).name, name: R.name, w: 2 }); // prettier-ignore
      // Whoever wears the crown sees it too, and may try to do something about it, once in a while
      if (c.behind.seen > 0.35 && !R.you && this.r() < 0.006 * R.bold) this.#breaksFree(R);
    }
  }
  #breaksFree(R) {
    const { c } = this,
      B = this.who(c.behind.id),
      k = this.post(B);
    if (!k) return;
    const l = this.#sides(R, B),
      e = this.#note('stood up', { by: R.name, name: B.name, won: l.a > l.b ? 1 : undefined, w: 2 });
    if (l.a > l.b) {
      c.behind = null;
      this.dismiss(k, e?.id, l.a > l.b * 1.5);
    } else {
      c.behind.seen = 1;
      c.trust = clamp(c.trust - 0.15);
      if (B.bold > 0.6) this.falls(B, e?.id);
    }
  }
  // If it came to a trial of strength between two of them: what stands behind each. Those with a post look at blood, at old scores and at what is right.
  #sides(a, b) {
    const l = { a: 0, b: 0, with: [] },
      { c } = this;
    for (const k in POSTS) {
      const p = this.holder(k);
      if (!p) continue;
      const g = p === a || p === b ? 1 : 0.55 + 0.45 * this.c.grip[k],
        v = p === a ? 1 : p === b ? -1 : (this.kin(p, a) ? 0.6 : 0) - (this.kin(p, b) ? 0.6 : 0) + 0.5 * (this.tie(p.house, a.house) - this.tie(p.house, b.house)) + 0.3 * (p.just - 0.4) - (c.wrong ?? 0) * 0.22 * p.just * (this.lord === b ? -1 : 1) + 0.4 * this.house(p).mood * (this.lord === b ? -1 : 1) + 0.45 * (this.dear.of(a) - this.dear.of(b)) + 0.4 * (this.soft.spoken(a, p) - this.soft.spoken(b, p)) + 0.4 * (this.r() - 0.5); // prettier-ignore
      l[v > 0 ? 'a' : 'b'] += POSTS[k].w * g;
      if (v > 0 && p !== a) l.with.push(p.name);
    }
    l.a += TRUST * 2 * this.c.trust;
    return l;
  }

  // ---------------------------------------------------------------- who rules next
  // Everybody who might: the last ruler's children, or whoever is nearest; the heads of the houses; whoever has the guard.
  claimants(but = []) {
    const { c } = this,
      late = c.late,
      l = new Map(),
      add = (p, blood) => p && !p.you && !p.captive && !but.includes(p.id) && l.set(p.id, { p, blood: Math.max(blood, l.get(p.id)?.blood ?? 0) }); // prettier-ignore
    if (late) {
      const line = late.line.map(i => this.who(i)).filter(Boolean).sort((a, b) => a.born - b.born); // prettier-ignore
      line.forEach((p, i) => add(p, i ? 0.6 : 1));
      if (!line.length) for (const p of this.folk) if (p.house === late.house) add(p, p.of.some(i => late.of.includes(i)) ? 0.7 : 0.45); // prettier-ignore
    }
    // a widow the city loves may keep the seat that was never hers
    const W = this.who(late?.mate);
    if (W && this.dear.of(W) > 0.45) add(W, 0.6 * this.dear.of(W));
    for (const h of this.houses) {
      const p = this.head(h);
      if (p && this.age(p) >= GROWN && this.age(p) < 70) add(p, 0);
    }
    add(this.holder('guard'), 0);
    return [...l.values()];
  }
  // Who has a say, and how much: { id, kind, who, house, weight, wants, price }. wants: what makes them listen (just, greed: 0..1); price: in coin.
  // Those that others put into c.backers may also have for: whom they want, likes: { person: -1..1 }, until: the last day they care.
  #backers(coup) {
    const { c, S } = this,
      l = [];
    for (const k in POSTS) {
      const p = this.holder(k);
      if (p) l.push({ id: p.id, kind: k, who: p.name, house: p.house, weight: POSTS[k].w * (0.5 + 0.5 * c.grip[k]) * (k === 'guard' && coup ? 2 : 1), wants: p, price: k === 'guard' ? 8 + S.men * 0.25 : 14 }); // prettier-ignore
    }
    l.push({ id: 'people', kind: 'people', who: null, house: null, weight: TRUST, wants: { just: 0.7, greed: 0.15 }, price: 60 }); // prettier-ignore
    return l.concat(c.backers.filter(b => !(b.until < this.trade.day)));
  }
  #likes(b, o, coin) {
    const { p, blood } = o,
      h = this.house(p),
      child = this.age(p) < AGE,
      me = this.who(b.id),
      { just = 0.5, greed = 0.5 } = b.wants,
      { c } = this;
    const l = [
      ['kin', b.house && b.house === h.id ? 0.75 : me && this.kin(me, p) ? 0.45 : 0],
      ['law', blood * (0.25 + 0.5 * just)],
      ['coin', Math.min(1, coin / b.price) * 0.9 * greed],
      ['ties', b.house && b.house !== h.id ? 0.4 * this.tie(b.house, h.id) : 0],
      ['secret', this.c.secrets.some(s => s.by === b.id && this.who(s.of)?.house === h.id) ? 0.45 : 0], // one can be sure of them
      ['child', child ? (me ? 0.35 * greed - 0.2 * just : -0.1) : 0],
      ['trust', b.kind === 'people' ? h.trust * 0.5 + 0.7 * this.dear.of(p) : 0.2 * this.dear.of(p)],
      ['asked', me && me !== p ? 0.5 * this.soft.spoken(p, me) : 0], // their wife is a friend of hers
      ['worth', 0.25 * (p.skill ?? 0.5)],
      ['strange', -0.45 * this.ways.strange(p)],
      ['paid', c.sway?.[b.id] === p.id || b.for === p.id ? 1.2 : 0], // somebody has been to see them about it
      ['faith', b.likes?.[p.id] ?? 0], // whom a backer wants or will not have, whatever the price
    ];
    return { v: l.reduce((v, x) => v + x[1], 0), by: most(l, x => x[1])[0] };
  }
  // The seat is empty, and those who have something to give or to refuse sit down together. coup: whoever has the guard did it. Gives back who has it now.
  choose({ coup, but, why } = {}) {
    const { c, S, trade } = this,
      all = this.claimants(but),
      backers = this.#backers(coup);
    if (!all.length) all.push({ p: this.person(this.houses[0], 30 + 20 * this.r()), blood: 0 });
    // What a claimant's house can spend goes first to the guard, and then to whoever is cheapest. Only whoever wins has to pay.
    for (const o of all) {
      let left = this.house(o.p).coin * 0.95;
      o.gifts = {};
      for (const b of [...backers].sort(
        (x, y) => (y.kind === 'guard') - (x.kind === 'guard') || y.weight / y.price - x.weight / x.price,
      )) {
        if (b.house === o.p.house || b.wants.greed < 0.3) continue;
        const n = Math.min(left, b.price);
        if (n < 5) break;
        o.gifts[b.id] = n;
        left -= n;
      }
      o.sum = 0;
      o.with = [];
    }
    for (const b of backers) {
      const best = most(all.map(o => ({ o, ...this.#likes(b, o, o.gifts[b.id] ?? 0) })).map(x => ({ ...x, v: x.v + 0.15 * this.r() })), x => x.v); // prettier-ignore
      best.o.sum += b.weight;
      best.o.with.push({ b, by: best.by });
    }
    all.sort((a, b) => b.sum - a.sum || b.blood - a.blood);
    const [o, second] = all,
      { p } = o,
      h = this.house(p),
      main = most(o.with.filter(w => w.b.id !== p.id && w.b.kind !== 'people'), w => w.b.weight), // prettier-ignore
      child = this.age(p) < AGE;
    let paid = 0;
    for (const { b, by } of o.with) {
      const n = by === 'coin' ? Math.min(h.coin, o.gifts[b.id] ?? 0) : 0;
      if (!n) continue;
      h.coin -= n;
      paid += n;
      if (c.houses[b.house]) c.houses[b.house].coin += n;
      else trade.purses.put(this.seat, n);
      if (b.kind === 'guard') S.sour = 0;
    }
    const post = this.post(p);
    if (post === 'guard') {
      S.commander = null;
      (S.empty ??= {}).commander = trade.day;
    } else if (post) {
      delete c.posts[post];
      c.empty[post] = trade.day;
    }
    const e = this.#note('crowned', { to: undefined, by: this.side, name: p.name, what: 'ruler', house: h.name, maker: main?.b.who ?? undefined, means: main?.b.kind, for: main?.by, paid: Math.round(paid) || undefined, blood: o.blood || undefined, child: child ? Math.max(0, Math.floor(this.age(p))) : undefined, why: why ? [why] : [], sort: p.just > 0.62 ? 'good' : p.just < 0.33 ? 'bad' : 'middling', w: 3 }); // prettier-ignore
    S.ruler = {
      id: p.id,
      name: p.name,
      age: this.age(p),
      bold: p.bold,
      just: p.just,
      greed: p.greed,
      skill: p.skill,
      since: trade.day,
    };
    this.#reign({ means: main?.by === 'coin' ? 'bought' : o.blood ? 'blood' : coup ? 'the guard' : 'chosen', maker: main?.b.who ?? undefined, paid: Math.round(paid) || undefined }); // prettier-ignore
    c.trust = clamp(0.35 + 0.35 * h.trust + 0.15 * o.blood);
    c.behind = c.regent = null;
    if (main && main.b.house && main.b.house !== h.id && main.by !== 'coin')
      c.owed.push({ to: main.b.house, by: h.id, what: 'post', day: Math.floor(trade.day), why: e?.id });
    for (const q of this.houses) q.mood = tidy(q.id === h.id ? 0.7 : q.mood * 0.3 + (o.with.some(w => w.b.house === q.id) ? 0.3 : 0)); // prettier-ignore
    if (child) this.#regency(p, main, e?.id);
    // Whoever very nearly had it does not always go home
    if (second && second.sum > o.sum * 0.6 && second.p.house !== h.id) {
      const H = this.house(second.p);
      this.angers(H, 0.7, e?.id);
      this.#tie(H.id, h.id, -0.4);
      if (second.p.bold > 0.55 && S.men > 30) {
        const n = Math.round(S.men * (0.06 + 0.12 * this.r()));
        S.men -= n;
        S.uproar = Math.min(1, S.uproar + 0.4);
        this.#note('fought over the seat', {
          by: p.name,
          name: second.p.name,
          n,
          why: [e?.id].filter(Boolean),
          w: 2,
        });
      }
    }
    c.late = null;
    this.#clean();
    delete c.sway;
    c.backers = c.backers.filter(b => b.kind !== 'you');
    this.on?.('crowned', p, o, e);
    return p;
  }
  // The ruler is put out. by: who did it; they take the seat themselves, or give it to whoever pays best. Gives back who has it then.
  falls(by, why) {
    const { S, c, trade } = this,
      was = S.ruler,
      R = this.ruler;
    if (!was) return null;
    if (S.yoke && !trade.conquest.struck(this.side, by, why)) return null;
    this.#ends('overthrown', by.name);
    const e = this.#note('overthrown', { by: by.name, name: was.name, why: why ? [why] : [], w: 3 });
    c.late = { id: was.id, name: was.name, house: null, of: [], line: [] };
    if (R) this.angers(this.house(R), 0.9, e?.id);
    S.ruler = null;
    if (c.regent) c.regent = null;
    if (R && this.r() < 0.6) {
      R.you = undefined;
      this.dies(R, 'gone');
    }
    if (R) R.you = undefined;
    const p = this.choose({ coup: true, but: [was.id], why: e?.id });
    S.uproar = 0.8;
    S.sour = 0;
    if (was.you) trade.onFallen?.(this.side, S.ruler, by);
    return p;
  }

  // ---------------------------------------------------------------- those who came from outside and took it (conquest.js)
  // Somebody is not there any more to do what their post asks.
  leaves(k) {
    const { S, c, trade } = this;
    if (k === 'guard') {
      S.commander = null;
      (S.empty ??= {}).commander = trade.day;
    } else {
      delete c.posts[k];
      c.empty[k] = trade.day;
    }
  }
  // p has the seat now, and nobody was asked.
  sits(p, means, why) {
    const { S, c, trade } = this,
      k = this.post(p);
    if (S.ruler && S.ruler.id !== p.id) this.#ends('overthrown', p.name);
    if (k) this.leaves(k);
    S.ruler = { id: p.id, name: p.name, age: this.age(p), bold: p.bold, just: p.just, greed: p.greed, skill: p.skill, since: trade.day }; // prettier-ignore
    this.#reign({ means, e: why });
    c.late = c.regent = c.behind = null;
    this.#clean();
  }
  // A people from the wood is a great house from today on, whatever the others call it; whoever fought for the old ruler is gone, and the others bow or wait.
  // o: { name, coin, chief, others: [as person() wants them], heir: who wears the crown for them, keeps: they leave the posts to those who know how, opened: the house that let them in, why }.
  // Gives back { id, chief }.
  conquered(o) {
    const { S, c } = this,
      was = this.ruler,
      old = was?.house ?? c.late?.house,
      h = { id: 'h' + c.next++, name: o.name, coin: Math.round(o.coin), grain: 0, trust: 0.05, mood: 0.8, ties: {}, why: null }; // prettier-ignore
    if (was?.you) was.you = undefined;
    c.houses[h.id] = h;
    const come = [o.chief, ...o.others].map(({ name, age, i, n, ...q }) => this.person(h, age, { name: name ?? n, ...q, wild: true })), // prettier-ignore
      [chief, ...others] = come;
    for (const q of this.houses) {
      if (q === h) continue;
      const head = this.head(q),
        bows = q.id === o.opened || (q.id !== old && (head?.greed ?? 0) - 0.5 * (head?.just ?? 0) > 0.2);
      if (bows) {
        q.mood = 0.3;
        this.#tie(q.id, h.id, 0.35);
      } else {
        this.angers(q, 0.9, o.why);
        this.#tie(q.id, h.id, -0.5);
      }
      const n = Math.floor(q.coin * (bows ? 0.1 : 0.4));
      q.coin -= n;
      h.coin += n;
    }
    // of the family that ruled nobody is left in the city but whoever is useful. Those who are not grown are taken away by somebody in time
    for (const p of this.folk)
      if (p.house === old && p !== o.heir && !(o.heir && this.kin(p, o.heir) && this.age(p) < GROWN)) {
        const falls = this.age(p) >= GROWN && this.r() < 0.5;
        if (o.heir && p.id !== was?.id && !falls) continue;
        if (falls)
          this.#note('killed with their house', {
            by: chief.name,
            name: p.name,
            w: 1,
            why: o.why ? [o.why] : [],
          });
        this.dies(p, falls ? 'slain' : 'gone');
      }
    for (const k in POSTS) {
      const p = this.holder(k);
      if (p && (k === 'guard' || (!o.keeps && others.length > 1) || this.house(p).mood < -0.5))
        this.leaves(k);
    }
    // the spears first; then whatever those know who were taken once, and were somebody
    const free = [...others],
      take = (k, f) => {
        const p = !this.holder(k) && most(free, f);
        if (!p) return;
        free.splice(free.indexOf(p), 1);
        this.appoint(k, p.id, 'theirs');
        c.grip[k] = 0.3;
      };
    take('guard', p => p.bold - (p.knows ? 1 : 0));
    take('coin', p => p.skill);
    take('ear', p => p.skill);
    if (o.heir) {
      this.sits(o.heir, 'puppet', o.why);
      c.regent = chief.id;
      c.reigns.at(-1).regent = chief.name;
    } else this.sits(chief, 'conquest', o.why);
    c.trust = 0.12;
    c.owed = [];
    c.held = null;
    return { id: h.id, chief: chief.id };
  }
  // They are driven out again: whoever came with them goes, and whoever was born to them here. P: whoever wore the crown for them, and has it now.
  delivered(Y, P, why) {
    const { S, c, trade } = this,
      rules = this.ruler && this.ruler.house !== Y.house && !(c.regent && !P) ? this.ruler : null;
    for (const p of this.folk) if (p.house === Y.house && (p.wild || this.age(p) < GROWN || this.r() < 0.6)) this.dies(p, this.age(p) >= GROWN && this.r() < 0.6 ? 'slain' : 'gone'); // prettier-ignore
    c.regent = null;
    if (c.houses[Y.house]) c.houses[Y.house].mood = -0.8;
    if (P) {
      Object.assign(S.ruler, { bold: P.bold, just: P.just, greed: P.greed, skill: P.skill });
      if (this.age(P) < AGE) this.#regency(P, null, why);
      c.trust = 0.7;
    } else if (!rules) {
      if (this.ruler) this.#ends('overthrown');
      S.ruler = null;
      c.late = null;
      this.choose({ why });
      c.trust = Math.max(c.trust, 0.55);
    }
    for (const h of this.houses) h.mood = tidy(Math.max(h.mood, 0));
    delete S.brews;
    (S.empty ??= {}).ruler = trade.day;
  }

  // ---------------------------------------------------------------- a child on the seat
  #regency(p, main, why) {
    const { c } = this,
      fit = q => q && q !== p && this.age(q) >= GROWN && !q.you && !q.captive,
      kin = this.members(this.house(p)).filter(fit),
      M = this.who(main?.b.id),
      l = [...kin, ...(fit(M) ? [M] : [])],
      q = most(l, q => (q === M ? 0.5 : 0) + 0.5 * q.skill + 0.4 * q.bold + (this.post(q) ? 0.4 : 0) + (p.of.includes(q.id) ? 0.4 : 0)) ?? most(this.folk.filter(fit), q => q.skill); // prettier-ignore
    if (!q) return;
    c.regent = q.id;
    if (c.reigns.length) c.reigns.at(-1).regent = q.name;
    q.took ??= 0;
    this.#note('regent', { by: q.name, name: p.name, n: Math.floor(this.age(p)), kin: this.kin(p, q) ? 1 : undefined, why: why ? [why] : [], w: 3 }); // prettier-ignore
  }
  #ofAge() {
    const { c, S } = this,
      R = this.ruler;
    if (!R) return;
    const q = this.regent;
    if (this.S.yoke) return; // whoever wears it for somebody from the wood does not grow out of that by a birthday (conquest.js)
    if (this.age(R) < AGE) {
      if (!q) return this.#regency(R, null);
      // Year by year, places come free, and it is the regent who fills them
      if (this.r() < (0.9 * q.greed * (0.4 + q.bold)) / YEAR) {
        const k = most(Object.keys(POSTS).filter(k => this.holder(k) && this.holder(k) !== q && this.holder(k).house !== q.house), k => POSTS[k].w + 0.2 * this.r()); // prettier-ignore
        if (k && this.candidates(k).some(p => p.house === q.house || this.tie(p.house, q.house) > 0.2)) this.dismiss(k); // prettier-ignore
      }
      return;
    }
    if (!q) return;
    // Today the ruler is grown up. It is only a day, and what it means depends on who comes.
    c.regent = null;
    const l = this.#sides(R, q),
      strong = l.b / (l.a + l.b || 1),
      o = { by: q.name, name: R.name, w: 3 };
    Object.assign(S.ruler, { bold: R.bold, just: R.just, greed: R.greed, skill: R.skill });
    if (q.just > 0.6 || strong < 0.35) return void this.#note('gave it back', o);
    if (R.bold < 0.5) {
      // Nothing is said. The papers go on being brought to the same door
      this.#note('kept the seals', { ...o, w: 2 });
      if (!this.post(q)) {
        if (this.holder('ear')) this.dismiss('ear');
        this.appoint('ear', q.id, 'able');
      }
      const k = this.post(q);
      c.grip[k] = Math.max(c.grip[k], 0.8);
      c.behind = { id: q.id, since: tidy(this.trade.day), seen: 0.4 };
      return;
    }
    const e = this.#note('would be ruler', {
      ...o,
      with: l.with.slice(0, 3),
      won: l.a > l.b ? 1 : undefined,
    });
    S.uproar = Math.min(1, S.uproar + 0.4);
    if (l.a > l.b) {
      const h = this.house(q);
      this.dies(q, 'banished');
      this.angers(h, 0.7, e?.id);
      c.trust = clamp(c.trust + 0.2);
    } else this.falls(q, e?.id);
  }
  #moods() {
    const { c, N, S } = this,
      w = this.will('coin'),
      R = S.ruler;
    c.trust = tidy(clamp(c.trust + ((R ? 0.62 + 0.3 * (this.will()?.just ?? 0.5) - 0.45 * w.greed - 0.7 * N.hunger - 0.25 * S.weary : 0.3) - c.trust) * 0.015)); // prettier-ignore
    for (const h of this.houses) {
      h.mood = tidy(h.mood * 0.9985);
      const p = this.holder('grain');
      h.trust = tidy(clamp(h.trust + (0.3 + (p?.house === h.id ? 0.25 * p.just - 0.6 * N.hunger : 0) - h.trust) * 0.006)); // prettier-ignore
      for (const k in h.ties) if (Math.abs((h.ties[k] = tidy(h.ties[k] * 0.9985))) < 0.02) delete h.ties[k];
    }
    // What nobody kept their word about
    for (const o of [...c.owed])
      if (this.trade.day - o.day > 1.5 * YEAR) {
        c.owed.splice(c.owed.indexOf(o), 1);
        const h = c.houses[o.to];
        if (h && this.ruler?.house === o.by) {
          const e = this.#note('word broken', { by: R?.name, name: h.name, why: o.why ? [o.why] : [], w: 1 });
          this.angers(h, 0.5, e?.id);
        }
      }
  }

  // ---------------------------------------------------------------- whoever is playing
  // What they have found out about somebody, and how well each of them thinks of the traveller: { likes: { person: 0..1 }, knows: [person] }
  get yours() {
    return (this.c.yours ??= { likes: {}, knows: [] });
  }
  pleases(p, by) {
    const { likes } = this.yours;
    return (likes[p.id] = tidy(clamp((likes[p.id] ?? 0) + by, -1, 1)));
  }
  // The seat is empty, and one of those who have a say is paid to say a name.
  sways(p, claimant) {
    (this.c.sway ??= {})[p.id] = claimant.id;
  }
  // Whom one of those with a post would like to see on the empty seat, before anybody has come to see them.
  leaning(p) {
    const b = this.#backers().find(b => b.id === p.id);
    return b ? (most(this.claimants(), o => this.#likes(b, o, 0).v)?.p ?? null) : null;
  }
  binds(a, b, by) {
    this.#tie(a, b, by);
  }
  // They come to rule: a relative of whoever ruled before, whose people they keep.
  enthrone(who) {
    const { c, S, trade } = this,
      old = this.ruler,
      h = this.house(old) ?? this.houses[0];
    if (old) this.dies(old, 'gone');
    const p = this.person(h, who.age ?? 34, { skill: 0.5, ...who, you: true });
    S.ruler = { id: p.id, you: true };
    this.#reign({ means: 'blood' });
    c.late = null;
    c.regent = c.behind = null;
    c.trust = 0.5;
    this.#clean();
    h.mood = 0.7;
    return p.id;
  }
}
