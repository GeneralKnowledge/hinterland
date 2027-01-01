// Meetings on the road: somebody comes up to one person, out there where nobody else is, and wants something. The situations are old ones, and were set down
// after those one meets by the roads of Fallout: New Vegas (somebody begs you up a hill where a trap is, a few who have been sent give you three days, old
// people who rob you politely, two over one find, the one who was let go). Nothing here is staged: every one needs something that is so in the land today,
// and without it nobody comes. A robbery, a band in the hills, an empty store, something that was taken, somebody who never came home.
//
// They are kinds of happening like the others (happens.js), and come to everybody by the same rules. What sets them apart (road: true):
//   it may not be true      h.lies says so, and asking shows it: a way with stays: true settles nothing, it only makes one thing clearer
//   it has an end elsewhere      what is done is written down as `on the road`, and who was told, warned, robbed or fed goes on from there (AFTER_ROAD)
// Of the traveller nothing is decided for them: where somebody of a village simply does it, the traveller has to go there (h.left: see js/encounters.js).
import { YEAR } from './world.js';
import { because } from './ledger.js';
import { GOODS } from './everyday.js';

const { floor, ceil, max, min, hypot } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  you = h => h.who === 'you',
  LAND = 2600; // metres: how far a band is heard of

// ---------------------------------------------------------------- what is so in the land
// Deeds of these kinds near n, not long ago, the latest first.
const past = (H, n, kind, days = 30, r = LAND) => H.trade.ledger?.deeds({ kind, since: H.day - days, x: n.x, z: n.z, r }, 16) ?? [], // prettier-ignore
  band = (H, n) => H.one((H.trade.s.gangs ?? []).filter(g => g.men.length > 1 && D(g, n) < LAND)),
  gang = (H, id) => (typeof id === 'string' ? H.trade.gang(id) : null),
  // Somebody who lives in another place near here.
  stranger = (H, n, fits = () => true) => H.one(H.near(n).filter(id => id !== n.id).flatMap(id => H.people(id)).filter(q => !q.gone && fits(q))), // prettier-ignore
  // A name for somebody nobody has heard of. Whoever it has come to draws it: the traveller's own take nothing from the chance of the land.
  named = (H, not = []) => {
    const [a, b] = H.trade.set.names;
    let n;
    for (let i = 0; i < 9 && (!n || not.some(o => o.slice(0, 3) === n.slice(0, 3))); i++) n = H.one(a) + H.one(b);
    return n;
  },
  // Somebody else of their house, or of their place.
  mate = (H, q) => {
    const l = H.people(q.node).filter(o => o.id !== q.id && !o.gone);
    return H.one(l.filter(o => q.house != null && o.house === q.house)) ?? H.one(l);
  },
  fresh = (H, p, key) => !H.has(p, key),
  side = (H, h) => H.trade.s.nodes[h.node].side,
  // From one hand into another: a person, a band, or the purse of a place.
  // Nobody makes any, and none is gone: where there is nobody left to give or to take it, it stays where it is.
  hands = (H, p, n, to) => {
    if (!p) return 0;
    const c = max(0, min(floor(p.coin), n)),
      has = typeof to === 'string' ? (H.trade.gang(to) ?? H.trade.s.nodes[to]) : to;
    if (!has) return 0;
    p.coin -= c;
    has.coin = (has.coin ?? 0) + c;
    return c;
  },
  food = (H, node, n) => (H.trade.s.nodes[node].stock.food += n),
  writes = (H, h, p, did, o = {}) => H.tells(h, 'on the road', p, { what: h.kind, did, of: h.other, ...(h.q && { mind: h.q }), w: 1, ...o }); // prettier-ignore

// What lays somebody up out here at this time of the year.
const cause = (H, n) => {
  const year = (H.day % YEAR) / YEAR;
  return H.one(['cart', ...(year > 0.75 ? ['ice', 'ice'] : []), ...(H.trade.land?.woods(n) > 0.3 ? ['tree', 'tree'] : ['stones'])]); // prettier-ignore
};
const LAY = { cart: 'who lay under a cart', ice: 'who had gone down on the ice', tree: 'who lay under a tree', stones: 'who had fallen among the stones' }; // prettier-ignore

// A band has what somebody had on them.
function stripped(H, h, p) {
  const c = hands(H, p, you(h) ? 1e9 : ceil(p.coin * 0.6), h.gang),
    b = floor(p.bread / 2);
  p.bread -= b;
  const G = H.trade.gang(h.gang);
  if (G && b) (G.hoard ??= {}).food = (G.hoard.food ?? 0) + b;
  return c;
}

