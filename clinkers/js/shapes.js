// What they are made of. Three ways they could look (`BREEDS`), each a set of parts in their own frame: x to their right, y up, z the way they face,
// in metres, with the hips at the origin. None of it is taken from a person: how they are joined, how they stand and how long their limbs are is their own.
import * as THREE from 'base/vendor/three.module.min.js';
import { mergeGeometries } from './merge.js';
import { Mould, frame, unit, add } from 'base/flesh.js';
import { KIND } from './look.js';

const both = f => [-1, 1].forEach(f);
// One stuff for a whole part.
export function of(g, k) {
  const a = g.attributes.aLook,
    n = g.attributes.position.count;
  const b = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    b[i * 2] = a ? a.getX(i) : 1;
    b[i * 2 + 1] = k;
  }
  g.setAttribute('aLook', new THREE.BufferAttribute(b, 2));
  g.deleteAttribute('uv');
  return g;
}
export const join = list => mergeGeometries(list.map(g => (g.index ? g : withIndex(g))));
function withIndex(g) {
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
}
const M = (lo, hi, c = 0.012) => new Mould(lo, hi, c);
const ball = (r, p, k, s = [1, 1, 1], seg = 10) =>
  of(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)).scale(...s).translate(...p), k);
export const bar = (a, b, r, k, r2 = r, seg = 7) => {
  const v = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)),
    g = new THREE.CylinderGeometry(r2, r, v.length(), seg, 1);
  g.translate(0, v.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()));
  return of(g.translate(...a), k);
};
export const box = (p, s, k, turn) => {
  const g = new THREE.BoxGeometry(...s);
  if (turn) g.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]);
  return of(g.translate(...p), k);
};
export const turned = (points, k, seg = 12) =>
  of(
    new THREE.LatheGeometry(
      points.map(p => new THREE.Vector2(...p)),
      seg,
    ),
    k,
  );

// A hand: n fingers and, across from them, a thumb. spade: broad with claws for digging.
function hand(n, { long = 0.1, thick = 0.013, wide = 0.036, spade = 0 } = {}) {
  const m = M([-0.11, -0.05, -0.05], [0.12, 0.24, 0.05], 0.0085);
  m.egg([0, 0.045, 0], [wide, 0.056, 0.022], 0.02);
  m.bone([0, -0.03, 0], [0, 0.02, 0], 0.022, 0.024, 0.02);
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0,
      x = u * wide * 0.85,
      l = long * (1 - 0.18 * Math.abs(u)),
      k = [x * 1.15, 0.085, 0.004],
      e = [x * (1.35 + 0.2 * spade), 0.085 + l * 0.55, 0.006],
      t = [x * (1.4 + 0.35 * spade), 0.085 + l, -0.006];
    m.bone([x * 0.8, 0.045, 0.002], k, thick, thick * 1.25, 0.014);
    m.bone(k, e, thick * 1.1, thick * 1.15, 0.006);
    m.bone(e, t, thick * 1.15, spade ? thick * 0.55 : thick * 0.85, 0.005);
  }
  m.bone([wide * 0.6, 0.015, -0.006], [wide * 1.55, 0.055, -0.016], thick * 1.2, thick * 1.15, 0.014);
  m.bone([wide * 1.55, 0.055, -0.016], [wide * 1.75, 0.1, -0.022], thick * 1.1, thick * 0.8, 0.006);
  return m.geometry(0.01);
}
// A foot that starts at the heel, held off the ground: they stand on two broad toes and a spur.
function foot({ long = 0.1, toe = 0.06, thick = 0.017 } = {}) {
  const m = M([-0.07, -0.05, -0.06], [0.07, 0.24, 0.06], 0.0088);
  m.bone([0, -0.02, 0], [0, long * 0.8, 0], 0.02, 0.026, 0.02);
  for (const s of [-1, 1]) {
    m.bone([s * 0.012, long * 0.7, 0], [s * 0.034, long + toe * 0.45, 0.004], thick, thick * 1.1, 0.012);
    m.bone(
      [s * 0.034, long + toe * 0.45, 0.004],
      [s * 0.042, long + toe, 0],
      thick * 1.05,
      thick * 0.65,
      0.006,
    );
  }
  m.bone([0, long * 0.55, -0.01], [0, long * 0.75, -0.045], thick * 0.8, thick * 0.5, 0.01);
  return m.geometry(0.01);
}
const tube = (...r) => [
  [-0.18, 0.004],
  [-0.12, r[0] * 0.8],
  [0, r[0]],
  [0.3, r[1]],
  [0.75, r[2]],
  [1, r[3]],
  [1.2, r[4]],
  [1.6, r[5]],
  [2, r[6]],
];
// An ear like a leather funnel, its mouth towards +z, standing up along +y.
function ear(w, h, deep = 0.35) {
  const m = M([-w - 0.02, -0.03, -0.05], [w + 0.02, h + 0.02, 0.06], 0.0075);
  m.egg([0, h * 0.5, 0], [w, h * 0.5, 0.017], 0.01);
  m.bone([0, 0, 0], [0, h * 0.25, 0], 0.018, 0.014, 0.02);
  m.egg([0, h * 0.54, 0.017], [w * 0.74, h * 0.4, 0.016 + deep * 0.02], 0.006, null, true);
  const g = of(m.geometry(0.01), KIND.hide),
    p = g.attributes.position,
    a = g.attributes.aLook;
  for (let i = 0; i < p.count; i++)
    if (g.attributes.normal.getZ(i) > 0.3 && Math.abs(p.getX(i)) < w * 0.7) a.setY(i, KIND.flesh);
  return g;
}
const eggs = (list, k) => join(list.map(([p, r, s]) => ball(r, p, k, s)));

