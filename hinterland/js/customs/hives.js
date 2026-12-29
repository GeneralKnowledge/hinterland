// Whoever keeps the bees of a village, most often the woman of the house they stand behind. She looks at them every week as long as anything flowers; the morning after a swarm has gone
// up into a tree she goes after it with an empty hive, and a child who saw it first comes along; and on one day at the end of summer the hives are smoked and the honey is
// cut. Which day that is, and which hive parts, is worked out in js/beekeeping.js, the same for the traveller's bees and for these.
import { Mason } from 'base/blocks.js';
import { sexOf } from 'base/clothes.js';
import { put } from 'base/goods.js';
import { THINGS } from 'base/held.js';
import { WOOD, STRAW, DAUB } from 'base/homes.js';
import { drum } from 'base/homestead.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/season.js';

const SAYS = {
    look: ['I tell them everything. Who is born, who is dead. If you do not tell them, they leave.', 'You listen at the straw. You can hear whether there is a queen.', 'Stand here, not there. That is their road.', 'My mother left me two hives and a pot. My brother got the cow. The cow died.'],
    swarm: ['Slowly. They have eaten, they are drunk, they want no trouble. Slowly.', 'A swarm in spring is worth a cart of hay. In late summer you may as well let it go.', 'If I lose sight of them they are anybody’s.'],
    saw: ['I saw them first. It sounded like a cart, and then it was in the tree.', 'She says I may hold the hive next year.'],
    cut: ['One in three we empty. The others need it more than we do.', 'The church gets the wax. We get the honey. The bees get nothing, and they know it.', 'Too much smoke, and the honey tastes of it. Too little, and you know that too.'],
    bowl: ['I am only holding the bowl.', 'It is worth more than the bowl, and more than me.'],
  }, // prettier-ignore
  WEEK = 7,
  LOOKS = [0.42, 0.455],
  CATCH = [0.375, 0.45],
  HOME = 0.49,
  CUT = [0.35, 0.5],
  any = (l, ...k) => l[Math.floor(hash(...k, 2071) * l.length)];
// The day of the year on which they cut the honey.
export const cutting = v => 55 + Math.floor(11 * v.luck(1, 2072));

