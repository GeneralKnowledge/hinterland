// When those from the wood come for the crown. None of it is ever bound to happen, and no step leads to the next by itself: a band that lives by force and has somebody
// worth following may call the others; the others may come; the king's child may be out riding on the wrong day, and the king may pay, or sit there, or ride after it himself and
// fall. A city whose soldiers are dead in somebody else's war, and whose people would sooner have anybody than whoever rules them, can be taken. Most hordes eat each other's bread
// for a month and go home.
//   If they do take it, they have it: their chief sits on the seat, or has the king's own child sit there and stands behind it, if anybody in that horde understands what a seat is for
// (learning.js). They know only one way for people to live together, which is theirs; so that is what the city has to learn, one custom after another. Nobody here has written down
// which: it is whatever that band has come to do about theft, the dead, strangers and who eats first (folkways.js ASKS), and no two lands get the same law.
//   It ends, as all of it does: somebody stronger knocks the chief down, the child grows up, the people have had enough, another city comes. Or nothing happens for so long that they are
// a family like any other, with odd table manners; and what the city has come to like of it stays.
//
// Part of base/trade.js. Plain data:
//   s.horde  { id: the band, name, chief: { i, n, bold, just, greed, skill }, since, side: whom they are after, men: [{ i, n, tier, hp, of: band, from, gang }] all who came and are not of that
//            band, food, lean, asked: { id: 1 }, out: the party, when they are on the way, heir: the one they have, e, met: how many armies they have beaten, answers: when the city last did something }
//   s.sides[id].yoke  { band, name, chief (c.folk), house (c.houses), puppet: who wears the crown for them, since, men: how many of the soldiers are theirs, dread: 0..1, soft: 0..1 how far they have
//            become like those they rule, laws: [{ q, is, of, did, says, since, e }], waits: [the same, to come], ways, lore, odd, sign, skins, night, tribute, e }
//   s.sides[id].yokes [{ name, from, to, how, left: [laws that stayed], e }]  those that are over
//   on a person of a court (c.folk): captive: { by: band, since, bond }, and after it, raised: { by: what they are called, years }
// Chance comes from the stream 'conquest'.
import { YEAR } from './world.js';
import { QUESTIONS, says } from './folkways.js';
import { gathers } from './bands.js';
import { because } from './ledger.js';

const { min, max, floor, round, hypot } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  tidy = v => round(v * 1000) / 1000,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  MOST = 140, // in one horde
  AGAIN = 2 * YEAR, // days after one
  FEW = 14, // fewer are no horde
  GATHER = 12, // days at least
  LONG = 46, // and at most
  PACE = 30,
  GROWN = 18,
  // What a custom does to a city, for the few of them that do more to it than to be odd. trust, dread: at once; bread: what is shared out a day; tribute: what part more is taken from the country.
  DOES = {
    have: { chief: { tribute: 0.05, trust: -0.05 }, most: { tribute: 0.05, trust: -0.04 }, fought: { dread: 0.1, trust: -0.05 }, all: { bread: 1, trust: 0.1 }, count: { bread: 0.7, trust: 0.08 }, gives: { bread: 1, trust: 0.12 }, own: {}, drowned: { trust: -0.06 }, lowest: { trust: 0.04 } }, // prettier-ignore
    wrong: { maims: { dread: 0.3, trust: -0.08 }, kills: { dread: 0.4, trust: -0.1 }, all: { dread: 0.1 }, kept: { dread: 0.15, trust: -0.05 }, fed: { trust: 0.08 }, laughs: { trust: 0.05 }, leader: { trust: 0.14 }, swaps: { trust: 0.05 } }, // prettier-ignore
    strangers: {
      kills: { shut: 1 },
      robs: { shut: 0.7 },
      keeps: { shut: 0.8, dread: 0.1 },
      hides: { shut: 0.4 },
      feeds: { trust: 0.05 },
      toll: { toll: 1 },
    },
    work: {
      kept: { binds: 0.25, trust: -0.08 },
      chief: { trust: 0.1 },
      loser: { trust: -0.02 },
      wrongs: { dread: 0.05 },
    },
    dead: { trees: { trust: -0.05 }, works: { trust: -0.1, dread: 0.1 }, never: { trust: -0.04 }, seat: {} },
    table: { first: { trust: -0.03 }, last: { trust: 0.08 } },
  };