// fits, ways and goes are as in happens.js. call: how they come to the traveller (js/encounters.js): { runs, n: how many, waits: they stand where it is, thing }.
export const ROAD = {
  // Somebody runs up: one of theirs lies hurt over there. It is so, or there is a band behind the trees.
  plea: {
    road: true,
    call: { runs: true },
    fits(H, p, n) {
      const l = [],
        g = band(H, n),
        q = stranger(H, n),
        m = q && mate(H, q),
        home = H.one(H.near(n));
      if (g && home && fresh(H, p, `plea ${g.id}`)) {
        const names = new Set(H.people(home).map(o => o.name)),
          [a, b, c] = H.some(g.men.map(m => m.n).concat(g.boss), 3);
        if (!names.has(b)) l.push([0.6 + (g.bold ?? 0.3), { key: `plea ${g.id}`, lies: true, gang: g.id, other: a, kin: b, slip: c ?? g.boss, home }]); // prettier-ignore
      }
      if (q && m && fresh(H, p, `plea ${q.id}`))
        l.push([0.9, { key: `plea ${q.id}`, lies: false, cause: cause(H, n), q: q.id, other: q.name, kin: m.name, kinId: m.id, home: q.node }]); // prettier-ignore
      if (!l.length) return null;
      const [k, o] = H.by(l, o => o[0]);
      // it is where the last ones were robbed that people are afraid of it, and that it works
      const e = past(H, n, ['robbed', 'waylaid'], 30).find(e => !o.lies || e.by === o.gang);
      return { k, ...o, ...(e && { from: e.id }) };
    },
    ways: {
      ask: {
        stays: true,
        can: h => !h.asked,
        much: (H, h, p) => 0.2 + 0.9 * (1 - H.temper(p).bold),
        does: (H, h) => void (h.asked = true),
      },
      go: {
        much: (H, h, p) => (h.lies && h.asked ? 0.05 : 0.3 + p.care + 0.3 * H.temper(p).bold),
        does(H, h, p) {
          if (you(h)) return void (h.left = 'there');
          ROAD.plea.there(H, h, p);
        },
      },
      know: {
        can: h => h.lies && h.asked,
        much: () => 1.2,
        does(H, h, p) {
          writes(H, h, p, 'know', { gang: h.gang, lies: true });
          H.ends(h, 'known for it');
        },
      },
      pass: {
        much: (H, h, p) => 0.5 - 0.4 * p.care,
        does(H, h, p) {
          writes(H, h, p, 'pass', { kin: h.kin, ...(h.lies && { lies: true, gang: h.gang }), w: 0 });
          H.ends(h, 'passed');
        },
      },
    },
    // What was to be found there. won: the traveller was not the one who lay there afterwards, or got away from them ('away').
    there(H, h, p, won = false) {
      if (!h.lies) {
        writes(H, h, p, 'go', { kin: h.kin, cause: h.cause });
        return H.ends(h, 'brought home');
      }
      if (!gang(H, h.gang)) return H.ends(h, 'passed'); // there is none of them left, and nobody on the hill
      const n = won ? 0 : stripped(H, h, p);
      writes(H, h, p, won === 'away' ? 'away' : won ? 'won' : 'go', { lies: true, gang: h.gang, n });
      H.ends(h, won === 'away' ? 'away' : won ? 'won' : 'robbed');
    },
  },

  // A few who have been sent, and who do not strike: so many days, and so much coin. They mean it.
  warned: {
    road: true,
    call: { n: 3, armed: true },
    fits(H, p, n) {
      if (p.id === 'you')
        for (const s of H.trade.sides) {
          const heat = H.trade.heat(s),
            key = `warned ${s} ${floor(H.day / 12)}`,
            seat = H.trade.node[H.trade.set.sides[s].seat];
          if (heat < 1 || H.trade.yours(s) || !fresh(H, p, key)) continue;
          return { k: 4, key, side: s, home: seat.id, sum: ceil(6 + 5 * heat), days: 3, other: H.one(H.people(seat.id))?.name ?? seat.name, ...(H.trade.s.wanted[s].you.e && { from: H.trade.s.wanted[s].you.e }) }; // prettier-ignore
        }
      const g = band(H, n),
        key = g && `warned ${g.id}`;
      if (!g || g.men.length < 3 || p.coin < 4 || !fresh(H, p, key)) return null;
      return { k: 0.3 + 0.9 * (g.bold ?? 0.3), key, gang: g.id, boss: g.boss, other: g.men.find(m => m.n !== g.boss)?.n ?? g.boss, sum: max(3, min(14, ceil(p.coin * 0.4))), days: 3 }; // prettier-ignore
    },
    ways: {
      pay: {
        can: (h, p) => p.coin >= h.sum,
        much: (H, h, p) => 1.1 - H.temper(p).bold,
        does: (H, h, p) => ROAD.warned.paid(H, h, p),
      },
      promise: {
        much: (H, h, p) => 0.4 + 0.3 * +H.poor(p),
        does: (H, h) => ((h.due = H.day + h.days), (h.left = 'owes')),
      },
      tell: {
        can: h => !!h.gang,
        much: (H, h, p) => 0.15 + H.temper(p).open * 0.6,
        does(H, h, p) {
          writes(H, h, p, 'tell', { gang: h.gang, boss: h.boss });
          h.due = H.day + h.days + 1;
          h.left = 'told';
        },
      },
      refuse: {
        much: (H, h, p) => H.temper(p).bold,
        does(H, h, p) {
          writes(H, h, p, 'refuse', { boss: h.boss, side: h.side });
          h.due = H.day + 1;
          h.left = 'owes';
        },
      },
    },
    goes(H, h, p) {
      if (h.gang && !gang(H, h.gang)?.men.length) {
        // there is nobody left to owe it to
        writes(H, h, p, 'nobody came', { boss: h.boss });
        return H.ends(h, 'nobody came');
      }
      if (H.day < h.due) return;
      if (h.left === 'owes' && p.coin >= h.sum && !you(h) && H.temper(p).bold < 0.7) return ROAD.warned.paid(H, h, p); // prettier-ignore
      if (you(h)) {
        h.left = 'due'; // they come for it: where the traveller is, and when (js/encounters.js)
        return H.day > h.due + 8 && H.ends(h, 'let be');
      }
      ROAD.warned.came(H, h, p);
    },
    paid(H, h, p) {
      if (h.gang && !gang(H, h.gang)) return ROAD.warned.goes(H, h, p);
      const n = hands(H, p, h.sum, h.gang ?? h.home);
      writes(H, h, p, 'pay', { n, gang: h.gang, boss: h.boss, side: h.side });
      H.ends(h, 'paid');
    },
    // The days are over. won: the traveller sent them home.
    came(H, h, p, won = false) {
      const n = won ? 0 : h.gang ? stripped(H, h, p) : hands(H, p, h.sum, h.home);
      writes(H, h, p, won ? 'won' : 'came', { n, gang: h.gang, boss: h.boss, side: h.side });
      H.ends(h, won ? 'won' : 'robbed');
    },
  },

  // Three old people with rolling pins, out of a place that has nothing left, take a toll of whoever comes by.
  oldfolk: {
    road: true,
    call: { n: 3, old: true },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['hungry', 'stores gone'], 30).filter(e => e.to !== n.id && H.people(e.to).length > 1)); // prettier-ignore
      if (!e || !fresh(H, p, `oldfolk ${e.to}`)) return null;
      const [a, b, c] = H.some(H.people(e.to), 3);
      return { k: 2.2, key: `oldfolk ${e.to}`, from: e.id, home: e.to, q: a.id, other: a.name, second: b.name, third: c?.name ?? a.name, sum: 3 }; // prettier-ignore
    },
    ways: {
      pay: {
        can: (h, p) => p.coin >= h.sum,
        much: (H, h, p) => 0.5 + 0.5 * p.care,
        does(H, h, p) {
          writes(H, h, p, 'pay', { to: h.home, n: hands(H, p, h.sum, h.home) });
          H.ends(h, 'paid');
        },
      },
      feed: {
        can: (h, p) => p.bread >= 3,
        much: (H, h, p) => p.care - 0.5 * +H.hungry(p),
        does(H, h, p) {
          p.bread -= 3;
          food(H, h.home, 3);
          writes(H, h, p, 'feed', { to: h.home });
          H.ends(h, 'fed');
        },
      },
      laugh: {
        much: (H, h, p) => 0.5 * H.temper(p).bold,
        does(H, h, p) {
          writes(H, h, p, 'laugh', { to: h.home });
          H.calls(h, p, 'rolling-pin');
          H.ends(h, 'struck');
        },
      },
      court: {
        much: (H, h, p) => 0.3 * H.temper(p).open,
        does(H, h, p) {
          const s = H.trade.node[H.trade.set.sides[H.trade.s.nodes[h.home].side]?.seat],
            N = s && H.trade.s.nodes[s.id],
            n = N ? floor(min(12, N.stock.food * 0.1)) : 0;
          if (n) ((N.stock.food -= n), food(H, h.home, n));
          writes(H, h, p, 'court', { to: h.home, n, at: s?.id });
          H.ends(h, 'told');
        },
      },
    },
  },

  // A cart was robbed here, and part of the load is still lying about. Two have found it, and each says that it is theirs.
  spill: {
    road: true,
    call: { waits: true, n: 2, thing: 'basket' },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['robbed'], 40).filter(e => e.goods?.length && e.node && H.trade.s.nodes[e.node])); // prettier-ignore
      if (!e || !fresh(H, p, `spill ${e.id}`)) return null;
      const from = H.people(e.node).length ? e.node : H.trade.node[e.node].of && H.people(H.trade.node[e.node].of).length ? H.trade.node[e.node].of : null, // prettier-ignore
        a = from && from !== n.id && H.one(H.people(from)),
        b = a && H.one(H.near(n).filter(id => id !== from && id !== n.id).flatMap(id => H.people(id))); // prettier-ignore
      if (!b) return null;
      const first = H.r() < 0.5,
        [x, y] = first ? [a, b] : [b, a];
      return { k: 1.8, key: `spill ${e.id}`, from: e.id, good: H.one(e.goods), home: from, right: first ? 'a' : 'b', a: x.id, b: y.id, q: x.id, other: x.name, second: y.name, an: x.node, bn: y.node }; // prettier-ignore
    },
    ways: {
      ask: { stays: true, can: h => !h.asked, much: (H, h, p) => 0.9 * p.care + 0.3, does: (H, h) => void (h.asked = true) }, // prettier-ignore
      first: { much: (H, h) => (h.asked ? (h.right === 'a' ? 2 : 0.1) : 0.5), does: (H, h, p) => gets(H, h, p, 'a') }, // prettier-ignore
      second: { much: (H, h) => (h.asked ? (h.right === 'b' ? 2 : 0.1) : 0.5), does: (H, h, p) => gets(H, h, p, 'b') }, // prettier-ignore
      halves: { much: (H, h) => (h.asked ? 0.2 : 0.7), does: (H, h, p) => gets(H, h, p, 'both') },
      take: { much: (H, h, p) => (H.hungry(p) || H.poor(p) ? 0.6 : 0.1) - 0.3 * p.care, does: (H, h, p) => gets(H, h, p, 'me') }, // prettier-ignore
    },
  },

  // Somebody comes along the road laughing. They were with those who were killed, and were let go.
  spared: {
    road: true,
    call: { runs: true },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['robbed', 'trader killed'], 20).filter(e => gang(H, e.by) && (e.dead > 0 || e.kind === 'trader killed'))), // prettier-ignore
        q = e && stranger(H, n);
      if (!q || !fresh(H, p, `spared ${e.id}`)) return null;
      const dead = e.names?.[0] ?? e.name ?? null;
      if (!dead || dead === q.name) return null;
      return { k: 1.3, key: `spared ${e.id}`, from: e.id, gang: e.by, boss: gang(H, e.by).boss, q: q.id, other: q.name, dead, home: [e.to, e.node].find(id => H.trade.s.nodes[id]) ?? q.node, sum: 4 + floor(H.r() * 5), ...(e.goods?.length && { good: H.one(e.goods) }) }; // prettier-ignore
    },
    ways: {
      ask: { stays: true, can: h => !h.asked, much: (H, h, p) => 0.4 + H.temper(p).open, does: (H, h) => void (h.asked = true) }, // prettier-ignore
      tell: {
        much: (H, h, p) => 0.3 + 0.5 * H.temper(p).bold,
        does(H, h, p) {
          writes(H, h, p, 'tell', { gang: h.gang, boss: h.boss, dead: h.dead });
          H.ends(h, 'told');
        },
      },
      feed: {
        can: (h, p) => p.bread >= 1,
        much: (H, h, p) => p.care,
        does(H, h, p) {
          p.bread -= 1;
          writes(H, h, p, 'feed', { dead: h.dead, boss: h.boss });
          H.ends(h, 'fed');
        },
      },
      // what is in the bag belongs to the dead
      home: {
        can: h => h.asked,
        much: (H, h, p) => p.care + 0.3,
        does(H, h, p) {
          const q = H.person(h.q);
          const n = q ? hands(H, q, h.sum, h.home) : 0;
          writes(H, h, p, 'home', { dead: h.dead, n, to: h.home });
          H.ends(h, 'given back');
        },
      },
      share: {
        can: h => h.asked,
        much: (H, h, p) => (H.poor(p) ? 0.8 : 0.2) - 0.3 * p.care,
        does(H, h, p) {
          const q = H.person(h.q);
          const n = q ? hands(H, q, ceil(h.sum / 2), p) : 0;
          writes(H, h, p, 'share', { dead: h.dead, n });
          H.ends(h, 'shared');
        },
      },
    },
  },

  // Two who have never done such a thing want to, tonight, and need a third to hold the rope.
  plan: {
    road: true,
    call: { waits: true, n: 2 },
    fits(H, p, n) {
      const { needs } = H.trade,
        q = stranger(H, n, q => H.poor(q) || H.hungry(q)),
        r = q && mate(H, q);
      if (!r || !fresh(H, p, `plan ${q.id}`)) return null;
      const l = [...H.near(n), n.id].filter(id => id !== q.node && H.people(id).length).flatMap(id => Object.keys(GOODS).filter(g => needs.count(id, g) >= 4).map(g => [id, g])); // prettier-ignore
      if (!l.length) return null;
      const [to, good] = H.by(l, ([id, g]) => needs.count(id, g));
      return { k: 1, key: `plan ${q.id}`, q: q.id, r: r.id, other: q.name, second: r.name, home: q.node, to, good, sum: 2 }; // prettier-ignore
    },
    ways: {
      // nothing is as good for a plan as having to say it aloud
      through: {
        much: (H, h, p) => 0.3 + 0.5 * p.care,
        does(H, h, p) {
          writes(H, h, p, 'through', { to: h.to, good: h.good });
          H.ends(h, 'given up');
        },
      },
      join: { much: (H, h, p) => (H.poor(p) ? 0.7 : 0.1) + 0.3 * H.temper(p).bold - 0.5 * p.care, does: (H, h) => void (h.left = 'tonight') }, // prettier-ignore
      warn: {
        much: (H, h, p) => 0.2 + (h.to === p.node ? 1.5 : 0),
        does(H, h, p) {
          const n = floor(H.trade.purses.gives(h.to, p, 3));
          writes(H, h, p, 'warn', { to: h.to, good: h.good, n });
          H.ends(h, 'warned');
        },
      },
      pass: { much: () => 0.5, does: (H, h) => void (h.left = 'tonight') },
    },
    goes(H, h, p) {
      const { needs } = H.trade,
        q = H.person(h.q),
        had = needs.count(h.to, h.good),
        e = q && !q.gone ? needs.befalls.moves(h.good, h.to, h.home, q, 'took', h.e) : false;
      if (!e) return H.ends(h, 'came to nothing');
      const woke = e.kind !== 'helped themselves',
        n = woke ? 0 : max(1, had - needs.count(h.to, h.good)),
        mine = h.did === 'join';
      if (mine && !woke) H.trade.purses.gives(h.home, p, h.sum); // a third of what it brings
      h.e = e.id;
      if (mine) writes(H, h, p, 'join', { to: h.to, good: h.good, n, ...(woke && { woke: true }) });
      H.ends(h, woke ? 'woken' : 'done');
    },
  },

  // Somebody lies by the road who was on the way home, and has a letter on them.
  letter: {
    road: true,
    call: { waits: true, n: 0, dead: true, thing: 'letter' },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['trader killed', 'never came back', 'killed', 'murdered'], 30, 2000).filter(e => typeof e.name === 'string' && e.to !== n.id && H.trade.s.nodes[e.to] && H.people(e.to).length)), // prettier-ignore
        q = e && H.one(H.people(e.to));
      if (!q || !fresh(H, p, `letter ${e.id}`)) return null;
      return { k: 1.2, key: `letter ${e.id}`, from: e.id, q: q.id, other: q.name, dead: e.name, to: e.to, home: e.to, sum: 2 + floor(5 * H.r()), says: floor(8 * H.r()), ...(gang(H, e.by) && { gang: e.by, boss: gang(H, e.by).boss }) }; // prettier-ignore
    },
    ways: {
      read: { stays: true, can: h => !h.asked, much: (H, h, p) => 0.3 + H.temper(p).open, does: (H, h) => void (h.asked = true) }, // prettier-ignore
      carry: {
        much: (H, h, p) => 0.4 + p.care,
        does(H, h, p) {
          if (you(h)) return void (h.left = 'carries');
          ROAD.letter.there(H, h, p);
        },
      },
      coin: {
        can: h => h.asked,
        much: (H, h, p) => (H.poor(p) ? 0.9 : 0.1) - 0.5 * p.care,
        does(H, h, p) {
          h.sum = H.trade.purses.gives(h.node, p, h.sum); // it was earned here
          writes(H, h, p, 'coin', { dead: h.dead, to: h.to, n: h.sum });
          H.ends(h, 'kept');
        },
      },
      leave: { much: () => 0.3, does: (H, h) => H.ends(h, 'passed') },
    },
    there(H, h, p) {
      h.sum = H.trade.purses.pay(h.node, h.to, h.sum);
      writes(H, h, p, 'carry', { dead: h.dead, to: h.to, n: h.sum, ...(h.gang && { gang: h.gang, boss: h.boss }) }); // prettier-ignore
      H.ends(h, 'brought');
    },
  },

  // Somebody asks the way to somebody. Why they want to know is another matter.
  seeker: {
    road: true,
    call: {},
    fits(H, p, n) {
      const l = [];
      for (const e of past(H, n, ['helped themselves'], 30)) {
        const w = H.person(e.by),
          q = H.person(e.mind) ?? H.one(H.people(e.node));
        if (w && q && !w.gone && !q.gone && w.id !== q.id && ![w.id, q.id].includes(p.id) && w.node !== e.node) l.push({ key: `seeker ${e.id}`, from: e.id, why: 'theft', q: q.id, other: q.name, home: q.node, target: w.id, name2: w.name, to: w.node, good: e.what, n: e.n, sum: max(2, e.n) }); // prettier-ignore
      }
      for (const e of past(H, n, ['never came back', 'trader killed'], 25)) {
        const q = H.trade.s.nodes[e.to] && e.to !== n.id && typeof e.name === 'string' && H.one(H.people(e.to)); // prettier-ignore
        if (q) l.push({ key: `seeker ${e.id}`, from: e.id, why: 'missing', q: q.id, other: q.name, home: q.node, name2: e.name, to: q.node, ...(gang(H, e.by) && { gang: e.by, boss: gang(H, e.by).boss }) }); // prettier-ignore
      }
      const o = H.one(l.filter(o => fresh(H, p, o.key)));
      return o ? { k: 1.2, ...o } : null;
    },
    ways: {
      tell: {
        much: (H, h, p) => 0.5 + 0.3 * H.temper(p).open,
        does(H, h, p) {
          const w = h.target && H.person(h.target),
            q = H.person(h.q),
            n = w && q ? hands(H, w, h.sum, q) : 0;
          writes(H, h, p, 'tell', { name2: h.name2, why2: h.why, to: h.to, n, ...(w && { them: w.id }) });
          H.ends(h, 'told');
        },
      },
      lie: {
        much: (H, h, p) => 0.2 + (h.why === 'missing' ? 0.5 * p.care : 0.2),
        does(H, h, p) {
          writes(H, h, p, 'lie', { name2: h.name2, why2: h.why, to: h.to });
          H.ends(h, 'lied to');
        },
      },
      pay: {
        can: (h, p) => h.why === 'theft' && p.coin >= h.sum,
        much: (H, h, p) => 0.5 * p.care,
        does(H, h, p) {
          const n = hands(H, p, h.sum, H.person(h.q));
          writes(H, h, p, 'pay', { name2: h.name2, to: h.to, n, them: h.target });
          H.ends(h, 'paid');
        },
      },
      warn: {
        can: h => h.why === 'theft',
        much: (H, h, p) => 0.15 + (h.to === p.node ? 0.8 : 0),
        does(H, h, p) {
          if (you(h)) return void (h.left = 'warns');
          ROAD.seeker.there(H, h, p);
        },
      },
      pass: { much: () => 0.3, does: (H, h) => H.ends(h, 'passed') },
    },
    // In time: what was taken goes back in the night, and nobody was ever there.
    there(H, h, p) {
      const { needs } = H.trade,
        n = min(h.n, floor(needs.count(h.to, h.good)));
      needs.put(h.to, h.good, -n);
      needs.put(h.home, h.good, n);
      writes(H, h, p, 'warn', { name2: h.name2, to: h.to, good: h.good, n, them: h.target });
      H.ends(h, 'warned');
    },
  },

  // Somebody has come after one from the last village, because of what one carries.
  after: {
    road: true,
    call: { runs: true },
    fits(H, p, n) {
      const book = p.id === 'you' ? H.mine : H.s,
        t = book.live.find(h => h.who === p.id && h.kind === 'found' && h.did === 'keep' && !h.over && h.of),
        q = t && stranger(H, n, q => q.coin >= 2);
      if (!q || !fresh(H, p, `after ${t.id}`)) return null;
      return { k: 3, key: `after ${t.id}`, t: t.id, what: t.what, from: t.from, dead: t.of, q: q.id, other: q.name, home: q.node, sum: floor(min(q.coin, 4 + 8 * H.r())) }; // prettier-ignore
    },
    ways: {
      ask: { stays: true, can: h => !h.asked, much: () => 0.7, does: (H, h) => void (h.asked = true) },
      sell: { much: (H, h, p) => 0.5 + 0.4 * +H.poor(p), does: (H, h, p) => parts(H, h, p, 'sell', hands(H, H.person(h.q) ?? { coin: 0 }, h.sum, p)) }, // prettier-ignore
      give: { much: (H, h, p) => (h.asked ? p.care : 0.1), does: (H, h, p) => parts(H, h, p, 'give', 0) }, // prettier-ignore
      refuse: { much: (H, h, p) => 0.2 + H.temper(p).bold, does: (H, h) => void (h.left = 'watched') },
    },
    // whoever wanted it that much comes for it, one of these nights
    goes(H, h, p) {
      const q = H.person(h.q);
      if (!q || q.gone || H.day - h.since > 6) return H.ends(h, 'let be');
      if (H.r() > 0.25 * (0.4 + H.temper(q).bold)) return;
      parts(H, h, p, 'refuse', 0);
    },
  },
};

