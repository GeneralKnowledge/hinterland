// Draws what staging.js has worked out: the people of it as entries for a Crowd, and their swords, bows and arrows as things of their own, exactly where the
// sums have them. Any moment can be asked for in any order.
//   const s = new Staged(stage, fight, { mat, at: { x, z, yaw }, ground: (x, z) => y, dress: { hero: { folk, tone, wear, fit, ... } } });
//   list.push(...s.show(t)); crowd.show(list, dt); ... s.end();
// fight: { men: { name: Man }, things(t): [{ kind: 'bow', 'arrow', 'bolt' or one of HELD, id, at, way, edge, aims, k }], bursts: [[t, place, way, 1 iron or 0 cloth]], mouths: { name: [[t, how far open]] } }.
// mat: what weapons are drawn with, as Fight has it.
import * as THREE from 'base/vendor/three.module.min.js';
import { SWORD, SPEAR, LONG, MACE, AXE, DAGGER, CROSSBOW, BOW, STRINGS, shape, arrow, Cord } from './arms.js';
import { Burst } from './burst.js';
import { cross, add, sub, unit, rot, own } from './staging.js';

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
  }
  // From the fight's own places into the world, and directions the same way.
  way([x, y, f]) {
    const { c, s } = this;
    return [c * x - s * f, y, -s * x - c * f];
  }
  place(p) {
    const [x, , z] = this.way(p),
      X = this.at.x + x,
      Z = this.at.z + z;
    return { x: X, y: this.ground(X, Z) + p[1], z: Z };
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
    o.seen = this.tick;
    o.mesh.visible = true;
    return o;
  }
  // +y along way, +x as near as may be along edge
  #turn(o, at, way, edge) {
    Object.assign(o.at, this.place(at));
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
      if (q.kind in HELD) this.#turn(this.#mesh(q.id, shape(HELD[q.kind])), q.at, q.way, q.edge);
      else if (q.shape)
        this.#turn(this.#mesh(q.id, q.shape), q.at, q.way, q.edge); // whatever else a fight brings along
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
        d = this.dress[name] ?? {};
      if (t < d.from) return null; // who comes later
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
    this.made.clear();
  }
}
