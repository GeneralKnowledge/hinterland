// A night when it snows so hard that nobody goes on: rules only, nothing here is drawn. Whoever is on the road within reach of an inn (inns.js) turns in there,
// as many as there really are, and has to stay until it is over. Nothing of the evening is written down beforehand: people drink what is in the casks, lose
// what is in their purses, tell what has really happened to them (memory.js), and lose their temper over a debt, a hand of cards, an old wrong or an elbow. Who
// starts hitting is put out into the snow. Then everybody sleeps where there is room: beds first, then chairs, then the floor; and who is too drunk, on the stairs.
// In w.storm of an inn, made when it begins to snow and gone when they leave; chance from the stream 'storm':
//   { since, deep: metres of snow, most, eve: the day whose evening has begun, all: [guest], tale: { i, m, news, day, line }, row: { a, b, why, day, blows }, cards: [i],
//     said: { a: how often each has said something }, pairs: { 'a b': how well two get on, -1..1 } }
//   guest: { i: 0..23 one of tavern.js's regulars, from 24 on whoever came with a cart or a patrol; id: whose life it is, name, kind, party, due: when they get here, far,
//     from: what is near where they were, in: since when they are here, down: since when they lie in the snow, coin, drunk 0..1, ate, tired 0..1, heat: { i: 0..1 },
//     why: { i: what about }, told: [ids of moments], out: since when they stand outside, bed: 'fine', 'bed', 'barn', 'chair', 'floor', 'stairs' once they sleep }
// w.snowed: what is left of the last one: { day, n, deep, saved: [[who, whom]], out: [who], names, friends }.
import { fallen } from './snow.js';
import { REGULARS, OPEN, SHUT, PRICE } from './tavern.js';

export const REACH = 600; // metres somebody goes through it for a roof
const KEEP = 5; // so many moments each of them keeps
// How much there is to tell of something: what was dangerous, hurt, or was done to somebody stays longest.
const weight = (m, day) =>
  !m.facts?.kind
    ? 0
    : ((m.danger ?? 0) + (m.hurt ?? 0) + 0.7 * (m.wrong ?? 0) + 0.5 * (m.good ?? 0) + 0.6 * (m.loss ?? 0)) *
      (0.4 + 0.6 * Math.exp((m.day - day) / 60));
const PACE = 3000, // metres in a day, on a dry road
  SEATS = 22,
  STAIRS = 3,
  CHAIRS = 14,
  FLOOR = 10,
  MORNING = 0.04,
  { min, max, hypot, floor } = Math,
  clamp = v => max(0, min(1, v));

