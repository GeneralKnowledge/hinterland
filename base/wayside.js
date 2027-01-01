// More of what one meets on the road (encounters.js, where the rules are): each a situation of its own, and written by hand, because to whoever plays none of
// them comes twice. Of the land they ask the same as the others: what it is about has happened, and somebody can be asked about it. What is done is done:
// bread is handed over, coin changes pockets, somebody leaves a band and goes home.
import {
  AFTER,
  ROAD,
  TOLD,
  coin,
  felt,
  food,
  hands,
  named,
  past,
  place,
  stranger,
  writes,
  you,
} from './encounters.js';
import { wet } from './climate.js';

const { ceil, floor, max, min } = Math,
  FAR = 9000; // metres: what is known in the whole land

// ---------------------------------------------------------------- what most of them have
const ask = { stays: true, can: h => !h.asked, much: () => 0.9, does: (H, h) => void (h.asked = true) },
  pass = { much: () => 0.25, does: (H, h) => H.ends(h, 'passed') },
  // It is done, and that was it. much: a number, or what there is to be said for it. o: what else is written down, or is done on the way.
  way = (did, much, o, can) => ({
    ...(can && { can }),
    much: typeof much === 'number' ? () => much : much,
    does(H, h, p) {
      writes(H, h, p, did, o?.(H, h, p));
      H.ends(h, did);
    },
  }),
  kind = (T, e, o) => felt(T, [e.mind], { to: e.by, living: 1, place: place(T, e.to ?? e.node), ...o }),
  care = (H, h, p) => p.care,
  has = n => (h, p) => p.bread >= n,
  rich = n => (h, p) => p.coin >= (n ?? h.sum),
  asked = h => !!h.asked,
  gives = (p, n) => (p.bread -= n),
  // the latest of these deeds that has a place to it where somebody lives, and a name
  lately = (H, n, k, days, r) => past(H, n, k, days, r).filter(e => typeof e.name === 'string' && H.trade.s.nodes[e.to] && H.people(e.to).length), // prettier-ignore
  lives = (H, id, not) => H.one(H.people(id).filter(q => q.id !== not && !q.gone)),
  // somebody of a place: what every one of them has who is somebody
  of = q => ({ q: q.id, other: q.name, home: q.node }),
  seat = (H, side) => H.trade.set.sides[side]?.seat,
  sideOf = (H, n) => H.trade.s.nodes[n.id].side,
  town = (H, n, fits = () => true) => H.one(H.near(n).filter(id => id !== n.id && H.people(id).length && fits(id))),
  gangs = (H, n, fits = () => true) => H.one((H.trade.s.gangs ?? []).filter(g => Math.hypot(g.x - n.x, g.z - n.z) < 2600 && fits(g))); // prettier-ignore

