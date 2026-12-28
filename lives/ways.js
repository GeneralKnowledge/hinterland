// What a grown world knows of its ground, as far as the days need it: which places have a way between them, and a small map to look at.
// `lay` writes it into the finished world, so nothing has to be asked of the generator later.
const WET = 2; // history/land.js: from here on it is a river, a lake or the sea

export function lay(world, o) {
  const n = o.land.n,
    at = c => [(c % n) * 100, Math.floor(c / n) * 100],
    live = new Set(world.places.filter(p => p.end === null).map(p => p.id));
  world.rest.roads = (o.state?.links ?? [])
    .map(([, l]) => ({ a: 's' + l.a, b: 's' + l.b, way: Array.from(l.way, at) }))
    .filter(l => live.has(l.a) && live.has(l.b));
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
    kind = bytes(o.land.kind.d ?? o.land.kind),
    wood = bytes(o.land.wood.d ?? o.land.wood),
    top = wood.reduce((a, v) => Math.max(a, v), 1);
  let look = '';
  for (let y = 0; y < n; y += 2)
    for (let x = 0; x < n; x += 2) {
      const i = y * n + x;
      look += kind[i] >= WET ? (kind[i] === WET ? 'r' : 'w') : wood[i] / top > 0.45 ? 'f' : '.';
    }
  world.rest.map = { n: Math.ceil(n / 2), cell: 200, look };
  return world;
}

// The ways as a net. Each knows how long it is and where one is after so many metres.
export class Ways {
  constructor(b) {
    this.b = b;
    this.from = new Map();
    this.found = new Map();
    let roads = b.w.rest.roads;
    if (!roads) {
      // a world from before the ways were kept: straight lines between neighbours
      const l = b.w.places.filter(p => p.end === null && p.kind !== 'camp');
      roads = l.flatMap((p, i) => l.slice(i + 1).filter(q => far(p.at, q.at) < 5000).map(q => ({ a: p.id, b: q.id, way: [p.at, q.at] }))); // prettier-ignore
      b.w.rest.roads = roads;
    }
    roads.forEach((r, i) => {
      const long = r.way.reduce((a, q, k) => (k ? a + far(q, r.way[k - 1]) : 0), 0);
      for (const [x, y] of [[r.a, r.b], [r.b, r.a]]) this.from.set(x, [...(this.from.get(x) ?? []), { to: y, i, long }]); // prettier-ignore
    });
  }
  // The shortest ways from a place to all others within reach: place -> { long, by: the places on the way }. Nobody goes through a camp or a deserted place.
  reach(s) {
    if (this.found.has(s)) return this.found.get(s);
    const done = new Map(),
      open = new Map([[s, { long: 0, by: [s] }]]);
    while (open.size) {
      const [x, o] = [...open].reduce((a, c) => (c[1].long < a[1].long ? c : a));
      open.delete(x);
      done.set(x, o);
      const p = this.b.get(x);
      if (x !== s && (p.end !== null || p.kind === 'camp')) continue;
      for (const l of this.from.get(x) ?? []) {
        const long = o.long + l.long;
        if (done.has(l.to) || long > 20000 || (open.get(l.to)?.long ?? Infinity) <= long) continue;
        open.set(l.to, { long, by: [...o.by, l.to] });
      }
    }
    this.found.set(s, done);
    return done;
  }
  // The line on the ground through these places, in order.
  line(by) {
    const out = [this.b.get(by[0]).at];
    for (let i = 1; i < by.length; i++) {
      const r = this.b.w.rest.roads.find(
          q => (q.a === by[i - 1] && q.b === by[i]) || (q.b === by[i - 1] && q.a === by[i]),
        ),
        l = r ? [...r.way] : [this.b.get(by[i]).at];
      if (r && far(l[0], out.at(-1)) > far(l.at(-1), out.at(-1))) l.reverse();
      out.push(...l);
    }
    return out;
  }
  changed() {
    this.found.clear();
  }
}
export const far = (p, q) => Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2);
