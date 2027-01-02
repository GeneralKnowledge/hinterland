// Whoever is hurt on the road and cannot walk: nobody is left lying there (Reuben, 29 December 2026). Of those who go down in a fight some are dead, and some only
// lie there. Their own people pick them up when it is over: on to the cart, if they have one, or on two poles and a cloak between two of them, at a walk, to the next town
// or village on their way, where they are nursed and get well, or do not. Whoever had to run comes back when those they ran from have gone. And whoever lies there with
// nobody left is found by the next who come by; somebody alone who cannot carry them says so in the nearest place, and two come out from there; as they do when somebody
// is expected and does not come.
// Part of trade.js, which asks here at the few points where it matters. No picture in here: that is hinterland/js/borne.js, and base/litter.js.
//   on a man in party.men   down: the day since when he cannot walk; bad: 0 to 1, how bad it is; bound: his own have seen to him; why: the fight he fell in
//   kind 'left'             a party of those who lie there. of: the party that will come back for them; foe: whom it waits for to go; band: the gang they are of
//   kind 'helpers'          two who have come out for somebody. fetch, on any party: the one it is on its way to
//   able(p), hurt(p)        those of a party who can walk and fight, and those who have to be carried
//   share(p)                how they do it: { ride: [m], carried: [[m, in front, behind]], leans: [[m, by whom]], rest: [m] }
//   at(x, z, r)             the party of somebody who lies there alive, or null: what lies about beside them is not anybody's to take
//   minds(x, z, side)       the party that is still with a cart that stands there, or on its way back to it, or null
//   trade.s.abed            [{ m, side, from, at: node, day, ends, dies, why: their 'carried in' }], those who are being nursed
import { TIERS } from './trade.js';
import { because } from './ledger.js';
const { min, max, hypot, floor } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  SEATS = 2, // on a cart, beside what else is on it
  LIVES = 0.55, // of those who go down
  STOP = 4, // steps of trade.js, a minute and a half, to pick somebody up
  CARRY = 27, // metres in a step with somebody between two: hardly slower than without
  GONE = 140, // so far off whoever won has to be
  FINDS = 45,
  MISSED = 0.2, // days until they are missed
  ALONE = 0.45, // days that somebody lies there who is only a little hurt
  STAYS = new Set(['left', 'flight', 'gang', 'host']); // these do not stop for a stranger
export const lies = m => m.down !== undefined;

export class Borne {
  constructor(trade) {
    this.trade = trade;
    // what lies there is still theirs (lies.js) as long as one of them lies beside it, or is on the way back
    trade.withit = L => {
      const ours = p =>
        !L.of || p.side === L.of || p.gang === L.of || p.band === L.of || p.men.some(m => m.side === L.of);
      return trade.s.parties.some(
        p =>
          ours(p) &&
          ((D(p, L) < 60 && p.men.some(m => lies(m) && m.hp > 0)) ||
            (p.fetch && p.goal && hypot(p.goal[0] - L.x, p.goal[1] - L.z) < 60)),
      );
    };
  }
  get abed() {
    return (this.trade.s.abed ??= []);
  }
  able(p) {
    return p.men.filter(m => m.hp > 0 && !lies(m));
  }
  hurt(p) {
    return p.men.filter(m => m.hp > 0 && lies(m));
  }
  // Somebody has got more than they can stand. Whether they only lie there.
  falls(p, m) {
    const { trade } = this;
    if (p.foe === 'you' || trade.r('borne') > LIVES) return false;
    m.hp = 0.05;
    m.down = trade.day;
    m.bad = trade.r('borne');
    trade.onDown?.(p, m);
    return true;
  }
  share(p) {
    const ables = this.able(p),
      list = this.hurt(p),
      out = { ride: [], carried: [], leans: [], rest: [] };
    if (!list.length) return out;
    if (p.kind === 'cart' || p.ran === 'cart') {
      out.ride = p.robbed || p.ran ? [] : list.splice(0, SEATS);
      if (!p.ran) ables.shift(); // whoever leads it has no hand free
    }
    while (list.length && ables.length > 1) out.carried.push([list.shift(), ...ables.splice(0, 2)]);
    if (list.length && ables.length) out.leans.push([list.shift(), ables.shift()]);
    out.rest = list;
    return out;
  }
  // How fast they get on.
  pace(p, v) {
    if (!p.men.some(lies)) return v;
    const s = this.share(p);
    if (s.rest.length || s.leans.length) return min(v, CARRY) * 0.7; // as fast as somebody hobbles
    return s.carried.length ? min(v, CARRY) : v;
  }