export class Hivework {
  constructor(g) {
    this.g = g;
  }
  hives(v) {
    const { bees, yard } = this.g;
    if (!bees?.row || !yard) return [];
    v.key ??= yard.places().find(q => q.h.id === v.h.id)?.key;
    return v.key && bees.keeps(v.key, v.h) && v.h.plots.length ? bees.row(v.key, v.h) : [];
  }
  // The swarm that hangs somewhere on the morning of a date, out of one of theirs.
  #swarm(v, date) {
    const { care } = this.g.bees;
    for (const n of this.hives(v)) {
      const o = care.leaves(n, Math.floor(date / YEAR));
      if (o && Math.floor(o.day) + 1 === date && Math.hypot(o.x - v.h.x, o.z - v.h.z) < 75) return { n, o };
    }
    return null;
  }
  // Beside a hive, on the side away from their road.
  #by(n, d = 0.75, a = 2.4) {
    return [n.x - Math.sin(n.yaw + a) * d, n.z - Math.cos(n.yaw + a) * d];
  }
  plan(v, date, free) {
    const l = this.hives(v),
      out = [];
    if (!l.length) return out;
    const { i } = l[0].of,
      u = ((date % YEAR) + YEAR) % YEAR,
      grown = free.filter(p => v.age(p) >= 16 && p.job !== 'guard'),
      [keeper, other] = grown.sort((a, b) => (v.home(b) === i) - (v.home(a) === i) || (sexOf(b) ?? 0) - (sexOf(a) ?? 0) || a.id - b.id); // prettier-ignore
    if (!keeper) return out;
    const leg = ([x, z], stay, act, n, carry) => ({ x, z, stay, act, look: [n.x, n.z], carry });
    const swarm = this.#swarm(v, date);
    if (swarm) {
      const { n, o } = swarm,
        a = Math.atan2(n.x - o.x, n.z - o.z),
        under = [o.x + Math.sin(a) * 0.45, o.z + Math.cos(a) * 0.45],
        aside = [o.x + Math.sin(a + 0.9) * 2.6, o.z + Math.cos(a + 0.9) * 2.6],
        child = free.find(p => v.age(p) >= 6 && v.age(p) < 15);
      out.push([keeper, ...CATCH, { at: under, look: [o.x, o.z], act: 'catchswarm', carry: 'skep', says: any(SAYS.swarm, date, v.K) }]); // prettier-ignore
      out.push([keeper, CATCH[1], HOME, { at: this.#by(n, 1), look: [n.x, n.z], act: 'pick-up', carry: 'skep', says: any(SAYS.look, date, v.K) }]); // prettier-ignore
      if (child) out.push([child, ...CATCH, { at: aside, look: [o.x, o.z], act: 'idle-talking', says: any(SAYS.saw, date, v.K) }]); // prettier-ignore
    } else if (u === cutting(v)) {
      const n = l[date % l.length],
        at = this.#by(n),
        table = this.#table(n);
      out.push([keeper, ...CUT, { at, look: [n.x, n.z], act: 'smokebees', says: any(SAYS.cut, date, v.K), turns: [leg(at, 40, 'smokebees', n), leg(at, 9, 'pick-up', n), leg(this.#by(table, 0.8, 0), 6, 'pick-up', table)] }]); // prettier-ignore
      if (other) out.push([other, ...CUT, { at: this.#by(table, 0.8, 1.6), look: [table.x, table.z], act: 'idle-foldarms', says: any(SAYS.bowl, date, v.K) }]); // prettier-ignore
    } else if (u > 3 && u < 66 && (date + v.K) % WEEK === 0) {
      const at = this.#by(l[0]);
      out.push([keeper, ...LOOKS, { at, look: [l[0].x, l[0].z], act: 'pick-up', says: any(SAYS.look, date, v.K), turns: l.flatMap(n => [leg(this.#by(n), 6, 'pick-up', n), leg(this.#by(n), 9, 'idle-foldarms', n)]) }]); // prettier-ignore
    }
    return out;
  }
  // Where the bowl stands while they cut: behind the hive.
  #table(n) {
    const [x, z] = this.#by(n, 2, 3.0);
    return { x, z, yaw: n.yaw };
  }
  things(v, day) {
    const date = Math.floor(day),
      t = day - date;
    if (date % YEAR !== cutting(v) || t < CUT[0] - 0.02 || t > CUT[1] + 0.03) return [];
    const l = this.hives(v);
    if (!l.length) return [];
    const n = l[date % l.length],
      at = this.#table(n),
      y = v.ground(at.x, at.z);
    if (t > CUT[0] && t < CUT[1]) this.g.bees.care.pot = { x: n.x, y: n.y + 0.35, z: n.z, till: day + 0.004 };
    return [
      {
        id: 'honey ' + v.h.id,
        sig: String(date),
        make: () => {
          const b = new Mason(0.4),
            o = put(b, 0, 0, 0),
            no = { solid: false };
          // a stump with a wide bowl on it, combs in the bowl, and the lid of straw beside it
          drum(o, [0, -0.1, 0], [0, 0.5, 0], 0.22, { mat: WOOD, seed: 0.4 }, 9);
          drum(o, [0, 0.5, 0], [0, 0.62, 0], 0.24, { mat: DAUB, ...no, seed: 0.35, thin: 1.25 }, 11);
          for (let i = 0; i < 4; i++) o.block(-0.1 + 0.065 * i, 0.58, 0.03 * (i % 2), 0.035, 0.13, 0.2, { mat: STRAW, ...no, seed: 0.75, yaw: 0.1 * i }); // prettier-ignore
          THINGS.smoker.build(put(b, 0.5, 0.1, 0.2));
          return { at: { x: at.x, y, z: at.z, yaw: at.yaw }, b, reach: 3 };
        },
      },
    ];
  }
  hands() {
    return [];
  }
}
