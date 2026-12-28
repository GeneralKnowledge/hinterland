// Stand-ins for The Wolfmen, only to try cameras with: plain men, a pile of wood that burns, and a bear made of blocks. None of it is for the film.
// The Wolfmen, their camp and the bear are the game's own (base/bands.js, base/beasts.js); once they are there this file goes.
import * as THREE from 'base/vendor/three.module.min.js';
import { Doer, DOES } from 'base/doer.js';
import { Mason } from 'base/blocks.js';
import { Flame } from 'base/flame.js';
import { BURNT, WOOD } from 'base/homes.js';
import { TOOLS } from 'base/homestead.js';
import { stick } from 'base/goods.js';
import { hash } from 'base/random.js';
import { sample } from '../js/map.js';

const { sin, cos, PI } = Math;
TOOLS.pole = b => stick(b, [0, -0.9, 0], [0, 1.3, 0], 0.022);
const arms = (x, y, z) => () => [
  [x, y, z, 1],
  [-x, y, z, 1],
];
Object.assign(DOES, {
  howl: { bend: -0.22, gaze: -0.5, hands: arms(0.34, 0.86, -0.12) },
  roar: { bend: 0.22, gaze: -0.3, hands: arms(0.62, 1.15, 0.25) },
  crouch: { clip: 'fighting-idle', bend: 0.35, gaze: -0.3 },
  fours: { swims: true, lay: 1.22, under: 0.42, hands: t => [
    [0.2, 1.35 + 0.2 * sin(t * 15), 0.62 + 0.1 * cos(t * 15), 1], [-0.2, 1.35 + 0.2 * sin(t * 15 + 1), 0.62 + 0.1 * cos(t * 15 + 1), 1],
  ] }, // prettier-ignore
  thrust: { clip: 'spear-thrust', tool: 'pole' },
  duck: { clip: 'roll' },
  thrown: { clip: 'hit-knockback' },
  punch: { clip: 'punch-cross' },
  drum: { clip: 'drumming' },
});

const bear = {
  four: b => {
    const o = { mat: BURNT, solid: false };
    b.block(0, 0.55, 0, 0.8, 0.8, 1.7, o);
    b.block(0, 0.8, -1.05, 0.5, 0.5, 0.6, o);
    b.block(0, 0.82, -1.42, 0.24, 0.24, 0.3, { ...o, mat: WOOD });
    for (const x of [-0.28, 0.28]) for (const z of [-0.6, 0.6]) b.block(x, 0, z, 0.26, 0.6, 0.3, o);
  },
  tall: b => {
    const o = { mat: BURNT, solid: false };
    for (const x of [-0.28, 0.28]) b.block(x, 0, 0, 0.32, 0.7, 0.4, o);
    b.block(0, 0.6, 0, 0.95, 1.4, 0.75, o);
    b.block(0, 1.95, -0.1, 0.5, 0.5, 0.55, o);
    b.block(0, 2.02, -0.45, 0.24, 0.24, 0.3, { ...o, mat: WOOD });
    for (const x of [-0.55, 0.55]) b.block(x, 1.35, -0.45, 0.24, 0.26, 0.7, o);
  },
  wood: b => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 2 * PI + hash(i, 1, 1),
        r = 0.75 + 0.3 * hash(i, 2, 1);
      stick(b, [r * cos(a), 0, r * sin(a)], [0.12 * cos(a + 2), 1.9, 0.12 * sin(a + 2)], 0.06);
    }
  },
};

let made;
export const crew = g => (made ??= new Crew(g));
class Crew {
  constructor(g) {
    const { stage } = g,
      { mat } = g.edge.homes;
    Object.assign(this, { g, stage });
    this.men = Array.from({ length: 11 }, (_, id) => new Doer(stage, {
      mat, id, tall: 0.94 + 0.12 * hash(id, 3, 2),
      look: { tunic: [0.13, 0.1, 0.08], skin: [0.36, 0.23, 0.15], hair: [0.05, 0.035, 0.025], beard: id % 3 ? 'full' : 'short', head: 'bare', body: 'leather' },
    })); // prettier-ignore
    this.at = {};
    this.mesh = {};
    for (const k in bear) {
      const b = new Mason(0.4);
      bear[k](b);
      const m = (this.mesh[k] = new THREE.Mesh(b.geometry(), mat));
      Object.assign(m, { frustumCulled: false, visible: false });
      m.rotation.order = 'YXZ';
      stage.put(m, (this.at[k] = { x: 0, y: 0, z: 0 }));
      stage.figures.push(m);
    }
    this.flames = [0, 1, 2, 3, 4].map(() => new Flame(stage, [1.5, 2.1]));
  }
  // man(i, t): what each does, in the frame of the shot; big(t): { x, z, yaw, tall, lean }; fire: 0..1
  play(d, dt, { man, big, fire = 0 }) {
    const { mesh, at, flames } = this,
      under = (x, z) => sample(x, z),
      { yaw } = d.frame,
      { t } = d;
    this.men.forEach((m, i) => {
      const q = man?.(i, t);
      if (!q) return m.hide();
      const [x, , z] = d.place([q.x, 0, q.z]);
      m.update(dt, { ...q, x, z, y: under(x, z), yaw: q.yaw + yaw }, { under, time: q.time });
      m.here = { x, y: under(x, z), z, yaw: q.yaw + yaw, tall: m.tall, sit: 0 };
    });
    for (const k in mesh) mesh[k].visible = false;
    const q = big?.(t);
    if (q) {
      const k = q.tall ? 'tall' : 'four',
        [x, , z] = d.place([q.x, 0, q.z]);
      Object.assign(at[k], { x, y: under(x, z), z });
      mesh[k].rotation.set(q.lean ?? 0, q.yaw + yaw, 0);
      mesh[k].visible = true;
      this.bear = { x, y: under(x, z), z, yaw: q.yaw + yaw, tall: q.tall ? 1.45 : 0.75, sit: 0 };
    }
    if (fire) {
      const [x, , z] = d.place([0, 0, 0]),
        y = under(x, z);
      Object.assign(at.wood, { x, y, z });
      mesh.wood.visible = true;
      flames.forEach((f, i) => {
        const a = i * 1.257,
          r = i ? 0.42 : 0;
        f.burn(x + r * cos(a), y + (i ? 1.0 : 1.9), z + r * sin(a), dt, 1, i ? 0.01 : 3 * fire);
      });
    } else flames.forEach(f => f.out());
  }
  rest() {
    this.men.forEach(m => m.hide());
    for (const k in this.mesh) this.mesh[k].visible = false;
    this.flames.forEach(f => f.out());
  }
}
