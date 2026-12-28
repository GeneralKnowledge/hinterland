// The Wolfmen: people who went wild. A fire in the wood and a ring round it, a howl at the moon, a hunt on hands and feet, and a bear that is too much for
// one of them, but not for all of them. Everything is cut to the drums (wolfmen_sound.py): 120 beats a minute, so a beat is 12 frames and a bar 2 seconds.
// In the frame of a shot -z is towards the moon at night and the sun at dawn; the fire is at 0. Who is in it: wolfmen_troupe.js. `one` is the man it is about.
import { at, move } from '../js/director.js';
import { play as scene, GEAR, WEAR } from './wolfmen_troupe.js';

const { sin, cos, PI, min, max } = Math,
  GLADE = { x: -3018, z: 2579, yaw: -1.11 },
  // the same place seen the other way, so that the low sun is on whoever is looked at
  SUNNY = { ...GLADE, yaw: GLADE.yaw + 2.3 },
  WOOD = at('wood', 'Under the beeches'),
  CRAG = { x: -580, z: 1350, yaw: -1.39 },
  NIGHT = { from: GLADE, day: 8, T: 0.75, sky: 'clear', grade: 'night', bright: 1.5, hand: 0.5, ease: 'even', stop: 2.8 },
  DAWN = { ...NIGHT, day: 9, T: 0.035, grade: 'cold', bright: 1.15, sky: 'fair' },
  night = (o, more) => scene({ ...NIGHT, ...o }, more),
  dawn = (o, more) => scene({ ...DAWN, ...o }, more),
  // running from x = 12 at v metres a second, each a little behind and beside the last
  runs = (n, v, gap = 2.4) => (i, t) =>
    i < n ? { x: 12 - v * t + i * gap, z: (i % 2 ? 1 : -1) * i * 0.9 + 0.25 * sin(t * 2 + i), yaw: PI / 2 } : null,
  // the two who meet: he at z = 2, the bear at z = -2.6, looking at each other
  him = (z, more) => (i, t, s) => (i ? null : { x: 0, z: 2, yaw: 0, ...(typeof more === 'function' ? more(t, s) : more), ...(z !== null && { z: typeof z === 'function' ? z(t) : z }) }),
  // act: as base/wild.js has it; from, long: when in the shot it begins and how many seconds it takes; up: on its hind legs
  it = (act, { from = 0, long = 1, up = 1, till = 1, z = -2.6, yaw = PI } = {}) => t => ({
    x: 0, z, yaw, up, act: t < from ? 'stand' : act, at: max(0, min(till, (t - from) / long)),
  }),
  // the pack closing in with sticks: r metres from the bear, which is at z = -2.6; the one it is about is not among them
  pack = (n, r, more) => (i, t, s) => {
    if (!i || i > n) return null;
    const a = ((i - 0.5) / n) * 2 * PI + 0.12 * sin(t + i),
      R = typeof r === 'function' ? r(t, i) : r;
    return { x: R * sin(a), z: -2.6 + R * cos(a), yaw: a, gear: GEAR.spear, fray: 'fight', ...more?.(i, t, s) };
  }, // prettier-ignore
  // the same ring, still, when it is over
  ring = pack(8, (t, i) => 3 + 0.35 * min(1, t) + (i === 1 ? 1.1 : 0), i => ({ fray: undefined, ...(i === 1 && { x: 2.6, yaw: 0.75 }) }));

