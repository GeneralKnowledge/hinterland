// How often it finds something that works, and why not where it doesn't: node maker/tools/try.mjs [how many]
import '../../hinterland/tests/hooks.mjs';
import { invent, title } from '../invent.js';
import { stated } from '../needs.js';
import { someNeed, someone } from '../wants.js';
const n = +(process.argv[2] ?? 60),
  show = process.argv[3];
let ok = 0, ideas = 0, good = 0, t0 = performance.now(), worst = 0; // prettier-ignore
const why = {}, kinds = new Set(), lost = {}, jobs = {}; // prettier-ignore
for (let i = 0; i < n; i++) {
  const s = (i * 0.6180339 + 0.1234) % 1,
    need = someNeed(s),
    a = performance.now(),
    t = invent(need, someone(s));
  worst = Math.max(worst, performance.now() - a);
  ideas += t.tried;
  good += t.worked;
  for (const f of t.failed) for (const b of f.bad) { const k = `${f.base}/${f.vessels}/${f.cover}: ${b.replace(/[\d.]+/g, '#')}`; why[k] = (why[k] ?? 0) + 1; } // prettier-ignore
  if (t.works) {
    ok++;
    kinds.add([t.plan.base, t.plan.vessels, t.plan.cover].join());
    if (show) console.log(`${title(t)}  [${stated(need)}]  ${t.pieces.length} pieces, ${t.kilos.toFixed(0)} kg, ${t.cost.toFixed(0)} h, ${t.worked}/${t.tried}, mended ${t.turns}, spared ${t.spared ?? 0}`);
  } else { lost[need.do + ' ' + need.what] = (lost[need.do + ' ' + need.what] ?? 0) + 1; if (show) console.log('--- nothing:', stated(need), JSON.stringify(t.failed.slice(0, 2))); } // prettier-ignore
}
console.log(
  `${ok} of ${n} needs met, ${good} of ${ideas} ideas worked, ${kinds.size} different builds, ${((performance.now() - t0) / n).toFixed(0)} ms each, slowest ${worst.toFixed(0)}`,
);
console.log(Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 22).map(([k, v]) => `${v}  ${k}`).join('\n')); // prettier-ignore
console.log('not met:', lost);