// Who has the load now.
function gets(H, h, p, who) {
  const S = H.trade.s.nodes,
    n = 6,
    give = (id, k) => (S[id].stock[h.good] = (S[id].stock[h.good] ?? 0) + k);
  let coin = 0;
  if (who === 'both') (give(h.an, n / 2), give(h.bn, n / 2));
  else if (who === 'me') {
    if (h.good === 'food') p.bread += n / 2;
    else coin = H.trade.purses.gives(h.node, p, 4);
  } else give(who === 'a' ? h.an : h.bn, n);
  const won = who === 'a' ? [h.a, h.other] : [h.b, h.second],
    lost = who === 'a' ? [h.b, h.second] : [h.a, h.other];
  writes(H, h, p, who === 'both' ? 'halves' : who === 'me' ? 'take' : who === h.right ? 'right' : 'wrong', { good: h.good, of: won[1], mind: won[0], second: lost[1], them: lost[0], to: h.home, n: coin || n }); // prettier-ignore
  H.ends(h, who === 'me' ? 'taken' : 'said');
}
// The thing one carried is with somebody else.
function parts(H, h, p, how, n) {
  const book = you(h) ? H.mine : H.s,
    t = book.live.find(o => o.id === h.t && !o.over);
  if (!t) return H.ends(h, 'let be');
  writes(H, h, p, how, { thing: h.what, dead: h.dead, n });
  H.ends(t, how === 'refuse' ? 'stolen' : 'sold');
  H.ends(h, how === 'refuse' ? 'stolen' : 'sold');
}

