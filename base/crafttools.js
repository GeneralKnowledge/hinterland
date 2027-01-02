// What trades and households do with their hands that had no movement of its own: masons, carpenters, fletchers, weavers, cooks, traders, grooms, porters
// (entries for THINGS in held.js and USES in uses.js, where the form of both is explained). Plain ones: a few moments each. What they work at (a block on its
// stand, a board, a loom) is there while they are at it, so that any of them can be done anywhere. Which life of which thing they come from: hinterland/tools/movements.mjs
import { WOOD, STONE, IRON, STRAW, DAUB, BURNT } from './homes.js';
import { OLD } from './stuff.js';
import { drum, wicker } from './homestead.js';
import { stick, rag } from './goods.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  s = { mat: STONE, course: -1, ...no },
  cut = { mat: OLD, ...no }, // dressed stone: no moss on it yet
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  D = { mat: DAUB, ...no },
  FWD = [0, 0, 1],
  DOWN = [0, -1, 0],
  UP = [0, 1, 0],
  { sin, cos } = Math,
  shaft = (b, a, c, r, o = w) => drum(b, [0, a, 0], [0, c, 0], r, { ...o, thin: 0.95 }, 6),
  one = (r, at = [0, 0, 0], o) => [{ at, r, ...o }],
  // held in both hands by its sides, x to the right
  sides = (x, y = 0) => [1, -1].map(e => ({ at: [e * x, y, 0], way: [e, 0, 0], flat: true })),
  // on trestles: legs from a top at y down to the ground
  legs = (b, y, x, z) => { for (const i of [-1, 1]) for (const k of [-1, 1]) stick(b, [i * x, y, k * z * 0.6], [i * (x + 0.05), 0, k * z], 0.028, { ...w, seed: 0.4 + 0.1 * i }); }, // prettier-ignore
  still = { at: [0, 0, 0], r: 0.01 },
  // that stands on the ground, y 0 its foot
  piece = build => ({ build, grips: [still], end: [0, 0, 0] });