// One body for all of them, from low and broad (0) to long and large-eyed (1): what one of them does with its life moves it along. The two ends are
// the pairs of numbers below, and everything between them is a body as well.
export const STEPS = [0, 0.25, 0.5, 0.75, 1];
const made = {};
export function body(t) {
  return (made[t] ??= build(t));
}
const mid = (a, b, t) => (typeof a === 'number' ? a + (b - a) * t : a.map((v, i) => mid(v, b[i], t)));
// How somebody anywhere between is put together: lengths, and where one part hangs on another.
export const bones = t => {
  const m = (a, b) => mid(a, b, t);
  return {
    tall: m(0.72, 1.0),
    hip: m(0.27, 0.46),
    legs: m([0.16, 0.15], [0.25, 0.26]),
    arms: m([0.235, 0.25], [0.24, 0.27]),
    shoulder: m([0.125, 0.185, 0.13], [0.085, 0.22, 0.07]),
    hipAt: m([0.078, -0.01, -0.02], [0.055, 0, -0.01]),
    neck: m([0, 0.225, 0.225], [0, 0.35, 0.2]),
    handSize: m(1.12, 1.05),
    footSize: m(0.86, 1.05),
    lean: m(0.35, 0.3),
    knuckles: t < 0.6,
    eyes: m([0.056, 0.022, 0.084], [0.05, 0.02, 0.058]),
    earAt: m([0.098, 0.035, -0.03], [0.055, 0.055, -0.035]),
    earOut: m(0.95, 0.6),
  };
};
function build(t) {
  const m = (a, b) => mid(a, b, t),
    B = bones(t),
    mould = (g = 0) => {
      // g: how much thicker than the body, for what is made to go over it
      const q = M([-0.23 - g, -0.17, -0.25], [0.23 + g, 0.46, 0.36], 0.0142),
        egg = (a, b, k) =>
          q.egg(
            m(a[0], b[0]),
            m(a[1], b[1]).map(v => v + g),
            k,
          );
      egg(
        [
          [0, 0, -0.01],
          [0.115, 0.1, 0.11],
        ],
        [
          [0, 0, 0],
          [0.072, 0.07, 0.066],
        ],
        0.05,
      );
      egg(
        [
          [0, 0.07, 0.075],
          [0.125, 0.12, 0.115],
        ],
        [
          [0, 0.09, 0.02],
          [0.058, 0.09, 0.055],
        ],
        0.055,
      ); // the belly, which hangs forward
      egg(
        [
          [0, 0.2, 0.07],
          [0.15, 0.115, 0.13],
        ],
        [
          [0, 0.2, 0.05],
          [0.085, 0.085, 0.08],
        ],
        0.055,
      );
      egg(
        [
          [0, 0.255, 0.02],
          [0.115, 0.075, 0.115],
        ],
        [
          [0, 0.225, 0.035],
          [0.06, 0.05, 0.055],
        ],
        0.05,
      ); // the hump
      both(s =>
        egg(
          [
            [s * 0.12, 0.2, 0.115],
            [0.06, 0.065, 0.065],
          ],
          [
            [s * 0.075, 0.22, 0.065],
            [0.034, 0.034, 0.036],
          ],
          0.045,
        ),
      );
      return q;
    };
  return {
    ...B,
    eye: m(0.0195, 0.0285),
    torso() {
      const q = mould();
      q.bone(
        m([0, 0.22, 0.13], [0, 0.25, 0.065]),
        m([0, 0.224, 0.2], [0, 0.31, 0.13]),
        m(0.085, 0.036),
        m(0.07, 0.028),
        0.035,
      );
      q.bone(
        m([0, 0.224, 0.2], [0, 0.31, 0.13]),
        m([0, 0.225, 0.25], [0, 0.35, 0.2]),
        m(0.07, 0.028),
        m(0.066, 0.026),
        0.03,
      );
      for (let i = 0; i < 9; i++) {
        const u = i / 8;
        q.egg(
          m(
            [0, 0.02 + 0.3 * Math.sin(u * 1.75), -0.115 + 0.26 * u ** 1.5],
            [0, i * 0.03, -0.062 + 0.006 * i * (i > 4 ? 1.3 : 1)],
          ),
          m([0.017, 0.02, 0.02], [0.011, 0.014, 0.014]),
          0.012,
        );
      }
      if (t > 0.6) for (let i = 0; i < 4; i++) both(s => q.bone([s * 0.02, 0.245 - i * 0.03, 0.126 - i * 0.006], [s * 0.08, 0.235 - i * 0.03, 0.045], 0.007 * t, 0.007 * t, 0.012)); // prettier-ignore
      return q.geometry(0.028);
    },
    head() {
      const q = M([-0.17, -0.16, -0.14], [0.17, 0.14, 0.2], 0.0096),
        egg = (a, b, k, cut) => q.egg(m(a[0], b[0]), m(a[1], b[1]), k, null, cut);
      egg(
        [
          [0, 0.02, 0],
          [0.105, 0.075, 0.1],
        ],
        [
          [0, 0.015, -0.01],
          [0.072, 0.066, 0.085],
        ],
        0.035,
      );
      egg(
        [
          [0, -0.045, 0.055],
          [0.122, 0.05, 0.085],
        ],
        [
          [0, -0.022, 0.07],
          [0.036, 0.03, 0.06],
        ],
        0.033,
      ); // the jaw: wider than the skull, or hardly there
      egg(
        [
          [0, 0, 0.085],
          [0.07, 0.036, 0.055],
        ],
        [
          [0, -0.03, 0.115],
          [0.022, 0.02, 0.035],
        ],
        0.03,
      );
      both(s =>
        q.bone(
          m([s * 0.02, 0.05, 0.088], [s * 0.03, 0.05, 0.05]),
          m([s * 0.1, 0.045, 0.045], [s * 0.065, 0.045, 0.03]),
          m(0.018, 0.012),
          m(0.02, 0.014),
          0.018,
        ),
      ); // brows
      both(s =>
        egg(
          [
            [s * 0.056, 0.022, 0.07],
            [0.03, 0.025, 0.025],
          ],
          [
            [s * 0.045, 0.02, 0.055],
            [0.036, 0.034, 0.03],
          ],
          0.012,
        ),
      );
      both(s =>
        egg(
          [
            [s * 0.062, 0.022, 0.09],
            [0.026, 0.02, 0.022],
          ],
          [
            [s * 0.05, 0.02, 0.075],
            [0.026, 0.026, 0.02],
          ],
          0.008,
          true,
        ),
      );
      both(s =>
        egg(
          [
            [s * 0.016, 0.012, 0.143],
            [0.007, 0.012, 0.012],
          ],
          [
            [s * 0.008, -0.03, 0.146],
            [0.005, 0.005, 0.01],
          ],
          0.005,
          true,
        ),
      );
      egg(
        [
          [0, -0.042, 0.115],
          [0.098, 0.011, 0.075],
        ],
        [
          [0, -0.055, 0.09],
          [0.032, 0.006, 0.055],
        ],
        0.007,
        true,
      ); // the mouth
      const l = [of(q.geometry(0.013), KIND.hide)];
      // they are half mushroom: a few shelves go on growing at the back of the skull, never the same on both sides
      for (const [x, y, z, r] of [[0.05, 0.075, -0.05, 0.03], [0.022, 0.09, -0.035, 0.02], [0.07, 0.045, -0.06, 0.022], [-0.045, 0.07, -0.065, 0.024]]) l.push(of(new THREE.SphereGeometry(r, 9, 5).scale(1, 0.34, 1).rotateZ(-x * 6).translate(x * m(1, 0.72), y - m(0, 0.012), z), KIND.cap)); // prettier-ignore
      if (t < 0.7) {
        const teeth = [];
        for (let i = 0; i < 9; i++) {
          const u = i / 8 - 0.5,
            w = m(0.165, 0.05);
          teeth.push([
            [u * w, m(-0.05, -0.052) + 0.004 * (i % 2), m(0.128, 0.13) - m(0.32, 0.1) * u * u],
            0.0088 * m(1, 0.45),
            [0.8, 1.5 + 0.7 * +(i === 1 || i === 7), 0.7],
          ]);
        }
        l.push(eggs(teeth.filter((_, i) => i % 3 === 1), KIND.brass), eggs(teeth.filter((_, i) => i % 3 !== 1), KIND.bone)); // prettier-ignore
      }
      return join(l);
    },
    ear: () => ear(m(0.045, 0.05), m(0.15, 0.2)),
    arm: {
      girth: mid(
        tube(0.052, 0.05, 0.036, 0.036, 0.043, 0.036, 0.026),
        tube(0.03, 0.028, 0.021, 0.024, 0.024, 0.02, 0.016),
        t,
      ),
      end: () => hand(3, { long: m(0.095, 0.125), thick: m(0.0155, 0.0115), wide: m(0.036, 0.028) }),
    },
    leg: {
      girth: mid(
        tube(0.062, 0.06, 0.042, 0.038, 0.034, 0.026, 0.021),
        tube(0.044, 0.04, 0.025, 0.026, 0.024, 0.018, 0.016),
        t,
      ),
      end: () => foot({ long: m(0.1, 0.12), toe: m(0.06, 0.07), thick: m(0.017, 0.014) }),
    },
    // ---------------------------------------------------------------- beaten out over the body itself, so that it fits nobody else
    plate() {
      const g = mould(0.012).geometry(0.028),
        y0 = m(-0.005, 0.06),
        y1 = m(0.27, 0.262),
        a = m(0.075, 0.05);
      return shell(g, (x, y, z) => {
        const arm = Math.hypot((y - B.shoulder[1]) / 1.15, z - B.shoulder[2]) - a, // room for the arms
          neck = z > 0 ? Math.hypot(x / 1.2, y - m(0.25, 0.29), z - m(0.21, 0.1)) - m(0.085, 0.052) : 9;
        return Math.min(y - y0 - 0.02 * Math.cos(x * 14), y1 + 0.05 * +(z < 0.02) - y, Math.abs(x) > B.shoulder[0] * 0.62 ? arm : 9, neck);
      }, (x, y, z) => 0.007 * (1 - (((y - y0) / 0.052) % 1)) + (z > 0 ? 0.013 * Math.max(0, 1 - Math.abs(x) / 0.022) : 0)); // prettier-ignore
    },
    helm() {
      const q = M([-0.17, -0.12, -0.17], [0.17, 0.17, 0.2], 0.0096),
        g = 0.013;
      q.egg(
        m([0, 0.02, 0], [0, 0.015, -0.01]),
        m([0.105, 0.075, 0.1], [0.072, 0.066, 0.085]).map(v => v + g),
        0.03,
      );
      both(s =>
        q.bone(
          m([s * 0.02, 0.05, 0.088], [s * 0.03, 0.05, 0.05]),
          m([s * 0.1, 0.045, 0.045], [s * 0.065, 0.045, 0.03]),
          m(0.018, 0.012) + g,
          m(0.02, 0.014) + g,
          0.018,
        ),
      );
      q.bone(m([0, 0.05, 0.1], [0, 0.05, 0.06]), m([0, 0.005, 0.145], [0, 0, 0.13]), 0.016, 0.01, 0.015); // a guard down the nose
      const s = shell(q.geometry(0.013), (x, y, z) => {
        const ear = Math.hypot(Math.abs(x) - B.earAt[0], (y - B.earAt[1]) * 0.9, z - B.earAt[2]) - m(0.042, 0.036);
        return Math.min(ear, y - (z > 0.03 ? m(0.045, 0.046) - (Math.abs(x) < 0.013 ? 0.06 : 0) : -0.02 - 0.03 * +(z < -0.05)));
      }, (x, y) => 0.006 * Math.max(0, 1 - Math.abs(x) / 0.012) + 0.002 * Math.sin(y * 160)); // prettier-ignore
      // a crest of blades, all of different lengths
      const c = [0, 1, 2, 3].map(i =>
        bar(
          [0, m(0.095, 0.085) - 0.012 * i * i * 0.6, 0.045 - i * 0.036],
          [0, m(0.095, 0.085) + 0.05 - 0.016 * Math.abs(i - 1.4), 0.015 - i * 0.045],
          0.01,
          KIND.brass,
          0.002,
          5,
        ),
      );
      return join([s, ...c]);
    },
  };
}
// A sheet of iron out of a shape: only where `keep` is above nothing, raised by `up`, with a rim of brass and an inside.
function shell(g, keep, up) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    o = [],
    k = [],
    r = [],
    I = [],
    no = new Map();
  for (let i = 0; i < p.count; i++) k.push(keep(p.getX(i), p.getY(i), p.getZ(i)));
  const at = (i, inside) => {
    const id = i * 2 + +inside;
    if (!no.has(id)) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = inside ? -0.004 : up(x, y, z) + (k[i] < 0.013 ? 0.004 : 0); // prettier-ignore
      no.set(id, o.length / 3);
      o.push(x + n.getX(i) * l, y + n.getY(i) * l, z + n.getZ(i) * l);
      r.push([i, inside]);
    }
    return no.get(id);
  };
  const f = [...g.index.array],
    edge = new Map();
  for (let i = 0; i < f.length; i += 3) {
    const t = [f[i], f[i + 1], f[i + 2]];
    if (t.some(v => k[v] < 0)) continue;
    I.push(...t.map(v => at(v, false)), ...[t[0], t[2], t[1]].map(v => at(v, true)));
    for (let j = 0; j < 3; j++) {
      const a = t[j], b = t[(j + 1) % 3]; // prettier-ignore
      if (!edge.delete(b + '_' + a)) edge.set(a + '_' + b, [a, b]);
    }
  }
  for (const [a, b] of edge.values())
    I.push(at(a, false), at(a, true), at(b, false), at(b, false), at(a, true), at(b, true));
  const s = new THREE.BufferGeometry();
  s.setAttribute('position', new THREE.Float32BufferAttribute(o, 3));
  s.setIndex(I);
  s.computeVertexNormals();
  s.setAttribute('aLook', new THREE.Float32BufferAttribute(r.flatMap(([i, inside]) => [inside ? 0.3 : 1, inside ? KIND.leather : k[i] < 0.013 ? KIND.brass : KIND.iron]), 2)); // prettier-ignore
  return s;
}

