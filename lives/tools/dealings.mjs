// What comes of the threads of lives/dealings.js, over many villages: node lives/tools/dealings.mjs [from] [to] [years] [thread left out, ...]
// SHAPES are the stories of the hundred, looked for afterwards in what happened. Nothing in the simulation knows of them.
import '../../hinterland/tests/hooks.mjs';
import { check } from '../../record/form.js';
import { now } from '../../record/form.js';
import { live } from './faiths.mjs';
import { Dealings } from '../dealings.js';
import { YEAR } from '../days.js';
import { Missing } from '../missing.js';
import { Slots } from '../slots.js';
import { Ripples } from '../ripples.js';
import { SHAPES, look } from './shapes.mjs';

// hard: the second harvest is lost
export function run(
  seed,
  years,
  off = [],
  none = false,
  hard = !!process.env.HARD,
  missing = 0,
  slots = null,
  ripples = null,
) {
  let D = null;
  const L = live(seed, 0, true, null, true, true);
  if (!none) { D = new Dealings(L); D.begin({ off }); } // prettier-ignore
  const M = missing ? new Missing(L, D) : null; // how often somebody young isn't at home: 1 is as it may be
  M?.begin({ often: missing });
  const S = slots && D ? new Slots(L, D) : null; // which of its parts are left out: [] for none
  S?.begin({ off: slots });
  const R = ripples && D ? new Ripples(L, D, S) : null; // { extra: more lines for its OBJECTS }
  R?.begin(ripples);
  const steps = years * YEAR;
  for (let i = 0; i < steps; i++) { L.step(); D?.step();
    M?.step(); S?.step(); R?.step(); if (hard && i === YEAR + 4) for (const h of [...L.rest.homes, L.at.town, L.at.village]) for (const k of ['grain', 'flour', 'bread', 'meat', 'cheese', 'milk', 'eggs']) { const n = Math.floor(L.has(h, k) * +(process.env.HARD || 0.5)); if (n) L.lose(h, k, n); } } // prettier-ignore
  return { L, D, M, S, R };
}
if (process.argv[1]?.endsWith('dealings.mjs')) {
  const [a, z, y] = process.argv.slice(2, 5).map(Number),
    off = (process.argv[5] ?? '').split(',').filter(Boolean),
    n = {},
    t = Date.now();
  let faults = 0,
    people = 0,
    kb = 0;
  const sh = {}, vs = {}; // prettier-ignore
  for (let s = a; s <= z; s++) {
    const { L, D } = run(s, y, off, off[0] === 'all'),
      { b } = L;
    people += L.people().length;
    kb += JSON.stringify(b.w).length / 1024; // prettier-ignore
    for (const [k, l] of look(L, D))
      if (l) {
        sh[k] = (sh[k] ?? 0) + l.length;
        vs[k] = (vs[k] ?? 0) + (l.length > 0);
      }
    const f = check(b.w);
    if (L.coin() !== L.rest.coin) f.push('coin ' + L.coin() + ' ' + L.rest.coin);
    if (L.food() !== L.rest.sums.begun + L.rest.sums.grown + L.rest.sums.given - L.rest.sums.eaten) f.push('food'); // prettier-ignore
    if (f.length) { faults++; console.log(s, f.slice(0, 3)); } // prettier-ignore
    for (const e of b.w.events) if (e.day > 0) n[e.kind] = (n[e.kind] ?? 0) + 1;
  }
  if (process.argv[6] === 'json') {
    console.log(JSON.stringify({ sh, vs, faults, n }));
    process.exit();
  }
  const per = (z - a + 1) * y;
  console.log(
    Object.entries(n)
      .sort((x, y) => y[1] - x[1])
      .map(([k, v]) => k + ' ' + (v / per).toFixed(1))
      .join(', '),
  );
  for (const [k, t, w, , kept] of SHAPES)
    console.log(
      String(k).padStart(3),
      kept ? 'kept' : '    ',
      String(vs[k] ?? '-').padStart(3),
      'villages',
      String(sh[k] ?? '-').padStart(4),
      t,
      '|',
      w,
    );
  console.log({
    faults,
    people: people / (z - a + 1),
    kb: kb / (z - a + 1),
    ms: (Date.now() - t) / (z - a + 1),
  });
}