export const THINGS = {
  chisel: { build(b) { shaft(b, -0.06, 0.07, 0.014); drum(b, [0, 0.07, 0], [0, 0.17, 0], 0.008, I, 5); }, grips: one(0.014), end: [0, 0.17, 0] },
  mallet: { build(b) { shaft(b, -0.08, 0.22, 0.013); drum(b, [0, 0.24, 0.075], [0, 0.24, -0.075], 0.05, { ...w, seed: 0.8 }, 8); }, grips: one(0.013), end: [0, 0.24, -0.075] },
  trowel: { build(b) { shaft(b, -0.06, 0.06, 0.014); b.block(0, 0.06, 0, 0.012, 0.05, 0.012, I); b.block(0, 0.1, 0, 0.09, 0.16, 0.008, { ...I, tx: 0.3 }); }, grips: one(0.014), end: [0, 0.2, 0] },
  hawk: { build(b) { shaft(b, -0.07, 0.07, 0.014); b.block(0, 0.08, 0, 0.26, 0.016, 0.26, w); b.block(0.01, 0.096, 0, 0.16, 0.05, 0.15, { ...D, tx: 0.6, tz: 0.6 }); }, grips: one(0.014), end: [0, 0.1, 0] },
  ashlar: { build(b) { b.block(0, -0.12, 0, 0.36, 0.24, 0.24, { ...cut, seed: 0.35 }); }, grips: sides(0.18), end: [0, -0.12, 0] },
  hod: { build(b) { shaft(b, -0.5, 0.3, 0.017); b.block(0, 0.3, 0.09, 0.3, 0.02, 0.26, w); for (const e of [-1, 1]) b.block(e * 0.15, 0.3, 0.09, 0.016, 0.16, 0.26, w); for (let i = 0; i < 4; i++) b.block(0.02 * (i % 2), 0.32 + 0.055 * i, 0.09, 0.22, 0.05, 0.1, { ...D, seed: 0.2 + 0.15 * i, yaw: 0.1 * i }); }, grips: [{ at: [0, -0.1, 0], r: 0.017, free: [-0.2, 0.3] }], end: [0, 0.3, 0] },
  plane: { build(b) { b.block(0, 0, 0, 0.075, 0.07, 0.32, { ...w, seed: 0.75 }); b.block(0, 0.06, 0.02, 0.05, 0.08, 0.02, { ...I, pitch: 0.5 }); shaft(b, 0.05, 0.13, 0.016); }, grips: [{ at: [0, 0.09, 0.1], r: 0.016 }, { at: [0, 0.075, -0.11], way: UP, flat: true }], end: [0, 0, 0] },
  auger: { build(b) { drum(b, [-0.2, 0, 0], [0.2, 0, 0], 0.015, w, 6); drum(b, [0, 0, 0], [0, 0.42, 0], 0.009, I, 5); for (let i = 0; i < 5; i++) b.block(0, 0.3 + 0.025 * i, 0, 0.034, 0.006, 0.02, { ...I, yaw: i * 0.9 }); }, grips: [{ at: [0.15, 0, 0], way: [1, 0, 0], r: 0.015 }, { at: [-0.15, 0, 0], way: [1, 0, 0], r: 0.015 }], end: [0, 0.43, 0] },
  drawknife: { build(b) { b.block(0, 0, -0.02, 0.3, 0.006, 0.035, I); for (const e of [-1, 1]) drum(b, [e * 0.16, 0, 0], [e * 0.17, 0, 0.12], 0.014, w, 6); }, grips: [1, -1].map(e => ({ at: [e * 0.165, 0, 0.07], way: [0, 0, -1], r: 0.014 })), end: [0, 0, -0.03] },
  arrowshaft: { build(b) { shaft(b, -0.4, 0.4, 0.006); for (let i = 0; i < 3; i++) b.block(0.012 * sin(i * 2.1), -0.38, 0.012 * cos(i * 2.1), 0.003, 0.14, 0.03, { ...rag(5), yaw: i * 2.1 }); }, grips: one(0.007, [0, 0.05, 0]), end: [0, -0.3, 0] },
  feather: { build(b) { b.block(0, 0, 0, 0.003, 0.15, 0.028, { ...rag(5), tz: 0.4 }); }, grips: one(0.006, [0, 0.01, 0]), end: [0, 0.08, 0] },
  shuttle: { build(b) { b.hex([[-0.02, -0.12, -0.015], [0.02, -0.12, -0.015], [0.02, 0.12, -0.015], [-0.02, 0.12, -0.015], [-0.02, -0.12, 0.015], [0.02, -0.12, 0.015], [0.02, 0.12, 0.015], [-0.02, 0.12, 0.015]], w); }, grips: one(0.018), end: [0, 0.12, 0] },
  yardcloth: { build(b) { for (let i = 0; i < 5; i++) b.block(-0.36 + 0.18 * i, -0.5 - 0.03 * (i % 2), 0.02 * (i % 2), 0.185, 0.52, 0.012, rag(4, { seed: 0.4 + 0.05 * i })); }, grips: [{ at: [0.42, 0, 0], way: [0, 0, 1], r: 0.012 }, { at: [-0.42, 0, 0], way: [0, 0, 1], r: 0.012 }], end: [0, 0, 0] },
  bird: { build(b) { b.block(0, -0.24, 0, 0.13, 0.2, 0.15, { ...rag(5), tx: 0.7, tz: 0.6 }); stick(b, [0, -0.22, 0], [0.02, -0.4, 0.03], 0.02, rag(5)); b.block(0.02, -0.45, 0.03, 0.04, 0.05, 0.05, rag(2)); for (const e of [-1, 1]) stick(b, [e * 0.02, 0.02, 0], [e * 0.03, -0.06, 0], 0.008, T); }, grips: one(0.02), end: [0, -0.15, 0] },
  scales: { build(b) { shaft(b, -0.02, 0.05, 0.006, I); drum(b, [-0.2, -0.05, 0], [0.2, -0.05, 0], 0.007, I, 5); for (const e of [-1, 1]) { for (const k of [-1, 1]) stick(b, [e * 0.19, -0.05, 0], [e * 0.19 + k * 0.05, -0.27, 0], 0.002, I); drum(b, [e * 0.19, -0.285, 0], [e * 0.19, -0.27, 0], 0.062, I, 8); } drum(b, [0.19, -0.27, 0], [0.19, -0.23, 0], 0.035, rag(1), 6); }, grips: one(0.006, [0, 0.02, 0], { way: [1, 0, 0] }), end: [0.19, -0.23, 0] },
  coins: { build(b) { for (let i = 0; i < 4; i++) drum(b, [0.004 * (i % 2), 0.005 * i, 0], [0.004 * (i % 2), 0.005 * i + 0.004, 0], 0.013, { ...I, seed: 0.9 }, 7); }, grips: one(0.008), end: [0, 0, 0] },
  pestle: { build(b) { shaft(b, -0.1, 0.14, 0.014, s); drum(b, [0, 0.12, 0], [0, 0.19, 0], 0.024, s, 7); }, grips: one(0.014), end: [0, 0.19, 0] },
  quill: { build(b) { stick(b, [0, 0.07, 0], [0, -0.03, 0], 0.003, rag(5)); b.block(0, -0.17, 0, 0.004, 0.17, 0.03, { ...rag(5), tz: 0.5 }); }, grips: one(0.004, [0, 0.03, 0]), end: [0, 0.07, 0] },
  jug: { build(b) { drum(b, [0, -0.14, 0], [0, 0.03, 0], 0.075, { ...D, thin: 0.8 }, 8); drum(b, [0, 0.03, 0], [0, 0.1, 0], 0.045, { ...D, thin: 1.2 }, 8); stick(b, [0, 0.06, 0.05], [0, 0, 0.12], 0.012, D); stick(b, [0, 0, 0.12], [0, -0.09, 0.08], 0.012, D); }, grips: one(0.012, [0, -0.03, 0.11]), end: [0, 0.1, -0.055] },
  billhook: { build(b) { shaft(b, -0.12, 0.12, 0.015); b.block(0, 0.12, -0.01, 0.006, 0.2, 0.06, I); b.block(0, 0.3, -0.05, 0.006, 0.04, 0.09, I); }, grips: one(0.015), end: [0, 0.22, -0.05] },
  dibble: { build(b) { shaft(b, -0.02, 0.24, 0.015); drum(b, [-0.06, -0.02, 0], [0.06, -0.02, 0], 0.014, w, 6); }, grips: one(0.014, [0, -0.02, 0], { way: [1, 0, 0] }), end: [0, 0.26, 0] },
  seedling: { build(b) { b.block(0, -0.05, 0, 0.05, 0.05, 0.05, { ...D, seed: 0.1 }); for (let i = 0; i < 4; i++) stick(b, [0, 0, 0], [0.05 * sin(i * 1.6), 0.12 + 0.03 * i, 0.05 * cos(i * 1.6)], 0.006, rag(9)); }, grips: one(0.012), end: [0, -0.05, 0] },
  oar: { build(b) { shaft(b, -0.3, 1.5, 0.02); b.block(0, 1.5, 0, 0.13, 0.5, 0.02, w); }, grips: [{ at: [0, 0.12, 0], r: 0.02 }, { at: [0, -0.18, 0], r: 0.02 }], end: [0, 1.9, 0] },
  puntpole: { build(b) { shaft(b, -1.2, 2.2, 0.02); }, grips: [{ at: [0, -0.5, 0], r: 0.02, free: [-0.4, 0.6] }, { at: [0, 0, 0], r: 0.02, free: [-0.4, 0.6] }], end: [0, 2.2, 0] },
  brush: { build(b) { b.block(0, -0.02, 0, 0.07, 0.025, 0.15, w); b.block(0, -0.045, 0, 0.06, 0.026, 0.14, T); }, grips: [{ at: [0, 0, 0], way: UP, flat: true }], end: [0, -0.045, 0] },
  steel: { build(b) { b.block(0, 0, 0, 0.012, 0.1, 0.03, I); }, grips: one(0.012, [0, 0.03, 0.02]), end: [0, 0.08, -0.01] },
  flint: { build(b) { b.hex([[-0.03, 0, -0.02], [0.03, 0, -0.02], [0.02, 0.07, -0.015], [-0.01, 0.08, -0.015], [-0.03, 0, 0.02], [0.03, 0, 0.02], [0.02, 0.07, 0.015], [-0.01, 0.08, 0.015]], { ...s, seed: 0.1 }); }, grips: one(0.02, [0, 0.02, 0]), end: [0, 0.075, 0] },
  card: { build(b) { b.block(0, 0.05, 0, 0.18, 0.11, 0.012, w); b.block(0, 0.055, -0.012, 0.17, 0.1, 0.012, rag(5)); shaft(b, -0.08, 0.05, 0.012); }, grips: one(0.012), end: [0, 0.1, -0.02] },
  flute: { build(b) { shaft(b, -0.32, 0.03, 0.011); }, grips: [{ at: [0, -0.23, 0], r: 0.011 }, { at: [0, -0.1, 0], r: 0.011 }], end: [0, 0.03, 0] },
  ropeup: { build(b) { for (let i = 0; i < 9; i++) drum(b, [0, -1.1 + i * 0.4, 0], [0, -0.7 + i * 0.4, 0], 0.012, { ...T, seed: 0.3 + 0.04 * i }, 5); }, grips: [{ at: [0, 0.2, 0], r: 0.012, free: [-0.5, 0.6] }, { at: [0, -0.15, 0], r: 0.012, free: [-0.5, 0.6] }], end: [0, 2.4, 0] },
  headbasket: { build(b) { wicker(b, 7, 0.24, 0.2); for (let i = 0; i < 6; i++) b.block(0.1 * cos(i * 1.1), 0.13, 0.1 * sin(i * 1.1), 0.1, 0.12, 0.1, { ...rag(i % 2 ? 4 : 9), yaw: i, tx: 0.7, tz: 0.7 }); }, grips: [{ at: [0.2, 0.05, 0], way: [0, 0, 1], r: 0.014 }], end: [0, 0, 0] },
  bale: { build(b) { b.block(0, -0.15, 0, 0.42, 0.3, 0.26, { ...rag(14), tx: 0.94, tz: 0.94 }); for (const x of [-0.12, 0.12]) b.block(x, -0.155, 0, 0.014, 0.312, 0.272, T); }, grips: sides(0.21), end: [0, -0.15, 0] },
  crate: { build(b) { for (let i = 0; i < 3; i++) for (const e of [-1, 1]) { b.block(0, -0.15 + i * 0.1, e * 0.15, 0.44, 0.09, 0.016, { ...w, seed: 0.3 + 0.2 * i }); b.block(e * 0.215, -0.15 + i * 0.1, 0, 0.016, 0.09, 0.3, { ...w, seed: 0.5 + 0.1 * i }); } b.block(0, -0.15, 0, 0.42, 0.016, 0.3, w); b.block(0, 0.02, 0, 0.4, 0.09, 0.27, { ...rag(9), tx: 0.8, tz: 0.8 }); }, grips: sides(0.225), end: [0, -0.15, 0] },
  // two poles with what they carry between them; whoever goes in front draws it
  litter: { build(b) { for (const e of [-1, 1]) stick(b, [e * 0.27, 0, 0.12], [e * 0.27, 0, -2.0], 0.02, w); for (let i = 0; i < 6; i++) b.block(0, 0.015, -0.55 - 0.18 * i, 0.56, 0.02, 0.13, { ...w, seed: 0.15 * i }); b.block(0, 0.035, -0.97, 0.46, 0.36, 0.72, { ...w, seed: 0.55 }); for (const z of [-0.72, -1.22]) b.block(0, 0.03, z, 0.475, 0.375, 0.04, I); b.block(0, 0.3, -0.605, 0.07, 0.09, 0.015, I); }, grips: [1, -1].map(e => ({ at: [e * 0.27, 0, 0], way: [0, 0, 1], r: 0.02 })), end: [0, 0, 0] },
  strap: { build(b) { for (let i = 0; i < 6; i++) b.block(-0.15 + 0.05 * i, -0.012 * sin(i * 0.63), 0, 0.055, 0.028, 0.006, { ...w, seed: 0.3 }); b.block(0, -0.02, -0.006, 0.04, 0.045, 0.006, I); }, grips: [{ at: [0.15, 0.01, 0], way: [0, 0, 1], r: 0.008 }, { at: [-0.15, 0.01, 0], way: [0, 0, 1], r: 0.008 }], end: [0, 0, 0] },
  blade: { build(b) { shaft(b, -0.09, 0.08, 0.014, rag(2)); b.block(0, 0.08, 0, 0.19, 0.022, 0.028, I); b.block(0, 0.1, 0, 0.045, 0.72, 0.01, { ...I, tx: 0.45 }); drum(b, [0, -0.13, 0], [0, -0.09, 0], 0.022, I, 6); }, grips: [{ at: [0, 0.03, 0], r: 0.015 }, { at: [0, -0.06, 0], r: 0.015 }], end: [0, 0.82, 0] },
  hotblade: { build(b) { b.block(0, 0.1, 0, 0.045, 0.6, 0.01, { ...I, tx: 0.45 }); for (const e of [-1, 1]) stick(b, [e * 0.022, -0.34, 0], [e * 0.006, 0.12, 0], 0.008, I); }, grips: [{ at: [0, -0.24, 0], r: 0.024 }, { at: [0, -0.12, 0], r: 0.018 }], end: [0, 0.7, 0] },
  // ---- what they work at
  choppingtable: piece(b => { b.block(0, 0.78, 0, 0.8, 0.05, 0.46, { ...w, seed: 0.6 }); legs(b, 0.78, 0.33, 0.2); b.block(0.02, 0.83, -0.02, 0.34, 0.02, 0.24, { ...w, seed: 0.9 }); for (let i = 0; i < 5; i++) b.block(-0.3 + 0.03 * i, 0.83, 0.08 - 0.05 * (i % 3), 0.05, 0.045, 0.05, { ...rag([9, 3, 5][i % 3]), yaw: i, tx: 0.6, tz: 0.6 }); }),
  roots: { build(b) { for (let i = 0; i < 3; i++) stick(b, [-0.03 * i, 0.02 + 0.02 * i, 0.02 * (i % 2)], [0.15 - 0.02 * i, 0.02 + 0.02 * i, 0.02 * (i % 2)], 0.017, { ...rag(i ? 3 : 9), thin: 0.6 }); }, grips: [{ at: [-0.02, 0.05, 0], way: UP, flat: true }], end: [0, 0, 0] },
  blockonstand: piece(b => { b.block(0, 0.42, 0, 0.62, 0.42, 0.4, { ...cut, seed: 0.6 }); b.block(0, 0.3, 0, 0.7, 0.12, 0.5, { ...w, seed: 0.3 }); legs(b, 0.32, 0.26, 0.2); }),
  wallend: piece(b => { for (let r = 0; r < 3; r++) for (let i = -1; i < 2; i++) b.block(i * 0.38 + (r % 2 ? 0.12 : 0), r * 0.25, 0, 0.36, 0.235, 0.32, { ...cut, seed: 0.2 + 0.13 * (r * 3 + i + 1) }); b.block(0, 0.73, 0, 1.0, 0.022, 0.26, { ...D, tx: 0.95 }); }),
  daubedwall: piece(b => { for (let i = 0; i < 6; i++) stick(b, [-0.6 + 0.24 * i, 0, 0], [-0.6 + 0.24 * i, 1.75, 0], 0.022, w); for (let r = 0; r < 14; r++) for (let i = 0; i < 5; i++) stick(b, [-0.6 + 0.24 * i, 0.1 + 0.12 * r, ((i + r) % 2 ? 1 : -1) * 0.025], [-0.36 + 0.24 * i, 0.1 + 0.12 * r, ((i + r) % 2 ? -1 : 1) * 0.025], 0.012, { ...w, seed: 0.1 * ((i + r) % 9) }); }),
  daubed: piece(b => b.block(-0.2, 0.05, 0.02, 0.85, 1.0, 0.05, { ...D, tx: 0.96 })),
  beamontrestles: piece(b => { b.block(0, 0.5, 0, 1.9, 0.2, 0.2, { ...w, seed: 0.45 }); for (const x of [-0.7, 0.7]) for (const e of [-1, 1]) stick(b, [x, 0.52, e * 0.05], [x, 0, e * 0.28], 0.035, w); }),
  boardonbench: piece(b => { b.block(0, 0.72, 0, 0.5, 0.07, 1.3, { ...w, seed: 0.3 }); legs(b, 0.72, 0.2, 0.55); b.block(0, 0.79, 0, 0.22, 0.03, 1.2, { ...w, seed: 0.85 }); }),
  shavehorse: piece(b => { b.block(0, 0.42, 0.1, 0.24, 0.05, 1.3, w); legs(b, 0.43, 0.09, 0.55); stick(b, [0, 0.72, 0.1], [0, 0.98, -0.62], 0.024, { ...w, seed: 0.9 }); b.block(0, 0.45, -0.36, 0.16, 0.36, 0.1, { ...w, seed: 0.55 }); }),
  loom: piece(b => { for (const e of [-1, 1]) for (const z of [-0.45, 0.45]) b.block(e * 0.55, 0, z, 0.07, 1.6, 0.07, w); for (const [y, z] of [[1.53, -0.45], [1.53, 0.45], [0.85, -0.45], [0.82, 0.45]]) drum(b, [-0.55, y, z], [0.55, y, z], 0.045, w, 6); for (let i = 0; i < 26; i++) b.block(-0.42 + 0.034 * i, 0.862, 0, 0.007, 0.004, 0.86, rag(i % 5 ? 5 : 4)); b.block(0, 0.868, 0.24, 0.88, 0.006, 0.36, rag(4)); for (const z of [-0.12, -0.2]) for (const y of [0.72, 1.05]) drum(b, [-0.46, y, z], [0.46, y, z], 0.012, w, 5); }),
  tabletop: piece(b => { b.block(0, 0.72, 0, 0.9, 0.045, 0.5, { ...w, seed: 0.5 }); legs(b, 0.72, 0.36, 0.2); }),
  accounts: piece(b => { b.block(0, 0.72, 0, 0.8, 0.045, 0.5, { ...w, seed: 0.5 }); legs(b, 0.72, 0.32, 0.2); b.block(0.02, 0.77, 0.02, 0.3, 0.008, 0.24, { ...rag(5), pitch: 0.06 }); drum(b, [0.28, 0.765, -0.08], [0.28, 0.82, -0.08], 0.025, { mat: BURNT, ...no }, 7); }),
  counted: piece(b => { b.block(0, 0.72, 0, 0.8, 0.045, 0.5, { ...w, seed: 0.5 }); legs(b, 0.72, 0.32, 0.2); for (let i = 0; i < 5; i++) drum(b, [-0.2 + 0.07 * i, 0.765, -0.09], [-0.2 + 0.07 * i, 0.785 + 0.008 * (i % 3), -0.09], 0.014, { ...I, seed: 0.9 }, 7); }),
  mortar: piece(b => { b.block(0, 0.72, 0, 0.8, 0.045, 0.5, { ...w, seed: 0.5 }); legs(b, 0.72, 0.32, 0.2); drum(b, [0, 0.765, 0], [0, 0.79, 0], 0.06, s, 8); for (let i = 0; i < 8; i++) { const a = i * 0.785; b.block(0.085 * cos(a), 0.785, 0.085 * sin(a), 0.03, 0.1, 0.07, { ...s, yaw: -a, seed: 0.1 * i }); } }),
  planted: piece(b => { b.block(0, -0.02, 0, 0.2, 0.05, 0.2, { ...D, tx: 0.5, tz: 0.5, seed: 0.1 }); for (let i = 0; i < 4; i++) stick(b, [0, 0.02, 0], [0.05 * sin(i * 1.6), 0.16 + 0.03 * i, 0.05 * cos(i * 1.6)], 0.006, rag(9)); }),
  trough: piece(b => { for (const e of [-1, 1]) b.block(e * 0.24, 0.1, 0, 0.05, 0.42, 1.0, w); for (const e of [-1, 1]) b.block(0, 0.1, e * 0.5, 0.5, 0.42, 0.05, w); b.block(0, 0.4, 0, 0.44, 0.02, 0.96, { ...rag(12), glyph: 0, seed: 0.5 }); legs(b, 0.12, 0.2, 0.4); }),
  potwheel: piece(b => { drum(b, [0, 0, 0], [0, 0.6, 0], 0.03, w, 6); wheelflat(b, 0.12, 0.42); wheelflat(b, 0.6, 0.2); }),
  pot0: { build(b) { drum(b, [0, 0, 0], [0, 0.1, 0], 0.075, { ...D, thin: 1.35 }, 9); drum(b, [0, 0.1, 0], [0, 0.17, 0], 0.1, { ...D, thin: 0.8 }, 9); }, grips: [1, -1].map(e => ({ at: [e * 0.1, 0.1, 0], way: [e, 0, 0], flat: true })), end: [0, 0, 0] },
  hearthfire: piece(b => { for (let i = 0; i < 7; i++) b.block(0.24 * cos(i * 0.9), 0, 0.24 * sin(i * 0.9), 0.13, 0.1, 0.11, { ...s, yaw: i, seed: 0.1 * i }); for (let i = 0; i < 4; i++) stick(b, [0.16 * cos(i * 1.6), 0.03, 0.16 * sin(i * 1.6)], [0, 0.13, 0], 0.022, { mat: BURNT, ...no }); }),
  caskroll: { build(b) { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; b.hex(stave(a, 0.27, 0.33, 0.42), { ...w, seed: 0.1 * (i % 7) + 0.2 }); } for (const x of [-0.27, 0.27]) drum(b, [x - 0.02, 0, 0], [x + 0.02, 0, 0], 0.325, I, 12); }, grips: [still], end: [0, 0, 0] },
  windlass: piece(b => { for (const e of [-1, 1]) { stick(b, [e * 0.45, 0, -0.3], [e * 0.45, 1.05, 0], 0.035, w); stick(b, [e * 0.45, 0, 0.3], [e * 0.45, 1.05, 0], 0.035, w); } drum(b, [-0.5, 0.98, 0], [0.5, 0.98, 0], 0.07, { ...w, seed: 0.6 }, 8); drum(b, [-0.18, 0.98, 0], [0.18, 0.98, 0], 0.092, T, 8); }),
  crank: { build(b) { b.block(0, -0.02, 0, 0.03, 0.3, 0.03, w); drum(b, [-0.24, 0, 0], [0.24, 0, 0], 0.016, w, 6); }, grips: [1, -1].map(e => ({ at: [e * 0.16, 0, 0], way: [1, 0, 0], r: 0.016 })), end: [0, 0, 0] },
  fleece: piece(b => { for (let i = 0; i < 9; i++) b.block(0.14 * cos(i * 2.4) * (i / 9), 0.02 + 0.02 * (i % 3), 0.2 * sin(i * 2.4) * (i / 9), 0.2, 0.09, 0.2, { ...rag(5), yaw: i, tx: 0.6, tz: 0.6, seed: 0.1 * i }); }),
  hoof: { build(b) { stick(b, [0, 0.02, 0.05], [0, 0.14, 0.34], 0.045, { ...w, seed: 0.2 }); drum(b, [0, 0, 0], [0, 0.07, 0.02], 0.075, { mat: BURNT, ...no }, 8); drum(b, [0, 0.07, 0.02], [0, 0.082, 0.02], 0.07, I, 8); }, grips: [{ at: [0, 0.03, 0.09], way: [1, 0, 0], r: 0.045 }], end: [0, 0.08, 0] },
}; // prettier-ignore
function wheelflat(b, y, r) {
  drum(b, [0, y, 0], [0, y + 0.05, 0], r, { ...w, seed: 0.7 }, 12);
}
// one stave of a barrel that lies along x
function stave(a, r, R, l) {
  const e = 6.2832 / 12,
    p = (x, q, t) => [x, q * cos(t), q * sin(t)];
  return [p(-l, r, a), p(l, r, a), p(l, r, a + e), p(-l, r, a + e), p(-l * 0.9, R, a), p(l * 0.9, R, a), p(l * 0.9, R, a + e), p(-l * 0.9, R, a + e)]; // prettier-ignore
}

