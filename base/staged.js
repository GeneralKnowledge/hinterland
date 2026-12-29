// Draws what staging.js has worked out: the people of it as entries for a Crowd, and their swords, bows and arrows as things of their own, exactly where the
// sums have them. Any moment can be asked for in any order.
//   const s = new Staged(stage, fight, { mat, at: { x, z, yaw }, ground: (x, z) => y, dress: { hero: { folk, tone, wear, fit, ... } } });
//   list.push(...s.show(t)); crowd.show(list, dt); ... s.end();
// fight: { men: { name: Man }, things(t): [{ kind: 'bow', 'arrow', 'bolt' or one of HELD, id, at, way, edge, aims, k }], bursts: [[t, place, way, 1 iron or 0 cloth]], mouths: { name: [[t, how far open]] } }.
// It may also have, and nothing of it costs anything where it is not there:
//   lost: { name: [{ t, what, side, low }] }   from then on they lack that arm, leg or head, as in wounds.js, and one sees where it was
//   limbs(t): [{ of: name, kind: of KINDS in pieces.js, at: its middle, q }]   and what became of it; limbAt() below says where it is as long as it is on
//   sheds: what spurt() of spray.js gives; puffs: [{ t, at, way, size, long, much, rises }]; floor(x, f): [height, from] where something other than the ground is
// Things and limbs take `from`: see place(). A dress takes later: [[t, { wear, ... }]], what is different about them from then on.
// mat: what weapons are drawn with, as Fight has it.
import * as THREE from 'base/vendor/three.module.min.js';
import { SWORD, SPEAR, LONG, MACE, AXE, DAGGER, CROSSBOW, BOW, STRINGS, shape, arrow, Cord } from './arms.js';
import { Burst } from './burst.js';
import { Spray, Vapour } from './spray.js';
import { KINDS } from './pieces.js';
import { JOINT, PART } from './moves.js';
import { cross, add, sub, unit, rot, own, times } from './staging.js';

const HELD = {
  sword: SWORD,
  spear: SPEAR,
  long: LONG,
  mace: MACE,
  axe: AXE,
  dagger: DAGGER,
  crossbow: CROSSBOW,
};
let arrows, bolts, quiver;
const known = new WeakMap();
const ID = 9.3e6,
  UP = new THREE.Vector3(0, 1, 0);
