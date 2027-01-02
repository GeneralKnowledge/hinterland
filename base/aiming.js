// How somebody who fights decides what to do with what is in their hand. They have learnt some of it (skill, 0 to 1): the more, the more possibilities they see
// before they begin, what is really in the way of each, and what it would do to that part under what is worn there. Whoever knows nothing has a blow of
// their own that they do again and again, wound up far and easy to see coming. Nothing is a list of moves: each is a line through a spot (swing.js).

import { swing, ways, placed, own, kindOf } from './swing.js';
import { hash } from './random.js';

const { PI, min, max } = Math,
  between = (a, b) => a + (b - a) * Math.random(),
  // how much it is worth to them, and how high it is on somebody 1.8 m tall when there is no body to look at
  SPOTS = { head: [1, 1.62], neck: [1.1, 1.5], chest: [1, 1.25], belly: [0.95, 1], arm: [0.7, 1.15], leg: [0.75, 0.5] },
  ODDS = [['chest', 0.4], ['head', 0.22], ['arm', 0.12], ['leg', 0.16], ['belly', 0.1]]; // prettier-ignore
// The ways an edge can go, for somebody who knows: down, down across either way, flat either way, and up again. What is heavy only comes from above or from the side.
const WAYS = [1.5, 1.25, 1.75, 1, 0, 0.75, 0.25].map(v => v * PI),
  HEAVY = WAYS.slice(0, 5);
const pick = l => {
  let k = Math.random();
  for (const [v, n] of l) if ((k -= n) < 0) return v;
  return l[0][0];
};
// me: { x, y, z, tall, yaw, id, skill }; arm: { long, both, weight, blunt } and pierces: only the point is any good; can: whether the point is any use too.
// foe: { x, y, z, yaw, tall, solid (or null), low: they lie there }. worth(part, thrust): how much a blow that lands there does.
// over: from behind a tall shield, over its edge. last: the kind they did last time. Gives { swing, spot: where that is, seen from where the foe stands }.
export function choose(me, arm, foe, { worth, over = false, last = -1 }) {
  const { skill } = me,
    fixed = hash(me.id, 11, 977),
    knows = skill > 0.3,
    n = foe.solid && knows ? 1 + Math.round(8 * skill) : 1,
    // the hand does not go exactly where the eye does
    err = 0.03 + 0.2 * (1 - skill);
  let best = null;
  for (let i = 0; i < n; i++) {
    const part = foe.low ? 'chest' : over ? pick([['neck', 0.35], ['head', 0.35], ['chest', 0.3]]) : knows ? pick(ODDS) : fixed < 0.5 ? 'head' : 'chest', // prettier-ignore
      cap = foe.solid && pickCap(foe.solid, part),
      at = cap ?? [foe.x, foe.y + SPOTS[part][1] * (foe.tall ?? 1), foe.z],
      near = own(at, me, me.yaw).map((v, i) => v + (i < 2 ? between(-err, err) : 0)),
      thrust = !!arm.pierces || (!!arm.point && !arm.both && Math.random() < (knows ? 0.26 : 0.12)),
      list = arm.heavy ? HEAVY : WAYS,
      way = foe.low
        ? 1.5 * PI
        : knows
          ? list[Math.floor(Math.random() * list.length)] + between(-0.25, 0.25)
          : list[Math.floor(fixed * 2.99)] + between(-0.12, 0.12);
    // nobody cuts upwards at a head from below, or down on a leg that is behind a knee's height of shield
    const hard = knows ? between(0.3, 0.55) + 0.35 * Math.random() * (arm.heavy ? 1.2 : 1) : between(0.75, 1),
      s = swing({
        at: near,
        way,
        thrust,
        long: arm.long,
        both: !!arm.both,
        keeps: over || arm.keeps,
        hard: min(1, hard),
        lands: (arm.heavy ? 0.62 : 0.5) + 0.13 * hard + 0.12 * (1 - skill),
      }),
      spot = [at[0] - foe.x, at[1] - foe.y, at[2] - foe.z];
    if (n === 1) return { swing: s, spot, part };
    const w = ways(s, 7),
      hit = foe.solid.blow(placed(w.ways, me, me.yaw), 0.03, w.at);
    let v = !hit ? 0 : hit.part === 'shield' || hit.part === 'blade' ? 0.12 : worth(hit.part, thrust) * (0.35 + 0.65 * (hit.square ?? 1)); // prettier-ignore
    v *= 1 + between(-0.7, 0.7) * (1.1 - skill);
    if (kindOf(s) === last) v *= 0.75;
    if (!best || v > best.v) best = { swing: s, spot, part, v };
  }
  return best;
}
function pickCap(solid, part) {
  const l = solid.caps.filter(c => c.part === (part === 'neck' ? 'head' : part));
  if (!l.length) return null;
  const c = l[Math.floor(Math.random() * l.length)],
    k = part === 'neck' ? 0 : between(0.2, 0.8);
  return [0, 1, 2].map(i => c.a[i] + (c.b[i] - c.a[i]) * k);
}
// While it is being wound up they follow with it whoever moves; those who know more, better. k: how much of the difference in this step.
export function follow({ swing: s, spot }, me, foe, k) {
  const to = own([foe.x + spot[0], foe.y + spot[1], foe.z + spot[2]], me, me.yaw);
  for (let i = 0; i < 3; i++) s.at[i] += (to[i] - s.at[i]) * k;
  // nobody strikes at what is behind them or far to the side
  s.at[2] = min(s.at[2], -0.35);
  s.at[0] = max(-0.9, min(0.9, s.at[0]));
}
export const meets = (s, me, solid) => {
  const w = ways(s);
  return solid.blow(placed(w.ways, me, me.yaw), 0.03, w.at);
};
