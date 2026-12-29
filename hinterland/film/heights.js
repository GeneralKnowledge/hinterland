// People of every height side by side, for looking at after a change to base/stature.js or to how bodies are drawn:
//   node hinterland/tools/film.mjs heights look=2 only=line,door,seats,work,street
import * as THREE from 'base/vendor/three.module.min.js';
import { at, move } from '../js/director.js';
import { sample } from '../js/map.js';
import { Crowd } from 'base/crowd.js';
import { Mason } from 'base/blocks.js';
import { WOOD } from 'base/stuff.js';
import { stool } from 'base/goods.js';
import { cart } from 'base/homes.js';
import { stature, ducks } from 'base/stature.js';

const AT = { x: 126, z: 2560, yaw: 0 };
let w;
function wake(g) {
  if (w) return w;
  const { stage } = g,
    { homes } = g.edge,
    mesh = f => {
      const b = new Mason(0.4);
      f(b);
      const m = new THREE.Mesh(b.geometry(), homes.mat),
        at = { x: 0, y: 0, z: 0 };
      m.visible = false;
      stage.put(m, at);
      return { m, at };
    };
  w = {
    many: new Crowd(stage, { max: 16, uFolk: homes.U.uFolk, uFire: homes.U.uFire, uBounce: homes.U.uBounce, mat: homes.mat }), // prettier-ignore
    door: mesh(b => {
      for (const x of [-0.53, 0.53]) b.block(x, -0.1, 0, 0.14, 1.84, 0.17, { mat: WOOD });
      b.block(0, 1.74, 0, 1.4, 0.17, 0.22, { mat: WOOD });
    }) /* as high as those of a village */,
    stools: [0, 1, 2].map(() => mesh(b => stool(b))),
    carts: [0, 1].map(() => mesh(b => cart(b, 0, 0, 0, 0, { load: 5 }))),
  };
  return w;
}
const one = (id, tall, o) => ({ id, tall, folk: id % 7, tone: (id * 0.37) % 1, hood: 0, stoop: 0, work: 0, sit: 0, gear: -1, wear: 0, ...o }); // prettier-ignore
// people(t): who is there, { x, z } from AT
const shot = (name, people, things, cam, seconds = 3) => ({
  name,
  seconds,
  T: 0.42,
  sky: 'fair',
  from: AT,
  ease: 'even',
  hand: 0,
  stop: 9,
  cast: {
    all: g => {
      wake(g);
      const y = sample(AT.x, AT.z);
      return () => ({ ...AT, y });
    },
  },
  each(g, t, dt) {
    const y = sample(AT.x, AT.z);
    for (const [q, x, z] of things(w)) {
      q.m.visible = true;
      Object.assign(q.at, { x: AT.x + x, y, z: AT.z + z });
    }
    w.many.show(
      people(t).map(p => ({ yaw: Math.PI, ...p, x: AT.x + p.x, y, z: AT.z + p.z })),
      dt,
    );
  },
  end() {
    w.many.show([], 0.01);
    for (const q of [w.door, ...w.stools, ...w.carts]) q.m.visible = false;
  },
  cam,
});
const LINE = [
    [-3.5, 4],
    [-0.5, 8],
    [0.5, 13],
    [-3.2, 30],
    [-1, 80],
    [-1, 30],
    [0, 30],
    [1, 30],
    [2, 30],
    [4.4, 30],
  ].map(([grows, age], i) => one(i + 3, stature({ id: i + 3, sex: +(i % 3 === 1), grows }, age))),
  GIANT = 1.17,
  SMALL = 0.82;
export const shots = [
  {
    // as it is, with nobody put there
    name: 'street',
    seconds: 5,
    T: 0.42,
    day: 5,
    from: at('cities', 'Hartholm, the market'),
    ease: 'even',
    hand: 0.4,
    stop: 8,
    cast: { one: (g, d) => d.near() },
    cam: move.orbit({ on: 'one', part: 'chest', size: 3.2, side: 0, by: 40, rise: 4, fov: 36 }),
  },
  shot('line', () => LINE.map((p, i) => ({ ...p, x: (i - 4.5) * 0.72, z: 0 })), () => [], move.orbit({ on: 'all', part: 'chest', size: 3.4, side: 180, by: 10, rise: 2, fov: 40 })), // prettier-ignore
  shot(
    'door',
    t =>
      [GIANT, 0.95].map((tall, i) => {
        const z = -1.7 + 1.2 * t - i * 1.7,
          far = Math.abs(z);
        return one(40 + i, tall, { x: 0, z, stoop: ducks(tall, 1.72) * Math.max(0, Math.min(1, (1.5 - far) / 0.9)) }); // prettier-ignore
      }),
    w => [[w.door, 0, 0]],
    move.orbit({ on: 'all', part: 'chest', size: 3, side: 70, by: 10, rise: 3, fov: 32 }),
    3.8,
  ),
  shot('seats', () => [GIANT, 1, SMALL].map((tall, i) => one(50 + i, tall, { x: (i - 1) * 0.95, z: 0, act: 'sitting-idle', seat: 'stool' })), w => w.stools.map((s, i) => [s, (i - 1) * 0.95, 0]), move.orbit({ on: 'all', part: 'hands', size: 2.4, side: 145, by: 10, rise: 6, fov: 30 })), // prettier-ignore
  shot(
    'work',
    () => [
      one(60, GIANT, { x: -1.9, z: 0, act: 'sweep' }),
      one(61, SMALL, { x: -0.9, z: 0, act: 'sweep' }),
      ...[GIANT, SMALL].map((tall, i) => {
        const x = 0.6 + i * 1.6;
        return one(62 + i, tall, { x, z: 0, act: 'pull', hauls: { x: AT.x + x, y: sample(AT.x, AT.z), z: AT.z - 1.7, yaw: Math.PI } }); // prettier-ignore
      }),
    ],
    w => w.carts.map((c, i) => [c, 0.6 + i * 1.6, -1.7]),
    move.orbit({ on: 'all', part: 'hands', size: 3.4, side: 150, by: 10, rise: 8, fov: 36 }),
  ),
];
