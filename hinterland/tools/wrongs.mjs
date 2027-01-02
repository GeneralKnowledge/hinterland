// Wrongs that could be put right (Reuben, 1 January 2027: "unresolved known contradictions"): somebody was punished for what another did, and the world remembers it
// so. Is there anybody alive who knows better, has anybody said so, and who still thinks it was them? It shows whether the world can correct itself, not that it
// must. Used by longrun.mjs (in the page) and measures.mjs. Only reads.
//   [{ id, at, day, for: what was done, by: who did it, to: who was punished, knows: how many others alive know who it was, self: whoever did it is alive,
//      able: how many of those are grown, well and live where it is judged, guilty: how many still think it was whoever was punished, end: 'open', 'righted' or 'dead' }]
//   open, and nobody knows: lost for good, unless whoever did it owns up. open, and somebody knows: that is the contradiction.

// A village's own book (lives/): `V` is hinterland/js/village.js.
export function inVillage({ b, L }, at = 'village') {
  const E = b.w.events,
    byId = new Map(E.map(e => [e.id, e])),
    off = new Set(E.filter(e => e.kind === 'clearedname' || (e.kind === 'pardoned' && e.more?.how === 'wronged')).flatMap(e => e.why)),
    found = [];
  for (const v of E) {
    if (v.kind !== 'punished') continue;
    const acc = (v.why ?? []).map(i => byId.get(i)).find(x => x?.kind === 'accused'),
      deed = acc?.why?.length ? byId.get(acc.why[0]) : null;
    if (!deed?.by || deed.by === v.to) continue;
    found.push({ v, deed });
  }
  if (!found.length) return [];
  const of = new Map(found.map(o => [o.deed.id, []]));
  for (const k of b.w.knows) if (of.has(k.of) && b.is(k.who)) of.get(k.of).push(k);
  return found.map(({ v, deed }) => {
    const l = of.get(deed.id).map(k => ({ p: k.who, by: L.believed(k).by, sure: k.sure })),
      right = l.filter(o => o.by === deed.by && o.sure > 0.55 && o.p !== deed.by),
      able = right.filter(o => L.age(o.p) >= 15 && !b.get(o.p).ill && L.home(o.p));
    return {
      id: `${at}:${v.id}`, at, day: v.day, for: deed.kind, by: deed.by, to: v.to,
      knows: right.length, self: !!b.is(deed.by), able: able.length, guilty: l.filter(o => o.by === v.to && o.p !== v.to).length,
      end: off.has(v.id) ? 'righted' : b.is(v.to) ? 'open' : 'dead',
    }; // prettier-ignore
  });
}
// A city's judge (base/cases.js). Only the last dozen are kept there, so whoever asks says which they have seen before (seen: a Map, by city and case).
export function inCity(C, seen) {
  for (const c of C.s.last) if (c.end === 'wronged' && !seen.has(`${C.city}:${c.id}`)) seen.set(`${C.city}:${c.id}`, c);
  // heard once more, with whoever it was in their place
  const again = [...C.s.open, ...C.s.last].filter(c => c.thinks === c.by).map(c => c.id),
    out = [];
  for (const [id, c] of seen) {
    if (!id.startsWith(C.city + ':')) continue;
    if (again.includes(c.id)) c.righted = true;
    const l = Object.entries(c.knows).filter(([p, sure]) => sure > 0.55 && p !== c.by && p !== c.thinks && C.is(p));
    out.push({
      id, at: C.city, day: c.done, for: c.kind, by: c.by, to: c.thinks,
      knows: l.length, self: !!C.is(c.by), able: l.length, guilty: C.record(c.thinks).some(r => r.e === c.id) ? 1 : 0,
      end: c.righted ? 'righted' : C.is(c.thinks) ? 'open' : 'dead',
    }); // prettier-ignore
  }
  return out;
}
// What one world comes to, from the last look at every one of them: numbers for measures.mjs.
export function sums(l) {
  const last = [...new Map(l.flat().map(o => [o.id, o])).values()],
    n = f => last.filter(f).length,
    known = o => o.end !== 'righted' && o.knows > 0;
  return {
    'punished for what another did': last.length,
    '  put right': n(o => o.end === 'righted'),
    '  not put right, though somebody alive knows better': n(o => o.end === 'open' && known(o)),
    '    and could say so, and there are some who still think it was them': n(o => o.end === 'open' && known(o) && o.able > 0 && o.guilty > 0),
    '  nobody knows but whoever did it': n(o => o.end === 'open' && !o.knows && o.self),
    '  nobody alive knows': n(o => o.end === 'open' && !o.knows && !o.self),
    '  gone or dead, and it was never put right': n(o => o.end === 'dead'),
  };
}
