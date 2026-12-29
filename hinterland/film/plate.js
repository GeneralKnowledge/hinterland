// The Man in Plate: he comes in out of a storm, and those who hold the corridor cannot stop him. What happens is worked out in plate_fight.js, the corridor is
// base/passage.js; here is only from where it is seen, and how fast.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { Crowd } from 'base/crowd.js';
import { Flame } from 'base/flame.js';
import { lightHall } from 'base/hall.js';
import { passage } from 'base/passage.js';
import { Staged } from 'base/staged.js';
import { pace } from './duel.js';
import { fight, DRESS, T } from './plate_fight.js';

const PLACE = { x: -1940, z: 1990, yaw: Math.PI / 2 },
  RAISED = 1.1; // its floor over the grass
const c = (x, up, f) => [x, up + RAISED, -f];
const F = fight();
let hall, crowd, flames, on;
// The corridor itself, once for the whole film.
class Hall {
  constructor(g) {
    const b = new Mason(0.4),
      { stage } = g;
    this.g = g;
    this.plan = passage(b, { dye: 3 });
    this.covers = b.covers;
    this.mesh = new THREE.Mesh(given(b.geometry()), g.roads.homes.mat);
    this.mesh.rotation.y = PLACE.yaw;
    this.mesh.renderOrder = 1;
    flames ??= this.plan.lamps.map(() => new Flame(stage, [0.5, 0.64], { bare: true }));
  }
  stand(y) {
    const { g, plan, covers } = this,
      d = (this.d = { x: PLACE.x, y, z: PLACE.z, yaw: PLACE.yaw });
    this.put = g.stage.put(this.mesh, d, true);
    // one of the places the game knows, so that neither rain nor grass comes in
    this.land = { stage: { on: true }, around: () => [{ d, solids: [], covers }] };
    g.lands.push(this.land);
    g.stage.roofs?.anew();
    plan.lamps.forEach(([x, up, z], i) => flames[i].burn(...this.at(x, up, z), 0, 1));
  }
  at(x, up, z) {
    const { x: X, y, z: Z, yaw } = this.d,
      k = Math.cos(yaw),
      s = Math.sin(yaw);
    return [X + x * k + z * s, y + up, Z - x * s + z * k];
  }
  light(day, lamps) {
    lightHall(this.g.stage, 'plate', { d: this.d, plan: this.plan, lamps, day });
  }
  leave() {
    const { g } = this;
    g.stage.take(this.put);
    g.lands.splice(g.lands.indexOf(this.land), 1);
    for (const f of flames) f.out();
    lightHall(g.stage, 'plate', null);
  }
}
class Scene {
  constructor(g, d, shot) {
    const { stage } = g,
      U = g.roads.homes.U;
    Object.assign(this, { g, d, shot });
    if (crowd?.stage !== stage) crowd = new Crowd(stage, { max: 7, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce, mat: g.roads.homes.mat }); // prettier-ignore
    if (hall?.g !== g) hall = new Hall(g);
    const floor = d.frame.y + RAISED;
    hall.stand(floor);
    this.staged = new Staged(stage, F, {
      mat: g.fight.mesh.material,
      at: PLACE,
      ground: () => floor,
      dress: DRESS,
    });
    this.at(0, 0);
  }
  at(t, dt) {
    this.t = this.shot.when(Math.max(0, t));
    this.list = this.staged.show(this.t);
    crowd.show(this.list, dt);
    // lightning, told as [film seconds of the shot, how bright]
    const flash = (this.shot.flash ?? []).reduce((s, [at, k]) => s + (t < at ? 0 : k * Math.exp(-(t - at) * 7) * (t - at < 0.06 || t - at > 0.11 ? 1 : 0.25)), 0); // prettier-ignore
    this.flash = flash;
    hall.light((this.shot.day ?? 1.5) + 7 * flash, this.shot.lamps ?? [0.6, 0.6, 0.6, 0.6]);
  }
  // Somebody for the camera.
  who(name) {
    const o = this.list.find(o => o.name === name),
      yaw = PLACE.yaw;
    if (!name.startsWith('bolt')) return { id: o.id, x: o.x, y: o.y, z: o.z, yaw, tall: 1 };
    const q = F.things(this.t).find(q => q.id === 'b' + name.at(-1)) ?? { at: F.bolt1.goal, way: [0, 0, 0] },
      p = this.staged.place(q.at.map((v, i) => v + 0.2 * q.way[i]));
    return { ...p, y: this.staged.place([0, 0, 0]).y, yaw };
  }
  end() {
    this.staged.end();
    hall.leave();
    crowd.show([], 0);
  }
}
const names = { he: 'hero', one: 'one', two: 'two', three: 'three', four: 'four', five: 'five', six: 'six', bolt0: 'bolt0', bolt1: 'bolt1' }; // prettier-ignore
const DARK = { warm: 0.15, sat: 0.86, hard: 0.62, lift: 0.004, glow: 0.2, grain: 0.024, edge: 0.4 };
const shot = (name, seconds, times, cam, more = {}) => ({
  name,
  seconds,
  T: 0.3,
  sky: 'storm',
  grade: DARK,
  bright: 1.15,
  stop: 4,
  hand: 0.5,
  ease: 'even',
  from: PLACE,
  fixed: true,
  warm: 3,
  alone: true,
  cast: Object.fromEntries(Object.entries(names).map(([k, n]) => [k, () => () => (on ? on.who(n) : { ...PLACE, y: 0 })])), // prettier-ignore
  cam,
  when: pace(times.map(([a, b]) => [a * seconds, b])), // which moment of the fight is seen then
  set(g, d) {
    on = new Scene(g, d, this);
  },
  each: (g, t, dt) => on.at(t, dt),
  late(g, t, dt, d) {
    if (d.lens) d.lens.movers = on.list.map(o => ({ id: o.id, x: o.x, y: o.y, z: o.z, tall: 1.8 }));
    const f = g.stage.U.uFlash.value;
    if (on.flash > 0.01) f.set(0.1, 0.5, 0.86, on.flash);
  },
  end() {
    on?.end();
    on = null;
  },
  ...more,
  ...(UPRIGHT[name] && { tall: { cam: cam.map((k, i) => ({ ...k, ...UPRIGHT[name][i] })) } }),
});
// On a telephone held upright two people stand beside each other only when seen along the corridor.
const UPRIGHT = {
  glance: [{ fov: 48 }, { look: c(-0.05, 1.42, 1.95), fov: 50 }],
  swing: [{ at: c(1.55, 1.1, 7.3), look: c(-0.1, 1.15, 4.6), fov: 58 }, { at: c(1.4, 1.0, 7.5), look: c(-0.5, 1.1, 4.9), fov: 60 }],
  wall: [{ look: c(-1.6, 1.1, 5.35), fov: 58 }, { look: c(-1.7, 0.7, 5.5), fov: 56 }],
  back: [{ fov: 64 }, { look: c(0.3, 1.05, 7.2), fov: 66 }],
  sword: [{ at: c(-1.2, 1.75, 5.9), look: c(0.0, 1.3, 8.0), fov: 58 }, { at: c(-1.1, 1.75, 6.2), look: c(0.0, 1.35, 8.4), fov: 56 }],
  throat: [{ at: c(1.75, 1.35, 11.1), look: c(0, 1.35, 8.8), fov: 54 }, { at: c(1.6, 1.2, 11.1), look: c(0, 1.5, 8.8), fov: 54 }],
  slam: [{ look: c(0, 1.25, 8.95), fov: 60 }, { look: c(0, 0.85, 9.2), fov: 60 }],
  boot: [{ look: c(0, 0.75, 9.7), fov: 58 }, { look: c(-0.02, 0.8, 9.9), fov: 58 }],
  helm: [{ look: c(0, 1.58, 11.7), fov: 48 }, { look: c(0, 1.6, 11.8), fov: 46 }],
  butt: [{ at: c(1.6, 1.55, 10.9), look: c(0, 1.35, 12.9), fov: 54 }, { at: c(1.6, 1.5, 10.9), look: c(-0.1, 1.05, 13.1), fov: 60 }],
  mace: [{ look: c(0.35, 1.5, 12.65), fov: 64 }, { look: c(0.3, 1.5, 12.45), fov: 62 }],
  high: [{ at: c(-1.3, 0.9, 15.6), look: c(0.35, 1.4, 12.8), fov: 58 }, { at: c(-1.25, 0.75, 15.7), look: c(0.4, 1.05, 12.9), fov: 58 }],
  nothing: [{ frame: [-0.2, 0] }, { frame: [-0.2, 0] }],
  door: [{ look: c(0.8, 1.3, 20), fov: 56 }, { look: c(0.1, 1.4, 20.3), fov: 48 }],
}; // prettier-ignore
export const shots = [
  // --- They hear it first.
  shot('wait', 3.4, [[0, -0.9], [1, 0.1]], [
    { at: c(0.0, 1.95, 18.0), look: c(0.1, 1.25, 8), fov: 40, focus: ['four', 'chest'] },
    { at: c(0.05, 1.8, 16.6), look: c(0.1, 1.3, 6), fov: 34, focus: c(0, 1.4, 1) },
  ], { stop: 2.8, warm: 30, flash: [[1.7, 1]], pull: [0.4, 0.8] }),
  shot('gate', 3.2, [[0, 0.1], [1, 1.7]], [
    { at: c(-0.5, 0.35, 5.6), look: c(0, 1.25, 0), fov: 34 },
    { at: c(-0.42, 0.4, 5.0), look: c(0, 1.25, 0.5), fov: 34 },
  ], { stop: 4, flash: [[0.5, 1.2], [0.9, 0.6]] }),
  shot('aim', 1.6, [[0, 1.55], [1, T.bolt - 0.02]], [
    { at: c(0.1, 1.42, 17.0), look: ['six', 1.42], fov: 24 },
    { at: c(0.14, 1.42, 17.15), look: ['six', 1.45], fov: 22 },
  ], { stop: 2.4 }),
  // --- A bolt.
  shot('glance', 2.6, [[0, T.hit1 - 0.05], [0.4, T.hit1], [0.75, T.hit1 + 0.045], [1, T.hit1 + 0.1]], [
    { at: c(1.35, 1.3, 2.45), look: c(0.05, 1.4, 1.75), fov: 36 },
    { at: c(1.2, 1.25, 2.55), look: c(0.0, 1.42, 1.8), fov: 36 },
  ], { stop: 5.6, hand: 0.25 }),
  shot('on', 2, [[0, T.hit1 + 0.1], [1, 4.1]], [
    { on: 'he', part: 1.25, size: 1.7, side: -14, rise: -4, fov: 34, frame: [0.05, 0] },
    { on: 'he', part: 1.35, size: 1.25, side: -8, rise: -4, fov: 34, frame: [0.05, 0] },
  ], { stop: 3.5, hand: 0.9 }),
  // --- The first, with everything he has.
  shot('swing', 2.4, [[0, 4.05], [0.45, T.one - 0.07], [0.7, T.one + 0.1], [1, T.one + 0.5]], [
    { at: c(1.85, 1.0, 6.3), look: c(0, 1.25, 4.5), fov: 52 },
    { at: c(1.7, 0.95, 6.5), look: c(-0.4, 1.2, 4.9), fov: 52 },
  ], { stop: 5.6, hand: 1.2 }),
  shot('wall', 1.7, [[0, T.one + 0.42], [0.35, T.one + 0.62], [1, T.one + 1.75]], [
    { at: c(0.1, 0.9, 6.9), look: c(-1.8, 1.15, 5.6), fov: 40 },
    { at: c(0.0, 0.7, 6.8), look: c(-1.8, 0.65, 5.6), fov: 40 },
  ], { stop: 4, hand: 1.2 }),
  // --- The spear.
  shot('spear', 2, [[0, 5.75], [0.55, T.spear], [0.8, T.spear + 0.12], [1, T.spear + 0.28]], [
    { at: c(-1.75, 1.35, 7.5), look: c(0.1, 1.25, 6.3), fov: 46 },
    { at: c(-1.7, 1.3, 7.2), look: c(0.05, 1.3, 6.1), fov: 42 },
  ], { stop: 5.6, hand: 0.8 }),
  shot('back', 2.2, [[0, T.spear + 0.25], [0.4, T.two - 0.05], [0.65, T.two + 0.1], [1, T.two + 0.62]], [
    { at: c(-1.6, 1.0, 9.6), look: c(0.2, 1.2, 7.1), fov: 48 },
    { at: c(-1.45, 0.8, 9.7), look: c(0.45, 1.05, 7.4), fov: 48 },
  ], { stop: 5.6, hand: 1.2 }),
  // --- The third hits him as well as anybody can.
  shot('sword', 2.2, [[0, 8.2], [0.45, T.sword], [0.72, T.sword + 0.1], [1, T.sword + 0.3]], [
    { at: c(-1.85, 1.75, 8.0), look: c(0.0, 1.4, 8.6), fov: 46 },
    { at: c(-1.7, 1.7, 7.9), look: c(0, 1.45, 8.5), fov: 40 },
  ], { stop: 5.6 }),
  shot('throat', 2.4, [[0, T.sword + 0.28], [0.35, T.grab + 0.02], [1, T.lift + 0.1]], [
    { at: c(1.7, 1.35, 9.3), look: c(0.0, 1.42, 8.9), fov: 44 },
    { at: c(1.55, 1.15, 9.5), look: c(0.0, 1.55, 8.9), fov: 46 },
  ], { stop: 4 }),
  shot('held', 1.8, [[0, T.lift + 0.1], [1, T.slam - 0.05]], [
    { at: c(0.42, 1.62, 8.0), look: c(-0.02, 1.86, 9.15), fov: 34 },
    { at: c(0.36, 1.6, 8.1), look: c(-0.02, 1.88, 9.15), fov: 32 },
  ], { stop: 2.8, hand: 0.6 }),
  shot('slam', 2.2, [[0, T.slam - 0.08], [0.35, T.floor - 0.04], [0.5, T.floor + 0.05], [1, T.floor + 0.7]], [
    { at: c(-1.85, 0.5, 10.6), look: c(0.0, 1.25, 9.2), fov: 48 },
    { at: c(-1.7, 0.35, 10.7), look: c(0.0, 0.78, 9.4), fov: 46 },
  ], { stop: 5.6, hand: 1.6 }),
  // --- Over him, and on.
  shot('boot', 2.8, [[0, T.chest - 0.5], [0.4, T.chest], [0.6, T.chest + 0.14], [1, T.chest + 0.72]], [
    { at: c(0.9, 0.22, 11.1), look: c(0.0, 0.5, 9.7), fov: 44 },
    { at: c(1.35, 0.24, 11.3), look: c(-0.02, 0.62, 9.9), fov: 46 },
  ], { stop: 4 }),
  shot('fourth', 1.6, [[0, 12.9], [1, 13.72]], [
    { at: c(0.42, 1.5, 10.6), look: ['four', 1.5], fov: 26 },
    { at: c(0.4, 1.5, 11.0), look: ['four', 1.5], fov: 24 },
  ], { stop: 2.8, hand: 0.8, bright: 1.35 }),
  shot('helm', 2, [[0, T.helm - 0.16], [0.4, T.helm], [0.7, T.helm + 0.08], [1, T.helm + 0.24]], [
    { at: c(-1.35, 1.6, 12.7), look: c(0.0, 1.58, 11.95), fov: 36 },
    { at: c(-1.2, 1.58, 12.75), look: c(0.0, 1.6, 11.9), fov: 34 },
  ], { stop: 4, hand: 0.4 }),
  shot('butt', 2.2, [[0, T.butt - 0.34], [0.4, T.butt], [0.6, T.butt + 0.07], [1, T.flat - 0.12]], [
    { at: c(1.75, 1.45, 12.7), look: c(-0.02, 1.4, 12.75), fov: 44 },
    { at: c(1.75, 1.3, 12.8), look: c(-0.1, 1.15, 12.7), fov: 46 },
  ], { stop: 5.6, hand: 1 }),
  // --- One gets him from the side.
  shot('mace', 1.9, [[0, T.mace - 0.3], [0.4, T.mace], [0.65, T.mace + 0.08], [1, T.mace + 0.42]], [
    { at: c(-1.4, 1.5, 13.6), look: c(0.35, 1.55, 12.5), fov: 40 },
    { at: c(-1.3, 1.5, 13.6), look: c(0.3, 1.55, 12.5), fov: 36 },
  ], { stop: 4 }),
  shot('turns', 2.8, [[0, T.mace + 0.75], [1, T.three - 0.62]], [
    { at: c(0.95, 1.66, 13.5), look: c(0.0, 1.6, 12.34), fov: 24, focus: ['he', 'face'] },
    { at: c(0.78, 1.64, 13.3), look: c(0.0, 1.6, 12.34), fov: 22, focus: ['he', 'face'] },
  ], { stop: 2.4, hand: 0.3 }),
  shot('high', 2.4, [[0, T.three - 0.62], [0.4, T.three - 0.12], [0.62, T.three + 0.05], [1, T.three + 0.75]], [
    { at: c(-1.7, 0.8, 13.9), look: c(0.45, 1.45, 12.9), fov: 54 },
    { at: c(-1.6, 0.6, 14.1), look: c(0.5, 1.05, 13.0), fov: 54 },
  ], { stop: 5.6, hand: 1.2 }),
  // --- One is left.
  shot('last', 2.6, [[0, 19.3], [0.75, T.bolt2 - 0.02], [1, T.hit2 + 0.03]], [
    { at: c(1.0, 1.62, 20.35), look: c(0.3, 1.35, 13), fov: 34, focus: ['he', 'chest'] },
    { at: c(0.96, 1.6, 20.3), look: c(0.3, 1.4, 14), fov: 30, focus: ['he', 'chest'] },
  ], { stop: 2.8 }),
  shot('nothing', 2, [[0, T.hit2 - 0.03], [0.35, T.hit2 + 0.03], [0.6, T.hit2 + 0.12], [1, T.hit2 + 0.85]], [
    { on: 'he', part: 1.55, size: 0.8, side: -16, rise: -3, fov: 26, frame: [0.05, 0] },
    { on: 'he', part: 1.55, size: 0.7, side: -10, rise: -3, fov: 26, frame: [0.05, 0] },
  ], { stop: 2.8, hand: 0.4 }),
  shot('door', 2.4, [[0, T.bolt2 + 0.75], [1, T.last - 1.9]], [
    { at: c(-1.3, 1.5, 18.6), look: c(0.1, 1.35, 20.3), fov: 40 },
    { at: c(-1.2, 1.5, 18.9), look: c(0.12, 1.4, 20.3), fov: 36 },
  ], { stop: 4, hand: 1.6 }),
  shot('sees', 2.4, [[0, T.last - 1.8], [1, T.last - 0.42]], [
    { at: c(-0.62, 1.7, 18.2), look: c(0.14, 1.2, 20.3), fov: 38, focus: ['six', 'chest'] },
    { at: c(-0.75, 1.85, 18.1), look: c(0.14, 0.85, 20.3), fov: 38, focus: ['six', 0.8] },
  ], { stop: 3.5, hand: 0.6 }),
  shot('falls', 1.3, [[0, T.last - 0.42], [0.8, T.last - 0.07], [1, T.last - 0.03]], [
    { at: c(0.2, 0.55, 20.1), look: c(0.12, 1.75, 18.9), fov: 56 },
    { at: c(0.18, 0.5, 20.1), look: c(0.14, 1.72, 18.9), fov: 56 },
  ], { stop: 4, hand: 0.8 }),
  // --- What is left of them.
  shot('end', 5.4, [[0, T.last + 0.5], [1, T.last + 3]], [
    { at: c(-0.35, 0.5, 3.4), look: c(0.05, 0.95, 14), fov: 34 },
    { at: c(-0.2, 0.95, 1.6), look: c(0.05, 1.05, 14), fov: 36 },
  ], { stop: 8, ease: 'in', flash: [[2.4, 1.1], [2.75, 0.6]] }),
]; // prettier-ignore
export const cut = { in: 1.4, out: 1.6 };
export const title = 'The Man in Plate';
export const credits = ['Wind, rain and steps: recordings in the public domain (CC0)'];
export const sound = () => import('./sound/plate.js');
