// Fewer people by name: whoever is not needed as somebody becomes one of a number. A generator may follow everybody from birth; the game need not, and
// this is the step between the two. Nobody is lost and nobody is made: as many live afterwards as before, place by place.
import { LISTS, LISTED, now, record } from './form.js';

// keep: ids of the living who have to stay somebody. With them stay their forebears and whoever they or those were married to, all who have held a
// post, whoever is named in what must never be forgotten, and what those records refer to. The world given is not changed.
export function fold(world, keep) {
  const w = structuredClone(world),
    all = new Map(LISTED.flatMap(list => w[list].map(r => [r.id, r]))),
    close = new Set(), // all of their own is kept
    named = new Set(), // only who they were
    events = new Set(),
    alive = p => p.dead === null && !now(p.counted),
    before = w.people.filter(alive).length + w.counts.reduce((a, c) => a + c.n, 0),
    open = [...keep];
  while (open.length) {
    const p = open.pop();
    if (!p || close.has(p)) continue;
    close.add(p);
    const r = all.get(p);
    open.push(r.father, r.mother, ...r.wed.map(x => x.who));
  }
  const stays = p => close.has(p) || named.has(p),
    name = id => id?.[0] === 'p' && !close.has(id) && all.has(id) && named.add(id),
    tell = id => {
      if (!id || events.has(id)) return;
      events.add(id);
      const e = all.get(id);
      for (const x of [e.by, e.to, ...e.who, ...inside([e.what, e.more])]) name(x);
      e.why.forEach(tell);
    },
    spells = l => l.forEach(x => (tell(x.why), tell(x.end)));
  for (const o of w.posts) for (const x of o.held) name(x.who);
  for (const s of w.places) {
    name(s.by);
    tell(s.why);
    spells(s.under);
    for (const x of s.under) name(x.who);
  }
  for (const e of w.events) if (e.w >= 3 && e.kind !== 'died') tell(e.id); // of those who are only counted nobody asks how each of them died
  for (const p of close) {
    const r = all.get(p);
    tell(r.came);
    tell(r.ill);
    for (const l of [r.homes, r.wed, r.counted]) spells(l);
  }
  for (const k of w.knows) if (close.has(k.who)) tell(k.of);
  for (const o of w.posts) spells(o.held);
  for (const x of inside(w.rest)) x[0] === 'e' ? all.has(x) && tell(x) : name(x); // what whoever runs the world is in the middle of
  for (const t of w.things) (tell(t.why), name(t.by), spells(t.own), spells(t.live), spells(t.work));

  // Households: those somebody still belongs to, or once did.
  const homes = new Set();
  for (const p of w.people) if (stays(p.id)) for (const x of p.homes) homes.add(x.who);
  for (const id of events) for (const x of [all.get(id).by, all.get(id).to, ...all.get(id).who]) if (x?.[0] === 'h') homes.add(x); // prettier-ignore
  for (const h of [...homes])
    for (let x = all.get(h).from; x && !homes.has(x); x = all.get(x).from) homes.add(x);
  const here = id => (id[0] === 'p' ? stays(id) : id[0] === 'h' ? homes.has(id) : id[0] === 'e' ? events.has(id) : true); // prettier-ignore

  // Everybody else is counted where they live, with how old they are and what they live on, so that somebody can be called out of it who fits.
  const at = new Map();
  for (const p of w.people) {
    if (stays(p.id) || !alive(p)) continue;
    const h = now(p.homes),
      s = h && now(all.get(h).places),
      key = s + ' ' + p.folk,
      c = at.get(key) ?? { place: s, folk: p.folk, n: 0, ages: [], trades: {} },
      age = Math.min(8, Math.floor((w.clock.day - (p.born ?? w.clock.day)) / w.clock.year / 10));
    c.n++;
    c.ages[age] ??= [0, 0];
    c.ages[age][p.sex ? 1 : 0]++;
    const trade = h && all.get(h).trade;
    if (trade) c.trades[trade] = (c.trades[trade] ?? 0) + 1;
    at.set(key, c);
  }
  const has = r => r && here(r);
  w.people = w.people.filter(p => stays(p.id));
  w.households = w.households.filter(h => homes.has(h.id));
  w.events = w.events.filter(e => events.has(e.id));
  w.knows = w.knows.filter(k => here(k.who) && here(k.of) && (!k.from || here(k.from)));
  w.ties = w.ties.filter(r => here(r.a) && here(r.b)).map(r => ({ ...r, why: r.why.filter(here) }));
  w.debts = w.debts.filter(d => [...d.owes, ...d.owed].every(x => here(x.who)));
  // What still points at somebody who is only counted now is not known any more, or belongs to the place.
  for (const list of ['people', 'households', 'things', 'debts', 'places', 'posts', 'groups'])
    for (const r of w[list])
      for (const [k, form] of Object.entries(Object.values(LISTS[list])[0])) {
        const v = r[k];
        if (form[0] === '<') {
          r[k] = v
            .filter(x => here(x.who) || (k === 'own' && r.place))
            .map(x => ({ ...x, who: here(x.who) ? x.who : r.place, why: has(x.why) ? x.why : null, end: has(x.end) ? x.end : null })); // prettier-ignore
        } else if (form.endsWith('?') && /^[phe]+\?$/.test(form) && v && !here(v)) r[k] = null;
      }
  let n = (w.next.counts ??= 1);
  for (const [, c] of [...at].sort(([x], [y]) => (x < y ? -1 : 1)))
    w.counts.push(
      record('counts', 'n' + n++, {
        name: c.place ? all.get(c.place).name : 'on the road',
        place: c.place, folk: c.folk, n: c.n, was: c.n, since: w.clock.day, born: 0, died: 0, came: 0, left: 0, out: 0, back: 0,
        more: { ages: Array.from({ length: 9 }, (_, i) => c.ages[i] ?? [0, 0]), trades: c.trades },
      }),
    ); // prettier-ignore
  w.next.counts = n;
  const after = w.people.filter(alive).length + w.counts.reduce((a, c) => a + c.n, 0);
  if (after !== before) throw Error(`${before} lived before, and ${after} now`);
  w.made = {
    ...w.made,
    folded: { day: w.clock.day, living: before, somebody: w.people.filter(alive).length },
  };
  return w;
}
// Every id somewhere in free data.
const inside = v =>
  typeof v === 'string'
    ? /^[pe][1-9]\d*$/.test(v)
      ? [v]
      : []
    : v && typeof v === 'object'
      ? Object.values(v).flatMap(inside)
      : [];
