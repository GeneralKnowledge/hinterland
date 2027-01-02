// What outlives the people it began with (Reuben, 1 January 2027: "institutional continuity"): families, shops, trades, settlements, customs, offices, and what people
// know. A world can keep its numbers and have no history; this says which it is. Institutions looks on in the page while longrun.mjs plays and only reads; lasting()
// makes numbers of it for measures.mjs.
const YEAR = 96;

export class Institutions {
  constructor(g) {
    this.g = g;
    this.kin = {}; // where: { person: [the household of the beginning they come from, or null, and which generation they are] }
    this.first = {}; // a custom: those who held to it first
  }
  // Everybody who lives in one place with their parents, [id, house, [parents]]
  #living() {
    const { g } = this,
      { b, L } = g.village,
      l = {};
    if (L) l.village = b.w.people.filter(p => p.dead == null && b.is(p.id) && L.home(p.id)).map(p => [p.id, L.home(p.id), L.kin.parents(p.id)]);
    for (const c of g.cities) {
      const H = (c.thousand.hold, c.thousand.houses);
      l[c.name] = [...H.of].map(([p, h]) => [p, h, H.person(p).p ?? H.person(p).parents ?? []]);
    }
    return l;
  }
  // Often enough that nobody is born and has children of their own in between.
  look() {
    for (const [where, l] of Object.entries(this.#living())) {
      const begun = !this.kin[where],
        K = (this.kin[where] ??= {});
      for (const [p, h, parents] of l) {
        if (K[p]) continue;
        const of = parents.map(q => K[q]).filter(k => k?.[0] != null).sort((a, b) => b[1] - a[1])[0];
        K[p] = of ? [of[0], of[1] + 1] : [begun ? h : null, 0];
      }
    }
    const { L } = this.g.village;
    for (const x of L?.faith?.on ? L.faith.beliefs : []) {
      const l = L.faith.believers(x);
      if (l.length > 1) this.first[x.id] ??= l;
    }
  }
  // Once a year.
  stands() {
    const { g } = this,
      { b, L } = g.village,
      T = g.roads.trade,
      o = { families: {}, offices: {}, customs: [], known: [], told: [] };
    for (const [where, l] of Object.entries(this.#living())) {
      const K = this.kin[where],
        all = new Set(Object.values(K).filter(k => k[1] === 0 && k[0] != null).map(k => k[0])),
        now = new Map();
      for (const [p] of l) if (K[p]?.[0] != null) now.set(K[p][0], Math.max(now.get(K[p][0]) ?? 0, K[p][1]));
      // families of the beginning, how many of them have anybody left, and how many somebody of the third generation
      o.families[where] = [all.size, now.size, [...now.values()].filter(n => n > 1).length];
    }
    for (const side of T.sides) {
      const C = T.court(side);
      if (!C?.holder) continue;
      const l = { ruler: C.ruler?.house ?? null };
      for (const k of ['guard', 'coin', 'grain', 'roads', 'judge', 'ear']) l[k] = C.holder(k)?.house ?? null;
      o.offices[side] = l;
    }
    if (L) {
      // everybody who ever lived in the villages, as far as the book goes: [id, sex, born, dead, father, mother, [[with whom, from, until]], [[household, from, until]]], and every household: [id, end, [[place, from, until]]]
      const spans = l => (l ?? []).map(x => [x.who, x.from, x.until]);
      o.lives = b.w.people.map(p => [p.id, p.sex, p.born, p.dead ?? null, p.father ?? null, p.mother ?? null, spans(p.wed), spans(p.homes)]);
      o.hearths = b.w.households.map(h => [h.id, h.end ?? null, spans(h.places)]);
      o.offices.village = Object.fromEntries(L.posts().map(x => [x.id, this.kin.village[x.held.find(h => h.until == null)?.who]?.[0] ?? null]));
      o.customs = Object.entries(this.first).map(([i, l]) => {
        const x = L.faith.belief(+i) ?? L.faith.s.beliefs.find(x => String(x.id) === i),
          m = x && x.end === null ? L.faith.believers(x) : [];
        return [i, m.length, m.filter(p => l.includes(p)).length];
      });
      // What weighs most, by how many years ago it was: [years, how many such things are in the book, somebody alive knows of them, only by hearsay]
      const by = new Map(b.w.events.filter(e => e.w === 3).map(e => [e.id, [Math.floor((b.day - e.day) / YEAR), 0, 0]]));
      for (const k of b.w.knows) {
        const e = by.get(k.of);
        if (e && b.is(k.who) && L.home(k.who)) (e[1]++, k.how === 'saw' && e[2]++);
      }
      o.known = tally([...by.values()].map(([y, n, saw]) => [y, n > 0, n > 0 && !saw]));
    }
    // and in the land: what towns still tell each other, and whether it is as it was
    const deed = new Map(T.ledger.s.deeds.map(e => [e.id, e]));
    o.told = tally(Object.values(T.s.tales ?? {}).flat().filter(t => deed.has(t[0])).map(t => [Math.floor((T.day - deed.get(t[0]).day) / YEAR), true, !!t[6]])); // prettier-ignore
    return o;
  }
}
const tally = l => {
  const m = {};
  for (const [y, a, c] of l) if (y >= 0) ((m[y] ??= [0, 0, 0])[0]++, (m[y][1] += a), (m[y][2] += c));
  return Object.entries(m).map(([y, v]) => [+y, ...v]);
};

const share = (a, b) => (b ? Math.round((100 * a) / b) : undefined);
// From the lines of one world: `i` as above, `g` the shops of every year, `s` how things stand.
export function lasting(lines) {
  const I = lines.filter(o => o.k === 'i'),
    G = lines.filter(o => o.k === 'g'),
    S = lines.filter(o => o.k === 's'),
    M = {};
  if (!I.length) return M;
  const each = f => I.slice(1).map(f);
  for (const w of Object.keys(I.at(-1).families)) {
    M[`families of the beginning in ${w === 'village' ? 'the villages' : w} with anybody left, %`] = each(o => share(o.families[w]?.[1], o.families[w]?.[0]));
    M[`  and a third generation, %`.replace('  ', `  ${w}: `)] = each(o => share(o.families[w]?.[2], o.families[w]?.[0]));
  }
  // every shop there ever was, year by year: { where/id: [[trade, keeper], ...] }
  const shops = o => Object.fromEntries([...Object.entries(o.cities).flatMap(([c, q]) => [...Object.entries(q.shops).map(([i, x]) => [`${c} ${i}`, [x[0], x[1]]]), ...Object.entries(q.doors).map(([i, x]) => [`${c} door ${i}`, x])]), ...Object.entries(o.village).map(([h, x]) => [`village ${h}`, x])].filter(([, x]) => x[0])); // prettier-ignore
  let changed = 0,
    on = 0;
  const Y = G.map(shops);
  for (let y = 1; y < Y.length; y++)
    for (const k in Y[y - 1]) {
      const [t, p] = Y[y - 1][k],
        now = Y[y][k];
      if (now && now[0] === t && now[1] === p) continue;
      changed++;
      if (now && now[0] === t) on++;
    }
  M['shops whose keeper was gone within a year'] = changed;
  M['  the same trade goes on there in other hands, %'] = share(on, changed);
  if (Y.length > 1) {
    const then = Object.keys(Y[0]);
    M['first shops: the same trade there, %'] = Y.slice(1).map(o => share(then.filter(k => o[k]?.[0] === Y[0][k][0]).length, then.length));
    M['  with the keeper of the beginning, %'] = Y.slice(1).map(o => share(then.filter(k => o[k]?.[0] === Y[0][k][0] && o[k][1] === Y[0][k][1]).length, then.length));
    const where = k => k.split(' ')[0],
      trades = o => new Set(Object.entries(o).map(([k, x]) => `${where(k)} ${x[0]}`)),
      had = trades(Y[0]);
    M['trades of the beginning still followed where they were, %'] = Y.slice(1).map(o => (n => share([...had].filter(t => n.has(t)).length, had.size))(trades(o)));
  }
  const given = new Set(S.flatMap(o => Object.entries(o.again ?? {}).filter(([, q]) => q[0]).map(([k, q]) => `${k} ${q[0]}`))),
    back = new Set(S.flatMap(o => Object.entries(o.again ?? {}).filter(([, q]) => q[0] && q[1] && q[1] >= q[0]).map(([k, q]) => `${k} ${q[0]}`)));
  if (given.size) M['places given up that were lived in again, %'] = share([...given].filter(k => back.has(k)).length, given.size);
  const C = I.at(-1).customs;
  M['customs that two or more ever held to'] = C.length;
  M['  still held to at the end'] = C.filter(c => c[1] > 1).length;
  M['  by people of whom none was there when it began'] = C.filter(c => c[1] > 1 && !c[2]).length;
  // a post is still in the family if whoever has it is of the house that had it at the beginning; or of any that had one
  const posts = o => Object.entries(o.offices).flatMap(([w, l]) => Object.entries(l).map(([k, h]) => [`${w} ${k}`, w, h])),
    was = new Map(posts(I[0]).map(([k, w, h]) => [k, h])),
    any = new Set(posts(I[0]).filter(x => x[2] != null).map(([, w, h]) => `${w} ${h}`)),
    held = o => posts(o).filter(x => x[2] != null);
  M['offices held by the family that had them at the beginning, %'] = each(o => share(held(o).filter(([k, , h]) => was.get(k) === h).length, posts(o).length));
  M['offices held by a family that had any at the beginning, %'] = each(o => share(held(o).filter(([, w, h]) => any.has(`${w} ${h}`)).length, posts(o).length));
  const known = (l, from, to, i) => (q => share(q.reduce((n, o) => n + o[i], 0), q.reduce((n, o) => n + o[1], 0)))(l.filter(o => o[0] >= from && o[0] < to));
  for (const [a, b] of [[0, 1], [1, 5], [5, 10], [10, 20], [20, 40]]) {
    const l = I.at(-1).known,
      v = known(l, a, b, 2);
    if (v === undefined) continue;
    M[`villages: weighty things of ${a} to ${b} years ago that somebody alive knows of, %`] = v;
    M[`  ${a} to ${b} years: only by hearsay, %`] = known(l, a, b, 3);
  }
  M['towns: the oldest thing still told, years'] = Math.max(0, ...I.at(-1).told.map(o => o[0]));
  M['towns: tales of more than a year ago, %'] = share(I.at(-1).told.filter(o => o[0] > 0).reduce((n, o) => n + o[1], 0), I.at(-1).told.reduce((n, o) => n + o[1], 0));
  M['towns: tales told otherwise than it was, %'] = share(I.at(-1).told.reduce((n, o) => n + o[3], 0), I.at(-1).told.reduce((n, o) => n + o[1], 0));
  return M;
}
