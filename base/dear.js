// How dear a city's great ones are to its people: whoever rules, whoever is married to them, their children, and whoever speaks for what is believed there. One for each Court (court.js).
// What the city does when one of them is dead follows from it: how many come, what they wear, what becomes of the body, and whom they are angry with.
// Nothing here is meant for anybody in particular. Somebody just, with bread in the house while others have none, gives of it, and is liked for that; somebody bold who sees
// people go hungry says so aloud; whoever rules and cannot bear to hear it may have them killed. Most die in bed and few have hated anybody for it.
//
// Plain data in s.sides[id].dear: { lead, since, rites: [the last few], next }. How dear one of the court is stands with them, in court.folk: p.dear.
//   lead    whoever speaks for the faith: { id, name, born, since, just, bold, greed, skill, dear, quarrel: 0..1, with whoever rules }, or null
//   rite    { id, died, on: day on which they are carried, of: 'ruler' | 'mate' | 'child' | 'post' | 'loved' | 'preacher', title, name, age, house, reigned,
//             how: null | 'slain' | 'killed' | 'condemned', by: who did it, known: whether people know, dear, gave: how often they gave bread,
//             kind: 'coffin' | 'bier' | 'pyre', turn: how much of the city comes, 0..1, army: 0..1, plain: how many have put on the same cloth, cloth: its colour, 0xrrggbb,
//             pomp: what is spent on it and what there is for it (pomp.js),
//             rage: 0..1, at: null | 'judge' | 'seat', level: 0 none, 1 stones and shouting, 2 a house burns, 3 they go for the seat, held: the guard was stronger, done }
import { YEAR } from './world.js';
import { sexOf } from './clothes.js';
import { hash } from './random.js';
import { pomp, rule } from './pomp.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  tidy = v => Math.round(v * 1000) / 1000,
  num = s => [...String(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  KEEP = 6,
  FOLK = 900, // in a city
  AFTER = { ruler: 2, mate: 2, child: 2, post: 1, loved: 1, preacher: 1 }, // days until they are carried
  HOUR = 0.3; // of that day
export const START = HOUR;
const TITLES = {
  ruler: ['king', 'queen'],
  mate: ['king', 'queen'],
  child: ['prince', 'princess'],
  loved: ['lord', 'lady'],
};

export class Dear {
  constructor(court) {
    this.court = court;
  }
  get s() {
    return (this.court.S.dear ??= { next: 1, lead: null, since: 0, rites: [] });
  }
  r() {
    return this.court.trade.r('dear');
  }
  get lead() {
    return this.s.lead;
  }
  // Under which name the preacher is in the book of what happened to people (memory.js).
  get mind() {
    return this.lead && `${this.court.side}:${this.lead.id}`;
  }
  #note(kind, o) {
    const { trade, seat, side } = this.court;
    return trade.note(kind, trade.node[seat], { to: side, ...this.court.names(o), ...o });
  }
  // What somebody of the court is to the people: 'ruler', 'mate', 'child', 'post', 'loved', or null.
  what(p) {
    const { court: C } = this,
      R = C.ruler;
    if (!p) return null;
    if (p === this.lead) return 'preacher';
    if (p === R) return 'ruler';
    if (R && p.mate === R.id) return 'mate';
    // whoever rules may themselves be the child of somebody who lives in the house
    if (R && (p.of.includes(R.id) || (R.mate && p.of.includes(R.mate)))) return 'child';
    if (C.post(p)) return 'post';
    return p.dear > 0.45 ? 'loved' : null; // somebody of a great house to whom people owe something
  }
  title(p, what = this.what(p)) {
    const she = sexOf(p) ? 1 : 0;
    return TITLES[what]?.[she] ?? what;
  }
  // How dear somebody is, 0..1. For whoever rules it is what the people think of them.
  of(p) {
    return p === this.court.ruler ? this.court.c.trust : (p?.dear ?? 0.2);
  }

  // ---------------------------------------------------------------- once a day
  dawn() {
    this.#after();
    this.#court();
    this.#lead();
  }
  #court() {
    const { court: C } = this,
      { N } = C;
    for (const p of C.folk) {
      if (p === C.ruler) continue;
      const what = this.what(p),
        age = C.age(p),
        house = C.house(p),
        // people are fond of the young, and think of those who live up there what they think of the house
        rest =
          what === 'mate' || what === 'child'
            ? 0.08 + 0.3 * C.c.trust + 0.16 * p.just + (age < 22 ? 0.14 : 0)
            : 0.04 + 0.25 * (house?.trust ?? 0.3) + 0.08 * p.just;
      p.dear = tidy(clamp((p.dear ?? rest) + (rest - (p.dear ?? rest)) * 0.004));
      if (age > 11 && !p.you) this.#gives(p, N);
    }
  }
  // Somebody has done what people talk about. The only place where what the city thinks of one of them is changed by a deed.
  moved(p, by) {
    const { c } = this.court,
      v = this.of(p),
      now = tidy(clamp(v + (by > 0 ? by * (1 - v) : by)));
    if (p === this.court.ruler) c.trust = now;
    else p.dear = now;
  }
  // Whoever has bread and cannot look on. It comes out of their own house, sack by sack, until there is none.
  #gives(p, N) {
    const { court: C } = this,
      h = C.house(p);
    if (N.hunger < 0.08 || p.just < 0.5 || p.greed > 0.6 || !h) return;
    if (this.r() > (p.just - 0.35) * 0.7) return;
    let n = Math.min(3, h.grain);
    if (n < 1 && h.coin > 12) {
      // they buy it, from those who have kept some back
      const o = C.houses.find(o => o !== h && o.grain > 2);
      n = o ? 2 : 0;
      if (o) {
        o.grain = tidy(o.grain - n);
        o.coin += 2;
        h.coin -= 2;
      }
    } else h.grain = tidy(h.grain - n);
    if (n <= 0) return;
    N.stock.food += n;
    this.fed(p, 0.035);
  }
  // They have given bread away, and are liked for it, by so much.
  fed(p, by, { mind = this.court.mind(p), quiet } = {}) {
    const { trade, seat } = this.court,
      day = trade.day;
    this.moved(p, by);
    p.gave = (p.gave ?? 0) + 1;
    if (day - (p.told ?? -99) < 24) return;
    p.told = Math.floor(day);
    if (!quiet)
      this.#note('fed the poor', {
        by: p.name,
        name: p.name,
        what: ['mate', 'child', 'preacher'].includes(this.what(p)) ? this.title(p) : undefined,
        w: 1,
      });
    // those who had some of it know from whom
    const l = (trade.residents?.at(seat) ?? []).filter(q => q.bread < 2).slice(0, 4);
    for (const q of l) trade.lives.happened({ who: [q.id], to: mind, thing: p.name, did: 'was fed', living: 1, good: 0.6, relief: 0.8, back: 1, place: seat }); // prettier-ignore
  }

  // ---------------------------------------------------------------- whoever speaks for the faith
  #lead() {
    const { s, court: C } = this,
      { trade, N, S, c } = C,
      day = trade.day;
    let L = s.lead;
    if (!L) {
      if (day < s.since) return;
      const T = () => tidy(this.r());
      s.lead = L = { id: 'l' + s.next++, name: trade.name('dear', C.folk.map(p => p.name)), born: Math.floor(day - (28 + 26 * this.r()) * YEAR), since: Math.floor(day), just: T(), bold: T(), greed: T(), skill: T(), dear: tidy(0.12 + 0.25 * (s.left ?? 0.3)), quarrel: 0 }; // prettier-ignore
      return;
    }
    const R = C.lord,
      age = (day - L.born) / YEAR,
      bad = clamp(1.1 * N.hunger + 0.5 * (c.wrong ?? 0) + 0.8 * Math.max(0, 0.45 - c.trust)); // how much there is to say about whoever rules
    if (this.r() < 0.0005 * Math.exp((age - 40) * 0.11)) return this.dies(L);
    const rest = 0.08 + 0.3 * L.skill * (1 - 0.5 * L.greed);
    L.dear = tidy(clamp(L.dear + (rest - L.dear) * 0.004));
    // the church has a store of its own, from what is brought there
    if (N.hunger > 0.1 && L.just > 0.45 && L.greed < 0.6 && this.r() < 0.5 * L.just)
      this.fed(L, 0.035, { mind: this.mind });
    if (!R) return;
    const says = L.bold > 0.4 && bad > 0.12 && this.r() < 0.5 * L.bold;
    if (says) {
      L.dear = tidy(clamp(L.dear + 0.03 * bad * (0.4 + L.skill) * (1 - L.dear)));
      L.quarrel = tidy(clamp(L.quarrel + 0.06 * bad * (0.4 + L.bold)));
      c.trust = tidy(clamp(c.trust - 0.006 * bad * L.dear));
      if (L.quarrel > 0.3 && !(day - L.spoke < YEAR)) {
        L.spoke = Math.floor(day);
        L.why = this.#note('spoke against', { by: L.name, name: R.name, what: N.hunger > 0.2 ? 'bread' : c.wrong > 0.2 ? 'blood' : 'coin', w: 1 })?.id; // prettier-ignore
      }
    } else L.quarrel = tidy(L.quarrel * 0.985);
    // Whoever rules has to be able to do such a thing, and to think that they must
    if (R.you || L.quarrel < 0.4 || L.dear < 0.25) return;
    const fears = L.quarrel * L.dear * 1.6 + 0.3 * S.uproar - 0.2,
      dares = 0.35 + 0.6 * R.bold - 0.9 * R.just;
    if (fears <= 0 || dares <= 0 || this.r() > 0.06 * fears * dares) return;
    const J = C.holder('judge'),
      open = J && (J.just < 0.45 || C.kin(J, R)) && this.r() < 0.35 + 0.5 * R.bold;
    this.dies(L, open ? 'condemned' : 'killed', open ? J.name : R.name, { seen: open || this.r() < 0.3, e: L.why, hand: R }); // prettier-ignore
  }

  // ---------------------------------------------------------------- one of them is dead
  // how: null for illness and age. by: who did it, 'you' among them. seen: whether people know that. Gives back the rite, or null where nobody makes much of it.
  dies(p, how = null, by = null, { seen = true, e, hand } = {}) {
    const { s, court: C } = this,
      { trade, S, c, N } = C,
      day = trade.day,
      what = this.what(p);
    if (!what || how === 'gone' || how === 'banished') return null;
    const R = what === 'ruler' ? null : C.lord,
      dear = tidy(this.of(p)),
      age = Math.round((day - p.born) / YEAR),
      young = clamp((24 - age) / 12),
      post = what === 'post' ? C.post(p) : null;
    if (what === 'preacher') {
      s.lead = null;
      s.left = dear; // what is left of it for whoever comes next
      s.since = Math.floor(day) + 6;
      const l = this.#note(how ? (how === 'condemned' ? 'condemned' : 'slain') : 'died', { by: how === 'killed' && !seen ? 'somebody' : (by ?? undefined), what: 'preacher', name: p.name, age, why: e ? [e] : [], w: 2 }); // prettier-ignore
      e = l?.id;
      if (how && !by) seen = false;
    }
    if (what === 'post' && dear < 0.3 && post !== 'guard') return null;
    // They are angry with whoever did it; if nobody can say who that was, with whoever they think had a reason; and where somebody so young is gone, some always
    // say that it cannot have come about by itself, the more so the less they trust whoever rules. Against a stranger they can do nothing at home.
    const doubt = 1 - c.trust,
      stranger = by === 'you' || (how === 'slain' && !hand),
      quarrel = p.quarrel ?? 0,
      wrong = !how
        ? 0.16 + 0.34 * young + 0.5 * N.hunger + (p.gave > 5 ? 0.2 : 0)
        : stranger
          ? 0.45
          : seen
            ? 1
            : 0.35 + 0.7 * quarrel,
      rage = what === 'ruler' && !how ? 0 : tidy(clamp(dear * wrong * (0.5 + 0.8 * doubt) * 1.25 + 0.2 * S.uproar * dear)), // prettier-ignore
      level = dear < 0.3 ? 0 : rage > 0.62 ? 3 : rage > 0.4 ? 2 : rage > 0.17 ? 1 : 0,
      at = !level || stranger ? null : how === 'condemned' ? (rage > 0.8 ? 'seat' : 'judge') : R || what === 'ruler' ? 'seat' : 'judge', // prettier-ignore
      turn = tidy(clamp(0.05 + 0.85 * dear + (how && !stranger ? 0.12 : 0) + (what === 'ruler' ? 0.08 : 0))),
      rite = {
        id: s.next++,
        died: tidy(day),
        on: Math.floor(day) + AFTER[what],
        of: what,
        post: post ?? undefined,
        title: what === 'post' ? undefined : this.title(p, what),
        name: p.name,
        age,
        house: C.house(p)?.name,
        reigned: what === 'ruler' ? Math.max(0, Math.round((day - (C.reigns.at(-1)?.from ?? day)) / YEAR)) : undefined, // prettier-ignore
        how,
        by,
        known: !!seen,
        dear,
        gave: p.gave,
        kind: what === 'preacher' ? (dear > 0.35 || how === 'condemned' ? 'pyre' : 'bier') : what === 'child' ? 'bier' : 'coffin', // prettier-ignore
        turn,
        army: { ruler: 1, mate: 0.6, child: 0.6, post: post === 'guard' ? 0.9 : 0.3, loved: 0, preacher: 0 }[
          what
        ],
        // For one of the court they come in black, those who have it. For a preacher in cloth as it comes from the loom, because everybody has some.
        cloth: what === 'preacher' ? 0xe6dfcd : 0x1b191e,
        plain: tidy(clamp((what === 'preacher' ? 1.25 : 0.75) * dear + (how ? 0.2 : 0))),
        rage,
        at,
        level: !at ? 0 : at === 'judge' ? Math.min(2, level) : level,
        e,
      };
    rite.pomp = this.#pays(p, what, dear);
    if (rite.level === 3) {
      // so many of them against so many who can stand in a line, and would, for this ruler
      const G = C.holder('guard'),
        them = FOLK * turn * rage * 0.32,
        us = S.men * (0.7 + 0.9 * (G?.skill ?? 0.2)) * (1 - 0.6 * (S.sour ?? 0)) * (0.6 + 0.8 * c.trust);
      rite.held = us > them;
    }
    s.rites.push(rite);
    if (s.rites.length > KEEP) s.rites.shift();
    this.#told(rite, C.mind(p), hand ? C.mind(hand) : by === 'you' ? 'you' : null);
    trade.onMourns?.(C.side, rite);
    return rite;
  }
  // How grand it is, and it is paid for: whoever ruled out of the city's chest, everybody else out of their house's.
  #pays(p, of, dear) {
    const { court: C } = this,
      { trade, S, c, side } = C,
      { nodes } = trade.set,
      h = C.house(p),
      years = (trade.day - (C.reigns.at(-1)?.from ?? trade.day)) / YEAR,
      all = rule({ held: nodes.filter(n => trade.s.nodes[n.id]?.side === side).length / nodes.length, men: S.men, years }), // prettier-ignore
      own = ['ruler', 'mate', 'child'].includes(of),
      P = pomp({ of, power: of === 'ruler' ? all : own ? 0.6 * all : 0.25 * all, coin: own ? c.chest + (h?.coin ?? 0) : (h?.coin ?? 20), taste: c.style?.pomp ?? 0.4, dear }); // prettier-ignore
    let left = P.spent;
    const had = c.chest + (h?.coin ?? 0);
    if (own) {
      const n = Math.min(left, c.chest * 0.6);
      c.chest = tidy(c.chest - n);
      left -= n;
    }
    if (h) h.coin = tidy(Math.max(0, h.coin - left));
    trade.purses.put(C.seat, had - c.chest - (h?.coin ?? 0)); // to those who bake, and dig, and sew, and sing
    return P;
  }
  // Those of the streets who were fond of them, and will remember it.
  #told(R, mind, by) {
    const { trade, seat } = this.court,
      l = (trade.residents?.at(seat) ?? []).filter(q => typeof q.id === 'string' && this.comes(R, num(q.id), trade.lives.feels(q.id, mind))).slice(0, 24); // prettier-ignore
    if (l.length) trade.lives.happened({ who: l.map(q => q.id), thing: R.name, did: 'lost', loss: tidy(0.25 + 0.5 * R.dear), living: 1, common: 1, wrong: 0, place: seat, id: R.e }); // prettier-ignore
    if (by && R.known) for (const q of l.slice(0, 12)) trade.lives.happened({ who: [by], to: q.id, thing: R.name, did: 'killed', wrong: 0.8, place: seat, id: R.e, keep: 9 }); // prettier-ignore
  }
  // Whether somebody comes, wears the same as the others, and stays when it turns ugly. n: a number that is theirs; fond: what is between them, if that is known.
  comes(R, n, fond = 0) {
    return hash(n, R.id, 2601) < R.turn + 0.8 * fond;
  }
  wears(R, n, fond = 0) {
    return hash(n, R.id, 2602) < R.plain + 0.8 * fond;
  }
  rages(R, n) {
    return R.level > 0 && hash(n, R.id, 2603) < [0, 0.12, 0.3, 0.55][R.level];
  }
  // The one that is under way on that day, or comes next, or null.
  next(day) {
    return this.s.rites.find(R => !R.done && R.on + 0.7 > day) ?? null;
  }
  // The day after: what has come of it stays, whether anybody was there to see it or not.
  #after() {
    const { s, court: C } = this,
      { trade, S, c } = C;
    for (const R of s.rites) {
      if (R.done || trade.day < R.on + 0.7) continue;
      R.done = true;
      const n = Math.round((FOLK * R.turn) / 10) * 10,
        e = this.#note(R.kind === 'pyre' ? 'burnt in the market' : 'carried to the grave', { name: R.name, what: R.title ?? R.post, n, why: R.e ? [R.e] : [], w: R.turn > 0.5 ? 2 : 1 }), // prettier-ignore
        why = e ? [e.id] : [];
      if (!R.level) continue;
      if (R.level === 1) {
        this.#note('threw stones', { name: R.name, what: R.at, why, w: 1 });
        c.trust = tidy(clamp(c.trust - 0.03));
        S.uproar = Math.min(1, S.uproar + 0.15);
        continue;
      }
      S.uproar = Math.min(1, S.uproar + 0.25 + 0.35 * R.rage);
      S.weary = Math.min(1, S.weary + 0.05);
      const o = R.at === 'judge' ? C.holder('judge') : C.lord,
        b = this.#note('burnt down', { name: R.name, by: o?.name, what: R.at, held: R.held ? 1 : undefined, why, w: 3 }); // prettier-ignore
      if (o) trade.lives.happened({ who: [C.mind(o)], thing: 'fire', did: 'fled', danger: 0.8, loss: 0.5, place: C.seat, id: b?.id }); // prettier-ignore
      if (R.at === 'judge') {
        if (o) trade.purses.gives(C.seat, C.house(o), -C.house(o).coin * 0.4); // whoever carried it out of there lives in the city
        c.trust = tidy(clamp(c.trust - 0.04));
        // whoever rules may think it wiser to let the judge go
        if (o && this.r() < 0.5) C.dismiss('judge', b?.id, true);
        continue;
      }
      s.scorched = Math.floor(trade.day);
      if (R.held) {
        S.men = Math.max(12, S.men - Math.round(3 + 6 * R.rage));
        c.dread = tidy(clamp((c.dread ?? 0) + 0.4, 0, 1.2));
        c.trust = tidy(clamp(c.trust - 0.1));
      } else if (R.level === 3) {
        c.trust = tidy(clamp(c.trust - 0.15));
        const k = C.houses.map(h => C.head(h)).filter(p => p && p !== C.ruler && C.age(p) > 18 && !C.kin(p, C.ruler)).sort((a, b) => b.bold + C.house(b).trust - a.bold - C.house(a).trust)[0]; // prettier-ignore
        // whoever plays there still has the seat, for as long as they can keep it
        if (C.ruler && !C.ruler.you && k) C.falls(k, b?.id);
      }
    }
  }
}
