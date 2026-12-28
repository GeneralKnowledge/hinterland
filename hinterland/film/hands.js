// Things in people's hands, from close by, for looking at after a change to base/held.js, uses.js or grips.js:
//   node hinterland/tools/film.mjs hands look=3 only=sweep,hoe
// Each shot is one use, done by one of the few (Doer) on the left and one of a crowd on the right.
import { move } from '../js/director.js';
import { sample } from '../js/map.js';
import { Doer } from 'base/doer.js';
import { Crowd } from 'base/crowd.js';
import { USES } from 'base/uses.js';
import { cart } from 'base/homes.js';
import { Mason } from 'base/blocks.js';
import { stool } from 'base/goods.js';
import * as THREE from 'base/vendor/three.module.min.js';

const AT = { x: 96, z: 2338, yaw: 0 };
let two;
const high = (x, z) => sample(x, z);
function wake(g) {
  if (two) return two;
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
  two = {
    one: new Doer(stage, {
      mat: homes.mat,
      look: { tunic: [0.09, 0.11, 0.07], head: 'bare', beard: 'stubble' },
      id: 2,
    }),
    many: new Crowd(stage, { max: 8, uFolk: homes.U.uFolk, uFire: homes.U.uFire, uBounce: homes.U.uBounce, mat: homes.mat }), // prettier-ignore
    cart: mesh(b => cart(b, 0, 0, 0, 0, { load: 5 })),
    seats: [0, 1].map(() => mesh(b => stool(b))),
  };
  return two;
}
// who: which of USES; or a recorded movement with something in the hand (led), by what a Doer and a crowd call it
const shot = (
  name,
  {
    doer = name,
    act = name,
    walks = USES[name]?.walks,
    more = {},
    size = 'knees',
    side = 38,
    part = 'hands',
    ...o
  } = {},
) => ({
  name,
  seconds: o.seconds ?? 2.4,
  T: 0.42,
  sky: 'fair',
  from: AT,
  ease: 'even',
  hand: 0,
  stop: 9,
  cast: {
    both: g => {
      wake(g);
      two.y = high((two.x = AT.x), (two.z = AT.z));
      return () => ({ x: two.x, y: two.y, z: two.z, yaw: 0 });
    },
  },
  each(g, t, dt) {
    const w = two,
      up = high,
      go = walks ? -1.25 * t : 0,
      sits = USES[name]?.seat;
    w.x = AT.x;
    w.z = AT.z + go;
    w.y = up(w.x, w.z);
    const a = { x: w.x - 0.62, z: w.z, yaw: 0 },
      b = { x: w.x + 0.62, z: w.z, yaw: 0 };
    w.one.update(dt, { ...a, y: up(a.x, a.z), do: doer, seat: sits ? 'stool' : undefined }, { under: up });
    const q = { id: 21, tall: 1, folk: 3, tone: 0.4, hood: 0, stoop: 0, work: 0, sit: 0, gear: -1, wear: 0, seat: sits ? 'stool' : undefined, ...b, y: up(b.x, b.z), act, ...more }; // prettier-ignore
    w.cart.m.visible = act === 'pull';
    if (act === 'pull') {
      Object.assign(w.cart.at, { x: b.x, z: b.z + 1.7, y: up(b.x, b.z + 1.7) });
      q.hauls = { ...w.cart.at, yaw: 0 };
    }
    w.seats.forEach((s, i) => {
      s.m.visible = !!sits;
      Object.assign(s.at, i ? { x: b.x, y: q.y, z: b.z } : { x: a.x, y: up(a.x, a.z), z: a.z });
    });
    w.many.show([q], dt);
  },
  end() {
    two.one.hide();
    two.many.show([], 0.01);
    two.cart.m.visible = false;
    for (const s of two.seats) s.m.visible = false;
  },
  cam: move.orbit({ on: 'both', part, size, side, by: 12, rise: 6, fov: 24 }),
});
export const shots = [
  shot('sweep', { size: 2.2 }),
  shot('hoe', { size: 2.2 }),
  shot('rake', { size: 2.2 }),
  shot('dig', { doer: 'dig', act: 'shovel-dig', size: 2.2 }),
  shot('split', { size: 2.7 }),
  shot('chop', { doer: 'chop', act: 'chop-tree', size: 2.2 }),
  shot('saw', { size: 1.8 }),
  shot('smith', { size: 1.7, part: 'chest' }),
  shot('hammer', { size: 1.7 }),
  shot('bellows', { size: 1.7, part: 'chest' }),
  shot('whittle', { size: 1.3 }),
  shot('snip', { size: 1.2, part: 'chest' }),
  shot('stir', { size: 1.9 }),
  shot('drink', { size: 1.5, seconds: 3.4 }),
  shot('fish', { size: 2.2 }),
  shot('pour', { size: 1.7, seconds: 3 }),
  shot('bucket', { size: 2 }),
  shot('basket', { size: 2 }),
  shot('hamper', { size: 2 }),
  shot('armful', { size: 2 }),
  shot('pull', { doer: 'buckets', size: 2.3 }),
];
