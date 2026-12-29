// Real people, put where somebody could draw them: on a chair in a room with furniture and a window, or before nothing at all. They are the same bodies in the
// same clothes that walk about in the game (crowd.js), at the same work (uses.js), in rooms furnished as every home is (household.js), and the picture is taken
// of that (drawn.js). It happens between two pictures of the game, at the spot of the eye, and nothing of it is ever on the screen.
//   const s = new Studio(stage, homes, new Drawn(stage))
//   s.take({ kind: 'face', k, who: [body] })                 a plate of a head and shoulders, nothing behind it, or null while the eye is in a room of its own
//   s.take({ …, face: { k, age, she } })                     the first of them with the small things of a face: see likeness.js
//   s.take({ kind: 'state', k, who: [body, …], room })      in state, for a painting: see stateroom.js; the plate has colours, for Drawn.paint()
//   s.take({ kind: 'home', k, who: [body, …], does, room })   at home, at some work: the first of them is who it is of. does: knit, sew, whittle, mend, drink, sup, spin, sitting-idle and so on, as uses.js has it; room: { seed, means, trade, faith, sand, kids … } as household.js knows a home
//   s.beast({ k, of, does, side, size, wide })       an animal of bodies.js by itself: of: its kind, '+1' behind it for the second form (a stag); does: stand, looks, grazes, lies, walk or trot;
//                                             side: seen from, 270 its left; size: metres across the picture; bare: no grass; coats: as bodies.js has them, for a kind that nobody in the game
//                                             has made yet. false while its skin is still being made: ask again a moment later
// body: what People.look() gives. The same k is the same picture; another k another chair, another window, another moment of the same work.
import * as THREE from './vendor/three.module.min.js';
import { Crowd } from './crowd.js';
import { Mason } from './blocks.js';
import { DAUB, BURNT } from './homes.js';
import { shell } from './within.js';
import { arrange, furnish, washed } from './household.js';
import { rough } from './handmade.js';
import { put } from './goods.js';
import { chair, stool, settle } from './furniture.js';
import * as M from './homely.js';
import { stateroom } from './stateroom.js';
import { Likeness, headOf, upright } from './likeness.js';
import { Bodies, KINDS } from './bodies.js';
import { hash } from './random.js';
import { KIT } from './clothes.js';

const { sin, cos, tan, atan2, hypot, min, PI, floor } = Math,
  FEW = 4;
