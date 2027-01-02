// Those who have been in a battle and came back. A band on the road is men with names (trade.js); whoever has led one that won, or has left a hand there, is written
// down here, goes out again at the head of others, teaches somebody younger what it was like, and may in the end command the guard, with whatever is still on them.
// Nobody is made a hero beforehand: it comes of who stood where when it went well or badly.
//   roll(side)       [{ id, n: name, born, won, fought, lost: [{ what, side, day, at }], medals: [{ day, at }], by: who taught them, knows: 0 to 1 }]
//   leads(p)         a band sets out: whoever has done it before goes in front
//   over(won, lost)  a fight is over, before the dead are taken out of it
//   stood(won, lost, m, l, f)   m stood alone for all of them and beat l
//   skill(p)         what it is worth to have such a one in front: 1 and a little
//   raises(court)    somebody from the ranks, as a person of the court, for a guard that has no commander
// Kept in trade.s.sides[id].roll, plain data. What they have done is told by two notes, 'maimed' and 'led to victory', and by 'honoured' for a medal.
import { TIERS } from './trade.js';
import { YEAR } from './world.js';

const { min, max, floor } = Math,
  MOST = 10, // of a side; the others are remembered at home
  BLOODY = 8, // so many who went down, and one speaks of a battle
  OLD = 60,
  GONE = [['arm', 0.34], ['leg', 0.2], ['eye', 0.2], ['finger', 0.16], ['ear', 0.1]]; // prettier-ignore
export const LOSS = { arm: 'an arm', leg: 'a leg', eye: 'an eye', finger: 'two fingers', ear: 'an ear', hand: 'a hand' }; // prettier-ignore
const weight = v => v.won * 2 + v.medals.length * 3 + v.lost.length + 2 * v.knows;

