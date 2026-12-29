// Real people, put where somebody could draw them: on a chair in a room with furniture and a window, or before nothing at all. They are the same bodies in the
// same clothes that walk about in the game (crowd.js), at the same work (uses.js), in rooms furnished as every home is (household.js), and the picture is taken
// of that (drawn.js). It happens between two pictures of the game, at the spot of the eye, and nothing of it is ever on the screen.
//   const s = new Studio(stage, homes, new Drawn(stage))
//   s.take({ kind: 'face', k, who: [body] })                 a plate of a head and shoulders, nothing behind it, or null while the eye is in a room of its own
//   s.take({ kind: 'home', k, who: [body, …], does, room })   at home, at some work: the first of them is who it is of. does: one of SITS; room: { seed, means, trade, faith, sand, kids … } as household.js knows a home
// body: what People.look() gives. The same k is the same picture; another k another chair, another window, another moment of the same work.
import * as THREE from './vendor/three.module.min.js';
import { Crowd } from './crowd.js';
import { Mason } from './blocks.js';
import { DAUB, WOOD } from './homes.js';
import { shell } from './within.js';
import { arrange, furnish, washed } from './household.js';
import { rough } from './handmade.js';
import { put, stick, rag } from './goods.js';
import { chair, stool, settle } from './furniture.js';
import * as M from './homely.js';
import { hash } from './random.js';

const { sin, cos, atan2, hypot, PI, floor, max, min } = Math,
  FEW = 4,
  // what is done sitting down, and what of it one draws: how far from the ground the middle of the picture is
  SITS = {
    knit: 1,
    sew: 1,
    whittle: 1,
    mend: 1,
    drink: 1,
    sup: 1,
    'sitting-idle': 1,
    'sitting-talking': 1,
    nurse: 1,
  };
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
  take({ kind = 'face', k = 1, who, does = 'sitting-idle', room = {}, wide = 760 }) {
    const { stage } = this;
    if (stage.deep || !who?.length) return null;
    this.#ready();
    const q = n => hash(floor(k) % 999983, n, 3011),
      { eye, cam, carried } = stage,
      was = { eye: { ...eye }, fov: cam.fov, wide: stage.wide, time: stage.U.uTime.value, night: stage.U.uNight.value }, // prettier-ignore
      set = kind === 'face' ? this.#face(who, q) : this.#home(who, does, room, q),
      { at, look, fov, a, lamps, mesh, folk, far, close, ambient = [0.05, 0.05, 0.05] } = set,
      O = { x: was.eye.x, y: was.eye.y, z: was.eye.z };
    let plate = null;
    try {
      stage.carried = [];
      stage.scene.add(this.group);
      stage.enter({ objects: [this.group], ambient, fog: [0, 0, 0], thick: 0, lamps: lamps.map(l => ({ ...l, at: l.at.map((v, i) => v + [O.x, O.y, O.z][i]) })) }); // prettier-ignore
      if (mesh) this.group.add(mesh);
      const d = [look[0] - at[0], look[1] - at[1], look[2] - at[2]];
      Object.assign(eye, { x: O.x + at[0], y: O.y + at[1], z: O.z + at[2], yaw: atan2(-d[0], -d[2]), pitch: atan2(d[1], hypot(d[0], d[2])), roll: 0.03 * (q(90) - 0.5) }); // prettier-ignore
      mesh?.position.set(-at[0], -at[1], -at[2]);
      cam.fov = fov;
      cam.updateProjectionMatrix();
      // nobody is as they were for whoever was drawn before them
      this.crowd.known.clear();
      stage.U.uTime.value = 100 + 60 * q(91);
      const list = folk.map(o => ({ ...o, x: O.x + o.x, y: O.y + o.y, z: O.z + o.z, d: 2 }));
      for (let i = 0; i < 14; i++) {
        stage.U.uTime.value += 0.11 + 0.05 * q(92);
        this.crowd.show(list, 0.11 + 0.05 * q(92));
      }
      this.crowd.settle();
      this.pen.open();
      stage.draw(0);
      if (window.RAW) this.raw = this.#raw();
      plate = this.pen.take({ wide, a, far, close });
    } finally {
      this.crowd.show([], 0);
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
    return plate;
  }
  #raw() {
    const { pen, stage } = this,
      px = new Uint8Array(pen.w * pen.h * 4);
    stage.renderer.readRenderTargetPixels(pen.pic, 0, 0, pen.w, pen.h, px);
    const c = Object.assign(document.createElement('canvas'), { width: pen.w, height: pen.h }),
      q = c.getContext('2d'),
      im = q.createImageData(pen.w, pen.h);
    for (let y = 0; y < pen.h; y++) im.data.set(px.subarray((pen.h - 1 - y) * pen.w * 4, (pen.h - y) * pen.w * 4), y * pen.w * 4); // prettier-ignore
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
    q.putImageData(im, 0, 0);
    return c.toDataURL('image/jpeg', 0.9);
  }
  // Head and shoulders, from nearly in front, by the light of one window.
  #face([o], q) {
    const side = q(1) < 0.5 ? -1 : 1,
      from = side * (0.1 + 0.55 * q(2)),
      tall = o.tall ?? 1,
      h = 1.6 * tall,
      far = (1.15 + 0.35 * q(3)) * (0.35 + 0.65 * tall);
    return {
      folk: [{ ...o, x: 0, y: 0, z: 0, yaw: PI, act: q(4) < 0.4 ? 'idle-subtle' : undefined }],
      at: [sin(from) * far, h + 0.05 - 0.12 * q(5), cos(from) * far],
      look: [0.02 * side, h - 0.05, 0],
      fov: 27,
      a: 1.22,
      far: far + 0.5,
      close: 2.6,
      ambient: [0.22, 0.22, 0.22],
      lamps: [{ at: [-side * 1.6, h + 0.9, 1.5], c: [4.2, 4.2, 4.2], r: 2.4 }],
    };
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
      free = p => hypot(p.x - X, p.z - Z) > 0.95 && !(p.kind === 'picture' || p.kind === 'drawings') && !this.#between(p, [X, Z], side); // prettier-ignore
    plan.items = plan.items.filter(free);
    rough(b, seed, m => furnish(m, plan), 0.012);
    const S = put(b, X, 0, Z, turn);
    ({ chair, stool, settle: (b, k) => settle(b, 1.3, k) })[sort](S, n(19));
    if (does === 'knit') M.wool(put(b, X - 0.45 * cos(turn), 0, Z + 0.45 * sin(turn) - 0.1), n(20));
    const eye = [-side * (0.2 + 0.9 * q(21)), 1.25 + 0.3 * q(22), -z + 0.35],
      mesh = new THREE.Mesh(b.geometry(), this.homes.deep);
    void [WOOD, stick, rag, max, min, SITS];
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
  #between(p, [X, Z], side) {
    void side;
    return p.z < Z && Math.abs(p.x - X) < 1.0 && (p.y ?? 0) < 1.2 && p.kind !== 'rushes' && p.kind !== 'rug';
  }
}
