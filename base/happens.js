// Small happenings: something that comes to one person, for no great reason, and that they do something about. A goose takes to them. They find a ring that
// was somebody's. A stranger is certain that they are a cousin. Nobody's story is written here: a kind of happening says when it can come to somebody (fits),
// from what is true about them and the place today, what they may do about it (ways), and what goes on from there day by day (goes). Who it is, which animal,
// whose ring, which good, which stranger, all are looked up in the world, and what the others make of it is a line in follows.js.
//
// It comes to everybody by the same rules, whoever plays among them. Somebody of a place makes up their own mind after some days, by what they are like;
// whoever comes by before that may say what they would do. The one who is playing chooses for themselves, or lets it go by.
// Nobody has the same kind twice. Most of what comes is in no list: the kind `odd` puts together what is in the world with what can be the matter (oddly.js).
//
// Kept in trade.s.happens: { next, live: [happening], had: { person: { kind: day } }, nick: { person: word }, luck: { person: -1 to 1 }, grows: { place: { good: a day } },
//   pets: { place: [{ id, kind }] } }, the last cats and dogs that came to somebody there.
// The traveller's own are kept in the ledger's store instead (mine), for they are no part of the world until something is done about them.
//   a happening: { id, kind, who, name, node, day, by: the day they make up their mind, did: which way, since, over: the day it ended, how, e: its last deed, ... }
import { YEAR } from './world.js';
import { draw, hash } from './random.js';
import { because } from './ledger.js';
import { GOODS, SMALL } from './everyday.js';
import { WAYS as DOINGS } from './tales.js';
import { odd } from './oddly.js';
import { AFTER_ROAD, ROAD } from './encounters.js';
import './wayside.js'; // puts more of them there
import { GIFTS } from './kept.js';
import { SPECIAL } from './specials.js'; // and so does this
import './waymade.js'; // and this, which makes them out of what has happened

const { floor, max, min, round } = Math,
  OFTEN = 0.02, // a day, at a place with people one could ask
  ROADS = 0.014, // the same, for somebody of it who is out on the road (encounters.js)
  ONCE = 0.05, // a day, in the whole land, until each of those there is only one of has been (specials.js)
  LIVE = 40, // at one time, in the whole land
  KEEPS = 5, // days one that is over is still kept
  AGO = 220, // days back that something lost can come from
  cap = s => s[0].toUpperCase() + s.slice(1),
  clamp = (v, a = 0, b = 1) => max(a, min(b, v));

// What may take to somebody. eats: food a day; wakes: how likely it is to wake the house when somebody comes at night; brings: how often it comes with
// something; meat, coin: what it is worth to a hungry house, or on a market; wood: only where there is a wood; young: only while there are young ones;
// grows: days until it is no longer small; dread: how much the neighbours mind it, once it is grown; rare: how seldom it is this one.
export const CREATURES = {
  goose: { one: 'a goose', eats: 0.05, wakes: 0.75, meat: 2, coin: 3 },
  crow: { one: 'a crow', eats: 0.02, wakes: 0.15, brings: 0.06, wood: true, dread: 0.15 },
  cat: { one: 'a cat', eats: 0.02, brings: 0.02, coin: 1 },
  pig: { one: 'a piglet', eats: 0.1, wakes: 0.2, meat: 5, coin: 5, grows: 40 },
  goat: { one: 'a kid', eats: 0.05, meat: 3, coin: 4, grows: 40 },
  wolf: { one: 'a wolf cub', eats: 0.25, wakes: 0.9, coin: 8, wood: true, young: [0.17, 0.5], grows: 24, dread: 1, rare: 0.4 }, // prettier-ignore
};
// What somebody may come across that was somebody's, by where it turns up.
export const THINGS = {
  ring: { one: 'a ring', in: 'fish', coin: 5 },
  boot: { one: 'one very fine boot', in: 'ditch', coin: 2 },
  buckle: { one: 'a silver buckle', in: 'field', coin: 4 },
  knife: { one: 'a knife with a name on it', in: 'ditch', coin: 3 },
  glove: { one: 'one embroidered glove', in: 'hedge', coin: 1 },
  key: { one: 'a large key', in: 'well', coin: 0 },
  tooth: { one: 'a gold tooth', in: 'field', coin: 6 },
  stone: { one: 'a lucky stone', in: 'ditch', coin: 1 },
};
// Deeds in which somebody loses what they have on them, and those of them that somebody would hang for.
const LOST = ['robbed', 'killed', 'trader killed', 'murdered', 'waylaid', 'stripped', 'killed at an inn', 'died of wounds', 'pit death', 'never came back'], // prettier-ignore
  CRIME = new Set([
    'robbed',
    'killed',
    'trader killed',
    'murdered',
    'waylaid',
    'stripped',
    'killed at an inn',
  ]);
// How a thing somebody once said goes, from what it was in what they lived through. x is what it was about, and that is what changes on the way.
export const SAYINGS = {
  danger: x => `Never turn your back on ${x}.`,
  loss: x => `Nobody counts ${x} until it is gone.`,
  wrong: x => `Whoever trusts ${x} has not met ${x}.`,
  good: x => `There is always room for ${x}.`,
  wonder: x => `Whoever has seen ${x} need not hurry.`,
  lack: x => `A day without ${x} is still a day.`,
};
const many = g => GOODS[g].many,
  plant = g => GOODS[g].bed?.days ?? GOODS[g].tree; // days until it bears, or nothing where it does not grow

