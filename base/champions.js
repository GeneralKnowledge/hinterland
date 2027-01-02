// Two bands of armed people stand before each other, and one of them has an idea: one of yours, one of ours, and whoever loses goes home. Nobody is told to agree. Each
// side looks at how a battle would end and at the two who would step forward, as well as one can see that from across a field; whoever pities their own people, or is
// tired of the war, would rather have one grave than two hundred, and whoever hates the others or is far stronger would rather not. So a great army mostly laughs,
// and sometimes does not: when it has somebody nobody has ever beaten, or a just ruler.
//   meets(f, a, b)        two parties have come to blows: whether they settle it so. Then f.duel = { a, b: who stands for each (`i` of a man), asked: side, stake }
//   round(f)              it is settled, if nobody has shown how it went
//   ends(f, won, dies)    how it went: won is the party whose champion stood at the end; dies: false if the other one put down the sword and lived
//   best(p), prowess(p, m)   who steps forward, and how good they are, 0 to 1
//   odds(x, y)            what the better of two makes of it: fitted to fights with real blows (brawl.js with leap.js; `node base/tools/duelled.js`)
// What is at stake: 'war' between two armies who are tired of theirs, 'gate' before a town or a city, 'day' otherwise: whoever loses leaves the field.
// Part of trade.js, which has the doors for what comes of it: parted(). Deeds: 'settled by two', 'would not settle it', 'would not abide by it'.
import { because } from './ledger.js';
import { hash } from './random.js';

const { min, max, exp } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  LEAST = 6, // so many on each side, or it is not worth a word
  KINDS = new Set(['host', 'muster', 'levy', 'patrol']),
  BADLY = 0.45, // how much they have to want it to ask where the answer is no
  ALIKE = 9, // how much a difference in skill decides
  YIELDS = 0.22; // who is beaten, throws the sword away and is let go

export const odds = (x, y) => 1 / (1 + exp(-ALIKE * (x - y)));

