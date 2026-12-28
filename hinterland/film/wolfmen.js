// The Wolfmen: men who went wild. A fire in the wood and a ring round it, a howl at the moon, a hunt on all fours, and a bear.
// Everything is cut to the drums (wolfmen_sound.py): 120 beats a minute, so a beat is 12 frames and a bar is 2 seconds, and every shot is whole beats.
// In the frame of a shot -z is towards the moon; the fire is at 0. Who is in it: see wolfmen_standins.js.
import { at, move } from '../js/director.js';
import { crew } from './wolfmen_standins.js';

const { sin, cos, PI, min, max, floor } = Math,
  GLADE = { x: -3018, z: 2579, yaw: -1.11 },
  WOOD = at('wood', 'Under the beeches'),
  DAWN = { day: 9, T: 0.035, grade: 'cold', bright: 1.15, sky: 'fair' }, // the hunt and the bear: the first light, straight from behind the bear
  CRAG = { x: -580, z: 1350, yaw: -1.39 },
  NIGHT = { day: 8, T: 0.75, sky: 'clear', grade: 'night', bright: 1.5, hand: 0.5, ease: 'even', stop: 2 };
// A shot with people in it. cast: names for the first of them, and `bear`.
const play = (o, scene) => ({
  ...NIGHT,
  from: GLADE,
  cast: {
    ...Object.fromEntries(['one', 'two', 'three'].map((n, i) => [n, g => () => crew(g).men[i].here ?? crew(g).men[0].here])),
    ...(scene.big && { bear: g => () => crew(g).bear }),
  },
  set: (g, d) => crew(g).play(d, 0, scene),
  each: (g, t, dt, d) => crew(g).play(d, dt, scene),
  end: g => crew(g).rest(),
  ...o,
});
// Round the fire: n of them, r metres from it, w how fast.
const ring = (n = 10, r = 3.6, w = 0.42, act = 'dance') => (i, t) => {
    if (i >= n) return null;
    const a = (i / n) * 2 * PI + w * t;
    return { x: r * cos(a), z: r * sin(a), yaw: Math.atan2(cos(a), sin(a)) + 0.9 * Math.sign(w), do: act };
  },
  still = (i, x, z, yaw, act, more) => ({ x, z, yaw, do: act, ...more }),
  // running from a to b at v metres a second, each a little behind and beside the last
  runs = (n, v, gap = 2.2) => (i, t) =>
    i < n ? { x: 12 - v * t + i * gap, z: (i % 2 ? 1 : -1) * i * 0.8 + 0.25 * sin(t * 2 + i), yaw: PI / 2, do: 'fours' } : null,
  // the two who meet: he at z = 2, the bear at z = -2.6, looking at each other
  meet = (act, more) => i => (i ? null : still(0, 0, 2, 0, act, more)),
  // act: as base/wild.js has it; from, long: when in the shot it begins and how many seconds it takes; up: on its hind legs
  faced = (act, { from = 0, long = 1, up = 1, till = 1 } = {}) => t => ({
    x: 0, z: -2.6, yaw: PI, up, act: t < from ? 'stand' : act, at: max(0, min(till, (t - from) / long)),
  }); // prettier-ignore

