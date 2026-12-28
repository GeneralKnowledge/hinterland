// Who goes with whom, and what that adds up to. People gather round somebody for many reasons: they were fed when they had nothing, they are fond of them,
// they believe what they say, they were paid. One sum decides it for everybody, whether it is a baker who never sends a beggar away, a preacher or the
// traveller. What it adds up to is a hold on people: it counts when somebody asks for a place that is another's, at the head of a faith or of a village.
// Coin buys a hold too, until it gets about. And where whoever speaks for a place believes what most there believe, that belief rules it.
// The same three things (how many, with what money, with what hold) are what a city would ask of any group: `standing`. Only after begin().
import { now } from '../record/form.js';

const YEAR = 96,
  COMES = 0.7, // from so much on somebody goes with somebody
  GOES = 0.42; // and below this no longer
const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1),
  sum = o => Object.values(o).reduce((a, v) => a + v, 0),
  part = v => Math.round(v * 100) / 100;

export class Company {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get s() {
    return this.L.rest.company;
  }
  get on() {
    return !!this.L.rest?.company;
  }
  begin() {
    // with: who goes with whom, { who, since }. bought: who was paid, { by, until, belief, e }. rule: which belief rules a place.
    this.L.rest.company ??= { with: {}, bought: {}, deals: [], rule: {}, tried: {} };
  }
  chance(of = 'company') {
    return this.L.chance(of);
  }
  // Whom somebody goes with, if anybody.
  of(p) {
    return (this.on && this.s.with[p]?.who) || null;
  }
  // Those who go with somebody, the longest first.
  with(who) {
    return this.on ? Object.keys(this.s.with).filter(p => this.s.with[p].who === who && this.b.is(p) && this.L.home(p)).sort((p, q) => this.s.with[p].since - this.s.with[q].since || id(p, q)) : []; // prettier-ignore
  }
  group(who) {
    return this.on ? (this.b.w.groups.find(g => g.kind === 'company' && g.end === null && g.more.head === who) ?? null) : null; // prettier-ignore
  }
  bought(p, by) {
    const x = this.on && this.s.bought[p];
    return !!x && x.by === by && x.until > this.b.day;
  }

