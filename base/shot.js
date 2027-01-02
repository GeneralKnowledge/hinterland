// Where an arrow that was shot at an animal really goes in, and what comes of it. Nothing is rolled for here except how far off it goes: it flies, meets the body as that
// stands at that moment, bones and all, and goes on inside for as far as it has force; what lies on that way decides.
//   const s = new Shots();
//   s.aim(mark)                              behind the shoulder, where a hunter aims: { x, y, z }, or null for an animal without bones (bodies.js)
//   s.hit(mark, p, way, { depth })           p: where it is as it gets there. undefined: no bones to ask; null: it goes past; otherwise
//                                            { organ, bone, at, way, x, y, z, now: dead where it stands, dies: seconds until it falls, bleeds, slow, lame }
//   s.takes(mark, hit); s.update(dt)         it bleeds, falls when its time is over, or gets better
//   wide({ d, v, own, pull })                how many metres an arrow goes astray, as a rule
// What is known of the real ones: a deer hit in the heart or both lungs runs for five to fifteen seconds and lies within a hundred metres or so; one hit in the liver
// dies within hours, one in the gut may take most of a day, and hunters are told to leave it in peace for that long before they follow; one hit
// in the haunch, the neck above the spine or the shoulder alone mostly lives, and healed deer have been found with the head of an arrow grown over inside them. An hour here is
// a minute and a quarter.
import { Matrix4, Vector3 } from './vendor/three.module.min.js';

const { hypot, max, min, abs, random, sqrt } = Math,
  between = (a, b) => a + (b - a) * random(),
  STEP = 0.025;
// organ: seconds until it falls (none: it lives), how much it bleeds, how much slower it gets
export const ORGANS = {
  brain: { now: true },
  spine: { now: true },
  heart: { dies: [4, 8], bleeds: 1, slow: 0 },
  lungs: { dies: [8, 20], bleeds: 1, slow: 0.1 },
  throat: { dies: [8, 18], bleeds: 1, slow: 0.1 },
  liver: { dies: [50, 110], bleeds: 0.5, slow: 0.3 },
  gut: { dies: [150, 320], bleeds: 0.16, slow: 0.35 },
  flesh: { bleeds: 0.35, slow: 0.25, heals: 160 },
  leg: { bleeds: 0.4, slow: 0.45, heals: 420, lame: true },
  face: { bleeds: 0.2, slow: 0.05, heals: 90 },
  graze: { bleeds: 0.12, slow: 0, heals: 40 },
};
export const wide = ({ d = 20, v = 0, own = 0, pull = 1 }) =>
  0.03 + 0.0042 * d + 0.03 * v + 0.03 * own + 0.28 * (1 - pull);
// One of many throws at a disc: most of them near the middle.
export const astray = (s, r = random) => {
  const g = () => (r() + r() + r() - 1.5) * 1.15 * s * 1.25;
  return [g(), g(), g()];
};