// ---------------------------------------------------------------- what the others make of it (follows.js)
const felt = (T, who, o) => (who = who.filter(Boolean)).length && T.lives.happened({ who, ...o }),
  place = (T, id) => T.node[id]?.name;
export const AFTER = {
  // whoever goes alone hears of it, and those who keep the law have a name
  plea(T, e, n, N) {
    if (e.lies) {
      if (e.by !== 'you' && e.did === 'go') felt(T, [e.by], { thing: 'the one who begged', did: 'lied to them', wrong: 0.6, loss: 0.4, place: n.name }); // prettier-ignore
      if (e.did === 'pass') return;
      T.want(N.side, e.gang, e.did === 'won' ? 0.6 : 0.9, e.x, e.z, e.id);
      if (T.r('happens') < 0.3) felt(T, T.some(n.id, 2), { thing: 'somebody begging by the road', did: 'heard', danger: 0.3, place: n.name }); // prettier-ignore
    } else if (e.did === 'go') felt(T, [e.mind], { to: e.by, thing: 'the way home', did: 'was helped', living: 1, good: 0.7, relief: 0.6, place: n.name }); // prettier-ignore
    else felt(T, [e.mind], { to: e.by, thing: 'the road', did: 'was passed by', living: 1, wrong: 0.5, loss: 0.2, place: n.name }); // prettier-ignore
  },
  warned(T, e, n, N) {
    if (e.side && e.by === 'you') {
      if (e.did === 'pay' || e.did === 'came') T.caught(e.side);
      if (e.did === 'refuse' || e.did === 'won') T.want(e.side, 'you', e.did === 'won' ? 0.8 : 0.3, e.x, e.z, e.id); // prettier-ignore
      return;
    }
    const g = T.gang(e.gang);
    if (e.did === 'pay' && g) g.bold = min(1, (g.bold ?? 0.3) + 0.04); // it works, so they will do it again
    if (['tell', 'came', 'won'].includes(e.did) && g) T.want(N.side, e.gang, 0.7, e.x, e.z, e.id);
    if (e.did === 'came') felt(T, [e.by, ...T.some(n.id, 1)], { thing: `${e.boss}'s people`, did: 'were robbed by', danger: 0.5, loss: 0.5, place: n.name }); // prettier-ignore
  },
  oldfolk(T, e) {
    const good = e.did !== 'laugh';
    felt(T, [e.mind], { to: e.by, thing: 'the rolling pins', did: good ? 'was given something' : 'was laughed at', living: 1, ...(good ? { good: 0.5, relief: 0.5 } : { wrong: 0.4 }), place: place(T, e.to) }); // prettier-ignore
  },
  spill(T, e, n) {
    felt(T, [e.did === 'take' && e.mind, e.them], { to: e.by, thing: `the ${e.good} by the road`, did: 'was talked out of', living: 1, wrong: e.did === 'right' ? 0.1 : 0.45, place: n.name }); // prettier-ignore
    if (e.did === 'take' && e.by === 'you') T.want(T.s.nodes[e.to]?.side, 'you', 0.3, e.x, e.z, e.id);
  },
  // somebody has come back who can say where it was, and who
  spared(T, e, n, N) {
    if (e.did === 'tell') T.want(N.side, e.gang, 1, e.x, e.z, e.id);
    if (e.did === 'feed') felt(T, [e.mind], { to: e.by, thing: `what became of ${e.dead}`, did: 'was fed after', living: 1, good: 0.5, loss: 0.4, place: n.name }); // prettier-ignore
    if (e.did === 'home') felt(T, T.some(e.to, 2), { to: e.by, thing: `what ${e.dead} had on them`, did: 'was sent', living: 1, good: 0.5, loss: 0.2, place: place(T, e.to) }); // prettier-ignore
  },
  plan(T, e, n) {
    if (e.did === 'through') felt(T, [e.mind], { to: e.by, thing: 'the plan', did: 'was talked out of', living: 1, good: 0.4, relief: 0.4, place: n.name }); // prettier-ignore
    if (e.did === 'warn') felt(T, [e.mind], { to: e.by, thing: 'the plan', did: 'was given away', living: 1, wrong: 0.7, place: n.name }); // prettier-ignore
    if (e.did === 'join' && e.by === 'you' && T.r('happens') < 0.5) T.want(T.s.nodes[e.to].side, 'you', 0.5, e.x, e.z, e.id); // prettier-ignore
  },
  letter(T, e) {
    if (e.did !== 'carry') return;
    felt(T, [e.mind], { to: e.by, thing: `the letter from ${e.dead}`, did: 'was brought', living: 1, loss: 0.5, good: 0.5, place: place(T, e.to) }); // prettier-ignore
    const N = T.s.nodes[e.to];
    if (e.gang && T.gang(e.gang)) T.want(N.side, e.gang, 0.6, e.x, e.z, e.id);
  },
  // somebody has been found, or has been saved from it, or it comes out that they were sent the wrong way
  seeker(T, e, n) {
    const theft = e.why2 !== 'missing';
    if (e.did === 'tell' && theft) felt(T, [e.them], { to: e.by, thing: e.of, did: 'was sent to them', living: 1, wrong: 0.5, loss: e.n ? 0.3 : 0, place: place(T, e.to) }); // prettier-ignore
    if (e.did === 'tell' && !theft) felt(T, [e.mind], { to: e.by, thing: `what became of ${e.name2}`, did: 'was told', living: 1, loss: 0.7, good: 0.2, place: n.name }); // prettier-ignore
    if (e.did === 'lie' && T.r('happens') < 0.4) T.note('on the road', n, { node: n.id, what: 'seeker', did: 'came out', by: e.by, name: e.name, mind: e.mind, of: e.of, name2: e.name2, why2: e.why2, why: because(e.id), w: 1 }); // prettier-ignore
    if (e.did === 'came out') felt(T, [e.mind], { to: e.by, thing: e.name2, did: 'was lied to about', living: 1, wrong: theft ? 0.5 : 0.3, loss: theft ? 0 : 0.4, place: n.name }); // prettier-ignore
    if (e.did === 'pay' || e.did === 'warn') felt(T, [e.them], { to: e.by, thing: e.of, did: 'was saved from', living: 1, good: 0.6, relief: 0.6, place: place(T, e.to) }); // prettier-ignore
  },
  after(T, e, n) {
    if (e.did === 'refuse' && e.by !== 'you') felt(T, [e.by], { thing: e.of, did: 'was robbed by', wrong: 0.4, loss: 0.3, place: n.name }); // prettier-ignore
  },
};
export const AFTER_ROAD = { 'on the road': (T, e, n, N, S) => AFTER[e.what]?.(T, e, n, N, S) };