// ------------------------------------------------------------------ what they wear and carry
// Worn: in the frame of the body or the head. Held: the hand at the origin, the shaft along +y, what it does towards +z.
export const GEAR = {
  apron: b => {
    // leather over the belly, on straps
    const g = new THREE.CylinderGeometry(0.135, 0.165, 0.27, 12, 4, true, -1.05, 2.1),
      p = g.attributes.position;
    g.scale(1.02, 1, 1.12).translate(0, 0.075, 0.06);
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.012 * Math.sin(p.getX(i) * 40));
    return join([of(g, KIND.leather), bar([-0.1, 0.2, 0.17], [-0.075, 0.33, 0.04], 0.009, KIND.leather), bar([0.1, 0.2, 0.17], [0.075, 0.33, 0.04], 0.009, KIND.leather)]);
  },
  belt: () => join([of(new THREE.TorusGeometry(0.128, 0.014, 6, 18).rotateX(Math.PI / 2).scale(1, 1, 1.02).translate(0, 0.02, 0.025), KIND.leather), box([0, 0.02, 0.158], [0.045, 0.04, 0.012], KIND.brass), box([0.11, -0.02, 0.09], [0.045, 0.06, 0.03], KIND.leather, [0, 0.8, 0])]),
  shawl: () => {
    const g = new THREE.CylinderGeometry(0.1, 0.205, 0.17, 14, 3, true),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.02 * Math.sin(Math.atan2(p.getX(i), p.getZ(i)) * 5));
    return of(g.rotateX(0.35).translate(0, 0.235, 0.08), KIND.rag);
  },
  goggles: () => join([of(new THREE.TorusGeometry(0.03, 0.009, 6, 12).translate(-0.052, 0.07, 0.085), KIND.brass), of(new THREE.TorusGeometry(0.03, 0.009, 6, 12).translate(0.052, 0.07, 0.085), KIND.brass), ball(0.026, [-0.052, 0.07, 0.083], KIND.stone2, [1, 1, 0.4]), ball(0.026, [0.052, 0.07, 0.083], KIND.stone2, [1, 1, 0.4]), of(new THREE.TorusGeometry(0.104, 0.008, 4, 18).rotateX(1.45).translate(0, 0.062, -0.012), KIND.leather)]), // prettier-ignore
  // Over the back of the hand, strapped on: three blades that go on where its own claws end. The wrist at the origin, fingers along +y, the back of the hand +z.
  claws: () => {
    const l = [];
    for (const i of [-1, 0, 1]) {
      const x = i * 0.03,
        q = [[x * 0.8, 0.02, 0.03], [x, 0.085, 0.036], [x * 1.2, 0.15, 0.026], [x * 1.35, 0.205, 0.002], [x * 1.4, 0.238, -0.03]]; // prettier-ignore
      for (let j = 0; j < 4; j++) l.push(bar(q[j], q[j + 1], [0.012, 0.0125, 0.0105, 0.007][j], KIND.iron, [0.0125, 0.0105, 0.007, 0.0008][j], 5));
      l.push(ball(0.009, [x * 0.9, 0.05, 0.044], KIND.brass, [1, 1, 0.7], 6));
    }
    l.push(box([0, 0.045, 0.028], [0.085, 0.06, 0.012], KIND.iron), of(new THREE.TorusGeometry(0.034, 0.007, 5, 12).rotateX(Math.PI / 2).translate(0, -0.012, 0), KIND.leather), of(new THREE.TorusGeometry(0.043, 0.006, 5, 12).rotateX(Math.PI / 2).scale(1, 1, 0.75).translate(0, 0.045, 0.002), KIND.leather)); // prettier-ignore
    return join(l);
  },
  // Along a forearm or a shin, one long; the outside towards +z.
  guard: () => join([of(new THREE.CylinderGeometry(0.047, 0.037, 0.66, 10, 1, true, -1.9, 3.8).translate(0, 0.47, 0.002), KIND.iron), of(new THREE.TorusGeometry(0.046, 0.005, 5, 12).rotateX(Math.PI / 2).translate(0, 0.8, 0), KIND.brass), of(new THREE.TorusGeometry(0.038, 0.005, 5, 12).rotateX(Math.PI / 2).translate(0, 0.14, 0), KIND.brass), bar([0, 0.72, 0.045], [0, 0.95, 0.075], 0.013, KIND.iron, 0.001, 5), bar([0, 0.45, 0.043], [0, 0.62, 0.068], 0.011, KIND.iron, 0.001, 5)]), // prettier-ignore
  pauldron: () => join([0, 1, 2].map(i => of(new THREE.SphereGeometry(0.068 - i * 0.004, 10, 5, 0, 6.2832, 0, 1.15).scale(1, 0.8, 1.05).translate(0, 0.012 - i * 0.02, 0), KIND.iron)).concat([bar([0, 0.06, 0], [0.006, 0.115, -0.012], 0.014, KIND.iron, 0.001, 5)])), // prettier-ignore
  // What grows on the back of the old ones.
  shelves: b => join([[-0.05, 0.27, -0.035, 1], [0.045, 0.3, -0.01, 0.8], [0.02, 0.2, -0.085, 1.15], [-0.075, 0.18, -0.06, 0.7], [0.08, 0.22, -0.04, 0.75]].map(([x, y, z, r]) => of(new THREE.SphereGeometry(0.036 * r, 9, 5).scale(1, 0.3, 1).translate(x * (b.shoulder[0] / 0.125), y - 0.01, z * (b.shoulder[0] / 0.125) - 0.01), KIND.cap))), // prettier-ignore
  ring: () => of(new THREE.TorusGeometry(0.016, 0.004, 5, 10), KIND.brass),
  pick: () => join([bar([0, -0.12, 0], [0, 0.3, 0], 0.012, KIND.wood), bar([0, 0.29, -0.13], [0, 0.31, 0], 0.005, KIND.iron, 0.017), bar([0, 0.31, 0], [0, 0.28, 0.15], 0.017, KIND.iron, 0.004)]),
  hammer: () => join([bar([0, -0.07, 0], [0, 0.17, 0], 0.011, KIND.wood), box([0, 0.18, 0.005], [0.045, 0.05, 0.1], KIND.iron)]),
  tongs: () => join([bar([-0.012, -0.1, 0], [0.01, 0.14, 0], 0.006, KIND.iron), bar([0.012, -0.1, 0], [-0.01, 0.14, 0], 0.006, KIND.iron), bar([0.01, 0.14, 0], [0.004, 0.22, 0], 0.006, KIND.iron), bar([-0.01, 0.14, 0], [-0.004, 0.22, 0], 0.006, KIND.iron)]),
  ladle: () => join([bar([0, -0.05, 0], [0, 0.26, 0], 0.008, KIND.wood), ball(0.034, [0, 0.28, 0.01], KIND.copper, [1, 0.8, 1])]),
  rake: () => join([bar([0, -0.2, 0], [0, 0.42, 0], 0.01, KIND.iron), box([0, 0.42, 0.03], [0.1, 0.012, 0.07], KIND.iron)]),
  stick: () => join([bar([0, -0.05, 0], [0, 0.14, 0], 0.012, KIND.bone, 0.008), ball(0.02, [0, 0.15, 0], KIND.bone)]),
  lantern: () => join([bar([0, 0, 0], [0, -0.05, 0], 0.003, KIND.iron), turned([[0, -0.05], [0.035, -0.065], [0.04, -0.075]], KIND.brass, 8), turned([[0.04, -0.14], [0.043, -0.155], [0, -0.158]], KIND.brass, 8), ...[0, 1, 2, 3].map(i => bar([0.036 * Math.cos(i * 1.57), -0.14, 0.036 * Math.sin(i * 1.57)], [0.036 * Math.cos(i * 1.57), -0.07, 0.036 * Math.sin(i * 1.57)], 0.004, KIND.brass)), ball(0.026, [0, -0.112, 0], KIND.ember, [1, 1.2, 1])]), // prettier-ignore
  sack: () => {
    const m = M([-0.16, -0.16, -0.16], [0.16, 0.2, 0.16], 0.018);
    m.egg([0, 0, 0], [0.12, 0.13, 0.11], 0.04);
    m.bone([0, 0.1, 0], [0.02, 0.16, 0.02], 0.035, 0.05, 0.03);
    return of(m.geometry(0.03), KIND.rag);
  },
  lump: () => {
    const m = M([-0.12, -0.12, -0.12], [0.12, 0.12, 0.12], 0.02);
    m.egg([0, 0, 0], [0.07, 0.055, 0.065], 0.02);
    m.egg([0.04, 0.03, 0.02], [0.045, 0.04, 0.05], 0.01);
    m.egg([-0.04, -0.01, -0.03], [0.05, 0.04, 0.045], 0.01);
    return of(m.geometry(0.03), KIND.stone);
  },
  bar: () => box([0, 0, 0], [0.16, 0.045, 0.06], KIND.iron),
  wood: () => join([0, 1, 2, 3].map(i => bar([-0.24, 0.025 * (i % 2), i * 0.03 - 0.045], [0.24, 0.03 * ((i + 1) % 2), i * 0.03 - 0.03 - 0.02 * i], 0.019, KIND.wood, 0.013))), // prettier-ignore
  caps: () => join([[-0.04, 0, 0.8], [0.045, 0.02, 1], [0.0, -0.04, 0.7]].map(([x, z, s]) => mushroom(s * 0.8).translate(x, -0.03, z))),
  bowl: () => join([turned([[0.0, -0.02], [0.03, -0.018], [0.052, 0.02], [0.046, 0.02], [0, 0.0]], KIND.copper, 10), ball(0.04, [0, 0.004, 0], KIND.cap, [1, 0.2, 1])]),
}; // prettier-ignore
export function mushroom(s = 1) {
  return join([
    bar([0, 0, 0], [0.004 * s, 0.07 * s, 0], 0.014 * s, KIND.bone, 0.01 * s, 6),
    turned([[0.0, 0.095], [0.025, 0.09], [0.045, 0.072], [0.05, 0.058], [0.012, 0.064]].map(q => q.map(v => v * s)), KIND.cap, 9),
  ]); // prettier-ignore
}
export { frame, unit, add, KIND };
