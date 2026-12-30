// What follows from what. Whoever changes something in the land writes it down (trade.note, ledger.js), and here is one table of what the others make of it: who
// is afraid, who mourns, who stays at home. So nobody has to know whom their doings concern. And what nobody has written down is noticed all the same: every
// morning each place looks at who and what is there, and at who and what was there yesterday.
//   trade.quiet(node)   0 to 1: how much of the life in the streets has stopped, for whatever reason
// Kept in trade.s.nodes[id]: seen: { folk, food } of yesterday, hush: { from, day, k, why }
const { min, max, round, hypot } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v));

// kind of deed: f(trade, e, node of it, its book N, the book of its side S)
const TABLE = {
  // the dead are counted by those who are left
  'many died'(T, e, n, N, S) {
    const k = clamp(e.n / max(10, N.folk + e.n) / 0.08);
    hush(T, n, 1 + 4 * k, 0.4 + 0.5 * k, 'mourning');
    if (n.kind === 'city' && S) {
      S.weary = clamp(S.weary + 0.25 * k);
      S.uproar = clamp(S.uproar + (e.how === 'illness' ? 0.1 : 0.2) * k);
      const c = T.courts[N.side]?.c;
      if (c) c.trust = clamp(c.trust - 0.08 * k);
      // there are beds and work inside for those before the gates
      const G = T.gates[n.id];
      for (const h of (G?.homes ?? []).slice(0, round(5 * k))) G.leaves(h, 'moved in', n.id);
    }
    if (S) S.fear = clamp((S.fear ?? 0) + 0.15 * k);
    T.lives.happened({ who: T.some(n.id, 6), thing: 'so many graves', did: 'buried', loss: 0.3 + 0.3 * k, danger: 0.2 * k, facts: { how: e.how }, place: n.name }); // prettier-ignore
  },
  sickness(T, e, n, N, S) {
    hush(T, n, 10, 0.45, 'illness');
    if (n.kind === 'city') T.courts[N.side].c.trust = clamp(T.courts[N.side].c.trust - 0.02);
    if (S) S.fear = clamp((S.fear ?? 0) + 0.05);
  },
  'sickness over': (T, e, n, N) => delete N.hush,
  // nobody says it aloud, and nobody goes into the wood alone
  'ate the dead'(T, e, n, N, S) {
    hush(T, n, 6, 0.3, 'dread');
    if (S) S.fear = clamp((S.fear ?? 0) + 0.1);
    T.lives.happened({
      who: T.some(n.id, 3),
      thing: 'the people in the wood',
      did: 'feared',
      danger: 0.5,
      place: n.name,
    });
  },
  // a farm with stakes round it and those people inside: nobody goes that way, and every door near it is barred at dusk
  'took the place'(T, e, n, N, S) {
    hush(T, n, 10, 0.5, 'dread');
    if (S) S.fear = clamp((S.fear ?? 0) + 0.2);
    T.lives.happened({
      who: T.some(n.id, 4),
      thing: 'the farm',
      did: 'feared',
      danger: 0.7,
      loss: 0.3,
      place: n.name,
    });
  },
  // the men who went to fetch them out did not come out either
  'gave themselves up'(T, e, n, N, S) {
    hush(T, n, 14, 0.6, 'dread');
    if (S) S.fear = clamp((S.fear ?? 0) + 0.15);
  },
  // they come in at the gate on carts and on foot, and everybody sees it. Fear first, then anger at whoever sent them, and a town that has to feed them
  'came home maimed'(T, e, n, N, S) {
    const k = clamp(e.n / 20);
    hush(T, n, 3 + 6 * k, 0.5, 'mourning');
    if (S) {
      S.fear = clamp((S.fear ?? 0) + 0.2 + 0.2 * k);
      S.uproar = clamp(S.uproar + 0.15 * k);
      S.weary = clamp(S.weary + 0.2 * k);
      const c = T.courts[N.side]?.c;
      if (c) c.trust = clamp(c.trust - 0.1 * k);
    }
    T.lives.happened({
      who: T.some(n.id, 6),
      thing: 'the men who came back',
      did: 'saw',
      danger: 0.6,
      loss: 0.5,
      place: n.name,
    });
  },
  // men are called up, and those who stay behind count their stores
  war(T, e) {
    for (const n of T.set.nodes)
      if (e.by === T.s.nodes[n.id].side || e.to === T.s.nodes[n.id].side) {
        hush(T, n, 6, 0.35, 'war');
        T.lives.happened({ who: T.some(n.id, 2), thing: 'war', did: 'feared', danger: 0.35, place: n.name });
      }
  },
  peace(T, e) {
    for (const n of T.set.nodes) if (T.s.nodes[n.id].hush?.why === 'war') delete T.s.nodes[n.id].hush;
    for (const id of [e.by, e.to])
      if (T.s.sides[id]) T.s.sides[id].fear = clamp((T.s.sides[id].fear ?? 0) - 0.2);
  },
  // those whose homes burn go where there is bread
  taken: (T, e, n) => hush(T, n, 8, 0.7, 'war'),
  sacked: (T, e, n) => hush(T, n, 12, 0.8, 'war'),
  'stores gone'(T, e, n, N, S) {
    if (S) S.uproar = clamp(S.uproar + (n.kind === 'city' ? 0.15 : 0.03));
    T.lives.happened({ who: T.some(n.id, 4), thing: 'the empty granary', did: 'feared', danger: 0.3, loss: 0.2, place: n.name }); // prettier-ignore
  },
  // the fighting pit (pit.js): whoever sat there that evening saw it, and those who have coin on the next one think twice
  'pit death'(T, e, n, N, S) {
    if (S) S.uproar = clamp(S.uproar + 0.01);
    T.lives.happened({ who: T.some(n.id, 3), thing: 'the pit', did: 'saw somebody die', loss: 0.2, danger: 0.3, wrong: 0.3, place: n.name }); // prettier-ignore
  },
  // the great night was the talk of the streets for a week
  'pit champion': (T, e, n) => T.lives.happened({ who: T.some(n.id, 4), thing: 'the pit', did: 'cheered', good: 0.3, place: n.name }), // prettier-ignore
  'pit sold': (T, e, n) => T.lives.happened({ who: T.some(n.id, 3), thing: 'the pit', did: 'was cheated', loss: 0.15, wrong: 0.4, place: n.name }), // prettier-ignore
  // hunters without anything to hunt, woodcutters without a wood
  'no game': (T, e, n) => T.lives.happened({ who: T.some(n.id, 2), thing: 'the empty wood', did: 'lost', loss: 0.3, place: n.name }), // prettier-ignore
  'wood gone': (T, e, n) => T.lives.happened({ who: T.some(n.id, 2), thing: 'the wood', did: 'lost', loss: 0.35, place: n.name }), // prettier-ignore
  // who took what lay there (lies.js): it is a good day for them, and a wrong to whoever it belonged to
  'taken up'(T, e) {
    if (e.who && e.what !== 'back') T.lives.happened({ who: [e.who], thing: 'what lay there', did: 'found', good: 0.3, wrong: e.what === 'stolen' ? 0.3 : 0 }); // prettier-ignore
    if (e.what === 'stolen' && T.node[e.to]) T.lives.happened({ who: T.some(e.to, 1), thing: 'what was left lying', did: 'lost', loss: 0.25 }); // prettier-ignore
  },
  'given back'(T, e, n, N, S) {
    const of = N?.side;
    if (of && of !== e.by) T.regard(of, e.by, 0.03);
    T.lives.happened({
      who: T.some(e.to, 1),
      thing: 'what was lost',
      did: 'got back',
      good: 0.35,
      relief: 0.3,
    });
  },
  // A letter has come (letters.js). They do what it says, for they know nothing else.
  letter: (T, e, n, N, S) => LETTERS[e.what]?.(T, e, n, N, S),
  // whoever kept the birds has read what was not theirs, and it has come out
  'letters read'(T, e, n, N, S) {
    if (S) S.uproar = clamp(S.uproar + 0.02);
    T.lives.happened({ who: T.some(n.id, 3), thing: 'the letters', did: 'heard', wrong: 0.2, danger: e.what === 'hanged' ? 0.3 : 0, place: n.name }); // prettier-ignore
  },
  promised: (T, e, n) => T.lives.happened({ who: T.some(n.id, 3), thing: 'the cart that was promised', did: 'waited', loss: 0.4, wrong: 0.4, place: n.name }), // prettier-ignore
  cold(T, e, n, N, S) {
    if (S && n.kind === 'city') S.uproar = clamp(S.uproar + 0.06);
  },
};
const LETTERS = {
  answer(T, e, n, N) {
    N.loyal = clamp((N.loyal ?? 0.5) + (e.n > 0 ? 0.05 : -0.05));
    T.lives.happened({ who: T.some(n.id, 2), thing: 'the letter', did: 'heard', ...(e.n > 0 ? { relief: 0.4, good: 0.3 } : { loss: 0.3, wrong: 0.2 }), place: n.name }); // prettier-ignore
  },
  watch: (T, e, n, N) => (N.warned = T.day),
  // nobody drives out while the guards are after somebody
  thieves: (T, e, n, N) => N.trader && (N.wary = e.safe ? 0 : max(N.wary ?? 0, T.day + 2)),
  greeting: (T, e, n, N) => N.side !== e.by && T.regard(N.side, e.by, 0.05 * e.tone),
  peace(T, e, n, N) {
    if (N.side !== e.by && !T.yours(N.side) && T.atWar(N.side, e.by)) T.sue(e.by);
  },
};
function hush(T, n, days, k, why) {
  const N = T.s.nodes[n.id],
    old = N.hush;
  if (old && old.k > k && old.day > T.day) return;
  N.hush = { from: Math.ceil(T.day - 1e-6), day: round(T.day + days), k, why }; // from the next morning on
}