// What an archer has on their back, with what is left in it. Along +y, the back at -z.
function sheath() {
  const P = [],
    C = [],
    skin = [0.1, 0.062, 0.036],
    rim = [0.16, 0.1, 0.055],
    N = 9,
    at = (r, i, y) => [Math.cos((i / N) * 6.2832) * r, y, Math.sin((i / N) * 6.2832) * r * 0.75],
    ring = (r0, y0, r1, y1, c) => {
      for (let i = 0; i < N; i++) {
        const [a, b, d, e] = [at(r0, i, y0), at(r0, i + 1, y0), at(r1, i, y1), at(r1, i + 1, y1)];
        P.push(...a, ...d, ...b, ...b, ...d, ...e);
        for (let k = 0; k < 6; k++) C.push(...c);
      }
    };
  ring(0, -0.3, 0.042, -0.29, skin);
  ring(0.042, -0.29, 0.056, 0.2, skin);
  ring(0.06, 0.17, 0.062, 0.215, rim);
  const g = arrow().attributes;
  for (const [x, z, y, t] of [
    [0.02, 0.01, 0, 0.5],
    [-0.022, 0.008, 0.03, 1.4],
    [0.0, -0.02, -0.02, 2.2],
    [0.012, 0.03, 0.02, 0.1],
    [-0.01, -0.005, 0.05, 2.9],
  ])
    for (let i = 0; i < g.position.count; i++) {
      // point down, so that the feathers stand out of it
      const [a, b, c] = [g.position.getX(i), g.position.getY(i), g.position.getZ(i)];
      P.push(
        x + a * Math.cos(t) - c * Math.sin(t),
        y + 0.42 - b * 0.9,
        z + a * Math.sin(t) + c * Math.cos(t),
      );
      C.push(g.aCol.getX(i), g.aCol.getY(i), g.aCol.getZ(i));
    }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  o.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3));
  o.computeVertexNormals();
  return o;
}
// Where somebody has come apart: raw, uneven, darker towards the edge, the bone in the middle of it. +y out of the wound, wide: metres from its middle.
const ends = {};
function stump(wide) {
  if (ends[wide]) return ends[wide];
  const P = [],
    C = [],
    N = 11,
    ring = (r, y, rough) => Array.from({ length: N }, (_, i) => {
      const a = (i / N) * 6.2832,
        k = 1 + rough * Math.sin(i * 4.1 + wide * 90);
      return [Math.cos(a) * r * k, y + rough * wide * 0.7 * Math.sin(i * 2.7 + 1), Math.sin(a) * r * k];
    }), // prettier-ignore
    rings = [
      [ring(wide * 1.02, -wide * 0.8, 0), [0.06, 0.004, 0.003]],
      [ring(wide * 1.06, 0, 0.16), [0.12, 0.006, 0.004]],
      [ring(wide * 0.8, wide * 0.1, 0.12), [0.3, 0.02, 0.014]],
      [ring(wide * 0.36, -wide * 0.05, 0.1), [0.2, 0.012, 0.008]],
      [ring(wide * 0.3, wide * 0.3, 0.12), [0.62, 0.52, 0.4]],
      [ring(wide * 0.13, wide * 0.24, 0), [0.2, 0.03, 0.02]],
    ];
  for (let j = 1; j < rings.length; j++)
    for (let i = 0; i < N; i++) {
      const [[a, c], [b, d]] = [rings[j - 1], rings[j]],
        e = (i + 1) % N;
      P.push(...a[i], ...b[i], ...a[e], ...a[e], ...b[i], ...b[e]);
      for (const q of [c, d, c, c, d, d]) C.push(...q);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  return (ends[wide] = g);
}
// The joint something comes off at, the part above it, how thick it is there, and which of KINDS it then is.
function parting({ what, side = 1, low }) {
  const S = side > 0 ? 'R' : 'L';
  if (what === 'head') return { joint: 'head', above: 'chest', wide: 0.052, up: 1, kind: 'head' };
  const [a, b] = what === 'arm' ? ['arm', 'fore'] : ['thigh', 'shin'];
  return { joint: (low ? b : a) + S, above: low ? a + S : what === 'arm' ? 'chest' : 'hips', wide: { arm: [0.056, 0.042], leg: [0.082, 0.054] }[what][+!!low], up: -1, kind: what + S + (low ? 'low' : '') }; // prettier-ignore
}
// Where what is about to come off somebody is at t: { at: its middle, q }, for a Tumble; and out(t), where the wound is and which way it opens.
export function limbAt(man, l, t) {
  const { joint, kind } = parting(l),
    { at, q } = man.part(t, joint);
  return { at: add(at, own(rot(q, sub(KINDS[kind].mid, JOINT[PART[joint]])))), q };
}
export function out(man, l, t) {
  const { joint, above, up } = parting(l);
  return { at: man.part(t, joint).at, way: own(rot(man.part(t, above).q, [0, up, 0])) };
}
// What a list of [when, how much] says at t; 0 where there is none.
const along = (l, t) => {
  if (!l || t <= l[0][0]) return l?.[0][1] ?? 0;
  const i = l.findIndex(q => q[0] > t);
  return i < 0
    ? l.at(-1)[1]
    : l[i - 1][1] + ((l[i][1] - l[i - 1][1]) * (t - l[i - 1][0])) / (l[i][0] - l[i - 1][0]);
};
export class Staged {
  constructor(stage, fight, { mat, at, ground, dress = {} }) {
    Object.assign(this, { stage, fight, mat, at, ground, dress });
    this.y = ground(at.x, at.z);
    this.c = Math.cos(at.yaw);
    this.s = Math.sin(at.yaw);
    this.made = new Map();
    this.M = new THREE.Matrix4();
    this.Q = new THREE.Quaternion();
    this.sparks = fight.bursts.map(() => null);
    this.#sheds(fight);
  }
  // Everything that is shed and every breath, from its place in the fight into the world, and where it comes down.
  // Worked out once for a fight in a place, since a film begins it anew at every cut.
  #sheds(fight) {
    const { sheds, puffs, floor } = fight,
      { x, z, yaw } = this.at,
      origin = { x, y: this.y, z },
      rel = p => [p.x - x, p.y - this.y, p.z - z],
      there = `${x} ${this.y} ${z} ${yaw}`;
    let k = known.get(fight);
    if (k?.there !== there) {
      const drops = (sheds ?? []).map(o => {
          const p = rel(this.place(o.at)),
            [, v] = o.v,
            f = add(o.at, o.v, 0.3),
            // the ground there, a little further on; asked again for where it really comes down
            lies = q => { const l = floor?.(q[0], q[2]); return rel(this.place([q[0], l?.[0] ?? 0, q[2]], l?.[1]))[1]; },
            falls = y => (v + Math.sqrt(Math.max(0, v * v + 19.62 * (p[1] - y)))) / 9.81;
          const s = falls(lies(f));
          return { ...o, p, v: this.way(o.v), lands: Math.max(0.01, falls(lies(add(o.at, o.v, s)))) };
        }), // prettier-ignore
        air = (puffs ?? []).map(o => ({ ...o, p: rel(this.place(o.at)), v: this.way(o.way) }));
      known.set(fight, (k = { there, drops, air }));
    }
    if (k.drops.length) this.spray = new Spray(this.stage, origin, k.drops);
    if (k.air.length) this.vapour = new Vapour(this.stage, origin, k.air);
  }
  // From the fight's own places into the world, and directions the same way.
  way([x, y, f]) {
    const { c, s } = this;
    return [c * x - s * f, y, -s * x - c * f];
  }
  // from: [x, f] of the ground its height is counted from, if that is not the ground right under it: what somebody holds goes up and down with them, and what
  // stands on a bench does not follow the slope beside it.
  place(p, from) {
    const [x, , z] = this.way(p),
      X = this.at.x + x,
      Z = this.at.z + z;
    let y;
    if (from) {
      const [a, , b] = this.way([from[0], 0, from[1]]);
      y = this.ground(this.at.x + a, this.at.z + b);
    } else y = this.ground(X, Z);
    return { x: X, y: y + p[1], z: Z };
  }
  #mesh(id, geometry) {
    let o = this.made.get(id);
    if (!o) {
      const mesh = new THREE.Mesh(geometry, this.mat);
      mesh.frustumCulled = false;
      o = { mesh, at: { x: 0, y: 0, z: 0 } };
      o.put = this.stage.put(mesh, o.at);
      this.made.set(id, o);
    }
    if (o.mesh.geometry !== geometry) o.mesh.geometry = geometry; // the same thing, but it looks different now
    o.seen = this.tick;
    o.mesh.visible = true;
    return o;
  }
  // +y along way, +x as near as may be along edge
  #turn(o, at, way, edge, from) {
    Object.assign(o.at, this.place(at, from));
    const Y = unit(this.way(way));
    let X = this.way(edge);
    X = unit(add(X, Y, -(X[0] * Y[0] + X[1] * Y[1] + X[2] * Y[2])));
    const Z = cross(X, Y),
      v = k => new THREE.Vector3(...k);
    o.mesh.quaternion.setFromRotationMatrix(this.M.makeBasis(v(X), v(Y), v(Z)));
  }
  // Everything as it is at t. Gives those who are in it, for the crowd's list.
  show(t) {
    const { fight } = this;
    this.tick = (this.tick ?? 0) + 1;
    for (const q of fight.things(t)) {
      // whatever else a fight brings along has a shape of its own
      if (q.shape || q.kind in HELD)
        this.#turn(this.#mesh(q.id, q.shape ?? shape(HELD[q.kind])), q.at, q.way, q.edge, q.from);
      else if (q.kind === 'arrow') this.#turn(this.#mesh(q.id, (arrows ??= arrow())), q.at, q.way, q.edge);
      else if (q.kind === 'bolt') this.#turn(this.#mesh(q.id, (bolts ??= arrow(true))), q.at, q.way, q.edge);
      if (q.kind === 'crossbow') {
        // edge: to the left of whoever aims it
        const o = this.#mesh(q.id, shape(CROSSBOW));
        o.cord ??= new Cord();
        o.cord.set(STRINGS[CROSSBOW], q.k);
        this.#turn(this.#mesh(q.id + ' string', o.cord.geometry), q.at, q.way, q.edge);
      }
      if (q.kind === 'bow') {
        // held in the left hand, its owner on the +z side of it
        const side = cross(unit(q.way), unit(q.aims)),
          o = this.#mesh(q.id, shape(BOW));
        o.cord ??= new Cord();
        o.cord.set(STRINGS[BOW], q.k);
        this.#turn(o, q.at, q.way, side);
        this.#turn(this.#mesh(q.id + ' string', o.cord.geometry), q.at, q.way, side);
      }
    }
    const list = Object.entries(fight.men).map(([name, m], i) => {
      const q = m.at(t),
        p = this.place([q.x, 0, q.f]),
        d = { ...this.dress[name] },
        lost = fight.lost?.[name]?.filter(l => t >= l.t);
      if (t < d.from) return null; // who comes later
      for (const [t0, what] of d.later ?? []) if (t >= t0) Object.assign(d, what);
      if (lost?.length) {
        d.lost = lost;
        for (const l of lost) {
          const o = out(m, l, t);
          this.#turn(this.#mesh(`${name} ${l.what}`, stump(parting(l).wide)), o.at, o.way, [1, 0, 0.1], [q.x, q.f]); // prettier-ignore
        }
      }
      if (d.quiver) {
        const b = m.part(t, 'chest'),
          to = v => add(b.at, own(rot(b.q, own(v)))),
          low = to([-0.1, 0.02, -0.19]);
        this.#turn(this.#mesh(name + ' quiver', (quiver ??= sheath())), to([0, 0.2, -0.195]), sub(to([0.13, 0.42, -0.17]), low), sub(to([1, -0.4, 0]), to([0, 0, 0]))); // prettier-ignore
      }
      // plate, or whatever else is a thing of its own on each part of them
      for (const [part, g] of Object.entries(d.suit ?? {})) {
        const b = m.part(t, part),
          o = this.#mesh(`${name} ${part}`, g);
        Object.assign(o.at, this.place(b.at));
        o.mesh.quaternion.setFromAxisAngle(UP, this.at.yaw).multiply(this.Q.set(...b.q));
      }
      return {
        id: ID + i,
        name,
        p: { id: ID + i, folk: 'film' },
        folk: 0,
        tall: 1,
        tone: 0.5,
        hood: 0,
        stoop: 0,
        work: 0,
        sit: 0,
        gear: -1,
        wear: 0,
        act: 'idle-a',
        fists: 3,
        ...d,
        ...p,
        yaw: this.at.yaw,
        plays: { made: q.a },
        mouth: along(fight.mouths?.[name], t),
      };
    });
    // what somebody has lost, drawn as they are, but nothing else of them
    const names = Object.keys(fight.men),
      turn = [0, Math.sin(this.at.yaw / 2), 0, Math.cos(this.at.yaw / 2)];
    for (const { of, kind, at, q, from } of fight.limbs?.(t) ?? []) {
      const K = KINDS[kind],
        j = K.parts[0],
        i = names.indexOf(of),
        w = own(rot(q, add(sub(JOINT[j], K.mid), [0, kind === 'head' ? 0.045 : 0, 0])));
      list.push({ id: ID + 100 + i, name: `${of}'s ${kind}`, p: { id: ID + i, folk: 'film' }, folk: 0, tall: 1, tone: 0.5, hood: 0, build: 0, ...this.dress[of], stoop: 0, work: 0, sit: 0, look: 0, gear: -1, wear: 0, dead: true, yaw: 0, ...this.place(at, from), piece: { K, q: times(turn, q) } }); // prettier-ignore
      this.#turn(this.#mesh(`${of} ${kind} end`, stump(parting({ what: kind.slice(0, kind === 'head' ? 4 : 3), side: kind[3] === 'R' ? 1 : -1, low: kind.endsWith('low') }).wide)), add(at, w), own(rot(q, [0, kind === 'head' ? -1 : 1, 0])), [1, 0, 0.1], from ?? [at[0], at[2]]); // prettier-ignore
    }
    this.spray?.show(t);
    this.vapour?.show(t);
    for (const o of this.made.values()) if (o.seen !== this.tick) o.mesh.visible = false;
    // what flies off, when a moment has just gone by; and only then, whichever way time went
    const since = t - (this.t ?? t);
    fight.bursts.forEach(([at, p, w, hard], i) => {
      const b = this.sparks[i];
      if (since > 0 && since < 0.3 && at <= t && at > t - since) {
        const o = (this.sparks[i] ??= new Burst(this.stage)),
          q = this.place(p),
          [dx, , dz] = this.way(w);
        o.at(q.x, q.y, q.z, dx, dz, hard);
      } else if (since < 0 || since >= 0.3) b && (b.mesh.visible = false);
      else b?.update(since * (hard ? 0.6 : 0.5)); // they are seen slowed down, as the rest is
    });
    this.t = t;
    this.stage.dirty();
    return list.filter(Boolean);
  }
  end() {
    for (const o of this.made.values()) this.stage.take(o.put);
    for (const b of this.sparks) b?.mesh.removeFromParent();
    this.spray?.end();
    this.vapour?.end();
    this.made.clear();
  }
}