const list = [
  // --- I. Night in the wood. A far howl, one slow drum.
  {
    ...play({}, { man: ring(10), fire: 1 }),
    name: 'glow', // a light between the trunks, nearer
    seconds: 6,
    stop: 4,
    cam: [
      { at: [5, 2.6, 40], look: [0, 2.2, 0], fov: 22 },
      { at: [1, 1.8, 27], look: [0, 1.8, 0], fov: 22 },
    ],
  },
  {
    ...play({}, { man: i => (i ? ring(9, 4.2)(i, 0) : still(0, 0, 3.0, 0, 'crouch')), fire: 1 }),
    name: 'eyes', // one of them close, the fire in his face; he looks up
    seconds: 4,
    stop: 1.4,
    cam: move.push({ on: 'one', part: 'face', size: 0.62, by: 0.8, side: 28, rise: -3, fov: 20, frame: [0.25, 0] }),
  },
  // --- II. The ring. Drums, all of them.
  {
    ...play({}, { man: ring(10), fire: 1 }),
    name: 'ring',
    seconds: 4,
    stop: 5.6,
    cam: [
      { at: [8.4, 1.15, 4.4], look: [0, 1.5, 0], fov: 40 },
      { at: [4.4, 1.15, 8.4], look: [0, 1.7, 0], fov: 40 },
    ],
  },
  {
    ...play({}, { man: ring(10), fire: 1 }),
    name: 'feet',
    seconds: 2,
    stop: 2,
    cam: [
      { at: [1.6, 0.75, 6.4], look: [0, 0.45, 0], fov: 22 },
      { at: [0.6, 0.75, 6.4], look: [0, 0.45, 0], fov: 22 },
    ],
  },
  {
    ...play({}, { man: i => (i > 1 ? ring(10)(i, 0) : still(i, 1.1 * i - 6.0, 1.5, -PI / 2, 'drum')), fire: 1 }),
    name: 'drummer',
    seconds: 2,
    cam: [
      { on: 'one', part: 'hands', size: 1.3, side: 60, rise: 6, fov: 24 },
      { on: 'one', part: 'hands', size: 1.2, side: 40, rise: 6, fov: 24 },
    ],
  },
  {
    ...play({}, { man: ring(10, 3.6, 0.5), fire: 1 }),
    name: 'among', // the camera dances too
    seconds: 4,
    stop: 2,
    hand: 1.4,
    cam: move.orbit({ on: 'one', part: 'chest', size: 1.5, side: 60, by: 60, rise: 0, fov: 34, turn: true, frame: [0.2, 0] }),
  },
  {
    ...play({}, { man: ring(10), fire: 1 }),
    name: 'above', // up with the sparks, until the moon is there
    seconds: 6,
    stop: 8,
    hand: 0.2,
    cam: [
      { at: [0, 2.2, 9], look: [0, 1.4, 0], fov: 46 },
      { t: 0.5, at: [0, 7, 13], look: [0, 3, -6], fov: 46 },
      { at: [0, 11, 16], look: [0, 27, -24], fov: 46 },
    ],
  },
  // --- III. The howl. The drums stop.
  {
    ...play({ from: CRAG, T: 0.7 }, { man: i => (i ? null : still(0, 0, 0, PI / 2, 'howl')) }),
    name: 'howl',
    seconds: 6,
    stop: 11,
    hand: 0.1,
    cam: [
      { at: [0, -1.0, 15], look: [0.1, 1.5, 0], fov: 13 },
      { at: [0, -1.0, 13], look: [0.1, 1.5, 0], fov: 13 },
    ],
  },
  {
    ...play({}, { man: (i, t) => ({ ...ring(10, 3.6, 0)(i, 0), do: t > i * 0.12 ? 'howl' : 'stand' }), fire: 1 }),
    name: 'answer', // the others
    seconds: 4,
    stop: 4,
    cam: [
      { at: [-3.4, 1.0, 7.4], look: [0, 1.7, 0], fov: 36 },
      { at: [-2.2, 1.0, 7.2], look: [0, 1.9, 0], fov: 36 },
    ],
  },
  // --- IV. The hunt. Drums, faster.
  {
    ...play({ ...DAWN, from: WOOD }, { man: runs(1, 8) }),
    name: 'fours',
    seconds: 3,
    stop: 2.8,
    hand: 1,
    cam: move.track({ on: 'one', part: 'knees', size: 2.2, side: 82, drift: 30, rise: 1, fov: 28, frame: [0.25, 0] }),
  },
  {
    ...play({ ...DAWN, from: WOOD }, { man: runs(3, 8) }),
    name: 'pack', // straight at the lens
    seconds: 2,
    cam: [
      { at: [-14, 0.4, 0.8], look: ['one', 'knees'], fov: 15 },
      { at: [-14, 0.4, 0.4], look: ['one', 'knees'], fov: 17 },
    ],
  },
  {
    ...play({ ...DAWN, from: WOOD }, { man: runs(3, 8) }),
    name: 'over', // seen from between the crowns
    seconds: 3,
    stop: 8,
    cam: [
      { at: [6, 11, 5], look: [4, 0, 0], fov: 40 },
      { at: [-12, 11, 5], look: [-14, 0, 0], fov: 40 },
    ],
  },
  // --- V. The bear. Everything stops.
  {
    ...play(DAWN, { man: meet('crouch'), big: faced('stand', { up: 0 }) }),
    name: 'meet', // over his shoulder: something large and dark
    seconds: 4,
    stop: 2.8,
    pull: [0.3, 0.6],
    cam: [
      { at: [0.7, 1.35, 4.2], look: [0, 1.1, -2], fov: 32, focus: 2 },
      { at: [0.8, 1.3, 3.9], look: [0, 1.0, -2], fov: 32, focus: 6.4 },
    ],
  },
  {
    ...play(DAWN, { man: meet('crouch'), big: faced('rear', { up: 0, from: 0.6, long: 4, till: 0.6 }) }),
    name: 'rises', // up on its hind legs, and the camera sinks
    seconds: 4,
    stop: 5.6,
    cam: [
      { at: [1.3, 1.1, 3.6], look: [0, 1.0, -2.6], fov: 40 },
      { at: [1.0, 0.8, 3.0], look: [0, 1.7, -2.6], fov: 44 },
    ],
  },
  {
    ...play({ ...DAWN, from: { ...GLADE, yaw: GLADE.yaw + 2.3 } }, { man: meet('crouch'), big: faced('roar', { long: 2.6 }) }),
    name: 'roar',
    seconds: 3,
    hand: 1.6,
    // turned round, so that the sun is on its teeth
    cam: move.push({ on: 'bear', part: 'face', size: 1.8, by: 0.6, side: 30, rise: -8, fov: 26, frame: [0, 0.1] }),
  },
  {
    ...play(DAWN, { man: (i, t) => meet(t > 1.5 ? 'roar' : 'crouch')(i), big: faced('stand') }),
    name: 'back', // he looks up at it, and roars back
    seconds: 5,
    stop: 1.8,
    hand: 0.8,
    cam: move.push({ on: 'one', part: 'face', size: 1.5, by: 0.4, side: -20, rise: 6, fov: 26 }),
  },
  // --- VI. The fight: a cut on every other beat.
  {
    ...play(DAWN, { man: (i, t) => (i ? null : { ...still(0, 0, max(0.2, 5 - 5 * t), 0, 'fours') }), big: t => ({ act: 'charge', from: { x: 0, z: -16.4 }, to: { x: 0, z: -1.2 }, at: min(1, t / 2) }) }),
    name: 'rush', // both at once, from the side
    seconds: 2,
    stop: 5.6,
    hand: 1.6,
    cam: [
      { at: [7, 1.0, 0.5], look: [0, 1.0, 0.6], fov: 34 },
      { at: [5.6, 1.0, 0], look: [0, 1.0, -0.8], fov: 34 },
    ],
  },
  {
    ...play(DAWN, { man: i => (i ? null : still(0, 0, -0.9, 0, 'duck')), big: faced('swipe') }),
    name: 'swipe', // under the paw
    seconds: 1,
    hand: 2,
    cam: [
      { at: [3.4, 0.95, 1.3], look: [0, 1.2, -1.7], fov: 42 },
      { at: [3.0, 0.95, 1.8], look: [0, 1.2, -1.7], fov: 42 },
    ],
  },
  {
    ...play(DAWN, { man: (i, t) => (i ? null : still(0, 0.4, 1 + 2.5 * t, 0, 'thrown')), big: faced('swipe', { from: -0.6 }) }),
    name: 'thrown', // past the lens
    seconds: 1,
    hand: 2,
    cam: [
      { at: [-1.2, 0.9, 5.4], look: [0.1, 1.2, -1], fov: 44 },
      { at: [-1.1, 0.9, 5.6], look: [0.3, 1.0, -1], fov: 44 },
    ],
  },
  {
    ...play(DAWN, { man: meet('crouch', { tool: 'pole' }), big: faced('stand') }),
    name: 'up', // on his feet again, a pointed stick in his hands
    seconds: 2,
    hand: 0.8,
    cam: move.push({ on: 'one', part: 'chest', size: 1.4, by: 0.75, side: 205, rise: -6, fov: 30, frame: [-0.3, -0.1] }),
  },
  {
    ...play(DAWN, { man: (i, t) => (i ? null : still(0, 0, 0.2 - 0.9 * min(1, t), 0, 'thrust')), big: faced('flinch', { from: 0.75, long: 0.6 }) }),
    name: 'thrust',
    seconds: 2,
    hand: 1.6,
    stop: 4,
    cam: [
      { at: [-4.8, 0.95, -0.6], look: [0, 1.3, -1.2], fov: 38 },
      { at: [-4.0, 0.95, -0.8], look: [0, 1.4, -1.4], fov: 38 },
    ],
  },
  // --- VII. Black, silence. Then the fire again.
  {
    ...play({}, { man: (i, t) => (i ? ring(9, 3.6, 0, 'stand')(i, 0) : still(0, 0.4, max(4.4, 13 - 1.15 * t), 0, 'stand')), fire: 1 }),
    name: 'returns', // the ring is standing still; somebody comes in out of the dark behind the lens
    seconds: 6,
    stop: 2.8,
    cam: [
      { at: [1.5, 1.2, 13.6], look: [0, 1.3, 0], fov: 32 },
      { at: [1.5, 1.2, 12.2], look: [0, 1.4, 0], fov: 32 },
    ],
  },
  {
    ...play({}, { man: (i, t) => ({ ...ring(10, 3.6, 0)(i, 0), do: 'howl' }), fire: 1 }),
    name: 'end', // all of them, small under the wood and the moon
    seconds: 6,
    stop: 11,
    hand: 0,
    ease: 'soft',
    cam: [
      { at: [0, 5, 22], look: [0, 6.5, -10], fov: 46 },
      { at: [0, 9, 32], look: [0, 13.5, -12], fov: 57 },
    ],
  },
];
// Fading takes a little off the shot it fades into, and every cut one frame; it is put back here, so that each shot begins on its beat.
const fade = { answer: 0.3, returns: 1.2, end: 0.5 };
export const cut = { fade, how: { returns: 'fadeblack' }, in: 1.5, out: 2 };
export const shots = list.map((s, i) => (i ? { ...s, seconds: s.seconds + (fade[s.name] ?? 1 / 24) } : s));
