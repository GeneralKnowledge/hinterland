// Does the water do what real water does? Against the formulas engineers use, not against pictures.
import test from 'node:test';
import assert from 'node:assert';
import { Flow } from '../js/flow.js';

const near = (a, b, part, what) =>
  assert.ok(Math.abs(a - b) <= part * Math.abs(b), `${what}: ${a.toFixed(3)}, should be about ${b.toFixed(3)}`);
const across = (f, j) => {
  let q = 0;
  for (let i = 1; i < f.nx - 1; i++) q += f.qz[j * f.nx + i];
  return q * f.size;
};
// A straight channel with upright walls, `wide` squares across, falling `slope` a metre.
const channel = (slope, wide = 8, long = 160, more = () => 0) => {
  const size = 0.75,
    f = new Flow({
      nx: wide + 4,
      nz: long,
      size,
      x0: 0,
      z0: 0,
      bed: (x, z) => (x < 2 * size || x > (wide + 2) * size ? 9 : 5 - slope * z + more(z)),
    });
  f.sources.push({ cells: Array.from({ length: wide }, (_, i) => 2 * f.nx + 2 + i), rate: 1 });
  return f;
};
test('none is made and none is lost', () => {
  const f = channel(0.01);
  f.run(400);
  near(f.volume() + f.left, f.came, 1e-3, 'water in the channel and gone');
});
test('a steady brook is as deep as its slope and roughness say', () => {
  const f = channel(0.006);
  f.run(900);
  const q = 1 / 6; // for each metre across
  near(across(f, 80), 1, 0.02, 'flow halfway down');
  near(f.h[80 * f.nx + 6], ((q * f.rough) / Math.sqrt(0.006)) ** 0.6, 0.06, 'depth');
});
test('over a dam it stands as high as over a real weir', () => {
  const f = channel(0.004, 8, 160, z => (z > 75 && z < 75.8 ? 1 : 0));
  f.run(2500);
  const crest = 100,
    head = f.bed[90 * f.nx + 6] + f.h[90 * f.nx + 6] - f.bed[crest * f.nx + 6];
  near(head, (1 / 6 / 1.7) ** (2 / 3), 0.15, 'height over the crest');
});
test('still water lies level and stays still', () => {
  const f = new Flow({ nx: 40, nz: 40, size: 0.75, x0: 0, z0: 0, bed: (x, z) => 0.02 * ((x - 15) ** 2 + (z - 15) ** 2) });
  for (let c = 0; c < 1600; c++) if (f.ground[c] < 1) (f.h[c] = 1 - f.ground[c]), f.wet(c);
  f.run(120);
  assert.ok(Math.max(...f.qx.map(Math.abs)) < 1e-3, 'nothing moves');
});
test('a dam that goes sends a wave higher than the brook ever was', () => {
  const f = channel(0.006, 8, 220);
  f.run(600);
  const row = 60,
    cells = Array.from({ length: 8 }, (_, i) => row * f.nx + 2 + i);
  for (const c of cells) f.bed[c] += 1.2;
  f.run(60);
  const low = across(f, 120);
  assert.ok(low < 0.6, `below the dam the brook falls away: ${low}`);
  f.run(900);
  near(across(f, 120), 1, 0.05, 'and comes back once it runs over');
  for (const c of cells) f.bed[c] = f.ground[c];
  let peak = 0;
  for (let i = 0; i < 100; i++) {
    f.run(0.5);
    peak = Math.max(peak, across(f, 120));
  }
  assert.ok(peak > 2, `the wave: ${peak}`);
});