export class Honours {
  constructor(trade) {
    this.trade = trade;
  }
  r() {
    return this.trade.r('honours');
  }
  roll(side) {
    const S = this.trade.s.sides[side];
    return S ? (S.roll ??= []) : [];
  }
  #out(v) {
    const { parties, abed = [] } = this.trade.s;
    return parties.some(p => p.men?.some(m => m.v === v.id)) || abed.some(b => b.m.v === v.id); // or in bed (borne.js)
  }
  age(v) {
    return (this.trade.day - v.born) / YEAR;
  }
  #adds(side, m, o = {}) {
    const l = this.roll(side),
      had = l.find(v => v.id === m.v);
    if (had) return had;
    const v = { id: 'man:' + m.i, n: m.n, born: floor(this.trade.day - (19 + 16 * this.r()) * YEAR), won: 0, fought: 0, lost: [], medals: [], knows: 0, ...o }; // prettier-ignore
    l.push(v);
    m.v = v.id;
    // whoever has least to tell goes back among the others
    if (l.length > MOST) {
      const least = l.filter(q => q !== v && !this.#out(q)).sort((a, b) => weight(a) - weight(b))[0];
      if (least) this.#forgets(side, least);
    }
    return v;
  }
  #forgets(side, v) {
    const S = this.trade.s.sides[side];
    S.roll = S.roll.filter(q => q !== v);
    this.trade.lives.forget(v.id);
  }
  leads(p) {
    if (p.men.length < 5) return;
    const m = p.men.find(m => m.boss) ?? p.men[0],
      v = this.roll(p.side)
        .filter(v => !this.#out(v) && this.age(v) < OLD && !v.lost.some(l => l.what === 'leg'))
        .sort((a, b) => weight(b) - weight(a))[0],
      C = this.trade.s.sides[p.side].commander;
    // one who came from the ranks does not send others to a war
    if (p.kind === 'host' && C?.ranks && C.ranks === this.trade.s.sides[p.side].chief?.id)
      Object.assign(m, { n: C.name, v: C.ranks, chief: true });
    else if (v) Object.assign(m, { n: v.n, v: v.id });
    else return;
    m.boss = true;
  }
  skill(p) {
    const m = p.men?.find(m => m.v && m.hp > 0),
      v = m && (this.roll(p.side).find(v => v.id === m.v) ?? this.trade.s.sides[p.side]?.chief);
    return v ? 1 + min(0.14, 0.03 * v.won + 0.06 * v.knows) : 1;
  }
  over(won, lost, f) {
    const { trade } = this,
      dead = p => p.men.filter(m => !(m.hp > 0) || m.down !== undefined), // or as good as (borne.js)
      n = dead(won).length + dead(lost).length,
      at = trade.nearNode(f, () => true),
      place = at?.name ?? at?.id;
    for (const p of [won, lost]) {
      const S = trade.s.sides[p.side];
      if (!S || p.gang || p.kind === 'cart' || p.job) continue;
      for (const m of p.men) {
        const v = m.v && (m.chief ? S.chief : this.roll(p.side).find(v => v.id === m.v));
        if (!(m.hp > 0)) {
          this.dies(p.side, m, f, p === won ? lost.side : won.side);
          continue;
        }
        if (v) v.fought++;
        if (n < BLOODY) continue;
        // whoever came through it badly hurt may have left something there
        if (m.hp < 0.45 * TIERS[m.tier].hp && this.r() < 0.05) this.#loses(p, m, f, place);
      }
      if (p !== won || n < BLOODY) continue;
      const m = p.men.find(m => m.boss && m.hp > 0) ?? p.men.find(m => m.v && m.hp > 0);
      if (!m) continue;
      const v = m.chief ? S.chief : this.#adds(p.side, m);
      if (!v) continue;
      if (!v.won) v.fought ||= 1;
      v.won++;
      v.knows = min(1, v.knows + 0.2);
      const was = v.lost.findLast(l => trade.day - l.day > 1),
        fresh = was && !was.led;
      // what is told is the first one, the first since they lost something, every fifth, and whatever a commander does in person
      if (!m.chief && !fresh && v.won !== 1 && v.won % 5) continue;
      if (was) was.led = 1;
      trade.note('led to victory', f, { mind: v.id, by: p.side, to: lost.gang ?? lost.side, name: v.n, place, n: v.won, ...(m.chief && { rank: 'commander' }), ...(was && { what: was.what, why: [was.e].filter(Boolean) }), w: 2 }); // prettier-ignore
      this.#medal(p.side, v, f, place, n);
    }
  }
  // One stood for all of them and won (champions.js); the other did not. Who won is known from now on.
  stood(won, lost, m, l, f) {
    const { trade } = this,
      known = p => trade.s.sides[p.side] && !p.gang;
    if (known(lost) && !(l.hp > 0)) this.dies(lost.side, l, f, won.side);
    if (!known(won)) return null;
    const v = m.chief ? trade.s.sides[won.side].chief : this.#adds(won.side, m);
    if (!v) return null;
    v.fought++;
    v.won++;
    v.knows = min(1, v.knows + 0.25);
    v.stood = (v.stood ?? 0) + 1; // so many times alone
    this.#medal(won.side, v, f, trade.nearNode(f, () => true)?.name, 0, 0.8);
    return v;
  }
  // One of them is dead, there or in bed some days later.
  dies(side, m, at, by) {
    const { trade } = this,
      S = trade.s.sides[side],
      v = m.v && (m.chief ? S?.chief : this.roll(side).find(v => v.id === m.v));
    if (!v) return;
    if (m.chief) {
      S.chief = null;
      if (S.commander?.ranks === m.v) trade.fell(side, 'commander', by);
      return;
    }
    if (v.medals.length) trade.note('fell in battle', at, { by: side, mind: v.id, name: v.n, place: trade.nearNode(at, () => true)?.name, n: v.won, w: 1 }); // prettier-ignore
    this.#forgets(side, v);
  }
  #loses(p, m, f, place) {
    const { trade } = this,
      S = trade.s.sides[p.side],
      v = m.chief ? S.chief : this.#adds(p.side, m);
    if (!v) return;
    let u = this.r(),
      what = 'arm';
    for (const [k, w] of GONE) if ((u -= w) < 0) { what = k; break; } // prettier-ignore
    const side = this.r() < 0.5 ? -1 : 1;
    if (v.lost.length > 1 || v.lost.some(l => l.what === what && l.side === side)) return; // nobody goes on for ever
    const e = trade.note('maimed', f, { mind: v.id, by: p.side, name: v.n, what: what === 'arm' ? 'hand' : what, how: 'a blade', place, w: 1 }); // prettier-ignore
    v.lost.push({ what, side, day: trade.day, at: place, e: e?.id ?? e });
    v.knows = min(1, v.knows + 0.15);
    trade.lives.maimed(v.mind ?? v.id, { what, side, how: 'a blade', place });
    this.#medal(p.side, v, f, place, 0, 0.5);
  }
  // Whoever rules hangs it on them; whoever is not a just one forgets to.
  #medal(side, v, f, place, n, k = 0.25 + 0.05 * n) {
    const { trade } = this,
      R = trade.s.sides[side].ruler;
    if (!R || v.medals.length > 2 || this.r() > k * (0.5 + (R.just ?? 0.5))) return;
    v.medals.push({ day: trade.day, at: place });
    trade.note('honoured', trade.node[trade.set.sides[side].seat], { mind: v.id, by: side, from: R.name, name: v.n, place, n: v.medals.length, w: 1 }); // prettier-ignore
  }
  // Once a day: they grow old, and somebody young sits with them of an evening and is told.
  dawn() {
    for (const side of this.trade.sides) {
      const l = this.roll(side),
        S = this.trade.s.sides[side];
      for (const v of [...l]) {
        if (this.#out(v)) continue;
        if (this.age(v) > OLD + 14) {
          this.#forgets(side, v);
          continue;
        }
        const learns = l.find(q => q.by === v.n);
        if (learns) learns.knows = max(learns.knows, min(0.6 * v.knows, learns.knows + 0.01));
        else if (v.won > 1 && l.length < MOST && S.men > 20 && this.r() < 0.02) {
          const names = l.map(q => q.n),
            m = this.trade.man(1, {});
          if (!names.includes(m.n)) this.#adds(side, m, { by: v.n, born: floor(this.trade.day - (15 + 3 * this.r()) * YEAR) }); // prettier-ignore
        }
      }
    }
  }
  // Somebody has to command the guard. A just ruler looks along the ranks before looking round the hall.
  raises(court) {
    const { trade } = this,
      by = court.chooser;
    if (!by || by.you) return null;
    const v = this.roll(court.side)
      .filter(v => v.won > 1 && !this.#out(v) && this.age(v) > 21 && this.age(v) < OLD)
      .sort((a, b) => weight(b) - weight(a))[0];
    if (!v || this.r() > 0.15 + 0.6 * by.just - 0.25 * (by.greed ?? 0.5) + 0.05 * v.won) return null;
    const p = court.joins(v.n, this.age(v), {
      skill: min(0.95, 0.45 + 0.06 * v.won + 0.2 * v.knows),
      bold: min(0.95, 0.55 + 0.05 * v.won),
      ranks: v.id,
      medals: v.medals.length,
    });
    const S = trade.s.sides[court.side];
    S.roll = S.roll.filter(q => q !== v);
    S.chief = v;
    // what is written of them goes with them
    v.mind = court.mind(p);
    trade.lives.becomes(v.id, v.mind);
    return p;
  }
}