// ---------------------------------------------------------------- the kinds
// fits(H, p, n) => null, or { k: how much there is to be said for it, ... what it is about }
// ways: { way: { much(H, h, p) => how much somebody like p leans to it, does(H, h, p) } }    goes(H, h, p): one more day after that
export const KINDS = {
  // an animal has taken to somebody, and will not go
  fond: {
    fits(H, p, n) {
      const { land } = H.trade,
        year = (H.day % YEAR) / YEAR,
        l = Object.entries(CREATURES).filter(([, c]) => (!c.wood || (n.kind !== 'city' && land.woods(n) > 0.3)) && (!c.young || (year > c.young[0] && year < c.young[1]))); // prettier-ignore
      const [what] = H.by(l, ([, c]) => c.rare ?? 1);
      return { k: 1.6, what };
    },
    ways: {
      keep: {
        much: (H, h, p) => 0.3 + p.care + 0.3 * H.temper(p).open - 0.3 * +H.hungry(p),
        does(H, h, p) {
          h.bond = 0.3;
          H.tells(h, 'befriended', p, { w: h.what === 'wolf' ? 2 : 1 });
        },
      },
      shoo: { much: (H, h, p) => 0.5 - 0.3 * p.care, does: (H, h) => H.ends(h, 'shooed') },
      eat: {
        can: h => CREATURES[h.what].meat > 0,
        much: (H, h, p) => (H.hungry(p) ? 1.4 : 0.1) - 0.5 * p.care,
        does(H, h, p) {
          p.bread += CREATURES[h.what].meat * 2;
          H.tells(h, 'ate it', p, { w: 0 });
          H.ends(h, 'eaten');
        },
      },
      sell: {
        can: h => CREATURES[h.what].coin > 0,
        much: (H, h, p) => (H.poor(p) ? 0.7 : 0.15) + (h.what === 'wolf' ? 0.25 : 0),
        does(H, h, p) {
          H.pays(h, p, CREATURES[h.what].coin);
          H.ends(h, 'sold');
        },
      },
    },
    goes(H, h, p) {
      const c = CREATURES[h.what];
      if (p.bread > 0.5) {
        // the traveller's bag is counted in whole portions
        p.bread -= h.who !== 'you' ? c.eats : +(H.r() < c.eats);
        h.bond = min(1, h.bond + 0.03);
      } else h.bond -= 0.08;
      if (h.bond <= 0) return H.ends(h, 'left');
      // hungry enough, and it is only an animal
      if (c.meat && p.bread < 0.3 && H.r() < 0.1 * (1.2 - p.care)) return KINDS.fond.ways.eat.does(H, h, p);
      if (c.brings && h.bond > 0.5 && H.r() < c.brings) return H.brings(h, p);
      const age = H.day - h.day;
      if (!h.nick && h.bond > 0.8 && H.r() < 0.05) H.calls(h, p, h.what);
      // no longer small: what is a wolf cannot be told every night that it is not
      if (c.dread && age > (c.grows ?? 20) && H.r() < 0.05 * c.dread) {
        const l = H.others(p);
        if (l.length) {
          const q = H.one(l);
          H.tells(h, h.what === 'wolf' ? 'lost to the wolf' : 'ill luck', p, {
            of: q.name,
            mind: q.id,
            w: 1,
          });
        }
      }
      if (age > 4 * YEAR) H.ends(h, 'old');
    },
  },
  // something turns up that was somebody's: out of what has really been lost near here
  found: {
    fits(H, p, n) {
      const e = H.lost(n);
      if (!e) return null;
      const what = H.one(Object.keys(THINGS).filter(t => t !== 'stone' && (THINGS[t].in !== 'fish' || H.trade.needs.count(n.id, 'fish') > 1))); // prettier-ignore
      return { k: 1.2, what, of: e.name, from: e.id };
    },
    ways: {
      keep: { much: (H, h, p) => 0.7 - 0.4 * p.care },
      sell: {
        much: (H, h, p) => (H.poor(p) ? 0.9 : 0.25),
        does(H, h, p) {
          H.pays(h, p, THINGS[h.what].coin);
          H.ends(h, 'sold');
          // whoever has bought it has it now, and all that comes with it
          const q = H.one(H.others(p, 1));
          if (q && THINGS[h.what].coin) H.begin(q, 'found', { what: h.what, of: h.of, from: h.from, bought: true }); // prettier-ignore
        },
      },
      ask: { much: (H, h, p) => 0.2 + 0.7 * p.care },
    },
    goes(H, h, p) {
      const e = H.trade.ledger?.get(h.from),
        { kept } = H.trade;
      // whoever keeps it has one thing more than the others, and it was somebody's
      if (h.did === 'keep' && h.kept === undefined && h.what !== 'stone') h.kept = kept.add({ what: h.what, of: { id: e?.soul ?? h.owner, name: h.of }, to: p, how: h.bought ? 'sold' : 'found', e: h.e ?? e?.id }).id; // prettier-ignore
      if (H.day - h.since > 40 || (!e && !h.owner)) return H.ends(h, 'kept');
      if (H.r() > (h.did === 'ask' ? 0.14 : 0.02)) return;
      if (h.did === 'keep') {
        // somebody knows it again, and thinks what anybody would
        H.tells(h, 'known by it', p, { of: h.of, mind: p.id, to: h.node, w: 1, also: e?.id });
        return H.ends(h, 'known');
      }
      const o = h.owner && H.person(h.owner);
      if (o && !o.gone) {
        delete H.s.luck[o.id];
        const k = H.tells(h, 'got it back', p, { of: o.name, mind: o.id, w: 0 });
        if (h.kept !== undefined) kept.goes(h.kept, o, 'brought back', k?.id);
      } else if (e && CRIME.has(e.kind))
        H.tells(h, 'came to light', p, { of: h.of, crime: e.kind, ...(e.by && { did: e.by }), w: 2, also: e.id }); // prettier-ignore
      else H.tells(h, 'given to their own', p, { of: h.of, w: 1, also: e?.id });
      H.ends(h, 'given');
    },
  },
  // somebody knows that it was not the one everybody says it was (evidence.js), and whoever comes by may have a word in it. For whoever plays: one of them tells it
  wrong: {
    fits(H, p, n) {
      const E = H.trade.evidence,
        l = E.matters.filter(M => M.state !== 'cleared' && (p.id === 'you' ? M.node === n.id && !M.knows.you : E.may(p.id, M))), // prettier-ignore
        M = H.one(l),
        tells = M && p.id === 'you' ? H.one(Object.keys(M.knows).filter(id => E.may(id, M) && H.person(id)?.node === n.id)) : null; // prettier-ignore
      if (!M || (p.id === 'you' && !tells)) return null;
      const k = M.knows[tells ?? p.id];
      return { k: 3, key: `wrong ${M.id}`, matter: M.id, about: M.kind, of: M.of.name, them: k.of, thinks: k.of === null ? null : k.name, how: k.how, there: M.node, ...(tells && { q: tells, other: H.person(tells).name }) }; // prettier-ignore
    },
    ways: {
      say: { much: (H, h, p) => 0.2 + 0.4 * p.care + 0.3 * H.temper(p).bold, does: (H, h, p) => H.trade.evidence.does(h, p, 'say') }, // prettier-ignore
      face: {
        can: h => !!h.thinks,
        much: (H, h, p) => 0.5 * H.temper(p).bold,
        does: (H, h, p) => H.trade.evidence.does(h, p, 'face'),
      },
      leave: { much: (H, h, p) => 0.8 - 0.5 * p.care, does: (H, h, p) => H.trade.evidence.does(h, p, 'leave') }, // prettier-ignore
    },
  },
  // a stranger is certain that this is the one of theirs who went away
  cousin: {
    fits(H, p, n) {
      const { trade } = H,
        l = H.near(n);
      if (!l.length) return null;
      const node = H.one(l),
        q = H.one(H.people(node)),
        went = trade.residents.road.filter(m => m.from === node).flatMap(m => m.folk.map(f => f.name));
      return q && q.id !== p.id ? { k: went.length ? 1.4 : 0.7, q: q.id, other: q.name, home: node, lost: H.one(went) ?? trade.name('happens', [q.name]) } : null; // prettier-ignore
    },
    ways: {
      correct: { much: (H, h, p) => 0.4 + 0.5 * p.care, does: (H, h) => H.ends(h, 'corrected') },
      play: {
        much: (H, h, p) => 0.3 + 0.5 * H.temper(p).bold + 0.4 * +H.hungry(p) - 0.3 * p.care,
        does(H, h, p) {
          p.bread += 3; // a bed, and supper
          H.tells(h, 'taken for kin', p, { of: h.other, lost: h.lost, to: h.home, w: 0 });
        },
      },
    },
    goes(H, h, p) {
      const q = H.person(h.q);
      if (!q || q.gone) {
        const n = min(9, H.trade.purses.of(h.home) / 6);
        if (n >= 1) {
          H.pays({ node: h.home }, p, n);
          H.tells(h, 'left it to them', p, { of: h.other, lost: h.lost, n: round(n), w: 1 });
        }
        return H.ends(h, 'inherited');
      }
      const back = H.trade.residents.road.some(m => m.folk.some(f => f.name === h.lost));
      if (H.r() < (back ? 0.03 : 0.012)) {
        H.tells(h, 'found out', p, { of: h.other, mind: h.q, lost: h.lost, to: h.home, w: 1 });
        return H.ends(h, 'found out');
      }
      if (H.day - h.since > 70) H.ends(h, 'kin'); // nobody remembers any more that it was not so
    },
  },
  // a child does everything they do
  copied: {
    fits(H, p, n) {
      const l = H.trade.residents.young(n.id).filter(c => !H.s.live.some(h => h.child === c.id)),
        c = l.length ? H.one(l) : n.kind === 'town' && !p.real ? { name: H.trade.name('happens', [p.name]) } : null; // prettier-ignore
      return c ? { k: 1, child: c.id ?? null, other: c.name } : null;
    },
    ways: {
      teach: { much: (H, h, p) => 0.3 + 0.7 * p.care },
      ignore: { much: () => 0.4 },
      send: { much: (H, h, p) => 0.6 - 0.5 * p.care, does: (H, h) => H.ends(h, 'sent home') },
    },
    // whatever it is that they really do, not what they say
    goes(H, h, p) {
      const does = H.habit(p.id);
      h.saw = does;
      if (h.child && h.did === 'teach' && does === 'works') H.trade.lives.learns(h.child, p.post ?? 'the land', 0.006); // prettier-ignore
      if (H.day - h.since < 20 || H.r() > (h.did === 'teach' ? 0.08 : 0.04)) return;
      const c = (h.child && H.person(h.child)) || {
        id: h.child ?? '~child' + h.id,
        name: h.other,
        care: p.care,
      };
      const e = H.tells(h, 'grew like them', p, { of: h.other, what: does, w: does === 'works' ? 0 : 1 }),
        { befalls } = H.trade.needs,
        k = H.one(H.near(H.trade.node[h.node]));
      if (k && does === 'takes') {
        const g = SMALL.find(g => GOODS[g].food && H.trade.needs.count(k, g) > 3);
        if (g) befalls.moves(g, k, h.node, c, 'took', e?.id);
      } else if (k && does === 'gives') {
        const g = SMALL.find(g => GOODS[g].food && H.trade.needs.count(h.node, g) > 4);
        if (g) befalls.moves(g, h.node, k, c, 'gave', e?.id);
      }
      H.ends(h, does);
    },
  },
  // they have said something, about what they have lived through, and it is said again
  saying: {
    fits(H, p, n) {
      const m = H.trade.lives.own(p.id).filter(m => typeof m.thing === 'string' && m.thing.length < 28 && !/[:#]|^[a-z]+\d+$/.test(m.thing) && m.thing !== p.name), // prettier-ignore
        [form, about] = m.length
          ? H.weight(H.one(m))
          : ['lack', many(H.one(SMALL.filter(g => H.trade.needs.price(n.id, g) >= GOODS[g].coin)) ?? 'eggs')];
      return { k: 0.8 + 0.6 * H.temper(p).open, form, about };
    },
    ways: {
      claim: { much: (H, h, p) => 0.3 + 0.6 * H.temper(p).bold, does: (H, h, p) => H.says(h, p) },
      deny: {
        much: (H, h, p) => 0.7 - 0.5 * H.temper(p).bold,
        does(H, h, p) {
          h.quiet = true; // it goes round all the same, and nobody knows whose it is
          H.says(h, p);
        },
      },
    },
    // from place to place, and whoever tells it on has not listened to the end
    goes(H, h, p) {
      const at = Object.keys(h.at),
        from = H.one(at),
        to = H.one(H.near(H.trade.node[from]).filter(id => !(id in h.at)));
      if (H.day - h.since > 60 || at.length > 7) return H.ends(h, 'said');
      if (!to || H.r() > 0.16) return;
      const wrong = H.r() < 0.4,
        now = wrong ? H.mishears(h.at[from]) : h.at[from],
        S = Object.entries(H.trade.set.sides).find(([, s]) => s.seat === to);
      h.at[to] = now;
      // it has reached somebody who thinks that everything is about them
      if (S && now !== h.about && H.r() < 0.5)
        H.tells(h, 'saying at court', p, { say: SAYINGS[h.form](now), to, side: S[0], ...(!h.quiet && { mind: p.id }), w: 1 }); // prettier-ignore
    },
  },
  // they cannot stop thinking about something to eat that there is none of here
  craving: {
    fits(H, p, n) {
      const { needs } = H.trade,
        l = Object.keys(GOODS).filter(g => GOODS[g].food && (SMALL.includes(g) ? needs.full(n.id, g) < 0.25 : GOODS[g].bed)); // prettier-ignore
      return l.length ? { k: 1, what: H.one(l) } : null;
    },
    ways: {
      ask: {
        can: h => SMALL.includes(h.what),
        much: (H, h, p) => (p.coin > 6 ? 0.8 : 0.1),
        does(H, h, p) {
          const { needs } = H.trade,
            a = needs.raise(h.node, 'want', 9, { good: h.what, n: 1, pay: max(3, round(3 * GOODS[h.what].coin)), why: 0, craves: h.id }, p); // prettier-ignore
          if (a) h.ask = a.id;
        },
      },
      steal: {
        can: h => SMALL.includes(h.what),
        much: (H, h, p) => 0.7 - 0.9 * p.care + 0.4 * +H.poor(p),
        does(H, h, p) {
          const { needs } = H.trade,
            k = H.near(H.trade.node[h.node]).find(id => needs.count(id, h.what) > 2);
          if (k) h.e = needs.befalls.moves(h.what, k, h.node, p, 'took', h.e)?.id ?? h.e;
          H.ends(h, k ? 'stolen' : 'went without');
        },
      },
      plant: {
        can: h => SMALL.includes(h.what) && !!plant(h.what),
        much: (H, h, p) => 0.9 * (0.4 + p.care),
        does: (H, h, p) => H.tells(h, 'planted', p, { good: h.what, w: 0 }),
      },
      forget: { much: () => 0.35, does: (H, h) => H.ends(h, 'forgotten') },
    },
    goes(H, h, p) {
      if (h.did !== 'plant') return H.day - h.since > 10 && H.ends(h, 'over');
      if (H.day - h.since < plant(h.what)) return;
      if (H.day % YEAR > 0.75 * YEAR) return; // nothing comes up in winter
      // from now on there are some here
      const G = (H.s.grows[h.node] ??= {});
      G[h.what] = round(((G[h.what] ?? 0) + 1.5 / GOODS[h.what].coin) * 100) / 100;
      H.tells(h, 'first crop', p, { good: h.what, w: 1 });
      H.calls(h, p, GOODS[h.what].one.replace(/^an? (\w+ of )?/, ''));
      H.ends(h, 'grown');
    },
  },
  // a place they have never been to, night after night
  dream: {
    fits(H, p, n) {
      const l = H.trade.set.nodes.filter(o => o.kind !== 'farm' && Math.hypot(o.x - n.x, o.z - n.z) > 1500);
      return l.length ? { k: 0.7 + 0.6 * H.temper(p).broods, to: H.one(l).id } : null;
    },
    ways: {
      go: {
        can: (h, p) => h.who === 'you' || (p.free ?? true),
        much: (H, h, p) => 0.15 + 0.5 * H.temper(p).bold,
        does(H, h, p) {
          H.tells(h, 'set out for it', p, { to: h.to, w: 1 });
          if (h.who === 'you') return;
          const { road } = H.trade.residents,
            had = road.length;
          p.gone = 'a dream';
          if (road.length > had) road.at(-1).to = h.to;
          H.ends(h, 'gone');
        },
      },
      tell: {
        much: (H, h, p) => 0.3 + 0.5 * H.temper(p).open,
        does(H, h, p) {
          H.tells(h, 'told a dream', p, { to: h.to, w: 1 });
          H.ends(h, 'told');
        },
      },
      forget: { much: () => 0.4, does: (H, h) => H.ends(h, 'forgotten') },
    },
    goes: (H, h) => H.day - h.since > 60 && H.ends(h, 'never got there'),
  },
  // something from a pedlar's pack that brings luck
  charm: {
    fits(H, p, n) {
      const r = H.trade.pedlars?.list.find(r => r.at === n.id && ['pedlar', 'quack', 'prophet'].includes(r.kind)); // prettier-ignore
      return r ? { k: 2.5, what: 'stone', other: r.name } : null;
    },
    ways: {
      carry: {
        much: (H, h, p) => 0.5 + 0.4 * H.temper(p).broods,
        does(H, h, p) {
          H.s.luck[p.id] = 0.1;
          h.luck = 0.1;
        },
      },
      throw: { much: (H, h, p) => 0.5 - 0.3 * H.temper(p).broods, does: (H, h) => H.ends(h, 'thrown away') },
    },
    // Whatever happens to them from now on is the stone's doing.
    goes(H, h, p) {
      const l = H.trade.lives.own(p.id).filter(m => m.day >= H.day - 1);
      for (const m of l) h.luck = clamp(h.luck + 0.25 * ((m.good ?? 0) + (m.relief ?? 0)) - 0.15 * ((m.loss ?? 0) + (m.hurt ?? 0)), -1, 1); // prettier-ignore
      h.luck = round(clamp(h.luck + 0.01, -1, 1) * 100) / 100;
      H.s.luck[p.id] = h.luck;
      if (h.luck <= 0) {
        delete H.s.luck[p.id];
        return H.ends(h, 'thrown away');
      }
      if (H.day - h.since > 10 && H.r() < 0.012) {
        H.s.luck[p.id] = -0.6 * h.luck; // it was the stone that was brave
        const e = H.tells(h, 'lost their luck', p, { w: 0 }),
          q = H.one(H.others(p, 1));
        H.trade.lives.happened({
          who: [p.id],
          thing: 'the lucky stone',
          did: 'lost',
          loss: 0.4,
          danger: 0.3,
        });
        if (q) H.begin(q, 'found', { what: 'stone', of: p.name, owner: p.id, from: e?.id });
        H.ends(h, 'lost');
      }
    },
  },
  // for once something they make has turned out as it never did before
  fine: {
    fits(H, p, n) {
      if (p.id === 'you') return null; // who makes nothing of the kind
      const l = SMALL.filter(g => GOODS[g].food && H.trade.needs.full(n.id, g) > 0.9);
      return l.length ? { k: 0.9, what: H.one(l) } : null;
    },
    ways: {
      share: {
        much: (H, h, p) => 0.2 + 0.7 * p.care,
        does(H, h, p) {
          H.tells(h, 'the best of it', p, { good: h.what, way: 'shared', w: 1 });
          H.trade.lives.happened({ who: H.others(p, 3).map(q => q.id), thing: many(h.what), did: 'was given', good: 0.35 }); // prettier-ignore
          H.ends(h, 'shared');
        },
      },
      sell: {
        much: (H, h, p) => 0.3 + 0.4 * +H.poor(p),
        does(H, h, p) {
          H.pays(h, p, 3 * GOODS[h.what].coin);
          H.tells(h, 'the best of it', p, { good: h.what, way: 'sold', w: 1 });
          H.ends(h, 'sold');
        },
      },
      secret: {
        much: (H, h, p) => 0.5 - 0.3 * p.care,
        does(H, h, p) {
          const q = H.one(H.others(p));
          if (q) H.tells(h, 'would not say how', p, { good: h.what, of: q.name, mind: q.id, w: 1 });
          H.ends(h, 'kept');
        },
      },
    },
  },
  // two neighbours want to know whose is bigger, and it has to be said by somebody
  judge: {
    fits(H, p, n) {
      const [a, b] = H.some(H.others(p), 2),
        l = Object.keys(GOODS).filter(g => GOODS[g].food && GOODS[g].bed);
      return b ? { k: 0.9, a: a.id, b: b.id, one: a.name, other: b.name, what: H.one(l) } : null;
    },
    ways: {
      first: { much: () => 0.5, does: (H, h, p) => H.judged(h, p, 'a') },
      second: { much: () => 0.5, does: (H, h, p) => H.judged(h, p, 'b') },
      paid: { much: (H, h, p) => 0.3 + 0.3 * +H.poor(p) - 0.5 * p.care, does: (H, h, p) => H.judged(h, p, 'a', 3) }, // prettier-ignore
      refuse: { much: (H, h, p) => 0.2 + 0.4 * p.care, does: (H, h) => H.ends(h, 'refused') },
    },
    // and the next year they come again, if they still can
    goes(H, h, p) {
      if (H.day - h.since < YEAR) return;
      if (![h.a, h.b].every(id => H.lives(id)) || h.times > 2) return H.ends(h, 'custom');
      delete h.did;
      h.by = H.day + 2;
    },
  },
  // something small on the step in the morning, and nobody there
  gift: {
    fits(H, p, n) {
      const q = H.one(H.near(n).flatMap(id => H.people(id)).filter(q => H.temper(q).open < 0.4)); // prettier-ignore
      return q ? { k: 0.8, q: q.id, other: q.name, home: q.node, n: 1 } : null;
    },
    ways: {
      answer: { much: (H, h, p) => 0.4 + 0.5 * p.care },
      return: { much: () => 0.25, does: (H, h) => H.ends(h, 'returned') },
      leave: { much: () => 0.4, does: (H, h) => H.ends(h, 'left lying') },
    },
    goes(H, h, p) {
      const q = H.person(h.q);
      if (!q || q.gone) {
        if (h.n > 3) H.tells(h, 'no more on the step', p, { of: h.other, n: h.n, w: 1 });
        return H.ends(h, 'stopped');
      }
      if (H.r() > 0.09) return;
      h.n++;
      // the only thing they have ever said to each other
      if (h.n === 4) {
        const what = H.one(Object.keys(GIFTS).filter(k => k !== 'sword')),
          e = H.tells(h, 'gifts on the step', p, { of: h.other, to: h.home, n: h.n, what, w: 1 });
        // one of them is not eaten, and stands on the shelf from now on
        h.kept = H.trade.kept.add({ what, of: q, to: p, how: 'given', dear: 1, e: e?.id }).id;
      }
      if (h.n > 3 && H.hungry(p) && q.bread > 2) ((q.bread -= 1), (p.bread += 1));
      if (h.n > 3 && H.hungry(q) && p.bread > 2) ((p.bread -= 1), (q.bread += 1));
      if (h.n > 20) H.ends(h, 'friends');
    },
  },
  // a full room, a silence, and everybody looks at them
  smell: {
    fits(H, p, n) {
      const q = H.one(H.others(p));
      return q && H.trade.s.nodes[n.id].folk > 12 ? { k: 0.7, q: q.id, other: q.name } : null;
    },
    ways: {
      own: {
        much: (H, h, p) => 0.2 + 0.5 * H.temper(p).bold,
        does(H, h, p) {
          H.trade.lives.happened({ who: H.others(p, 3).map(q => q.id), thing: p.name, did: 'laughed', living: 1, good: 0.3 }); // prettier-ignore
          H.calls(h, p, 'whiff');
          H.ends(h, 'laughed at');
        },
      },
      dog: { much: () => 0.5, does: (H, h) => H.ends(h, 'the dog') },
      other: {
        much: (H, h, p) => 0.5 - 0.5 * p.care,
        does(H, h, p) {
          H.tells(h, 'said it was them', p, { of: h.other, mind: h.q, w: 0 });
          H.ends(h, 'blamed');
        },
      },
      take: {
        // it was somebody else, and they know who
        much: (H, h, p) => 0.5 * p.care,
        does(H, h, p) {
          H.trade.lives.happened({ who: [p.id], to: h.q, thing: 'the smell', did: 'took the blame', living: 1, good: 0.6 }); // prettier-ignore
          H.calls(h, p, 'whiff');
          H.ends(h, 'owed');
        },
      },
    },
  },
  // mice in what somebody has put by. A cat is the end of it; traps are not, and to leave it is to feed them
  mice: {
    fits(H, p, n) {
      const { residents } = H.trade;
      if (p.id === 'you' || residents.own(n.id) || p.bread < 1) return null; // the two villages have mice of their own (lives/pests.js)
      return { k: H.day % YEAR < YEAR / 2 ? 0.9 : 0.4, what: n.kind !== 'farm' && H.r() < 0.4 ? 'rats' : 'mice', n: 6 }; // prettier-ignore
    },
    ways: {
      cat: {
        much: (H, h, p) => 0.35 + 0.4 * p.care,
        does: (H, h, p) => H.tells(h, 'got a cat', p, { w: 0 }),
      },
      traps: { much: () => 0.45 },
      leave: { much: (H, h, p) => 0.4 - 0.3 * H.temper(p).bold },
    },
    goes(H, h, p) {
      p.bread -= min(p.bread, 0.012 * h.n);
      if (h.did !== 'cat') {
        h.n = h.did === 'traps' ? max(3, h.n - 1) : min(16, h.n + 0.5);
        if (H.day - h.since < 14) return;
        // in the end it is a cat after all
        h.late = h.did;
        h.did = 'cat';
        h.since = H.day;
        return void H.tells(h, 'got a cat', p, { w: 0 });
      }
      if (H.day - h.since < 2 || (h.n -= 2) > 0) return;
      H.pet(h, 'cat');
      H.tells(h, 'rid of the mice', p, { w: 1 });
      H.ends(h, h.late ? 'rid at last' : 'rid of them');
    },
  },
  // a child of theirs, or whoever they live with, would like a cat or a dog, and says so every day
  begs: {
    fits(H, p, n) {
      const { residents } = H.trade;
      if (p.id === 'you' || residents.own(n.id)) return null;
      const same = q => q.id !== p.id && p.house != null && q.house === p.house,
        kids = residents.young(n.id).filter(same),
        l = [...kids, ...residents.kin(p.id).filter(q => same(q) && !kids.some(c => c.id === q.id))],
        q = l.length ? H.one(l) : n.kind === 'town' && !p.real ? { name: H.trade.name('happens', [p.name]) } : null; // prettier-ignore
      if (!q) return null;
      const mice = H.r() < 0.4 ? (H.r() < 0.5 ? 'mice' : 'rats') : null;
      return { k: 0.9, q: q.id ?? null, other: q.name, child: !q.id || kids.includes(q), mice, what: mice || H.r() < 0.5 ? 'cat' : 'dog', n: 1 }; // prettier-ignore
    },
    ways: {
      yes: {
        much: (H, h, p) => 0.2 + 0.6 * p.care + 0.3 * +!!h.mice - 0.3 * +H.hungry(p),
        does(H, h, p) {
          H.pet(h, h.what);
          H.tells(h, 'let them have it', p, {
            of: h.other,
            mind: h.q,
            ...(h.mice && { mice: h.mice }),
            w: 0,
          });
          if (h.q) H.trade.lives.happened({ who: [h.q], to: p.id, thing: `the ${h.what}`, did: 'was given', good: 0.5 }); // prettier-ignore
          H.ends(h, 'has it');
        },
      },
      later: { much: () => 0.35 },
      no: { much: (H, h, p) => 0.6 - 0.3 * p.care },
    },
    goes(H, h, p) {
      if (H.day - h.since < (h.did === 'later' ? 12 : 3)) return;
      // said too often to be forgotten
      if (h.did === 'later') {
        if (H.r() < 0.6) return KINDS.begs.ways.yes.does(H, h, p);
        return H.ends(h, 'forgotten');
      }
      if (++h.n <= 4) {
        h.since = H.day;
        if (H.r() < 0.1 + 0.3 * p.care) KINDS.begs.ways.yes.does(H, h, p);
        return;
      }
      if (h.child && H.r() < 0.5) {
        H.pet(h, h.what);
        H.tells(h, 'came home with it', p, { of: h.other, mind: h.q, ...(h.mice && { mice: h.mice }), w: 1 });
        return H.ends(h, 'has it after all');
      }
      H.ends(h, 'asked no more');
    },
  },
};

// and all those that nobody has thought of
KINDS.odd = odd(CREATURES, THINGS);
Object.assign(KINDS, ROAD); // what one meets on the road

export class Happens {
  constructor(trade) {
    this.trade = trade;
    trade.needs.from('happens', n => this.s.grows[n.id]); // what somebody has planted here
  }
  get s() {
    return (this.trade.s.happens ??= { next: 1, live: [], had: {}, nick: {}, luck: {}, grows: {} });
  }
  // The traveller's own: no part of the world until something is done about one.
  get mine() {
    if (!this.trade.ledger) return null; // a world with no book, and nobody in it who plays
    return (this.trade.ledger.s.happens ??= { next: 1, live: [], had: {}, last: 0 });
  }
  get day() {
    return floor(this.trade.day);
  }
  r() {
    return this.own ? draw(this.mine, 'happens') : this.trade.r('happens');
  }
  one(l) {
    return l[floor(this.r() * l.length)];
  }
  some(l, k) {
    const m = [...l],
      out = [];
    while (m.length && out.length < k) out.push(...m.splice(floor(this.r() * m.length), 1));
    return out;
  }
  // One of them, by how much there is to be said for each.
  by(l, much) {
    const w = l.map(o => max(0, much(o)));
    let v = this.r() * w.reduce((a, b) => a + b, 0);
    return l.find((_, i) => (v -= w[i]) < 0) ?? l[0];
  }
  // ---- people
  // Whoever was made up for a place (folk.js) is nobody any more once it is known who really lives there.
  person(id) {
    const { needs, residents } = this.trade,
      p = needs.people.person(id);
    return p && id[0] === '~' && residents.at(p.node)?.length ? undefined : p;
  }
  lives(id) {
    const p = this.person(id);
    return !!p && !p.gone;
  }
  people(node) {
    return this.trade.needs.people.at(node);
  }
  near(n) {
    return (this.trade.needs.near?.[n.id] ?? []).filter(id => this.people(id).length);
  }
  others(p, k) {
    const l = this.people(p.node).filter(
      q => q.id !== p.id && !q.gone && (p.house == null || q.house !== p.house),
    );
    return k ? this.some(l, k) : l;
  }
  temper(p) {
    return this.trade.lives.temper(p.id);
  }
  hungry(p) {
    return this.trade.needs.people.hungry(p) > 0.5;
  }
  poor(p) {
    return this.trade.needs.people.poor(p) > 0.6;
  }
  // The one it has come to. The traveller belongs nowhere: they are where it found them.
  whose(h) {
    const p = this.person(h.who) ?? (h.who === 'you' ? this.trade.residents.person('you') : null);
    if (!p || p.gone) return null;
    if (h.who !== 'you') return p;
    return {
      id: 'you',
      name: 'you',
      node: h.node,
      house: null,
      care: 0.5,
      post: null,
      get coin() {
        return p.coin;
      },
      set coin(v) {
        p.coin = v;
      },
      get bread() {
        return p.bread;
      },
      set bread(v) {
        p.bread = v;
      },
    };
  }
  // What somebody does, as whoever watches them sees it: what their deeds were lately, or else their work.
  habit(id) {
    const n = {};
    for (const e of this.trade.ledger?.deeds({ by: id, since: this.day - 60 }, 20) ?? []) {
      const k = e.kind === 'helped themselves' ? 'takes' : e.kind === 'gave away' ? 'gives' : Object.keys(DOINGS).find(k => DOINGS[k].includes(e.kind)); // prettier-ignore
      if (k) n[k] = (n[k] ?? 0) + 1;
    }
    return Object.keys(n).sort((a, b) => n[b] - n[a])[0] ?? 'works';
  }
  // Somebody who has lost what they had on them near here, not so long ago.
  lost(n) {
    return this.one((this.trade.ledger?.deeds({ kind: LOST, since: this.day - AGO, x: n.x, z: n.z, r: 1600 }, 12) ?? []).filter(e => typeof e.name === 'string')); // prettier-ignore
  }
  weight(m) {
    const [form] = this.by(Object.keys(SAYINGS).map(k => [k, m[k] ?? 0]), o => o[1]); // prettier-ignore
    return [m[form] ? form : 'good', m.thing];
  }
  // What it was about, half heard: something else that is on somebody's mind, which is mostly food.
  mishears(was) {
    return this.one(SMALL.map(many).filter(m => m !== was));
  }

  // ---------------------------------------------------------------- it comes to somebody
  dawn() {
    const { s, day, trade } = this;
    for (const h of [...s.live]) this.#day(h);
    s.live = s.live.filter(h => !h.over || day - h.over < KEEPS);
    if (this.mine?.live.length) {
      this.own = true;
      for (const h of [...this.mine.live]) this.#day(h);
      this.mine.live = this.mine.live.filter(h => !h.over || day - h.over < KEEPS);
      this.own = false;
    }
    if (day % 24 === 0) for (const id in s.had) if (!this.lives(id)) (delete s.had[id], delete s.nick[id], delete s.luck[id]); // prettier-ignore
    for (const n of trade.set.nodes) {
      if (s.live.length >= LIVE || trade.s.nodes[n.id].folk < 2) continue;
      for (const [often, road] of [[OFTEN, false], [ROADS, true]]) {
        if (this.r() > often) continue;
        const p = this.one(this.people(n.id));
        if (p) this.comes(p, n, null, road);
      } // prettier-ignore
    }
    if (Object.keys(s.once ?? {}).length < Object.keys(SPECIAL).length && this.r() < ONCE) {
      const n = this.one(trade.set.nodes.filter(n => trade.s.nodes[n.id].folk > 1)),
        p = n && this.one(this.people(n.id));
      if (p) this.comes(p, n, null, true, true);
    }
  }
  // Something comes to p, whatever fits them best today and has never come to them. Gives the happening, or null.
  // only: that kind. road: what one meets out there (encounters.js), or what comes to one at home.
  // once: one of those that come only once to anybody (specials.js).
  comes(p, n, only, road = !!KINDS[only]?.road, once = !!KINDS[only]?.special) {
    const book = p.id === 'you' ? this.mine : this.s,
      had = book.had[p.id] ?? {};
    if (this.busy(p, road)) return null;
    const l = [];
    for (const [kind, K] of Object.entries(KINDS)) {
      if (!K.road !== !road || !K.special !== !once || (kind in had && !K.many) || (only && kind !== only))
        continue;
      if (road && kind in (book.once ?? {})) continue;
      const o = K.fits(this, p, n);
      // and not to somebody else a second time out of the same thing: there is one dog
      if (o && !(once && [this.s, this.mine].some(s => s?.once?.[kind] === o.key))) l.push([kind, o]);
    }
    if (!l.length) return null;
    const [kind, { k: _, ...o }] = this.by(l, ([, o]) => o.k);
    return this.begin(p, kind, o, n.id);
  }
  // Somebody has one thing on their mind at a time. Whoever plays may have an old goose behind them and still be asked something new.
  // What comes along the road does not wait for that.
  busy(p, road = false) {
    return p.id === 'you'
      ? this.mine.live.some(h => !h.over && !h.did && !KINDS[h.kind].road === !road)
      : this.s.live.some(h => h.who === p.id && !h.over);
  }
  has(p, key) {
    return key in ((p.id === 'you' ? this.mine : this.s).had[p.id] ?? {});
  }
  // The same to whoever plays, who is near n. kind: only that.
  yours(n, only, road, once) {
    this.own = true;
    const p = this.whose({ who: 'you', node: n.id }),
      h = p && this.comes(p, n, only, road, once);
    this.own = false;
    if (h) this.mine[KINDS[h.kind].road ? 'road' : 'last'] = this.day;
    return h;
  }
  begin(p, kind, o, node = p.node) {
    const book = p.id === 'you' ? this.mine : this.s,
      had = (book.had[p.id] ??= {});
    if ((o.key ?? kind) in had || this.busy(p, !!KINDS[kind].road)) return null;
    had[o.key ?? kind] = this.day;
    // to whoever plays none of them comes a second time, and those there is only one of to nobody else
    if (KINDS[kind].special || (KINDS[kind].road && !KINDS[kind].many && p.id === 'you'))
      (book.once ??= {})[kind] = o.key;
    const h = { id: book.next++, kind, who: p.id, name: p.name, node, day: this.day, by: this.day + 2 + floor(4 * this.r()), ...o }; // prettier-ignore
    if (h.from) h.e = h.from;
    book.live.push(h);
    return h;
  }
  // The ways that are open to them: ['keep', 'eat', ...]
  ways(h) {
    const p = this.whose(h);
    if (!p || h.did || h.over) return [];
    return Object.entries(KINDS[h.kind].ways).filter(([, w]) => !w.can || w.can(h, p)).map(([k]) => k); // prettier-ignore
  }
  // This is what they do about it. told: 'you', where it was the traveller's advice.
  choose(h, way, told) {
    const p = this.whose(h),
      w = KINDS[h.kind].ways[way];
    if (!p || !w || h.did || h.over) return null;
    this.own = h.who === 'you';
    if (w.stays) {
      w.does(this, h, p); // it has only become clearer
      if (h.did && told) h.told = told; // or that was the last of several answers
      this.own = false;
      return h;
    }
    h.did = way;
    h.since = this.day;
    if (told) h.told = told;
    w.does?.(this, h, p);
    if (!KINDS[h.kind].goes && !h.over && !h.left) this.ends(h, way);
    this.own = false;
    return h;
  }
  #day(h) {
    if (h.over) return;
    const p = this.whose(h);
    if (!p) return this.ends(h, 'gone');
    if (h.did) return KINDS[h.kind].goes?.(this, h, p);
    if (this.day < h.by) return;
    if (h.who === 'you') return this.day > h.by + 3 && this.ends(h, 'passed'); // it has gone by
    const l = this.ways(h);
    this.choose(
      h,
      this.by(l, k => KINDS[h.kind].ways[k].much?.(this, h, p) ?? 0.3),
    );
  }
  ends(h, how) {
    h.over = this.day;
    h.how = how;
    // whoever said what to do is remembered for how it turned out
    if (
      h.told &&
      h.who !== 'you' &&
      [
        'eaten',
        'found out',
        'known',
        'inherited',
        'grown',
        'given',
        'friends',
        'shared',
        'owed',
        'brought home',
        'robbed',
        'stolen',
        'given up',
        'nobody came',
        'rid of them',
        'has it',
      ].includes(how)
    ) {
      const ill = ['found out', 'known', 'robbed', 'stolen'].includes(how);
      this.trade.lives.happened({ who: ['you'], to: h.who, thing: 'the advice', did: 'advised', living: 1, ...(ill ? { wrong: 0.4 } : { good: 0.4 }) }); // prettier-ignore
    }
    this.onEnd?.(h);
  }

  // ---------------------------------------------------------------- what the ways share
  // It is written down, and names the last thing that was written of this happening.
  tells(h, kind, p, { also, ...o } = {}) {
    const n = this.trade.node[h.node],
      e = this.trade.note(kind, n, { node: h.node, by: p.id, name: p.name, ...(h.what && { what: h.what }), ...o, why: because(h.e, also) }); // prettier-ignore
    if (e) h.e = e.id;
    return e;
  }
  pays({ node }, p, n) {
    this.trade.purses.gives(node, p, n);
  }
  // From now on there is one more cat or dog in that place. Whoever draws the place fetches it from here (hinterland/js/keeping.js).
  pet(h, kind) {
    const l = ((this.s.pets ??= {})[h.node] ??= []);
    l.push({ id: h.id, kind });
    if (l.length > 3) l.shift();
  }
  // A name that sticks: the word before their own.
  calls(h, p, word) {
    const { nick } = this.s;
    h.nick = true;
    if (nick[p.id]) return;
    nick[p.id] = word;
    this.tells(h, 'nicknamed', p, { called: `${cap(word)} ${p.id === 'you' ? 'Friend' : p.name}`, w: 1 });
  }
  called(id) {
    const p = this.person(id),
      w = this.s.nick[id];
    return p && w ? `${cap(w)} ${p.name}` : (p?.name ?? null);
  }
  // It comes with something in its beak or its mouth: a coin, or what somebody lost.
  brings(h, p) {
    const n = this.trade.node[h.node],
      e = this.lost(n);
    h.brought = (h.brought ?? 0) + 1;
    h.gift = this.day;
    if (h.who === 'you' || !e || this.r() < 0.5) return this.pays(h, p, 1);
    const k = this.begin.bind(this);
    // they have their hands full with the animal, so somebody of the house finds it
    const q = this.one(this.others(p, 1));
    if (q)
      k(q, 'found', { what: this.one(['ring', 'buckle', 'tooth']), of: e.name, from: e.id, brought: h.what });
  }
  // Somebody comes in the night to a place where an animal has a friend. Gives the deed, if it woke the house, and then nothing is taken.
  wakes(node, thief, what) {
    for (const h of this.s.live) {
      const pet =
        h.kind === 'odd' ? h.left === 'has' && h.m.k : h.kind === 'fond' && h.did === 'keep' && h.what;
      if (!CREATURES[pet] || h.over || h.node !== node) continue;
      const p = this.whose(h);
      if (!p || p.id === thief.id || this.r() > (CREATURES[pet].wakes ?? 0)) continue;
      const e = this.tells(h, 'raised the alarm', p, {
        what: pet,
        of: thief.name,
        mind: thief.id,
        good: what,
        w: 1,
      });
      if (!h.nick) this.calls(h, p, pet);
      return e;
    }
    return null;
  }
  says(h, p) {
    h.at = { [h.node]: h.about };
    this.tells(h, 'saying', p, { say: SAYINGS[h.form](h.about), ...(h.quiet && { name: undefined, by: undefined }), w: 1 }); // prettier-ignore
  }
  judged(h, p, k, paid = 0) {
    const [won, lost] = k === 'a' ? [h.a, h.b] : [h.b, h.a],
      [W, L] = k === 'a' ? [h.one, h.other] : [h.other, h.one];
    if (paid) this.pays(h, p, paid);
    h.times = (h.times ?? 0) + 1;
    this.tells(h, 'said whose', p, { of: W, other: L, good: h.what, won, mind: lost, ...(paid && { paid }), n: h.times, w: 1 }); // prettier-ignore
  }
  // The neighbours want it gone. Whoever has it lets it go, or goes with it.
  driven(e) {
    const h = this.s.live.find(h => h.who === e.by && h.kind === 'fond' && h.did === 'keep' && !h.over),
      p = h && this.whose(h);
    if (!p) return;
    const leaves = h.what === 'wolf' && (p.free ?? true) && 0.3 + h.bond * 0.6 > this.r() + 0.4 * p.care;
    this.tells(h, leaves ? 'went with the wolf' : 'let it go', p, { w: leaves ? 2 : 1 });
    if (leaves) {
      const { bands } = this.trade;
      // a fire of their own, or, where there is no room for one, the road
      if (!p.real || !bands?.hermits.room) p.gone = 'the wolf';
      else {
        const m = bands.fetches(p, 'followed');
        if (!bands.alone(m, 'followed', h.e && { id: h.e })) bands.back(m);
      }
    }
    this.ends(h, leaves ? 'wild' : 'let go');
  }
}

// ---------------------------------------------------------------- what the others make of it (follows.js)
export const AFTER = {
  ...AFTER_ROAD,
  'lost to the wolf'(T, e, n) {
    T.lives.happened({
      who: [e.mind],
      thing: `${e.name}'s wolf`,
      did: 'feared',
      danger: 0.4,
      loss: 0.3,
      place: n.name,
    });
    if (T.r('happens') < 0.4) T.happens.driven(e);
  },
  'ill luck'(T, e) {
    if (T.r('happens') < 0.3) T.happens.driven(e);
  },
  // the one who was caught at it remembers whose animal it was
  'raised the alarm': (T, e, n) => T.lives.happened({ who: [e.mind], thing: `${e.name}'s ${e.what}`, did: 'ran from', danger: 0.3, wrong: 0.1, place: n.name }), // prettier-ignore
  // it was somebody they knew, and now it is known who
  'came to light'(T, e, n, N, S) {
    if (S) S.fear = clamp((S.fear ?? 0) + 0.02);
    T.lives.happened({ who: T.some(n.id, 3), thing: `what was found of ${e.of}`, did: 'heard', loss: 0.2, wrong: 0.3, place: n.name }); // prettier-ignore
    if (e.did && (T.gang(e.did) || e.did === 'you')) T.want(N.side, e.did, 1.2, e.x, e.z, e.id);
  },
  // it is on their finger, so it must have been them
  'known by it'(T, e, n, N) {
    if (e.by === 'you') T.want(N.side, 'you', 0.8, e.x, e.z, e.id);
    T.lives.happened({ who: T.some(n.id, 3), thing: e.name, did: 'suspected', living: 1, wrong: 0.4, place: n.name }); // prettier-ignore
  },
  'found out': (T, e, n) => T.lives.happened({ who: [e.by], to: e.mind, thing: 'the lie', did: 'lied to', living: 1, wrong: 0.6, place: n.name }), // prettier-ignore
  // the next place wants some of that too, and somebody here cannot sleep for it
  'the best of it'(T, e, n) {
    const H = T.happens,
      p = H.one(H.near(n).flatMap(id => H.people(id)));
    if (p && T.r('happens') < 0.5) H.begin(p, 'craving', { what: e.good, e: e.id });
    else envies(T, e, H.one(H.others({ id: e.by, node: e.node })));
  },
  'would not say how': (T, e) => envies(T, e, T.happens.person(e.mind)),
  // one of them is content, and the other has a year to think about it
  'said whose'(T, e, n) {
    T.lives.happened({ who: [e.won], thing: `the biggest of the ${many(e.good)}`, did: 'won', good: 0.4, place: n.name }); // prettier-ignore
    T.lives.happened({ who: [e.by], to: e.mind, thing: 'the judging', did: 'judged', living: 1, wrong: e.paid ? 0.5 : 0.25, place: n.name }); // prettier-ignore
    if (T.r('happens') < 0.3) envies(T, { ...e, by: e.won, name: e.of }, T.happens.person(e.mind));
  },
  // whoever hears it dreams it too, now and then
  'told a dream'(T, e) {
    const H = T.happens;
    if (T.r('happens') > 0.35) return;
    const q = H.one(H.others({ id: e.by, node: e.node }));
    if (q) H.begin(q, 'dream', { to: e.to, e: e.id });
  },
  'saying at court'(T, e, n, N, S) {
    if (S) S.uproar = clamp(S.uproar + 0.01);
    if (e.mind === 'you') T.want(e.side, 'you', 0.4, e.x, e.z, e.id);
    else if (e.mind) T.lives.happened({ who: [e.mind], thing: 'what they said', did: 'was asked about', danger: 0.35 }); // prettier-ignore
  },
  'said it was them': (T, e, n) => T.lives.happened({ who: [e.by], to: e.mind, thing: 'the smell', did: 'blamed', living: 1, wrong: 0.3, place: n.name }), // prettier-ignore
  'no more on the step': (T, e, n) => T.lives.happened({ who: [e.by], thing: 'the empty step', did: 'missed', loss: 0.4, place: n.name }), // prettier-ignore
};
// Somebody cannot bear that the other has it, and says so to whoever walks by (needs.js 'spite').
function envies(T, e, p) {
  if (!p || p.gone || !T.needs || e.by === 'you') return;
  T.needs.raise(e.node, 'spite', 8, { quarrel: floor(4 * hash(e.id, 1, 3301)), deed: 'salt', pay: 6 + floor(6 * hash(e.id, 2, 3301)), foe: e.name, foeId: e.by, e: e.id, over: e.good }, p); // prettier-ignore
}