export class Follows {
  constructor(trade) {
    this.trade = trade;
    if (trade.ledger) trade.ledger.hears('follows', e => this.#hears(e));
  }
  #hears(e) {
    const f = TABLE[e.kind],
      T = this.trade;
    if (!f || e.day < T.day - 2) return;
    // where it happened: whatever says so
    const n = T.node[e.node] ?? T.node[e.to] ?? T.nearNode(e),
      N = T.s.nodes[n?.id];
    if (N && hypot(n.x - e.x, n.z - e.z) < 4000) f(T, e, n, N, T.s.sides[N.side]);
  }
  // Every morning, before anything else.
  dawn() {
    const { trade: T } = this,
      { land } = T;
    for (const n of T.set.nodes) {
      const N = T.s.nodes[n.id],
        was = N.seen,
        food = N.stock.food;
      if (N.hush && N.hush.day < T.day) delete N.hush;
      N.seen = { folk: N.folk, food, n: min(4, (was?.n ?? 0) + 1) };
      if (!was || was.n < 4) continue; // in the first days everybody is still finding a place
      const gone = was.folk - N.folk - (N.moved ?? 0);
      delete N.moved;
      if (gone > max(3.5, 0.02 * was.folk)) T.note('many died', n, { to: n.id, n: round(gone), how: N.how, w: gone > 0.1 * was.folk ? 3 : 2 }); // prettier-ignore
      delete N.how;
      if (was.food > 25 && food < 0.25 * was.food && n.kind !== 'farm') T.note('stores gone', n, { to: n.id, n: round(was.food - food), w: 2 }); // prettier-ignore
      if (n.kind === 'farm') continue;
      for (const [k, v, kind] of [
        ['game', land.game(n), 'no game'],
        ['woods', land.woods(n), 'wood gone'],
      ]) {
        if (v < 0.3 && !N.lacks?.[k]) {
          (N.lacks ??= {})[k] = true;
          T.note(kind, n, { to: n.id, w: 2 });
        } else if (v > 0.6 && N.lacks?.[k]) delete N.lacks[k];
      }
    }
  }
}
