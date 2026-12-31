// Falls of tumble.js side by side, for tools/staged.mjs: the same boxer struck in six ways, down and up again.
//   node base/tools/staged.mjs base/tools/falls.js from=0 to=5 look=12 at=0,2.2,9 see=0,0.5,0 pic=900x260 cols=1 [out=/tmp/falls.jpg]
import { Bout } from '../boxing.js';
import { Tumble } from '../tumble.js';
import { spun } from '../acting.js';

const EVERY = 1 / 60,
  CASES = {
    a: { part: 'head', to: [0, 0.3, 3.8], tone: 0.9 }, // straight in the face, and out
    b: { part: 'head', to: [4, 0.2, 0.4], tone: 0.35 }, // a hook
    c: { part: 'body', to: [0, 0, 1.6], tone: 0.2, awake: true }, // in the belly
    d: { part: 'legL', to: [4.5, 0, 0], tone: 0.8, awake: true }, // a leg from under them
    e: { part: 'head', to: [-1.2, 1.6, 2.6], tone: 0.6, awake: true }, // from below
    f: { part: 'head', to: [-2.2, 0, -1.6], tone: 0.1 }, // from behind the ear: they drop
  };
export const DRESS = Object.fromEntries(Object.keys(CASES).map((k, i) => [k, { dye: 3 + 2 * i }]));
export function fight() {
  const men = {},
    long = 6.5;
  Object.entries(CASES).forEach(([k, blow], i) => {
    const b = new Bout(3 + i, {}, {});
    while (b.stage !== 'boxes') b.step(1 / 50);
    b.step(1);
    const x = (i - 2.5) * 2.1,
      T = new Tumble(b.men[0].made(), { x, z: 0, yaw: 0 }, { ...blow, who: i + 11 }),
      rows = [];
    for (let t = 0; t < long; t += EVERY) {
      if (t > 2.4 && !T.path && !T.up) T.rises(3.2);
      rows.push({ a: spun(Float64Array.from(T.a), T.yaw), x: T.x, f: -T.z });
      T.step(EVERY);
    }
    const at = t => rows[Math.max(0, Math.min(rows.length - 1, Math.round(t / EVERY)))];
    men[k] = { at, spot: t => [at(t).x, 0, at(t).f] };
  });
  return { T: long, news: [], bursts: [], things: () => [], men };
}
