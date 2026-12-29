// What becomes of those who settled outside the gates of a town (js/outside.js of a game) once it takes them in: a district of its own. Nobody
// lays it out anew. The ways they trod are its lanes and streets, the wagon ground stays open, whoever had a hut has a house on the same spot, and the town's edge goes
// round it from where it leaves the old one to where it comes back. The old edge and its gate stay where they were, now in the middle of the town.
// Sums only, after base/townplan.js; base/townfill.js fills it with houses.
import { hash } from './random.js';
import { along, beside, long } from './townplan.js';

const { min, max, hypot, atan2, PI } = Math,
  TAU = PI * 2,
  N = 180, // directions looked in from the middle
  ROOM = 13, // metres from the last door to the edge
  LEAST = 9; // houses, or nobody troubles to take them in

// How far out the edge lies in each direction from a point inside it.
const rays = (line, c) =>
  Array.from({ length: N }, (_, i) => {
    const a = (i / N) * TAU,
      dx = Math.cos(a),
      dz = Math.sin(a);
    let far = 0;
    for (let k = 0; k < line.length; k++) {
      const p = line[k],
        q = line[(k + 1) % line.length],
        ex = q[0] - p[0],
        ez = q[1] - p[1],
        d = dx * ez - dz * ex;
      if (!d) continue;
      const t = ((p[0] - c[0]) * ez - (p[1] - c[1]) * ex) / d,
        u = ((p[0] - c[0]) * dz - (p[1] - c[1]) * dx) / d;
      if (t > 0 && u >= 0 && u <= 1) far = max(far, t);
    }
    return far;
  });

const way = (kind, pts, since) => {
  const X = pts.map(p => p[0]),
    Z = pts.map(p => p[1]);
  return { kind, since, pts: pts.map(p => [...p]), long: long(pts), box: [min(...X), max(...X), min(...Z), max(...Z)], district: true }; // prettier-ignore
};

