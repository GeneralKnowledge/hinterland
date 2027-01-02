// Who really lives where, for everything in the trade of the map that deals with "somebody from there" (base/residents.js): the people of the two villages
// (village.js), the families of the homesteads (homesteads/life.js), in each city those of the street whose people are somebody (street/rules.js),
// and the thousand, each of whom is somebody as soon as it matters (thousand.js).
import { company } from './pubfolk.js';
import { PENCE, YEAR } from './street/rules.js';
import { CROPS } from 'base/garden.js';
import { draw } from 'base/random.js';
import { KEPT } from 'base/memory.js';
import { TOWN, FARM } from './village.js';
import { followings } from './faiths.js';

const OWN = ['wood:' + TOWN, 'wood:' + FARM]; // the two villages (village.js)
export const BODY = 3000; // street/street.js: a body in the city has the number of its person and this

export function residents(g, trade) {
  const R = trade.residents,
    { village } = g,
    // whoever is wronged by the traveller remembers it as they do everything else
    hurt = (id, k) =>
      trade.lives.happened({ who: ['you'], to: id, thing: 'the accusation', did: 'accused', living: 1, wrong: Math.min(1, 2 * k) }); // prettier-ignore
  if (village?.resident)
    R.add('village', {
      self: id => village.self(id),
      takes: (node, q) => village.takes(node, q),
      feels: (p, q) => village.feels(p, q),
      felt: (kind, p, q, v) => village.felt(kind, p, q, v),
      work: (id, past, again) => village.work(id, past, again),
      own: true, // they hide things, steal and are found out by themselves (lives/)
      at: node => village.residents(node),
      of: id => village.resident(id),
      // one of them as things stand, without waking a village nobody has been near (false: nobody known)
      any: (node, u) => village.known(node)?.[Math.floor(u * village.known(node).length)] ?? (OWN.includes(node) ? false : null), // prettier-ignore
      tie: (p, q) => Math.max(0, village.L.feel(p, q)),
      age: id => village.L.age(id),
      pay: (id, n) => village.into(id, 'coin', n),
      feed: (id, n) => village.into(id, 'bread', n),
      free: id => village.L.mayGo(id),
      tied: id => (q => !!q && village.L.home(q) === village.L.home(id))(village.L.kin.wed(id)),
      goes: (id, why, how) => village.goes(id, why, how),
      // as they have said it this morning, and from tomorrow on
      ails: node => (OWN.includes(node) ? (trade.s.sick?.[node]?.n ?? 0) : null),
      catches: node => OWN.includes(node) && !!trade.s.sick?.[node] && (trade.s.sick[node].brought = true),
      hurt,
    });
  // and what some of them believe, where it has a name by now (base/sworn.js)
  if (village?.resident && trade.sworn)
    trade.sworn.also = () => village.L ? followings(village, { [village.L.at.town]: OWN[0], [village.L.at.village]: OWN[1] }) : []; // prettier-ignore
  // whose land the two villages are on, and who belongs to that house (lives/lords.js), for base/belongs.js
  if (village?.resident)
    trade.belongs.add('village', {
      of(id) {
        const L = /^p\d+$/.test(id) && village.L,
          o = L && L.b.is(id) && L.lords.bound(id) && L.lords.of(id),
          node = o && OWN[L.b.place(id) === L.at.town ? 0 : 1],
          side = o && trade.s.nodes[node].side,
          h = o && trade.courts[side]?.c.houses[o.house];
        return h ? { id: o.house, side, name: `the house of ${o.name}`, node, word: o.word, faith: o.faith, hue: o.hue, price: Math.ceil(L.lords.price(L.home(id)) / Math.min(2, L.b.members(L.home(id)).length)), pay: n => (h.coin += n) } : null; // prettier-ignore
      },
    });
  if (g.countryfolk) R.add('towns', g.countryfolk.residents);
  for (const c of g.cities ?? []) c.pit?.tells(trade.works[c.name]?.pit);
  // the court has to know the households before its first day, for some of them may belong to somebody (base/bound.js)
  for (const c of g.cities ?? []) void c.thousand?.bonds;
  // who comes into the tavern without a coin, and with something under their coat
  for (const c of g.cities ?? []) {
    const W = trade.works[c.name];
    if (W && c.thousand) company(W.tavern, c.thousand);
  }
  // Whoever is playing, for those who have lost something and wonder (base/cases.js). They live nowhere in particular.
  R.add('you', {
    at: () => null,
    of: id => (id === 'you' ? { name: 'you', node: null, house: null, coin: g.st.bag.coin ?? 0, bread: g.st.bag.food ?? 0 } : null), // prettier-ignore
    pay: (id, n) => (g.st.bag.coin = Math.max(0, (g.st.bag.coin ?? 0) + Math.round(n))),
    feed: (id, n) => (g.st.bag.food = Math.max(0, (g.st.bag.food ?? 0) + n)),
  });
  const farms = () => g.farms?.life;
  // the houses of the farms, by who is head of the family; and every thing in the two villages, whose book says itself who has it next (base/owns.js)
  trade.owns?.add('house', { keeps: true, renamed() {}, gives() {}, all: () => Object.entries(farms()?.s?.at ?? {}).flatMap(([node, A]) => A.homes.filter(h => h.folk.length).map(h => [`${node}/${h.i}`, 'farm:' + h.folk[0].id])) }); // prettier-ignore
  if (village?.owned)
    trade.owns?.add('thing', { keeps: true, renamed() {}, gives() {}, all: () => village.owned() });
  // and every shop, whoever works there, in the cities, on their two full streets and in the villages (shops.js, street/apprentices.js, lives/learning.js)
  trade.owns?.add('shop', {
    keeps: true,
    renamed() {},
    gives() {},
    all: () => [
      ...(g.cities ?? []).flatMap(c => [
        ...(c.thousand?.shops.owned() ?? []),
        ...(c.street?.street?.houses ?? [])
          .filter(h => c.street.street.teaches(h))
          .map(h => [`${c.name}/${h.id}`, `${c.name}:${BODY + c.street.street.head(h).id}`]),
      ]),
      ...Object.entries(village?.L?.learning.s?.shops ?? {}).map(([h, o]) => [`wood/${h}`, o.p]),
    ],
  });
  if (trade.driven) trade.driven.herds = node => farms()?.herds(node) ?? [];
  R.add('homesteads', {
    at: node => farms()?.grown?.(node) ?? null,
    of(id) {
      const o = /^farm:\d+$/.test(id) && farms()?.somebody(+id.slice(5));
      if (!o) return null;
      const { p, h, node } = o;
      return {
        name: `${p.name} ${h.line}`,
        hues: p.hues,
        node,
        house: `${node}/${h.i}`,
        coin: h.coin,
        bread: fed(h) / h.folk.length,
      };
    },
    pay(id, n) {
      const o = farms().somebody(+id.slice(5));
      if (o) o.h.coin = Math.max(0, o.h.coin + n);
    },
    free: id => farms().mayGo(+id.slice(5)),
    age: id => {
      const o = farms().somebody(+id.slice(5));
      return o ? farms().age(o.p) : undefined;
    },
    self: id => (/^farm:\d+$/.test(id) ? farms()?.self(+id.slice(5)) : null),
    // where others have moved in under what was their roof
    house: (id, { own }) => {
      const h =
        own?.i !== undefined &&
        farms().s.at[farms().somebody(+id.slice(5))?.node]?.homes.find(h => h.i === own.i);
      return h && h.line !== own.line && h.folk[0]
        ? { of: h.folk[0].name, by: 'farm:' + h.folk[0].id }
        : null;
    },
    kin: id =>
      farms()
        .somebody(+id.slice(5))
        ?.h.folk.map(p => 'farm:' + p.id) ?? [],
    takes(node, q) {
      const id =
        /^(farm:\d+)?$/.test(q.was ?? '') && trade.node[node]?.kind === 'farm' && farms()?.takes(node, q);
      if (id) trade.s.nodes[node].folk += 1;
      return id || null;
    },
    houses: node => farms()?.houses(node) ?? null,
    clears: node => farms().clears(node),
    goes(id, why, how) {
      if (why !== 'dead') {
        const o = farms().somebody(+id.slice(5)),
          N = o && trade.s.nodes[o.node];
        if (!o) return;
        N.folk = Math.max(0, N.folk - 1);
        return farms().goes(+id.slice(5), KEPT.has(why) ? null : why);
      }
      const o = why === 'dead' && farms().somebody(+id.slice(5)),
        N = o && trade.s.nodes[o.node];
      if (!o) return;
      N.folk = Math.max(0, N.folk - 1);
      trade.annals?.died(id, how);
      farms().killed(farms().site[o.node], o.p.id, how);
    },
    hurt,
  });
  // Those before the gates of a city are nobody's business inside, so nothing is looked for among them; but whoever asks about one of them by name is told.
  const gate = id => trade.gates[String(id).split(':')[1]];
  R.add('gates', {
    at: () => null,
    of(id) {
      const G = /^gate:/.test(id) && gate(id),
        o = G && G.find(id);
      return o
        ? {
            name: o.p.name,
            hues: o.p.hues,
            node: G.id,
            house: `gate:${o.h.id}`,
            coin: o.h.coin,
            bread: Math.max(0, 3 - o.h.thin),
          }
        : null;
    },
    self(id) {
      const G = /^gate:/.test(id) && gate(id),
        o = G && G.find(id);
      return o ? { age: G.age(o.p), sex: o.p.sex, hues: o.p.hues, kin: Object.fromEntries(o.h.folk.filter(q => q !== o.p).map(q => [G.mind(q), 'house'])) } : null; // prettier-ignore
    },
    pay(id, n) {
      const { h } = gate(id).find(id);
      h.coin = Math.max(0, h.coin + n);
    },
    takes: (node, q) => (q.street?.how === 'gate' ? (trade.gates[node]?.takes(q) ?? null) : null),
    goes: (id, why) => (why === 'dead' ? gate(id).dies(id) : gate(id).goes(id, why)),
    hurt,
  });
  for (const city of g.cities ?? []) {
    const S = () => city.street?.street ?? null, // there are none before somebody has come near for the first time
      person = id => {
        const [name, n] = String(id).split(':');
        return name === city.name && +n >= BODY ? (S()?.s.people[n - BODY] ?? null) : null;
      };
    R.add(city.name, {
      at(node) {
        const s = node === city.name && S();
        return s ? s.houses.flatMap(h => s.grown(h)).map(p => `${city.name}:${BODY + p.id}`) : null;
      },
      age: id => (person(id) ? S().age(person(id)) : undefined),
      of(id) {
        const p = person(id),
          s = p && S();
        if (!p) return city.thousand?.of(id) ?? null;
        const h = s.of(p);
        return {
          name: p.name,
          hues: p.hues,
          node: city.name,
          house: h.id,
          coin: h.coin / PENCE,
          bread: h.bread / h.folk.length,
          care: p.kind,
          post: h.trade === 'guard' && s.grown(h)[0] === p ? 'guard' : null,
        };
      },
      self(id) {
        const p = person(id),
          s = p && S();
        if (!p) return city.thousand?.self(id) ?? null;
        return { age: s.age(p), sex: p.sex, kind: p.kind, bold: p.bold, hues: p.hues, kin: Object.fromEntries(s.of(p).folk.filter(i => i !== p.id).map(i => [`${city.name}:${BODY + i}`, 'house'])) }; // prettier-ignore
      },
      takes(node, q) {
        if (node !== city.name) return null;
        if (!q.street) return city.thousand?.takes(q) ?? null;
        if (q.street.how === 'bound') return city.thousand?.handed(q) ?? null;
        const id = S()?.settles(q);
        return id ? `${city.name}:${BODY + id}` : null;
      },
      pay(id, n) {
        if (!person(id)) return city.thousand.pay(id, n);
        const h = S().of(person(id));
        h.coin = Math.max(0, h.coin + n * PENCE);
      },
      feed(id, n) {
        if (!person(id)) return city.thousand.feed(id, n);
        const h = S().of(person(id));
        h.bread = Math.max(0, h.bread + n * h.folk.length);
      },
      // Anybody of the whole city: of those of the street as often as there are of them; false: somebody nobody knows.
      any(node, u, how) {
        if (node !== city.name) return null;
        const l = this.at(node) ?? [],
          k = Math.floor(u * (l.length + 990));
        return how !== 'war' && k < l.length
          ? l[k]
          : (city.thousand?.any((u * 7919) % 1, how === 'war', city.thousand.office) ?? false);
      },
      // A household of the street, the grown of it; or of the thousand, whoever belongs to it.
      kin(id) {
        const p = person(id),
          s = p && S();
        if (p) return s.grown(s.of(p)).map(q => `${city.name}:${BODY + q.id}`);
        return city.thousand?.kin(id) ?? [];
      },
      // As many of the street lie ill as in the rest of the city.
      catches(node, n) {
        const s = node === city.name && S();
        if (!s) return false;
        const l = Object.values(s.s.people),
          lack = Math.floor(n * l.length - l.filter(p => p.ill > 0).length + draw(trade.s, 'sick'));
        for (let i = 0; i < lack; i++) s.falls(l[Math.floor(draw(trade.s, 'sick') * l.length)].id);
        return lack > 0;
      },
      // into the wild, or with a band: then they are there, and not on the road
      goes: (id, why, how) => (!person(id) ? city.thousand.goes(id, why, how) : why === 'dead' ? S().dies(person(id).id, how) : S().goes(person(id).id, why, !KEPT.has(why))), // prettier-ignore
      hurt,
    });
  }
}
// The road, as a street sees it (street/rules.js): in pence, and by the numbers its people have there.
export const road = (trade, name) => ({
  goes: (folk, pence, why) =>
    trade()?.residents.leaves({ from: name, why, coin: pence / PENCE, folk: folk.map(({ id, ...p }) => ({ ...p, mind: `${name}:${BODY + id}` })) }), // prettier-ignore
  // A child by itself, of an age between these two, who wants to learn something.
  child(from, to) {
    return this.comes(1, m => {
      const age = (trade().day - m.folk[0].born) / YEAR;
      return m.folk.length === 1 && age >= from && age < to;
    });
  },
  comes(most, fits = m => m.folk.some(p => (trade().day - p.born) / YEAR >= 17)) {
    const R = trade()?.residents,
      m = R?.comes(name, { most, fits });
    return (
      m && {
        coin: m.coin * PENCE,
        why: m.why,
        from: trade().node[m.from]?.name ?? 'the hills',
        folk: m.folk.map(q => ({ ...q, settles: id => R.settles(q, `${name}:${BODY + id}`) })),
      }
    );
  },
});
// How many days for one what lies in the store of a homestead would last.
const fed = h => 2 + Object.entries(h.store).reduce((n, [c, k]) => n + k * (CROPS[c]?.feeds ?? 0.2), 0);
