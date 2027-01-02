// What follows from what. Whoever changes something in the land writes it down (trade.note, ledger.js), and here is one table of what the others make of it: who
// is afraid, who mourns, who stays at home. So nobody has to know whom their doings concern. And what nobody has written down is noticed all the same: every
// morning each place looks at who and what is there, and at who and what was there yesterday.
//   trade.quiet(node)   0 to 1: how much of the life in the streets has stopped, for whatever reason
// Kept in trade.s.nodes[id]: seen: { folk, food } of yesterday, hush: { from, day, k, why }
// A line that makes something happen calls the door of whoever owns that, and passes the deed on, so that what follows names it (why). Each has a
// chance, or a reason in the people concerned, to come to nothing; and each is bounded by what it calls (a plea in forty days, one trouble to a band).
import { whys } from './ledger.js';
import { roles } from './roles.js';
import { AFTER } from './happens.js';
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
  // something comes at night, and nobody knows what: every door is barred, and those with the thinnest sleep hear it on the roof (prowls.js)
  clawed: (T, e, n, N, S) => prowled(T, e, n, S, 7, 0.5, 0.7),
  mauled: (T, e, n, N, S) => prowled(T, e, n, S, 5, 0.35, 0.6),
  glimpsed: (T, e, n, N, S) => prowled(T, e, n, S, 2, 0.2, 0.35),
  'hit it': (T, e, n, N, S) => prowled(T, e, n, S, 2, 0.2, 0.3),
  // and then it has a face, and somebody knew it
  'it was a man'(T, e, n, N, S) {
    delete N.hush;
    if (S) S.fear = clamp((S.fear ?? 0) - 0.05);
    T.lives.happened({ who: T.some(n.id, 5), thing: 'what comes at night', did: 'watched', relief: 0.8, wonder: 0.5, place: n.name }); // prettier-ignore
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
  // two lots of them fight in the middle of a city (hinterland/js/crews.js), and whoever lives there shuts the lower half of the door
  'fought in the street'(T, e, n, N, S) {
    if (!e.dead) return;
    hush(T, n, 1.5, 0.25, 'dread');
    if (S) S.fear = clamp((S.fear ?? 0) + 0.04);
  },
  'set it on fire'(T, e, n, N, S) {
    hush(T, n, 2, 0.2, 'dread');
    if (S) S.fear = clamp((S.fear ?? 0) + 0.06);
  },
  // somebody gives out bread, and it is not whoever rules
  'bread in the quarter'(T, e, n, N) {
    const c = T.courts[N.side]?.c;
    if (c && N.hunger > 0.2) c.trust = clamp(c.trust - 0.03);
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
  // So many fires in the wood: whoever lives near them bars the door, and the city starts to count its soldiers (conquest.js)
  'a horde gathers'(T, e, n, N, S) {
    for (const o of T.set.nodes)
      if (o.kind !== 'city' && hypot(o.x - e.x, o.z - e.z) < 3500 && T.s.nodes[o.id].side === e.to)
        hush(T, o, 8, 0.4, 'dread');
    const m = seat(T, e.to);
    if (m)
      T.lives.happened({
        who: T.some(m.id, 4),
        thing: 'the fires in the wood',
        did: 'feared',
        danger: 0.5,
        place: m.name,
      });
  },
  'the horde marches'(T, e) {
    const m = seat(T, e.to);
    if (!m) return;
    hush(T, m, 4, 0.6, 'dread');
    T.s.sides[e.to].fear = clamp((T.s.sides[e.to].fear ?? 0) + 0.2);
  },
  'fed the horde': (T, e, n) => hush(T, n, 5, 0.5, 'dread'),
  'took for what they know'(T, e, n, N, S) {
    hush(T, n, 3, 0.35, 'dread');
    if (S) S.fear = clamp((S.fear ?? 0) + 0.04);
    T.lives.happened({
      who: T.some(n.id, 3),
      thing: 'the people in the wood',
      did: 'feared',
      danger: 0.4,
      loss: 0.3,
      place: n.name,
    });
  },
  'took the heir': (T, e, n) => void T.lives.happened({ who: T.some(n.id, 4), thing: 'the one who did not ride home', did: 'feared', danger: 0.3, loss: 0.3, place: n.name }), // prettier-ignore
  'took the city'(T, e, n, N, S) {
    hush(T, n, 16, 0.75, 'dread');
    if (S) S.fear = clamp((S.fear ?? 0) + 0.3);
    T.lives.happened({ who: T.some(n.id, 10), thing: 'the day they came up the steps', did: 'hid', danger: 0.9, loss: 0.5, place: n.name }); // prettier-ignore
  },
  'judged their way': (T, e, n) => void T.lives.happened({ who: T.some(n.id, 3), thing: 'the new law', did: 'had to look', danger: 0.5, wrong: 0.5, place: n.name }), // prettier-ignore
  'the yoke is broken'(T, e, n, N) {
    if (e.how === 'grew like them') return;
    delete N.hush;
    T.lives.happened({
      who: T.some(n.id, 8),
      thing: 'the day they were gone',
      did: 'sang',
      relief: 0.8,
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
  // a levy (musters.js): the sergeant takes whom he can use, and in the end so many come back
  'taken for the army'(T, e, n, N) {
    if (N) N.loyal = clamp((N.loyal ?? 0) - 0.02 * e.n);
    T.lives.happened({ who: T.some(n.id, 3), thing: 'the levy', did: 'saw them go', loss: 0.35, danger: 0.3, wrong: 0.2, place: n.name }); // prettier-ignore
  },
  'did not come home'(T, e, n, N) {
    if (N) N.loyal = clamp((N.loyal ?? 0) - 0.02 * e.n);
    T.lives.happened({ who: T.some(n.id, 4), thing: 'the war', did: 'waited', loss: 0.6, wrong: 0.35, place: n.name }); // prettier-ignore
  },
  // they came with swords when there was a letter in the house that said it was over
  'fought after the peace'(T, e, n, N) {
    T.regard(e.to, e.by, -0.2);
    if (N) N.hunger = clamp(N.hunger + 0.15);
    T.lives.happened({ who: T.some(n.id, 4), thing: 'the war', did: 'fell in the peace', loss: 0.5, wrong: 0.6, danger: 0.4, place: n.name }); // prettier-ignore
  },
  // no war and no word, and yet they came at them
  'fell upon'(T, e) {
    if (T.s.sides[e.to]) T.regard(e.to, e.by, -0.12);
  },
  // one died there, or nobody, and it could have been all of them (champions.js)
  'settled by two'(T, e, n) {
    for (const [x, y] of [[e.by, e.to], [e.to, e.by]]) if (T.s.sides[x] && T.s.sides[y]) T.regard(x, y, 0.08); // prettier-ignore
    for (const x of [e.by, e.to])
      if (T.s.sides[x]) T.s.sides[x].fear = clamp((T.s.sides[x].fear ?? 0) - 0.05);
    if (n) T.lives.happened({ who: T.some(n.id, 4), thing: 'the fight of the two', did: 'watched', relief: 0.5, wonder: 0.6, place: n.name }); // prettier-ignore
  },
  // whoever does that is not believed again, and not only by those it was done to
  'would not abide by it'(T, e) {
    for (const x of T.sides) if (x !== e.by && T.s.sides[e.by]) T.regard(x, e.by, x === e.to ? -0.3 : -0.1);
  },
  // wild people who come by day and do not hide
  raided(T, e, n, N, S) {
    if (S) S.fear = clamp((S.fear ?? 0) + 0.15);
    hush(T, n, 4, 0.5, 'raid');
    T.lives.happened({ who: T.some(n.id, 4), thing: 'the wild ones', did: 'came by day', loss: 0.4, danger: 0.7, place: n.name }); // prettier-ignore
  },
  charged(T, e, n, N, S) {
    if (T.s.sides[e.to]) T.s.sides[e.to].fear = clamp((T.s.sides[e.to].fear ?? 0) + 0.06);
  },
  // Nobody gets in or out: who is inside counts what there is to eat, and remembers the day the tents went up
  'laid siege'(T, e, n) {
    hush(T, n, 10, 0.6, 'war');
    T.lives.happened({ who: T.some(n.id, 6), thing: 'the army before the gate', did: 'held', danger: 0.6, loss: 0.3, place: n.name }); // prettier-ignore
  },
  'siege given up'(T, e, n, N) {
    if (N.hush?.why === 'war') delete N.hush;
    T.lives.happened({ who: T.some(n.id, 6), thing: 'the morning the tents were gone', did: 'held', danger: 0.3, relief: 0.8, place: n.name }); // prettier-ignore
  },
  // those whose homes burn go where there is bread
  taken: (T, e, n) => hush(T, n, 8, 0.7, 'war'),
  sacked: (T, e, n) => hush(T, n, 12, 0.8, 'war'),
  'stores gone'(T, e, n, N, S) {
    if (S) S.uproar = clamp(S.uproar + (n.kind === 'city' ? 0.15 : 0.03));
    T.lives.happened({ who: T.some(n.id, 4), thing: 'the empty granary', did: 'feared', danger: 0.3, loss: 0.2, place: n.name }); // prettier-ignore
  },
  // the fighting pit (pit.js): whoever sat there that evening saw it, and those who have coin on the next one think twice ('pit death' is below)
  // the great night was the talk of the streets for a week
  'pit champion': (T, e, n) => T.lives.happened({ who: T.some(n.id, 4), thing: 'the pit', did: 'cheered', good: 0.3, place: n.name }), // prettier-ignore
  // it was meant to be seen, and it was: nobody says anything on the way home
  'pit order'(T, e, n, N, S) {
    if (S) S.uproar = clamp(S.uproar + 0.05);
    const c = T.courts[e.side]?.c;
    if (c) ((c.trust = clamp(c.trust - 0.06)), (c.dread = clamp((c.dread ?? 0) + 0.06)));
    T.lives.happened({ who: T.some(n.id, 6), thing: 'the pit', did: 'saw somebody die', loss: 0.2, danger: 0.4, wrong: 0.7, place: n.name }); // prettier-ignore
  },
  'pit sold': (T, e, n) => T.lives.happened({ who: T.some(n.id, 3), thing: 'the pit', did: 'was cheated', loss: 0.15, wrong: 0.4, place: n.name }), // prettier-ignore
  'pit five': (T, e, n) => e.n > 2 && T.lives.happened({ who: T.some(n.id, 2 + e.n), thing: 'the pit', did: 'cheered', good: 0.12 * e.n, place: n.name }), // prettier-ignore
  'pit cheat': (T, e, n) => T.lives.happened({ who: T.some(n.id, 3), thing: 'the pit', did: 'was cheated', loss: 0.05, wrong: 0.4, place: n.name }), // prettier-ignore
  'pit knife': (T, e, n) => T.lives.happened({ who: T.some(n.id, 3), thing: 'the pit', did: 'saw a knife thrown', danger: 0.35, wrong: 0.3, place: n.name }), // prettier-ignore
  // hunters without anything to hunt, woodcutters without a wood
  'no game': (T, e, n) => T.lives.happened({ who: T.some(n.id, 2), thing: 'the empty wood', did: 'lost', loss: 0.3, place: n.name }), // prettier-ignore
  'wood gone': (T, e, n) => T.lives.happened({ who: T.some(n.id, 2), thing: 'the wood', did: 'lost', loss: 0.35, place: n.name }), // prettier-ignore
  // who took what lay there (lies.js): it is a good day for them, and a wrong to whoever it belonged to
  'taken up'(T, e) {
    if (e.who && e.what !== 'back') T.lives.happened({ who: [e.who], thing: 'what lay there', did: 'found', good: 0.3, wrong: e.what === 'stolen' ? 0.3 : 0 }); // prettier-ignore
    if (e.what === 'stolen' && T.node[e.to]) T.lives.happened({ who: T.some(e.to, 1), thing: 'what was left lying', did: 'lost', loss: 0.25 }); // prettier-ignore
  },
  // Horses (horses.js). It stands before the door with nobody on it: whoever is at home knows what that means before they know anything.
  'empty saddle'(T, e, n) {
    if (e.to === 'you') return;
    const kin = e.who ? T.residents.kin(e.who).map(p => p.id) : [];
    T.lives.happened({ who: kin.length ? kin : T.some(e.node, 2), thing: 'the empty saddle', did: 'feared', danger: 0.4, loss: e.what === 'dead' ? 0.4 : 0.1, place: n.name }); // prettier-ignore
  },
  'rider found'(T, e, n) {
    const at = T.node[e.node];
    if (!at) return;
    const kin = e.who ? T.residents.kin(e.who).map(p => p.id) : [];
    T.lives.happened({ who: kin.length ? kin : T.some(e.node, 2), thing: e.name, did: 'buried', loss: 0.6, danger: e.what === 'fell' ? 0 : 0.3, relief: 0.15, place: at.name }); // prettier-ignore
    if (at.kind !== 'city') hush(T, at, 2, 0.3, 'mourning');
  },
  'horse found': (T, e) => e.who && T.lives.happened({ who: [e.who], thing: 'a horse', did: 'found', good: 0.5, wrong: e.of ? 0.15 : 0 }), // prettier-ignore
  'accused over a horse'(T, e, n) {
    if (e.who) T.lives.happened({ who: [e.who], thing: 'the judge', did: 'stood', seen: 0.6, danger: 0.4, wrong: e.what === 'held' ? 0.6 : 0.2, place: n.name }); // prettier-ignore
    if (e.what === 'held') T.lives.happened({ who: T.some(n.id, 2), thing: e.of, did: 'heard', danger: 0.2, place: n.name }); // prettier-ignore
  },
  'horse brought back': (T, e, n) => T.lives.happened({ who: T.some(n.id, 2), thing: 'the horse', did: 'got back', good: 0.35, relief: 0.2, place: n.name }), // prettier-ignore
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
  // somebody walks to the seat to ask where it is (jobs.js); or they only wait, and think their own thoughts
  promised(T, e, n, N) {
    T.lives.happened({ who: T.some(n.id, 3), thing: 'the cart that was promised', did: 'waited', loss: 0.4, wrong: 0.4, place: n.name }); // prettier-ignore
    if (T.r('follows') < 0.55) plead(T, e, n, N);
  },
  // the warden of the roads is to hear of it, where it is known whose doing it was that nobody dares the road
  'road given up'(T, e) {
    const n = T.node[e.by]; // the place whose driver stays at home (`to` is where they would have gone)
    if (whys(e).some(id => T.gang(T.ledger.get(id)?.by)) && T.r('follows') < 0.2)
      plead(T, e, n, T.s.nodes[n.id]);
  },
  // a town that trusts its seat tells it who robbed the cart it went hungry for
  hungry(T, e, n, N) {
    const g = e.by && T.gang(e.by),
      M = T.ledger.get(whys(e)[0]); // the robbery, where it was
    if (g && T.r('follows') < 0.2 + 0.6 * (N.loyal ?? 0.5))
      T.want(N.side, g.id, 0.3, M?.x ?? e.x, M?.z ?? e.z, e.id);
  },
  // the house that keeps fighters (school.js): an afternoon everybody talks of, and a night on which nobody in the streets round it slept
  'school show': (T, e, n) => T.lives.happened({ who: T.some(n.id, 5), thing: 'the yard', did: 'cheered', good: 0.25, danger: e.what === 'dead' ? 0.15 : 0, place: n.name }), // prettier-ignore
  'school freed': (T, e, n) => T.lives.happened({ who: [...T.residents.kin(e.soul).map(p => p.id), ...T.some(n.id, 2)], thing: 'the yard', did: 'saw somebody walk out', relief: 0.4, good: 0.4, place: n.name }), // prettier-ignore
  'school bought': (T, e, n) => { const who = T.residents.kin(e.soul).map(p => p.id); if (who.length && e.what !== 'glory') T.lives.happened({ who, thing: 'the yard', did: 'lost somebody to it', loss: 0.5, wrong: 0.5, place: n.name }); }, // prettier-ignore
  'school rising'(T, e, n, N, S) {
    hush(T, n, 3, 0.35, 'dread');
    if (S) {
      S.fear = clamp((S.fear ?? 0) + 0.06 + 0.01 * e.out);
      S.uproar = clamp((S.uproar ?? 0) + 0.04); // some would have opened the gate for them
    }
    T.lives.happened({ who: T.some(n.id, 5), thing: 'the yard', did: 'heard it in the night', danger: 0.5, wonder: 0.4, place: n.name }); // prettier-ignore
  },
  // the city where somebody went down in the pit: one of their family goes to the judge over it (cases.js), or bears it
  'pit death'(T, e, n, N, S) {
    if (S) S.uproar = clamp(S.uproar + 0.01);
    T.lives.happened({ who: T.some(n.id, 3), thing: 'the pit', did: 'saw somebody die', loss: 0.2, danger: 0.3, wrong: 0.3, place: n.name }); // prettier-ignore
    const C = T.cases[e.node],
      kin = e.mind && e.by ? T.residents.kin(e.mind) : [],
      p = kin.length ? kin[Math.floor(T.r('follows') * kin.length)] : null;
    if (C && p && T.r('follows') < 0.75 - 0.4 * p.care) C.done({ kind: 'struck', over: 'ring', by: e.by, to: p.id, what: 'a death in the pit', saw: [p.id], place: n.name, day: Math.floor(T.day), why: e.id }); // prettier-ignore
  },
  // whoever drank it wants to know where that wagon has gone (needs.js); or they are only glad to be up again
  'false cure'(T, e, n) {
    if (T.needs && e.name && T.r('follows') < 0.45) T.needs.raise(n.id, 'who', 9, { foe: e.name, deed: 'cure', cure: e.id, pay: 4 }); // prettier-ignore
  },
  // a name and no face: somebody there asks every stranger who it is, to thank them or to see them hanged. Or the name is enough for them
  figure(T, e, n) {
    if (!T.needs || T.r('follows') > 0.5) return;
    const mine = whys(e).some(id => T.ledger.get(id)?.by === 'you');
    T.needs.raise(n.id, 'who', 9, { foe: null, deed: 'figure', figure: e.id, called: e.called, way: e.way, ...(mine && { by: 'you' }), pay: e.way === 'gives' ? 0 : 6 }); // prettier-ignore
  },
  // one caught in a barn is held there like anybody else (troubles.js); a farm of a few people lets him run back to the wood
  'caught stealing'(T, e) {
    const tr = T.bands?.troubles,
      b = T.bands?.of(e.to),
      m = b?.men.find(m => m.i === e.i);
    if (!tr || !m || m.out || tr.of(b) || (T.s.nodes[e.by].folk < 6 && T.r('follows') < 0.5)) return;
    tr.miss(b, m, 'held', e.by, e.id);
  },
  // the town that was robbed of its grain does not forget whose walker it was (jobs.js), unless it has bread enough to be generous
  'bread stolen'(T, e, n, N) {
    if (T.jobs && N.stock.food < 40 + 80 * T.r('follows')) T.jobs.spurns(n.id, e.by, e);
  },
  // they came at night for a child and broke nothing; the town woke all the same, and some there want them gone (troubles.js)
  'child fetched'(T, e, n, N) {
    const tr = T.bands?.troubles,
      b = T.bands?.of(e.by);
    if (tr && b && !tr.of(b) && !b.friends?.[n.id] && T.r('follows') < 0.2 + N.folk / 200)
      tr.drive(b, n.id, e.id);
  },
  // two at a tavern cannot be in the same room any more. As they are, and as it stands between them: they settle it in the pit, go to the judge, or shake
  // hands. Or nothing comes of it, and it fades like anything else.
  rivals(T, e, n) {
    const W = T.works[e.node] ?? T.inns?.get(e.node),
      o = W?.tavern.rivals(e);
    if (!o) return;
    const { a, b, owes, cheat, ids } = o,
      hot = (a.hot + b.hot) / 2,
      known = ids.every(id => id && T.residents.person(id) && !T.residents.person(id).gone),
      pit = known && W.pit ? 0.9 * hot * hot : 0,
      judge = known && T.cases[e.node] ? 0.25 * (owes > 0 || cheat) + 0.3 * (1 - hot) : 0,
      up = 0.55 * (1 - hot) + (owes ? 0 : 0.2),
      none = 0.45;
    let v = T.r('rivals') * (pit + judge + up + none);
    if ((v -= pit) < 0) return void W.pit.matches(ids[0], ids[1], e);
    if ((v -= judge) < 0) {
      // the one with the grudge goes: over what the other owes, or over the last blow
      const debt = (b.owes[a.i] ?? 0) > 0;
      return void T.cases[e.node].done({ kind: debt ? 'defaulted' : 'struck', by: ids[1], to: ids[0], what: debt ? 'what was owed' : 'a blow', worth: debt ? b.owes[a.i] : 0, saw: [ids[0]], place: n.name, day: Math.floor(T.day), why: e.id }); // prettier-ignore
    }
    if ((v -= up) < 0) W.tavern.makesUp(e);
  },
  // Small things that happen to what is in a larder (befalls.js). Each may turn into an ask (needs.turn reads which way from the deed), or something
  // else comes of it, or nothing does. Their chances are drawn apart (`small`), so that what follows from everything else does not move with them.
  // gone from next door: those who lost them ask after them, or put up with it and think their own thoughts of the people there
  'helped themselves'(T, e, n) {
    if (T.needs && small(T) < 0.6) return void T.needs.turn(e);
    const id = e.saw?.[0] ?? T.some(e.node, 1)[0]; // whoever saw it minds it most
    if (T.owns.taken({ by: e.by, to: id, what: e.what, n: e.n, why: e.id, saw: e.quiet ? [] : [id] })) return;
    T.lives.happened({ who: T.some(e.node, 1), thing: 'what was taken', did: 'lost', loss: 0.15, wrong: 0.2, place: n.name }); // prettier-ignore
  },
  // Somebody's horse is gone, or dead, or its bags are empty (horses.js). Whoever it belongs to loses it, and where the traveller has it, wants it back (owns.js).
  'horse stolen'(T, e) {
    T.lives.happened({ who: someone(T, e.to), thing: e.name ?? 'the horse', did: 'lost', loss: 0.6 });
    if (e.by === 'you') T.owns.taken({ by: 'you', to: e.to, what: 'horse', key: `horse:${T.horses?.l.find(h => h.name === e.name && h.owner === e.to)?.id}`, worth: 30, why: e.id, saw: seen(T, e.to) }); // prettier-ignore
  },
  'horse killed'(T, e) {
    const who = someone(T, e.to);
    T.lives.happened({ who, thing: e.name ?? 'the horse', did: 'buried', loss: 0.7 });
    if (e.by === 'you' && seen(T, e.to).length) T.lives.happened({ who: [...who, ...who.flatMap(id => T.residents.kin(id).slice(0, 3).map(k => k.id))], thing: 'you', living: 1, did: 'saw it done by', hurt: 0.5 }); // prettier-ignore
  },
  'looked in the bags'(T, e) {
    if (e.by === 'you' && e.n > 0)
      T.owns.taken({ by: 'you', to: e.to, what: 'coin', n: e.n, why: e.id, saw: [] });
  },
  // robbers who are no more have nothing any longer: what was somebody's goes home
  broken(T, e) {
    T.horses?.freed(e.to, e);
    T.driven.freed(e.to, e);
  },
  // a band that was robbed by a town, or had something taken from it: they know where that is (bands.js, #sets)
  // ---- sworn brothers (sworn.js)
  'took a vow'(T, e, n, N, S) {
    if (S) S.fear = clamp((S.fear ?? 0) - 0.06);
    T.lives.happened({
      who: T.some(n.id, 6),
      thing: e.what,
      did: 'watched',
      wonder: 0.5,
      relief: 0.3,
      place: n.name,
    });
  },
  'opened a house'(T, e, n, N, S) {
    if (S) S.fear = clamp((S.fear ?? 0) - 0.08);
    T.lives.happened({
      who: T.some(n.id, 4),
      thing: e.name,
      did: 'watched',
      relief: 0.35,
      wonder: 0.2,
      place: n.name,
    });
  },
  // somebody who had begun to live among them is led away, before everybody
  'was fetched back'(T, e, n, N, S) {
    if (e.w < 2) return;
    hush(T, n, 2, 0.25, 'dread');
    T.lives.happened({ who: T.some(n.id, 6), to: e.what, thing: e.what, did: 'led somebody away', loss: 0.35, danger: 0.3, living: 1, place: n.name }); // prettier-ignore
  },
  // it gets about who does such things, and who does the other
  'was sold to them'(T, e, n) {
    if (e.how === 'knew') return;
    T.lives.happened({ who: T.some(n.id, 4), thing: e.by, did: 'sold somebody', wrong: 0.4, living: 1, facts: { name: e.name }, place: n.name }); // prettier-ignore
  },
  'sold them at a door'(T, e, n) {
    T.lives.happened({ who: T.some(n.id, 4), thing: e.by, did: 'sold somebody', wrong: 0.5, living: 1, facts: { name: e.name }, place: n.name }); // prettier-ignore
  },
  'found them a place'(T, e, n) {
    T.lives.happened({ who: T.some(n.id, 2), thing: e.by, did: 'helped somebody', good: 0.3, living: 1, facts: { name: e.name }, place: n.name }); // prettier-ignore
  },
  'rose against the order'(T, e, n, N, S) {
    if (S)
      ((S.fear = clamp((S.fear ?? 0) + 0.06)), (S.uproar = clamp((S.uproar ?? 0) + (e.won ? 0.06 : 0.02))));
    T.lives.happened({ who: T.some(n.id, 5), thing: e.name, did: e.won ? 'saw fall' : 'feared', wonder: 0.4, danger: e.won ? 0.1 : 0.4, place: n.name }); // prettier-ignore
  },
  // people see who it was done to, and who is richer for it
  'the order was seized'(T, e, n, N, S) {
    hush(T, n, 4, 0.35, 'dread');
    const c = T.courts[N.side]?.c;
    if (c) c.trust = clamp(c.trust - 0.07);
    if (S) ((S.uproar = clamp((S.uproar ?? 0) + 0.08)), (S.fear = clamp((S.fear ?? 0) + 0.08)));
    T.lives.happened({
      who: T.some(n.id, 5),
      thing: e.what,
      did: 'saw taken',
      loss: 0.3,
      danger: 0.3,
      place: n.name,
    });
  },
  'the order is no more'(T, e, n, N, S) {
    if (S) S.fear = clamp((S.fear ?? 0) + 0.12);
  },
  'hides stolen': (T, e) => sore(T, e),
  'took it back': (T, e) => sore(T, e),
  // somebody waited for the traveller, who had said that they would come
  'promise broken'(T, e) {
    for (const id of T.some(e.to, 2)) T.owns.word('you', false, id);
  },
  'stopped waiting'(T, e) {
    T.lives.happened({ who: T.some(e.to, 2), thing: 'you', living: 1, did: 'waited for', hurt: 0.2 });
  },
  // a ruler did not do what one house was promised: that house is angry (court.js), and the others think of what they were promised themselves
  'word broken'(T, e, n, N) {
    const c = T.courts[N.side]?.c;
    if (!c) return;
    c.trust = clamp(c.trust - 0.06);
    for (const h of Object.values(c.houses)) if (h.name !== e.name) h.trust = clamp(h.trust - 0.05);
  },
  // somebody has said that it was them: whoever was taken for it can go about again, and it is remembered of both
  'owned to it'(T, e) {
    const c = T.ledger.get(whys(e)[0]),
      id = c?.kind === 'asked the wrong one' ? c.to : c?.by;
    (T.owns.s.stood[e.by] ??= [0, 0])[0]++; // whoever says so against themselves is believed
    if (id && id !== e.by && T.residents.person(id)) T.lives.happened({ who: [id], thing: e.by, living: 1, did: 'heard the truth from', good: 0.35, relief: 0.6 }); // prettier-ignore
  },
  // somebody cold or hungry was asked in (wants.js): the neighbours think the better of the house, and a debt that was none has been paid
  'took a stranger in'(T, e, n) {
    T.lives.happened({ who: T.some(e.node, 2).filter(id => id !== e.by), to: e.by, thing: 'a stranger by the fire', did: 'had', good: 0.2, place: T.node[e.node]?.name }); // prettier-ignore
  },
  'paid back a meal'(T, e, n) {
    T.lives.happened({ who: [e.to], to: e.by, thing: 'a meal', did: 'paid back', good: 0.4, relief: 0.2, place: T.node[e.node]?.name }); // prettier-ignore
  },
  // the traveller's own chest, in a cabin nobody was in (ownroom.js): whoever had need of it knows what they did, and a neighbour saw the full sack come home
  'took from a chest'(T, e, n) {
    T.lives.happened({
      who: [e.by],
      thing: 'somebody else’s chest',
      did: 'emptied',
      relief: 0.25,
      living: 1,
    });
    if (!e.quiet) T.lives.happened({ who: T.some(e.node, 1).filter(id => id !== e.by), to: e.by, thing: 'a full sack', did: 'came home with', wrong: 0.2, place: T.node[e.node]?.name }); // prettier-ignore
  },
  // a gift set aside is carried by whoever is asked, or by the giver; one left at the door is missed at home, and they ask who took it
  'gave away'(T, e, n) {
    if (T.needs && small(T) < (e.carry ? 0.6 : 0.5) && T.needs.turn(e)) return;
    if (e.carry) T.needs?.put(e.to, e.what, e.n);
    T.lives.happened({ who: T.some(e.to, 1), thing: 'what was given', did: 'got', good: 0.3, place: T.node[e.to]?.name }); // prettier-ignore
  },
  // too many went off: they want the rest gone before it goes the same way, or give it to whoever has none
  'went off'(T, e, n) {
    const v = small(T);
    if (!T.needs || v > 0.7) return;
    if (v < 0.4) return void T.needs.turn(e, { dir: 'spare' });
    const F = T.needs.people,
      to = (T.needs.near?.[e.node] ?? []).find(id => F.at(id).length && T.needs.count(id, e.what) < 1),
      p = F.at(e.node).find(p => p.care > 0.4);
    if (to && p) T.needs.befalls.moves(e.what, e.node, to, p, 'gave', e.id);
  },
  // an animal had them: they ask for some, or a hungry house goes next door for them
  'got at'(T, e, n) {
    const v = small(T),
      F = T.needs?.people,
      p = F?.person(e.mind);
    if (!T.needs || v > 0.75) return;
    if (v < 0.45) return void T.needs.turn(e);
    const k = (T.needs.near?.[e.node] ?? []).find(id => F.at(id).length && T.needs.spare(id, e.what) > 3);
    if (p && !p.gone && k && F.hungry(p) > 0.2) T.needs.befalls.moves(e.what, k, e.node, p, 'took', e.id);
    else T.lives.happened({ who: T.some(e.node, 1), thing: e.by === 'boar' ? 'the boar' : 'the goat', did: 'lost', loss: 0.2, place: n.name }); // prettier-ignore
  },
  // bought up from under them: they ask for some, or bear the other place a grudge
  'bought up'(T, e, n) {
    if (T.needs && small(T) < 0.5) return void T.needs.turn(e);
    if (e.mind) T.lives.happened({ who: [e.mind], thing: T.node[e.to]?.name ?? 'them', did: 'was outbid', wrong: 0.2, loss: 0.1, place: n.name }); // prettier-ignore
  },
  // They took somebody of the other place for the one who did it. Where it was somebody else, or a gift, it comes out (whoever moved it owns to it),
  // or it does not, and the one who was blamed carries it. Where it was them, they give it back, or they do not.
  'blamed for it'(T, e, n) {
    const F = T.needs?.people,
      c = T.ledger.get(whys(e)[0]),
      mover = c && F?.person(c.by);
    if (!F || !c) return;
    if (c.by !== e.by) {
      if (mover && !mover.gone && small(T) < 0.25 + 0.5 * mover.care)
        return void T.note('owned to it', n, { node: e.node, to: e.to, what: e.what, n: e.n, by: c.by, name: c.name, of: e.name, gift: c.kind === 'gave away', why: [e.id], w: 0 }); // prettier-ignore
      T.evidence.blames({ kind: 'blame', node: e.node, e, of: { id: e.by, name: e.name }, did: { id: c.by, name: c.name }, harm: [c.id], saw: c.saw ?? [], good: e.what }); // prettier-ignore
      return void T.lives.happened({ who: [e.by], thing: `the ${e.what} from ${n.name}`, did: 'was blamed', wrong: 0.5, place: T.node[e.to]?.name }); // prettier-ignore
    }
    if (small(T) < 0.5) {
      const m = Math.min(e.n, T.needs.count(e.to, e.what));
      T.needs.put(e.to, e.what, -m);
      T.needs.put(e.node, e.what, m);
    } else if (e.mind) T.lives.happened({ who: [e.mind], thing: e.name, did: 'was not paid back', wrong: 0.3, place: n.name }); // prettier-ignore
  },
  // The sea (ports.js), and what comes inland from it (carried.js, kitchens.js). Nobody here knows that there is a sea in it: a good is dear, a dish is off.
  'boat lost'(T, e, n) {
    hush(T, n, 2 + 2 * e.dead, 0.3 + 0.2 * e.dead, 'mourning');
    T.lives.happened({ who: T.some(n.id, 5), thing: 'the boat', did: e.dead ? 'waited' : 'saw it come in without its boat', loss: 0.2 + 0.2 * e.dead, danger: 0.4, place: n.name }); // prettier-ignore
  },
  // somebody inland had a brother in it. They send what they have to whoever is left, or carry it alone
  'word came'(T, e, n) {
    if (!e.who) return;
    T.lives.happened({ who: [e.who], thing: e.name, did: 'heard', loss: 0.7, place: n.name });
    const p = T.needs?.people.person(e.who);
    if (p && !p.gone && T.r('sea follows') < 0.25 + 0.6 * p.care) T.ports?.of(e.from)?.helped(e, p);
  },
  'stood by them': (T, e, n) => T.lives.happened({ who: [e.to], thing: e.name, did: 'got', good: 0.5, relief: 0.4 }), // prettier-ignore
  'never paid back': (T, e, n) => T.lives.happened({ who: [e.mind], thing: 'the boat', did: 'was not paid back', loss: 0.3, wrong: 0.35, place: n.name }), // prettier-ignore
  'paid back': (T, e, n) => T.lives.happened({ who: [e.mind], thing: 'what was lent', did: 'got back', good: 0.4, relief: 0.4, place: n.name }), // prettier-ignore
  'went to the sea': (T, e, n) => T.lives.happened({ who: T.residents.kin(e.who).map(p => p.id), thing: 'the sea', did: 'followed', danger: 0.2, loss: 0.2, place: n.name }), // prettier-ignore
  'salt ran out': (T, e, n) => T.lives.happened({ who: T.some(n.id, 3), thing: 'the catch', did: 'threw it back', loss: 0.3, place: n.name }), // prettier-ignore
  // no money for it, or none at all: they ask whoever comes by, somebody goes next door where there is some, by night or with a purse, or they eat porridge
  'gone dear'(T, e, n) {
    const v = T.r('sea follows'),
      N = T.needs,
      F = N?.people;
    if (!N || v > 0.8) return;
    if (v < 0.35) return void N.turn(e);
    const p = F.one(F.at(n.id)),
      k = p && (N.near?.[n.id] ?? []).find(id => F.at(id).length && N.spare(id, e.what) > 2);
    if (k && F.hungry(p) > 0.3 && p.care < 0.5) N.befalls.moves(e.what, k, n.id, p, 'took', e.id);
    else if (k) N.befalls.buys(e.what, k, n.id, p, e.id);
    else if (p) T.lives.happened({ who: [p.id], thing: 'the ' + e.what, did: 'went without', loss: 0.15, place: n.name }); // prettier-ignore
  },
  'came spoilt'(T, e, n) {
    T.lives.happened({ who: T.some(n.id, 2), thing: 'the fish', did: 'paid nothing for it', loss: 0.15, place: n.name }); // prettier-ignore
    if (T.r('sea follows') < 0.35) T.needs?.turn(e);
  },
  // whoever cooks there would rather have it back
  'changed the pot'(T, e) {
    (e.inn ? T.inns?.get(e.inn) : T.works[e.node])?.tavern?.sours(e);
    if (T.needs && T.r('sea follows') < 0.4) T.needs.turn(e);
  },
  // Who belongs to whom (bound.js). Where the other ruler is just, they think less of a city that does it; and where there are such people too, they hear how it ended
  'born to it'(T, e, n, N) {
    hush(T, n, 3, 0.35, 'dread');
    T.lives.happened({ who: T.some(n.id, 5), thing: 'what was cried in the market', did: 'heard', wrong: 0.5, loss: 0.4, place: n.name }); // prettier-ignore
    for (const side of T.sides) if (side !== N.side && (T.court(side).lord?.just ?? 0) > 0.55) T.regard(side, N.side, -0.08); // prettier-ignore
  },
  'land taken': (T, e, n) => T.lives.happened({ who: T.some(n.id, 3), thing: 'their own land', did: 'lost', loss: 0.5, wrong: 0.4, place: n.name }), // prettier-ignore
  unbound: (T, e, n, N) => loosed(T, e, n, N, 0.1),
  'bonds broken': (T, e, n, N) => loosed(T, e, n, N, 0.25),
  ...AFTER, // small things that came to one person (happens.js)
  cold(T, e, n, N, S) {
    if (S && n.kind === 'city') S.uproar = clamp(S.uproar + 0.06);
  },
};
const small = T => T.r('larders');
function loosed(T, e, n, N, by) {
  T.lives.happened({ who: T.some(n.id, 6), thing: 'nobody', did: 'belonged to', relief: 0.8, good: 0.5, place: n.name }); // prettier-ignore
  for (const side of T.sides) if (side !== N.side) T.court(side).bound.hears(by);
}
const someone = (T, id) => (id && T.residents.person(id) && !T.residents.person(id).gone ? [id] : []);
// Was the traveller seen at it, where that one lives?
const seen = (T, id) => (T.owns.r() < (T.needs?.people.watched(T.residents.person(id)?.node) ?? 0.4) ? someone(T, id) : []); // prettier-ignore
function sore(T, e) {
  const b = T.bands?.of(e.to);
  if (!b || !T.node[e.by]) return;
  (b.sore ??= {})[e.by] = { day: Math.floor(T.day), e: e.id };
  if (b.friends) delete b.friends[e.by];
}
// Somebody of a town goes to its seat to complain, at most once in forty days (jobs.js); the plea names the deed it is about.
function plead(T, e, n, N) {
  if (n.kind !== 'town' || N.folk < 8 || T.day - (N.asked2 ?? -99) < 40 || !T.jobs) return;
  const seat = T.node[T.set.sides[N.side].seat];
  if (T.jobs.send('plea', n.id, seat, { to: seat.id, event: e.id })) N.asked2 = T.day;
}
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
    if (N.side !== e.by && !T.yours(N.side) && T.atWar(N.side, e.by)) T.sue(e.by, e);
  },
};
function prowled(T, e, n, S, days, k, danger) {
  hush(T, n, days, k, 'dread');
  if (S) S.fear = clamp((S.fear ?? 0) + 0.08 * k);
  T.lives.happened({ who: T.some(n.id, 2 + round(4 * k)), thing: 'what comes at night', did: 'lay still', danger, wonder: 0.3, place: n.name, when: 'at night' }); // prettier-ignore
}
const seat = (T, id) => T.node[T.set.sides[id]?.seat];
function hush(T, n, days, k, why) {
  const N = T.s.nodes[n.id],
    old = N.hush;
  if (old && old.k > k && old.day > T.day) return;
  N.hush = { from: Math.ceil(T.day - 1e-6), day: round(T.day + days), k, why }; // from the next morning on
}

const LATE = 2, // days after which a whole place makes nothing of a deed any more
  FAR = 4000, // metres
  // the lines about what is somebody's own, and who of those in the deed (roles.js) it is
  OWN = { 'horse stolen': 'owner', 'horse killed': 'owner', 'looked in the bags': 'owner', 'never paid back': 'gets', 'paid back': 'gets', 'owned to it': 'actor' }; // prettier-ignore
export class Follows {
  constructor(trade) {
    this.trade = trade;
    if (trade.ledger) trade.ledger.hears('follows', e => this.#hears(e));
  }
  // A line answers each deed once, and keeps which (s.answered). How late it may do so is another question, and belongs to the line: a town is not afraid today of
  // what happened in spring, but a debt, a theft or a death is as much somebody's own when they hear of it after years (OWN). Such a deed waits for whom it
  // concerns as long as they are away: s.waiting = [{ of: who, e: the deed, or taken: what owns.js was told, as: whether they took it or it was theirs, day }].
  get s() {
    return (this.trade.s.follows ??= { answered: {}, waiting: [] });
  }
  waits(of, o) {
    const { waiting } = this.s;
    waiting.push({ of, day: Math.floor(this.trade.day), ...o });
    if (waiting.length > 150) waiting.shift();
  }
  // Somebody is home again, and hears what concerns them.
  home(id) {
    const { s } = this,
      l = s.waiting.filter(o => o.of === id);
    s.waiting = s.waiting.filter(o => o.of !== id);
    for (const o of l) o.e ? this.#hears(o.e) : this.trade.owns.taken({ ...o.taken, [o.as]: id });
  }
  renamed(a, b) {
    for (const o of this.s.waiting) {
      if (o.of === a) o.of = b;
      for (const k of ['to', 'mind', 'by']) if ((o.e ?? o.taken)[k] === a) (o.e ?? o.taken)[k] = b;
    }
  }
  #hears(e) {
    const f = TABLE[e.kind],
      T = this.trade,
      own = OWN[e.kind],
      whose = own && roles(e)[own]?.id;
    if (!f) return;
    if (own && T.owns?.away(whose)) return this.waits(whose, { e: { ...e } });
    const done = (this.s.answered[e.kind] ??= []);
    if (done.includes(e.id) || (!own && e.day < T.day - LATE)) return;
    done.push(e.id);
    if (done.length > 12) done.shift();
    // where it happened: whatever says so
    const n = T.node[e.node] ?? T.node[e.to] ?? T.nearNode(e),
      N = T.s.nodes[n?.id];
    if (N && (own || hypot(n.x - e.x, n.z - e.z) < FAR)) f(T, e, n, N, T.s.sides[N.side]);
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
