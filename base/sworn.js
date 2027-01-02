// Sworn brothers: people of one faith who have taken a vow to keep the roads. Nobody puts them there. Somebody who really lives somewhere, and really holds to one of the faiths of
// this world, has heard once too often that a cart did not come; they give away what they have, and a few others come along. In some worlds that never happens, in
// some it happened long before anybody looked, and a few see two such orders.
//   They ride where the road is said to be bad (roadword.js), go along with carts, and fight as one. They are of no city, and take no side in a war.
//   Coin left at one of their houses can be had at another, less a part of it: what goes along the road is a letter, and a letter is no use to a robber. The coin itself
//   stays where it is until a chest runs low, and then brothers carry it, and that can be robbed like any other.
//   It is the same with goods. At each house they buy what the place has too much of, a little under its price, and sell what it lacks, a little over it. So what one town sells at one
//   house another buys there; when wood is wanted in the one city and there is some in the house already, it is handed out there, and what was brought to the other house stays for the
//   next who wants it. Only what is missing in the end goes on a wagon, from the nearest house that has it.
//   What they have they live on, and lend: and whoever rules, and owes them, may find it cheaper to be rid of them.
// Kept in trade.s.sworn, plain data:
//   { list: [order], letters: [letter], from: the day somebody first looked }
//   order   { id: 'o7', name, faith: { to, act, name, node }, since, master (the number of one of them), fame: 0 to 1, houses: [house], owed: { side: { n, day, e } }, seat, runs (serfs.js), e: the last deed of it,
//             dealt: { sold, moved } how much was sold at all their houses, and how much of it had to be carried there,
//             cross: the day since when they will have nothing to do with whoever is playing, end }
//   house   { node, coin, store: { food, wood, iron, wares }, men: [man], since }   a man who is out is in his party and not here; so he is always in one place only
//   man     as in trade.js, and also { sworn: the order, since, white: he has the cloak, mind?: no }   who they were at home stands in the book under his number (residents.js lets)
//   letter  { id, o, at: the house that has it, what: 'coin' or one of GOODS, n, cut, who: 'you' or a node, to: where it is wanted, day, p: the party that has it, e }
// A party of theirs: kind 'sworn', side: the order; errand: 'round', 'coin' and 'goods' (from one house to another), 'house' (to open one), 'home'.
import { TIERS, GOODS } from './trade.js';
import { YEAR } from './world.js';
import { TO, ACTS } from './rites.js';
import { num } from './residents.js';
import { hash } from './random.js';
import { because } from './ledger.js';
import { WORTH } from './purses.js';
import { Serfs } from './serfs.js';

const { floor, min, max, round, hypot } = Math,
  NONE = () => Object.fromEntries(GOODS.map(k => [k, 0])),
  cap = s => s[0].toUpperCase() + s.slice(1),
  D = (a, b) => hypot(a.x - b.x, a.z - b.z);
export const SWORN = {
    past: 0.28, // worlds in which there has been one for years
    each: 0.00013, // a day, for each cart lost lately where the faith is at home, that somebody has had enough
    most: 2, // orders at once
    houses: 5,
    men: 26,
    squire: 48, // days until one of them is given the white cloak
    cut: [0.05, 0.16], // of a deposit: on a quiet road, and on one that everybody fears
    under: 0.92, // of its price, for what they buy
    over: 1.08, // and for what they sell
    gift: 0.03, // of what a cart they have gone with brings home
    alms: 0.0004, // of what a place has, a day, where they are well thought of
    eats: 0.11, // food a day, for each of them, and it is paid for
    keep: 0.12, // coin a day, for each of them: shoes, leather, a smith
    hoard: 120, // of their own; of what is above it the poor of the place have some every day
    lent: 72, // days until what was lent should be back
    stays: 110, // steps they wait in a town for a cart that wants company
  },
  // Their own words for it. {X}: whom they pray to.
  CALLED = ['the Brothers of the {X}', 'the Order of the {X}', 'the {X} Knights', 'the Swords of the {X}', 'the Poor Brothers of the {X}', 'the Keepers of the {X}']; // prettier-ignore