// The parts of a body as it stands at ease: which loft, which bone it goes with, and between which heights or lengths.
const parts = new WeakMap();
function partsOf(rig) {
  let l = parts.get(rig);
  if (l) return l;
  l = [];
  const { J, H, lofts } = rig,
    all = p => lofts.filter(o => o.part === p),
    [trunk] = all('trunk');
  if (!trunk || !J.arm0) return null;
  l.push({ loft: trunk, bone: 'chest', trunk: true, to: p => p[2] < J.chest[2] + 0.04 * H });
  l.push({ loft: trunk, bone: 'loin', trunk: true, to: p => p[2] >= J.chest[2] + 0.04 * H && p[2] < J.pelvis[2] }); // prettier-ignore
  l.push({ loft: trunk, bone: 'pelvis', trunk: true, to: p => p[2] >= J.pelvis[2] });
  for (const loft of all('neck'))
    l.push({ loft, bone: 'neck', neck: true, to: p => p[2] < J.neck[2] - 0.03 * H });
  for (const n of ['head', 'jaw']) for (const loft of all(n)) l.push({ loft, bone: 'head', head: true, to: () => true }); // prettier-ignore
  const limb = (name, bones) =>
    all(name).forEach((loft, i) =>
      bones.forEach((b, k) => {
        const hi = k ? J[b + i][1] : 9,
          lo = bones[k + 1] ? J[bones[k + 1] + i][1] : -9;
        l.push({ loft, bone: b + i, limb: k ? 'low' : 'high', to: p => p[1] <= hi && p[1] > lo });
      }),
    );
  limb('fore', ['arm', 'fore', 'cannon']);
  limb('hind', ['thigh', 'shin', 'shank']);
  parts.set(rig, l);
  return l;
}
// What lies inside the trunk at a point of it, in the space of the animal at ease.
export function inside({ J, H }, [x, y, z]) {
  const L = J.thigh0[2] - J.arm0[2],
    s = (z - J.arm0[2]) / L, // 0 at the point of the shoulder, 1 at the hip
    low = J.fore0[1],
    back = z < J.chest[2] ? J.chest[1] + ((J.neck[1] - J.chest[1]) * (z - J.chest[2])) / (J.neck[2] - J.chest[2]) : z < J.pelvis[2] ? (J.chest[1] + J.pelvis[1]) / 2 : J.pelvis[1], // prettier-ignore
    t = (y - low) / (back - low), // 0 at the elbow, 1 at the spine
    w = x / H;
  if (s > -0.05 && s < 1.05 && abs(t - 1) < 0.09 && abs(w) < 0.03) return 'spine';
  if (t > 0.95) return null;
  const e = (S, T, a, b) => ((s - S) / a) ** 2 + ((t - T) / b) ** 2 + (w / 0.1) ** 2 < 1;
  if (e(0.23, 0.3, 0.09, 0.2)) return 'heart';
  if (e(0.3, 0.6, 0.23, 0.38)) return 'lungs';
  if (e(0.56, 0.5, 0.08, 0.36)) return 'liver';
  if (e(0.75, 0.42, 0.18, 0.42)) return 'gut';
  return null;
}
const WORST = ['spine', 'heart', 'lungs', 'liver', 'gut'];