export class Studio {
  constructor(stage, homes, pen) {
    Object.assign(this, { stage, homes, pen });
    this.rooms = new Map();
  }
  #ready() {
    if (this.group) return;
    const { stage, homes } = this,
      { U } = homes;
    this.group = new THREE.Group();
    this.crowd = new Crowd(stage, { max: FEW, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce, mat: homes.deep, into: this.group }); // prettier-ignore
  }
  take({
    kind = 'face',
    k = 1,
    who,
    does = 'sitting-idle',
    room = {},
    wide = 760,
    face = null,
    colour = kind === 'state',
  }) {
    // prettier-ignore
    const { stage } = this;
    if (stage.deep || !who?.length) return null;
    this.#ready();
    const q = n => hash(floor(k) % 999983, n, 3011),
      { eye, cam, carried } = stage,
      was = { eye: { ...eye }, fov: cam.fov, wide: stage.wide, time: stage.U.uTime.value, night: stage.U.uNight.value }, // prettier-ignore
      set = kind === 'face' ? this.#face(who, q) : kind === 'state' ? this.#state(who, room, k) : this.#home(who, does, room, q), // prettier-ignore
      { at, look, fov, a, lamps, mesh, extra = [], folk, far, close, ambient = [0.05, 0.05, 0.05] } = set,
      O = { x: was.eye.x, y: was.eye.y, z: was.eye.z };
    let plate = null,
      like = [];
    try {
      stage.carried = [];
      stage.scene.add(this.group);
      stage.enter({ objects: [this.group], ambient, fog: [0, 0, 0], thick: 0, lamps: lamps.map(l => ({ ...l, at: l.at.map((v, i) => v + [O.x, O.y, O.z][i]) })) }); // prettier-ignore
      if (mesh) this.group.add(mesh, ...extra);
      const d = [look[0] - at[0], look[1] - at[1], look[2] - at[2]];
      Object.assign(eye, { x: O.x + at[0], y: O.y + at[1], z: O.z + at[2], yaw: atan2(-d[0], -d[2]), pitch: atan2(d[1], hypot(d[0], d[2])), roll: 0.03 * (q(90) - 0.5) }); // prettier-ignore
      mesh?.position.set(-at[0], -at[1], -at[2]);
      for (const m of extra) m.position.set(m.position.x - at[0], m.position.y - at[1], m.position.z - at[2]);
      cam.fov = fov;
      cam.updateProjectionMatrix();
      // nobody is as they were for whoever was drawn before them
      this.crowd.known.clear();
      stage.U.uTime.value = 100 + 60 * q(91);
      const list = folk.map(o => ({ ...o, x: O.x + o.x, y: O.y + o.y, z: O.z + o.z, d: 2 }));
      // a while of it, and for a face until they do not let their head hang
      for (
        let i = 0;
        i < (kind === 'state' ? 30 : 14) ||
        (kind === 'face' && i < 90 && upright(this.crowd, list[0].id) < 0.96);
        i++
      ) {
        stage.U.uTime.value += 0.11 + 0.05 * q(92);
        this.crowd.show(list, 0.11 + 0.05 * q(92));
      }
      // Nobody holds their head as they were told to: whoever draws sits down where they see the face
      const h = set.from !== undefined && headOf(this.crowd, list[0].id, list[0].tall);
      if (h) {
        const to = atan2(h.way[0], h.way[2]) + set.from,
          f = hypot(at[0], at[2]);
        Object.assign(eye, { x: h.x + sin(to) * f, y: h.y + set.up, z: h.z + cos(to) * f, yaw: to + 0.04 * set.side, pitch: atan2(-set.up - 0.07, f) }); // prettier-ignore
      }
      this.crowd.settle();
      // in state everybody gets a face of their own
      const faces = face ? [[list[0], { lit: -set.side, ...face }]] : kind === 'state' ? list.map(o => [o, { k: o.id, age: o.age ?? 40, she: !!o.she }]) : []; // prettier-ignore
      like = faces
        .map(([o, f]) => (this.like ??= new Likeness()).on(this.crowd, o.id, f, eye, o.tall))
        .filter(Boolean);
      this.pen.open();
      stage.draw(0);
      plate = this.pen.take({ wide, a, far, close, over: like, colour });
    } finally {
      this.crowd.show([], 0);
      for (const m of like) m.geometry.dispose();
      if (mesh) {
        this.group.remove(mesh, ...extra);
        mesh.geometry.dispose();
      }
      stage.enter(null);
      this.group.removeFromParent();
      stage.carried = carried;
      Object.assign(eye, was.eye);
      cam.fov = was.fov;
      stage.wide = was.wide;
      stage.U.uTime.value = was.time;
      stage.U.uNight.value = was.night;
      cam.updateProjectionMatrix();
    }
    return plate;
  }
  beast({
    k = 1,
    of = 'horse',
    does = 'stand',
    side = 280,
    size = 4,
    wide = 760,
    a = 0.66,
    coats,
    bare = false,
  }) {
    const { stage } = this,
      [kind, head = 0] = of.split('+');
    if (stage.deep) return null;
    this.#ready();
    const all = stage.herds?.find(B => B.coats[kind]) ?? (coats && new Bodies(stage, this.homes.U, { [kind]: coats }, { many: 1, h: () => 0 })); // prettier-ignore
    if (!all) return null;
    const q = n => hash(floor(k) % 999983, n, 3012),
      S = new Mason(),
      { eye, cam, carried } = stage,
      { tall } = KINDS[kind],
      was = { eye: { ...eye }, fov: cam.fov, wide: stage.wide, time: stage.U.uTime.value, night: stage.U.uNight.value }, // prettier-ignore
      O = was.eye,
      goes = { walk: 0.9, trot: 3 }[does] ?? 0,
      v = goes * Math.sqrt(tall),
      way = q(1) < 0.5 ? 1 : -1, // which way it stands
      from = (way * (side + 16 * (q(2) - 0.5)) * PI) / 180,
      b = { kind, head: +head, x: O.x, y: O.y, z: O.z, yaw: 0, v, step: 6 * q(3), low: +(does === 'grazes'), look: does === 'looks' ? (0.55 + 0.4 * q(4)) * way : 0, size: 0.95 + 0.1 * q(5), seed: q(6), coat: floor(q(7) * all.coats[kind].length), bank: 0, lie: +(does === 'lies'), tip: 0, hop: 0, tail: 0.1 + 0.3 * q(8) }, // prettier-ignore
      tilt = 0.06 + 0.08 * q(9),
      fov = 20,
      far = size / 2 / tan((fov * PI) / 360) / min(1 / a, cam.aspect);
    let plate = null,
      mesh = null;
    // some grass, and a line or two for the ground
    const lies = (x, z, L, r) => S.block(x * tall, 0.001 * tall, z * tall, 0.012 * tall, 0.004 * tall, L * tall, { mat: BURNT, yaw: r }); // prettier-ignore
    for (let i = 0; i < (bare ? 0 : 9); i++) lies(way * (1.1 * q(20 + i) - 0.5), 2.3 * (q(30 + i) - 0.5), 0.15 + 0.7 * q(40 + i) * q(50 + i), 0.24 * (q(60 + i) - 0.5)); // prettier-ignore
    for (let i = 0; i < (bare ? 0 : 5); i++)
      for (let n = 0; n < 6; n++) {
        const u = j => q(100 + 40 * i + 5 * n + j);
        S.block(way * tall * (1.3 * q(70 + i) - 0.4 + 0.1 * u(0)), 0, tall * (2.6 * (q(80 + i) - 0.5) + 0.12 * u(1)), 0.006 * tall, tall * (0.05 + 0.09 * u(2)), 0.01 * tall, { mat: BURNT, pitch: 0.9 * (u(3) - 0.5), tx: 0.3 }); // prettier-ignore
      }
    try {
      stage.carried = [];
      stage.scene.add(this.group);
      if (!bare) this.group.add((mesh = new THREE.Mesh(S.geometry(), this.homes.deep)));
      cam.fov = fov;
      cam.updateProjectionMatrix();
      const look = () => {
        const fz = b.z - tall * 0.12;
        Object.assign(eye, { x: b.x - sin(from) * far * cos(tilt), y: b.y + (0.8 + 0.12 * (does !== 'grazes' && does !== 'lies')) * tall + sin(tilt) * far, z: fz - cos(from) * far * cos(tilt), yaw: from + PI, pitch: -tilt, roll: 0.03 * (q(10) - 0.5) }); // prettier-ignore
      };
      const done = all.sits(
        b,
        meshes => {
          const at = (x, y, z) => [b.x + x, b.y + y, b.z + z];
          // out of doors, on a bright day without sun
          stage.enter({ objects: [this.group], ambient: [0.04, 0.04, 0.04], fog: [0, 0, 0], thick: 0, lamps: [{ at: at(-2.5 * way * tall, 4 * tall, -3 * tall), c: [1, 1, 1], r: 3 * tall }] }); // prettier-ignore
          const from = meshes.map(m => m.parent);
          this.group.add(...meshes);
          mesh?.position.set(b.x - eye.x, b.y - eye.y, b.z - eye.z);
          this.pen.open();
          stage.draw(0);
          plate = this.pen.take({ wide, a, far: far + size * 0.75, close: 1.1 });
          meshes.forEach((m, i) => from[i].add(m));
        },
        () => {
          stage.U.uTime.value += 1 / 30;
          b.z -= v / 30;
          b.step += (v < 3 ? v * 4.2 : 11 + v * 0.4) / 30;
          look();
        },
        goes ? 40 + floor(30 * q(11)) : 12,
      );
      if (!done) return false;
    } finally {
      if (mesh) {
        this.group.remove(mesh);
        mesh.geometry.dispose();
      }
      stage.enter(null);
      this.group.removeFromParent();
      stage.carried = carried;
      Object.assign(eye, was.eye);
      cam.fov = was.fov;
      stage.wide = was.wide;
      stage.U.uTime.value = was.time;
      stage.U.uNight.value = was.night;
      cam.updateProjectionMatrix();
    }
    // a brown coat is not drawn brown: its light parts are paper, and what is darker than they are is drawn as it is
    if (plate) {
      const { px } = plate,
        l = [];
      for (let i = 0; i < px.length; i += 28) if (px[i + 2] < 236) l.push(px[i]);
      const top = Math.max(40, l.sort((a, b) => a - b)[floor(0.82 * l.length)] ?? 255);
      for (let i = 0; i < px.length; i += 4) px[i] = 255 * min(1, (px[i] / top) ** 1.6);
    }
    return plate;
  }
  // Head and shoulders, from nearly in front, by the light of one window.
  #face([o], q) {
    const side = q(1) < 0.5 ? -1 : 1,
      from = side * (0.12 + 0.55 * q(2)),
      tall = o.tall ?? 1,
      h = 1.6 * tall,
      far = (0.92 + 0.35 * q(3)) * (0.35 + 0.65 * tall) * (o.fit?.[0] & KIT.straw ? 1.4 : 1); // the whole of the hat, too
    return {
      folk: [{ ...o, x: 0, y: 0, z: 0, yaw: PI, act: q(4) < 0.4 ? 'idle-subtle' : undefined }],
      at: [sin(from) * far, h + 0.05 - 0.12 * q(5), cos(from) * far],
      look: [0.02 * side, h - 0.05, 0],
      from,
      side,
      up: 0.06 - 0.12 * q(5),
      fov: 27,
      a: 1.22,
      far: far + 0.5,
      close: 2.6,
      ambient: [0.05, 0.05, 0.05],
      lamps: [{ at: [-side * 1.6, h + 0.9, 1.5], c: [0.7, 0.7, 0.7], r: 2.4 }],
    };
  }
  // In state: whoever can have themselves painted, in what they have, before what they have (stateroom.js). room: { as, rich, dyes, sign, crowned, keen, sand }.
  #state(who, room, k) {
    const { b, ...set } = stateroom({ k, who: who.slice(0, FEW), ...room });
    return { ...set, mesh: new THREE.Mesh(b.geometry(), this.homes.deep) };
  }
  #home([o, ...others], does, facts, q) {
    const seed = facts.seed ?? q(10),
      W = 3.8 + 1.2 * q(11),
      D = 3.3 + 0.7 * q(12),
      x = W / 2,
      z = D / 2,
      side = q(13) < 0.5 ? -1 : 1,
      window = { x: side * x, z: 0.35 - 0.2 * q(14), wide: 0.62, tall: 0.72, sill: 1.0 },
      room = { pts: [[-x, -z], [x, -z], [x, z], [-x, z]], high: 2.35, top: 2.35, door: { x: -side * (x - 0.75), z: -z, wide: 0.95 }, windows: [window] }, // prettier-ignore
      who = { means: 0.35, heads: 2 + others.length, kids: 0, babes: 0, years: 12, seed, ...facts },
      b = new Mason(seed),
      n = i => 1000 * q(i),
      stands = does === 'spin' ? 0.5 : 0, // before the chair
      // where they sit: not far from the window, with their back to a corner
      X = side * (x - 1.15 - 0.35 * q(15)),
      Z = z - 0.95 - 0.25 * q(16),
      turn = -side * (0.25 + 0.5 * q(17)), // a little away from the window
      sort = q(18) < 0.55 ? 'chair' : q(18) < 0.8 ? 'stool' : 'settle';
    shell(b, room, { wall: DAUB, wash: washed(who), means: who.means, seed });
    // the room itself, as any home has it, but for what would stand where they sit or between them and whoever draws
    const plan = arrange(room, who),
      free = p => hypot(p.x - X, p.z - Z) > 0.95 && !(p.kind === 'picture' || p.kind === 'drawings') && !this.#between(p, [X, Z]); // prettier-ignore
    plan.items = plan.items.filter(free);
    rough(b, seed, m => furnish(m, plan), 0.012);
    const S = put(b, X, 0, Z, turn);
    ({ chair, stool, settle: (b, k) => settle(b, 1.3, k) })[sort](S, n(19));
    if (does === 'knit') M.wool(put(b, X - 0.45 * cos(turn), 0, Z + 0.45 * sin(turn) - 0.1), n(20));
    const eye = [-side * (0.2 + 0.9 * q(21)), 1.25 + 0.3 * q(22), -z + 0.35],
      mesh = new THREE.Mesh(b.geometry(), this.homes.deep);
    return {
      mesh,
      folk: [{ ...o, x: X + stands * sin(turn) * -1, y: 0, z: Z - stands * cos(turn), yaw: turn, act: does, ...(does !== 'spin' && { seat: [0.46, sort === 'chair' ? 0.18 : 0.15], high: 0.76 }) }], // prettier-ignore
      at: eye,
      look: [X - side * 0.05, 0.86, Z],
      fov: 39,
      close: 1.5,
      a: q(23) < 0.6 ? 0.72 : 1.18,
      ambient: [0.06, 0.06, 0.06],
      lamps: [{ at: [side * (x - 0.1), 1.75, window.z - 0.2], c: [5, 5, 5], r: 1.9 }, { at: [-side * 0.8, 1.9, -z + 0.4], c: [0.7, 0.7, 0.7], r: 2.5 }], // prettier-ignore
    };
  }
  #between(p, [X, Z]) {
    return p.z < Z && Math.abs(p.x - X) < 1.0 && (p.y ?? 0) < 1.2 && p.kind !== 'rushes' && p.kind !== 'rug';
  }
}
