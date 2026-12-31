// What somebody who fights with a weapon sees, how soon, and what they make of it: brawl.js does it. Nothing here is luck. Whoever has learnt it reads a blow sooner,
// is out of breath later, and knows what they are good for and what the other one is: a shield is there to wait behind, somebody without armour is quicker than somebody
// in plate and stays out of their way until they have swung and missed, and nobody who knows anything strikes at a raised guard while they can wait for a hole in it
// (Reuben, 30 December 2026).
import { WEAR } from './crowd.js';

const { min, max } = Math;
// How much of their quickness goes into what they wear, 0 to about 0.4.
export const burden = wear =>
  (wear & WEAR.plates ? 0.2 : 0) + (wear & WEAR.helmet ? 0.03 : 0) + (wear & WEAR.tall ? 0.13 : wear & WEAR.shield ? 0.05 : 0); // prettier-ignore
// How much of what somebody can do is left at so much breath (1 all of it, 0 none).
export const fresh = wind => 0.45 + 0.55 * min(1, max(0, wind) * 2.4);
// What a blow of that weight costs, and what comes back each second to whoever does nothing much.
export const costs = (weight, load) => 0.055 * (0.6 + 0.5 * weight) * (1 + 2.2 * load);
export const comes = load => 0.05 * (1 - load);

// How long after a blow has begun something can be in its way. secs: how long the blow takes; hard: 0 to 1, how little it gives away; skill: of whoever sees it, with
// their breath and their head taken into account. A shield is nearly there already; a hurt arm (sore, 0 to 1) is slow to come up.
export const notices = (secs, hard, skill, { board = false, sore = 0 } = {}) =>
  secs * (0.12 + 0.42 * max(0, min(1, hard))) + 0.17 + 0.34 * (1 - skill) + (board ? 0.03 : 0.1) + 0.5 * sore;

// How they mean to go about it, for the next few seconds. me and foe: { skill, load, legs: 0 to 1 how good, wind, board: a shield, far: how far they reach, iron: they wear plates,
// heavy: what they swing }; mood: 0 to 1, their own way when neither has the better of it.
//   'wild'     at them, whatever they do
//   'breathes' keep away until there is some breath again
//   'circles'  round them, just out of reach; in when they have missed, out again
//   'waits'    let them come, and answer
//   'presses'  no peace for them
export function means(me, foe, mood = 0.5) {
  if (me.skill < 0.3) return 'wild';
  const quick = l => (1 - 1.6 * l.load) * l.legs * (0.6 + 0.4 * fresh(l.wind)),
    faster = quick(me) / max(0.2, quick(foe));
  if (me.wind < 0.22 && foe.wind > me.wind + 0.08 && faster > 0.8) return 'breathes';
  if (foe.wind < 0.3 && me.wind > foe.wind + 0.15) return 'presses';
  if (faster > 1.18 && (foe.iron || foe.heavy || foe.board)) return 'circles';
  if (me.board && !foe.board) return mood < 0.75 ? 'waits' : 'presses';
  if (faster < 0.8) return me.board || mood < 0.5 ? 'waits' : 'presses'; // running after them only costs breath
  if (foe.skill > me.skill + 0.25) return 'waits';
  return mood < 0.45 ? 'waits' : 'presses';
}
// How far from them that is, more than where their own blow reaches; how fast they go round; and how long they hold out before they strike anyhow.
export const WAYS = {
  wild: { off: 0, round: 0.75, holds: 0 },
  breathes: { off: 1.7, round: 1.2, holds: 9 },
  circles: { off: 0.75, round: 1.9, holds: 4.5 },
  waits: { off: 0.25, round: 0.6, holds: 2.6 },
  presses: { off: 0, round: 0.75, holds: 0.5 },
};