  // ---- what draws somebody to somebody, and what holds them back
  draws(p, who) {
    const { L, b } = this,
      h = L.home(p),
      x = this.leads(who),
      poor = L.poor.is(p),
      kids = L.kin.children(p).some(q => b.is(q) && L.home(q) !== h && L.age(q) < 14),
      tied =
        now(b.get(p).wed) || L.job(p) || (!poor && L.kin.children(p).some(q => b.is(q) && L.age(q) < 14));
    return {
      fed: part(Math.min(0.65, 0.09 * L.poor.fed(p, who))),
      tie: part(0.45 * L.feel(p, who)),
      trust: part(0.3 * (L.trust(p, who) - 0.45)),
      low: L.poor.low(p),
      young: L.age(p) < 14 ? 0.08 : 0,
      faith: x ? part(0.4 * L.faith.mind(x, p)) : 0,
      others: Math.min(0.12, 0.04 * this.with(who).filter(q => q !== p).length),
      nothing: poor && this.of(p) === who && L.poor.fed(p, who) < 0.8 ? -0.3 : 0, // it was the bread, and there is none any more
      home: poor ? 0 : tied ? -0.8 : -0.3, // whoever has a house and work leaves them for very little else
      kids: kids ? -0.1 : 0,
      hungry: this.of(p) === who ? -part(0.06 * Math.max(0, (L.rest.hungry[h] ?? 0) - 3)) : 0, // nobody follows on an empty stomach for long
    };
  }
  // What somebody would say to: come with me. { comes, why: what spoke most against it }
  asks(p, who = this.L.you) {
    const l = this.draws(p, who),
      other = this.of(p),
      v = sum(l) - (other && other !== who ? 0.15 : 0);
    if (this.L.age(p) < 7) return { comes: false, why: 'young' };
    if (v >= COMES - 0.1) {
      this.#joins(p, who);
      return { comes: true, why: 'fed' };
    }
    return { comes: false, why: other ? 'other' : l.home ? 'home' : l.fed ? 'soon' : 'hungry' };
  }
  #joins(p, who) {
    const { b, L, s } = this;
    if (this.of(p) === who) return;
    s.with[p] = { who, since: b.day };
    const e = b.tell('goeswith', { by: p, to: who, place: b.place(p), w: 1, more: { because: Object.fromEntries(Object.entries(this.draws(p, who)).filter(o => o[1])) } }); // prettier-ignore
    L.hear(p, e);
    if (who !== L.rest.you) L.hear(who, e);
    L.sees(e, [p, who], 0.7);
    // Small children go where their mother goes.
    this.#names(who, e);
  }
  leaves(p, why = null) {
    const { s, b } = this,
      who = this.of(p);
    delete s.with[p];
    const g = who && this.group(who);
    if (g) b.leave(g.id, 'members', p, why);
  }
  // Three are a crowd, and a crowd is called something.
  #names(who, why) {
    const { b, L } = this,
      l = this.with(who);
    let g = this.group(who);
    if (!g && l.length >= 3) {
      const you = who === L.rest.you,
        name = you ? 'the Stranger' : b.get(who).name,
        poor = l.filter(p => L.poor.is(p)).length,
        young = l.filter(p => L.age(p) < 14).length,
        taken = b.w.groups.map(o => o.name),
        names = [young * 2 > l.length ? `${name}’s Orphans` : poor * 2 > l.length ? `${name}’s Beggars` : `${name}’s Company`, `${name}’s Crowd`, `${name}’s Lot`]; // prettier-ignore
      g = b.add('groups', { kind: 'company', name: names.find(n => !taken.includes(n)) ?? names[0], place: b.place(l[0]), since: b.day, more: { head: who } }); // prettier-ignore
      const e = b.tell('gathered', { by: who, who: l, place: g.place, what: g.id, n: l.length, why: [why], w: 2 }); // prettier-ignore
      g.why = e;
      for (const q of L.grown()) if (b.place(q) === g.place) L.hear(q, e, { sure: 0.9 });
    }
    if (g) for (const p of l) b.join(g.id, 'members', p, why);
  }

  step() {
    if (!this.on) return;
    const { b, L, s } = this,
      { you } = L.rest;
    for (const p in s.with) {
      const { who } = s.with[p];
      if (!b.is(p) || !L.home(p) || !(who === you || (b.is(who) && L.home(who)))) this.leaves(p);
      else if ((b.day + +p.slice(1)) % 2 === 0 && sum(this.draws(p, who)) < GOES) {
        const e = b.tell('wentaway', { by: p, to: who, place: b.place(p), w: 1 });
        L.hear(p, e);
        L.shift(p, who, -0.05, e);
        this.leaves(p, e);
      }
    }
    for (const g of b.w.groups)
      if (g.kind === 'company' && g.end === null && this.with(g.more.head).length < 2) b.end(g.id, null);
    // Who might go with somebody now: those who have nothing, and those who live for what somebody says.
    const maybe = new Map();
    for (const k in L.poor.on ? L.poor.s.fed : {}) {
      const [p, q] = k.split(' ');
      if (L.poor.s.fed[k] > 2 && L.poor.is(p)) maybe.set(p, [...(maybe.get(p) ?? []), q]);
    }
    if (L.faith.on)
      for (const x of L.faith.beliefs)
        for (const p in x.minds) if (x.minds[p] > 0.6 && b.is(p) && L.home(p) && L.faith.head(x) !== p) maybe.set(p, [...(maybe.get(p) ?? []), L.faith.head(x)]); // prettier-ignore
    for (const [p, l] of maybe) {
      if (this.of(p) || L.age(p) < 7 || L.apart(p) || this.chance() > 0.25) continue;
      const q = l.filter(o => o === you || (b.is(o) && b.place(o) === b.place(p) && L.home(o) !== L.home(p))).map(o => [o, sum(this.draws(p, o))]).sort((x, y) => y[1] - x[1])[0]; // prettier-ignore
      if (q?.[1] >= COMES) this.#joins(p, q[0]);
    }
    this.#feeds();
    this.#slips();
    if (b.day % 8 === 4 && L.faith.on) {
      for (const x of L.faith.beliefs) this.#schemes(x);
      this.#rules();
      this.#offerings();
    }
  }
  // Whoever has people about them shares what there is, as far as they can and as far as they are like that.
  #feeds() {
    const { L, b, s } = this;
    for (const p in s.with) {
      const { who } = s.with[p],
        h = L.home(p);
      if (who === L.rest.you || L.meals(h) >= L.mouths(h) * 2 || b.place(who) !== b.place(p)) continue;
      const g = L.home(who),
        what = ['bread', 'flour', 'grain', 'meat'].find(k => L.has(g, k) >= 6);
      if (g === h || !what || L.lasts(g) < 4 || this.chance() > 0.3 + 0.6 * L.temper(who).kind) continue;
      const n = Math.ceil(L.mouths(h) * 2);
      if (L.has(g, what) < n) continue;
      b.take(g, h, what, n);
      L.poor.thanks(p, who, n);
    }
  }

  // ---- a hold on people
  // The belief somebody speaks for, if any.
  leads(who) {
    const { faith } = this.L;
    if (!faith.on || !who) return null;
    return faith.beliefs.find(x => faith.head(x) === who && (!faith.yours(who) || !x.left)) ?? null;
  }
  // How far q would go along with p for what p is to them, beside being fond of them, 0 to about 0.8.
  hold(q, p) {
    if (!this.on || q === p) return 0;
    const x = this.leads(p);
    return part((x ? 0.35 * this.L.faith.mind(x, q) : 0) + (this.of(q) === p ? 0.4 : 0) + Math.min(0.12, 0.02 * this.L.poor.fed(q, p)) + (this.bought(q, p) ? 0.35 : 0)); // prettier-ignore
  }
  // What it adds to somebody's wish to lead the place: people outside their own house who would go along with them.
  weight(p) {
    if (!this.on) return 0;
    const { L, b } = this;
    return part(Math.min(0.9, L.grown().filter(q => b.place(q) === b.place(p) && L.home(q) !== L.home(p)).reduce((a, q) => a + 0.5 * this.hold(q, p), 0))); // prettier-ignore
  }
  // What a belief amounts to where it is at home: { n, share (of the grown people there), coin (given to it in all), hold (of whoever leads it, 0 to 1), rules }.
  standing(x) {
    const { L, b } = this,
      { faith } = L,
      place = faith.whereof(x),
      here = L.grown().filter(q => b.place(q) === place),
      l = faith.believers(x, 0.2).filter(q => b.place(q) === place),
      head = faith.head(x);
    return {
      place,
      n: l.length,
      share: part(l.length / Math.max(1, here.length)),
      coin: x.coin ?? 0,
      hold: part(l.reduce((a, q) => a + cap(L.feel(q, head) + this.hold(q, head), 0, 1), 0) / Math.max(1, l.length)), // prettier-ignore
      rules: this.s.rule[place]?.belief === x.id,
    };
  }

  // ---- coin in somebody's hand
  // What it would cost to have q say yes, or null: they cannot be had.
  price(q, by) {
    const { L } = this,
      t = L.temper(q);
    if (L.age(q) < 14 || (t.dutiful > 0.62 && t.greedy < 0.7) || L.feel(q, by) < -0.5) return null;
    const rich = Math.min(30, L.has(L.home(q), 'coin') / 25);
    return Math.max(2, Math.round((L.poor.is(q) ? 2 : 6) + 16 * t.dutiful + 10 * (1 - t.greedy) + rich - 10 * L.feel(q, by) + (L.job(q) ? 10 : 0))); // prettier-ignore
  }
  // by gives q coin for siding with them. x: the belief it is about. { took, why: 'honest', 'little' }.
  pays(q, n, by = this.L.you, x = null) {
    const { L, b, s } = this,
      cost = this.price(q, by);
    if (cost !== null && n < cost) {
      L.shift(q, by, -0.02);
      return { took: false, why: 'little' };
    }
    const took = cost !== null,
      e = b.tell('bribed', { by, to: q, what: 'coin', n, place: b.place(q), w: 2, more: { belief: x?.id ?? null, took } }); // prettier-ignore
    if (by !== L.rest.you) L.hear(by, e);
    s.deals.push({ e, by, to: q, belief: x?.id ?? null, day: b.day, out: [] });
    if (!took) {
      // Whoever cannot be bought says so, and to everybody.
      L.hear(q, e);
      for (const o of L.grown()) if (o !== q && b.place(o) === b.place(q) && this.chance('seen') < 0.35) L.hear(o, e, { how: 'told', from: q, sure: 0.8 }); // prettier-ignore
      return { took, why: 'honest' };
    }
    if (by === L.rest.you) L.brings(L.home(q), 'coin', n);
    else b.take(L.home(by), L.home(q), 'coin', n);
    b.learn(q, e); // they know what it was, and do not hold it against anybody
    L.hear(q, e);
    L.shift(q, by, 0.2);
    L.sees(e, [q, by], 0.12);
    s.bought[q] = { by, until: b.day + 48, belief: x?.id ?? null, e };
    if (x) {
      if (L.faith.mind(x, q) < 0.25) x.minds[q] = 0.25; // they do as if
      const g = L.faith.group(x);
      if (g?.more.forbidden && L.job(q)?.what === 'leader') this.#lifts(g, q, by, e);
    }
    return { took, why: null };
  }
  #lifts(g, q, by, why) {
    const { b, L } = this,
      e = b.tell('lifted', { by: q, to: by, place: b.place(q), what: g.id, why: [g.more.forbidden, why], w: 2 }); // prettier-ignore
    g.more.forbidden = null;
    for (const o of L.grown()) if (b.place(o) === b.place(q)) L.hear(o, e, { sure: 0.95 });
  }
  // Sooner or later somebody says a word too many, and whoever believed for nothing hears what others were paid.
  #slips() {
    const { b, L, s } = this,
      { faith } = L;
    for (const d of s.deals) {
      if (
        b.is(d.to) &&
        L.home(d.to) &&
        b.knows(d.to, d.e) &&
        this.chance('slips') < 0.012 * (0.4 + L.temper(d.to).open)
      ) {
        // prettier-ignore
        const l = L.grown().filter(q => q !== d.to && q !== d.by && b.place(q) === b.place(d.to) && !b.knows(q, d.e) && L.feel(d.to, q) > 0.1), // prettier-ignore
          q = l[Math.floor(this.chance('slips') * l.length)];
        if (q) L.hear(q, d.e, { how: 'told', from: d.to, sure: 0.8 });
      }
      const x = faith.on && d.belief && faith.belief(d.belief);
      if (!x) continue;
      for (const q of faith.believers(x)) {
        if (q === d.to || q === d.by || d.out.includes(q) || !b.knows(q, d.e)) continue;
        d.out.push(q);
        x.minds[q] = part(x.minds[q] * 0.7);
      }
    }
    s.deals = s.deals.filter(d => b.day - d.day < 1.5 * YEAR);
    for (const p in s.bought)
      if (s.bought[p].until <= b.day || !b.is(p)) {
        // Whoever was only paid stops when nobody pays. Some have come to believe it by then.
        const x = s.bought[p].belief && faith.belief(s.bought[p].belief);
        if (x && x.minds[p] <= 0.3) delete x.minds[p];
        delete s.bought[p];
      }
  }
  // Has q heard that p buys people?
  sham(q, p) {
    return this.on && this.s.deals.some(d => d.by === p && d.to !== q && this.b.knows(q, d.e));
  }

  // ---- taking over what somebody else has built up
  // How q would choose between the two who want to lead it.
  #voice(q, p, x, head) {
    const { L } = this;
    return L.feel(q, p) + 0.6 * (L.trust(q, p) - 0.45) + (this.of(q) === p ? 0.4 : 0) + Math.min(0.15, 0.02 * L.poor.fed(q, p)) + (this.bought(q, p) ? 0.5 : 0) + (p === head ? 0.1 + 0.25 * L.faith.mind(x, q) : 0.15 * ((L.faith.yours(p) ? 0.6 : L.temper(p).bold) - 0.3)) + 0.06 * cap(L.omens.seer(p, L.b.place(q)), -1, 3); // prettier-ignore
  }
  count(x, p) {
    const { L } = this,
      head = L.faith.head(x),
      l = L.faith.believers(x, 0.1).filter(q => q !== p && q !== head);
    return { head, l, pro: l.filter(q => this.#voice(q, p, x, head) > this.#voice(q, head, x, head)) };
  }
  // p stands up among them and says that it should be they who lead. { won, n, of }, or null: not now.
  challenges(x, p) {
    const { L, b, s } = this,
      { faith } = L,
      { head, l, pro } = this.count(x, p),
      key = p + ' ' + x.id;
    if (head === p || l.length < 2 || b.day - (s.tried[key] ?? -999) < 24) return null;
    s.tried[key] = b.day;
    const won = pro.length * 2 > l.length,
      g = faith.group(x),
      place = faith.whereof(x),
      e = b.tell('ousted', { by: p, to: head, place, what: g?.id ?? null, n: pro.length, why: [x.why], w: 3, more: { belief: x.id, of: l.length, won } }); // prettier-ignore
    for (const q of L.grown()) if (b.place(q) === place) L.hear(q, e, { sure: 0.95 });
    const real = b.is(head) && L.home(head); // the traveller may be the one who is put out
    for (const q of l) {
      const yes = pro.includes(q);
      if (p !== L.rest.you) L.shift(p, q, yes ? 0.08 : -0.12, e);
      if (real) L.shift(head, q, yes ? -0.2 : 0.08, e);
    }
    if (real) L.shift(head, p, won ? -0.7 : -0.5, e, -0.4);
    if (p !== L.rest.you) L.shift(p, head, -0.2, e, -0.1);
    if (won) {
      faith.passes(x, p, head, e);
      if (faith.yours(p)) x.minds[p] = 1;
    } else {
      for (const q of l) if (!pro.includes(q)) L.shift(q, p, -0.2, e, -0.15);
      faith.puts(x, p, e); // out
    }
    return { won, n: pro.length, of: l.length };
  }
  // Some want what another has: to lead it, or to be left alone by whoever forbids it, and some of those have coin and few scruples.
  #schemes(x) {
    const { L, b } = this,
      { faith } = L,
      g = faith.group(x),
      head = faith.head(x);
    if (!g) return;
    const sly = p => L.temper(p).dutiful < 0.45 && L.temper(p).greedy + L.temper(p).bold > 0.9,
      purse = p => L.has(L.home(p), 'coin') - 30,
      lead = g.more.forbidden && L.posts().find(o => o.what === 'leader' && o.of === faith.whereof(x)),
      judge = lead && now(lead.held);
    if (
      judge &&
      b.day - (this.s.tried['pays ' + head] ?? -999) >= 48 &&
      b.is(head) &&
      L.home(head) &&
      sly(head) &&
      judge !== head &&
      this.chance('schemes') < 0.3
    ) {
      this.s.tried['pays ' + head] = b.day;
      const n = this.price(judge, head) ?? 20;
      if (purse(head) > n) this.pays(judge, n, head, x);
    }
    for (const p of faith.believers(x, 0.3)) {
      if (p === head || L.age(p) < 18 || !b.is(p) || L.faith.s.road[p]) continue;
      const t = L.temper(p);
      if (0.6 * t.bold + 0.5 * t.greedy - 0.5 * Math.max(0, L.feel(p, head)) < 0.45 || this.chance('schemes') > 0.12) continue; // prettier-ignore
      const { l, pro } = this.count(x, p),
        short = Math.floor(l.length / 2) + 1 - pro.length;
      if (short > 2 || l.length < 3) continue;
      if (short > 1 || (short === 1 && this.chance('schemes') > 0.3 * t.bold)) {
        // A few are missing. Whoever has no scruples helps it along, and asks another day.
        if (!sly(p) || b.day - (this.s.tried['pays ' + p] ?? -999) < 48) continue;
        this.s.tried['pays ' + p] = b.day;
        const q = l.filter(o => !pro.includes(o)).map(o => [o, this.price(o, p)]).filter(o => o[1] !== null && o[1] < purse(p)).sort((y, z) => y[1] - z[1] || id(y[0], z[0]))[0]; // prettier-ignore
        if (q) this.pays(q[0], q[1], p, x);
        continue;
      }
      this.challenges(x, p);
      return;
    }
  }

  // ---- where a belief rules
  rule(place) {
    const r = this.on && this.s.rule[place];
    return r ? this.L.faith.belief(r.belief) : null;
  }
  // A day on which nobody there works, because it is done today.
  holy(place) {
    const x = this.rule(place);
    return !!x && x.last === this.b.day - 1 && x.where === place;
  }
  #rules() {
    const { L, b, s } = this,
      { faith } = L;
    for (const place of [L.at.town, L.at.village]) {
      const o = L.posts().find(q => q.what === 'leader' && q.of === place),
        lead = o && now(o.held),
        is = this.rule(place),
        here = L.grown().filter(p => b.place(p) === place),
        share = x => here.filter(p => faith.mind(x, p) > 0.2).length / Math.max(1, here.length);
      if (s.rule[place]) {
        if (is && faith.group(is) && lead && faith.mind(is, lead) > 0.25 && share(is) > 0.3) continue;
        const e = b.tell('unruled', { by: lead, place, what: is && is.group, why: [s.rule[place].e], w: 3 });
        for (const p of here) L.hear(p, e);
        delete s.rule[place];
        continue;
      }
      if (!lead) continue;
      const x = faith.beliefs.filter(y => faith.group(y) && b.day - faith.group(y).since > YEAR && !faith.group(y).more.wild && !this.bought(lead, faith.head(y)) && faith.mind(y, lead) > 0.6 && (y.rite.rules.length || y.rite.gift) && share(y) >= 0.65 && this.standing(y).hold > 0.65).sort((y, z) => share(z) - share(y))[0]; // prettier-ignore
      if (!x) continue;
      const g = faith.group(x),
        e = b.tell('ruled', { by: lead, to: faith.head(x), place, what: g.id, n: Math.round(share(x) * here.length), why: [g.why], w: 3, more: { of: here.length } }); // prettier-ignore
      s.rule[place] = { belief: x.id, e, since: b.day };
      g.more.forbidden = null;
      for (const p of here) L.hear(p, e);
      for (const p of L.grown()) if (b.place(p) === place && faith.mind(x, p) < 0.05) L.shift(p, lead, -0.12 * L.temper(p).bold, e); // prettier-ignore
    }
  }
  // Who believes gives. Where it rules, the others give too, and do not like it.
  #offerings() {
    const { L, b, s } = this,
      { faith } = L;
    for (const x of faith.beliefs) {
      const g = faith.group(x),
        head = g && faith.head(x);
      if (!g || g.more.wild || !(faith.yours(head) || (b.is(head) && L.home(head)))) continue;
      const place = faith.whereof(x),
        rules = s.rule[place]?.belief === x.id,
        to = faith.yours(head) ? head : L.home(head);
      for (const h of L.sway.houses(place)) {
        if (h === to || L.has(h, 'coin') < 50) continue;
        const p = L.head(h),
          c = Math.max(...b.members(h).map(q => faith.mind(x, q)));
        if (c < 0.4 && !rules) continue;
        b.take(h, to, 'coin', 1);
        x.coin = (x.coin ?? 0) + 1;
        if (c < 0.05) L.shift(p, head, -0.03);
      }
    }
  }
  // What has been collected for the traveller, once they fetch it.
  collects() {
    const { L } = this,
      n = L.rest.you ? L.has(L.rest.you, 'coin') : 0;
    if (n) L.leaves(L.rest.you, 'coin', n);
    return n;
  }
}
