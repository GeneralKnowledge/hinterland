// A street (rules.js) as it is written down in a save: the same, in a third of the room. Lists of like things are written as tables, with the names of
// what is in each row only once, and of a day only what is still to come of it. What was kept before there was this comes back as it is.
const LISTS = ['log', 'debts', 'orders'],
  MAPS = ['people', 'houses'],
  TOLD = ['events', 'knows', 'ties', 'things']; // of what goes on between them (stories.js)

class Names {
  list = [];
  #at = new Map();
  of(v) {
    const k = JSON.stringify(v ?? null);
    if (!this.#at.has(k)) this.#at.set(k, this.list.push(v ?? null) - 1);
    return this.#at.get(k);
  }
}
function table(l) {
  const kinds = new Names(),
    rows = l.map(o => {
      const keys = Object.keys(o).filter(k => o[k] !== undefined);
      return [kinds.of(keys), ...keys.map(k => o[k])];
    });
  return { kinds: kinds.list, rows };
}
const untable = ({ kinds, rows }) =>
  rows.map(([n, ...v]) => Object.fromEntries(kinds[n].map((k, i) => [k, v[i]])));

export function pack(s) {
  const o = { ...s, packed: 1 },
    does = new Names();
  if (s.stories) {
    o.stories = { ...s.stories };
    for (const k of TOLD) o.stories[k] = table(s.stories[k]);
  }
  for (const k of LISTS) o[k] = table(s[k]);
  for (const k of MAPS) o[k] = table(Object.values(s[k]));
  o.way = Object.entries(s.way).map(([id, l]) => {
    let i = 0;
    while (i < l.length - 1 && l[i + 1][0] <= s.u) i++;
    // the one before it is where they are coming from
    return [+id, ...l.slice(Math.max(0, i - 1)).flatMap(([t, u, r, a, act, more]) => [t, u, r, a, does.of([act, more])])]; // prettier-ignore
  });
  o.does = does.list;
  return structuredClone(o);
}
export function unpack(o) {
  if (!o?.packed) return o;
  const { packed, does, ...s } = structuredClone(o);
  void packed;
  if (s.stories) for (const k of TOLD) s.stories[k] = untable(s.stories[k]);
  for (const k of LISTS) s[k] = untable(s[k]);
  for (const k of MAPS) s[k] = Object.fromEntries(untable(s[k]).map(v => [v.id, v]));
  s.way = Object.fromEntries(
    s.way.map(([id, ...l]) => {
      const way = [];
      for (let i = 0; i < l.length; i += 5)
        way.push([...l.slice(i, i + 4), ...structuredClone(does[l[i + 4]])]);
      return [id, way];
    }),
  );
  return s;
}
