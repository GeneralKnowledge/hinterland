// Two Swords: two archers, a third man who comes running, and the one they were sent for. What happens is worked out in duel_fight.js; here is only from where
// it is seen, and how fast. Every shot names the stretch of the fight it shows, so time can be slowed where an arrow meets a blade.
import { Crowd } from 'base/crowd.js';
import { Staged } from 'base/staged.js';
import { fight, DRESS, T } from './duel_fight.js';
import { sample } from '../js/map.js';

const PLACE = { x: -1880, z: 1990, yaw: Math.PI };
// [to the right, up, forwards] as in the fight, for the director
const c = (x, up, f) => [x, up, -f];
let F, crowd, on;
// Film seconds to seconds of the fight, through [[film, fight], ...] without a jolt where the pace changes.
export const pace = l => {
  const n = l.length,
    d = l.slice(1).map((q, i) => (q[1] - l[i][1]) / (q[0] - l[i][0])),
    m = l.map((_, i) =>
      i === 0 ? d[0] : i === n - 1 ? d[n - 2] : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]),
    );
  return t => {
    let i = 0;
    while (i < n - 2 && t > l[i + 1][0]) i++;
    const h = l[i + 1][0] - l[i][0],
      u = Math.max(0, Math.min(1, (t - l[i][0]) / h)),
      u2 = u * u,
      u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * l[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * l[i + 1][1] + (u3 - u2) * h * m[i + 1]; // prettier-ignore
  };
};
class Scene {
  constructor(g, d, when) {
    F ??= fight();
    const { stage } = g,
      U = g.roads.homes.U;
    Object.assign(this, { g, d, when });
    if (crowd?.stage !== stage) crowd = new Crowd(stage, { max: 4, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce, mat: g.roads.homes.mat }); // prettier-ignore
    this.staged = new Staged(stage, F, {
      mat: g.fight.mesh.material,
      at: d.frame,
      ground: sample,
      dress: DRESS,
    });
    this.at(0, 0);
  }
  at(t, dt) {
    this.t = this.when(Math.max(0, t));
    this.list = this.staged.show(this.t);
    crowd.show(this.list, dt);
  }
  // Somebody, or something that flies, for the camera.
  who(name) {
    if (name === 'blade') {
      const q = F.things(this.t).find(q => q.id === 'right');
      return {
        ...this.staged.place(q.at),
        y: this.staged.place([q.at[0], 0, q.at[2]]).y,
        yaw: this.d.frame.yaw,
      };
    }
    const o = this.list.find(o => o.name === name);
    return { id: o.id, x: o.x, y: o.y, z: o.z, yaw: this.d.frame.yaw, tall: 1 };
  }
  end() {
    this.staged.end();
    crowd.show([], 0);
  }
}
const names = { he: 'hero', one: 'one', two: 'two', three: 'three', blade: 'blade' };
const shot = (name, seconds, times, cam, more = {}) => ({
  name,
  seconds,
  T: 0.075,
  sky: 'fair',
  grade: 'film',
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
    on = new Scene(g, d, this.when);
  },
  each: (g, t, dt) => on.at(t, dt),
  // those in it are sharp when the camera goes along with them
  late(g, t, dt, d) {
    if (d.lens) d.lens.movers = on.list.map(o => ({ id: o.id, x: o.x, y: o.y, z: o.z, tall: 1.8 }));
  },
  end() {
    on?.end();
    on = null;
  },
  ...more,
  ...(UPRIGHT[name] && { tall: { cam: cam.map((k, i) => ({ ...k, ...UPRIGHT[name][i] })) } }),
});
// On a telephone held upright there is room for one and a half people beside each other: a wider lens, and a few cameras that look elsewhere.
const UPRIGHT = {
  stand: [{ look: c(-0.45, 1.1, 0), fov: 48 }, { look: c(-0.35, 1.15, 0), fov: 50 }],
  draw: [{ look: c(-2.05, 1.35, 6.6), fov: 50 }, { look: c(-2.05, 1.35, 6.6), fov: 46 }],
  dodge: [{ fov: 46 }, { fov: 48 }],
  ready: [{ fov: 42 }, { fov: 42 }],
  glance: [{ look: c(0.36, 1.4, 0.72), fov: 58 }, { look: c(0.3, 1.42, 0.66), fov: 58 }],
  spins: [{ fov: 48 }, { fov: 48 }],
  cross: [{ at: c(4.5, 1.2, 0.8), look: c(0, 1.05, 1.3), fov: 66 }, { look: c(0, 1.15, 0.9), fov: 66 }],
  disarm: [{ at: c(2.5, 1.5, -0.9), look: c(0, 1.35, 0.8), fov: 62 }, { at: c(2.6, 1.4, -0.8), look: c(0, 1.4, 0.8), fov: 62 }],
  kick: [{ look: c(0, 0.95, 1.05), fov: 64 }, { look: c(0, 0.8, 1.5), fov: 66 }],
  wind: [{ fov: 46 }, { fov: 48 }],
  flight: [{ fov: 50 }, { fov: 46 }],
  hits: [{ fov: 50 }, { fov: 54 }],
  run: [{ frame: [0, 0] }, { frame: [0, 0] }],
  nerves: [{ fov: 56 }, { fov: 56 }],
  tackle: [{ fov: 60 }, { fov: 64 }],
  blow: [{ at: c(5.2, 0.7, 16.2), look: c(7.95, 0.7, 14.75), fov: 60 }, { at: c(5.3, 0.65, 16.1), look: c(8.0, 0.6, 14.8), fov: 58 }],
  looks: [{ fov: 46 }, { fov: 42 }],
  boot: [{ fov: 62 }, { look: c(0.45, 0.7, 3.8), fov: 64 }],
}; // prettier-ignore
const M = () => T.meets ?? 2.955;
F = fight();
export const shots = [
  // --- They have found him.
  shot('stand', 4.5, [[0, -0.9], [1, 0.12]], [
    { at: c(-1.25, 0.95, -3.4), look: c(0.5, 1.35, 6), fov: 38 },
    { at: c(-0.95, 1.05, -2.7), look: c(0.4, 1.35, 6), fov: 38 },
  ], { stop: 8 }),
  shot('face', 2.2, [[0, 0.1], [1, 0.9]], [
    { at: c(-0.62, 1.66, 1.9), look: c(-0.04, 1.6, 0), fov: 19 },
    { at: c(-0.5, 1.66, 1.65), look: c(-0.02, 1.62, 0), fov: 18 },
  ], { stop: 2.4 }),
  shot('charge', 1.7, [[0, 0.7], [1, 1.95]], [
    { at: c(0.5, 0.55, 4.2), look: ['three', 'chest'], fov: 17 },
    { at: c(0.4, 0.5, 4.2), look: ['three', 'chest'], fov: 21 },
  ], { stop: 4, hand: 1.2 }),
  shot('draw', 1.9, [[0, 1.5], [1, 2.3]], [
    { at: c(-7.35, 1.62, 15.1), look: c(-2.4, 1.32, 5), fov: 34, focus: c(-6.3, 1.4, 13.6) },
    { at: c(-7.25, 1.6, 14.95), look: c(-2.4, 1.32, 5), fov: 31, focus: c(0, 1.4, 0) },
  ], { stop: 2.8 }),
  // --- The first goes by.
  shot('dodge', 3.2, [[0, 2.3], [0.25, 2.5], [0.8, 2.6], [1, 2.72]], [
    { at: c(1.75, 1.4, 1.15), look: c(-0.02, 1.28, 0.1), fov: 34 },
    { at: c(1.45, 1.36, 1.35), look: c(-0.02, 1.26, 0.1), fov: 34 },
  ], { stop: 5.6, hand: 0.3 }),
  // --- The second does not.
  shot('ready', 1.5, [[0, 2.7], [0.6, 2.88], [1, 2.92]], [
    { at: c(2.2, 1.35, 1.55), look: c(0.15, 1.35, 0.35), fov: 32 },
    { at: c(1.9, 1.3, 1.6), look: c(0.2, 1.38, 0.45), fov: 30 },
  ], { stop: 5.6, hand: 0.3 }),
  shot('glance', 3.2, [[0, M() - 0.04], [0.45, M() + 0.002], [0.8, M() + 0.035], [1, M() + 0.07]], [
    { at: c(1.3, 1.3, 1.3), look: c(0.3, 1.45, 0.55), fov: 36 },
    { at: c(1.2, 1.24, 1.3), look: c(0.24, 1.47, 0.5), fov: 36 },
  ], { stop: 5.6, hand: 0.2 }),
  shot('spins', 1.5, [[0, M() + 0.07], [1, 3.36]], [
    { at: c(2.7, 1.15, 1.9), look: c(0.0, 1.4, 0.1), fov: 40 },
    { at: c(2.6, 1.15, 1.9), look: c(0.1, 1.35, 0.4), fov: 40 },
  ], { stop: 5.6, hand: 0.6 }),
  // --- The third.
  shot('cross', 1.9, [[0, 3.3], [0.5, 3.72], [1, 3.95]], [
    { at: c(4.3, 1.2, 0.8), look: c(0, 1.15, 1.2), fov: 32 },
    { at: c(3.7, 1.25, 0.9), look: c(0, 1.25, 1.0), fov: 32 },
  ], { stop: 5.6, hand: 1 }),
  shot('disarm', 2.2, [[0, 3.86], [0.5, 4.04], [1, 4.36]], [
    { at: c(1.9, 1.5, -0.5), look: c(-0.1, 1.45, 1.1), fov: 42 },
    { at: c(2.1, 1.35, -0.4), look: c(-0.1, 1.55, 1.2), fov: 42 },
  ], { stop: 5.6 }),
  shot('kick', 2.4, [[0, 4.3], [0.35, 4.55], [0.6, 4.72], [1, 5.32]], [
    { at: c(3.5, 0.6, 1.2), look: c(0, 0.95, 1.25), fov: 36 },
    { at: c(3.4, 0.55, 1.7), look: c(0, 0.8, 1.75), fov: 36 },
  ], { stop: 5.6, hand: 1.2 }),
  // --- One sword less.
  shot('wind', 1.9, [[0, 5.3], [0.6, 5.86], [1, 6.06]], [
    { at: c(-2.0, 1.1, 3.4), look: c(0, 1.35, 0.8), fov: 36 },
    { at: c(-1.6, 1.0, 3.3), look: c(-0.1, 1.5, 0.9), fov: 38 },
  ], { stop: 4 }),
  shot('flight', 1.8, [[0, 6.03], [1, 6.78]], [
    { at: c(-1.5, 1.8, -0.3), look: ['blade', 1.7], fov: 40 },
    { at: c(-4.6, 1.6, 10.4), look: ['blade', 1.4], fov: 40 },
  ], { stop: 5.6, hand: 0.4 }),
  shot('hits', 2.1, [[0, 6.72], [0.35, 6.98], [1, 8.0]], [
    { at: c(-3.4, 1.2, 12.6), look: c(-6.6, 1.15, 14.1), fov: 36 },
    { at: c(-3.6, 0.9, 12.7), look: c(-6.8, 0.75, 14.5), fov: 36 },
  ], { stop: 5.6 }),
  // --- The other one.
  shot('run', 1.8, [[0, 7.05], [1, 8.25]], [
    { on: 'he', part: 'chest', size: 2.6, side: 158, rise: 3, fov: 34, frame: [-0.3, 0] },
    { on: 'he', part: 'chest', size: 2.3, side: 146, rise: 1, fov: 34, frame: [-0.3, 0] },
  ], { stop: 4, hand: 1.6 }),
  shot('nerves', 1.8, [[0, 7.85], [1, 8.95]], [
    { at: c(7.3, 1.6, 15.7), look: c(5.8, 1.3, 10.4), fov: 32, focus: c(6.9, 1.4, 12.8) },
    { at: c(7.3, 1.55, 15.6), look: c(6.1, 1.25, 10.4), fov: 32, focus: 'he' },
  ], { stop: 3.5, hand: 1.2 }),
  shot('tackle', 2.4, [[0, 8.84], [0.3, 9.02], [0.65, 9.3], [1, 9.85]], [
    { at: c(10.7, 0.9, 11.2), look: c(7.1, 0.85, 13.2), fov: 36 },
    { at: c(11.2, 0.7, 11.8), look: c(7.7, 0.55, 14.2), fov: 36 },
  ], { stop: 5.6, hand: 1.2 }),
  shot('blow', 1.9, [[0, 10.15], [0.5, 10.58], [1, 11.1]], [
    { at: c(5.9, 0.5, 15.9), look: c(8.0, 0.75, 14.8), fov: 38 },
    { at: c(6.0, 0.45, 15.8), look: c(8.05, 0.65, 14.85), fov: 34 },
  ], { stop: 4, hand: 1 }),
  shot('looks', 1.9, [[0, 12.05], [1, 13.25]], [
    { at: c(5.6, 0.8, 11.4), look: c(7.7, 1.05, 14.3), fov: 36 },
    { at: c(5.7, 1.05, 11.2), look: ['he', 1.35], fov: 30 },
  ], { stop: 4 }),
  // --- One of them is not finished.
  shot('crawl', 3.4, [[0, 14.3], [1, 16.1]], [
    { at: c(-0.75, 0.42, 1.7), look: c(1.2, 0.6, 4.3), fov: 38, focus: c(0.4, 0.5, 3.4) },
    { at: c(-0.65, 0.5, 1.75), look: c(1.2, 0.8, 4.4), fov: 34, focus: ['he', 'chest'] },
  ], { stop: 2.8, pull: [0.55, 0.85] }),
  shot('boot', 2.6, [[0, 16.2], [0.4, 16.95], [0.62, 17.14], [1, 17.8]], [
    { at: c(3.7, 0.75, 1.9), look: c(0.55, 0.85, 4.0), fov: 36 },
    { at: c(3.5, 0.65, 1.6), look: c(0.35, 0.7, 3.7), fov: 36 },
  ], { stop: 5.6, hand: 1 }),
  shot('take', 3.2, [[0, 19.5], [0.45, 20.1], [1, 21.3]], [
    { at: c(2.7, 0.35, 2.2), look: c(0.9, 0.98, 3.8), fov: 42 },
    { at: c(2.6, 0.45, 2.1), look: c(0.85, 1.2, 3.8), fov: 38 },
  ], { stop: 4 }),
  shot('end', 5, [[0, 21.2], [1, 22.9]], [
    { at: c(1.6, 1.3, 7.4), look: c(0.7, 1.3, 3.6), fov: 40 },
    { at: c(2.4, 5.4, 12.5), look: c(0.2, 0.6, 1), fov: 44 },
  ], { stop: 8, ease: 'in' }),
]; // prettier-ignore
export const cut = { in: 1.2, out: 1.8 };
export const title = 'Two Swords';
export const sound = () => import('./sound/duel.js');
export const credits = ['Birds, wind and steps: recordings in the public domain (CC0)'];