export class Snowed {
  // stairs: whether that house has any
  constructor(inn, stairs) {
    Object.assign(this, { inn, stairs, trade: inn.trade, w: inn.w });
    this.r = () => inn.trade.r('storm');
  }
  get s() {
    return this.w.storm;
  }
  get day() {
    return this.trade.day;
  }
  // What has happened to whom (memory.js). facts: how deep, how near and what for, and what those are called whom nobody else knows.
  get lives() {
    return this.trade.lives;
  }
  #happened({ kind, who, deep, far, near, dark, names, goods, fell, why, ...e }) {
    for (const k of ['danger', 'hurt', 'wrong']) if (e[k]) e[k] = Math.round(20 * e[k]) / 20;
    return this.lives.happened({ ...e, keep: KEEP, who: [who], when: dark ? 'night' : undefined, facts: JSON.parse(JSON.stringify({ kind, deep, far, near, names, goods, fell, why })) }); // prettier-ignore
  }
  get folk() {
    return this.inn.tavern.s.folk;
  }
  // Those who are inside and awake; everybody inside.
  get up() {
    return this.s.all.filter(g => g.in && !g.bed && !g.out);
  }
  get here() {
    return this.s?.all.filter(g => g.in && !g.out) ?? [];
  }
  guest(i) {
    return this.s?.all.find(g => g.i === i);
  }
  name(i) {
    return i < REGULARS ? this.inn.tavern.name(i) : (this.guest(i)?.name ?? 'somebody');
  }
  // What somebody is called who comes up in a story.
  called(id, m) {
    const own = String(id).startsWith(this.inn.id + ':') ? +String(id).slice(this.inn.id.length + 1) : NaN;
    return own < REGULARS ? this.inn.tavern.name(own) : (m?.facts?.names?.[id] ?? /:(\p{Lu}[^:]*)$/u.exec(id)?.[1] ?? this.s?.all.find(g => g.id === id)?.name ?? 'somebody'); // prettier-ignore
  }
  // Their purse: a regular's is tavern.js's.
  purse(g) {
    return g.i < REGULARS ? this.folk[g.i] : g;
  }
  // How quickly somebody flares up.
  hot(g) {
    return g.i < REGULARS ? this.folk[g.i].hot : this.lives.temper(g.id).bold;
  }

  step() {
    const { trade, inn, w } = this,
      { at } = inn,
      u = ((this.day / 96) % 1) + 0;
    if (!this.s && (at.sand || (u < 0.66 && u > 0.05))) return;
    const now = fallen(this.day, trade.s.seed ?? 0, at.x, at.z, at.y ?? 0);
    if (!this.s) {
      if (now.falling < 0.35) return;
      w.storm = { since: this.day, deep: now.deep, most: 0, eve: -1, all: [], tale: null, row: null, cards: [], said: {}, pairs: {} }; // prettier-ignore
      this.#caught();
    }
    const { s } = this,
      h = this.day % 1;
    s.deep = now.deep;
    if (now.falling < 0.2 && h > MORNING && h < OPEN - 0.04) return this.#over();
    this.#road(now.falling);
    this.#arrive(h);
    for (const id of new Set(s.all.filter(g => g.party).map(g => g.party))) {
      const p = trade.party(id);
      if (p) Object.assign(p, { inn: inn.id, camp: false, wait: max(p.wait ?? 0, 2) });
    }
    if (h >= OPEN - 0.05 && s.eve !== floor(this.day)) this.#evening();
    if (h > MORNING && h < SHUT) for (const g of s.all) if (g.bed && g.bed !== 'barn') this.#wake(g);
    s.most = max(s.most, this.here.length);
    this.#hours(h);
  }

  // ---------------------------------------------------------------- who comes
  // Those who sat there already when it began.
  #caught() {
    const N = this.inn.tavern.s.night,
      day = floor(this.day);
    if (N?.day !== day || this.day % 1 > SHUT) return;
    for (const i of N.who) this.#add({ i, id: `${this.inn.id}:${i}`, in: this.day, far: 0, drunk: 0.12 * (N.beer[i] ?? 0) }); // prettier-ignore
    if (N.fight && !N.fight.done) this.inn.tavern.settle();
    this.s.eve = day;
  }
  #add(g) {
    this.s.all.push({ due: this.day, drunk: 0, ate: 0, tired: 0, heat: {}, why: {}, told: [], ...g });
    return this.s.all.at(-1);
  }
  // Whoever is out there with a cart or as a patrol leaves it standing where the snow stopped it, and walks.
  #road(falling) {
    const { trade, inn, s } = this,
      { at } = inn;
    if (falling < 0.35) return;
    for (const p of trade.s.parties) {
      if (!['cart', 'patrol'].includes(p.kind) || p.fight || p.held || p.down || p.after || p.job) continue;
      if (s.all.some(g => g.party === p.id)) continue;
      const far = p.inn === inn.id ? 0 : hypot(p.x - at.x, p.z - at.z);
      if (far > REACH || (p.inn && p.inn !== inn.id) || trade.inns.near(p.x, p.z) !== inn) continue;
      const from = far > 140 ? trade.nearNode(p)?.name : null,
        seller = p.kind === 'cart' && p.from ? trade.s.nodes[p.from]?.trader?.name : null;
      trade.alive(p).forEach((m, k) => {
        const driver = !k && p.kind === 'cart',
          known = driver && seller === m.n && !s.all.some(g => g.id === `trader:${p.from}:${m.n}`); // the same trader comes by again and again, but is not here twice
        if (!known && s.all.some(g => g.id === `man:${m.i}`)) return; // they sit here already, and have been sent for with another cart
        this.#add({
          i: s.all.reduce((v, g) => max(v, g.i), REGULARS - 1) + 1,
          id: known ? `trader:${p.from}:${m.n}` : `man:${m.i}`,
          name: m.n,
          kind: driver ? 'driver' : p.kind === 'cart' ? 'guard' : 'patrol',
          node: p.from ?? undefined,
          party: p.id,
          man: m.i,
          far,
          from,
          due: this.day + (far * (1 + s.deep) * (1 + 0.12 * k)) / PACE,
          coin: trade.purses.take(
            p.from ?? inn.purse,
            driver ? 8 + floor(9 * this.r()) : 2 + floor(5 * this.r()),
          ),
        });
        if (known) this.#before(p.from, m.n);
      });
    }
  }
  // What the book of deeds (ledger.js) knows of a trader and they have not in their life yet: that their cart was stopped.
  #before(node, name) {
    const id = `trader:${node}:${name}`,
      had = this.lives.life(id).moments,
      { ledger } = this.trade,
      died = ledger?.deeds({ kind: 'trader killed' }, 30).find(e => e.node === node || e.by === node)?.day ?? -1; // prettier-ignore
    for (const e of ledger?.deeds({ kind: 'robbed' }, 60) ?? [])
      if (e.node === node && e.day > died && !had.some(m => m.id === e.id))
        this.#happened({ kind: 'robbed', id: e.id, day: e.day, place: this.trade.nearNode(e)?.name, who: id, thing: 'robbers', did: 'gave it up', danger: 0.55, loss: 0.5, goods: e.goods, fell: e.fell }); // prettier-ignore
  }
  // Those who are on foot, and would be somewhere else tonight if they could.
  #evening() {
    const { s, r, inn } = this,
      day = (s.eve = floor(this.day)),
      T = inn.tavern;
    T.s.night = { day, who: [], beer: {}, dice: [], throws: [], fight: null };
    const comes = min(1, 1.25 * inn.comes); // nobody says tonight that they had rather walk on
    for (const p of this.folk) {
      if (p.hurt > day || r() > comes * (0.45 + 0.55 * p.thirst)) continue;
      if (this.guest(p.i)) continue;
      const far = 100 + 700 * r() * r();
      this.#add({ i: p.i, id: `${inn.id}:${p.i}`, far, from: null, due: this.day + 0.18 * r() + (far * s.deep) / PACE }); // prettier-ignore
    }
    for (const g of s.all) if (g.i < REGULARS) T.s.night.who.push(g.i);
    // old scores between them that both remember
    for (const { a, b, won, day: when } of T.s.log) {
      const id = i => `${inn.id}:${i}`,
        had = this.lives.life(id(a)).moments;
      if (!had.some(m => m.facts?.kind === 'fight' && m.day === when))
        this.#happened({ kind: 'fight', day: when, place: inn.name, who: id(won), to: id(won === a ? b : a), did: 'struck', hurt: 0.4, wrong: 0.4 }); // prettier-ignore
    }
  }
  // The way there: what the snow and the dark do to somebody, by how far and how deep. Who falls lies there until somebody comes by.
  #arrive(h) {
    const { s, r, inn } = this,
      dark = h > 0.52 || h < MORNING;
    for (const g of s.all) {
      if (g.in || g.due > this.day) continue;
      const deep = Math.round(100 * s.deep),
        way = clamp((g.far / REACH) * (0.3 + 0.6 * s.deep) * (dark ? 1.25 : 1) * (0.5 + 0.9 * r())),
        base = { day: this.day, place: g.from, far: Math.round(g.far), deep, dark, names: this.#names(g) }; // prettier-ignore
      if (g.down) {
        // found: by the next who came the same way, or by one of her men, who go out with a lantern once somebody is missed
        const by = s.all.find(o => o !== g && o.party && o.party === g.party && !o.down) ?? s.all.find(o => o !== g && o.in > g.down && o.far > g.far * 0.6 && !o.down); // prettier-ignore
        if (!by && this.day - g.down < 0.05) continue;
        const n = floor(r() * this.w.guards.length),
          who = by ? by.id : `${inn.id}:guard:${this.w.guards[n]?.name}`;
        this.#happened({ ...base, kind: 'rescue', who, to: g.id, did: 'carried', danger: 0.9, relief: 1, good: 0.9, seen: 0.6, names: this.#names(...[g, by].filter(Boolean)) }); // prettier-ignore
        (s.saved ??= []).push([who, g.id]);
        if (by) this.#feel(by.i, g.i, 0.7);
        g.in = this.day;
        continue;
      }
      if (way > 0.8) {
        g.down = this.day;
        g.due = this.day + 0.012;
        continue;
      }
      g.in = this.day;
      if (g.far > 140 && deep > 20) this.#happened({ ...base, kind: 'snow', who: g.id, thing: 'snow', did: 'waded', danger: 0.25 + 0.6 * way }); // prettier-ignore
      if (
        dark &&
        !(g.party && s.all.some(o => o !== g && o.party === g.party && o.met)) &&
        r() < 0.3 * (g.far / REACH + 0.25)
      ) {
        // something went along beside them. What it was nobody knows, they least of all
        const { bold } = this.lives.temper(g.id),
          near = r();
        g.met = true;
        this.#happened({ ...base, kind: 'beast', who: g.id, thing: 'something in the dark', did: bold > 0.62 ? 'shouted' : bold < 0.3 ? 'ran' : 'kept quiet', danger: 0.4 + 0.4 * near, near: Math.round(4 + 26 * (1 - near)), seen: 0 }); // prettier-ignore
      }
    }
  }

  // ---------------------------------------------------------------- the evening, a quarter of an hour at a time
  // How two get on. Whoever has sat through a night like this together knows each other afterwards.
  #feel(a, b, by) {
    const k = a < b ? `${a} ${b}` : `${b} ${a}`,
      { pairs } = this.s;
    pairs[k] = Math.round(100 * max(-1, min(1, (pairs[k] ?? 0) + by))) / 100;
  }
  on(a, b) {
    return this.s.pairs[a < b ? `${a} ${b}` : `${b} ${a}`] ?? 0;
  }
  #heat(g, j, by, why) {
    if (j === g.i) return;
    g.heat[j] = clamp((g.heat[j] ?? 0) + by);
    if (by > 0.02) g.why[j] = why;
  }
  #hours(h) {
    const { s, r, inn, w } = this,
      { store: S } = w,
      T = inn.tavern,
      N = T.s.night,
      up = this.up,
      crowd = this.here.length / SEATS;
    S.wood = max(0, S.wood - 0.012); // a fire that big eats
    for (const g of up) {
      const P = this.purse(g),
        thirst = g.i < REGULARS ? this.folk[g.i].thirst : 0.5;
      g.drunk = max(0, g.drunk - 0.006);
      if (h > OPEN - 0.05 && P.coin >= PRICE && r() < 0.34 * thirst * (g.drunk < 0.9) && T.draw()) {
        P.coin -= PRICE;
        inn.take(PRICE, 'drink');
        g.drunk = clamp(g.drunk + 0.13);
        if (g.i < REGULARS && N?.day === floor(this.day)) N.beer[g.i] = (N.beer[g.i] ?? 0) + 1;
      }
      if (!g.ate && S.food > 0.1 && r() < 0.12 && (P.coin >= 1 || this.on(g.i, g.i) >= 0)) {
        // she lets nobody go hungry on such a night, and writes nothing down
        const n = P.coin >= 1 ? 1 : 0;
        P.coin -= n;
        inn.take(n, 'food');
        S.food = max(0, S.food - 0.05);
        g.ate = 1;
      }
      for (const j in g.heat) if ((g.heat[j] *= g.ate ? 0.95 : 0.975) < 0.04) delete g.heat[j];
      // too many people on too few stools
      if (crowd > 0.7 && up.length > 1 && r() < 0.35 * (crowd - 0.5)) this.#heat(g, up[floor(r() * up.length)].i, (0.12 + 0.2 * g.drunk) * (0.4 + this.hot(g)), 'elbow'); // prettier-ignore
      g.tired = clamp(g.tired + (h > SHUT || h < MORNING ? 0.045 : h > OPEN ? 0.006 : -0.05));
    }
    if (h > OPEN || h < MORNING) {
      this.#cards(up);
      this.#row(up);
      if (!s.row?.blows) this.#tell(up);
    } else {
      s.cards = [];
      s.tale = null;
    }
    if (N) N.dice = s.cards.filter(i => i < REGULARS); // so that whoever plays can sit down to it as on any other night
    for (const g of s.all) if (g.out && this.day - g.out > 0.03 + 0.03 * this.hot(g)) this.#pardon(g);
    for (const g of up) if (!s.cards.includes(g.i) && s.row?.a !== g.i && s.row?.b !== g.i) this.#sleep(g, h);
  }
  // A few round one table. Coin goes from one to another; who has none left plays for what they do not have.
  #cards(up) {
    const { s, r } = this,
      likes = g => (g.i < REGULARS ? this.folk[g.i].dice : 0.3 + 0.5 * this.lives.temper(g.id).bold),
      awake = i => up.some(g => g.i === i);
    s.cards = s.cards.filter(i => awake(i) && this.purse(this.guest(i)).coin > 0 && r() > 0.03);
    if (s.row?.blows) return void (s.cards = []);
    if (s.cards.length < 4) {
      const l = up.filter(g => !s.cards.includes(g.i) && this.purse(g).coin >= 2 && likes(g) > 0.4 && g.drunk < 0.85 && g.tired < 0.7); // prettier-ignore
      if (l.length && (s.cards.length || l.length > 1) && r() < 0.4)
        s.cards.push(...l.sort((a, b) => likes(b) - likes(a)).slice(0, s.cards.length ? 1 : 2).map(g => g.i)); // prettier-ignore
    }
    if (s.cards.length < 2) return;
    for (let k = 0; k < 2; k++) {
      const at = s.cards.map(i => this.guest(i)).filter(g => this.purse(g).coin > 0),
        cheat = g => (g.i < REGULARS ? this.folk[g.i].cheat : 0);
      if (at.length < 2) return;
      const best = at.map(g => [r() + 0.5 * cheat(g) * r(), g]).sort((a, b) => b[0] - a[0])[0][1];
      for (const g of at) {
        if (g === best) continue;
        this.purse(g).coin--;
        this.purse(best).coin++;
        g.lost = (g.lost ?? 0) + 1;
        best.lost = (best.lost ?? 0) - 1;
        // losing is one thing, and losing to the same one all night is another
        const seen = cheat(best) * r() > 0.42;
        this.#heat(g, best.i, (seen ? 0.4 : 0.025 * max(0, min(5, g.lost))) * (0.5 + this.hot(g)), seen ? 'cheat' : 'cards'); // prettier-ignore
        if (g.lost < 2) this.#feel(g.i, best.i, 0.02);
      }
    }
  }
  // Somebody has had enough of somebody. Mostly it stays at shouting.
  #row(up) {
    const { s, r, inn } = this,
      is = i => up.find(g => g.i === i);
    if (s.row) {
      const a = is(s.row.a),
        b = is(s.row.b);
      if (!a || !b) return void (s.row = null);
      if (s.row.blows) return this.#thrown(a, b);
      if (this.day - s.row.day < 0.015) return;
      const hit = (0.15 + 0.55 * a.drunk) * (0.3 + this.hot(a)) * (0.5 + a.heat[b.i] || 0.5);
      if (r() < hit * 1.6) {
        s.row.blows = this.day;
        // whoever watches it here and now sees it out (places.js); else it is over in a quarter of an hour
        const N = inn.tavern.s.night;
        if (N) N.fight = { a: a.i, b: b.i, why: WHY[s.row.why] ?? 'beer', at: Math.round(1000 * (this.day % 1)) / 1000, done: false, snow: true }; // prettier-ignore
        return;
      }
      // one of them looks away first
      a.heat[b.i] = 0.25;
      this.#feel(a.i, b.i, -0.1);
      this.#happened({ kind: 'quarrel', day: this.day, place: inn.name, who: a.id, to: b.id, why: s.row.why, did: 'shouted', wrong: 0.2, seen: 0.7, well: -0.2, names: this.#names(a, b) }); // prettier-ignore
      s.row = null;
      return;
    }
    let best = null;
    for (const g of up)
      for (const b of up) {
        if (g === b) continue;
        const owed = g.i < REGULARS && b.i < REGULARS ? (this.folk[b.i].owes[g.i] ?? 0) : 0,
          grudge = g.i < REGULARS ? (this.folk[g.i].grudge[b.i] ?? 0) : 0,
          v = ((g.heat[b.i] ?? 0) + 0.06 * owed + 0.6 * grudge - 0.4 * this.on(g.i, b.i)) * (0.55 + 0.6 * g.drunk) * (0.5 + 0.8 * this.hot(g)); // prettier-ignore
        if (v > (best?.v ?? 0.42)) best = { v, a: g.i, b: b.i, why: owed && 0.06 * owed > (g.heat[b.i] ?? 0) ? 'debt' : grudge > (g.heat[b.i] ?? 0) ? 'grudge' : (g.why[b.i] ?? 'elbow') }; // prettier-ignore
      }
    if (best && r() < 0.5) s.row = { a: best.a, b: best.b, why: best.why, day: this.day, blows: 0 };
  }
  // Of those only passing by. Everybody else's name is in their id or in the tavern's book.
  #names(...l) {
    const o = Object.fromEntries(l.filter(g => g.id.startsWith('man:')).map(g => [g.id, g.name]));
    return Object.keys(o).length ? o : undefined;
  }
  // Two of her men take whoever began it by the collar.
  #thrown(a, b, won) {
    const { s, r, inn, w } = this;
    const N = inn.tavern.s.night;
    // somebody is watching, and it is not over before it is over
    if (won === undefined && this.day - s.row.blows < (N?.fight?.seen ? 0.09 : 0.02)) return;
    const W = won === undefined ? (r() < 0.5 + 0.35 * (this.hot(a) - this.hot(b)) - 0.25 * (a.drunk - b.drunk) ? a : b) : won === a.i ? a : b, // prettier-ignore
      L = W === a ? b : a;
    if (N?.fight) Object.assign(N.fight, { done: true, won: W.i });
    this.#happened({ kind: 'fight', day: this.day, place: inn.name, who: W.id, to: L.id, why: s.row.why, did: 'struck', hurt: 0.4, wrong: 0.4, seen: 0.9, well: 0.1, names: this.#names(a, b) }); // prettier-ignore
    this.#feel(a.i, b.i, -0.6);
    for (const [x, y] of [[a, b], [b, a]]) if (x.i < REGULARS && y.i < REGULARS) this.folk[x.i].grudge[y.i] = clamp((this.folk[x.i].grudge[y.i] ?? 0) + (x === L ? 0.35 : 0.1)); // prettier-ignore
    a.heat = {};
    b.heat = {};
    if (w.guards.length) {
      a.out = this.day;
      (s.thrown ??= []).push(a.id);
      this.#happened({ kind: 'thrown out', day: this.day, place: inn.name, who: `${inn.id}:host:${w.host.name}`, to: a.id, thing: 'snow', did: 'threw them out', danger: 0.3, hurt: 0.1, wrong: 0.2, seen: 0.9, well: -0.6, deep: Math.round(100 * s.deep), names: this.#names(a) }); // prettier-ignore
    }
    s.row = null;
    s.cards = [];
  }
  // It has been settled before somebody's eyes. won: who was left standing.
  settle(won) {
    const { row } = this.s,
      a = row && this.guest(row.a),
      b = row && this.guest(row.b);
    if (row?.blows && a && b) this.#thrown(a, b, won);
  }
  // She does not let anybody freeze. But not in here.
  #pardon(g) {
    g.out = 0;
    g.bed = 'barn';
    g.drunk *= 0.5;
  }
  // Somebody has the word, and the others listen: what has happened to them, the best first; or what they have heard, and from whom.
  #tell(up) {
    const { s, r, inn } = this,
      T = inn.tavern;
    if (s.tale) {
      const g = up.find(g => g.i === s.tale.i);
      if (g) for (const o of up) if (o !== g && !s.cards.includes(o.i)) this.#feel(g.i, o.i, 0.05 + 0.08 * (s.tale.w ?? 0.3)); // prettier-ignore
      if (g && s.tale.who !== undefined) for (const o of up) if (o.id === s.tale.who) for (const q of up) if (q !== o) this.#feel(q.i, o.i, 0.12); // prettier-ignore
      s.tale = null;
      if (r() < 0.35) return; // a mug, a log on the fire
    }
    if (up.length < 2) return;
    let best = null;
    for (const g of up) {
      if (g.drunk > 0.92 || g.tired > 0.9 || s.cards.includes(g.i)) continue;
      const { temper, moments } = this.lives.life(g.id),
        loose = (0.35 + 0.8 * temper.open + 0.5 * g.drunk) / (1 + 0.9 * (s.said[g.i] ?? 0));
      for (const m of moments) {
        if (g.told.includes(m.id)) continue;
        if (m.facts?.kind === 'quarrel' && m.day > s.since) continue; // they are all sitting there
        const v = weight(m, this.day) * loose * (0.5 + r());
        if (v > (best?.v ?? 0.16)) best = { v, g, m };
      }
      if (g.i < REGULARS)
        for (const [id, from] of this.folk[g.i].know) {
          if (g.told.includes('d' + id) || from === -2) continue;
          const v = 0.28 * loose * (0.5 + r());
          if (v > (best?.v ?? 0.16)) best = { v, g, news: id, from };
        }
    }
    if (!best) return;
    const { g, m, news } = best;
    g.told.push(m ? m.id : 'd' + news);
    s.said[g.i] = (s.said[g.i] ?? 0) + 1;
    s.tale = m ? { i: g.i, m: m.id, w: Math.round(100 * weight(m, this.day)) / 100, ...(m.facts.kind === 'rescue' && m.by !== undefined ? { who: m.by } : {}), day: this.day } : { i: g.i, news, day: this.day }; // prettier-ignore
    if (news) for (const o of up) if (o.i < REGULARS && !this.folk[o.i].know.some(k => k[0] === news)) this.folk[o.i].know.push([news, g.i, floor(this.day)]); // prettier-ignore
  }
  // The moment that is being told now, and by whom: { i, id, m } or { i, news }, or null.
  get telling() {
    const t = this.s?.tale,
      g = t && this.guest(t.i);
    if (!g) return null;
    return t.news ? { i: t.i, news: t.news, day: t.day } : { i: t.i, id: g.id, m: this.lives.life(g.id).moments.find(m => m.id === t.m), day: t.day }; // prettier-ignore
  }
  // ---------------------------------------------------------------- the night
  #sleep(g, h) {
    const { s, r, inn } = this,
      night = h > SHUT || h < MORNING,
      n = k => s.all.filter(o => o.bed === k).length;
    if (g.drunk > 0.86 && r() < 0.25) {
      // they were on their way up, most of them
      g.bed = this.stairs && n('stairs') < STAIRS && r() < 0.6 ? 'stairs' : n('chair') < CHAIRS ? 'chair' : 'floor'; // prettier-ignore
      return;
    }
    if (!night || r() > g.tired * 0.6) return;
    const P = this.purse(g);
    g.bed =
      g.kind === 'driver' && inn.bed('fine', P) ? 'fine' : inn.bed('bed', P) ? 'bed' : n('chair') < CHAIRS ? 'chair' : n('floor') < FLOOR ? 'floor' : this.stairs && n('stairs') < STAIRS ? 'stairs' : 'barn'; // prettier-ignore
  }
  #wake(g) {
    delete g.bed;
    Object.assign(g, { tired: 0.1, drunk: g.drunk * 0.3, ate: 0 });
  }
  // The sky is clear. They dig the door free and go, each their own way, and what there was between them goes with them.
  #over() {
    const { s, w, trade, inn, lives } = this,
      day = floor(this.day),
      friends = Object.entries(s.pairs).filter(([, v]) => v > 0.55),
      by = i => this.guest(i);
    for (const [k] of friends.slice(0, 6)) {
      const [a, b] = k.split(' ').map(n => by(+n));
      if (a?.in && b?.in) this.#happened({ kind: 'friends', day, place: inn.name, who: a.id, to: b.id, did: 'shared', good: 0.35, deep: Math.round(100 * s.deep), names: this.#names(a, b) }); // prettier-ignore
    }
    w.snowed = {
      day,
      n: s.most,
      deep: Math.round(100 * s.deep),
      saved: s.saved ?? [],
      out: s.thrown ?? [],
      names: this.#names(...s.all), // of those who only came by
      friends: friends.length,
    };
    for (const g of s.all) {
      if (g.id.startsWith('man:')) lives.forget(g.id);
      const p = g.party && trade.party(g.party);
      if (p) p.wait = 1;
      if (g.i >= REGULARS && g.coin > 0) trade.purses.put(g.node ?? inn.purse, g.coin); // they take home what they have left
    }
    // what is owed to the regulars' own book stays there: purses, grudges, beatings
    if (inn.tavern.s.night) inn.tavern.s.night.fight = null;
    delete w.storm;
  }
}
// What tavern.js calls it when two go at each other.
const WHY = { cards: 'beer', elbow: 'beer', cheat: 'cheat', debt: 'debt', grudge: 'grudge' };
