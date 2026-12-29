// Shutting in animals. Nobody draws a circle: whoever builds a pen begins with what is there already, the house wall, a tree, a boulder, and shuts the gaps
// between, each with whatever is nearest to hand. Many ways round are tried, the one with the least left to build is taken, and the judge says whether an
// animal really can't get out. A stretch that gives way later is shut with something else.
import { part } from './yard.js';
import { FINDS, MATTER } from './matter.js';
import { add, sub, len, long } from './form.js';
import { Measured } from './judge.js';
import { kindOf } from './invent.js';

const { max, min, abs, PI, hypot, round } = Math,
  KIND = {
    goats: { area: 1.5, high: 1.12, g: 0.13, say: 'goat' },
    geese: { area: 0.7, high: 0.85, g: 0.07, say: 'goose' },
  };
const G = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
const area = P =>
  abs(P.reduce((s, p, i) => s + p[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * p[1], 0)) / 2;

export function pen(y, need, h) {
  const r = y.r,
    K = KIND[need.what],
    A = max(4, need.much * K.area),
    R = Math.sqrt(A / PI),
    side = [[-2.6, 0.3], [2.6, 0.3]], // the two back corners of the house front, seen from the yard
    anchors = [...y.rocks.map(q => ({ p: [q.x, q.z], k: 'rock', r: q.r })), { p: [y.tree.x, y.tree.z], k: 'tree', r: 0.25 }, ...[[-2.6, 0.3], [2.6, 0.3], [-2.6, 3.9], [2.6, 3.9]].map(p => ({ p, k: 'house', r: 0 }))]; // prettier-ignore
  const all = [];
  for (let i = 0; i < 160; i++) {
    const a0 = anchors[Math.floor(r() * anchors.length)],
      w = r() * 6.283,
      C = [a0.p[0] + Math.cos(w) * R * 0.95, a0.p[1] + Math.sin(w) * R * 0.95],
      n = 6 + Math.floor(r() * 4),
      f = [r() * 6.28, r() * 6.28],
      P = [];
    let free = 0;
    for (let k = 0; k < n; k++) {
      // paced out by eye: longer one way than the other, and never the same distance twice
      const t = (k / n) * 6.283 + 0.35 * (r() - 0.5),
        d = R * (1 + 0.26 * Math.sin(t + f[0]) + 0.14 * Math.sin(2 * t + f[1]) + 0.1 * (r() - 0.5));
      let p = [C[0] + Math.cos(t) * d, C[1] + Math.sin(t) * d],
        on = null;
      const q = anchors.map(o => [G(o.p, p) - o.r, o]).sort((a, b) => a[0] - b[0])[0];
      if (q[0] < 1 && !P.some(v => v.on === q[1])) {
        on = q[1];
        const l = G(on.p, C) || 1;
        p = on.k === 'house' ? [...on.p] : on.p.map((v, j) => v + ((C[j] - v) / l) * on.r * 0.55);
      }
      P.push({ p, on });
    }
    const pts = P.map(v => v.p),
      S = area(pts);
    if (S < A * 0.85 || S > A * 1.8) continue;
    // nothing may stand in it, the house least of all, and the way to the door stays open
    const inside = (x, z) => {
      let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if (pts[i][1] > z !== pts[j][1] > z && x < ((pts[j][0] - pts[i][0]) * (z - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c; // prettier-ignore
      return c;
    };
    if (
      pts.some(
        p =>
          (abs(p[0]) < 1 && p[1] > -8) ||
          (abs(p[0]) < 2.5 && p[1] > 0.45 && p[1] < 3.8) ||
          abs(p[0]) > 10 ||
          p[1] < -13 ||
          p[1] > 4.2,
      )
    )
      continue;
    if (pts.some((p, k) => { const q = pts[(k + 1) % n]; return p[0] * q[0] < 0 && max(p[1], q[1]) > -8; })) continue; // prettier-ignore
    if (y.things.some(t => t.state !== 'gone' && (inside(t.at.cx, t.at.cz) || pts.some((p, k) => { const q = pts[(k + 1) % n], u = max(0, min(1, ((t.at.cx - p[0]) * (q[0] - p[0]) + (t.at.cz - p[1]) * (q[1] - p[1])) / (G(p, q) ** 2 || 1))); return hypot(p[0] + (q[0] - p[0]) * u - t.at.cx, p[1] + (q[1] - p[1]) * u - t.at.cz) < t.at.r * 0.8; })))) continue; // prettier-ignore
    // along the house there is nothing to build
    let work = 0;
    P.forEach((v, k) => {
      const q = P[(k + 1) % n],
        along = v.on?.k === 'house' && q.on?.k === 'house';
      v.free = along;
      if (along) free += G(v.p, q.p);
      else work += G(v.p, q.p);
    });
    const v = work - free * 0.6 - P.filter(q => q.on).length * 1.1 + G(C, [0, 0]) * 0.12 + r();
    all.push({ v, P, S, C, work, free });
  }
  // the easiest that really keeps them in
  for (const w of all.sort((p, q) => p.v - q.v).slice(0, 6)) {
    const t = raise(y, need, h, K, w);
    if (t) return t;
  }
  return null;
}
function raise(y, need, h, K, { P, C }) {
  const r = y.r,
    heap = y.heap(),
    L = [],
    used = [],
    dry = y.place === 'valley' ? 0.62 : 0.3, // stony ground is where stone walls are
    main = r() < dry ? 'wall' : r() < 0.5 - 0.25 * h.means ? 'woven' : 'rails',
    n = P.length;
  // the gate goes where it is nearest to the house door
  let gate = -1,
    near = 1e9;
  P.forEach((v, k) => {
    const q = P[(k + 1) % n],
      d = G([(v.p[0] + q.p[0]) / 2, (v.p[1] + q.p[1]) / 2], [0, 0]);
    if (!v.free && G(v.p, q.p) > 1.3 && d < near) [near, gate] = [d, k];
  });
  P.forEach((v, k) => {
    const q = P[(k + 1) % n];
    if (v.free) return;
    const a = v.p.map((x, j) => x - C[j]),
      b = q.p.map((x, j) => x - C[j]),
      m = max(1, round(G(a, b) / 1.7));
    for (let i = 0; i < m; i++) {
      const s = (i + (i ? 0.2 * (r() - 0.5) : 0)) / m,
        e = i + 1 < m ? (i + 1) / m : 1,
        A = a.map((x, j) => x + (b[j] - x) * s),
        B = a.map((x, j) => x + (b[j] - x) * e);
      close(L, A, B, k === gate && i === m >> 1 ? 'gate' : main, { y, h, K, heap, used, dry });
    }
    if (main !== 'wall' || k === gate) L.push(post(A2(a), K.high * (1.05 + 0.15 * r()), r));
  });
  const t = y.thing(L, { need, name: `${K.say} pen`, pen: true, room: need.much, K });
  t.at = { x: C[0], z: C[1], yaw: 0, r: max(...P.map(v => G(v.p, C))), cx: C[0], cz: C[1] };
  t.shape = P.map(v => [...v.p, v.on?.k ?? null, !!v.free]);
  t.fixed = [...y.rocks.map(q => ({ c: [q.x - C[0], 0.5, q.z - C[1]], a: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], h: [q.r * 0.8, 0.7, q.r * 0.8], i: -1 })), { c: [-C[0], 1.3, 2.1 - C[1]], a: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], h: [2.6, 1.3, 1.8], i: -1 }, { c: [y.tree.x - C[0], 1, y.tree.z - C[1]], a: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], h: [0.24, 1.2, 0.24], i: -1 }]; // prettier-ignore
  t.kept = keeps(t);
  if (!t.kept || t.kept.area < need.much * K.area * 0.5) {
    y.things.pop();
    return null;
  }
  const names = [];
  for (const f of used) {
    names.push(f.t.odd ? f.t.name : `a piece of ${y.old(f.t, h)}`);
    y.rob(f.t, [f.i], h, t);
    y.known.pieces++;
    t.of ??= f.t.id;
  }
  const ons = [...new Set(P.map(v => v.on?.k).filter(Boolean))].map(
    k => ({ house: 'the house wall', rock: 'the boulders', tree: 'the tree' })[k],
  );
  y.known.made++;
  y.note(t, 'made', h, { job: `keep ${need.much} ${need.what} in`, why: `between ${ons.join(' and ') || 'nothing but the open yard'}${names.length ? `, with ${[...new Set(names)].map(n => (names.filter(m => m === n).length > 1 ? n.replace(/^an? (.*)/, (_, w) => `${names.filter(m => m === n).length} ${w}s`) : n)).join(' and ')}` : ''}` }); // prettier-ignore
  y.say(`${h.name} fenced in ${need.much} ${need.what}${ons.length ? `, building on from ${ons.join(' and ')}` : ''}${names.length ? `. In the fence: ${names.join(' and ')}` : ''}`, t, h); // prettier-ignore
  return t;
}
const A2 = a => [a[0], 0, a[1]];
const post = (p, high, r) => ({ form: 'pole', of: 'oak', a: [p[0], -0.4, p[2]], b: [p[0] + 0.07 * (r() - 0.5), high, p[2] + 0.07 * (r() - 0.5)], r: 0.045, job: 'post' }); // prettier-ignore

// Shuts one stretch, from A to B ([x, z]).
function close(L, A, B, how, { y, K, heap, used, h }) {
  const r = y.r,
    l = G(A, B),
    a = A2(A),
    b = A2(B),
    n = [-(B[1] - A[1]) / l, 0, (B[0] - A[0]) / l],
    H = K.high,
    side = `${L.length}`,
    f =
      how !== 'wall' || r() < 0.2
        ? heap.find(f => {
            const k = kindOf(f);
            return !used.some(u => u === f || u.t === f.t) && k.form === 'panel' && !k.single && k.size[0] >= l * 0.92 && k.size[0] < l * 1.8 && k.size[1] > H * 0.36 && (k.gap ?? 0) < K.g * 2 && r() < h.thrift; // prettier-ignore
          })
        : null;
  if (f) {
    const k = kindOf(f),
      w = k.size[1];
    used.push(f);
    L.push({ form: 'panel', of: k.of, a: [a[0], w / 2 + 0.03, a[2]], b: [b[0], w / 2 + 0.03 + 0.05 * (r() - 0.5), b[2]], w, t: k.size[2], n, gap: k.gap, job: 'wall', from: { what: f.what, id: f.id, of: f.t.id }, side, worn: 0.4 }); // prettier-ignore
    // too low on its own: poles above it
    for (let u = w + 0.16; u < H; u += K.g * 1.7) L.push({ form: 'pole', of: 'hazel', a: [a[0], u, a[2]], b: [b[0], u + 0.05 * (r() - 0.5), b[2]], r: 0.026, job: 'rail', side }); // prettier-ignore
    L.push(post(b, H * 1.08, r));
    return;
  }
  if (how === 'gate') {
    const g = 0.03;
    for (let u = 0.2; u < H; u += K.g * 1.65)
      L.push({
        form: 'pole',
        of: 'pine',
        a: [a[0], u, a[2]],
        b: [b[0], u, b[2]],
        r: 0.03,
        job: 'gate',
        side,
      });
    L.push(
      {
        form: 'pole',
        of: 'pine',
        a: [a[0], 0.16, a[2]],
        b: [b[0], H - 0.1, b[2]],
        r: 0.026,
        job: 'gate',
        side,
      },
      post(b, H * 1.15, r),
      post(a, H * 1.15, r),
    );
    return void g;
  }
  if (how === 'wall') {
    const c = [(a[0] + b[0]) / 2, (H * 1.0) / 2, (a[2] + b[2]) / 2];
    L.push({
      form: 'stone',
      of: 'stone',
      c,
      s: [l + 0.16, H * (0.96 + 0.12 * r()), 0.42],
      yaw: Math.atan2(-(b[2] - a[2]), b[0] - a[0]),
      job: 'drystone',
      side,
    });
  } else if (how === 'woven')
    L.push({ form: 'panel', of: 'wicker', a: [a[0], H / 2 + 0.02, a[2]], b: [b[0], H / 2 + 0.02, b[2]], w: H * (0.94 + 0.1 * r()), t: 0.05, n, gap: 0.02, job: 'wall', side }, post(b, H * 1.1, r)); // prettier-ignore
  else {
    for (let u = 0.16; u < H; u += K.g * (1.5 + 0.3 * r())) L.push({ form: 'pole', of: MATTER.oak && r() < 0.5 ? 'oak' : 'pine', a: [a[0], u + 0.06 * (r() - 0.5), a[2]], b: [b[0], u + 0.06 * (r() - 0.5), b[2]], r: 0.03 + 0.012 * r(), job: 'rail', side }); // prettier-ignore
    L.push(post(b, H * 1.1, r));
  }
}
// Whether an animal stays in, by the judge: the house, the boulders and the tree count as well.
export function keeps(t) {
  const m = new Measured(t.pieces);
  m.L = [...m.L, ...t.fixed.map(b => ({ ...b, d: 2000, gap: 0, soft: false }))];
  const c = m.hold(t.K.g, { cell: 0.11, high: t.K.high + 0.3 });
  return c ? { area: (c.litres / 1000) / max(0.3, c.hi[1] - c.lo[1]), high: c.mouth } : null; // prettier-ignore
}
export function mendPen(y, t, i, h) {
  const p = t.pieces[i],
    r = y.r,
    side = p.side,
    all = side === undefined ? [p] : t.pieces.filter(q => q.side === side),
    f =
      p.a &&
      side !== undefined &&
      y.heap().find(f => {
        const k = kindOf(f);
        return (
          k.form === 'panel' &&
          !k.single &&
          k.size[0] >= long(p) * 0.9 &&
          k.size[0] < long(p) * 2 &&
          k.size[1] > 0.38
        );
      });
  if (!t.need) {
    // nobody keeps anything in it: it simply goes
    t.pieces = t.pieces.filter(q => q !== p);
    t.state = 'ruin';
    y.note(t, 'broke', h, { why: `its ${part(p)} fell` });
    return;
  }
  if (f && r() < h.thrift) {
    const L = [],
      A = [p.a[0], p.a[2]],
      B = [p.b[0], p.b[2]];
    const used = [];
    close(L, A, B, 'x', { y: { r: () => 0.1 }, K: t.K, heap: [f], used, h: { thrift: 1 } });
    if (used.length) {
      L.forEach(q => q.side !== undefined && (q.side = side));
      const say = f.t.odd ? f.t.name : `a piece of ${y.old(f.t, h)}`;
      t.pieces = [...t.pieces.filter(q => !all.includes(q)), ...L];
      y.rob(f.t, [f.i], h, t);
      y.known.pieces++;
      y.note(t, 'mended', h, { job: t.past.at(-1).job, why: `a stretch fell, and ${say} was put across` });
      return void y.say(`A stretch of the ${t.name} fell, and ${h.name} shut it with ${say}`, t, h);
    }
  }
  t.pieces = t.pieces.map(q => (q === p ? { ...p, worn: 0, from: undefined } : q));
  y.note(t, 'mended', h, { job: t.past.at(-1).job, why: `a new ${part(p)}` });
}
export { FINDS, add, sub, len };