export class Sworn {
  constructor(trade) {
    this.trade = trade;
    this.serfs = new Serfs(this); // their seat, and who works for them there
    this.also = () => []; // faiths that only a game knows of: [{ name, to, act, node, who: the ids of those who hold to it, surest first }]
    // a letter that is not paid yet keeps the deed it began with
    trade.ledger?.waits?.('sworn', () => [...this.letters.map(l => l.e), ...this.list.flatMap(o => [o.e, ...Object.values(o.owed).map(w => w.e), ...(o.runs ?? []).map(q => q.e), o.seat?.want?.e, ...(o.seat?.serfs ?? []).map(m => m.e)])].filter(e => e != null)); // prettier-ignore
  }
  get s() {
    return (this.trade.s.sworn ??= { list: [], letters: [] });
  }
  get list() {
    return this.trade.s.sworn?.list ?? [];
  }
  get letters() {
    return this.trade.s.sworn?.letters ?? [];
  }
  r() {
    return this.trade.r('sworn');
  }
  of(id) {
    return this.list.find(o => o.id === id);
  }
  // Whoever has a house in a place: [order, house]
  at(node) {
    for (const o of this.list) for (const h of o.houses) if (h.node === node) return [o, h];
    return null;
  }
  get coin() {
    return this.list.reduce((n, o) => n + o.houses.reduce((m, h) => m + h.coin, 0), 0);
  }
  // Their own parties, and all of them wherever they are, also beside a cart or in a bed.
  out(o) {
    return this.trade.s.parties.filter(p => p.side === o.id && p.kind === 'sworn');
  }
  all(o) {
    const { parties } = this.trade.s;
    return [
      ...o.houses.flatMap(h => h.men),
      ...parties.flatMap(p => p.men.filter(m => m.sworn === o.id && m.hp > 0)),
      ...(this.trade.s.abed ?? []).map(b => b.m).filter(m => m.sworn === o.id),
    ];
  }
  // They are well spoken of: the more there is of it, the less is added.
  #famed(o, k) {
    o.fame += k * (1 - o.fame);
  }
  master(o) {
    return this.all(o).find(m => m.i === o.master) ?? null;
  }
  #note(kind, at, o, more = {}) {
    const e = this.trade.note(kind, at, {
      by: o.id,
      name: o.name,
      ...more,
      why: because(...[more.why ?? o.e].flat()),
    });
    return e;
  }

  // ---------------------------------------------------------------- how one begins
  // The faiths of this world, each with the place it is at home in.
  get faiths() {
    const { set } = this.trade,
      l = [...this.also(), ...(set.faiths?.(this.trade) ?? [])];
    return l.filter(f => TO[f.to] && this.trade.node[f.node]);
  }
  #called({ to }) {
    const X = to === 'dead' ? 'Dead' : cap(to),
      l = CALLED.map(s => s.replace('{X}', X)).filter(n => !this.list.some(o => o.name === n));
    return this.trade.one('sworn', l);
  }
  #makes(f, node, more) {
    const { s } = this.trade,
      o = { id: 'o' + s.next++, name: this.#called(f), faith: { to: f.to, act: f.act, name: f.name ?? null, node: f.node }, since: floor(this.trade.day), master: null, fame: 0.3, houses: [{ node, coin: 0, store: NONE(), men: [], since: floor(this.trade.day) }], owed: {}, dealt: { sold: 0, moved: 0 }, ...more }; // prettier-ignore
    this.s.list.push(o);
    (s.names ??= {})[o.id] = o.name;
    return o;
  }
  #man(o, more) {
    const m = this.trade.man(more.white ? 4 : 3, { sworn: o.id, since: floor(this.trade.day), ...more });
    if (!m.white) delete m.white;
    return m;
  }
  // What befell the carts of a place and of those round it in the last weeks.
  #lately(n, days = 60) {
    const { trade } = this;
    return (trade.ledger?.deeds({ kind: ['robbed', 'trader killed', 'stripped'], since: trade.day - days }, 80) ?? []).filter(e => hypot(e.x - n.x, e.z - n.z) < 2600); // prettier-ignore
  }
  // Somebody who could do it: grown, with nobody small at home, not too old; and who is most likely to. ids: whoever believes, or anybody of the place.
  #whom(n, ids, k = 8) {
    const { trade } = this,
      l = [];
    for (let i = 0; i < k; i++) {
      const p = ids ? trade.residents.person(ids[i]) : trade.residents.any(n.id, this.r());
      if (!p || p.id === 'you' || p.gone || !p.adult || p.years > 52 || !p.free || p.tied || p.post || l.includes(p)) continue; // prettier-ignore
      l.push(p);
    }
    const bold = p => hash(num(p.id), 7, 2063);
    return l.sort((a, b) => bold(b) + b.care - bold(a) - a.care);
  }
  // They leave what they were. Null where nothing comes of it.
  #takes(o, h, p, white) {
    const { trade } = this,
      m = this.#man(o, { white, n: p.name });
    m.from = p.node;
    const own = floor(p.coin / 2); // the other half is for those they leave behind
    if (!trade.residents.lets(p, m.i, 'sworn')) return null;
    if (own > 0 && !p.gone) ((p.coin -= own), (h.coin += own));
    h.men.push(m);
    return m;
  }
  #begins() {
    const { trade } = this;
    if (this.list.length >= SWORN.most) return;
    for (const f of this.faiths) {
      const n = trade.node[f.node],
        N = trade.s.nodes[f.node];
      if (this.list.some(o => o.faith.to === f.to || o.houses.some(h => h.node === n.id)) || N.folk < 12)
        continue;
      const lost = this.#lately(n);
      if (lost.length < 3 || this.r() > SWORN.each * min(12, lost.length)) continue;
      const l = this.#whom(n, f.who),
        nobody = !trade.residents.at(n.id)?.length && !trade.residents.any(n.id, 0.5); // a place whose people nobody knows by name
      if (!l.length && !nobody) continue;
      const why = lost[0],
        o = this.#makes(f, n.id),
        [h] = o.houses,
        first = l.length ? this.#takes(o, h, l[0], true) : this.#stranger(o, h, n, true);
      if (!first) {
        this.s.list.pop();
        delete trade.s.names[o.id];
        continue;
      }
      o.master = first.i;
      for (const p of l.slice(1, 4)) this.#takes(o, h, p, true);
      while (nobody && h.men.length < 3) this.#stranger(o, h, n, true);
      h.coin += trade.purses.take(n.id, min(60, 0.04 * trade.purses.of(n.id))); // the first day it is easy to give
      // the robbery that was one too many, and whoever it took
      const e = trade.note('took a vow', n, { by: n.id, to: o.id, name: first.n, ...trade.residents.soul(first), what: o.name, of: f.name ?? undefined, god: f.to, k: lost.length, n: h.men.length, lost: why.name ?? undefined, why: because(why.id), w: 3 }); // prettier-ignore
      o.e = e?.id;
      return;
    }
  }
  #stranger(o, h, n, white) {
    const N = this.trade.s.nodes[n.id];
    if (!(N.folk > 8)) return null;
    N.folk -= 1;
    const m = this.#man(o, { white });
    m.from = n.id;
    h.men.push(m);
    return m;
  }
  // One that was there before anybody looked. Who they were is their own business.
  #past() {
    const { trade } = this,
      l = this.faiths.filter(f => trade.node[f.node].kind === 'city');
    if (!l.length || this.r() > SWORN.past) return;
    const f = this.trade.one('sworn', l),
      years = 2 + floor(30 * this.r()),
      o = this.#makes(f, f.node, { since: floor(trade.day) - years * YEAR, fame: 0.45 + 0.3 * this.r() }),
      other = trade.set.nodes.find(n => n.kind === 'city' && n.id !== f.node && trade.route(f.node, n.id));
    o.houses[0].since = o.since;
    if (other)
      o.houses.push({
        node: other.id,
        coin: 0,
        store: NONE(),
        men: [],
        since: o.since + floor(years * YEAR * 0.4),
      });
    const seat = this.serfs.past(o);
    if (seat) o.houses.push({ node: seat.node, coin: 0, store: NONE(), men: [], since: o.seat.since });
    for (const h of o.houses) {
      const k = 4 + floor(3 * this.r());
      for (let i = 0; i < k; i++)
        h.men.push(this.#man(o, { white: i < k - 1, since: o.since, from: h.node }));
      h.coin += trade.purses.take(h.node, min(150, 0.05 * trade.purses.of(h.node)));
    }
    o.master = o.houses[0].men[0].i;
  }

  // ---------------------------------------------------------------- every morning
  dawn() {
    const { trade } = this,
      day = floor(trade.day);
    if (this.s.from === undefined) ((this.s.from = day), this.#past());
    this.#begins();
    for (const o of [...this.list]) {
      const all = this.all(o);
      if (!all.length || !o.houses.length) {
        this.#ends(o, all.length ? 'nowhere' : 'nobody');
        continue;
      }
      if (!all.some(m => m.i === o.master)) this.#follows(o, all);
      o.fame *= 0.994;
      for (const h of [...o.houses]) this.#lives(o, h, day);
      this.serfs.dawn(o, day);
      for (const h of o.houses) this.#deals(o, h);
      if (this.list.includes(o) && o.houses.length) {
        this.#rides(o);
        if (o.houses.length > 1) (this.#evens(o), this.#hauls(o));
        if ((day + num(o.id)) % 12 === 0) this.#grows(o, all.length);
        for (const side of trade.sides) this.#crown(o, side, day);
      }
    }
    this.#late(day);
  }
  #follows(o, all) {
    const m = all.reduce((a, b) => (b.since < a.since ? b : a)),
      n = this.trade.node[o.houses[0].node],
      had = o.master;
    o.master = m.i;
    if (had !== null)
      o.e = this.#note('leads the order now', n, o, { by: o.id, head: m.n, soul: m.i, w: 1 })?.id ?? o.e;
  }
  #lives(o, h, day) {
    const { trade } = this,
      n = trade.node[h.node],
      N = trade.s.nodes[h.node],
      eats = SWORN.eats * h.men.length,
      mine = min(eats, h.store.food), // what was grown for them goes first
      food = min(eats - mine, max(0, N.stock.food - 2));
    // they pay for what they eat, as anybody does
    const own = this.#own(o),
      paid = min(h.coin, food + SWORN.keep * h.men.length + 0.01 * max(0, own - SWORN.hoard));
    h.store.food -= mine;
    N.stock.food -= food;
    h.coin -= paid;
    trade.purses.put(h.node, paid);
    for (const m of h.men) {
      m.hp = min(TIERS[m.tier].hp, m.hp + 0.2);
      if (m.hp > 0.5) delete m.down;
      if (!m.white && day - m.since >= SWORN.squire) this.#cloaks(o, h, m, n);
    }
    h.coin += trade.purses.take(h.node, SWORN.alms * o.fame * trade.purses.of(h.node));
    // whoever wants to be one of them
    const all = this.all(o).length,
      room = min(SWORN.men, 5 + 18 * o.fame, 3 + this.#own(o) / 9);
    if (all < room && this.r() < 0.02 + 0.07 * o.fame) {
      const [p] = this.#whom(n, this.#faithful(o, h.node), 4),
        m = p ? this.#takes(o, h, p, false) : trade.residents.any(h.node, 0.5) ? null : this.#stranger(o, h, n, false); // prettier-ignore
      if (m) {
        trade.note('joined the order', n, { by: h.node, to: o.id, name: m.n, ...trade.residents.soul(m), what: o.name, n: all + 1, w: 1, why: because(o.e) }); // prettier-ignore
        trade.lives.happened({ who: [m.i], thing: o.name, did: 'swore to', wonder: 0.3, good: 0.3, loss: 0.2, place: n.name }); // prettier-ignore
      }
    }
  }
  // In a place where their own people live, one of those.
  #faithful(o, node) {
    return this.also().find(f => f.to === o.faith.to && f.node === node)?.who;
  }
  // The day somebody gets the white cloak, and the mail with it: that is iron, and somebody is paid for it.
  #cloaks(o, h, m, n) {
    const N = this.trade.s.nodes[h.node],
      iron = 2;
    if (N.stock.iron < iron || h.coin < 6) return;
    N.stock.iron -= iron;
    h.coin -= 4;
    this.trade.purses.put(h.node, 4);
    Object.assign(m, { white: true, tier: 4 });
    this.trade.note('was given the cloak', n, { by: h.node, to: o.id, name: m.n, soul: m.i, what: o.name, w: 0, why: because(o.e) }); // prettier-ignore
  }

  // ---------------------------------------------------------------- on the road
  // So many of a house set out. One always stays with the chest.
  #sets(o, h, k, more) {
    const { trade } = this,
      l = h.men.filter(m => m.hp > 0.8 * TIERS[m.tier].hp).sort((a, b) => b.tier - a.tier).slice(0, min(k, h.men.length - 1)); // prettier-ignore
    if (l.length < 2) return null;
    const p = trade.out('sworn', o.id, h.node, { men: l, sworn: o.id, ...more });
    if (!p) return null;
    h.men = h.men.filter(m => !l.includes(m));
    return p;
  }
  // To wherever the road is said to be worst, as far as the house has heard.
  #rides(o) {
    const { trade } = this;
    for (const h of o.houses) {
      if (h.men.length < 4 || trade.s.parties.some(p => p.sworn === o.id && p.from === h.node)) continue;
      let best = null,
        v = 0.12;
      const gone = trade.s.nodes;
      for (const n of trade.set.nodes) {
        if (n.id === h.node || n.kind === 'farm' || !(gone[n.id].folk > 4) || D(n, trade.node[h.node]) > 4500) continue; // prettier-ignore
        const way = trade.route(h.node, n.id),
          bad = way?.reduce((a, [i]) => a + trade.roadword.bad(h.node, i), 0) ?? 0;
        // and where nobody has dared to set out, they have been asked for
        const w = bad + (gone[n.id].wary > trade.day ? 0.4 : 0);
        if (way && w > v) ((best = n), (v = w));
      }
      if (!best && this.r() < 0.12) best = trade.one('sworn', trade.set.nodes.filter(n => n.kind === 'town' && gone[n.id].folk > 4 && D(n, trade.node[h.node]) < 3000)); // prettier-ignore
      if (best && best.id !== h.node)
        this.#sets(o, h, 3 + round(2 * min(1, v)), { to: best.id, errand: 'round' });
    }
  }
  // Coin from where there is much of it to where there is hardly any, with enough of them round it. That is what robbers dream of.
  #evens(o) {
    const l = [...o.houses].sort((a, b) => b.coin - a.coin),
      [a, b] = [l[0], l.at(-1)],
      n = floor((a.coin - b.coin) / 2);
    if (n < 30 || b.coin > 0.5 * a.coin || a.men.length < 3) return;
    if (this.out(o).some(p => p.errand === 'coin') || this.r() > 0.25) return;
    const p = this.#sets(o, a, 5, { to: b.node, errand: 'coin', wagon: true });
    if (!p) return;
    a.coin -= n;
    p.coin = n;
    o.e = this.#note('carried the coin', this.trade.node[a.node], o, { node: a.node, to: b.node, n, k: p.men.length, w: 1 })?.id ?? o.e; // prettier-ignore
  }
  // Another house, in a place the carts go to, once there are enough of them and there is something to build it with.
  #grows(o, all) {
    const { trade } = this,
      own = this.#own(o),
      a = [...o.houses].sort((p, q) => q.men.length - p.men.length)[0],
      on = this.out(o).some(p => p.errand === 'house');
    if (on || o.houses.length >= SWORN.houses || all < 4 * o.houses.length + 1 || own < 35 || a.coin < 25)
      return;
    const l = trade.set.nodes
        .filter(n => n.kind !== 'farm' && trade.s.nodes[n.id].folk > 14 && !this.at(n.id) && trade.route(a.node, n.id))
        .map(n => [(n.kind === 'city' ? 3 : 1) + 2 * trade.roadword.bad(n.id, trade.route(n.id, a.node)?.[0]?.[0]) - D(n, trade.node[a.node]) / 4000, n]), // prettier-ignore
      seat = o.seat ? null : this.serfs.site(a.node), // a place of their own goes before any other
      to = seat
        ? trade.node[seat.node]
        : l.sort((p, q) => q[0] - p[0] || (p[1].id < q[1].id ? -1 : 1))[0]?.[1];
    if (!to) return;
    const p = this.#sets(o, a, 3, { to: to.id, errand: 'house', ...(seat && { seat }) });
    if (!p) return;
    p.coin = min(20, a.coin);
    a.coin -= p.coin;
  }
  // They are where they were going, or home. True: that was all.
  arrives(p) {
    const { trade } = this,
      o = this.of(p.sworn),
      h = o?.houses.find(h => h.node === p.to),
      n = trade.node[p.to];
    if (!o || !o.houses.length) return (this.#scatters(p, o), true);
    if (h) return (this.#enters(o, h, p), true);
    if (p.homeward) {
      // that house is no more
      p.from = o.houses[0].node;
      trade.back(p);
      return true;
    }
    if (p.errand === 'house' && !this.at(p.to)) {
      o.houses.push({ node: p.to, coin: 0, store: NONE(), men: [], since: floor(trade.day) });
      this.#enters(o, o.houses.at(-1), p);
      if (p.seat && !o.seat && !this.serfs.near(p.seat.x, p.seat.z, 500)) {
        this.serfs.founds(o, p.seat);
        o.e = this.#note('began to build', o.seat, o, { node: n.id, w: 2 })?.id ?? o.e;
      } else o.e = this.#note('opened a house', n, o, { node: n.id, w: 2, n: o.houses.length })?.id ?? o.e;
      return true;
    }
    if (p.errand === 'round' && !p.turned) {
      this.serfs.looks(o, p.to);
      // so they are seen there, and wait for whoever wants company
      p.turned = true;
      p.wait = SWORN.stays;
      trade.s.nodes[p.to].wary = 0;
      p.px = p.x;
      p.pz = p.z;
      return true;
    }
    trade.back(p);
    return true;
  }
  #enters(o, h, p) {
    const { trade } = this,
      N = trade.s.nodes[h.node];
    h.coin += p.coin ?? 0;
    p.coin = 0;
    // what they have taken from robbers is for whoever lives there
    const into = p.errand === 'goods' ? h.store : N.stock;
    for (const k of GOODS) ((into[k] += p.load[k] ?? 0), p.errand === 'goods' && (o.dealt.moved += p.load[k] ?? 0), (p.load[k] = 0)); // prettier-ignore
    h.men.push(...p.men.filter(m => m.hp > 0 && m.sworn === o.id));
    for (const m of p.men) delete m.fit;
    p.men = p.men.filter(m => m.sworn !== o.id);
    trade.s.parties = trade.s.parties.filter(q => q !== p);
  }
  // ---- with somebody's cart
  // Whether anybody of them is there who would go along: the party that waits in the place, or the house.
  #offers(node, feared) {
    const p = this.trade.s.parties.find(p => p.kind === 'sworn' && p.errand === 'round' && p.turned && !p.homeward && p.wait > 0 && p.to === node && !p.fight); // prettier-ignore
    if (p) return { p, k: p.men.length };
    const at = this.at(node);
    return at && feared > 0.25 && at[1].men.length > 3
      ? { o: at[0], h: at[1], k: min(3, at[1].men.length - 2) }
      : null;
  }
  // How much of their fear the company takes from those who drive: 1 where there is none.
  eases(node, feared) {
    return this.#offers(node, feared) ? 0.35 : 1;
  }
  // They walk beside it from here on. feared: what is said of the road.
  joins(cart, node, feared) {
    const q = this.#offers(node, feared);
    if (!q || cart.men.some(m => m.sworn)) return 0;
    let l;
    if (q.p) {
      l = q.p.men;
      q.p.men = [];
      if (q.p.coin) cart.coin = (cart.coin ?? 0) + q.p.coin;
      this.trade.s.parties = this.trade.s.parties.filter(p => p !== q.p);
    } else {
      l = q.h.men.filter(m => m.hp > 0.8 * TIERS[m.tier].hp).slice(0, q.k);
      q.h.men = q.h.men.filter(m => !l.includes(m));
    }
    if (!l.length) return 0;
    cart.men.push(...l);
    cart.count = cart.men.length;
    cart.with = l[0].sworn;
    return l.length;
  }
  // The cart is home, or is no more: those of them who are left walk back by themselves. Asked before it is taken off the road.
  parts(p) {
    const { trade } = this,
      l = p.men.filter(m => m.sworn && m.hp > 0);
    if (!l.length || p.kind === 'sworn') return;
    p.men = p.men.filter(m => !l.includes(m));
    const o = this.of(l[0].sworn);
    if (!o) return;
    this.#walks(o, l, { id: null, x: p.x, z: p.z });
    if (p.homeward && p.coin > 0 && trade.node[p.to]) {
      const n = p.coin * SWORN.gift,
        h = this.#near(o, p);
      p.coin -= n;
      if (h) h.coin += n; // it is brought to them
      this.#famed(o, 0.03);
    }
  }
  #near(o, at) {
    return [...o.houses].sort((a, b) => D(this.trade.node[a.node], at) - D(this.trade.node[b.node], at))[0];
  }
  #walks(o, men, at) {
    const h = this.#near(o, at);
    if (!h) return void this.#scatters({ men, x: at.x, z: at.z }, o);
    const n = this.trade.node[h.node];
    if (D(n, at) < 5) return void h.men.push(...men);
    this.trade.out('sworn', o.id, { id: h.node, x: at.x, z: at.z }, { men, sworn: o.id, errand: 'home', homeward: true, to: h.node, goal: [n.x, n.z] }); // prettier-ignore
  }
  // Somebody of them gets up from a bed (borne.js).
  healed(m, n) {
    const o = this.of(m.sworn);
    delete m.down;
    delete m.bad;
    m.hp = max(m.hp, 0.9);
    if (o) this.#walks(o, [m], n);
  }
  // What it is worth that they stand together: nothing for one alone, and a third for five.
  team(p) {
    let n = 0,
      all = 0;
    for (const m of p.men) if (m.hp > 0 && m.down === undefined) (all++, (n += !!m.sworn));
    return n < 2 ? 1 : 1 + (min(0.35, 0.09 * (n - 1)) * n) / all;
  }
  // They do not run because most of them are down; only when it is hopeless. us, them: what each side is still worth.
  stands(p, us, them) {
    return p.kind === 'sworn' && us * 3 > them;
  }
  // Would they go for those robbers?
  dares(p, us, them) {
    return p.kind === 'sworn' && p.errand !== 'coin' && p.errand !== 'goods' && us > them * 0.8;
  }
  // One of them is dead.
  falls(m) {
    const o = this.of(m.sworn);
    if (this.trade.lives.past(m.i)) this.trade.residents.mourns(m.i, 'robbers');
    if (o) o.fell = (o.fell ?? 0) + 1;
  }
  // A fight of theirs is over: e, its deed.
  fought(won, lost, e) {
    for (const p of [won, lost]) {
      const o = this.of(p.sworn ?? p.with);
      if (!o) continue;
      if (e) o.e = e.id;
      if (p === won && lost.gang) this.#famed(o, 0.08);
    }
  }
  // A gang is no more, and they did it: what was on its head is theirs, as it would be anybody's.
  broke(by, prices) {
    const o = this.of(by),
      best = prices.sort((a, b) => b.coin - a.coin)[0];
    if (!o) return;
    this.#famed(o, 0.2);
    const h = o.houses[0];
    if (best && h) h.coin += this.trade.purses.take(this.trade.set.sides[best.side].seat, best.coin);
  }

  // ---------------------------------------------------------------- goods that are here and are wanted there
  // What a place could spare of something, and what it lacks (below 0), by what it does with it (trade.js).
  #spare(node, k) {
    const { trade } = this,
      n = trade.node[node],
      K = trade.s.nodes[node].stock,
      folk = trade.s.nodes[node].folk;
    if (k === 'food') return n.own ? 0 : n.kind === 'city' ? (K.food > 420 ? 6 : K.food < 90 ? -14 : 0) : K.food > 34 ? 5 : K.food < 9 ? -8 : 0; // prettier-ignore
    if (n.kind !== 'city') return k === n.craft ? (K[k] > 17 ? min(8, K[k] - 15) : 0) : k === 'wares' && K.wares < 0.08 * folk ? -2 : 0; // prettier-ignore
    if (k === 'wares') return K.wares > 30 ? 5 : 0;
    return K[k] > 18 ? min(8, K[k] - 16) : K[k] < 8 ? K[k] - 10 : 0;
  }
  // They buy what there is too much of, as far as their own coin goes, and sell what is wanted.
  #deals(o, h) {
    const { trade } = this,
      K = trade.s.nodes[h.node].stock;
    for (const k of GOODS) {
      const v = this.#spare(h.node, k),
        kept = this.#promised(o, h, k);
      if (v > 0 && h.store[k] < 24) {
        const n = min(v, max(0, min(h.coin - 10, this.#own(o) - 15)) / (WORTH[k] * SWORN.under));
        if (n < 0.5) continue;
        K[k] -= n;
        h.store[k] += n;
        h.coin -= n * WORTH[k] * SWORN.under;
        trade.purses.put(h.node, n * WORTH[k] * SWORN.under);
      } else if (v < 0) this.#sells(o, h, k, min(-v, h.store[k] - kept));
    }
  }
  // Gives how much was sold: no more than can be paid for.
  #sells(o, h, k, n) {
    const { purses, s } = this.trade,
      each = WORTH[k] * SWORN.over;
    n = min(n, (purses.of(h.node) * 0.3) / each);
    if (!(n > 0.01)) return 0;
    h.coin += purses.take(h.node, n * each);
    h.store[k] -= n;
    s.nodes[h.node].stock[k] += n;
    o.dealt.sold += n;
    return n;
  }
  // What somebody with a letter is waiting for there.
  #promised(o, h, k) {
    return this.letters.reduce(
      (n, l) => n + (l.o === o.id && l.what === k && (l.to ?? h.node) === h.node ? l.n - l.cut : 0),
      0,
    );
  }
  // One city would send a cart of something to the other, and there is a house in both. If there is enough of it in the house over there it is handed out there, and what
  // was to go on the cart stays here, for the next who wants it here. Nothing has been on the road, and both have saved a cart. Gives how much.
  swaps(from, to, k, n) {
    const [a, b] = [this.at(from), this.at(to)];
    // where they have it over there already nobody would pay for it, nor is there a cart worth sending
    if (!a || !b || a[0] !== b[0] || this.trade.s.nodes[to].stock[k] > 12 || a[1].store[k] > 60) return 0;
    const [o, A] = a,
      [, B] = b,
      { trade } = this;
    n = min(n, B.store[k] - this.#promised(o, B, k), (A.coin - 5) / (WORTH[k] * SWORN.under));
    if (n < 5) return 0;
    n = this.#sells(o, B, k, n);
    const pays = n * WORTH[k] * SWORN.under;
    trade.s.nodes[from].stock[k] -= n;
    A.store[k] += n;
    A.coin -= pays;
    trade.purses.put(from, pays);
    if (n > 5 && !(trade.day - (o.said ?? -99) < 24)) {
      o.said = floor(trade.day);
      this.#note('sold without a cart', trade.node[to], o, { node: to, from, goods: [k], n: round(n), w: 1 });
    }
    return n;
  }
  // What is wanted at a house and is not there comes from the nearest one that has it, and with enough of them round it.
  #hauls(o) {
    const { trade } = this;
    if (this.out(o).some(p => p.errand === 'goods')) return;
    for (const h of o.houses)
      for (const k of GOODS) {
        const wants = max(0, -this.#spare(h.node, k)) + this.#promised(o, h, k) - h.store[k];
        if (wants < 2) continue;
        const from = o.houses
          .filter(
            g =>
              g !== h &&
              g.men.length > 2 &&
              g.store[k] - this.#promised(o, g, k) >= min(4, wants) &&
              trade.route(g.node, h.node),
          ) // prettier-ignore
          .sort(
            (a, b) => D(trade.node[a.node], trade.node[h.node]) - D(trade.node[b.node], trade.node[h.node]),
          )[0];
        const p = from && this.#sets(o, from, 3, { to: h.node, errand: 'goods', wagon: true });
        if (!p) continue;
        p.load[k] = min(24, max(wants, 12), from.store[k] - this.#promised(o, from, k));
        from.store[k] -= p.load[k];
        return;
      }
  }

  // ---------------------------------------------------------------- coin that is here and is wanted there
  // What of the chests is their own.
  #own(o) {
    return (
      o.houses.reduce((n, h) => n + h.coin, 0) -
      this.letters.reduce((n, l) => n + (l.o === o.id && l.what === 'coin' ? l.n - l.cut : 0), 0)
    );
  }
  // What they take for it: more on a road that is feared.
  cut(node, to) {
    const [a, b] = SWORN.cut,
      way = to ? this.trade.route(node, to) : null,
      bad = way ? way.reduce((v, [i]) => v + this.trade.roadword.bad(node, i), 0) : max(0, ...Object.values(this.trade.roadword.at(node) ?? {}).map(v => v[0])); // prettier-ignore
    return a + (b - a) * min(1, bad / 1.2);
  }
  #has(h, what) {
    return what === 'coin' ? h.coin : h.store[what];
  }
  #puts(h, what, n) {
    if (what === 'coin') h.coin += n;
    else h.store[what] += n;
  }
  // Somebody leaves coin with them, or goods (what). who: 'you' or a place. It is handed over by whoever calls this; the letter is what they have for it.
  leaves(node, who, n, o = {}) {
    const { what = 'coin' } = o,
      at = this.at(node);
    if (!at || !(n > 0)) return null;
    const { trade } = this,
      k = this.cut(node, o.to),
      cut = who === 'you' ? max(1, round(n * k)) : n * k;
    if (n <= cut) return null;
    this.#puts(at[1], what, n);
    const e = who === 'you' ? this.#note('left coin with them', trade.node[node], at[0], { of: 'you', node, what, n, k: cut, w: 1 }) : null,
      l = { id: trade.s.next++, o: at[0].id, at: node, what, n, cut, who, day: floor(trade.day), ...(o.to && { to: o.to }), ...(o.p && { p: o.p }), ...(e && { e: e.id }) }; // prettier-ignore
    this.s.letters.push(l);
    return l;
  }
  // A letter is shown at one of their houses. Gives what is paid for it: no more than there is, and the rest stays on the letter. At the same house it costs nothing.
  pays(l, node) {
    const at = this.at(node);
    if (!at || at[0].id !== l.o) return 0;
    const [o, h] = at;
    if (node === l.at && l.cut) l.cut = 0;
    const due = l.n - l.cut,
      there = max(0, this.#has(h, l.what)),
      got = l.who === 'you' ? floor(min(due, there)) : min(due, there);
    this.#puts(h, l.what, -got);
    l.n -= got;
    if (l.n - l.cut < 0.01) this.s.letters.splice(this.letters.indexOf(l), 1);
    if (got > 0) this.#famed(o, 0.005);
    if (l.who === 'you' && got) this.#note('paid on a letter', this.trade.node[node], o, { of: 'you', node, what: l.what, n: got, left: round(l.n - l.cut), from: l.at, w: 1, why: l.e }); // prettier-ignore
    return got;
  }
  // A cart has been paid, and there is a house here and one where it is going: then the coin stays, and the letter goes.
  letter(p, from, to) {
    const a = this.at(from),
      b = this.at(to);
    if (!a || !b || a[0] !== b[0] || !(p.coin > 4)) return;
    // and only if it can be paid over there, with what has been promised there already
    if (
      b[1].coin <
      p.coin + this.letters.reduce((n, l) => n + (l.who === to && l.what === 'coin' ? l.n : 0), 0)
    )
      return;
    // only where they have any reason to: on a road nobody talks about one takes one's own coin home
    const bad = (this.trade.route(from, to) ?? []).reduce(
      (v, [i]) => v + this.trade.roadword.bad(from, i),
      0,
    );
    if (bad < 0.1 && this.r() > 0.4) return;
    if (this.leaves(from, to, p.coin, { to, p: p.id })) p.coin = 0;
  }
  shown(p, node) {
    for (const l of this.letters.filter(l => l.p === p.id && l.who === node)) {
      this.trade.purses.put(node, this.pays(l, node));
      delete l.p; // and if there was not enough, they ask again
    }
  }
  // Letters whose cart never came: the coin was never on the road, and it is paid to whoever asks for it.
  #late(day) {
    for (const l of [...this.letters]) {
      if (l.who === 'you' || day - l.day < 6 || this.trade.party(l.p)) continue;
      const h = this.at(l.who)?.[0].id === l.o ? l.who : l.at,
        n = this.pays(l, h);
      this.trade.purses.put(l.who, n);
      if (l.p && n > 1) this.trade.note('paid on a letter', this.trade.node[h], { by: l.o, name: this.of(l.o)?.name, of: l.who, node: h, n: round(n), from: l.at, lost: true, w: 1, why: because(this.trade.s.nodes[l.who]?.missed?.e ?? l.e) }); // prettier-ignore
      delete l.p;
    }
  }

  // ---------------------------------------------------------------- whoever rules
  #crown(o, side, day) {
    const { trade } = this,
      { seat } = trade.set.sides[side],
      h = o.houses.find(h => h.node === seat),
      S = trade.s.sides[side],
      R = trade.courts[side]?.will('coin'),
      owed = o.owed[side],
      n = trade.node[seat],
      ease = trade.purses.ease(n);
    if (!R || S.ruler?.you || (day + num(o.id)) % 8) return;
    if (!owed) {
      // a war costs more than a city has, and there stands a chest
      const own = this.#own(o);
      if (!h || own < 70 || h.coin < 60 || !(trade.atWar(side, trade.sides.find(x => x !== side)) || ease < 0.55) || this.r() > 0.3) return; // prettier-ignore
      const k = floor(min(h.coin * 0.6, own * 0.5));
      h.coin -= k;
      trade.purses.put(seat, k);
      const e = this.#note('lent to the crown', n, o, {
        to: side,
        node: seat,
        n: k,
        who: S.ruler?.name,
        w: 2,
      });
      o.owed[side] = { n: k, day, e: e?.id };
      return;
    }
    if (day - owed.day < SWORN.lent) return;
    const hard = R.greed * (1.2 - R.just) * (0.6 + 0.8 * R.bold); // whether it would sooner have the whole chest
    if (h && hard > 0.42 && this.r() < 0.25) return this.#seized(o, h, side, owed);
    if (ease < 0.4) return;
    const back = trade.purses.take(seat, min(owed.n * 1.1, trade.purses.of(seat) * 0.2)),
      g = h ?? o.houses[0];
    g.coin += back;
    owed.n -= back / 1.1;
    if (owed.n > 1) return;
    delete o.owed[side];
    o.e = this.#note('the crown paid them back', n, o, { to: side, node: seat, who: S.ruler?.name, w: 1, why: owed.e })?.id ?? o.e; // prettier-ignore
  }
  // At first light there are soldiers at the door. Whoever owes nobody anything is rich.
  #seized(o, h, side, owed) {
    const { trade } = this,
      n = trade.node[h.node],
      k = h.coin,
      S = trade.s.sides[side];
    o.houses = o.houses.filter(q => q !== h);
    delete o.owed[side];
    trade.purses.put(h.node, k);
    h.coin = 0;
    for (const g of GOODS) trade.s.nodes[h.node].stock[g] += h.store[g];
    const e = this.#note('the order was seized', n, o, { by: side, to: o.id, name: S.ruler?.name, what: o.name, node: h.node, n: round(k), k: h.men.length, w: 3, why: owed.e }); // prettier-ignore
    o.e = e?.id ?? o.e;
    o.fame *= 0.8;
    // some of them open the door with a sword in the hand
    const fall = h.men.filter(() => this.r() < 0.2);
    for (const m of fall) (trade.s.dead++, this.falls(m));
    S.men = max(6, S.men - fall.length);
    const l = h.men.filter(m => !fall.includes(m));
    h.men = [];
    if (l.length) this.#walks(o, l, { x: n.x + 60, z: n.z });
  }
  // Their seat is lost (serfs.js): what was in its chest is gone with those who took it, and whoever of them is left walks to another house.
  loses(o, h) {
    const { trade } = this,
      n = trade.node[h.node],
      l = h.men;
    trade.purses.put(h.node, h.coin);
    h.coin = 0;
    for (const k of GOODS) trade.s.nodes[h.node].stock[k] += h.store[k];
    h.men = [];
    o.houses = o.houses.filter(q => q !== h);
    o.fame *= 0.7;
    if (l.length) this.#walks(o, l, { x: n.x + 60, z: n.z });
  }
  // ---- and the end of it
  #ends(o, how) {
    this.serfs.ends(o);
    const { trade } = this,
      at = trade.node[o.houses[0]?.node ?? o.faith.node];
    const e = this.#note('the order is no more', at, o, {
      to: o.id,
      how,
      n: floor((trade.day - o.since) / YEAR),
      w: 3,
    });
    // what is in the chests is for those who have a letter, as long as it lasts
    for (const l of this.letters.filter(l => l.o === o.id)) {
      for (const h of o.houses) {
        if (l.who === 'you') continue;
        const n = min(l.n, h.coin);
        h.coin -= n;
        l.n -= n;
        trade.purses.put(l.who, n);
      }
      if (l.who === 'you') {
        trade.note('a letter is worth nothing', at, { by: o.id, name: o.name, of: 'you', n: round(l.n), w: 2, why: because(e?.id, l.e) }); // prettier-ignore
      }
    }
    this.s.letters = this.letters.filter(l => l.o !== o.id);
    for (const h of o.houses) {
      trade.purses.put(h.node, h.coin);
      h.coin = 0;
      for (const k of GOODS) trade.s.nodes[h.node].stock[k] += h.store[k];
    }
    for (const p of this.out(o)) {
      this.#scatters(p, o);
      trade.s.parties = trade.s.parties.filter(q => q !== p);
    }
    this.s.list = this.list.filter(q => q !== o);
  }
  // No house to go to. Those who were somebody somewhere go home; and some of the others have learned nothing but this.
  #scatters(p, o) {
    const { trade } = this,
      l = p.men.filter(m => m.hp > 0),
      at = trade.nearNode(p),
      bad = l.filter(m => !trade.lives.past(m.i) || this.r() < 0.15);
    if (p.coin) (trade.purses.put(at.id, p.coin), (p.coin = 0));
    if (bad.length > 2 && this.r() < 0.35) {
      const lair = [...trade.set.lairs].sort((a, b) => hypot(a[0] - p.x, a[1] - p.z) - hypot(b[0] - p.x, b[1] - p.z))[0]; // prettier-ignore
      const g =
        lair &&
        trade.joinUp(
          { x: lair[0], z: lair[1] },
          bad[0].n,
          bad.slice(0, 1).map(m => m.n),
        );
      if (g) {
        g.men = bad.map(({ sworn, white, since, ...m }) => ({ ...m, tier: min(3, m.tier) }));
        g.men[0].boss = true;
        trade.note('took to the road they had kept', g, { by: g.id, name: g.boss, of: o?.name, n: bad.length, w: 2, why: because(o?.e) }); // prettier-ignore
        for (const m of bad) l.splice(l.indexOf(m), 1);
      }
    }
    for (const m of l) {
      const home = trade.node[m.from] ? m.from : at.id;
      if (trade.lives.past(m.i)) trade.residents.enters(m.i, home, { name: m.n, why: 'homesick' });
      else trade.s.nodes[at.id].folk += 1;
    }
    p.men = [];
  }

  // ---------------------------------------------------------------- whoever is playing
  // They have killed some of them, or robbed them: k of them dead.
  wronged(p, k) {
    const o = this.of(p.sworn ?? p.with);
    if (o) o.cross = floor(this.trade.day);
  }
  willing(o) {
    return !(this.trade.day - (o.cross ?? -999) < YEAR);
  }
  cross(id) {
    const o = this.of(id);
    return !!o && !this.willing(o);
  }
  // What they would sell of something at a house to whoever asks; and the sale: n of it goes in for so much coin, or comes out where both are below 0.
  spare(o, h, k) {
    return max(0, h.store[k] - this.#promised(o, h, k));
  }
  buys(h, k, n, coin) {
    h.store[k] += n;
    h.coin -= coin;
  }
  // For whoever draws it, or asks: everybody who stands about at a house.
  get lodges() {
    return this.list.flatMap(o => o.houses.map(h => ({ o, h, n: this.trade.node[h.node] })));
  }
}
// How strange their sign would look on anybody else: what they do when they pray, for whoever tells of it.
export const prays = f => `${ACTS[f.act]?.does ?? 'kneel'} before ${TO[f.to].one}`;
