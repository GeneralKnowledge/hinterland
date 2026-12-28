// A world grown by history/ (rules 1 to 3), as `plain()` in its keep.js gives it, in the form of this folder. Nothing is made up on the way: what the
// generator does not know is null. Its ids stay the same numbers, with a letter in front. The last year it lived ends the evening before day 0.
import { fresh, record, LISTED } from './form.js';
const GOODS = ['grain', 'meat', 'timber', 'salt', 'iron', 'tools', 'wares', 'stone'],
  TRADES =
    'farmer fisher hunter woodcutter salter miner smith weaver miller innkeeper merchant builder healer quarrier guard raider'.split(
      ' ',
    ),
  TITLES = ['hamlet', 'village', 'town', 'city'],
  YEAR = 96;
// Which fields of an event are not a person when they say who did it, or to whom.
const BY = { raid: 's', war: 's', broken: 's' },
  TO = { leave: 's', repaid: 's', quarrel: 's', peace: 's', swear: 's', revolt: 's' };

export function fromYears(plain) {
  const s = plain.s ?? plain,
    w = fresh({
      made: { by: 'history', rules: s.version, seed: s.seed, past: s.past, placed: s.placed },
      land: plain.land ?? null,
    }),
    day = y => ((y ?? null) === null ? null : (y - s.year - 1) * YEAR),
    id = (letter, n) => (n ? letter + n : null),
    ids = (letter, l) => [...new Set(l ?? [])].filter(Boolean).map(n => letter + n),
    wide = s.size ?? 160, // cells of 100 m across. Rules 1 knew only one size
    at = cell => [(cell % wide) * 100, Math.floor(cell / wide) * 100],
    spell = (who, from, until = null, more = {}) => ({
      who,
      from: day(from),
      until: day(until),
      how: null,
      why: null,
      end: null,
      ...more,
    }),
    put = (list, letter, from, make) => {
      for (const o of from) if (o) w[list].push(record(list, letter + o.id, make(o)));
      w.next[list] = from.reduce((a, o) => Math.max(a, (o?.id ?? 0) + 1), 1);
    },
    // One after the other: each lasts until the next begins, the last until `end`.
    chain = (l, end) => l.map((x, i) => ({ ...x, until: l[i + 1]?.from ?? day(end) }));
  w.clock.grain = YEAR; // the generator only knows the year

  const fell = {}; // the event of a death, where there is one
  for (const e of s.events) if (e?.kind === 'died') fell[e.by] = 'e' + e.id;
  put('folks', 'f', s.folks, ({ id: _, name, ...more }) => ({ name, more }));
  put('people', 'p', s.people, p => ({
    name: p.name, line: p.line, sex: p.sex, folk: id('f', p.folk), born: day(p.born), dead: day(p.died),
    father: id('p', p.father), mother: id('p', p.mother), came: id('e', p.came),
    homes: chain(p.homes.map(([h, y]) => spell('h' + h, y)), p.died),
    wed: p.wed.map(([q, from, until, how]) => spell('p' + q, from, until, { how: how ?? null })),
    more: p.of ? { of: p.of } : undefined,
  })); // prettier-ignore
  put('households', 'h', s.houses, h => ({
    line: h.line, folk: id('f', h.folk), from: id('h', h.from), since: day(h.moves[0]?.[0] ?? h.since), end: day(h.end), trade: TRADES[h.trade],
    places: chain(h.moves.map(([y, p, how, e]) => spell('s' + p, y, null, { how, why: id('e', e) })), h.end),
    more: { wealth: h.wealth },
  })); // prettier-ignore
  const under = new Map(); // who each place answered to, one after the other
  for (const o of s.rules ?? [])
    if (o)
      under.set(o.place, [
        ...(under.get(o.place) ?? []),
        spell('s' + o.lord, o.from, o.until, { how: o.how, why: id('e', o.event), end: id('e', o.end) }),
      ]);
  // Where a place sells: a farmhouse or fish hut at its market, any other at the larger place it sent most food to in the last year.
  const size = p => p.rows?.at(-1)?.[0] ?? 0,
    sells = p => {
      if (p.market) return p.market;
      const to = new Map();
      for (const [q, g, n] of p.sold ?? [])
        if (g < 2 && size(s.places[q]) > size(p)) to.set(q, (to.get(q) ?? 0) + n);
      return [...to].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0;
    };
  put('places', 's', s.places, p => ({
    under: under.get(p.id) ?? [],
    name: p.name, kind: p.why === 'lone' || p.why === 'camp' ? p.why : TITLES[p.title], at: at(p.at), folk: id('f', p.folk), by: id('p', p.by), from: id('s', p.mother), since: day(p.since), end: day(p.end), why: id('e', p.event),
    holds: Object.fromEntries((p.stock ?? []).map((n, i) => [GOODS[i], n]).filter(x => x[1] > 0).concat(p.coin > 0 ? [['coin', p.coin]] : [])),
    more: { rows: p.rows, site: p.why, market: p.end === null ? id('s', sells(p)) : null, trade: p.end === null ? (p.sold ?? []).map(([to, g, n]) => ({ to: 's' + to, what: GOODS[g], n })) : [] },
  })); // prettier-ignore
  put('things', 't', s.things, t => {
    // whoever had it when that household ended is not known here, so it is nobody's from then on
    const until = h => Math.min(t.end ?? Infinity, s.houses[h]?.end ?? Infinity),
      one = h =>
        h ? [spell('h' + h, t.built, Number.isFinite(until(h)) ? Math.max(until(h), t.built) : null)] : [];
    return { kind: t.kind, place: id('s', t.place), at: at(t.cell), built: day(t.built), by: id('p', t.by), end: day(t.end), why: id('e', t.event), own: one(t.owner), live: one(t.holder), work: one(t.worker) }; // prettier-ignore
  });
  // One seat for each place, with all who held it.
  const seats = new Map();
  for (const o of s.posts) if (o) seats.set(o.place, [...(seats.get(o.place) ?? []), o]);
  let n = 0;
  put('posts', 'o', [...seats].map(([place, held]) => ({ id: ++n, place, held })), ({ place, held }) => ({
    what: held[0].what, of: 's' + place, since: day(s.places[place].since), end: day(s.places[place].end),
    held: held.map(o => spell('p' + o.who, o.from, o.until, { why: id('e', o.event), how: o.ended ?? null, end: o.until === null ? null : (fell[o.who] ?? null) })),
  })); // prettier-ignore
  put('debts', 'd', s.debts, d => {
    // A debt between two places ends when it is paid, when they fall out over it, or when one of them is left by everybody.
    const lost = Math.min(...[d.by, d.to].map(p => s.places[p].end ?? Infinity), d.soured || Infinity),
      end = d.paid ?? (Number.isFinite(lost) ? lost : null);
    return { kind: 'goods', what: 'grain', n: d.n, paid: d.paid === null ? 0 : d.n, day: day(d.year), why: id('e', d.event), end: day(end), how: d.paid !== null ? 'paid' : end === null ? null : d.soured ? 'soured' : 'lost', owes: [spell('s' + d.by, d.year, end)], owed: [spell('s' + d.to, d.year, end)] }; // prettier-ignore
  });
  n = 0;
  put('ties', 'r', Object.values(s.ties).map(t => ({ ...t, id: ++n })), t => ({ a: 's' + t.a, b: 's' + t.b, kind: 'neighbours', v: t.v, both: true, why: ids('e', t.why) })); // prettier-ignore
  put(
    'events',
    'e',
    s.events,
    ({ id: _, year, kind, w: weight, by, to, who, what, n: amount, place, cell, why, ...o }) => {
      const more = { ...o };
      for (const [k, letter] of [['from', 's'], ['ruin', 's'], ['against', 's'], ['folk', 'f']]) if (k in more) more[k] = id(letter, more[k]); // prettier-ignore
      if (kind === 'loan') ((by = o.from), (to = place));
      const lent = kind === 'loan';
      return {
      day: day(year), kind, w: weight, what: what ?? null, n: amount ?? null, place: id('s', place), at: cell ? at(cell) : null, why: ids('e', why), who: ids('p', who),
      by: id(lent ? 's' : (BY[kind] ?? 'p'), by), to: id(lent ? 's' : (TO[kind] ?? 'p'), to), more,
    }; // prettier-ignore
    },
  );
  for (const list of LISTED) w.next[list] ??= 1;
  return w;
}
