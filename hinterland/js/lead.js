// How a band that has somewhere to be goes there: by the road where that is quicker, and from the road on through the wood, round what is in the way.
// base/trade.js asks for it (set.lead) when somebody is near enough to see them; far from everybody it goes by the straight distance, which costs nothing.
import { CITIES } from './lands.js';
import { over } from './map.js';
import { cities } from './cities.js';

const { hypot } = Math,
  SLOW = 1.5, // a metre through the wood takes as long as so many on a road (PATH and WOOD in base/trade.js)
  BENDS = 1.15, // and a way there is so much longer than a straight line
  FAR = 1800; // more than that at a time nobody plans, and it would take long to find
const D = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);

// from, to: [x, z]. Comes back as [x, z, 1 if the piece that ends here is a road], the first being `from`.
// Whoever sets out from inside a city, or wants to get into one, goes by its streets and through a gate.
export function lead(trade, from, to) {
  const [a, b] = [from, to].map(q => CITIES.find(c => cities[c.id] && cities[c.id].outside(q[0] - c.x, q[1] - c.z) <= 0)); // prettier-ignore
  if (a === b) return country(trade, from, to);
  const by = (c, here, far) => cities[c.id].leave([here[0] - c.x, here[1] - c.z], [far[0] - c.x, far[1] - c.z]).map(([x, z]) => [x + c.x, z + c.z]), // prettier-ignore
    out = a ? by(a, from, to) : [],
    into = b ? by(b, to, from).reverse() : [],
    l = country(trade, out.at(-1) ?? from, into[0] ?? to);
  // over paving one goes as on a road
  return [...(a ? [[...from, 0]] : []), ...out.slice(0, -1).map(q => [...q, 1]), ...(a ? [[...l[0].slice(0, 2), 1], ...l.slice(1)] : l), ...into.slice(1).map(q => [...q, 1]), ...(b ? [[...to, 1]] : [])]; // prettier-ignore
}
function country(trade, from, to) {
  const wood = (a, b) => {
      if (D(a, b) < 25) return [[...b, 0]];
      const n = Math.ceil(D(a, b) / FAR),
        l = [];
      let last = a;
      for (let i = 1; i <= n; i++) {
        const q = i === n ? b : [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
        l.push(...over(last, q).slice(1).map(o => [o[0], o[1], 0])); // prettier-ignore
        last = q;
      }
      l[l.length - 1] = [...b, 0];
      return l;
    },
    straight = D(from, to) * BENDS * SLOW,
    A = trade.nearest(...from),
    B = trade.nearest(...to),
    legs = (A.d + B.d) * BENDS * SLOW;
  let road = null;
  if (legs < straight) {
    if (A.i === B.i) road = { long: Math.abs(A.m - B.m), l: [[A.i, A.m, B.m]] };
    else {
      const wa = trade.ways[A.i],
        wb = trade.ways[B.i];
      for (const [a, m, x] of [
        [wa.a, A.m, 0],
        [wa.b, wa.long - A.m, wa.long],
      ])
        // prettier-ignore
        for (const [b, n, y] of [[wb.a, B.m, 0], [wb.b, wb.long - B.m, wb.long]]) { // prettier-ignore
          const r = a === b ? [] : trade.route(a, b);
          if (!r || r.some(([i]) => i === A.i || i === B.i)) continue;
          const long = m + n + r.reduce((v, [i]) => v + trade.ways[i].long, 0);
          if (!road || long < road.long)
            road = { long, l: [[A.i, A.m, x], ...r.map(([i, on]) => (on ? [i, 0, trade.ways[i].long] : [i, trade.ways[i].long, 0])), [B.i, y, B.m]] }; // prettier-ignore
        }
    }
  }
  if (!road || legs + road.long > straight) return [[...from, 0], ...wood(from, to)];
  const l = [];
  for (const [i, a, b] of road.l) {
    const { d, way } = trade.ways[i],
      s = Math.sign(b - a) || 1,
      p = trade.on(i, a),
      q = trade.on(i, b),
      mid = way.filter((_, k) => (d[k] - a) * s > 0.5 && (b - d[k]) * s > 0.5);
    if (s < 0) mid.reverse();
    for (const o of [[p.x, p.z], ...mid.map(o => [o[0], o[1]]), [q.x, q.z]])
      if (!l.length || D(l.at(-1), o) > 0.5) l.push([...o, 1]);
  }
  const on = l[0].slice(0, 2);
  l[0] = [...on, 0];
  return [
    [...from, 0],
    ...(D(from, on) > 1 ? wood(from, on) : []),
    ...l.slice(1),
    ...wood(l.at(-1).slice(0, 2), to),
  ];
}