export class Champions {
  constructor(trade) {
    this.trade = trade;
  }
  r() {
    return this.trade.r('champions');
  }
  #leads(p) {
    const { trade } = this,
      S = trade.s.sides[p.side],
      w = p.gang ? null : trade.courts?.[p.side]?.will(),
      boss = p.men.find(m => m.boss);
    return {
      bold: boss?.bold ?? S?.commander?.bold ?? w?.bold ?? 0.6,
      just: w?.just ?? 0.35,
      weary: clamp(S?.weary ?? 0),
    };
  }
  // What they have been through counts, what they were taught, and for most of it what they are.
  prowess(p, m) {
    const { trade } = this,
      v = m.v && !p.gang && (m.chief ? trade.s.sides[p.side]?.chief : trade.honours.roll(p.side).find(v => v.id === m.v)),
      gone = v?.lost?.some(l => l.what === 'arm' || l.what === 'leg') ? 0.25 : 0;
    return clamp(0.16 + 0.08 * m.tier + 0.46 * hash(m.i, 3, 2761) ** 3 + (v ? min(0.24, 0.05 * (v.won ?? 0) + 0.1 * (v.knows ?? 0)) : 0) - gone, 0.1, 0.98);
  } // prettier-ignore
  best(p) {
    let top = null,
      most = -1;
    for (const m of this.trade.borne.able(p)) {
      const k = this.prowess(p, m) * (m.hp > 0 ? 1 : 0);
      if (k > most) ((most = k), (top = m));
    }
    return top && { m: top, k: most };
  }
  #may(p) {
    return (
      p.duel !== false &&
      !p.job &&
      !p.beast &&
      (KINDS.has(p.kind) || p.wild) &&
      this.trade.borne.able(p).length >= LEAST
    );
  }
  // How much one side would like to settle it so: above 0 they would.
  wants(p, o, mine, theirs, rough = 0) {
    const { trade } = this,
      x = trade.might(p) ** 1.8,
      y = trade.might(o) ** 1.8,
      battle = x / (x + y || 1),
      L = this.#leads(p),
      hate = p.gang || o.gang ? 0.35 : clamp(-(trade.s.sides[p.side]?.regard?.[o.side] ?? 0)),
      // everybody believes a little more of their own
      duel = odds(mine + 0.04 + 0.06 * L.bold, theirs),
      blood = 0.12 + 0.55 * (1 - battle), // of their own, if it comes to a battle
      mercy = 0.15 + 0.75 * L.just + 0.4 * L.weary;
    return duel - battle + mercy * blood - 0.13 - 0.25 * hate + rough;
  }
  meets(f, a, b) {
    if (!this.#may(a) || !this.#may(b)) return null;
    const { trade } = this,
      A = this.best(a),
      B = this.best(b);
    if (!A || !B) return null;
    const rough = () => 0.5 * (this.r() - 0.5),
      wa = this.wants(a, b, A.k, B.k, rough()),
      wb = this.wants(b, a, B.k, A.k, rough());
    if (wa <= 0 && wb <= 0) return null;
    const first = wa >= wb ? a : b,
      other = first === a ? b : a,
      war = trade.atWar(a.side, b.side) && !a.gang && !b.gang;
    if (min(wa, wb) <= 0) {
      if (max(wa, wb) < BADLY) return null; // not worth walking out there for
      const e = trade.note('would not settle it', f, { by: this.#who(other), to: this.#who(first), name: (first === a ? A : B).m.n, k: trade.borne.able(other).length, n: trade.borne.able(first).length, why: because(a.why, b.why), w: 1 }); // prettier-ignore
      f.asked = e?.id;
      return null;
    }
    // a whole war hangs on it only when they have had enough of it; before that, one army goes home and the war goes on
    const tired = ((trade.s.sides[a.side]?.weary ?? 0) + (trade.s.sides[b.side]?.weary ?? 0)) / 2,
      stake = a.siege || b.siege ? 'gate' : war && a.kind === 'host' && b.kind === 'host' && this.r() < tired * 1.2 - 0.1 ? 'war' : 'day'; // prettier-ignore
    f.duel = { a: A.m.i, b: B.m.i, asked: this.#who(first), stake };
    return f.duel;
  }
  #who(p) {
    return p.gang ?? p.side;
  }
  // The two, as they are now, or nothing if one of them is not there any more.
  two(f) {
    const { trade } = this,
      a = trade.party(f.a),
      b = trade.party(f.b),
      x = a?.men.find(m => m.i === f.duel?.a),
      y = b?.men.find(m => m.i === f.duel?.b);
    return x && y ? { a, b, x, y } : null;
  }
  round(f) {
    const T = this.two(f);
    if (!T) return void delete f.duel;
    const k =
      T.x.hp > 0 && T.y.hp > 0 ? odds(this.prowess(T.a, T.x), this.prowess(T.b, T.y)) : T.x.hp > 0 ? 1 : 0;
    const won = this.r() < k ? T.a : T.b,
      m = won === T.a ? T.x : T.y;
    m.hp = max(min(0.3, m.hp), m.hp - 0.35 * this.r()); // nobody comes out of it without a scratch
    this.ends(f, won);
  }
  ends(f, won, dies = this.r() >= YIELDS) {
    const { trade } = this,
      T = this.two(f);
    if (!T) return void delete f.duel;
    const lost = won === T.a ? T.b : T.a,
      [w, l] = won === T.a ? [T.x, T.y] : [T.y, T.x],
      n = trade.borne.able(won).length + trade.borne.able(lost).length,
      { stake } = f.duel,
      // before anybody is taken out of it: what they would have had of a battle
      x = trade.might(lost) ** 1.8,
      y = trade.might(won) ** 1.8,
      battle = x / (x + y || 1),
      L = this.#leads(lost);
    delete f.duel;
    if (dies || !(l.hp > 0)) {
      trade.slays(lost, l);
      dies = true;
    }
    const place = trade.nearNode(f, () => true),
      v = trade.honours.stood(won, lost, w, l, f),
      e = trade.note('settled by two', f, {
        by: this.#who(won),
        to: this.#who(lost),
        name: w.n,
        mind: v?.id,
        of: l.n,
        dead: dies ? 1 : 0,
        n, // who stood there and looked on
        what: stake,
        place: place?.name,
        node: stake === 'gate' ? (won.siege ?? lost.siege) : undefined,
        why: because(won.blames, lost.blames, won.why, lost.why, f.asked),
        w: stake === 'day' ? 2 : 3,
      });
    // They could have won it with what they have, and nobody among them is ashamed
    if (battle > 0.55 && this.r() < (battle - 0.4) * 1.3 * (1 - L.just) * (0.5 + 0.5 * L.bold)) {
      trade.note('would not abide by it', f, {
        by: this.#who(lost),
        to: this.#who(won),
        name: w.n,
        place: place?.name,
        why: because(e?.id),
        w: 3,
      });
      return e;
    }
    trade.parted(f, won, lost, e, stake);
    return e;
  }
}