  // ---- after a fight
  // Those of one side who lie there while the rest of it has to run, or is no more. Comes back as the party they are now.
  parts(p, foe) {
    const { trade } = this,
      men = this.hurt(p);
    if (!men.length) return null;
    p.men = this.able(p);
    p.count = max(0, (p.count ?? 0) - men.length);
    const L = trade.out('left', p.side, { id: p.from, x: p.x, z: p.z }, { men, of: p.id, foe: foe?.id, band: p.gang, was: p.ran ?? p.kind }); // prettier-ignore
    if (L) p.fit = max(0, (p.fit ?? 0) - L.fit); // what they have on them stays on them (lies.js)
    return L;
  }
  // They have won, and see to their own before anything else.
  sees(p) {
    const l = this.hurt(p);
    if (!l.length) return false;
    for (const m of l) m.bound = 1;
    p.men = [...this.able(p), ...l];
    p.wait = max(p.wait > 1e6 ? 0 : (p.wait ?? 0), STOP);
    p.picks = this.trade.day;
    // whoever is on somebody's heels, or on their round, has something better to do now
    if (['patrol', 'hunters'].includes(p.kind)) this.#seeks(p);
    return true;
  }
  #seeks(p) {
    const { trade } = this,
      n = trade.nearNode(p, q => this.#takes(p, q));
    p.after = null;
    if (!n) return trade.back(p);
    Object.assign(p, { bears: n.id, goal: [n.x, n.z], legs: null, way: null, to: n.id });
  }
  // Whether they can be left with those who live there.
  #takes(p, n) {
    const N = this.trade.s.nodes[n.id];
    return (n.kind === 'city' || n.kind === 'town') && N.folk > 3 && !this.trade.atWar(N.side, p.side);
  }

  // ---- on the way
  // They come through a place, or have arrived there.
  pass(p, id) {
    const { trade } = this,
      n = trade.node[id],
      l = this.hurt(p);
    if (!l.length || !n || p.gang || !this.#takes(p, n)) return false;
    p.men = this.able(p);
    p.count = max(0, (p.count ?? 0) - l.length);
    p.wait = max(p.wait ?? 0, 1);
    trade.lies.sheds(p, TIERS);
    const e = trade.note('carried in', n, { by: m0(l).side ?? p.side, to: id, name: m0(l).n, soul: m0(l).mind ?? m0(l).i, n: l.length, why: because(...l.map(m => m.why)), w: 1 }); // prettier-ignore
    for (const m of l) this.#beds(p, m, id, e);
    return true;
  }
  // e: their 'carried in', which whatever comes of it names
  #beds(p, m, id, e) {
    const { trade } = this,
      late = trade.day - m.down,
      dies = trade.r('borne') < 0.04 + 0.35 * m.bad + 0.15 * min(1, late),
      long = dies ? 0.5 + 4 * trade.r('borne') : 3 + 12 * m.bad;
    this.abed.push({ m, side: m.side ?? p.side, from: m.from ?? p.from, was: m.was ?? p.ran ?? p.kind, at: id, day: trade.day, ends: trade.day + long, dies, why: e?.id ?? m.why }); // prettier-ignore
  }
  arrives(p) {
    if (p.fetch) return this.#fetched(p);
    if (p.gang) return false;
    this.pass(p, p.to);
    if (!p.bears) return false;
    // that was out of their way; now they go home
    p.bears = null;
    p.at = p.to;
    if (p.to === p.from) {
      p.homeward = true;
      return false;
    }
    this.trade.back(p);
    return true;
  }
  #fetched(p) {
    const { trade } = this,
      L = trade.party(p.fetch);
    p.fetch = null;
    if (L) this.#takesUp(p, L);
    if (p.gang) trade.back(p);
    else {
      const h = trade.nearNode(p, q => (this.hurt(p).length ? this.#takes(p, q) : trade.s.nodes[q.id].side === p.side)) ?? trade.node[p.from]; // prettier-ignore
      Object.assign(p, { goal: [h.x, h.z], legs: null, way: null, to: h.id, homeward: true });
    }
    return true;
  }
  #takesUp(p, L) {
    const own = p.id === L.of;
    // strangers remember whose they are
    if (!own) for (const m of L.men) Object.assign(m, { side: L.side, from: L.from, was: L.was });
    p.men.push(...L.men.filter(m => m.hp > 0));
    p.count = (p.count ?? 0) + L.men.length;
    if (L.news) (p.news ??= []).push(...L.news);
    this.trade.lies.joins(p, L);
    L.men = [];
    this.trade.drop(L);
    this.sees(p);
  }

  // ---- those who lie there
  // They stay where they are, and get no better. Asked in every step.
  lies(L) {
    const { trade } = this,
      { s } = trade;
    L.px = L.x;
    L.pz = L.z;
    const foe = trade.party(L.foe);
    if (foe && D(foe, L) < GONE) {
      // whoever ran is not far
      const p = trade.party(L.of);
      if (p && !p.fight && D(p, L) > 110) p.wait = max(p.wait ?? 0, 2);
      return;
    }
    L.foe = null;
    const p = L.of && trade.party(L.of);
    if (p && this.able(p).length) {
      if (p.fight || p.fetch === L.id) return;
      Object.assign(p, { fetch: L.id, goal: [L.x, L.z], legs: null, way: null, wait: 0, after: null });
      return;
    }
    L.of = null;
    // they are expected somewhere, or somebody has heard it: before long two come to look
    if (!L.sent && trade.day - L.men[0].down > MISSED) {
      if (L.band || trade.r('borne') > 0.85) L.sent = 1;
      else this.sends(L);
    }
    for (const q of s.parties) {
      if (STAYS.has(q.kind) || q.fight || q.fetch || q.job || q.own || D(q, L) > FINDS) continue;
      if ((L.asked ??= []).includes(q.id)) continue;
      L.asked.push(q.id);
      if (trade.atWar(q.side, L.side) || (L.band && trade.r('borne') < 0.6)) continue; // a robber, or an enemy: not everybody has pity
      if (q.kind === 'cart' || this.able(q).length > 1) {
        const { goal } = q,
          long = q.legs;
        this.#takesUp(q, L);
        // they had somewhere to go, and go there
        if (!q.bears) Object.assign(q, { goal, legs: long });
        return;
      }
      if (!L.sent) this.sends(L);
    }
  }
  // Two for each of them set out from the nearest place.
  sends(L) {
    const { trade } = this,
      n = trade.nearNode(L, q => this.#takes(L, q));
    if (!n) return null;
    L.sent = 1;
    const men = Array.from({ length: 2 * min(3, L.men.length) }, () => trade.man(0));
    return trade.out('helpers', trade.s.nodes[n.id].side, n, { men, goal: [L.x, L.z], fetch: L.id, dark: 1 }); // prettier-ignore
  }
  // In every step, for whoever has somebody hurt with them.
  worsens(p) {
    const { trade } = this;
    for (const m of this.hurt(p)) {
      const long = (ALONE + 1.1 * (1 - m.bad)) * (m.bound ? 3 : 1);
      if (trade.day - m.down < long) continue;
      m.hp = 0;
      trade.s.dead++;
      this.#buries(m, m.from ?? p.from, m.side ?? p.side, m.was ?? p.was ?? p.ran ?? p.kind, p, m.why);
      trade.honours.dies(m.side ?? p.side, m, p);
      p.count = max(0, (p.count ?? 0) - 1);
      p.men = p.men.filter(o => o !== m);
      trade.lies.sheds(p, TIERS);
      trade.onDeath?.(p, m);
    }
  }
  // why: the id of what they died of, which the town's mourning names
  #buries(m, from, side, was, at, why) {
    const { trade } = this,
      N = trade.s.nodes[from];
    if (m.mind !== undefined || m.sworn) return trade.falls(m);
    if (N?.trader?.name === m.n)
      trade.mourns({ side, from, men: [], kind: 'cart' }, null, { x: at.x, z: at.z }, false, why && { id: why }); // prettier-ignore
    else if (trade.node[from]?.kind === 'city' && was !== 'cart') trade.dies(from, 1, 'war');
  }

  // ---- those who are nursed
  dawn() {
    const { trade } = this,
      { s } = trade;
    s.abed = this.abed.filter(b => {
      if (b.ends > trade.day) return true;
      const n = trade.node[b.at];
      if (b.dies) {
        s.dead++;
        const e = trade.note('died of wounds', n, { by: b.side, to: b.at, name: b.m.n, soul: b.m.mind ?? b.m.i, why: because(b.why), w: 1 }); // prettier-ignore
        this.#buries(b.m, b.from, b.side, b.was, n, e?.id);
        trade.honours.dies(b.side, b.m, n);
      } else {
        if (b.m.sworn) return (trade.sworn.healed(b.m, n), false);
        const S = s.sides[b.side];
        // a soldier is a soldier again
        if (S && b.m.mind === undefined && ['patrol', 'hunters', 'host'].includes(b.was)) S.men++;
      }
      return false;
    });
  }
  // Whether somebody of that name lies in bed somewhere, or is being carried.
  misses(name) {
    const is = m => m.n === name && lies(m) && m.hp > 0;
    return this.abed.some(b => b.m.n === name) || this.trade.s.parties.some(p => p.men.some(is));
  }
  // Whether anybody of that side is still with what stands there, or will be back for it. side: nothing for whoever it is.
  minds(x, z, side, r = 60) {
    const { parties } = this.trade.s,
      near = p => hypot(p.x - x, p.z - z) < r,
      L = this.at(x, z, r);
    if (L && (!side || L.side === side)) return L;
    return parties.find(p => p.kind !== 'gang' && (!side || p.side === side) && this.trade.alive(p).length && (near(p) || (p.goal && p.fetch && hypot(p.goal[0] - x, p.goal[1] - z) < r))) ?? null; // prettier-ignore
  }
  at(x, z, r = 25) {
    return this.trade.s.parties.find(p => p.men.some(m => lies(m) && m.hp > 0) && hypot(p.x - x, p.z - z) < r) ?? null; // prettier-ignore
  }
}
const m0 = l => l[0];
