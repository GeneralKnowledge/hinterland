// A fight with weapons by the rules of brawl.js, for tools/staged.mjs, to look at on bare ground. After the question mark: who against whom, and the seed.
//   node base/tools/staged.mjs 'base/tools/duelled.js?plate,3' from=0 to=6 look=12 at=4,1.5,0 see=0,0.9,0 [on=a] [out=/tmp/duel.jpg]
import { Duel } from './duel.js';
import { GEAR, WEAR } from '../crowd.js';
import { livery } from '../livery.js';
import { spun } from '../acting.js';

const KINDS = {
  plain: [{ gear: GEAR.sword, skill: 0.7 }, { gear: GEAR.sword, skill: 0.6 }],
  plate: [{ gear: GEAR.sword, skill: 0.9 }, { gear: GEAR.mace, wear: WEAR.plates | WEAR.helmet, skill: 0.5 }],
  shield: [{ gear: GEAR.sword, wear: WEAR.shield, skill: 0.7 }, { gear: GEAR.sword, skill: 0.6 }],
  tall: [{ gear: GEAR.sword, wear: WEAR.tall | WEAR.helmet, skill: 0.7, sworn: 'sun' }, { gear: GEAR.sword, skill: 0.6 }],
  sworn: [{ gear: GEAR.sword, wear: WEAR.tall | WEAR.helmet, skill: 0.7, sworn: 'sun' }, { gear: GEAR.sword, wear: WEAR.tall, skill: 0.6, sworn: 'sun', squire: true }],
  mace: [{ gear: GEAR.sword, skill: 0.3 }, { gear: GEAR.mace, skill: 0.7 }],
}; // prettier-ignore
const [kind = 'plain', seed = 3] = decodeURIComponent(new URL(import.meta.url).search.slice(1)).split(','),
  WHO = KINDS[kind] ?? KINDS.plain,
  STEP = 1 / 60;
export const DRESS = Object.fromEntries(['a', 'b'].map((k, i) => [k, { dye: 3 + 6 * i, gear: WHO[i].gear, wear: WHO[i].wear ?? 0, ...(WHO[i].sworn && (({ fit, dye }) => ({ fit, dye }))(livery({ to: WHO[i].sworn, white: !WHO[i].squire }))) }])); // prettier-ignore
export function fight() {
  const D = new Duel(WHO, +seed),
    rows = [],
    news = [];
  let n = 0,
    after = 0;
  while (D.t < 90 && after < 8) {
    D.step(STEP);
    if (D.over) after += STEP;
    for (; n < D.log.length; n++)
      news.push(`${D.log[n].t.toFixed(2)} on ${'ab'[D.log[n].on]} ${D.log[n].part}`);
    rows.push(
      D.men.map(({ mover, o, f }, i) => {
        const E = D.people.lying.find(l => l.how.p === o.p)?.ends ?? (f.mode === 'down' ? f.ends : null);
        if (E && o.p.dead) E.update(STEP);
        if ((f.over || E) && !D.men[i].fell) news.push(`${D.t.toFixed(2)} ${'ab'[i]} falls`);
        D.men[i].fell = !!(f.over || E);
        const at = E ?? o,
          a = E ? E.T.a : mover.broken?.last;
        return { a: spun(Float64Array.from(a ?? new Float64Array(63)), at.yaw), x: at.x, f: -at.z };
      }),
    );
  }
  const at = i => t => rows[Math.max(0, Math.min(rows.length - 1, Math.round(t / STEP)))][i];
  return {
    T: rows.length * STEP,
    news,
    bursts: [],
    things: () => [],
    men: Object.fromEntries(['a', 'b'].map((k, i) => [k, { at: at(i), spot: t => [at(i)(t).x, 0, at(i)(t).f] }])), // prettier-ignore
  };
}