// plan: the town as it was. things, ways: those of the settlement, as settle() gives them. gate: before which of its gates (or null: whichever has most).
// year: when, in the years of the town; day: the same as a day of the game, if it was in the game. far: how far from the middle there may be anything. Returns the plan as it is from then on, or null if there are too few.
export function takeIn(
  plan,
  { things, ways },
  { gate = null, year = 0, day = -1e9, far = plan.far - 30 } = {},
) {
  const homes = o => o.kind === 'hut' || o.kind === 'narrow',
    count = g => things.filter(o => o.gate === g && homes(o)).length;
  gate ??= plan.gates.map((_, i) => i).reduce((a, b) => (count(b) > count(a) ? b : a), 0);
  const G = plan.gates[gate],
    c = plan.about,
    here = things.filter(o => o.gate === gate && hypot(o.x, o.z) < far),
    huts = here.filter(homes);
  if (!G || huts.length < LEAST) return null;

  // ---- its ways: a path that only goes to one door is a doorstep, not a street
  const near = (x, z, r) => here.some(o => hypot(o.x - x, o.z - z) < r),
    trodden = ways
      .filter(
        w => (w.doors > 1 || long(w.pts) > 5) && w.pts.every(p => hypot(...p) < far) && near(...w.pts[0], 6),
      )
      .map(w => way(w.doors > 22 ? 'street' : w.doors > 7 ? 'lane' : 'alley', w.pts, year)) // no wider than those who go there need
      .filter(w => w.long > 3);

  // ---- the new edge, only where the settlement sticks out of the old one
  const before = rays(plan.line, c),
    R = before.slice(),
    reach = (x, z, more) => {
      const d = hypot(x - c[0], z - c[1]),
        a = (atan2(z - c[1], x - c[0]) / TAU + 1) * N,
        s = ((more + 2) / d / TAU) * N;
      for (let k = Math.ceil(a - s); k <= a + s; k++) R[k % N] = max(R[k % N], d + more);
    };
  for (const o of here) reach(o.x, o.z, hypot(o.wide, o.deep) / 2 + ROOM);
  for (const w of trodden) for (let s = 0; s < w.long; s += 4) reach(...along(w.pts, s).slice(0, 2), ROOM);
  for (let t = 0; t < 5; t++)
    for (let i = 0; i < N; i++) {
      const a = R[(i + N - 1) % N],
        b = R[(i + 1) % N];
      R[i] = max(R[i], 0.5 * (a + b) * 0.97); // no bays that a wall would go into and out of again
    }
  const g = ((((atan2(G.z - c[1], G.x - c[0]) / TAU) * N) % N) + N) % N,
    out = i => R[((i % N) + N) % N] - before[((i % N) + N) % N] > 4;
  // a little to either side the gatehouse itself is in front of the line
  let from = Math.round(g),
    to = from;
  while (g - from < N / 3 && (out(from) || out(from - 1) || out(from - 2))) from--;
  while (to - g < N / 3 && (out(to) || out(to + 1) || out(to + 2))) to++;
  if (to - from < 4) return null;
  const at = (i, l = R) => {
      const k = ((i % N) + N) % N,
        a = (k / N) * TAU;
      return [c[0] + Math.cos(a) * l[k], c[1] + Math.sin(a) * l[k]];
    },
    pts = Array.from({ length: to - from + 1 }, (_, i) => at(from + i, i && i < to - from ? R : before)),
    // as few corners as will do
    keep = (a, b) => {
      let m = 0,
        k = -1;
      for (let i = a + 1; i < b; i++) {
        const d = beside([pts[a], pts[b]], ...pts[i])[0];
        if (d > m) ((m = d), (k = i));
      }
      return m > 5 ? [...keep(a, k), ...keep(k, b)] : [a];
    },
    arc = [...keep(0, pts.length - 1), pts.length - 1].map(i => pts[i]),
    turn = p => {
      const a = (atan2(p[1] - c[1], p[0] - c[0]) / TAU) * N - from;
      return ((a % N) + N) % N;
    },
    // the corners of the old edge that are still its corners, in the order they come after the new piece, whichever way that is counted
    rest = plan.line
      .filter(p => turn(p) > to - from + 0.7 && turn(p) < N - 0.7)
      .sort((p, q) => turn(p) - turn(q)),
    line = [...arc, ...rest];
  const grown = Object.assign(Object.create(plan), { line }),
    inside = (x, z, by) => grown.inside(x, z, by),
    lost = plan.gates.filter(
      q => turn([q.x, q.z]) < to - from && inside(q.x, q.z) && beside([...line, line[0]], q.x, q.z)[0] > 7,
    );
  const fresh = [];
  for (const w of plan.ways.filter(w => w.kind === 'road'))
    for (let i = 1; i < w.pts.length; i++) {
      const a = w.pts[i - 1],
        b = w.pts[i],
        on = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        was = inside(...a);
      if (inside(...b) === was) continue;
      let t = 0.05;
      while (t < 1 && inside(...on(t)) === was) t += 0.05;
      const p = on(t);
      if (
        beside(arc, ...p)[0] < 3 &&
        ![...fresh, ...plan.gates].some(q => !lost.includes(q) && hypot(q.x - p[0], q.z - p[1]) < 45)
      )
        // prettier-ignore
        fresh.push({ x: p[0], z: p[1], out: atan2(p[1] - c[1], p[0] - c[0]), year });
    }
  // whoever speaks of the first gate still means the one on the same road
  const next = q => fresh.splice(fresh.indexOf(fresh.reduce((a, b) => (hypot(b.x - q.x, b.z - q.z) < hypot(a.x - q.x, a.z - q.z) ? b : a))), 1)[0]; // prettier-ignore
  grown.gates = plan.gates.map(q => (lost.includes(q) ? fresh.length && next(q) : q)).filter(Boolean);
  grown.gates.push(...fresh);

  // ---- once it is inside, the empty ground between the paths is worth something: whoever wants to live there goes to the nearest way by the shortest
  // bend, and some go on until they come out on another
  let n = 0;
  const r = () => hash(plan.key + 7717 * ((plan.districts?.length ?? 0) + 1), ++n, 2203),
    all = [...plan.ways, ...trodden],
    nearest = (x, z, not) => {
      let b = null;
      for (const w of all) {
        if (w === not) continue;
        const [d, s] = beside(w.pts, x, z);
        if (!b || d < b.d) b = { d, w, at: along(w.pts, s).slice(0, 2) };
      }
      return b;
    },
    X = arc.map(p => p[0]),
    Z = arc.map(p => p[1]),
    bent = (p, q) => {
      const l = hypot(q[0] - p[0], q[1] - p[1]),
        m = Math.ceil(l / 5),
        bow = (r() - 0.5) * 0.5 * l,
        k = 0.3 + 0.4 * r();
      return Array.from({ length: m + 1 }, (_, i) => {
        const t = i / m,
          s = i && i < m ? bow * (t < k ? t / k : (1 - t) / (1 - k)) ** 0.8 : 0;
        return [p[0] + (q[0] - p[0]) * t - ((q[1] - p[1]) / l) * s, p[1] + (q[1] - p[1]) * t + ((q[0] - p[0]) / l) * s]; // prettier-ignore
      });
    },
    dry = l => l.every(p => inside(...p, 5) && !plan.inside(...p) && (!plan.river || beside(plan.river.pts, ...p)[0] > plan.river.wide / 2 + 3)); // prettier-ignore
  for (let i = 0; i < 900; i++) {
    const x = min(...X) + (max(...X) - min(...X)) * r(),
      z = min(...Z) + (max(...Z) - min(...Z)) * r();
    if (!inside(x, z, 9) || plan.inside(x, z) || plan.steep(x, z) > 0.45) continue;
    const a = nearest(x, z);
    if (a.d < 13 || a.d > 34) continue;
    const l = bent([x, z], a.at);
    if (!dry(l.slice(0, -1))) continue;
    const w = way(r() < 0.35 ? 'lane' : 'alley', l, year + 8 * r()),
      b = r() < 0.65 && nearest(x, z, a.w);
    trodden.push(w);
    all.push(w);
    if (b && b.d < 45) {
      const m = bent([x, z], b.at);
      if (dry(m.slice(0, -1))) {
        const v = way(w.kind, m, w.since);
        trodden.push(v);
        all.push(v);
      }
    }
  }
  const open = here.filter(o => o.kind === 'wagons' && inside(o.x, o.z, 8)).map(o => ({ x: o.x, z: o.z, yaw: o.yaw, wide: o.wide, deep: o.deep })), // prettier-ignore
    D = { year, gate: G, ways: trodden, huts: huts.map(o => ({ x: o.x, z: o.z, yaw: o.yaw, wide: o.wide, deep: o.deep, since: o.since })), wells: here.filter(o => o.kind === 'well'), open, arc }; // prettier-ignore
  return Object.assign(grown, {
    before: plan,
    ways: [...plan.ways, ...trodden],
    districts: [...(plan.districts ?? []), D],
    // the old piece of the edge that stands inside from now on
    old: [
      ...(plan.old ?? []),
      { line: plan.line, gates: plan.gates, lost, year: plan.walled, day: plan.day, in: true },
    ],
    walled: year,
    day,
    // it was wanted there before anybody was asked
    want: (x, z) => (plan.inside(x, z) ? plan.want(x, z) : max(plan.want(x, z), 0.3)),
    gap: (x, z, kind, r = 1e9) =>
      min(plan.gap(x, z, kind, r), ...trodden.filter(w => !kind || w.kind === kind).map(w => beside(w.pts, x, z)[0])), // prettier-ignore
  });
}