// for the others (wayside.js), and those there is only one of (specials.js)
export { coin, felt, food, hands, mate, named, past, place, stranger, writes, you };

// ---------------------------------------------------------------- how it is told
// me: 'you', or 'Alda of Oxlow'. at(id) names a place, good(g) goods, thing(t) something small.
const coin = n => (n ? `${n} in coin` : 'nothing at all');
export const TOLD = {
  plea: {
    go: (e, me) => (e.lies ? `${me} went up the hill with ${e.of}, who had begged for help, and there was nobody hurt there, only three more. They took ${coin(e.n)}` : `${e.of} begged for help by the road, and ${me} went along, and ${e.kin}, ${LAY[e.cause]}, was carried home`), // prettier-ignore
    won: (e, me) => `${me} went up the hill with ${e.of}, who had begged for help, and it was a trap, and those who had set it ran`, // prettier-ignore
    away: (e, me) => `${me} went up the hill with ${e.of}, who had begged for help, and it was a trap, and ${me} got away from it`, // prettier-ignore
    know: (e, me) => `${e.of} begged ${me} for help by the road, and could not say twice for whom, and was told so`, // prettier-ignore
    pass: (e, me) => `${e.of} begged for help by the road, and ${me} walked on`,
  },
  warned: {
    pay: (e, me, at) => `${me} paid ${coin(e.n)} to ${e.side ? at(e.side) : `${e.boss}’s people`}, who had come to say how many days there were`, // prettier-ignore
    refuse: (e, me, at) => `${me} told ${e.side ? `those whom ${at(e.side)} had sent` : `${e.boss}’s people`} that there would be no coin`, // prettier-ignore
    tell: (e, me) => `${me} was given three days to pay ${e.boss}, and told everybody`,
    came: (e, me, at) => `the days were over, and ${e.side ? `those whom ${at(e.side)} had sent` : `${e.boss}’s people`} came to ${me} and took ${coin(e.n)}`, // prettier-ignore
    won: (e, me, at) => `${e.side ? `those whom ${at(e.side)} had sent` : `${e.boss}’s people`} came for their coin, and ${me} sent them home without it`, // prettier-ignore
    'nobody came': (e, me) => `${me} waited for ${e.boss}’s people, who were to come for their coin, and there are none of them any more`, // prettier-ignore
  },
  oldfolk: {
    pay: (e, me, at) => `three old people from ${at(e.to)} with rolling pins robbed ${me} of ${coin(e.n)}, and said thank you`, // prettier-ignore
    feed: (e, me, at) =>
      `three old people from ${at(e.to)} tried to rob ${me} on the road, and were given bread`,
    laugh: (e, me, at) => `${me} laughed at three old people from ${at(e.to)} with rolling pins, and was hit with all three`, // prettier-ignore
    court: (e, me, at) => `${me} told them in ${at(e.at ?? e.to)} that the old people of ${at(e.to)} go robbing because there is nothing to eat${e.n ? ', and a cart was sent' : ', and it was written down'}`, // prettier-ignore
  },
  spill: {
    right: (e, me, at, good) =>
      `${me} gave the ${good} that lay spilled by the road to ${e.of}, whose it was`,
    wrong: (e, me, at, good) => `${me} gave the ${good} that lay spilled by the road to ${e.of}, and it was ${at(e.to)}’s all along`, // prettier-ignore
    halves: (e, me, at, good) => `${e.of} and ${e.second} fought over the ${good} spilled by the road, and ${me} made them halve it`, // prettier-ignore
    take: (e, me, at, good) => `${e.of} and ${e.second} fought over the ${good} spilled by the road, and ${me} went off with it`, // prettier-ignore
  },
  spared: {
    tell: (e, me) => `${e.of} was there when ${e.dead} was killed, and was let go, and ${me} saw to it that it was written down where ${e.boss} is`, // prettier-ignore
    feed: (e, me) => `${e.of} came along the road laughing, and had seen ${e.dead} killed, and ${me} sat down beside them with some bread`, // prettier-ignore
    home: (e, me, at) => `${e.of} had what was ${e.dead}’s in a bag, and ${me} had it sent to ${at(e.to)}`,
    share: (e, me) => `${e.of} had what was ${e.dead}’s in a bag, and ${me} said nothing for half of it`,
  },
  plan: {
    through: (e, me, at, good) => `${e.of} was going to rob ${at(e.to)} of its ${good}, and ${me} asked how, and that was the end of it`, // prettier-ignore
    join: (e, me, at, good) => (e.woke ? `${me} held the rope for ${e.of} in ${at(e.to)}, and something woke the whole place` : `${me} held the rope for ${e.of}, and ${at(e.to)} has fewer ${good} than it had`), // prettier-ignore
    warn: (e, me, at, good) => `${me} told them in ${at(e.to)} who would be coming for the ${good}`,
  },
  letter: {
    carry: (e, me, at) => `${me} found ${e.dead} by the road, and took the letter to ${at(e.to)}`,
    coin: (e, me, at) => `${me} found ${e.dead} by the road, and a letter with ${coin(e.n)} in it, and in ${at(e.to)} nobody knows of either`, // prettier-ignore
  },
  seeker: {
    tell: (e, me, at) => e.why2 === 'missing' ? `${e.of} asked on every road after ${e.name2}, and ${me} said what had happened` : `${e.of} was looking for ${e.name2}, and ${me} said which door in ${at(e.to)}${e.n ? `, and ${coin(e.n)} went back` : ''}`, // prettier-ignore
    lie: (e, me) => e.why2 === 'missing' ? `${e.of} asked on every road after ${e.name2}, and ${me} said that they had been seen, and were well` : `${e.of} was looking for ${e.name2}, and ${me} sent them the wrong way`, // prettier-ignore
    'came out': (e, me) => e.why2 === 'missing' ? `${e.of} knows now that ${e.name2} will not come, and that ${me} knew it` : `${e.of} walked two days the wrong way after ${e.name2}, and knows who sent them`, // prettier-ignore
    pay: (e, me) => `${me} paid ${coin(e.n)} for what ${e.name2} had taken, and ${e.of} went home`,
    warn: (e, me, at) => `${me} got to ${at(e.to)} first and told ${e.name2} who was coming, and what had been taken was back by the morning`, // prettier-ignore
  },
  after: {
    sell: (e, me, at, good, thing) => `${e.of} ran after ${me} for ${thing(e.thing)} that had been ${e.dead}’s, and paid ${coin(e.n)}`, // prettier-ignore
    give: (e, me, at, good, thing) => `${e.of} ran after ${me} for ${thing(e.thing)} that had been ${e.dead}’s, and was given it`, // prettier-ignore
    refuse: (e, me, at, good, thing) => `${e.of} wanted ${thing(e.thing)} that ${me} had, and came back for it at night`, // prettier-ignore
  },
};
const LOAD = { food: 'food', wood: 'wood', iron: 'iron', wares: 'wares' };
export const toldOf = (e, me, at, thing) => {
  const s = TOLD[e.what]?.[e.did]?.(e, me, at, GOODS[e.good]?.many ?? LOAD[e.good], thing) ?? null;
  return s && me === 'I'
    ? s.replace(/(?<=\b(begged|robbed|to|after|for|that|was|with) )I\b(?! had| knew)/g, 'me')
    : s;
};
