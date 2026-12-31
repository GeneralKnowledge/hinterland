// A bout of boxing.js for tools/staged.mjs, to look at the movements on bare ground:
//   node base/tools/staged.mjs base/tools/bout.js from=3 to=6 look=12 at=3.2,1.4,0 see=0,1.1,0 [out=/tmp/bout.jpg]     'base/tools/bout.js?12': another seed
// The seed also says who fights how: a boxer, a kicker, somebody with elbows and knees, or a brawler (STYLES in blows.js).
import { Bout } from '../boxing.js';
import { pose, spun } from '../acting.js';

const like = (skill, strong, o) => ({ skill, strong, tough: 0.6, quick: 0.6, heart: 0.7, bold: 0.6, ...o }),
  EVERY = 1 / 60;
export const DRESS = { a: { dye: 3 }, b: { dye: 9 } };
const SEED = +new URL(import.meta.url).search.slice(1) || 5;
export function fight(seed = SEED) {
  const style = i => ['boxer', 'kicker', 'elbows', 'brawler'][i % 4],
    b = new Bout(
      seed,
      like(0.85, 0.6, { style: style(seed - 5) }),
      like(0.8, 0.6, { lefty: seed < 9, style: style((seed - 5) >> 2) }),
    ),
    rows = [];
  // straight to the line, and then on
  while (b.stage === 'comes') b.step(1 / 50);
  const start = b.t;
  const news = [];
  while (!b.over && b.t < start + 240) {
    b.news.forEach(n => news.push([+(n.t - start).toFixed(2), n.what, n.who, n.part, +n.hard.toFixed(2)]));
    b.news.length = 0;
    rows.push(
      b.men.map(m => {
        const l = m.look,
          a = new Float64Array(63);
        if (l.plays?.made) a.set(l.plays.made);
        else if (l.plays) pose(l.plays.name, l.plays.t, a, l.plays);
        else (a.fill(0), Array.from({ length: 15 }, (_, i) => (a[6 + i * 4] = 1)));
        return { a: spun(a, l.yaw), x: l.x, f: -l.z };
      }),
    );
    b.step(EVERY);
  }
  globalThis.news = news;
  const at = i => t => rows[Math.max(0, Math.min(rows.length - 1, Math.round(t / EVERY)))][i];
  return {
    T: rows.length * EVERY,
    news,
    bursts: [],
    things: () => [],
    men: Object.fromEntries(
      ['a', 'b'].map((n, i) => [n, { at: at(i), spot: t => [at(i)(t).x, 0, at(i)(t).f] }]),
    ),
  };
}
