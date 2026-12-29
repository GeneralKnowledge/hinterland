// Lets a yard live through its years and tells what happened: node maker/tools/live.mjs [seed] [count of yards, only numbers]
import '../../hinterland/tests/hooks.mjs';
import { Yard } from '../yard.js';
const seed = +(process.argv[2] ?? 0.3), many = +(process.argv[3] ?? 0); // prettier-ignore
for (let i = 0; i < (many || 1); i++) {
  const a = performance.now(), y = new Yard((seed + i * 0.6180339) % 1).run(), ms = performance.now() - a; // prettier-ignore
  if (!many) for (const l of y.log) console.log(l.year, l.text);
  const now = y.at(0), pen = y.things.find(t => t.pen); // prettier-ignore
  console.log(`${((seed + i * 0.6180339) % 1).toFixed(3)} ${y.place}, ${y.households.map(h => h.trade).join(' > ')}: ${JSON.stringify(y.known)}; now ${now.length} things, ${now.filter(t => t.job).length} in use, ${now.filter(t => t.t.past.filter(p => p.job).map(p => p.job).filter((v, k, l) => l.indexOf(v) === k).length > 1).length} on a second job; pen ${pen ? JSON.stringify(pen.kept) : '-'}; ${ms.toFixed(0)} ms`); // prettier-ignore
}
