// What the book of every place (base/annals.js) is shown of Hinterland each morning: who lives in which household of the two full streets, of the cities' crowds, of both villages and of
// the farms, and what their own books say of it. It reads and changes nothing. Of the towns, where nobody is known by name, the book has only whoever is somebody by then.
import { YEAR } from 'base/world.js';
import { TOWN, FARM } from './village.js';

const BODY = 3000, // as in residents.js
  { round } = Math,
  // what is worth a line of all that befalls a household, and whose it is: the field it names them in, and the field of whoever did it or has it now
  STREET = {
    'put out': ['to', 'by'],
    'lost the house': ['by', 'to'],
    'has a door again': ['by'],
    'sold their door': ['by', 'to'],
    'bought their door': ['by', 'to'],
    'shut the workshop': ['by'],
    'took over the workshop': ['by', 'to'],
    'opened it again': ['by'],
    inherited: ['by'],
    'took other work': ['by'],
    'took up the rake': ['by'],
    'took over the oven': ['by'],
    'taken in': ['by', 'who'],
    'opened their own door': ['by', 'to'],
    wed: ['by', 'to'],
  },
  VILLAGE = {
    banished: ['to', 'by'],
    shutshop: ['by'],
    tookshop: ['by', 'to'],
    openedup: ['by'],
    takenin: ['by'],
    wed: ['by', 'to'],
    leftthem: ['to', 'by'],
    spoiled: ['to'],
    sentaway: ['to', 'by'],
  },
  GONE = ['went away', 'ran away', 'ran home', 'took the trade along', 'sent back'];

// The newest first, and no further back than the number that was the last one in the morning before.
function* since(l, m, n = e => e.id) {
  for (let i = l.length; i-- && n(l[i]) >= m;) yield l[i];
}
const blows = (l, table, name, n) =>
  [...l].reverse().flatMap(e => {
    const t = table[e.kind],
      who = t && e[t[0]];
    return who == null ? [] : [{ src: n(e), id: name(who), to: t[1] && e[t[1]] != null ? name(e[t[1]]) : null, c: e.kind, what: typeof e.what === 'object' ? undefined : (e.what ?? undefined), why: (e.why ?? []).map(n) }]; // prettier-ignore
  });