const stands = (thing, x, y, z) => ({ thing, hands: [], fixed: true, keys: [{ u: 0, end: [x, y, z], from: [x, y - 1, z], face: FWD }] }), // prettier-ignore
  SEAT = stands('creepie', 0, 0.42, 0), // their own
  right = { hands: [1] },
  left = { hands: [-1] };
export const USES = {
  // ---- kitchen and table
  chops: { long: 0.8, lean: 0.14, high: 0.85, rests: 0.25, things: [stands('choppingtable', 0, 0, 0.56),
    { thing: 'roots', ...left, keys: [{ u: 0, end: [-0.06, 0.85, 0.52], from: [-0.06, 0, 0.52], face: FWD }] },
    { thing: 'knife', ...right, keys: [
      { u: 0, end: [0.05, 0.87, 0.58], from: [0.16, 0.9, 0.36], face: DOWN },
      { u: 0.5, end: [0.05, 0.96, 0.57], from: [0.16, 0.94, 0.35] },
      { u: 0.8, end: [0.05, 0.865, 0.58], from: [0.16, 0.9, 0.36], hit: true } ] }] },
  pounds: { long: 1.3, lean: 0.12, high: 0.8, rests: 0.2, on: [null, { at: [-0.12, 0.9, 0.42], flat: [-0.7, 0.7, 0] }], things: [stands('mortar', 0, 0, 0.52),
    { thing: 'pestle', ...right, keys: [
      { u: 0, end: [0, 0.8, 0.52], from: [0.05, 1.1, 0.48], face: FWD },
      { u: 0.25, end: [0.02, 0.88, 0.52], from: [0.06, 1.2, 0.48] },
      { u: 0.45, end: [0, 0.8, 0.52], from: [0.05, 1.1, 0.48], hit: true },
      { u: 0.65, end: [0.03, 0.805, 0.54], from: [0.02, 1.1, 0.46] },
      { u: 0.85, end: [-0.03, 0.805, 0.5], from: [0.08, 1.1, 0.5] } ] }] },
  plucks: { long: 1.1, seat: true, clip: 'sitting-idle', lean: 0.18, rests: 0.15, things: [SEAT, 
    { thing: 'bird', ...left, keys: [{ u: 0, end: [0.02, 0.72, 0.36], from: [-0.08, 1.0, 0.32], face: FWD }] },
    { thing: 'hold', ...right, keys: [{ u: 0, end: [0.06, 0.74, 0.34], from: [0.06, 0, 0.34], face: FWD }, { u: 0.3, end: [0.05, 0.71, 0.33], from: [0.05, 0, 0.33] }, { u: 0.7, end: [0.26, 0.84, 0.36], from: [0.26, 0, 0.36] }] }] },
  // a jug over a mug that stands on the table
  fills: { long: 4, lean: 0.12, high: 0.77, things: [stands('tabletop', 0, 0, 0.6), stands('mug', -0.02, 0.84, 0.56),
    { thing: 'jug', ...right, keys: [
      { u: 0, end: [0.2, 1.1, 0.5], from: [0.2, 0.6, 0.5], face: [-1, 0, 0.3] },
      { u: 0.3, end: [0.03, 1.03, 0.56], from: [0.17, 0.95, 0.53] },
      { u: 0.65, end: [0.0, 1.02, 0.56], from: [0.17, 1.08, 0.53] },
      { u: 0.85, end: [0.2, 1.1, 0.5], from: [0.2, 0.6, 0.5] } ] }] },
  // a dish from both hands on to the table; it stays there
  serves: { long: 2.6, once: true, lean: 0.1, high: 0.77, things: [
    { thing: 'tray', when: [0, 0.72], keys: [
      { u: 0, end: [0, 1.08, 0.42], from: [0, 0, 0.42], face: FWD },
      { u: 0.25, end: [0, 1.08, 0.46], from: [0, 0, 0.46] },
      { u: 0.6, end: [0, 0.84, 0.62], from: [0, 0, 0.62] },
      { u: 1, end: [0, 0.84, 0.62], from: [0, 0, 0.62] } ] },
    { ...stands('tray', 0, 0.84, 0.62), when: [0.72, 1] } ] },
  // ---- stone, clay and mortar
  carves: { long: 0.75, lean: 0.12, high: 0.84, rests: 0.25, things: [stands('blockonstand', 0, 0, 0.66),
    { thing: 'chisel', ...left, keys: [{ u: 0, end: [0.0, 0.85, 0.52], from: [-0.1, 1.05, 0.4], face: FWD }, { u: 0.75, end: [0.01, 0.845, 0.525], from: [-0.09, 1.045, 0.405], hit: true }] },
    { thing: 'mallet', ...right, keys: [
      { u: 0, end: [-0.09, 1.1, 0.4], from: [0.16, 1.03, 0.3], face: [0.3, -0.8, 0.4] },
      { u: 0.45, end: [0.1, 1.33, 0.28], from: [0.24, 1.12, 0.25], face: [0, -0.2, 1] },
      { u: 0.75, end: [-0.09, 1.09, 0.41], from: [0.16, 1.02, 0.3], face: [0.3, -0.8, 0.4], hit: true } ] }] },
  mortars: { long: 2.4, lean: 0.2, high: 0.75, things: [stands('wallend', 0, 0, 0.62),
    { thing: 'hawk', ...left, keys: [{ u: 0, end: [-0.2, 1.06, 0.4], from: [-0.2, 0.7, 0.36], face: FWD }] },
    { thing: 'trowel', ...right, keys: [
      { u: 0, end: [-0.14, 1.12, 0.42], from: [0.1, 1.12, 0.36], face: UP },
      { u: 0.2, end: [-0.1, 1.16, 0.42], from: [0.12, 1.12, 0.36] },
      { u: 0.42, end: [-0.05, 0.79, 0.6], from: [0.12, 0.93, 0.42] },
      { u: 0.75, end: [0.24, 0.775, 0.6], from: [0.28, 0.93, 0.4] } ] }] },
  // a block from the ground up on to the wall, and pushed home
  setsblock: { long: 4.2, lean: 0.1, most: 1.1, high: 0.75, things: [stands('wallend', 0, 0, 0.66), { thing: 'ashlar', keys: [
    { u: 0, end: [0.06, 0.02, 0.45], from: [0.06, -1, 0.45], face: FWD },
    { u: 0.12, end: [0.06, 0.02, 0.45], from: [0.06, -1, 0.45] },
    { u: 0.4, end: [0.03, 0.9, 0.4], from: [0.03, -0.1, 0.4] },
    { u: 0.6, end: [0.0, 0.82, 0.58], from: [0, -0.2, 0.58] },
    { u: 0.72, end: [0.0, 0.76, 0.66], from: [0, -0.24, 0.66] },
    { u: 0.88, end: [0.0, 0.76, 0.66], from: [0, -0.24, 0.66] } ] }] },
  daubs: { long: 2.6, lean: 0.06, high: 1.1, things: [stands('daubedwall', 0, 0, 0.72), stands('daubed', 0, 0, 0.7),
    { thing: 'hawk', ...left, keys: [{ u: 0, end: [-0.24, 1.08, 0.38], from: [-0.24, 0.7, 0.34], face: FWD }] },
    { thing: 'trowel', ...right, keys: [
      { u: 0, end: [-0.16, 1.12, 0.42], from: [0.08, 1.1, 0.34], face: [0, 0.4, 1] },
      { u: 0.3, end: [0.05, 0.86, 0.68], from: [0.14, 0.78, 0.48] },
      { u: 0.65, end: [0.2, 1.36, 0.68], from: [0.24, 1.18, 0.5] } ] }] },
  wattles: { long: 2.8, lean: 0.12, high: 0.9, things: [stands('daubedwall', 0, 0, 0.62), { thing: 'twist', keys: [
    { u: 0, end: [0.1, 0.96, 0.52], from: [0.1, 0, 0.52], face: FWD },
    { u: 0.35, end: [-0.16, 0.98, 0.5], from: [-0.16, 0, 0.5] },
    { u: 0.6, end: [-0.2, 0.9, 0.54], from: [-0.2, 0, 0.54], hit: true } ] }] },
  throws: { long: 3.4, seat: true, clip: 'sitting-idle', lean: 0.3, things: [SEAT, stands('potwheel', 0, 0, 0.56), { thing: 'pot0', keys: [
    { u: 0, end: [0, 0.65, 0.56], from: [0, 0, 0.56], face: FWD },
    { u: 0.5, end: [0, 0.655, 0.56], from: [0, 0, 0.56], face: FWD } ] }] },
  // ---- wood
  hews: { long: 1.7, lean: 0.3, rests: 0.15, things: [stands('beamontrestles', -0.1, 0, 0.66), { thing: 'axe', keys: [
    { u: 0, end: [0.05, 0.66, 0.6], from: [0.2, 0.98, 0.14], face: DOWN },
    { u: 0.4, end: [0.16, 1.35, 0.62], from: [0.16, 1.1, 0.16], face: [0, 0.2, 1] },
    { u: 0.52, end: [0.16, 1.38, 0.6], from: [0.16, 1.12, 0.15] },
    { u: 0.72, end: [0.05, 0.63, 0.6], from: [0.2, 0.97, 0.14], face: DOWN, hit: true } ] }] },
  planes: { long: 1.9, lean: 0.34, high: 0.82, things: [stands('boardonbench', 0, 0, 0.75), { thing: 'plane', keys: [
    { u: 0, end: [0.02, 0.825, 0.4], from: [0.02, 0, 0.4], face: FWD },
    { u: 0.45, end: [0.02, 0.825, 0.86], from: [0.02, 0, 0.86] },
    { u: 0.6, end: [0.02, 0.87, 0.82], from: [0.02, 0, 0.82] },
    { u: 0.9, end: [0.02, 0.85, 0.42], from: [0.02, 0, 0.42] } ] }] },
  bores: { long: 2.2, lean: 0.3, things: [stands('beamontrestles', 0, 0, 0.56), { thing: 'auger', keys: [
    { u: 0, end: [0, 0.68, 0.56], from: [0, 1.12, 0.54], face: [0.6, 0, 1] },
    { u: 0.45, end: [0, 0.68, 0.56], from: [0, 1.12, 0.54], face: [-0.6, 0, 1] },
    { u: 0.55, end: [0, 0.675, 0.56], from: [0, 1.12, 0.54], face: [-0.6, 0, 1] } ] }] },
  // bow staves, tool handles, barrel staves: drawn towards themselves
  shaves: { long: 1.5, seat: true, clip: 'sitting-idle', lean: 0.2, rests: 0.12, things: [stands('shavehorse', 0, 0, 0.35), { thing: 'drawknife', keys: [
    { u: 0, end: [0, 0.93, 0.78], from: [0, 0.4, 0.98], face: [0, 0.3, 1] },
    { u: 0.55, end: [0, 0.83, 0.44], from: [0, 0.3, 0.64] },
    { u: 0.66, end: [0, 0.88, 0.44], from: [0, 0.35, 0.64] },
    { u: 0.92, end: [0, 0.97, 0.76], from: [0, 0.44, 0.96] } ] }] },
  // a feather laid on the shaft, and stroked flat
  fletches: { long: 3, seat: true, clip: 'sitting-idle', lean: 0.24, things: [SEAT, 
    { thing: 'arrowshaft', ...left, keys: [{ u: 0, end: [0.05, 0.86, 0.36], from: [-0.3, 0.8, 0.34], face: UP }] },
    { thing: 'feather', ...right, keys: [
      { u: 0, end: [0.1, 0.9, 0.36], from: [0.22, 0.95, 0.34], face: UP },
      { u: 0.3, end: [0.05, 0.875, 0.36], from: [0.18, 0.89, 0.34] },
      { u: 0.6, end: [0.1, 0.875, 0.36], from: [0.23, 0.89, 0.34] },
      { u: 0.8, end: [0.2, 0.94, 0.33], from: [0.32, 0.97, 0.3] } ] }] },
  // ---- cloth
  weaves: { long: 2.2, seat: true, clip: 'sitting-idle', lean: 0.16, things: [SEAT, stands('loom', 0, 0, 0.95),
    { thing: 'shuttle', ...right, when: [0, 0.4], keys: [{ u: 0, end: [0.22, 0.92, 0.62], from: [0.42, 0.93, 0.58], face: UP }, { u: 0.36, end: [0.04, 0.9, 0.62], from: [0.24, 0.91, 0.6] }, { u: 0.6, end: [0.2, 0.94, 0.56], from: [0.4, 0.94, 0.54] }] },
    { thing: 'shuttle', ...left, when: [0.4, 1], keys: [{ u: 0, end: [-0.2, 0.94, 0.56], from: [-0.4, 0.94, 0.54], face: UP }, { u: 0.42, end: [-0.04, 0.9, 0.62], from: [-0.24, 0.91, 0.6] }, { u: 0.8, end: [-0.22, 0.92, 0.62], from: [-0.42, 0.93, 0.58] }] }] },
  measures: { long: 3, lean: 0.02, things: [{ thing: 'yardcloth', keys: [
    { u: 0, end: [0, 1.22, 0.36], from: [0, 0.2, 0.36], face: FWD },
    { u: 0.4, end: [0.06, 1.3, 0.38], from: [0.02, 0.3, 0.4] },
    { u: 0.7, end: [-0.05, 1.18, 0.36], from: [-0.02, 0.2, 0.34] } ] }] },
  cards: { long: 1.4, seat: true, clip: 'sitting-idle', lean: 0.16, things: [SEAT, 
    { thing: 'card', ...left, keys: [{ u: 0, end: [-0.02, 0.82, 0.4], from: [-0.22, 0.8, 0.3], face: UP }] },
    { thing: 'card', ...right, keys: [{ u: 0, end: [-0.04, 0.86, 0.44], from: [0.14, 0.93, 0.32], face: DOWN }, { u: 0.5, end: [0.13, 0.87, 0.38], from: [0.3, 0.94, 0.26] }, { u: 0.75, end: [0.08, 0.94, 0.42], from: [0.26, 1.0, 0.3] }] }] },
  shears: { long: 1.2, clip: 'fixing-kneeling', lean: 0.3, most: 1.1, things: [stands('fleece', 0.02, 0, 0.62), { thing: 'shears', ...right, keys: [
    { u: 0, end: [-0.06, 0.12, 0.62], from: [0.14, 0.3, 0.46], face: UP, open: 0.3 },
    { u: 0.3, end: [0.0, 0.11, 0.66], from: [0.18, 0.3, 0.5], open: 0.02 },
    { u: 0.5, end: [0.05, 0.12, 0.66], from: [0.23, 0.3, 0.5], open: 0.3 },
    { u: 0.8, end: [0.1, 0.11, 0.68], from: [0.28, 0.3, 0.52], open: 0.02 } ] }], on: [null, { at: [-0.1, 0.36, 0.34], flat: UP }] },
  // ---- trade
  weighs: { long: 5, lean: 0.04, things: [
    { thing: 'scales', ...right, keys: [{ u: 0, end: [0.28, 1.16, 0.42], from: [0.28, 1.6, 0.42], face: FWD }, { u: 0.5, end: [0.28, 1.18, 0.42], from: [0.26, 1.62, 0.42] }] },
    { thing: 'hold', ...left, keys: [{ u: 0, end: [-0.12, 1.12, 0.34], from: [-0.12, 0, 0.34], face: FWD }, { u: 0.3, end: [-0.1, 1.17, 0.4], from: [-0.1, 0, 0.4] }, { u: 0.45, end: [-0.1, 1.17, 0.4], from: [-0.1, 0, 0.4] }, { u: 0.7, end: [-0.16, 1.06, 0.3], from: [-0.16, 0, 0.3] }] }] },
  counts: { long: 1.6, lean: 0.2, high: 0.78, things: [stands('counted', 0, 0, 0.56),
    { thing: 'coins', ...right, keys: [{ u: 0, end: [0.16, 0.8, 0.5], from: [0.16, 0, 0.5], face: FWD }, { u: 0.35, end: [0.04, 0.88, 0.58], from: [0.04, 0, 0.58] }, { u: 0.6, end: [-0.05, 0.81, 0.64], from: [-0.05, 0, 0.64], hit: true }, { u: 0.8, end: [0.1, 0.87, 0.55], from: [0.1, 0, 0.55] }] }],
    on: [null, { at: [-0.16, 0.8, 0.26], flat: UP }] },
  writes: { long: 2.4, lean: 0.2, high: 0.78, things: [stands('accounts', 0, 0, 0.56), { thing: 'quill', ...right, keys: [
    { u: 0, end: [-0.06, 0.786, 0.56], from: [0.06, 0.95, 0.46], face: FWD },
    { u: 0.2, end: [-0.01, 0.79, 0.57], from: [0.1, 0.95, 0.47] },
    { u: 0.4, end: [0.04, 0.786, 0.56], from: [0.15, 0.95, 0.46] },
    { u: 0.6, end: [0.1, 0.79, 0.57], from: [0.2, 0.95, 0.47] },
    { u: 0.78, end: [0.12, 0.86, 0.55], from: [0.23, 1.0, 0.44] } ] }], on: [null, { at: [-0.15, 0.8, 0.28], flat: UP }] },
  // ---- the garden, the hedge, the water
  hedges: { long: 1.2, lean: 0.1, rests: 0.2, things: [{ thing: 'billhook', ...right, keys: [
    { u: 0, end: [0.05, 1.02, 0.66], from: [0.28, 1.05, 0.34], face: [-0.6, -0.8, 0] },
    { u: 0.45, end: [0.36, 1.62, 0.44], from: [0.36, 1.32, 0.24], face: [-1, 0.2, 0.3] },
    { u: 0.55, end: [0.36, 1.63, 0.43], from: [0.36, 1.33, 0.23] },
    { u: 0.8, end: [0.03, 0.98, 0.66], from: [0.27, 1.03, 0.34], face: [-0.6, -0.8, 0], hit: true } ] }], on: [null, { at: [-0.2, 1.2, 0.5], flat: [-1, 0, 0] }] },
  // a hole, the seedling in it, the earth pressed round it, all on one knee
  plants: { long: 5, clip: 'fixing-kneeling', lean: 0.4, most: 1, things: [
    { thing: 'dibble', ...right, when: [0, 0.4], keys: [{ u: 0, end: [0.05, 0.06, 0.52], from: [0.06, 0.4, 0.5], face: FWD }, { u: 0.16, end: [0.05, -0.12, 0.52], from: [0.05, 0.3, 0.5], hit: true }, { u: 0.32, end: [0.16, 0.1, 0.48], from: [0.18, 0.4, 0.44] }] },
    { thing: 'seedling', ...left, when: [0, 0.58], keys: [{ u: 0, end: [-0.22, 0.2, 0.42], from: [-0.22, -0.4, 0.42], face: FWD }, { u: 0.34, end: [-0.22, 0.2, 0.42], from: [-0.22, -0.4, 0.42] }, { u: 0.54, end: [0.04, -0.02, 0.52], from: [0.04, -0.6, 0.52] }] },
    { ...stands('planted', 0.04, 0, 0.52), when: [0.58, 1] },
    { thing: 'hold', hands: [1], when: [0.58, 1], keys: [{ u: 0.58, end: [0.15, 0.1, 0.5], from: [0.15, -1, 0.5], face: FWD }, { u: 0.7, end: [0.11, 0.04, 0.52], from: [0.11, -1, 0.52], hit: true }, { u: 0.85, end: [0.14, 0.09, 0.5], from: [0.14, -1, 0.5] }] },
    { thing: 'hold', hands: [-1], when: [0.58, 1], keys: [{ u: 0.58, end: [-0.07, 0.1, 0.5], from: [-0.07, -1, 0.5], face: FWD }, { u: 0.7, end: [-0.03, 0.04, 0.52], from: [-0.03, -1, 0.52], hit: true }, { u: 0.85, end: [-0.06, 0.09, 0.5], from: [-0.06, -1, 0.5] }] } ] },
  rows: { long: 2.6, seat: true, clip: 'sitting-idle', most: 0.6, together: true, things: [1, -1].map(e => ({ thing: 'oar', hands: e > 0 ? [1, 0] : [-1, 0], keys: [
    { u: 0, end: [e * 2.0, 0.05, 1.05], from: [e * 0.2, 0.86, 0.62], face: FWD },
    { u: 0.45, end: [e * 2.05, 0.02, -0.35], from: [e * 0.22, 0.95, 0.25] },
    { u: 0.55, end: [e * 2.05, 0.5, -0.4], from: [e * 0.22, 0.85, 0.24] },
    { u: 0.92, end: [e * 2.0, 0.5, 1.0], from: [e * 0.2, 0.8, 0.6] } ] })) },
  poles: { long: 3.6, lean: 0.06, things: [{ thing: 'puntpole', keys: [
    { u: 0, end: [0.5, -0.7, 0.75], from: [0.3, 1.5, 0.42], face: FWD },
    { u: 0.5, end: [0.5, -0.8, 0.1], from: [0.26, 1.2, 0.3] },
    { u: 0.75, end: [0.5, 0.05, 0.4], from: [0.3, 1.9, 0.36] } ] }] },
  // ---- beasts
  brushes: { long: 1.8, lean: 0.06, things: [{ thing: 'brush', ...right, keys: [
    { u: 0, end: [-0.1, 1.28, 0.6], from: [-0.1, 1.28, 0.1], face: UP },
    { u: 0.55, end: [0.28, 1.05, 0.58], from: [0.28, 1.05, 0.1] },
    { u: 0.7, end: [0.24, 1.14, 0.48], from: [0.24, 1.14, 0] } ] }], on: [null, { at: [-0.26, 1.2, 0.48], flat: [0, 0, -1] }] },
  // straps, collars, girths, armour on somebody else: threaded, drawn tight, tucked in
  straps: { long: 3.2, lean: 0.08, high: 1.1, things: [{ thing: 'strap', keys: [
    { u: 0, end: [0, 1.12, 0.46], from: [0, 0.2, 0.46], face: FWD },
    { u: 0.3, end: [0.04, 1.08, 0.48], from: [0.1, 0.1, 0.46] },
    { u: 0.42, end: [0.09, 1.02, 0.4], from: [0.2, 0.1, 0.4], hit: true },
    { u: 0.7, end: [0.0, 1.13, 0.47], from: [-0.05, 0.2, 0.46] } ] }] },
  shoes: { long: 1.0, lean: 0.75, most: 1, rests: 0.2, things: [
    { thing: 'hoof', ...left, keys: [{ u: 0, end: [0.02, 0.62, 0.36], from: [0.02, 0, 0.42], face: FWD }] },
    { thing: 'hammer', ...right, keys: [{ u: 0, end: [0.03, 0.66, 0.38], from: [0.22, 0.78, 0.2], face: DOWN }, { u: 0.45, end: [0.12, 0.9, 0.32], from: [0.28, 0.84, 0.16], face: [-0.3, -0.5, 0.6] }, { u: 0.75, end: [0.03, 0.655, 0.38], from: [0.22, 0.775, 0.2], face: DOWN, hit: true }] }] },
  // ---- a blade
  quenches: { long: 6, lean: 0.2, most: 0.7, things: [stands('trough', 0, 0, 0.72), { thing: 'hotblade', keys: [
    { u: 0, end: [0.02, 0.95, 0.95], from: [0.05, 1.05, 0.3], face: [1, 0, 0] },
    { u: 0.12, end: [0.02, 0.95, 0.95], from: [0.05, 1.05, 0.3] },
    { u: 0.24, end: [0.0, 0.2, 0.85], from: [0.03, 0.85, 0.52], hit: true },
    { u: 0.65, end: [0.01, 0.2, 0.83], from: [0.03, 0.85, 0.5] },
    { u: 0.82, end: [0.02, 1.0, 0.92], from: [0.05, 1.02, 0.28] } ] }] },
  // point down into the ground with both hands, and let go: it stays
  sticks: { long: 2.4, once: true, lean: 0.06, things: [
    { thing: 'blade', when: [0, 0.75], keys: [
      { u: 0, end: [0.1, 0.42, 0.5], from: [0.12, 1.24, 0.4], face: FWD },
      { u: 0.3, end: [0.08, 0.5, 0.48], from: [0.1, 1.34, 0.42] },
      { u: 0.45, end: [0.08, -0.16, 0.48], from: [0.1, 0.7, 0.46], hit: true },
      { u: 1, end: [0.08, -0.16, 0.48], from: [0.1, 0.7, 0.46] } ] },
    { thing: 'blade', hands: [], fixed: true, when: [0.75, 1], keys: [{ u: 0, end: [0.08, -0.16, 0.48], from: [0.1, 0.7, 0.46], face: FWD }] } ] },
  // ---- fire
  strikes: { long: 0.9, clip: 'fixing-kneeling', lean: 0.3, rests: 0.3, things: [stands('hearthfire', 0, 0, 0.6),
    { thing: 'flint', ...left, keys: [{ u: 0, end: [0.0, 0.4, 0.5], from: [-0.1, 0.5, 0.4], face: FWD }] },
    { thing: 'steel', ...right, keys: [{ u: 0, end: [0.06, 0.52, 0.48], from: [0.16, 0.6, 0.38], face: [-1, -0.3, 0] }, { u: 0.5, end: [0.07, 0.54, 0.48], from: [0.17, 0.62, 0.38] }, { u: 0.75, end: [0.02, 0.37, 0.52], from: [0.12, 0.46, 0.42], hit: true }] }] },
  // ---- ropes and weights
  hoists: { long: 1.8, lean: -0.04, together: true, things: [{ thing: 'ropeup', keys: [
    { u: 0, end: [0.02, 3.9, 0.6], from: [0.02, 1.0, 0.4], face: FWD },
    { u: 0.5, end: [0.02, 3.45, 0.6], from: [0.02, 0.55, 0.36] },
    { u: 0.7, end: [0.02, 3.5, 0.6], from: [0.02, 0.6, 0.36] } ] }] },
  lowers: { long: 3.2, lean: 0.16, together: true, things: [{ thing: 'ropeup', keys: [
    { u: 0, end: [0, -1.4, 0.72], from: [0, 1.05, 0.38], face: FWD },
    { u: 0.5, end: [0, -1.75, 0.72], from: [0, 0.7, 0.4] },
    { u: 0.75, end: [0, -1.7, 0.72], from: [0, 0.75, 0.4] } ] }] },
  winds: { long: 2, lean: 0.14, most: 0.6, things: [stands('windlass', 0, 0, 0.72), { thing: 'crank', keys: [
    { u: 0, end: [0, 1.22, 0.62], from: [0, 0.98, 0.72], face: FWD },
    { u: 0.25, end: [0, 0.98, 0.86], from: [0, 0.98, 0.72], face: UP },
    { u: 0.5, end: [0, 0.76, 0.7], from: [0, 0.98, 0.72], face: [0, 0, -1] },
    { u: 0.75, end: [0, 0.98, 0.48], from: [0, 0.98, 0.72], face: DOWN } ].map(k => ({ ...k, from: [0, k.end[1] - 1, k.end[2]], face: FWD })) }] },
  // ---- carried
  hod: { long: 1, walks: true, lean: 0.06, things: [{ thing: 'hod', ...right, keys: [{ u: 0, end: [0.23, 1.55, -0.02], from: [0.24, 0.9, 0.3], face: FWD }] }] },
  onhead: { long: 1, walks: true, things: [{ thing: 'headbasket', ...right, keys: [{ u: 0, end: [0, 1.7, 0.0], from: [0, 0.7, 0.0], face: FWD }] }] },
  bale: { long: 1, walks: true, lean: -0.06, things: [{ thing: 'bale', keys: [{ u: 0, end: [0, 0.98, 0.36], from: [0, 0, 0.36], face: FWD }] }] },
  crate: { long: 1, walks: true, lean: -0.06, things: [{ thing: 'crate', keys: [{ u: 0, end: [0, 0.96, 0.38], from: [0, 0, 0.38], face: FWD }] }] },
  // a chest between two, 1.9 m apart, one behind the other: the first has it, the other has its ends
  litter: { long: 1, walks: true, together: true, things: [{ thing: 'litter', keys: [{ u: 0, end: [0, 0.8, 0.02], from: [0, -0.2, 0.02], face: [0, 0, 1] }] }] },
  litterend: { long: 1, walks: true, together: true, things: [1, -1].map(e => ({ thing: 'hold', hands: [e], keys: [{ u: 0, end: [e * 0.27, 0.8, 0.1], from: [e * 0.27, 0, 0.1], face: [e, 0, 0] }] })) },
  // both hands over a cask that turns as fast as they go
  rolls: { long: 1.1, walks: true, lean: 0.6, most: 1, things: [{ thing: 'caskroll', hands: [], rolls: 0.33, keys: [{ u: 0, end: [0, 0.33, 0.82], from: [0, -1, 0.82], face: FWD }] },
    ...[1, -1].map(e => ({ thing: 'hold', hands: [e], keys: [{ u: 0, end: [e * 0.15, 0.685, 0.8 + e * 0.06], from: [e * 0.15, 0, 0.72], face: FWD }, { u: 0.5, end: [e * 0.15, 0.685, 0.8 - e * 0.06], from: [e * 0.15, 0, 0.72] }] }))] },
  // ---- tools on the way to work and back. What is heavy at one end is held close to that end, and it hangs there; what is long lies on the shoulder
  ...Object.fromEntries([['axe', 0.36, 0.017, 0.6], ['pick', 0.34, 0.018, 0.5], ['hammer', 0.12, 0.014, 0.72]].map(([thing, up, r, y]) => [`has-${thing}`, { long: 1, walks: true, things: [{ thing, ...right, grips: [{ at: [0, up, 0], r }], keys: [{ u: 0, end: [0.255, y, 0.2], from: [0.25, y + 0.1, -0.5], face: DOWN }] }] }])),
  // upright before one, so that it is seen
  'has-rollingpin': { long: 1, walks: true, things: [{ thing: 'rollingpin', ...right, keys: [{ u: 0, end: [0.2, 1.36, 0.36], from: [0.22, 0.98, 0.26], face: DOWN }] }] },
  ...Object.fromEntries([['spade', 0.016], ['hoe', 0.0155], ['rake', 0.0145], ['broom', 0.0145], ['fork', 0.016], ['scythe', 0.016]].map(([thing, r]) => [`has-${thing}`, { long: 1, walks: true, things: [{ thing, ...right, grips: [{ at: [0, -0.35, 0], r }], keys: [{ u: 0, end: [0.2, 1.72, -0.42], from: [0.22, 1.12, 0.36], face: DOWN }] }] }])),
  // ---- from hand to hand (handover.js): begun by both at the same moment, over at the same moment. gives: it leaves them half way; takes: it comes then
  ...Object.fromEntries([['bale', 1.02], ['crate', 1.0], ['ashlar', 1.0]].flatMap(([thing, y]) => {
    const at = (u, z, o) => ({ u, end: [0, y + 0.02 - (z > 0.5 ? 0 : 0.03), z], from: [0, y - 1, z], ...o });
    return [
      [`gives-${thing}`, { long: 2, once: true, meets: 0.58, lean: 0.04, things: [{ thing, when: [0, 0.5], keys: [at(0, 0.36, { face: FWD }), at(0.4, 0.58), at(1, 0.58)] }] }],
      [`takes-${thing}`, { long: 2, once: true, meets: 0.58, lean: 0.04, things: [{ thing, when: [0.5, 1], keys: [at(0, 0.58, { face: FWD }), at(0.6, 0.58), at(0.95, 0.36), at(1, 0.36)] }, ...[1, -1].map(e => ({ thing: 'hold', hands: [e], when: [0, 0.5], keys: [{ u: 0, end: [e * 0.24, 1.0, 0.36], from: [e * 0.24, 0, 0.36], face: FWD }, { u: 0.45, end: [e * 0.23, 1.06, 0.58], from: [e * 0.23, 0, 0.58] }, { u: 1, end: [e * 0.23, 1.06, 0.58], from: [e * 0.23, 0, 0.58] }] }))] }],
    ];
  })),
  pays: { long: 2, once: true, meets: 0.58, things: [{ thing: 'coins', ...right, when: [0, 0.55], keys: [{ u: 0, end: [0.2, 1.0, 0.22], from: [0.2, 0, 0.22], face: FWD }, { u: 0.45, end: [0.06, 1.14, 0.6], from: [0.06, 0, 0.6] }, { u: 1, end: [0.06, 1.14, 0.6], from: [0.06, 0, 0.6] }] }] },
  paid: { long: 2, once: true, meets: 0.52, things: [
    { thing: 'hold', ...right, when: [0, 0.55], keys: [{ u: 0, end: [0.2, 1.0, 0.24], from: [0.2, 0, 0.24], face: FWD }, { u: 0.4, end: [0.06, 1.08, 0.52], from: [0.06, 0, 0.52] }, { u: 1, end: [0.06, 1.08, 0.52], from: [0.06, 0, 0.52] }] },
    { thing: 'coins', ...right, when: [0.55, 1], keys: [{ u: 0, end: [0.06, 1.08, 0.52], from: [0.06, 0, 0.52], face: FWD }, { u: 0.6, end: [0.06, 1.08, 0.52], from: [0.06, 0, 0.52] }, { u: 0.95, end: [0.2, 1.0, 0.24], from: [0.2, 0, 0.24] }] }] },
}; // prettier-ignore