const list = [
  // --- I. Night in the wood. A far howl, one slow drum.
  {
    ...night({ name: 'glow', seconds: 6, stop: 4 }, { night: 15 }),
    cam: [
      { at: [5, 2.6, 40], look: [0, 2.2, 0], fov: 22 },
      { at: [1, 1.8, 27], look: [0, 1.8, 0], fov: 22 },
    ],
  },
  {
    // one of them close, the fire in his face
    ...night({ name: 'eyes', seconds: 4, stop: 2 }, { night: 15 }),
    cam: move.push({ on: 'four', part: 'face', size: 0.9, by: 0.75, side: 28, rise: -3, fov: 20, frame: [0.25, 0] }),
  },
  // --- II. The ring. Drums, all of them.
  {
    ...night({ name: 'round', seconds: 4, stop: 5.6 }, { night: 41 }), // on hands and feet round the fire
    cam: [
      { at: [8.6, 1.0, 0.5], look: [0, 0.9, 0], fov: 36 },
      { at: [7.6, 1.0, 4.2], look: [0, 1.0, 0], fov: 36 },
    ],
  },
  {
    ...night({ name: 'drummer', seconds: 2 }, { night: 16 }),
    cam: [
      { on: 'one', part: 0.85, size: 1.9, side: -89, rise: 16, fov: 50, frame: [-0.4, -0.12] },
      { on: 'one', part: 0.85, size: 1.6, side: -95, rise: 15, fov: 50, frame: [-0.4, -0.12] },
    ],
  },
  {
    ...night({ name: 'feet', seconds: 2, stop: 2.8 }, { night: 17 }),
    cam: [
      { at: [-7.4, 0.75, 1.6], look: [0, 0.6, 0], fov: 24 },
      { at: [-7.6, 0.75, 0.4], look: [0, 0.6, 0], fov: 24 },
    ],
  },
  {
    // the camera dances too
    ...night({ name: 'among', seconds: 4, hand: 1.4 }, { night: 14.5 }),
    cam: move.orbit({ on: 'five', part: 'chest', size: 1.7, side: 120, by: 60, rise: 0, fov: 34, frame: [0.2, 0] }),
  },
  {
    // up with the sparks, until the moon is there
    ...night({ name: 'above', seconds: 6, stop: 8, hand: 0.2 }, { night: 17 }),
    cam: [
      { at: [0, 2.2, 10], look: [0, 1.4, 0], fov: 46 },
      { t: 0.5, at: [0, 7, 14], look: [0, 3, -6], fov: 46 },
      { at: [0, 11, 17], look: [0, 27, -24], fov: 46 },
    ],
  },
  // --- III. The howl. The drums stop.
  {
    ...night({ name: 'howl', seconds: 6, stop: 11, hand: 0.1, from: CRAG, T: 0.7 }, { man: him(0, t => ({ yaw: PI / 2, call: t > 0.7 && t < 5.4 ? 1 : 0 })), looks: () => ({ skin: null, worn: WEAR.wolf | WEAR.bare | WEAR.loins }) }),
    cam: [
      { at: [0, -0.6, 12], look: [0.1, 1.55, 0], fov: 13 },
      { at: [0, -0.6, 10], look: [0.1, 1.6, 0], fov: 13 },
    ],
  }, // prettier-ignore
  {
    // the others
    ...night({ name: 'answer', seconds: 4, stop: 4 }, { night: 27.4 }),
    cam: [
      { at: [-5.4, 1.0, 6.6], look: [0, 1.7, 0], fov: 36 },
      { at: [-4.6, 1.0, 6.8], look: [0, 1.8, 0], fov: 36 },
    ],
  },
  // --- IV. The hunt. Drums, faster.
  {
    ...dawn({ name: 'run', seconds: 3, stop: 2.8, hand: 1, from: WOOD }, { man: runs(3, 5.6) }),
    cam: move.track({ on: 'one', part: 'chest', size: 2.3, side: 78, drift: 34, rise: 4, fov: 34, frame: [0.2, 0] }),
  },
  {
    // straight at the lens
    ...dawn({ name: 'pack', seconds: 2, from: WOOD }, { man: runs(5, 5.6) }),
    cam: [
      { at: [-12, 1.1, 0.8], look: ['one', 'chest'], fov: 11 },
      { at: [-12, 0.9, 0.4], look: ['one', 'chest'], fov: 15 },
    ],
  },
  {
    // from the branches, going along with them
    ...dawn({ name: 'over', seconds: 3, stop: 8, from: WOOD }, { man: runs(6, 5.6) }),
    cam: [
      { at: [5, 2.6, 5], look: [12.4, 0.9, 0], fov: 31 },
      { at: [-10.5, 2.2, 4.6], look: [-3.6, 0.9, 0], fov: 31 },
    ],
  },
  // --- V. The bear. Everything stops.
  {
    // over his shoulder: something large and dark
    ...dawn({ name: 'meet', seconds: 4, stop: 2.8, pull: [0.3, 0.6] }, { man: him(2, t => ({ fours: t < 1.2, fray: 'fight' })), big: it('stand', { up: 0 }) }),
    cam: [
      { at: [0.7, 1.35, 4.6], look: [0, 1.0, -2], fov: 32, focus: 2.6 },
      { at: [0.8, 1.45, 4.2], look: [0, 1.1, -2], fov: 32, focus: 6.6 },
    ],
  }, // prettier-ignore
  {
    // up on its hind legs, and the camera sinks
    ...dawn({ name: 'rises', seconds: 4, stop: 5.6 }, { man: him(2, { fray: 'fight' }), big: it('rear', { up: 0, from: 0.6, long: 4, till: 0.6 }) }),
    cam: [
      { at: [1.3, 1.2, 3.8], look: [0, 1.0, -2.6], fov: 40 },
      { at: [1.0, 0.8, 3.4], look: [0, 1.8, -2.6], fov: 44 },
    ],
  },
  {
    ...dawn({ name: 'roar', seconds: 3, hand: 1.6, from: SUNNY }, { big: it('roar', { long: 2.6 }) }),
    cam: move.push({ on: 'bear', part: 'face', size: 1.8, by: 0.6, side: 30, rise: -8, fov: 26, frame: [0, 0.1] }),
  },
  {
    // past its shoulder: down on all fours, and up out of that into a roar
    ...dawn({ name: 'back', seconds: 5, stop: 2.8, hand: 1 }, { man: him(2, t => ({ act: 'idle-a', fours: t < 1.1, roar: t > 1.4 ? 1 : 0 })), big: it('stand') }),
    cam: [
      { at: [1.25, 1.75, -3.9], look: [0.1, 1.15, 2], fov: 30, focus: 5.8 },
      { at: [1.2, 1.7, -3.7], look: [0.1, 1.2, 2], fov: 21, focus: 5.6 },
    ],
  },
  // --- VI. The fight. It is stronger than he is.
  {
    // both at once, from the side
    ...dawn({ name: 'rush', seconds: 2, stop: 5.6, hand: 1.6 }, { man: him(t => max(0, 6 - 3.6 * t), t => ({ fours: true, wind: t > 1.5 ? 0.3 : 0 })), big: t => ({ act: 'charge', from: { x: 0, z: -16.4 }, to: { x: 0, z: -1.2 }, at: min(1, t / 2) }) }),
    cam: [
      { at: [7, 1.0, 1.5], look: [0, 1.0, 1.6], fov: 34 },
      { at: [5.6, 1.0, 0], look: [0, 1.0, -0.8], fov: 34 },
    ],
  }, // prettier-ignore
  {
    // hands against its arms, and his feet slide
    ...dawn({ name: 'wrestle', seconds: 2, hand: 1.6, stop: 4 }, { man: him(t => -1.15 + 0.45 * t, t => ({ braced: { high: 1.75 - 0.2 * t, far: 0.6, give: min(1, 0.2 + 0.4 * t) } })), big: t => ({ ...it('roar', { long: 2 })(t), z: -2.2 + 0.45 * t }) }),
    cam: [
      { at: [3.6, 0.9, -0.4], look: [0, 1.4, -1.5], fov: 34 },
      { at: [2.9, 0.9, 0.4], look: [0, 1.4, -1.0], fov: 34 },
    ],
  }, // prettier-ignore
  {
    // past the lens
    ...dawn({ name: 'thrown', seconds: 1, hand: 2, stop: 4 }, { man: him(t => 0.4 + 4.2 * t, (t, s) => ({ x: 0.5 * t, once: s.once('fly', -0.5, { name: 'hit-knockback', from: 0.13, to: 0.62, stay: true }) })), big: it('swipe', { from: -0.6 }) }),
    cam: [
      { at: [-1.2, 0.9, 6.4], look: [0.1, 1.2, -1], fov: 44 },
      { at: [-1.1, 0.9, 6.6], look: [0.3, 1.0, -1], fov: 44 },
    ],
  }, // prettier-ignore
  {
    // on his feet again, a pointed stick in his hands
    ...dawn({ name: 'stick', seconds: 2, hand: 0.8 }, { man: him(2.4, { gear: GEAR.spear, fray: 'fight' }), big: t => ({ ...it('stand')(t) }) }),
    cam: move.push({ on: 'one', part: 'chest', size: 1.9, by: 0.75, side: 205, rise: -4, fov: 30, frame: [-0.3, -0.1] }),
  },
  {
    // it goes in, and it is not enough
    ...dawn({ name: 'thrust', seconds: 1, hand: 1.6, stop: 4 }, { man: him(t => 0.1 - 0.9 * min(1, t / 0.35), (t, s) => ({ gear: GEAR.spear, fray: 'fight', once: s.once('thrust', -0.3, { name: 'spear-thrust', rate: 1.2 }) })), big: it('flinch', { from: 0.35, long: 0.6 }) }),
    cam: [
      { at: [-4.6, 0.95, -0.6], look: [0, 1.4, -1.2], fov: 38 },
      { at: [-4.0, 0.95, -0.8], look: [0, 1.4, -1.4], fov: 38 },
    ],
  }, // prettier-ignore
  {
    // the paw comes round, across his face; from behind him, so that it is felt more than seen
    ...dawn({ name: 'slash', seconds: 1, hand: 2.2, stop: 4 }, { man: him(t => -1.1 + 1.4 * max(0, t - 0.4), (t, s) => ({ gear: t < 0.45 ? GEAR.spear : GEAR.none, fray: 'fight', jolt: s.once('hit', 0.42, { part: 'head', side: 1, dx: 0.8, dz: 0.6, force: 1.6 }), stung: t > 0.42 })), big: it('swipe', { from: -0.05, long: 0.95 }) }),
    cam: [
      { at: [1.3, 1.5, 1.2], look: [0, 1.7, -2], fov: 46 },
      { at: [1.2, 1.35, 1.5], look: [0, 1.6, -2], fov: 46 },
    ],
  }, // prettier-ignore
  {
    // down
    ...dawn({ name: 'down', seconds: 2, hand: 1, stop: 3.5 }, { man: him(1.6, t => ({ down: t > 0, yaw: 0, wound: 'face' })), big: it('stand', { z: -1.8 }) }),
    cam: [
      { at: [1.9, 1.7, 3.9], look: [0, 0.7, 0.4], fov: 46 },
      { at: [1.6, 1.3, 4.0], look: [0, 0.8, 0], fov: 50 },
    ],
  },
  {
    // three red lines; only as long as it takes to see them
    ...dawn({ name: 'wound', seconds: 2, hand: 0.6, stop: 2, from: SUNNY }, { man: him(t => 1.6 + 0.35 * t, t => ({ hurt: { face: t < 1.1 ? 1 : 0 }, wound: 'face' })) }),
    cam: [
      { at: [-1.3, 1.0, 1.5], look: [0, 0.6, 2.15], fov: 34 },
      { at: [-1.0, 0.95, 2.15], look: [0, 0.65, 2.75], fov: 27 },
    ],
  },
  {
    // over him, as large as the trees
    ...dawn({ name: 'looms', seconds: 3, hand: 0.8, stop: 5.6 }, { man: him(t => 1.3 + 0.3 * t, { hurt: { face: 0 }, wound: 'face' }), big: it('roar', { z: -0.3, long: 2.6 }) }),
    cam: [
      { at: [0.7, 0.95, 3.5], look: [0, 1.5, -0.3], fov: 48 },
      { at: [0.8, 0.9, 4.2], look: [0, 1.6, -0.3], fov: 50 },
    ],
  },
  // --- VII. Then a howl, and it is not his.
  {
    // they stand up out of the grass, one after the other, a stick in each hand
    ...dawn({ name: 'come', seconds: 4, stop: 5.6, hand: 0.3, from: SUNNY }, { man: (i, t) => (i && i < 9 ? { x: (i - 4.5) * 1.5 + 0.4 * sin(i * 5), z: -5 - 0.8 * cos(i * 3), yaw: PI, gear: GEAR.spear, fours: t < 0.4 + 0.22 * ((i * 5) % 8), call: i === 4 && t > 2 ? 0.9 : 0 } : null) }),
    cam: [
      { at: [0, 1.0, 5.2], look: [0, 1.2, -5], fov: 26 },
      { at: [0, 1.0, 4.0], look: [0, 1.3, -5], fov: 26 },
    ],
  }, // prettier-ignore
  {
    // all round it
    ...dawn({ name: 'circle', seconds: 3, stop: 8, hand: 0.6 }, { man: pack(8, t => 4.6 - 0.5 * t), big: t => ({ ...it('roar', { long: 2.4, from: 0.4, up: 0 })(t), yaw: PI + 1.1 * t }) }),
    cam: [
      { at: [4.6, 2.9, 4.0], look: [0, 0.7, -2.6], fov: 42 },
      { at: [0.6, 2.4, 4.8], look: [0, 0.7, -2.6], fov: 42 },
    ],
  }, // prettier-ignore
  {
    ...dawn({ name: 'sticks', seconds: 2, stop: 4, hand: 1.8 }, { man: pack(8, (t, i) => 2.9 - 0.7 * max(0, sin(PI * min(1, max(0, t * 1.6 - (i % 4) * 0.45)))), (i, t, s) => ({ once: s.once('t' + i, (i % 4) * 0.28 - 0.1, { name: 'spear-thrust', rate: 1.2 }) })), big: t => ({ ...it('flinch', { long: 0.6 })(t % 0.65) }) }),
    cam: [
      { at: [0.35, 1.2, 1.9], look: [0, 1.5, -2.6], fov: 48 },
      { at: [-0.1, 1.15, 1.2], look: [0, 1.5, -2.6], fov: 48 },
    ],
  }, // prettier-ignore
  {
    // it goes down, and nobody makes a sound
    ...dawn({ name: 'falls', seconds: 5, stop: 5.6, hand: 0.4 }, { man: (i, t, s) => (i ? ring(i, t, s) : { x: -0.9, z: 1.9, yaw: -0.2, hurt: { face: 0, at: 0.2 }, wound: 'face' }), big: it('fall', { from: 0.6, long: 2.4 }) }),
    cam: [
      { at: [0.5, 1.2, 4.4], look: [0, 1.4, -2.6], fov: 42 },
      { at: [0.3, 2.1, 5.2], look: [0, 0.7, -2.6], fov: 42 },
    ],
  },
  // --- VIII. Black. Then the fire again.
  {
    // somebody large comes in out of the dark; it is one of them, and it is the bear
    ...night({ name: 'pelt', seconds: 6, stop: 2.8 }, { man: (i, t) => { if (i > 9) return null; if (i === 8) return { x: 0.5, z: max(4.6, 12.5 - 1.15 * t), yaw: 0, skin: 'bear', tall: 1.14 }; const a = ((i + 0.5) / 9) * 2 * PI; return { x: 4 * sin(a), z: 4 * cos(a), yaw: a, act: i ? 'idle-a' : 'sit-ground-idle', ...(i ? {} : { sit: 1, wound: 'face' }) }; }, ways: { fire: true } }),
    cam: [
      { at: [2.0, 1.4, 13.4], look: [0, 1.4, 0], fov: 32 },
      { at: [2.0, 1.4, 11.4], look: [0, 1.4, 0], fov: 32 },
    ],
  }, // prettier-ignore
  {
    // all of them, small under the wood and the moon
    ...night({ name: 'end', seconds: 6, stop: 11, hand: 0, ease: 'soft' }, { night: 28.5 }),
    cam: [
      { at: [0, 5, 22], look: [0, 6.5, -10], fov: 46 },
      { at: [0, 9, 32], look: [0, 13.5, -12], fov: 57 },
    ],
  },
];
// Fading takes a little off the shot it fades into, and every cut one frame; it is put back here, so that each shot begins on its beat.
const fade = { answer: 0.3, pelt: 1.2, end: 0.5 };
export const cut = { fade, how: { pelt: 'fadeblack' }, in: 1.5, out: 2 };
export const shots = list.map((s, i) => (i ? { ...s, seconds: s.seconds + (fade[s.name] ?? 1 / 24) } : s));
export const title = 'The Wolfmen';
export const sound = () => import('./sound/wolfmen.js');
export const credits = ['Wolves, fire and wind: recordings in the public domain (CC0)'];