export function annals(g, trade) {
  const A = trade.annals;
  if (!A) return;
  for (const c of g.cities ?? []) {
    const S = () => (c.street?.street && !c.street.before() ? c.street.street : null),
      name = id => `${c.name}:${BODY + id}`,
      ev = e => e.id ?? e;
    A.add(c.name + '/street', {
      node: c.name,
      homes() {
        const s = S();
        return s && s.houses.map(h => ({ key: h.id, home: h.home, trade: h.trade, folk: h.folk.map(i => s.s.people[i]).filter(Boolean).map(p => [name(p.id), p.name, round(trade.day - s.age(p) * YEAR)]) })); // prettier-ignore
      },
      mark: () => S()?.s.next ?? null,
      went(id, key, m) {
        const s = S(),
          n = +id.split(':')[1] - BODY;
        let whole = null;
        for (const e of since(s.s.log, m ?? 0)) {
          const is = e.kind === 'died' ? e.who === n : GONE.includes(e.kind) && e.by === n,
            out = e.kind === 'sent back' ? e.to === n : is;
          if (is || out) return { c: e.what ?? e.kind, src: e.id, why: e.why, dead: e.kind === 'died' };
          // the one who spoke for all of them
          if (!whole && e.kind === 'went away' && A.place(c.name + '/street').now?.[key]?.[3].some(q => q[0] === name(e.by))) whole = { c: e.what ?? e.kind, src: e.id, why: e.why, dead: false }; // prettier-ignore
        }
        return whole;
      },
      came(id, key) {
        const s = S(),
          n = +id.split(':')[1] - BODY,
          m = A.place(c.name + '/street').m ?? 0;
        for (const e of since(s.s.log, m)) {
          if (e.kind === 'born' && e.who === n) return { born: true, src: e.id };
          if (e.kind === 'went to learn' && e.by === n) return { c: 'to learn', src: e.id, why: e.why };
          if (e.kind === 'came' && s.of(s.s.people[n])?.came === e.id) return { c: e.because, src: e.id, why: e.why }; // prettier-ignore
        }
        return null;
      },
      news: m => blows(since(S().s.log, m ?? 0), STREET, name, ev),
      event(src) {
        const e = S()?.event(src);
        return e && { c: e.kind, why: e.why };
      },
    });
    const T = () => (c.thousand && g.date() >= 0 ? c.thousand : null);
    A.add(c.name, {
      crowd: true,
      // who somebody is, who is only looked at when there is something to say
      who(id) {
        const q = T().houses.person(id.slice(c.name.length + 1));
        return [id, q.name, round(q.born)];
      },
      homes() {
        const t = T();
        if (!t) return null;
        void t.hold;
        const H = t.houses,
          of = {};
        for (const [shop, id] of t.shops.owned()) of[H.of.get(id.slice(c.name.length + 1))] ??= t.shops.craft(+shop.split(':')[1]); // prettier-ignore
        return Object.entries(H.homes)
          .filter(([, h]) => h.f.length)
          .map(([key, h]) => ({ key, home: h.at, trade: of[key], folk: h.f.map(p => [t.id(p)]) })); // prettier-ignore
      },
    });
  }
  // before the gates of a city: whoever has come so far and no further
  for (const node in trade.gates ?? {}) {
    const G = trade.gates[node];
    A.add(node + '/gate', {
      node,
      homes: () => trade.s.nodes[node]?.edge?.homes?.map(h => ({ key: h.id, home: null, trade: undefined, folk: h.folk.map(p => [G.mind(p), p.name, p.born]) })) ?? null, // prettier-ignore
      came(id) {
        const h = G.find(id)?.h;
        return h && { from: trade.set.nodes.find(n => n.name === h.from)?.id ?? null, c: h.why };
      },
    });
  }
  const V = g.village;
  if (V)
    for (const [node, at] of [
      [TOWN, 'town'],
      [FARM, 'village'],
    ]) {
      // prettier-ignore
      const num = id => +String(id).slice(1),
        day = d => V.from + d,
        place = 'wood:' + node,
        last = (l, f) => { const x = l.at(-1)?.[f]; return x && V.b.get(x); }; // prettier-ignore
      A.add(place, {
        book: 'wood',
        homes() {
          if (!V.told) return null;
          const { L, b } = V,
            shop = Object.entries(L.learning.s?.shops ?? {});
          return L.rest.homes
            .filter(h => b.is(h) && b.place(h) === L.at[at] && b.members(h).length)
            .map(h => ({ key: h, home: null, trade: L.learning.trade(h) ?? shop.find(([k]) => k === h)?.[1].t ?? b.get(h).trade, folk: b.members(h).map(p => [p, b.get(p).name, day(b.get(p).born)]) })); // prettier-ignore
        },
        mark: () => V.b.w.next.events ?? 1,
        went(id) {
          const { b } = V,
            dead = !b.is(id),
            e = last(b.get(id).homes, 'end') ?? (!dead && last(b.get(b.home(id) ?? id).places ?? [], 'why')); // prettier-ignore
          const c = e ? (e.what && e.what[0] !== 'e' ? e.what : e.kind) : undefined;
          return { dead, c: !dead && V.L.apart(id) ? 'the wild' : c, src: e ? num(e.id) : undefined, why: e?.why.map(num) }; // prettier-ignore
        },
        came(id, key) {
          const { b } = V,
            p = b.get(id),
            x = p.homes.at(-1),
            w = (x?.why ?? p.came) || b.get(key).places.at(-1)?.why,
            e = w && b.get(w);
          return { born: x?.how === 'born', c: e?.kind ?? x?.how, src: e ? num(e.id) : undefined, why: e?.why.map(num) }; // prettier-ignore
        },
        news(m) {
          const n = e => num(e.id ?? e);
          return blows(since(V.b.w.events, m ?? 1, n), VILLAGE, id => id, n);
        },
        event(src) {
          const e = V.b.w.events.length && V.b.is('e' + src) !== undefined ? V.b.get('e' + src) : null;
          return e && { c: e.kind, why: e.why.map(num) };
        },
      });
    }
  for (const o of g.farms?.life?.sites ?? [])
    A.add(o.id, {
      homes: () => g.farms.life.s?.at[o.id]?.homes.map(h => ({ key: `${h.i}/${h.line}`, home: h.i, trade: undefined, folk: h.folk.map(p => ['farm:' + p.id, `${p.name} ${h.line}`, p.born]) })) ?? null, // prettier-ignore
      // whoever nobody on any road knew is taken from the number of the town they belong to (base/trade.js)
      came: (id, key) => (A.place(o.id).now?.[key] ? null : { from: o.node?.to ?? trade.node[o.id]?.to, c: 'a place to live' }), // prettier-ignore
    });
}