export class Conquest {
  constructor(trade) {
    this.trade = trade;
    // what somebody is still waiting for keeps the deed it began with
    trade.ledger?.waits?.('conquest', () => [this.horde?.e, ...trade.sides.flatMap(id => [this.yoke(id)?.e, ...(this.yoke(id)?.laws ?? []).map(l => l.e)])].filter(e => e != null)); // prettier-ignore
  }
  r() {
    return this.trade.r('conquest');
  }
  one(l) {
    return l[floor(this.r() * l.length)];
  }
  get horde() {
    return this.trade.s.horde ?? null;
  }
  get band() {
    return this.horde && this.trade.bands.of(this.horde.id);
  }
  get day() {
    return this.trade.day;
  }
  yoke(side) {
    return this.trade.s.sides?.[side]?.yoke ?? null;
  }
  // Whether they gather in the city tonight, as they did in the wood.
  gathers(side, day = this.day) {
    const Y = this.yoke(side);
    return !!Y?.night && gathers({ night: Y.night }, this.trade.bands.sky(day));
  }
  #note(kind, at, o) {
    return this.trade.note(kind, at, { w: 1, ...o });
  }
  seat(side) {
    return this.trade.node[this.trade.set.sides[side].seat];
  }

  // ---------------------------------------------------------------- once a day
  dawn() {
    const { bands, sides } = this.trade;
    if (!bands) return;
    this.#strays();
    if (this.horde) this.#gathers();
    else for (const b of bands.list) if (this.#rises(b)) break;
    for (const id of sides) {
      this.#captives(id);
      if (this.yoke(id)) this.#rules(id);
    }
  }
  // Whoever went with a horde that is no more is back by their own fire.
  #strays() {
    const H = this.horde,
      with_ = new Set([...(H?.men ?? []), ...((H?.out && this.trade.party(H.out)?.men) || [])].map(m => m.i));
    for (const b of this.trade.bands.list) for (const m of b.men) if (m.out === 'horde' && !with_.has(m.i) && b.id !== H?.id) delete m.out; // prettier-ignore
  }

  // ---------------------------------------------------------------- how one begins
  // What makes somebody in the wood think of it: that they live by force, that it has always gone well, that they can do what others cannot, that somebody has wronged them; and
  // that there is a city whose walls nobody stands on any more.
  ambition(b) {
    const F = b.folk,
      a = F?.admire,
      { bands } = this.trade;
    if (!a || b.men.length < 6 || b.first || b.wet || b.holds || b.raid || b.away || b.in || b.ways.gives || a.mercy > 0.35 || b.men.some(m => m.out) || bands.held(b)) return 0; // prettier-ignore
    const lore = Object.keys(b.lore ?? {}).filter(k => bands.learning.can(b, k)).length,
      weak = this.#weak();
    return (
      0.6 * a.force -
      0.2 * a.mercy +
      0.1 * a.show +
      0.2 * +['strongest', 'did', 'most'].includes(F.says.lead?.is) +
      0.15 * +(b.ways.ate > 0) +
      0.15 * +(b.ways.cruel > 0) +
      0.1 * +!!b.raided +
      0.12 * min(3, lore) +
      (weak.men < 25 ? 0.35 : weak.men < 50 ? 0.2 : 0)
    );
  }
  #weak() {
    const { s, sides } = this.trade;
    return sides.filter(id => !s.sides[id].yoke).map(id => ({ id, men: s.sides[id].men * (1 - 0.5 * s.sides[id].uproar) })).reduce((a, b) => (b.men < a.men ? b : a), { id: null, men: 1e3 }); // prettier-ignore
  }
  #rises(b) {
    const v = this.ambition(b);
    // nobody comes for the second time while everybody still remembers how the first ended
    if (v < 0.6 || this.day < (this.trade.s.hordes ?? -999) + AGAIN || this.r() > 0.0018 * (v - 0.4))
      return false;
    return !!this.calls(b);
  }
  // b calls the others together.
  calls(b, side = this.#weak().id) {
    if (!side) return null;
    const { trade } = this,
      a = b.folk.admire,
      m = b.men[0],
      k = (v, by) => tidy(clamp(v + by * (this.r() - 0.5)));
    trade.s.horde = {
      id: b.id,
      name: b.name,
      chief: { i: m.i, n: m.n, bold: k(0.72 + 0.2 * a.force, 0.3), just: k(0.35 + 0.3 * a.mercy + 0.2 * a.order, 0.4), greed: k(0.5 + 0.3 * a.show - 0.2 * a.mercy, 0.4), skill: k(0.5 + 0.2 * a.cunning + 0.1 * a.craft, 0.5) }, // prettier-ignore
      since: floor(this.day),
      side,
      men: [],
      food: b.food,
      lean: 0,
      asked: {},
      out: null,
      heir: null,
      met: 0,
    };
    b.horde = true;
    const e = this.#note('called the others', b, { by: b.id, to: side, name: m.n, soul: m.i, n: b.men.length, w: 2, why: because(b.ways.because.cruel ?? b.ways.because.ate ?? b.ways.because.lore) }); // prettier-ignore
    trade.s.horde.e = e?.id;
    trade.bands.onChange(b, 'horde');
    return trade.s.horde;
  }
  // All of them: those of the band, and those who came.
  all(H = this.horde) {
    return [...(this.trade.bands.of(H.id)?.men ?? []).filter(m => !m.out || m.out === 'horde'), ...H.men];
  }
  #tier(b) {
    return this.trade.bands.learning.can(b, 'smith') ? 3 : 2;
  }
  #gathers() {
    const H = this.horde,
      b = this.band,
      { trade } = this,
      { s, bands } = trade,
      days = this.day - H.since;
    if (!b || !b.men.length) return this.over('scattered');
    if (H.out) {
      // on the way; if nothing is to be found of them any more, that was all of it
      if (!trade.party(H.out)) this.over('broke');
      return;
    }
    // those who hear of it
    for (const o of bands.list) {
      if (o === b || H.asked[o.id] || this.r() > 0.16) continue;
      H.asked[o.id] = 1;
      const a = o.folk.admire,
        v = a.force - 0.6 * a.mercy + 0.25 * +(o.ways.sign && o.ways.sign === b.ways.sign) + 0.2 * +(o.food < o.men.length) + 0.25 * +(o.ways.ate > 0) - 0.5 * +(o.folk.against === b.id) + 0.5 * (this.r() - 0.4); // prettier-ignore
      if (
        v < 0.2 ||
        o.first ||
        o.holds ||
        o.raid ||
        o.away ||
        o.old ||
        o.men.length < 4 ||
        bands.held(o) ||
        o.men.some(m => m.out)
      )
        continue;
      const go = o.men.slice(1).filter(m => m.hp > 0.4);
      for (const m of go) {
        m.out = 'horde';
        H.men.push({ ...trade.man(this.#tier(b), { n: m.n }), i: m.i, of: o.id });
      }
      this.#note('joined the horde', o, { by: o.id, to: b.id, n: go.length, why: because(H.e) });
    }
    for (const g of s.gangs) {
      if (H.asked[g.id] || this.r() > 0.14 || g.men.length < 3 || s.parties.some(p => p.gang === g.id))
        continue;
      H.asked[g.id] = 1;
      if (this.r() < 0.35) continue;
      const go = g.men.splice(1); // somebody stays with what they have
      for (const m of go) H.men.push({ ...m, tier: max(m.tier, 2), gang: g.id });
      this.#note('joined the horde', g, { by: g.id, to: b.id, n: go.length, why: because(H.e) });
    }
    // soldiers who have not been paid, and people who have nothing to lose where they are
    for (const id of trade.sides) {
      const S = s.sides[id];
      if ((S.sour ?? 0) < 0.25 || S.men < 20 || this.r() > S.sour) continue;
      const k = 1 + floor(2 * this.r());
      S.men -= k;
      for (let i = 0; i < k; i++) H.men.push(trade.man(3, { from: this.seat(id).id }));
      H.left = (H.left ?? 0) + k;
      if (H.left >= 4 && !H.told) (H.told = 1), this.#note('soldiers ran to them', this.seat(id), { by: id, to: b.id, n: H.left, w: 2, why: because(H.e) }); // prettier-ignore
    }
    for (const n of trade.set.nodes) {
      const N = s.nodes[n.id];
      if (n.kind === 'city' || H.men.length > MOST || N.folk < 8 || trade.residents.own(n.id)) continue;
      if (this.r() > 0.02 + 0.25 * max(0, N.hunger - 0.2) + 0.12 * max(0, 0.35 - N.loyal)) continue;
      const m = bands.taken(n.id, 'followed', this.day);
      if (m) H.men.push({ ...m, tier: 2, hp: 1.1 });
    }
    this.#feeds(H, b);
    if (!this.horde) return;
    const n = this.all().length;
    if (n >= FEW && days > 3) {
      if (!H.known) {
        H.known = this.day;
        s.sides[H.side].fear = clamp(s.sides[H.side].fear + 0.3);
        H.e = this.#note('a horde gathers', b, { by: b.id, to: H.side, name: H.chief.n, soul: H.chief.i, n, w: 3, why: because(H.e) })?.id ?? H.e; // prettier-ignore
      }
      if (!H.heir) this.#lurks(H, b);
      else this.#bargains(H, b);
      if (this.horde && !H.out) this.#answers(H, b, n);
    }
    if (!this.horde || H.out) return;
    if (days > LONG || (days > GATHER * 1.6 && n < FEW)) return this.over('fell apart');
    if (days < GATHER || trade.near(b.x, b.z) || H.talks) return;
    // They have no books, but somebody has sat in a tree and counted. Whoever has a clerk counts better
    const S = s.sides[H.side],
      guess = S.men * (1 - 0.4 * S.uproar) * (bands.learning.can(b, 'clerk') ? 1 : 0.6 + 0.6 * this.r()),
      need = guess * (bands.learning.can(b, 'builder') ? 1.2 : 1.6) * (1.25 - 0.4 * H.chief.bold);
    if (n > need && this.r() < 0.4) this.marches();
  }
  // So many mouths at one fire. They take it where it is, and when there is no more to take they go home.
  #feeds(H, b) {
    const { trade } = this,
      n = H.men.length;
    H.food += 0.45 * n + 0.2; // what the wood gives to so many who look for it
    H.food -= n;
    if (H.food < n) {
      const at = trade.set.nodes.filter(o => o.kind !== 'city' && D(o, b) < 4500 && trade.s.nodes[o.id].stock.food > 5 && !trade.near(o.x, o.z)).sort((p, q) => D(p, b) - D(q, b))[floor(3 * this.r())]; // prettier-ignore
      if (at) {
        const N = trade.s.nodes[at.id],
          k = min(N.stock.food - 2, 1.6 * n);
        N.stock.food -= k;
        H.food += k;
        const e = H.fed?.includes(at.id) ? null : this.#note('fed the horde', at, { by: b.id, to: at.id, n: round(k), why: because(H.e) }); // prettier-ignore
        if (e) (H.fed ??= []).push(at.id);
        trade.crime(N.side, b.id, at.x, at.z, 0.4, undefined, e);
      }
    }
    if (H.food >= 0) return void (H.lean = 0);
    H.food = 0;
    if (++H.lean < 3) return;
    for (let i = floor(0.12 * n) + 1; i > 0 && H.men.length; i--)
      this.#home(H.men.splice(floor(this.r() * H.men.length), 1)[0]);
    if (this.all().length < 9) this.over('fell apart');
  }
  // One of those who came goes back to where they were.
  #home(m) {
    const { trade } = this;
    if (m.of) {
      const q = trade.bands.of(m.of)?.men.find(q => q.i === m.i);
      if (q) delete q.out;
    } else if (m.gang) trade.gang(m.gang)?.men.push({ ...m, gang: undefined });
    else if (m.from && trade.node[m.from]?.kind !== 'city') trade.bands.back(m);
    else if (m.from) trade.s.nodes[m.from].folk++;
  }

  // ---------------------------------------------------------------- the king's child
  // Whoever of the ruler's blood could be taken: a son or a daughter; where there is none, a young brother or sister. Nobody very small.
  heirs(side) {
    const c = this.trade.courts[side],
      R = c.ruler;
    if (!R || R.you) return [];
    return c.folk.filter(p => !p.captive && !p.you && c.kin(p, R) && p.mate !== R.id && c.age(p) >= 6 && c.age(p) < 28).filter((p, i, l) => p.of.includes(R.id) || !l.some(q => q.of.includes(R.id))); // prettier-ignore
  }
  #lurks(H, b) {
    const { bands } = this.trade,
      l = this.heirs(H.side),
      knows = bands.learning.can(b, 'clerk');
    if (!l.length || this.r() > 0.1 + 0.08 * knows + 0.03 * max(0, b.folk.admire.cunning)) return;
    const p = this.one(l);
    if (this.r() < (knows ? 0.3 : 0.6)) {
      const c = this.trade.courts[H.side];
      this.#note('tried for the heir', this.seat(H.side), { by: b.id, to: H.side, name: p.name, soul: c.soul(p), w: 2, why: because(H.e) }); // prettier-ignore
      if (H.men.length) H.men.pop();
      return;
    }
    this.takesHeir(p);
  }
  // p is out riding, and does not come home. Nothing is done to them; they are fed, and given a skin to sleep under, and everybody in that camp looks at them.
  takesHeir(p) {
    const H = this.horde,
      b = this.band,
      c = this.trade.courts[H.side];
    p.captive = { by: b.id, since: floor(this.day), bond: 0 };
    const k = c.post(p);
    if (k) c.leaves(k);
    H.heir = { id: p.id, asked: false };
    const e = this.#note('took the heir', this.seat(H.side), { by: b.id, to: H.side, name: p.name, soul: c.soul(p), n: floor(c.age(p)), of: c.ruler?.name, child: p.of.includes(c.ruler?.id) ? 1 : undefined, w: 3, why: because(H.e) }); // prettier-ignore
    H.heir.e = H.e = e?.id;
    this.trade.s.sides[H.side].uproar = min(1, this.trade.s.sides[H.side].uproar + 0.25);
    return e;
  }
  // Somebody comes to the gate with a shoe. What the ruler makes of it depends on what sort of ruler it is.
  #bargains(H, b) {
    const { trade } = this,
      c = trade.courts[H.side],
      p = c.who(H.heir.id),
      S = trade.s.sides[H.side],
      at = this.seat(H.side);
    if (!p?.captive) return void (H.heir = null);
    if (H.heir.asked || this.day < p.captive.since + 3) return;
    H.heir.asked = true;
    const R = c.ruler,
      W = c.will();
    if (!R || !W || R.you || !c.kin(p, R)) return;
    const ask = 50,
      says = c.lord ?? R, // for a child on the seat somebody else says it
      o = { name: says.name, soul: c.soul(says), of: p.name, to: b.id, by: H.side, why: because(H.heir.e) },
      pays = c.c.chest >= ask ? 0.3 + 0.4 * W.just - 0.5 * W.greed - 0.4 * W.bold + 0.25 * this.r() : -1,
      rides = S.men > 22 ? 0.95 * W.bold - 0.15 + 0.1 * W.just + 0.25 * this.r() : -1,
      waits = 0.2 + 0.3 * W.greed + 0.25 * this.r();
    if (rides > pays && rides > waits) return void this.rides(H, b, true);
    if (pays > waits) {
      c.c.chest -= ask;
      H.coin = (H.coin ?? 0) + ask;
      const e = this.#note('paid for the heir', at, { ...o, n: ask, w: 2 }),
        { mercy, order } = b.folk.admire;
      // coin is coin, and a word is a word; but not to everybody
      if (b.folk.says.beaten?.is === 'ransom' || this.r() < 0.35 + 0.4 * mercy + 0.4 * order) return this.#returns(p, H.side, 'paid', e); // prettier-ignore
      H.e = this.#note('kept both', b, { ...o, by: b.id, to: H.side, n: ask, w: 3, why: because(e?.id) })?.id ?? H.e; // prettier-ignore
      c.c.trust = clamp(c.c.trust - 0.08);
      return;
    }
    const e = this.#note('would not pay', at, { ...o, w: 2 });
    c.c.trust = clamp(c.c.trust - 0.1);
    for (const h of c.houses) if (h.id === p.house) c.angers(h, 0.4, e?.id);
  }
  #returns(p, side, how, e) {
    const c = this.trade.courts[side],
      was = p.captive,
      days = floor(this.day - was.since);
    delete p.captive;
    if (this.horde?.heir?.id === p.id) this.horde.heir = null;
    // whoever was there for long does not only bring home a cough
    if (days > 60) {
      p.raised = { by: this.trade.s.names?.[was.by] ?? 'the wild ones', years: tidy(days / YEAR) };
      p.bold = tidy(clamp(p.bold + 0.3 * was.bond));
      p.just = tidy(clamp(p.just + 0.2 * (this.r() - 0.6) * was.bond));
    }
    this.#note('the heir came home', this.seat(side), { by: was.by, to: side, name: p.name, soul: c.soul(p), how, n: days, w: 2, why: because(e?.id) }); // prettier-ignore
  }
  #captives(side) {
    const c = this.trade.courts[side];
    for (const p of c.folk) {
      if (!p.captive) continue;
      p.captive.bond = tidy(clamp(p.captive.bond + 0.004));
      const b = this.trade.bands.of(p.captive.by);
      if (!b) this.#returns(p, side, 'left');
      // nobody asks for them any more, and nobody holds them: one day they only ride home
      else if (!this.horde && this.r() < 0.006 + 0.01 * max(0, b.folk.admire.mercy))
        this.#returns(p, side, 'let go');
    }
  }

  // ---------------------------------------------------------------- what the city does about it
  #answers(H, b, n) {
    const { trade } = this,
      S = trade.s.sides[H.side],
      c = trade.courts[H.side],
      W = c.will('guard');
    if (!W || c.ruler?.you || S.men < 24 || this.day < (H.answers ?? H.known + 3) || trade.s.parties.some(p => p.against)) return; // prettier-ignore
    H.answers = this.day + 9;
    const host = trade.s.war && trade.musters.hosts(H.side).length;
    if (host || this.r() > 0.15 + 0.6 * W.bold) return;
    // some count first
    if (W.skill > 0.5 && S.men * 1.3 < n) return;
    this.rides(H, b, this.r() < (c.ruler?.bold ?? 0) - 0.55);
  }
  // Soldiers go out to them; self: and whoever wears the crown goes too.
  rides(H, b, self) {
    const { trade } = this,
      c = trade.courts[H.side],
      S = trade.s.sides[H.side],
      at = this.seat(H.side),
      R = self && !c.regent && !c.ruler?.you ? c.ruler : null,
      p = trade.fitOut(H.side, S.men * (0.5 + 0.3 * (c.will('guard')?.bold ?? 0.5)), 3, 'patrol', at, { goal: [b.x, b.z], against: b.id }); // prettier-ignore
    if (!p) return null;
    if (R) p.king = R.id;
    if (R) Object.assign(p.men.at(-1), { n: R.name, court: R.id, tier: max(3, p.men.at(-1).tier), hp: 1.6 });
    const e = this.#note('marched on the horde', at, { by: H.side, to: b.id, n: p.men.length, ...(R && { name: R.name, soul: c.soul(R), king: 1 }), w: R ? 3 : 2, why: because(H.e) }); // prettier-ignore
    p.why = e?.id;
    p.back = [at.x, at.z];
    return p;
  }
  // For trade.js: they have come to where the fires were. True if there was anybody.
  met(p) {
    const H = this.horde,
      b = this.trade.bands.of(p.against);
    delete p.against;
    if (!H || !b || H.id !== b.id || H.out) return false;
    const h = this.#sets(H, b);
    if (!h) return false;
    h.stands = true; // here, and then they are at home
    this.trade.fight(p, h);
    return true;
  }
  // The whole horde as one party on the land.
  #sets(H, b) {
    const { trade } = this,
      tier = this.#tier(b),
      men = [];
    for (const m of b.men) {
      if (m.out || m.hp < 0.3) continue;
      m.out = 'horde';
      men.push({ ...trade.man(tier, { n: m.n }), i: m.i, of: b.id });
    }
    men.push(...H.men.map(m => ({ ...m, hp: max(m.hp, 1) })));
    if (!men.length) return null;
    men[0].boss = true;
    // trade.js asks for whoever robs by the name of a gang
    b.raid = { id: b.id, name: b.name, boss: H.chief.n, x: b.x, z: b.z, loot: 0, coin: 0, bold: 1, to: this.seat(H.side).id, men, horde: true }; // prettier-ignore
    const p = trade.out('gang', 'gang', { id: null, x: b.x, z: b.z }, { gang: b.id, wild: b.id, horde: true, men, goal: [b.x, b.z], pace: PACE }); // prettier-ignore
    p.from = null;
    p.why = H.e;
    H.men = [];
    H.out = p.id;
    return p;
  }
  marches() {
    const H = this.horde,
      b = this.band,
      at = this.seat(H.side),
      n = this.all().length,
      p = this.#sets(H, b);
    if (!p) return null;
    p.goal = [at.x, at.z];
    H.e = p.why = this.#note('the horde marches', b, { by: b.id, to: H.side, name: H.chief.n, soul: H.chief.i, n, w: 3, why: because(H.e) })?.id ?? H.e; // prettier-ignore
    return p;
  }
  skill(p) {
    const H = this.horde,
      b = this.band;
    if (!H || p.id !== H.out || !b) return 1;
    const { learning } = this.trade.bands;
    // in their own wood they know where the ground is soft
    return (p.stands ? 1.2 : 1) * (0.85 + 0.3 * H.chief.skill) * (1 + 0.2 * learning.much(b, 'soldier'));
  }
  // For trade.js, instead of turning for home: after a fight they go on to where they were going.
  onward(p) {
    const H = this.horde;
    if (!H || H.out !== p.id) return false;
    if (p.stands) return true; // it was at their own fires, and fought() says what comes of it
    const at = this.seat(H.side);
    p.goal = [at.x, at.z];
    p.homeward = false;
    p.wait = 0;
    return true;
  }
  #sits(H, p) {
    const { trade } = this,
      b = this.band,
      left = new Map(trade.alive(p).map(m => [m.i, m]));
    for (const m of [...b.men]) if (m.out === 'horde') left.has(m.i) ? delete m.out : this.#dead(b, m);
    H.men = [...left.values()]
      .filter(m => m.of !== b.id)
      .map(m => ({ ...m, down: undefined, hp: max(m.hp, 0.6) }));
    H.coin = (H.coin ?? 0) + (p.coin ?? 0);
    for (const o of trade.bands.list) if (o !== b) for (const m of [...o.men]) if (m.out === 'horde' && !left.has(m.i)) this.#dead(o, m); // prettier-ignore
    H.out = null;
    b.raid = null;
    p.coin = 0;
    trade.drop(p);
  }
  #dead(b, m) {
    b.men = b.men.filter(o => o !== m);
    b.folk.lost = (b.folk.lost ?? 0) + 1;
    this.trade.lives.forget(m.i);
  }

  // ---------------------------------------------------------------- the storm
  // Who inside would open to them, and why: { who, of } or null. Somebody of a great house who hates whoever rules more than what is outside; or those who have nothing.
  opens(side) {
    const c = this.trade.courts[side],
      S = this.trade.s.sides[side],
      N = this.trade.s.nodes[this.seat(side).id],
      h = c.houses.filter(h => h.mood < -0.45 && h.id !== c.lord?.house).sort((a, b) => a.mood - b.mood)[0],
      bound = c.bound?.share ?? 0,
      v = this.r();
    if (h && v < -0.5 * h.mood) return { who: c.head(h)?.name, of: 'house', h: h.id };
    if (v > 1 - 0.3 * bound - 0.35 * N.hunger - 0.25 * max(0, 0.45 - c.c.trust)) return { of: 'people' };
    if (v > 0.5 && (S.sour ?? 0) > 0.35) return { of: 'guard' };
    return null;
  }
  storms(p) {
    const H = this.horde,
      { trade } = this;
    if (!H || p.id !== H.out) return trade.back(p);
    const at = this.seat(H.side),
      S = trade.s.sides[H.side],
      b = this.band,
      open = this.opens(H.side);
    if (trade.s.nodes[at.id].side !== H.side) return this.over('fell apart');
    const e = this.#note('stormed the city', at, { by: b.id, to: H.side, n: trade.alive(p).length, ...(open && { opened: open.of, name: open.who }), ladders: trade.bands.learning.can(b, 'builder') ? 1 : undefined, w: 3, why: because(p.why) }); // prettier-ignore
    H.e = p.why = e?.id;
    H.open = open;
    p.siege = at.id;
    p.duel = false; // whoever has a wall does not come down from it to settle this between two (champions.js)
    p.px = p.x;
    p.pz = p.z;
    const d = trade.fitOut(H.side, S.men * 0.9, 3, 'patrol', at, { to: at.id, goal: [at.x, at.z] });
    if (!d) return this.takes(p, e);
    d.homeward = true;
    d.garrison = true;
    // whoever stands on a wall is hard to get at, unless the gate is open, or those below have been told what a ladder is
    // (sieges.js: how much harder, and what those who know what a ladder is have brought with them)
    const wall = trade.sieges.wall({ built: trade.sieges.brings(p) }, { open: !!open }) ** 2;
    d.wall = wall;
    for (const m of d.men) m.hp *= wall;
    trade.fight(p, d);
  }
  // For trade.js, at the end of every fight.
  fought(won, lost, e) {
    const { trade } = this;
    for (const p of [won, lost]) {
      // whether whoever wore the crown is still among them
      if (!p.king) continue;
      const c = trade.courts[p.side],
        R = c?.who(p.king);
      if (!R || c.ruler !== R) continue;
      const m = p.men.find(m => m.court === R.id && m.hp > 0);
      if (!m) trade.fell(p.side, 'ruler', (won === p ? lost : won).gang ?? (won === p ? lost : won).side);
    }
    const H = this.horde;
    if (!H) return;
    if (lost.id === H.out) return this.over('broke', won.side, e, lost);
    if (won.id === H.out) {
      if (!trade.alive(won).length) return this.over('broke', lost.side, e, won);
      H.met++;
      if (won.stands) this.#sits(H, won);
      else if (won.siege && lost.garrison) this.takes(won, e);
    }
  }
  // It is over, and they have nothing. how: 'scattered', 'fell apart', 'broke' (beaten). Whoever lives goes back to where they came from.
  over(how, by, e, p) {
    const { trade } = this,
      H = this.horde,
      b = this.band,
      P = p ?? trade.party(H.out),
      alive = P ? trade.alive(P) : [];
    trade.s.horde = null;
    trade.s.hordes = floor(this.day);
    if (b) {
      delete b.horde;
      b.raid = null;
    }
    for (const o of trade.bands.list) for (const m of [...o.men]) if (m.out === 'horde' && H.out && !alive.some(q => q.i === m.i) && !H.men.some(q => q.i === m.i)) this.#dead(o, m); // prettier-ignore
    for (const m of [...H.men, ...alive]) this.#home(m);
    if (P) {
      P.men = [];
      P.horde = false;
      if (trade.party(P.id)) trade.drop(P);
    }
    const at = P ?? b ?? this.seat(H.side),
      o = this.#note('the horde is no more', at, { by: by ?? H.id, to: H.side, name: H.name, how, n: H.men.length + alive.length, w: how === 'broke' ? 3 : 2, why: because(e?.id ?? H.e) }); // prettier-ignore
    const c = trade.courts[H.side],
      q = H.heir && c.who(H.heir.id);
    if (q?.captive && how === 'broke' && by === H.side) this.#returns(q, H.side, 'fetched', o);
    if (b && !b.men.length) trade.bands.ends(b, by ?? null, o);
    else if (b) trade.bands.onChange(b, 'horde');
    return o;
  }

  // ---------------------------------------------------------------- they have it
  takes(p, e) {
    const { trade } = this,
      H = this.horde,
      b = this.band,
      { side } = H,
      at = this.seat(side),
      N = trade.s.nodes[at.id],
      S = trade.s.sides[side],
      c = trade.courts[side],
      men = trade.alive(p),
      R = c.ruler,
      you = R?.you,
      F = b.folk,
      { learning } = trade.bands;
    p.siege = null;
    const q = H.heir && c.who(H.heir.id),
      heir = q?.captive ? q : null,
      // a king of their own, or a king of the others who says what they say? Whoever has sat with a clerk knows what the second is worth; whoever is sly guesses it
      puppet =
        !!heir &&
        (learning.can(b, 'clerk') || this.r() < 0.45 + 0.4 * F.admire.cunning - 0.3 * F.admire.show);
    const t = this.#note('took the city', at, { by: b.id, to: side, name: H.chief.n, soul: H.chief.i, n: men.length, opened: H.open?.of, w: 3, why: because(e?.id, H.e) }); // prettier-ignore
    // what they came for, as they thought
    const coin =
      trade.purses.take(at.id, 0.4 * trade.purses.of(at.id)) +
      c.c.chest * 0.5 +
      (p.coin ?? 0) +
      (H.coin ?? 0);
    c.c.chest *= 0.5;
    p.coin = 0;
    N.stock.food *= 0.75;
    N.hunger = min(1, N.hunger + 0.1);
    trade.dies(at.id, 3 + floor(6 * this.r()), 'war');
    if (R && !you) trade.fell(side, 'ruler', b.id);
    // who of them is somebody from now on: the chief, and the two or three who sat next to them; and those who were taken once, and know where the spoons are
    const age = m => 24 + ((m.i * 7) % 22),
      near = men.filter(m => m.of === b.id && m.i !== H.chief.i).slice(0, 2),
      half = learning
        .teachers(b)
        .filter(m => m.half || m.bond > 0.3)
        .slice(0, 2),
      house = c.conquered({
        name: b.name,
        coin,
        chief: { ...H.chief, age: age(H.chief), mind: H.chief.i },
        others: [...near.map(m => ({ name: m.n, age: age(m), bold: 0.5 + 0.5 * this.r(), skill: 0.2 + 0.4 * this.r(), mind: m.i })), ...half.map(m => ({ name: m.n, age: age(m) + 8, skill: 0.75, just: 0.5, knows: m.knows, half: true, mind: m.i }))], // prettier-ignore
        heir: puppet ? heir : null,
        keeps: learning.can(b, 'clerk'),
        opened: H.open?.h,
        why: t?.id,
      });
    if (heir) {
      heir.raised ??= { by: b.name, years: tidy((this.day - heir.captive.since) / YEAR) };
      delete heir.captive;
    }
    const sure = QUESTIONS.filter(k => F.says[k] && !['war', 'beaten', 'teach'].includes(k)).sort((x, y) => F.says[y].sure - F.says[x].sure), // prettier-ignore
      Y = (S.yoke = {
        band: b.id,
        name: b.name,
        chief: house.chief,
        house: house.id,
        puppet: puppet ? heir.id : null,
        since: floor(this.day),
        men: men.length,
        dread: 1,
        soft: 0,
        laws: [],
        waits: sure.slice(0, 7).map(k => ({ q: k, is: F.says[k].is, ...(F.says[k].of && { of: F.says[k].of }), ...(F.says[k].did && { did: F.says[k].did }), says: says(k, F.says[k], b) })), // prettier-ignore
        next: floor(this.day) + 4,
        lore: { ...b.lore },
        odd: { ...b.odd },
        sign: b.ways.sign,
        skins: max(0.5, b.ways.skins ?? 0),
        paint: b.ways.paint ?? 0,
        ink: b.ways.ink,
        call: b.ways.call ?? 0,
        night: b.ways.night,
        rite: b.ways.rite,
        // how they look: whoever draws the city needs it when there is no band any more to ask
        look: { ...(F.wear && { wear: F.wear }), ...(F.badge && { badge: F.badge.what }) },
        ate: b.ways.ate ?? 0,
        admire: { ...F.admire },
        tribute: 0.03 + 0.05 * H.chief.greed,
        e: t?.id,
      });
    S.men = max(6, S.men * 0.5) + men.length;
    S.arms = max(S.arms, 20) + men.length * 0.6;
    S.uproar = 0.6;
    S.sour = 0;
    S.fear = 1;
    delete S.brews;
    for (const o of trade.sides) if (o !== side) for (const [x, y] of [[side, o], [o, side]]) trade.regard(x, y, -0.25); // prettier-ignore
    Y.e = this.#note(puppet ? 'a puppet on the seat' : 'took the seat', at, { by: b.id, to: side, name: H.chief.n, soul: H.chief.i, ...(puppet && { of: heir.name, n: floor(c.age(heir)) }), king: you ? undefined : R?.name, w: 3, why: because(t?.id) })?.id ?? Y.e; // prettier-ignore
    // those who came with them stay, or go home with what they can carry; the fire in the wood goes out
    for (const o of trade.bands.list) if (o !== b) for (const m of [...o.men]) if (m.out === 'horde') this.#dead(o, m); // prettier-ignore
    trade.s.horde = null;
    trade.s.hordes = floor(this.day);
    b.raid = null;
    delete b.horde;
    p.men = [];
    p.horde = false;
    if (!p.fight) trade.drop(p);
    trade.bands.comesIn(b, at.id, Y.e);
    if (you) trade.onFallen?.(side, S.ruler, { name: H.chief.n });
    trade.onConquered?.(side, Y);
    return Y;
  }

  // ---------------------------------------------------------------- how they rule
  #rules(side) {
    const { trade } = this,
      S = trade.s.sides[side],
      Y = S.yoke,
      at = this.seat(side),
      N = trade.s.nodes[at.id],
      c = trade.courts[side],
      H = c.c.houses[Y.house];
    // whoever of them leads
    let C = c.who(Y.chief);
    if (!C && H) {
      C = c
        .members(H)
        .filter(p => c.age(p) >= GROWN && p.id !== Y.puppet)
        .sort((p, q) => q.bold + q.skill - p.bold - p.skill)[0];
      if (C) {
        Y.chief = C.id;
        this.#note('leads them now', at, { by: Y.band, to: side, name: C.name, soul: c.soul(C), w: 2, why: because(Y.e) }); // prettier-ignore
      }
    }
    if (!C || !H) return this.ends(side, 'died out');
    const W = Y.puppet && c.who(Y.puppet);
    if (Y.puppet && !W) Y.puppet = null;
    if (Y.puppet && c.ruler === W) c.c.regent = C.id;
    else if (c.ruler?.house !== Y.house) {
      if (c.ruler) return this.ends(side, 'lost it', c.ruler);
      c.sits(C, 'conquest'); // the seat is empty, and nobody is asked
    }
    Y.men = min(S.men, Y.men * 0.997 + 0.02 * +(S.men > Y.men * 1.4));
    Y.dread = tidy(max(0.15, Y.dread * 0.988));
    this.#laws(side, Y, at, c);
    this.#takes(side, Y, N, c);
    // they sleep in beds, they marry, somebody has learned to read
    const wed = C.mate && c.who(C.mate) && !c.who(C.mate).wild;
    Y.soft = tidy(
      clamp(
        Y.soft + 0.0006 + 0.0008 * (Y.lore.clerk ?? 0) + 0.0008 * +!!wed + 0.0006 * max(0, c.c.trust - 0.4),
      ),
    );
    c.c.trust = tidy(clamp(c.c.trust - 0.005 * (1 - Y.soft)));
    if (this.#brawls(side, Y, C, c, at)) return;
    if (Y.soft >= 1) return this.ends(side, 'grew like them', C);
    this.#stirs(side, Y, C, c, S, N);
  }
  #laws(side, Y, at, c) {
    const S = this.trade.s.sides[side];
    if (this.day >= Y.next && Y.waits.length) {
      const l = Y.waits.shift(),
        o = DOES[l.q]?.[l.is] ?? {};
      Y.next = floor(this.day) + 7 + floor(16 * this.r());
      l.since = floor(this.day);
      l.e = this.#note('is the law now', at, { by: Y.band, to: side, what: l.q, how: l.is, says: l.says, name: c.who(Y.chief).name, w: 2, why: because(Y.e) })?.id; // prettier-ignore
      Y.laws.push(l);
      c.c.trust = tidy(clamp(c.c.trust + (o.trust ?? 0)));
      Y.dread = tidy(clamp(Y.dread + (o.dread ?? 0)));
      if (o.tribute) Y.tribute = tidy(Y.tribute + o.tribute);
      if (o.binds) c.bound?.seizes?.(Y.house, o.binds, { why: l.e, law: true });
      S.uproar = min(1, S.uproar + 0.1);
      this.trade.onLaw?.(side, l);
    }
    // somebody has done what was never forbidden before
    const w = Y.laws.find(l => l.q === 'wrong');
    if (w && this.r() < 0.035) {
      const p = this.trade.residents.any(at.id, this.r());
      if (p && p.adult === false) return;
      const o = DOES.wrong[w.is] ?? {};
      this.#note('judged their way', at, { by: Y.band, to: side, name: p?.name ?? this.trade.name('conquest'), ...(p && { soul: p.id }), how: w.is, says: w.says, why: because(w.e) }); // prettier-ignore
      Y.dread = tidy(clamp(Y.dread + 0.4 * (o.dread ?? 0)));
      c.c.trust = tidy(clamp(c.c.trust + 0.3 * (o.trust ?? 0)));
    }
    if (!Y.sang && this.gathers(side)) this.#note('gathered in the square', at, { by: Y.band, to: side, name: c.who(Y.chief).name, how: Y.rite ?? undefined, what: Y.sign ?? undefined, w: 2, why: because(Y.e) }), (Y.sang = 1); // prettier-ignore
  }
  // What they take, and from whom; and what some of them give, to everybody's surprise.
  #takes(side, Y, N, c) {
    const { trade } = this,
      has = q => Y.laws.find(l => l.q === q)?.is,
      o = { ...DOES.have[has('have')], ...DOES.strangers[has('strangers')] };
    for (const n of trade.set.nodes) {
      const T = trade.s.nodes[n.id];
      if (n.kind === 'city' || T.side !== side || trade.residents.own(n.id)) continue;
      const k = max(0, T.stock.food - 2) * Y.tribute * (1 - 0.6 * Y.soft);
      T.stock.food -= k;
      N.stock.food += k;
      T.loyal = clamp(T.loyal - 0.05 * Y.tribute * (1 - Y.soft));
    }
    if (o.bread) {
      N.hunger = max(0, N.hunger - 0.01 * o.bread);
      for (const h of c.houses) {
        const k = h.coin * 0.004 * o.bread;
        h.coin -= k;
        trade.purses.put(this.seat(side).id, k);
      }
      c.c.trust = tidy(clamp(c.c.trust + 0.003 * o.bread));
    }
    if (o.toll && this.r() < 0.1) c.c.chest += trade.purses.take(this.seat(side).id, 3);
    if (o.shut) for (const q of trade.sides) if (q !== side) trade.regard(q, side, -0.004 * o.shut * (1 - Y.soft)); // prettier-ignore
  }
  // Among them it is the strongest who leads, if that is how they do it; and there is always one who would like to know.
  #brawls(side, Y, C, c, at) {
    const force = Y.admire.force,
      fight = ['beats'].includes(Y.laws.find(l => l.q === 'belong')?.is) || ['strongest', 'did'].includes(Y.laws.find(l => l.q === 'lead')?.is); // prettier-ignore
    if (this.r() > (fight ? 0.0035 : 0.0006) * (1 + force) * (1 - Y.soft) * (1 + max(0, c.age(C) - 40) / 15))
      return false;
    const q = c.members(c.c.houses[Y.house]).filter(p => p !== C && p.id !== Y.puppet && !p.knows && c.age(p) >= GROWN && c.age(p) < 50 && p.bold > 0.45).sort((a, b) => b.bold - a.bold)[0]; // prettier-ignore
    if (!q) return false;
    const won = this.r() < 0.35 + 0.3 * (q.bold - C.bold) + 0.012 * (c.age(C) - c.age(q)),
      e = this.#note('fought for the lead', at, { by: Y.band, to: side, name: q.name, soul: c.soul(q), of: C.name, won: won ? 1 : undefined, w: 3, why: because(Y.e) }); // prettier-ignore
    const rules = c.ruler === C;
    c.dies(won ? C : q, 'slain');
    if (won) this.#leads(Y, q, c, rules, e);
    return false;
  }
  // q has beaten whoever led them, and that is all the law there is about it.
  #leads(Y, q, c, rules, e) {
    Y.chief = q.id;
    if (rules) c.sits(q, 'strongest', e?.id);
    else c.c.regent = q.id;
    Y.e = e?.id ?? Y.e;
  }
  // For court.js: somebody of the court goes for whoever rules. One of their own only takes the lead by it; anybody else has all those spears to get past. True if it is to go on as it
  // does where nobody has been conquered.
  struck(side, by, why) {
    const Y = this.yoke(side),
      c = this.trade.courts[side],
      S = this.trade.s.sides[side],
      C = c.who(Y.chief);
    if (!C || by === C) return false;
    const ours = by.house === Y.house,
      won =
        this.r() <
        (ours ? 0.5 + 0.3 * (by.bold - C.bold) : 0.75 * (1 - clamp(Y.men / (S.men + 1))) * (1.2 - Y.dread)),
      rules = c.ruler === C;
    if (won && !ours) return true;
    const e = this.#note('fought for the lead', this.seat(side), { by: Y.band, to: side, name: by.name, soul: c.soul(by), of: C.name, won: won ? 1 : undefined, court: ours ? undefined : 1, w: 3, why: because(why ?? Y.e) }); // prettier-ignore
    c.dies(won ? C : by, 'slain');
    if (won) this.#leads(Y, by, c, rules, e);
    else Y.dread = tidy(clamp(Y.dread + 0.3));
    return false;
  }
  // Fear goes, and what they have done stays. Somebody begins, and then it is counted who stands where.
  #stirs(side, Y, C, c, S, N) {
    const P = c.who(Y.puppet),
      hate = clamp(0.75 - c.c.trust + 0.5 * N.hunger + 1.5 * Y.tribute) * (1 - 0.7 * Y.soft),
      thin = 1 - clamp(Y.men / (S.men + 1)),
      grown =
        P && c.age(P) >= 16 ? 0.4 + 0.6 * P.bold - 0.8 * (P.raised ? clamp(P.raised.years / 3) * 0.5 : 0) : 0,
      v = hate * (1.1 - Y.dread) * (0.5 + 0.5 * thin);
    if (this.r() > 0.012 * v + 0.006 * grown * (1.1 - Y.dread)) return;
    const first = grown > 0.3 && this.r() < 0.6 ? P : null,
      h = c.houses.filter(h => h.id !== Y.house && h.mood < 0).sort((a, b) => a.mood - b.mood)[0],
      lead = first ?? (h && c.head(h)),
      // what the people have is that there are so many of them; the old soldiers stand where their captain stands
      us =
        0.012 * N.folk * hate +
        (S.men - Y.men) * 0.9 * (0.4 + this.r()) +
        12 * +!!first +
        4 * c.houses.filter(o => o.mood < -0.3).length,
      them = Y.men * (0.9 + 0.5 * this.r()) * (1 + 0.4 * Y.dread) * (0.8 + 0.4 * C.skill);
    const won = us > them,
      dead = round(min(us, them) * 0.3),
      e = this.#note('the city rose', this.seat(side), { by: side, to: Y.band, name: lead?.name, ...(lead && { soul: c.soul(lead) }), puppet: first ? 1 : undefined, won: won ? 1 : undefined, dead, w: 3, why: because(Y.laws.at(-1)?.e, Y.e) }); // prettier-ignore
    S.men = max(5, S.men - 0.5 * dead);
    this.trade.dies(this.seat(side).id, max(1, round(0.5 * dead)), 'war');
    S.uproar = 1;
    if (won) return this.ends(side, first ? 'the puppet' : 'the people', lead, e);
    Y.men = max(4, Y.men - 0.5 * dead);
    Y.dread = tidy(clamp(Y.dread + 0.5));
    if (first) {
      c.dies(first, 'banished');
      Y.puppet = null;
      c.sits(C, 'conquest', e?.id);
    } else if (lead && c.age(lead) >= GROWN) c.dies(lead, 'slain');
  }
  // For trade.js: another city has sacked it. by: that side.
  sacked(side, by, e) {
    if (this.yoke(side)) this.ends(side, 'freed', null, e, by);
  }
  // It is over. how: 'the people', 'the puppet' (who is a king now), 'freed' by another city, 'lost it' to somebody of the court, 'died out', or 'grew like them'.
  // What has done the city good, or at least no harm, is done there still.
  ends(side, how, who, e, by) {
    const { trade } = this,
      S = trade.s.sides[side],
      Y = S.yoke,
      c = trade.courts[side],
      mild = how === 'grew like them',
      left = Y.laws.filter(l => {
        const o = DOES[l.q]?.[l.is] ?? {};
        return mild
          ? !(o.dread > 0.2)
          : (o.trust ?? 0) > 0 ||
              ((o.trust ?? 0) === 0 && !o.dread && !o.shut && this.day - l.since > YEAR && this.r() < 0.5);
      });
    delete S.yoke;
    const o = this.#note('the yoke is broken', this.seat(side), { by: by ?? side, to: Y.band, side, name: who?.name, how, years: tidy((this.day - Y.since) / YEAR), left: left[0]?.says, w: 3, why: because(e?.id ?? Y.e) }); // prettier-ignore
    (S.yokes ??= []).push({ name: Y.name, from: Y.since, to: floor(this.day), how, sign: Y.sign, left: left.map(l => ({ q: l.q, is: l.is, says: l.says })), e: o?.id }); // prettier-ignore
    if (S.yokes.length > 4) S.yokes.shift();
    if (mild) return o;
    S.men = max(5, S.men - Y.men);
    c.delivered(Y, how === 'the puppet' ? c.who(Y.puppet) : null, o?.id);
    S.uproar = max(S.uproar, 0.5);
    // whoever became theirs by their law is nobody's now (bound.js)
    if (c.bound?.s?.law?.since >= Y.since && c.lord) c.bound.ends();
    for (const q of trade.sides) if (q !== side) trade.regard(q, side, 0.2);
    trade.onDelivered?.(side, Y, how);
    return o;
  }
}
