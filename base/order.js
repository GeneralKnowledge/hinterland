// The one death that is arranged. Once whoever lives behind a fighting pit has somebody there who would go a long way for them, that can be heard of at court, and a grown
// child of whoever rules wants to see it: the two of them, on a full evening, until one is dead. If it is not done, neither of them walks out (Reuben, 30 December 2026).
// It is a real person who orders it (court.js), and it is not forgotten: what comes of it is written down as a vow, with those who would have a part in it.
// In Pit.s, plain data:
//   order { by: who in the court, name, kin: 'son' | 'daughter' | 'kin', of: who rules, side, friend, state: 'comes' | 'told' | 'over', day, said: what they have agreed, end: 'done' | 'both' }
//   vows  [{ of: whose it is, on: { id, name, side }, for: { id, name }, e: the deed, day, steps: [{ what: 'tell' | 'join' | 'door' | 'him', who, name, done }] }]
import { sexOf } from './clothes.js';

const { floor, min, max } = Math,
  DEAR = 0.6, // so much they must think of whoever plays
  GROWN = 15,
  PURSE = 30;

export class Order {
  constructor(pit) {
    this.pit = pit;
  }
  get s() {
    return this.pit.s.order ?? null;
  }
  get vows() {
    return (this.pit.s.vows ??= []);
  }
  // Told, and not over.
  get on() {
    return this.s?.state === 'told';
  }
  dawn(day) {
    const { pit, s } = this,
      { you } = pit.s;
    if (s) {
      // whoever it was about is not there any more
      if (s.state !== 'over' && !pit.man(s.friend)) pit.s.order = null;
      return;
    }
    if (!you.lives || (you.won ?? 0) + (you.lost ?? 0) < 2) return;
    const friend = pit.back.lives.filter(id => id !== 'you').sort((a, b) => pit.back.likes(b, 'you') - pit.back.likes(a, 'you'))[0]; // prettier-ignore
    if (!friend || pit.back.likes(friend, 'you') < DEAR || pit.r() > 0.35) return;
    this.makes(friend, day);
  }
  // friend: one of those who live there
  makes(friend, day = floor(this.pit.day)) {
    const { pit } = this,
      { side } = pit.works.N,
      court = pit.trade.courts[side],
      R = court?.ruler;
    if (!R || R.you || !pit.man(friend)) return false;
    const p = this.#who(court, R);
    pit.s.order = {
      by: p.id,
      name: p.name,
      kin: p.of.includes(R.id) ? (sexOf(p) === 1 ? 'daughter' : 'son') : 'kin',
      of: R.name,
      side,
      friend,
      state: 'comes',
      day,
    };
    return true;
  }
  // A grown son, or a daughter, the least kind first; or somebody else of that house. If there is nobody, there is a son who was brought up elsewhere, and is back.
  #who(court, R) {
    const l = court.members(court.house(R)).filter(p => p !== R && p.id !== R.mate && court.age(p) >= GROWN),
      own = l.filter(p => p.of.includes(R.id)),
      worst = l => [...l].sort((a, b) => sexOf(a) - sexOf(b) || a.just - b.just)[0];
    if (own.length) return worst(own);
    const old = court.age(R);
    if (old > 35) {
      let name;
      for (let i = 0; i < 12; i++) if (sexOf({ name: (name = court.trade.name('court')) }) !== 1) break;
      return court.person(court.house(R), min(24, old - 18), { name, of: [R.id, R.mate].filter(Boolean), just: 0.2 }); // prettier-ignore
    }
    return worst(l) ?? court.person(court.house(R), max(GROWN + 1, old - 6), { of: [], just: 0.2 });
  }
  // It has been said to their face. It is for the evening of the next day.
  tells() {
    const { s } = this;
    if (s?.state !== 'comes') return;
    s.state = 'told';
    s.day = floor(this.pit.day);
  }
  due(day) {
    return this.on && this.s.day < day;
  }
  // The two of them talk about it. Whoever would do anything for the other one does that too.
  asks() {
    const { s, pit } = this;
    if (!this.on) return null;
    return (s.said ??= pit.back.likes(s.friend, 'you') > 0.75 ? 'lets' : 'boxes');
  }
  // For the bout of boxing.js: a friend who has made up their mind goes down in the second round.
  get throws() {
    return this.s?.said === 'lets' ? { who: 1, round: 2 } : null;
  }
  // It is over, one way or the other. seen: { won: 0 (whoever plays) | 1, how, round, spared } or nothing, if they never came.
  settles(b, seen) {
    const { pit, s } = this,
      { trade } = pit,
      { house, you } = pit.s,
      day = pit.s.night?.day ?? floor(pit.day),
      done = !!seen && seen.won === 0 && !seen.spared,
      { friend } = s,
      name = pit.person(friend)?.name ?? pit.name(friend),
      kin = trade.residents.kin?.(friend).map(q => q.id) ?? [],
      liked = pit.back.lives.filter(id => id !== 'you' && id !== friend && pit.back.likes(id, friend) > 0.2).sort((x, y) => pit.back.likes(y, friend) - pit.back.likes(x, friend)); // prettier-ignore
    Object.assign(b, { won: seen?.won ?? 1, how: seen?.how ?? 'did not come', round: seen?.round ?? 0 });
    Object.assign(s, { state: 'over', end: done ? 'done' : 'both' });
    // nobody has the face to pay out on that: everybody has their coin back
    for (const [id, , n] of b.bets) {
      const p = pit.person(id),
        q = pit.s.regs.find(q => q.id === id),
        back = min(n, floor(house.coin));
      if (q?.owes >= n) q.owes -= n;
      else if (p && !p.gone) ((house.coin -= back), (p.coin += back));
    }
    for (const o of you.bets) {
      if (o.day !== day || o.k !== b.k || o.done) continue;
      const from = o.with ? (pit.person(o.with) ?? { coin: 0 }) : house;
      o.done = true;
      o.got = min(o.n, floor(from.coin));
      from.coin -= o.got;
      you.due += o.got;
    }
    const e = pit.note('pit order', { who: name, mind: friend, of: s.name, side: s.side, what: s.end, ...(done && { by: 'you' }), w: 3 }); // prettier-ignore
    this.#vow(name, done ? 'you' : (liked[0] ?? kin[0] ?? null), kin, liked, e, day);
    pit.s.men = pit.s.men.filter(m => m.id !== friend);
    pit.person(friend)?.dies('an order');
    if (!done) return { won: null, lost: friend, prize: 0 };
    // those who liked them know that it was not whoever did it who wanted it. It does not help
    for (const id of liked) pit.back.turns(id, 'you', -0.25);
    const c = trade.courts[s.side]?.c,
      n = min(PURSE, floor(max(0, c?.chest ?? 0) / 4));
    if (n) ((c.chest -= n), (you.due += n));
    you.won = (you.won ?? 0) + 1;
    return { won: 'you', lost: friend, prize: n };
  }
  // Who would have a part in it: whoever has to be told, whoever would come along, whoever could open a door, and the one it is about.
  #vow(name, of, kin, liked, e, day) {
    const { pit, s } = this,
      court = pit.trade.courts[s.side],
      R = court.ruler,
      foe = court.houses.filter(h => h.id !== R?.house && court.head(h)).sort((a, b) => a.mood - b.mood)[0],
      by = foe && court.head(foe),
      step = (what, who, n) => who && { what, who, name: n, done: false },
      p = id => pit.person(id)?.name;
    this.vows.push({
      of,
      on: { id: s.by, name: s.name, side: s.side },
      for: { id: s.friend, name },
      e: e?.id,
      day,
      steps: [
        step('tell', kin[0], p(kin[0])),
        step(
          'join',
          liked.find(id => id !== of),
          p(liked.find(id => id !== of)),
        ),
        step('door', by?.id, by?.name),
        step('him', s.by, s.name),
      ].filter(Boolean),
    });
  }
}