export const WAYSIDE = {
  // Somebody with a tray of little bottles, in a hurry. They were doctor in the last village until somebody got well without them.
  quack: {
    call: { runs: true },
    fits(H, p, n) {
      const e = H.one(lately(H, n, ['chased out'], 12).filter(e => e.to !== n.id)),
        q = e && lives(H, e.to, p.id);
      return q && { k: 1, key: `quack ${e.id}`, from: e.id, other: e.name, q: q.id, second: q.name, home: e.to, to: e.to }; // prettier-ignore
    },
    ways: {
      ask,
      hide: way('hide', (H, h, p) => 0.3 + 0.5 * p.care, (H, h) => ({ to: h.to })), // prettier-ignore
      point: way('point', (H, h, p) => 0.7 - 0.5 * p.care, (H, h) => ({ to: h.to, second: h.second })), // prettier-ignore
      drink: way('drink', (H, h, p) => 0.3 * H.temper(p).bold, (H, h) => ({ to: h.to }), asked), // prettier-ignore
      pass,
    },
    after(T, e) {
      if (e.did === 'hide') kind(T, e, { thing: e.of, did: 'was sent the wrong way after', wrong: 0.4 });
      if (e.did === 'point') kind(T, e, { thing: e.of, did: 'was helped to', good: 0.4, relief: 0.3 });
    },
    told: {
      hide: (e, me, at) => `${e.of}, who had been doctor in ${at(e.to)} until somebody got well, hid behind ${me}, and ${at(e.to)} ran past`, // prettier-ignore
      point: (e, me, at) => `${e.of}, who had been doctor in ${at(e.to)}, hid behind ${me}, and ${me} stepped aside`, // prettier-ignore
      drink: (e, me, at) => `${me} drank a whole bottle of what ${e.of} cures ${at(e.to)} with, and it was the river with honey in it`, // prettier-ignore
    },
  },

  // Two in farm clothes that do not fit, and very good boots, both pairs the same.
  deserters: {
    call: { n: 2 },
    fits(H, p, n) {
      const { trade } = H,
        e = H.one(past(H, n, ['fight', 'went home unasked', 'marched', 'fell upon', 'raid'], 25, 6000).filter(e => trade.s.sides[e.by])), // prettier-ignore
        side = e?.by;
      if (!side || !seat(H, side) || seat(H, side) === n.id) return null;
      const [a, b] = [named(H, [p.name]), named(H, [p.name])];
      return a === b ? null : { k: 0.8, key: `deserters ${e.id}`, from: e.id, side, other: a, second: b, home: seat(H, side), to: seat(H, side), sum: 8 }; // prettier-ignore
    },
    ways: {
      ask,
      feed: way('feed', care, (H, h, p) => (gives(p, 2), { to: h.to, second: h.second }), has(2)),
      // one can walk away from it in two directions, and one of them is a village that needs hands
      stay: {
        much: (H, h, p) => 0.6 * p.care,
        does(H, h, p) {
          const { trade } = H;
          trade.residents.leaves({ from: h.home, to: h.node, why: 'the war', coin: 0, folk: [h.other, h.second].map(name => ({ name, age: 18 + floor(14 * H.r()) })) }); // prettier-ignore
          writes(H, h, p, 'stay', { to: h.to, second: h.second });
          H.ends(h, 'stay');
        },
      },
      report: way('report', (H, h, p) => (H.poor(p) ? 0.6 : 0.2) - 0.3 * p.care, (H, h, p) => ({ to: h.to, second: h.second, side: h.side, n: H.trade.purses.gives(h.home, p, h.sum), w: 2 })), // prettier-ignore
      pass,
    },
    after(T, e) {
      if (e.did === 'report' && e.by === 'you') T.caught(e.side);
      if (e.did === 'report') felt(T, T.some(e.to, 2), { thing: `${e.of} and ${e.second}`, did: 'were put to death', danger: 0.4, loss: 0.5, wrong: 0.3, place: place(T, e.to) }); // prettier-ignore
      if (e.did === 'stay') felt(T, T.some(e.node, 2), { to: e.by, thing: 'two more pairs of hands', did: 'was sent', living: 1, good: 0.4, place: place(T, e.node) }); // prettier-ignore
    },
    told: {
      feed: (e, me, at) => `${e.of} and ${e.second} had had enough of fighting for ${at(e.to)}, and ${me} gave them bread for the way`, // prettier-ignore
      stay: (e, me, at) => `${e.of} and ${e.second} had had enough of fighting for ${at(e.to)}, and ${me} told them where nobody would ask about the boots`, // prettier-ignore
      report: (e, me, at) => `${me} told them in ${at(e.to)} where ${e.of} and ${e.second} were, who had run from the fighting, and was given ${coin(e.n)}`, // prettier-ignore
    },
  },

  // One spade, and more than one to bury, and they were not on the same side.
  gravedigger: {
    call: { waits: true, n: 1, sole: true, thing: 'dugOut', lies: true },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['fight'], 12, 4000).filter(e => e.names?.length && H.trade.s.sides[e.to])),
        q = e && stranger(H, n);
      return q && { k: 1, key: `gravedigger ${e.id}`, from: e.id, ...of(q), dead: e.names[0], to: seat(H, e.to), sum: max(2, e.dead + 1) }; // prettier-ignore
    },
    ways: {
      ask,
      dig: way('dig', (H, h, p) => 0.3 + p.care, (H, h) => ({ dead: h.dead, to: h.to, n: h.sum })), // prettier-ignore
      name: way('name', (H, h, p) => 0.2 + 0.4 * H.temper(p).open, (H, h) => ({ dead: h.dead, to: h.to }), asked), // prettier-ignore
      boots: {
        much: (H, h, p) => (H.poor(p) ? 0.5 : 0.1) - 0.2 * p.care,
        does(H, h, p) {
          h.n = H.trade.purses.gives(h.home, p, 3); // there is always somebody in the next place who takes boots
          writes(H, h, p, 'boots', { dead: h.dead, to: h.to, n: h.n });
          H.ends(h, 'boots');
        },
      },
      pass,
    },
    after(T, e) {
      if (e.did === 'boots') return kind(T, { ...e, to: e.node }, { thing: `${e.dead}’s boots`, did: 'saw taken', wrong: 0.6, loss: 0.3 }); // prettier-ignore
      kind(T, { ...e, to: e.node }, { thing: 'the graves by the road', did: 'was helped with', good: 0.6, loss: 0.3 }); // prettier-ignore
      if (e.did === 'name') felt(T, T.some(e.to, 2), { to: e.by, thing: `where ${e.dead} lies`, did: 'was told', living: 1, loss: 0.5, good: 0.4, place: place(T, e.to) }); // prettier-ignore
    },
    told: {
      dig: (e, me) => `${e.of} was burying the dead by the road, of both sides, and ${me} took the spade for a while`, // prettier-ignore
      name: (e, me, at) => `${me} saw to it that they know in ${at(e.to)} where ${e.dead} lies`,
      boots: (e, me) => `${e.of} was burying the dead by the road, and ${me} had ${e.dead}’s boots, and ${coin(e.n)} for them`, // prettier-ignore
    },
  },

  // A wedding, or what is left of it after two days: they have everything except the one it was for.
  wedding: {
    call: { n: 3 },
    fits(H, p, n) {
      const q = stranger(H, n, q => q.node),
        r = q && H.one(H.people(q.node).filter(o => o.id !== q.id)),
        a = r && H.one(H.people(q.node).filter(o => ![q.id, r.id].includes(o.id)));
      return a && { k: 0.35, key: `wedding ${q.id}`, ...of(q), second: r.name, kin: a.name, them: a.id, to: q.node, good: H.r() < 0.5 ? 'cold' : 'well' }; // prettier-ignore
    },
    ways: {
      ask,
      found: way('found', 0.8, (H, h) => ({ kin: h.kin, them: h.them, to: h.to, second: h.second }), asked),
      bread: way(
        'bread',
        care,
        (H, h, p) => (gives(p, 1), { kin: h.kin, to: h.to, second: h.second }),
        has(1),
      ),
      stand: way('stand', (H, h, p) => 0.3 * H.temper(p).bold, (H, h) => ({ kin: h.kin, them: h.them, to: h.to, second: h.second })), // prettier-ignore
      pass,
    },
    after(T, e) {
      if (e.did === 'found') felt(T, [e.mind, e.them], { to: e.by, thing: 'the wedding', did: 'was brought back to', living: 1, good: 0.5, relief: 0.6, place: place(T, e.to) }); // prettier-ignore
      if (e.did === 'stand') felt(T, [e.mind, e.them], { to: e.by, thing: 'the wedding', did: 'was stood in for at', living: 1, wonder: 0.5, good: 0.4, place: place(T, e.to) }); // prettier-ignore
      if (e.did === 'bread') kind(T, e, { thing: 'bread for the wedding', did: 'was given', good: 0.5 });
    },
    told: {
      found: (e, me) => `${e.of}’s wedding had lost ${e.kin}, whom it was for, and ${me} looked into the ditch`, // prettier-ignore
      bread: (e, me) => `${e.of}’s wedding had lost ${e.kin}, whom it was for, and ${me} gave them some bread, and was sung to`, // prettier-ignore
      stand: (e, me, at) => `${e.of}’s wedding had lost ${e.kin}, whom it was for, and ${me} stood in, and half of ${at(e.to)} believes that it counted`, // prettier-ignore
    },
  },

  // Somebody of eight is on the way to the robbers, with a spoon.
  runaway: {
    call: { n: 1, child: true },
    fits(H, p, n) {
      const g = gangs(H, n, g => g.men.length > 1),
        to = g && town(H, n),
        q = to && lives(H, to, p.id);
      return q && { k: 0.5, key: `runaway ${q.id}`, gang: g.id, boss: g.boss, other: named(H, [p.name, q.name]), q: q.id, kin: q.name, home: to, to }; // prettier-ignore
    },
    ways: {
      ask,
      home: {
        much: (H, h, p) => 0.3 + p.care,
        does(H, h, p) {
          if (you(h)) return void (h.left = 'carries');
          WAYSIDE.runaway.there(H, h, p);
        },
      },
      feed: way('feed', (H, h, p) => 0.5 * p.care, (H, h, p) => (gives(p, 1), { to: h.to, kin: h.kin }), has(1)), // prettier-ignore
      robber: way('robber', (H, h, p) => 0.4 * H.temper(p).bold, (H, h) => ({ to: h.to, kin: h.kin, boss: h.boss }), asked), // prettier-ignore
      pass,
    },
    there(H, h, p) {
      writes(H, h, p, 'home', { to: h.to, kin: h.kin });
      H.ends(h, 'home');
    },
    after(T, e) {
      // whichever it was, they are in their bed by night; it is only a question of whom one has to thank for it
      kind(T, e, { thing: e.of, did: e.did === 'home' ? 'was brought' : 'got back', relief: 0.8, good: e.did === 'feed' ? 0.3 : 0.6 }); // prettier-ignore
    },
    told: {
      home: (e, me, at) => `${e.of}, who is eight, was on the way to the robbers with a spoon, and ${me} walked along, and it turned out to be the way to ${at(e.to)}`, // prettier-ignore
      feed: (e, me) => `${e.of}, who is eight, was on the way to the robbers, and ${me} gave them bread, and after the bread it was not so urgent`, // prettier-ignore
      robber: (e, me) => `${me} said to ${e.of}, who is eight, that the robbers go to bed at six, and wash, and ${e.of} went home`, // prettier-ignore
    },
  },

  // Two who collect, for two who rule, in one place, on one day.
  collectors: {
    call: { waits: true, n: 2, thing: 'slab' },
    fits(H, p, n) {
      const { trade } = H,
        e = H.one(past(H, n, ['taken', 'changed sides', 'war', 'peace', 'joined the city'], 90, FAR)),
        N = sideOf(H, n),
        other = H.one(trade.sides.filter(s => s !== N && seat(H, s)));
      return e && other && seat(H, N) && { k: 0.7, key: `collectors ${n.id}`, from: e.id, side: N, side2: other, a2: other, other: named(H, [p.name]), second: named(H, [p.name, 'x']), home: n.id, to: seat(H, N), at2: seat(H, other), sum: 10 }; // prettier-ignore
    },
    ways: {
      ask,
      true: way('true', 1, (H, h) => owes(H, h, h.to, 1)),
      false: way(
        'false',
        (H, h, p) => 0.15 * H.temper(p).bold,
        (H, h) => owes(H, h, h.at2, 1),
      ),
      none: way(
        'none',
        (H, h, p) => 0.2 + 0.5 * p.care,
        (H, h) => owes(H, h, h.to, 0),
        asked,
      ),
      pass,
    },
    after(T, e) {
      const N = T.s.nodes[e.node];
      if (e.did === 'none') felt(T, T.some(e.node, 3), { to: e.by, thing: 'the two collectors', did: 'was rid of', living: 1, good: 0.5, relief: 0.6, place: place(T, e.node) }); // prettier-ignore
      if (e.did === 'false') {
        N.loyal = max(0.1, (N.loyal ?? 0.5) - 0.1);
        if (e.by === 'you') T.want(N.side, 'you', 0.3, e.x, e.z, e.id);
      }
    },
    told: {
      true: (e, me, at) => `two collectors could not agree whose ${at(e.node)} was, and ${me} said, and ${coin(e.n)} went to ${at(e.to)}`, // prettier-ignore
      false: (e, me, at) => `two collectors could not agree whose ${at(e.node)} was, and ${me} said the wrong one, and ${coin(e.n)} went to ${at(e.to)}`, // prettier-ignore
      none: (e, me, at) => `two collectors could not agree whose ${at(e.node)} was, and ${me} said that it had been given back to nobody, and they have gone to ask`, // prettier-ignore
    },
  },

  // Two with a drawing of somebody they are to bring in. It might be anybody. It has a nose.
  bounty: {
    call: { n: 2, armed: true },
    fits(H, p, n) {
      const { trade } = H,
        e = H.one(past(H, n, ['price set'], 40, FAR).filter(e => trade.gang(e.to) && e.n > 1)),
        g = e && trade.gang(e.to);
      return g && { k: 0.9, key: `bounty ${g.id}`, from: e.id, side: e.by, tg: g.id, boss: g.boss, sum: e.n, other: named(H, [p.name]), second: named(H, [p.name, 'y']), home: seat(H, e.by), to: seat(H, e.by) }; // prettier-ignore
    },
    ways: {
      ask,
      where: way('where', (H, h, p) => 0.7 - 0.2 * p.care, (H, h) => ({ boss: h.boss, gang: h.tg, side: h.side, to: h.to })), // prettier-ignore
      wrong: way('wrong', (H, h, p) => 0.2 + 0.2 * H.temper(p).bold, (H, h) => ({ boss: h.boss, gang: h.tg, side: h.side, to: h.to })), // prettier-ignore
      nose: way('nose', (H, h, p) => 0.3 * H.temper(p).open, (H, h) => ({ boss: h.boss, second: h.second, to: h.to }), asked), // prettier-ignore
      pass,
    },
    after(T, e) {
      const g = T.gang(e.gang);
      if (e.did === 'where' && g) T.want(e.side, e.gang, 0.9, g.x, g.z, e.id);
      if (e.did === 'wrong' && g) g.bold = min(1, (g.bold ?? 0.3) + 0.05);
    },
    told: {
      where: (e, me) => `two with a drawing were looking for ${e.boss}, and ${me} showed them the hill`,
      wrong: (e, me) => `two with a drawing were looking for ${e.boss}, and ${me} showed them another hill`,
      nose: (e, me) => `two with a drawing were looking for ${e.boss}, and ${me} said that it looked like ${e.second}, who had it in the other hand, and they went off one behind the other`, // prettier-ignore
    },
  },

  // The last of a band, who would like to give up, and cannot find anybody who will have it.
  yields: {
    call: { n: 1, act: 'handsup' },
    fits(H, p, n) {
      const { trade } = H,
        e = H.one(past(H, n, ['broken'], 40, FAR).filter(e => typeof e.name === 'string')),
        side = e && (trade.s.sides[e.by] ? e.by : sideOf(H, n));
      return e && seat(H, side) && { k: 1, key: `yields ${e.id}`, from: e.id, band: e.name, side, other: named(H, [p.name]), home: n.id, to: seat(H, side), sum: 6 }; // prettier-ignore
    },
    ways: {
      ask,
      take: {
        much: (H, h, p) => 0.3 + 0.7 * p.care,
        does(H, h, p) {
          H.trade.residents.leaves({ from: h.to, to: h.node, why: 'the band', coin: 0, folk: [{ name: h.other, age: 20 + floor(20 * H.r()) }] }); // prettier-ignore
          writes(H, h, p, 'take', { band2: h.band, to: h.to });
          H.ends(h, 'take');
        },
      },
      seat: way('seat', (H, h, p) => (H.poor(p) ? 0.7 : 0.3), (H, h, p) => ({ band2: h.band, to: h.to, side: h.side, n: H.trade.purses.gives(h.to, p, h.sum) })), // prettier-ignore
      feed: way('feed', (H, h, p) => 0.5 * p.care, (H, h, p) => (gives(p, 1), { band2: h.band, to: h.to }), has(1)), // prettier-ignore
      pass,
    },
    after(T, e) {
      if (e.did === 'seat' && e.by === 'you') T.caught(e.side);
      if (e.did === 'take') felt(T, T.some(e.node, 2), { to: e.by, thing: `${e.of}, who was with ${e.band2}`, did: 'was sent', living: 1, danger: 0.2, wonder: 0.3, place: place(T, e.node) }); // prettier-ignore
    },
    told: {
      take: (e, me, at) => `${e.of}, the last of ${e.band2}, gave up to ${me}, and has a bed in ${at(e.node)} now, and keeps the boots on in it`, // prettier-ignore
      seat: (e, me, at) => `${e.of}, the last of ${e.band2}, gave up to ${me}, and ${me} took them to ${at(e.to)} for ${coin(e.n)}`, // prettier-ignore
      feed: (e, me) =>
        `${e.of}, the last of ${e.band2}, wanted to give up to ${me}, and was given bread instead`,
    },
  },

  // A row of stones across the road, and nobody from that side steps over it, because they have it there.
  sickline: {
    call: { waits: true, n: 1, sole: true, thing: 'stoneRow' },
    fits(H, p, n) {
      const { sickness } = H.trade,
        to = town(H, n, id => id !== n.id && (sickness?.of(id) ?? 0) > 0.04),
        e = to && H.trade.ledger?.deeds({ kind: 'sickness', to, since: H.day - 60 }, 1)[0],
        q = to && lives(H, to, p.id),
        r = q && lives(H, n.id, p.id);
      return r && { k: 1.3, key: `sickline ${to}`, ...(e && { from: e.id }), ...of(q), to: n.id, kin: r.name, them: r.id }; // prettier-ignore
    },
    ways: {
      ask,
      throw: way('throw', care, (H, h, p) => (gives(p, 2), food(H, h.home, 2), { to: h.home, n: 2 }), has(2)),
      word: {
        much: (H, h, p) => 0.3 + 0.5 * p.care,
        does(H, h, p) {
          if (you(h)) return void (h.left = 'carries');
          WAYSIDE.sickline.there(H, h, p);
        },
      },
      // it is a good rule, and one can also step over it
      over: way(
        'over',
        (H, h, p) => 0.15 * H.temper(p).bold,
        (H, h) => ({ to: h.home, them: h.them }),
      ),
      pass,
    },
    there(H, h, p) {
      writes(H, h, p, 'word', { to: h.to, kin: h.kin, them: h.them });
      H.ends(h, 'word');
    },
    after(T, e) {
      if (e.did === 'word') felt(T, [e.them], { to: e.by, thing: `word from ${e.of}`, did: 'was brought', living: 1, relief: 0.6, good: 0.4, place: place(T, e.to) }); // prettier-ignore
      else kind(T, e, { thing: 'the stones across the road', did: e.did === 'over' ? 'was visited over' : 'was thrown bread over', good: 0.7, relief: 0.4 }); // prettier-ignore
      // whoever goes in there comes out again, and not alone
      if (e.did === 'over') T.sickness?.seeds(e.node, e.to);
    },
    told: {
      throw: (e, me, at) => `they have it in ${at(e.to)}, and keep behind a row of stones, and ${me} threw bread over, and ${e.of} caught one of two`, // prettier-ignore
      word: (e, me, at) => `${e.of} called over a row of stones to ${me}, and ${me} brought it to ${e.kin} in ${at(e.to)}, word for word`, // prettier-ignore
      over: (e, me, at) => `they have it in ${at(e.to)}, and keep behind a row of stones, and ${me} stepped over them and sat down with ${e.of}`, // prettier-ignore
    },
  },

  // A door is coming along the road, with legs under it. The house it belonged to has been burnt.
  door: {
    call: { waits: true, n: 2, thing: 'doorAlone' },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['burnt'], 40, 5000).filter(e => H.trade.node[e.to])),
        to = e && town(H, n, id => id !== e.to),
        q = e && (lives(H, e.to, p.id) ?? lives(H, e.node, p.id)),
        r = q && lives(H, q.node, q.id);
      return to && r && { k: 1.4, key: `door ${e.id}`, from: e.id, ...of(q), second: r.name, to, sum: 5 };
    },
    ways: {
      ask,
      carry: {
        much: (H, h, p) => 0.2 + p.care,
        does(H, h, p) {
          if (you(h)) return void (h.left = 'carries');
          WAYSIDE.door.there(H, h, p);
        },
      },
      coin: way('coin', (H, h, p) => 0.6 * p.care, (H, h, p) => ({ to: h.to, second: h.second, n: hands(H, p, h.sum, H.person(h.q)) }), rich()), // prettier-ignore
      knock: way(
        'knock',
        (H, h, p) => 0.3 * H.temper(p).open,
        (H, h) => ({ to: h.to, second: h.second }),
        asked,
      ),
      pass,
    },
    there(H, h, p) {
      writes(H, h, p, 'carry', { to: h.to, second: h.second });
      H.ends(h, 'carry');
    },
    after(T, e) {
      kind(T, { ...e, to: e.node }, { thing: 'the door', did: e.did === 'knock' ? 'was visited at' : 'was helped with', good: 0.7, loss: 0.2, relief: 0.4 }); // prettier-ignore
    },
    told: {
      carry: (e, me, at) => `${e.of} and ${e.second} were carrying the door of their house, which was burnt, and ${me} took one end of it as far as ${at(e.to)}`, // prettier-ignore
      coin: (e, me) => `${e.of} and ${e.second} were carrying the door of their house, which was burnt, and ${me} gave them ${coin(e.n)} towards the rest`, // prettier-ignore
      knock: (e, me) => `${e.of} and ${e.second} were carrying the door of their house, which was burnt, and ${me} knocked on it, and was asked in`, // prettier-ignore
    },
  },

  // Three carry somebody home, and it takes four.
  bearer: {
    call: { waits: true, n: 3, lies: true },
    fits(H, p, n) {
      const e = H.one(lately(H, n, ['trader killed', 'never came back', 'died avenging', 'waylaid'], 25).filter(e => e.to !== n.id && e.kind !== 'waylaid')), // prettier-ignore
        l =
          e &&
          H.some(
            H.people(e.to).filter(q => q.id !== p.id),
            3,
          );
      return l?.length === 3 && { k: 1, key: `bearer ${e.id}`, from: e.id, dead: e.name, ...of(l[0]), second: l[1].name, third: l[2].name, to: e.to, sum: 3 }; // prettier-ignore
    },
    ways: {
      ask,
      carry: {
        much: (H, h, p) => 0.3 + p.care,
        does(H, h, p) {
          if (you(h)) return void (h.left = 'carries');
          WAYSIDE.bearer.there(H, h, p);
        },
      },
      coin: way('coin', (H, h, p) => 0.3 * p.care, (H, h, p) => ({ dead: h.dead, to: h.to, n: hands(H, p, h.sum, H.person(h.q)) }), rich()), // prettier-ignore
      talk: way(
        'talk',
        (H, h, p) => 0.3 * H.temper(p).open,
        (H, h) => ({ dead: h.dead, to: h.to }),
        asked,
      ),
      pass,
    },
    there(H, h, p) {
      writes(H, h, p, 'carry', { dead: h.dead, to: h.to });
      H.ends(h, 'carry');
    },
    after(T, e) {
      const own = e.did === 'carry';
      felt(T, [e.mind, ...(own ? T.some(e.to, 2) : [])], { to: e.by, thing: `the way home with ${e.dead}`, did: 'was helped on', living: 1, loss: 0.4, good: own ? 0.8 : 0.4, place: place(T, e.to) }); // prettier-ignore
    },
    told: {
      carry: (e, me, at) => `three were carrying ${e.dead} home to ${at(e.to)}, which takes four, and ${me} was the fourth`, // prettier-ignore
      coin: (e, me, at) => `three were carrying ${e.dead} home to ${at(e.to)}, and ${me} gave them ${coin(e.n)} for somebody to dig`, // prettier-ignore
      talk: (e, me) => `three were carrying ${e.dead} home and had fallen out over whose turn it was, and ${me} let each of them say something about ${e.dead}, and then they went on`, // prettier-ignore
    },
  },

  // Somebody is going to kill a robber, and has brought the bread knife.
  avenger: {
    call: { n: 1 },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['trader killed', 'robbed', 'never came back'], 30, 4000).filter(e => H.trade.gang(e.by) && H.trade.s.nodes[e.to ?? ''] && (typeof e.name === 'string' || e.names?.[0]))), // prettier-ignore
        q = e && lives(H, e.to, p.id);
      return q && { k: 0.9, key: `avenger ${e.id}`, from: e.id, ...of(q), dead: e.name ?? e.names[0], tg: e.by, boss: H.trade.gang(e.by).boss, to: q.node }; // prettier-ignore
    },
    ways: {
      ask,
      out: way(
        'out',
        (H, h, p) => 0.4 + p.care,
        (H, h) => ({ dead: h.dead, boss: h.boss, to: h.to }),
        asked,
      ),
      court: way('court', 0.6, (H, h) => ({ dead: h.dead, boss: h.boss, gang: h.tg, to: h.to })),
      show: {
        much: (H, h, p) => 0.3 * (1 - p.care),
        does(H, h, p) {
          const q = H.person(h.q),
            g = H.trade.gang(h.tg);
          // a whole band is there, and one who bakes
          const dead = !!q && !!g && H.r() < 0.5;
          if (dead) q.gone = 'dead';
          writes(H, h, p, 'show', { dead: h.dead, boss: h.boss, gang: h.tg, to: h.to, lies: dead, w: 2 });
          H.ends(h, dead ? 'dead' : 'show');
        },
      },
      pass,
    },
    after(T, e, n, N) {
      const g = T.gang(e.gang);
      if (e.did === 'out') kind(T, e, { thing: `what was to be done for ${e.dead}`, did: 'was talked out of', good: 0.4, loss: 0.4, relief: 0.4 }); // prettier-ignore
      if (e.did === 'court' && g) T.want(N.side, e.gang, 0.6, g.x, g.z, e.id);
      if (e.did === 'show' && e.lies) felt(T, T.some(e.to, 3), { to: e.by, thing: e.of, did: 'was sent up there', living: 1, loss: 0.8, wrong: 0.6, place: place(T, e.to) }); // prettier-ignore
      if (e.did === 'show' && !e.lies) kind(T, e, { thing: `${e.boss}’s fire`, did: 'was shown', danger: 0.6, good: 0.2 }); // prettier-ignore
    },
    told: {
      out: (e, me) => `${e.of} was going after ${e.boss} for ${e.dead}, with a bread knife, and ${me} talked about ${e.dead} until it was too late in the day`, // prettier-ignore
      court: (e, me) => `${e.of} was going after ${e.boss} for ${e.dead}, with a bread knife, and ${me} had it written down instead`, // prettier-ignore
      show: (e, me) => e.lies ? `${e.of} was going after ${e.boss} for ${e.dead}, with a bread knife, and ${me} showed them the way, and ${e.of} did not come back down` : `${e.of} was going after ${e.boss} for ${e.dead}, with a bread knife, and ${me} showed them the way, and ${e.of} stood behind a tree all night and went home`, // prettier-ignore
    },
  },

  // Somebody who can tell the weather, and would put something on it.
  weather: {
    call: { n: 1 },
    fits(H, p, n) {
      const q = stranger(H, n, q => q.coin >= 5),
        rain = H.r() < 0.5;
      return q && { k: 0.4, key: `weather ${q.id}`, ...of(q), to: q.node, rain, sum: 4, day: H.day };
    },
    ways: {
      ask,
      against: bets(1),
      with: way(
        'with',
        (H, h, p) => 0.5 * H.temper(p).open,
        (H, h) => ({ to: h.to }),
      ),
      pass,
    },
    // One looks at the sky for two days.
    goes(H, h, p) {
      if (H.day < h.since + 2) return;
      const { seed } = H.trade.s,
        rained = [1, 2].some(d => wet(floor(h.since) + d, seed).length > 0),
        right = rained === h.rain, // what was foretold
        q = H.person(h.q),
        n = !q ? 0 : right ? hands(H, p, h.sum, q) : hands(H, q, h.sum, p);
      writes(H, h, p, right ? 'lost' : 'won', { to: h.to, n, rain: rained });
      H.ends(h, right ? 'lost' : 'won');
    },
    after(T, e) {
      if (e.did === 'lost')
        kind(T, e, { thing: 'the weather', did: 'was right about', good: 0.3, wonder: 0.5 });
      if (e.did === 'won')
        kind(T, e, { thing: 'the weather', did: 'was wrong about', wrong: 0.1, loss: 0.2 });
    },
    told: {
      with: (e, me) => `${e.of} told ${me} what the weather would be, and ${me} said that it would`,
      lost: (e, me) => `${e.of} had said that it would ${e.rain ? 'rain' : 'stay dry'}, and it ${e.rain ? 'rained' : 'stayed dry'}, and ${me} paid ${coin(e.n)}`, // prettier-ignore
      won: (e, me) => `${e.of} had said that it would ${e.rain ? 'stay dry' : 'rain'}, and it ${e.rain ? 'rained' : 'stayed dry'}, and ${me} was paid ${coin(e.n)}`, // prettier-ignore
    },
  },

  // It is read out on every road who rules now, and whoever hears it is to be glad.
  heralds: {
    call: { n: 2, act: 'speaks' },
    fits(H, p, n) {
      const { trade } = H,
        e = H.one(past(H, n, ['crowned', 'overthrown', 'house ended', 'decreed'], 60, FAR).filter(e => trade.s.sides[e.to]?.ruler || trade.s.sides[e.by]?.ruler)), // prettier-ignore
        side = e && (trade.s.sides[e.to] ? e.to : e.by),
        r = side && trade.s.sides[side].ruler;
      return r && !r.you && seat(H, side) && { k: 1, key: `heralds ${e.id}`, from: e.id, side, name2: r.name, other: named(H, [p.name]), second: named(H, [p.name, 'z']), home: seat(H, side), to: seat(H, side) }; // prettier-ignore
    },
    ways: {
      ask,
      cheer: way('cheer', 0.8, (H, h) => ({ name2: h.name2, side: h.side, to: h.to })),
      boo: way('boo', (H, h, p) => 0.4 * H.temper(p).bold, (H, h) => ({ name2: h.name2, side: h.side, to: h.to, w: 2 })), // prettier-ignore
      bread: way('bread', (H, h, p) => (H.hungry(p) ? 0.9 : 0.3), (H, h) => ({ name2: h.name2, side: h.side, to: h.to }), asked), // prettier-ignore
      pass,
    },
    after(T, e) {
      const S = T.s.sides[e.side];
      if (e.did === 'cheer') S.uproar = max(0, (S.uproar ?? 0) - 0.03);
      if (e.did === 'boo') {
        S.uproar = min(1, (S.uproar ?? 0) + 0.06);
        if (e.by === 'you') T.want(e.side, 'you', 0.25, e.x, e.z, e.id);
      }
      if (e.did === 'bread') felt(T, T.some(e.to, 1), { to: e.by, thing: 'what was asked about the bread', did: 'had to hear', living: 1, wonder: 0.4, place: place(T, e.to) }); // prettier-ignore
    },
    told: {
      cheer: (e, me, at) => `it was read out on the road that ${e.name2} rules in ${at(e.to)}, and ${me} was glad, as required`, // prettier-ignore
      boo: (e, me, at) => `it was read out on the road that ${e.name2} rules in ${at(e.to)}, and ${me} said what ${me} thought of it, and it was written down`, // prettier-ignore
      bread: (e, me, at) => `it was read out on the road that ${e.name2} rules in ${at(e.to)}, and ${me} asked what bread would cost now, and it did not say`, // prettier-ignore
    },
  },

  // Three who owe each other the same coin, each to the next, and none of them can begin.
  debts: {
    call: { waits: true, n: 3 },
    fits(H, p, n) {
      const to = town(H, n, id => H.people(id).length > 2),
        l =
          to &&
          H.some(
            H.people(to).filter(q => q.id !== p.id),
            3,
          );
      return l?.length === 3 && { k: 0.5, key: `debts ${l.map(q => q.id).sort()[0]}`, ...of(l[0]), second: l[1].name, third: l[2].name, them: [l[1].id, l[2].id], to, sum: 2 }; // prettier-ignore
    },
    ways: {
      ask,
      // it goes round once, and comes back
      lend: way('lend', (H, h, p) => 0.5 + 0.5 * p.care, (H, h) => ({ to: h.to, second: h.second, third: h.third, them: h.them }), rich()), // prettier-ignore
      say: way('say', (H, h, p) => 0.5 * H.temper(p).open, (H, h) => ({ to: h.to, second: h.second, third: h.third, them: h.them }), asked), // prettier-ignore
      // and one can stand where it goes past
      keep: way('keep', (H, h, p) => (H.poor(p) ? 0.5 : 0.1) - 0.3 * p.care, (H, h, p) => ({ to: h.to, second: h.second, third: h.third, them: h.them, n: hands(H, H.person(h.q) ?? { coin: 0 }, h.sum, p) })), // prettier-ignore
      pass,
    },
    after(T, e) {
      const ill = e.did === 'keep';
      felt(T, [e.mind, ...(e.them ?? [])], { to: e.by, thing: 'what the three of them owed', did: ill ? 'was robbed over' : 'was freed of', living: 1, ...(ill ? { wrong: 0.5, loss: 0.3 } : { good: 0.5, relief: 0.6 }), place: place(T, e.to) }); // prettier-ignore
    },
    told: {
      lend: (e, me) => `${e.of} owed ${e.second}, and ${e.second} owed ${e.third}, and ${e.third} owed ${e.of}, and ${me} lent them two in coin for as long as it took to go round`, // prettier-ignore
      say: (e, me) => `${e.of} owed ${e.second}, and ${e.second} owed ${e.third}, and ${e.third} owed ${e.of}, and ${me} told them that nobody owed anybody anything, and is still not believed`, // prettier-ignore
      keep: (e, me) => `${e.of} owed ${e.second}, and ${e.second} owed ${e.third}, and ${e.third} owed ${e.of}, and ${me} was to hold the coin, and held it, and went`, // prettier-ignore
    },
  },

  // Soldiers with somebody else's supper in barrels, and no idea where they are.
  foragers: {
    call: { waits: true, n: 3, armed: true, thing: 'heap' },
    fits(H, p, n) {
      const { trade } = H,
        e = H.one(past(H, n, ['foraged', 'burnt', 'taken'], 30, 6000).filter(e => trade.s.sides[e.by] && seat(H, e.by) && trade.s.nodes[e.to] || trade.s.nodes[e.node] && trade.s.sides[e.by] && seat(H, e.by))), // prettier-ignore
        from = e && (trade.s.nodes[e.to]?.stock ? e.to : e.node),
        q = from && trade.s.nodes[from] && lives(H, from, p.id);
      if (!q || from === seat(H, e.by)) return null;
      return { k: 1.2, key: `foragers ${e.id}`, from: e.id, side: e.by, q: q.id, kin: q.name, other: named(H, [p.name]), home: from, to: seat(H, e.by), sum: min(8, floor(trade.s.nodes[seat(H, e.by)].stock.food)) }; // prettier-ignore
    },
    ways: {
      ask,
      right: way('right', 0.6, (H, h) => ({ to: h.home, seat2: h.to })),
      // the road one shows them goes round the hill, and comes out where they have been
      round: way(
        'round',
        (H, h, p) => 0.2 + 0.7 * p.care,
        (H, h) => back(H, h, 1),
      ),
      receipt: way(
        'receipt',
        (H, h, p) => 0.2 + 0.3 * H.temper(p).bold,
        (H, h) => back(H, h, 0.5),
        asked,
      ),
      pass,
    },
    after(T, e) {
      if (e.did === 'right') return kind(T, e, { thing: 'the soldiers with the barrels', did: 'was not helped against', wrong: 0.3, loss: 0.3 }); // prettier-ignore
      felt(T, [e.mind, ...T.some(e.to, 1)], { to: e.by, thing: 'what was in the barrels', did: 'was given back', living: 1, good: 0.7, relief: 0.6, place: place(T, e.to) }); // prettier-ignore
      if (e.did === 'round' && e.by === 'you' && T.r('happens') < 0.4)
        T.want(e.side, 'you', 0.3, e.x, e.z, e.id);
    },
    told: {
      right: (e, me, at) => `soldiers who were carrying barrels of food out of ${at(e.to)} had lost their way, and ${me} showed it to them`, // prettier-ignore
      round: (e, me, at) => `soldiers who were carrying barrels of food out of ${at(e.to)} had lost their way, and ${me} sent them round the hill, and the way came out in ${at(e.to)}`, // prettier-ignore
      receipt: (e, me, at) => `soldiers who were carrying barrels of food out of ${at(e.to)} had lost their way, and ${me} asked who was to sign for it, and they left half of it there`, // prettier-ignore
    },
  },

  // A scarecrow, in a field where nothing has been sown. It has to sneeze.
  scarecrow: {
    call: { waits: true, n: 1, sole: true, act: 'scarecrow' },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['cheat caught', 'helped themselves', 'chased out'], 15, FAR).filter(e => typeof e.name === 'string' && (e.kind !== 'helped themselves' || e.by !== p.id))), // prettier-ignore
        to = e && (e.kind === 'helped themselves' ? e.node : e.to),
        q = to && H.trade.s.nodes[to] && lives(H, to, p.id);
      return q && q.name !== e.name && { k: 0.8, key: `scarecrow ${e.id}`, from: e.id, q: q.id, second: q.name, other: e.name, why: { 'cheat caught': 'cards', 'chased out': 'cure' }[e.kind] ?? 'theft', home: to, to, sum: 3 }; // prettier-ignore
    },
    ways: {
      ask,
      bread: way('bread', care, (H, h, p) => (gives(p, 1), { to: h.to, second: h.second }), has(1)),
      tell: way('tell', (H, h, p) => 0.5 - 0.4 * p.care, (H, h, p) => ({ to: h.to, second: h.second, n: hands(H, H.person(h.q) ?? { coin: 0 }, h.sum, p) })), // prettier-ignore
      crows: way(
        'crows',
        (H, h, p) => 0.4 * H.temper(p).open,
        (H, h) => ({ to: h.to, second: h.second }),
      ),
      pass,
    },
    after(T, e) {
      if (e.did === 'tell') kind(T, e, { thing: e.of, did: 'was helped to', good: 0.4, relief: 0.3 });
    },
    told: {
      bread: (e, me, at) => `${e.of} was standing in a field as a scarecrow, because of ${at(e.to)}, and ${me} put bread into the sleeve, and the sleeve said thank you`, // prettier-ignore
      tell: (e, me) => `${e.of} was standing in a field as a scarecrow, and ${me} told ${e.second} which one, for ${coin(e.n)}`, // prettier-ignore
      crows: (e, me) => `${e.of} was standing in a field as a scarecrow, and ${me} told them that they held their arms too low, and it is a good deal better now`, // prettier-ignore
    },
  },

  // A people out of the wild who have a way of burying, and nobody to do it with just now.
  singers: {
    call: { waits: true, n: 3, act: 'bowed' },
    fits(H, p, n) {
      const l = H.trade.s.bands?.list ?? [],
        of = e => l.find(b => b.id === e.by && b.men?.length > 2),
        e = H.one(
          past(H, n, ['made a custom', 'befell', 'called'], 60, FAR).filter(e => (e.name || e.of) && of(e)),
        ),
        b = e && of(e);
      if (!b) return null;
      const [x, y, z] = H.some(b.men.map(m => m.n).filter(Boolean), 3);
      return z && { k: 1, key: `singers ${b.id}`, from: e.id, b: b.id, band: b.name ?? 'the people in the wood', other: x, second: y, third: z, home: n.id, to: n.id }; // prettier-ignore
    },
    ways: {
      ask,
      lie: way(
        'lie',
        (H, h, p) => 0.3 + 0.5 * H.temper(p).open,
        (H, h) => ({ band2: h.band, b2: h.b }),
      ),
      sing: way(
        'sing',
        (H, h, p) => 0.4 * H.temper(p).open,
        (H, h) => ({ band2: h.band, b2: h.b }),
      ),
      real: way('real', 0.3, (H, h) => ({ band2: h.band, b2: h.b }), asked),
      pass,
    },
    after(T, e) {
      const b = T.s.bands?.list.find(b => b.id === e.b2);
      if (b?.ways) b.ways.guests = min(1, (b.ways.guests ?? 0) + (e.did === 'lie' ? 0.2 : 0.1));
    },
    told: {
      lie: (e, me) =>
        `${e.band2} wanted to practise a burial, and ${me} lay down for it, and it was very moving`,
      sing: (e, me) => `${e.band2} wanted to practise a burial, and ${me} sang along, and they have kept the wrong note`, // prettier-ignore
      real: (e, me) => `${e.band2} wanted to practise a burial, and ${me} told them where there was one who needed it`, // prettier-ignore
    },
  },

  // Somebody with a pair of socks for a robber.
  socks: {
    call: { n: 1 },
    fits(H, p, n) {
      const g = gangs(H, n, g => g.men.filter(m => !m.boss).length > 2),
        m = g && H.one(g.men.filter(m => !m.boss && m.n !== g.boss)),
        q = m && stranger(H, n);
      return (
        q && { k: 1, key: `socks ${m.i}`, ...of(q), tg: g.id, boss: g.boss, kin: m.n, man: m.i, to: q.node }
      );
    },
    ways: {
      ask,
      // she goes herself, and nobody up there knows what to say to that
      send: {
        much: (H, h, p) => 0.3 + 0.4 * H.temper(p).open,
        does(H, h, p) {
          const g = H.trade.gang(h.tg),
            m = g?.men.find(m => m.i === h.man);
          if (!m) return (writes(H, h, p, 'well', { kin: h.kin, to: h.to }), H.ends(h, 'well'));
          H.trade.loses(g, m, h.q);
          H.trade.residents.leaves({ from: h.node, to: h.home, why: 'the band', coin: 0, folk: [{ name: h.kin, age: 18 + floor(8 * H.r()) }] }); // prettier-ignore
          writes(H, h, p, 'send', { kin: h.kin, boss: h.boss, to: h.to, w: 2 });
          H.ends(h, 'send');
        },
      },
      well: way('well', care, (H, h) => ({ kin: h.kin, to: h.to })),
      tell: way(
        'tell',
        (H, h, p) => 0.5 - 0.4 * p.care,
        (H, h) => ({ kin: h.kin, to: h.to, boss: h.boss }),
        asked,
      ),
      pass,
    },
    after(T, e) {
      if (e.did === 'send') kind(T, e, { thing: e.kin, did: 'got back', relief: 1, good: 0.9 });
      if (e.did === 'well') kind(T, e, { thing: `how ${e.kin} is`, did: 'was told', good: 0.4, relief: 0.3 });
      if (e.did === 'tell')
        kind(T, e, { thing: `what ${e.kin} does`, did: 'was told', loss: 0.8, wrong: 0.2 });
    },
    told: {
      send: (e, me) => `${e.of} had knitted socks for ${e.kin}, who was with ${e.boss}’s people, and ${me} said which hill, and ${e.of} went up and fetched ${e.kin} home`, // prettier-ignore
      well: (e, me) => `${e.of} had knitted socks for ${e.kin}, and ${me} said that ${e.kin} was well, and ate properly`, // prettier-ignore
      tell: (e, me) => `${e.of} had knitted socks for ${e.kin}, and ${me} said what ${e.kin} does, and ${e.of} unpicked them on the spot`, // prettier-ignore
    },
  },

  // Two who are going to fight it out, as it is done, and need somebody who can count to ten.
  duel: {
    call: { waits: true, n: 2, armed: true },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['blamed for it', 'said whose', 'the best of it', 'bought up', 'helped themselves'], 30, 5000).filter(e => H.lives(e.by) && e.by !== p.id)), // prettier-ignore
        a = e && H.person(e.by),
        b = a && (H.lives(e.mind) && e.mind !== p.id && e.mind !== a.id ? H.person(e.mind) : H.one(H.people(H.trade.s.nodes[e.node] ? e.node : a.node).filter(q => q.id !== a.id && q.id !== p.id))); // prettier-ignore
      return b && { k: 0.9, key: `duel ${e.id}`, from: e.id, ...of(a), second: b.name, them: b.id, good: e.good ?? e.what, to: b.node }; // prettier-ignore
    },
    ways: {
      ask,
      ten: {
        much: (H, h, p) => 0.4 - 0.3 * p.care,
        does(H, h, p) {
          // neither has ever held one: whoever is bolder comes off worse
          const a = H.person(h.q),
            b = H.person(h.them),
            lost = a && b && H.temper(a).bold > H.temper(b).bold ? a : b;
          writes(H, h, p, 'ten', { second: h.second, them: h.them, good: h.good, to: h.to, hurt: lost?.name ?? h.second }); // prettier-ignore
          H.ends(h, 'ten');
        },
      },
      slow: way('slow', (H, h, p) => 0.3 + 0.6 * H.temper(p).open, (H, h) => ({ second: h.second, them: h.them, good: h.good, to: h.to })), // prettier-ignore
      swords: way('swords', (H, h, p) => 0.6 * p.care, (H, h) => ({ second: h.second, them: h.them, good: h.good, to: h.to }), asked), // prettier-ignore
      pass,
    },
    after(T, e) {
      const ill = e.did === 'ten';
      felt(T, [e.mind, e.them], { to: e.by, thing: `the ${GOOD(e)}`, did: ill ? 'fought over' : 'was kept from fighting over', living: 1, ...(ill ? { danger: 0.5, loss: 0.3 } : { relief: 0.6, good: 0.4 }), place: place(T, e.to) }); // prettier-ignore
    },
    told: {
      ten: (e, me, at, good) => `${e.of} and ${e.second} fought it out over some ${good}, and ${me} counted, and ${e.hurt} has a hole in the coat and some way into ${e.hurt}`, // prettier-ignore
      slow: (e, me, at, good) => `${e.of} and ${e.second} were going to fight over some ${good}, and ${me} was to count to ten, and stopped at nine to ask something`, // prettier-ignore
      swords: (e, me, at, good) => `${e.of} and ${e.second} were going to fight over some ${good}, and ${me} held the swords while they talked, and it turned out to be about something else`, // prettier-ignore
    },
  },

  // The whole road is full of holes. Somebody has heard that somebody found something.
  diggers: {
    call: { waits: true, n: 1, sole: true, thing: 'dugOut' },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['hoard found'], 60, FAR).filter(e => typeof e.by === 'string')),
        q = e && stranger(H, n, q => q.coin >= 3 && q.name !== e.by);
      return q && { k: 1.1, key: `diggers ${e.id}`, from: e.id, ...of(q), name2: e.by, to: q.node, sum: 3 };
    },
    ways: {
      ask,
      empty: way(
        'empty',
        (H, h, p) => 0.4 + 0.4 * p.care,
        (H, h) => ({ name2: h.name2, to: h.to }),
      ),
      sell: way('sell', (H, h, p) => (H.poor(p) ? 0.6 : 0.15) - 0.2 * p.care, (H, h, p) => ({ name2: h.name2, to: h.to, n: hands(H, H.person(h.q) ?? { coin: 0 }, h.sum, p) })), // prettier-ignore
      sow: way('sow', (H, h, p) => 0.3 * H.temper(p).open, (H, h, p) => (gives(p, 1), food(H, h.home, 1), { name2: h.name2, to: h.to }), (h, p) => asked(h) && p.bread >= 1), // prettier-ignore
      pass,
    },
    after(T, e) {
      if (e.did === 'sell') kind(T, e, { thing: 'the place with the cross on it', did: 'was sold', wrong: 0.6, loss: 0.4 }); // prettier-ignore
      if (e.did === 'sow')
        kind(T, e, { thing: 'the turnips in the holes', did: 'was shown', good: 0.6, wonder: 0.5 });
    },
    told: {
      empty: (e, me) => `${e.of} was digging up the road because ${e.name2} had found something, and ${me} said that that was why it was not there any more`, // prettier-ignore
      sell: (e, me) => `${e.of} was digging up the road because ${e.name2} had found something, and ${me} drew a map, for ${coin(e.n)}`, // prettier-ignore
      sow: (e, me) => `${e.of} had dug forty holes looking for what ${e.name2} had found already, and ${me} put something to eat into them, and now it is a field`, // prettier-ignore
    },
  },

  // Somebody sells a medal, and has one hand to do it with.
  veteran: {
    call: { waits: true, n: 1, sole: true, thing: 'seat' },
    fits(H, p, n) {
      const { trade } = H,
        e = H.one(past(H, n, ['maimed', 'honoured', 'led to victory'], 120, FAR).filter(e => typeof e.name === 'string' && seat(H, e.by))); // prettier-ignore
      return e && { k: 1, key: `veteran ${e.mind}`, from: e.id, other: e.name, side: e.by, place2: e.place ?? 'a field', home: seat(H, e.by), to: seat(H, e.by), sum: 5 }; // prettier-ignore
    },
    ways: {
      ask,
      listen: way('listen', (H, h, p) => 0.3 + 0.5 * H.temper(p).open, (H, h) => ({ to: h.to, place: h.place2 }), asked), // prettier-ignore
      // what is paid goes home with them
      buy: way('buy', (H, h, p) => 0.2, (H, h, p) => ({ to: h.to, place: h.place2, n: hands(H, p, h.sum, h.home) }), rich()), // prettier-ignore
      keep: way('keep', (H, h, p) => 0.8 * p.care, (H, h, p) => ({ to: h.to, place: h.place2, n: hands(H, p, h.sum, h.home) }), rich()), // prettier-ignore
      pass,
    },
    after(T, e) {
      if (e.did !== 'buy') felt(T, T.some(e.to, 1), { to: e.by, thing: `what was done for ${e.of}`, did: 'heard of', living: 1, good: 0.5, place: place(T, e.to) }); // prettier-ignore
    },
    told: {
      listen: (e, me) => `${e.of} told ${me} how it had been at ${e.place}, and it was not how they tell it`,
      buy: (e, me) => `${me} bought the medal that ${e.of} was given for ${e.place}, for ${coin(e.n)}`,
      keep: (e, me) => `${e.of} was selling a medal from ${e.place}, and ${me} paid ${coin(e.n)} for it, and left it where it was`, // prettier-ignore
    },
  },

  // Two are going to play what happened, and need somebody to lose.
  players: {
    call: { waits: true, n: 2, thing: 'basket' },
    fits(H, p, n) {
      const { trade } = H,
        e = H.one(past(H, n, ['led to victory', 'fell in battle', 'taken', 'war', 'peace', 'overthrown', 'many died'], 120, FAR)), // prettier-ignore
        q = e && stranger(H, n),
        r = q && lives(H, q.node, q.id),
        v = e && (e.name ?? trade.s.sides[e.by]?.commander?.name ?? trade.s.sides[e.by]?.ruler?.name);
      return r && typeof v === 'string' && { k: 0.8, key: `players ${e.id}`, from: e.id, ...of(q), second: r.name, them: r.id, name2: v, plays: e.kind, to: q.node, sum: 2 }; // prettier-ignore
    },
    ways: {
      ask,
      die: way('die', (H, h, p) => 0.3 + 0.5 * H.temper(p).open, (H, h) => ({ name2: h.name2, second: h.second, them: h.them, to: h.to })), // prettier-ignore
      truth: way('truth', (H, h, p) => 0.3 + 0.2 * p.care, (H, h) => ({ name2: h.name2, second: h.second, them: h.them, to: h.to }), asked), // prettier-ignore
      pay: way('pay', care, (H, h, p) => ({ name2: h.name2, second: h.second, them: h.them, to: h.to, n: hands(H, p, h.sum, H.person(h.q)) }), rich()), // prettier-ignore
      pass,
    },
    after(T, e) {
      felt(T, [e.mind, e.them], { to: e.by, thing: 'the play', did: e.did === 'truth' ? 'was put right about' : 'was helped with', living: 1, good: 0.5, wonder: 0.3, place: place(T, e.to) }); // prettier-ignore
      if (e.did !== 'pay') felt(T, T.some(e.to, 2), { thing: `the play about ${e.name2}`, did: 'watched', wonder: 0.5, ...(e.did === 'truth' && { loss: 0.3 }), place: place(T, e.to) }); // prettier-ignore
    },
    told: {
      die: (e, me) => `${e.of} and ${e.second} were playing what happened to ${e.name2}, and ${me} was everybody who died in it`, // prettier-ignore
      truth: (e, me) => `${e.of} and ${e.second} were playing what happened to ${e.name2}, and ${me} told them how long it had really taken`, // prettier-ignore
      pay: (e, me) => `${e.of} and ${e.second} were playing what happened to ${e.name2}, and ${me} paid ${coin(e.n)}, and it had a second end`, // prettier-ignore
    },
  },

  // Somebody has been bitten, or scratched, and would like to know whether it is beginning.
  bitten: {
    call: { n: 1 },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['clawed', 'mauled', 'glimpsed', 'killed by a beast'], 40, FAR).filter(e => typeof e.name === 'string')), // prettier-ignore
        q = e && stranger(H, n, q => q.name !== e.name);
      return q && { k: 1.2, key: `bitten ${e.id}`, from: e.id, ...of(q), name2: e.name, to: q.node };
    },
    ways: {
      ask,
      look: way(
        'look',
        (H, h, p) => 0.3 + p.care,
        (H, h) => ({ name2: h.name2, to: h.to }),
      ),
      howl: way('howl', (H, h, p) => 0.5 * H.temper(p).bold * (1 - p.care), (H, h) => ({ name2: h.name2, to: h.to })), // prettier-ignore
      tie: way(
        'tie',
        (H, h, p) => 0.3,
        (H, h) => ({ name2: h.name2, to: h.to }),
        asked,
      ),
      pass,
    },
    after(T, e) {
      const ill = e.did === 'howl';
      kind(T, e, { thing: 'the scratch', did: ill ? 'was frightened about' : 'was helped with', ...(ill ? { danger: 0.9, wrong: 0.2 } : { relief: 0.8, good: 0.5 }) }); // prettier-ignore
      if (ill) felt(T, T.some(e.to, 2), { thing: `${e.of} at night`, did: 'heard', danger: 0.5, place: place(T, e.to) }); // prettier-ignore
    },
    told: {
      look: (e, me) => `${e.of} thought that it was beginning, after what came for ${e.name2}, and ${me} looked, and it was a bramble`, // prettier-ignore
      howl: (e, me, at) => `${e.of} thought that it was beginning, after what came for ${e.name2}, and ${me} took a step back, and since then ${e.of} goes about ${at(e.to)} on all fours at night, to be on the safe side`, // prettier-ignore
      tie: (e, me) => `${e.of} thought that it was beginning, after what came for ${e.name2}, and ${me} tied them to a fence until the morning, and it was a cold, dull night`, // prettier-ignore
    },
  },

  // Somebody with a bag full of leaves and knives, running to somebody who has been dead since yesterday.
  late: {
    call: { runs: true },
    fits(H, p, n) {
      const e = H.one(lately(H, n, ['died waiting', 'died of wounds', 'many died', 'died'], 12, 6000).filter(e => e.to !== n.id || e.kind === 'died waiting')), // prettier-ignore
        q = e && stranger(H, n),
        ill = q && H.one(H.near(n).filter(id => id !== e.to && (H.trade.sickness?.of(id) ?? 0) > 0.02)),
        other = ill ?? town(H, n, id => id !== e?.to);
      return q && other && { k: 1, key: `late ${e.id}`, from: e.id, ...of(q), dead: e.name, to: e.to, at2: other, ill: !!ill }; // prettier-ignore
    },
    ways: {
      ask,
      tell: way(
        'tell',
        (H, h, p) => 0.6,
        (H, h) => ({ dead: h.dead, to: h.to }),
      ),
      // it is a bag, and there is always somebody
      send: way(
        'send',
        (H, h, p) => 0.2 + p.care,
        (H, h) => ({ dead: h.dead, to: h.at2, ill: h.ill }),
        asked,
      ),
      run: way('run', 0.2, (H, h) => ({ dead: h.dead, to: h.to })),
      pass,
    },
    after(T, e) {
      if (e.did === 'send') {
        // fewer of them lie there tomorrow than would have
        const S = T.s.sick?.[e.to];
        if (S?.n) S.n *= 0.7;
        felt(T, T.some(e.to, 2), { to: e.by, thing: `${e.of} with the bag`, did: 'was sent', living: 1, good: 0.7, relief: 0.7, place: place(T, e.to) }); // prettier-ignore
      } else kind(T, e, { thing: `coming too late for ${e.dead}`, did: e.did === 'tell' ? 'was told of' : 'was left to find out', loss: 0.6, ...(e.did === 'run' && { wrong: 0.4 }) }); // prettier-ignore
    },
    told: {
      tell: (e, me) => `${e.of} was running to ${e.dead} with a bag full of leaves, and ${me} said that one did not have to run any more`, // prettier-ignore
      send: (e, me, at) => `${e.of} was running to ${e.dead}, and was too late for it, and ${me} sent them on to ${at(e.to)} with the bag`, // prettier-ignore
      run: (e, me) => `${e.of} was running to ${e.dead} with a bag full of leaves, and ${me} let them run`,
    },
  },

  // Somebody out of the wild with the head of a bear on, whom nobody has been afraid of all day.
  bearhead: {
    call: { waits: true, n: 1, sole: true, skin: 'bear' },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['killed a bear', 'beasts took', 'took up the claw', 'made a claw', 'drove off'], 90, FAR).filter(e => typeof e.name === 'string')), // prettier-ignore
        b = e && (H.trade.s.bands?.list ?? []).find(b => b.id === e.by);
      return b && { k: 0.8, key: `bearhead ${e.id}`, from: e.id, b: b.id, band: b.name ?? 'the people in the wood', other: e.name, home: n.id, to: n.id }; // prettier-ignore
    },
    ways: {
      ask,
      scream: way(
        'scream',
        (H, h, p) => 0.5 + 0.4 * H.temper(p).open,
        (H, h) => ({ band2: h.band, b2: h.b }),
      ),
      bigger: way(
        'bigger',
        (H, h, p) => 0.3 * H.temper(p).bold,
        (H, h) => ({ band2: h.band, b2: h.b }),
      ),
      comb: way(
        'comb',
        (H, h, p) => 0.4 * p.care,
        (H, h) => ({ band2: h.band, b2: h.b }),
        asked,
      ),
      pass,
    },
    after(T, e) {
      const b = T.s.bands?.list.find(b => b.id === e.b2);
      if (b?.ways) b.ways.guests = max(-1, min(1, (b.ways.guests ?? 0) + (e.did === 'bigger' ? -0.1 : 0.12)));
      if (e.did === 'scream') felt(T, T.some(e.node, 1), { thing: 'somebody screaming by the road', did: 'heard', danger: 0.3, place: place(T, e.node) }); // prettier-ignore
    },
    told: {
      scream: (e, me) => `${e.of} of ${e.band2} came out of a bush with the head of a bear on, and ${me} screamed, and ${e.of} was very grateful`, // prettier-ignore
      bigger: (e, me) => `${e.of} of ${e.band2} came out of a bush with the head of a bear on, and ${me} said that there are bigger ones, and ${e.of} has gone to look`, // prettier-ignore
      comb: (e, me) => `${e.of} of ${e.band2} came out of a bush with the head of a bear on, and ${me} put the ears right`, // prettier-ignore
    },
  },
};
const GOOD = e => e.good ?? 'matter';

// What a place pays, and to whom.
function owes(H, h, to, on) {
  const S = H.trade.s.nodes,
    n = on * min(h.sum, floor(max(0, S[h.node].coin) * 0.1));
  S[h.node].coin -= n;
  S[to].coin += n;
  h.n = n;
  return { to, n };
}
// Food goes home again out of the store it was on the way to.
function back(H, h, share) {
  const S = H.trade.s.nodes,
    n = max(0, min(floor(h.sum * share), floor(S[h.to].stock.food)));
  S[h.to].stock.food -= n;
  food(H, h.home, n);
  h.n = n;
  return { to: h.home, seat2: h.to, side: h.side, n };
}
// It is decided by the sky, and not before (goes).
function bets(much) {
  return {
    can: rich(),
    much: (H, h, p) => much * H.temper(p).bold,
    does: (H, h) => void (h.left = 'bet'),
  };
}

for (const [k, { after, told, ...K }] of Object.entries(WAYSIDE)) {
  ROAD[k] = WAYSIDE[k] = { road: true, ...K };
  AFTER[k] = after;
  TOLD[k] = told;
}