export class Shots {
  constructor() {
    this.list = [];
    this.v = new Vector3();
  }
  #rig(mark) {
    const { bodies } = mark.of ?? {},
      b = mark.id;
    if (!bodies?.rowOf?.has(b)) return null;
    const S = bodies.bent[b.kind],
      f = S && (S.forms[b.head ?? 0] ?? S.forms[0]);
    return f && partsOf(f.rig) ? { bodies, b, rig: f.rig } : null;
  }
  #place(R, bone, p) {
    const m = R.bodies.bone(R.b, bone, new Matrix4()),
      { at } = R.bodies;
    if (!m) return null;
    const v = this.v.set(...p).applyMatrix4(m);
    return { x: v.x + at.x, y: v.y + at.y, z: v.z + at.z };
  }
  aim(mark) {
    const R = this.#rig(mark);
    if (!R) return null;
    const { J } = R.rig;
    return this.#place(R, 'chest', [0, J.fore0[1] + 0.5 * (J.chest[1] - J.fore0[1]), J.arm0[2] + 0.28 * (J.thigh0[2] - J.arm0[2])]); // prettier-ignore
  }
  hit(mark, p, way, { depth = 0.36 } = {}) {
    const R = this.#rig(mark);
    if (!R) return undefined;
    const { bodies, rig } = R,
      { at } = bodies,
      l = partsOf(rig).map(o => {
        const m = bodies.bone(R.b, o.bone, new Matrix4()),
          k = m && hypot(m.elements[0], m.elements[1], m.elements[2]);
        return m && { ...o, m: m.invert(), k };
      });
    const local = (o, s) =>
        this.v.set(p.x - at.x + way[0] * s, p.y - at.y + way[1] * s, p.z - at.z + way[2] * s).applyMatrix4(o.m).toArray(), // prettier-ignore
      deep = (o, s) => {
        const q = local(o, s);
        return o.to(q) ? o.loft.d(...q) * o.k : 9;
      };
    let from = null,
      first = null;
    for (let s = -1.4; s < 1.2 && !first; s += STEP)
      for (const o of l) {
        if (!o) continue;
        const d = deep(o, s);
        if (d < 0 && (!first || d < first.d)) first = { o, d, s };
      }
    if (!first) return null;
    from = first.s;
    // on through it, for as far as it goes
    let organ = null,
      inner = 0,
      most = 0;
    const { J, H } = rig,
      { o } = first;
    for (let s = from; s < from + depth; s += STEP) {
      let body = null,
        d = 0;
      for (const q of l) {
        const e = q ? deep(q, s) : 0;
        if (e < d) ((d = e), (body = q));
      }
      if (!body) {
        if (s > from + 0.12) break;
        continue;
      }
      inner += STEP;
      most = max(most, -d);
      const q = local(body, s);
      let what = null;
      if (body.trunk) what = inside(rig, q);
      else if (body.neck) {
        // the bones run up through it, and the windpipe below them
        const k = max(0, min(1, (q[2] - J.neck[2]) / (J.head[2] - J.neck[2]))),
          y = J.neck[1] + (J.head[1] - J.neck[1]) * k ** 1.3;
        if (abs(q[1] - y) < 0.035 * H && abs(q[0]) < 0.03 * H) what = 'spine';
        else if (q[1] < y - 0.06 * H && q[1] > y - 0.13 * H && abs(q[0]) < 0.035 * H) what = 'throat';
      } else if (body.head && hypot(q[0], q[1] - J.head[1], q[2] - J.head[2] + 0.02 * H) < 0.075 * H) what = 'brain'; // prettier-ignore
      if (what && (!organ || WORST.indexOf(what) < WORST.indexOf(organ))) organ = what;
      if (what === 'spine' || what === 'brain') break;
    }
    const whole = inner >= min(0.05, 0.05 * H + 0.01) && most > 0.012;
    organ ??= !whole ? 'graze' : o.head ? 'face' : o.limb === 'low' ? 'leg' : 'flesh';
    const K = ORGANS[organ],
      a = local(o, from),
      b = local(o, from + 1),
      w = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      n = sqrt(w[0] ** 2 + w[1] ** 2 + w[2] ** 2) || 1;
    return { organ, bone: o.bone, at: a, way: w.map(v => v / n), k: o.k, size: H, low: o.limb === 'low', now: !!K.now, dies: K.dies ? between(...K.dies) : 0, bleeds: K.bleeds ?? 1, slow: K.slow ?? 0, heals: K.heals ?? 0, lame: !!K.lame, x: p.x + way[0] * from, y: p.y + way[1] * from, z: p.z + way[2] * from }; // prettier-ignore
  }
  // What it does to it from now on.
  takes(mark, h) {
    const { of, id: b } = mark;
    b.wound = h.organ;
    b.bleeds = max(b.bleeds ?? 0, h.bleeds);
    b.hurt = max(b.hurt ?? 0, h.slow);
    if (h.lame) b.lame = true;
    if (h.now) return;
    this.list = this.list.filter(o => o.b !== b || (o.dies && (!h.dies || o.dies < h.dies)));
    if (this.list.some(o => o.b === b)) return;
    this.list.push({ of, b, dies: h.dies, heals: h.heals, t: 0, bleeds: b.bleeds, slow: b.hurt });
    if (this.list.length > 40) this.list.shift();
  }
  update(dt) {
    this.list = this.list.filter(o => {
      const { b, of } = o;
      o.t += dt;
      if (b.fall) return false;
      if (o.dies) {
        if (o.t < o.dies) {
          // the last seconds are slower ones
          if (o.dies < 30) b.hurt = max(b.hurt, 0.5 * (o.t / o.dies) ** 2);
          return true;
        }
        of.struck?.({ x: b.x, z: b.z }, 0, 1e3, 99, { of, id: b });
        return !b.fall && o.t < o.dies + 60; // nobody sees it just now
      }
      const k = max(0, 1 - o.t / o.heals);
      b.bleeds = o.bleeds * k * k;
      b.hurt = o.slow * k;
      if (!k) b.lame = false;
      return k > 0;
    });
  }
}
