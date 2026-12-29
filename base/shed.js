// What people fight with who have no weapons: whatever stood in the shed. Each is one of the things in held.js, carried under a number of its own next to
// GEAR in crowd.js (8 to 14; higher ones are what is worn), and everything else follows from its entry here:
//   thing   its name in held.js: the handle along +y, the working end towards +y
//   from,to how far it reaches behind and before the leading hand, in metres
//   blow    as ARMED in brawl.js has it: how near they come with it, how heavy a blow is, whether an edge, a point or neither, seconds between blows
//   other   where the second hand may hold it, along it; none for what one hand swings
//   clips   the recorded blows it is swung with
const { max } = Math,
  SLAM = ['two-handed-overhead-slam', 'two-handed-horizontal-swing'],
  POLE = [[-0.6, -0.2], [0.16, 0.5]]; // prettier-ignore
export const SHED = {
  8: { name: 'staff', thing: 'staff', from: -0.78, to: 0.98, blow: { near: 1.65, weight: 0.62, blunt: true, both: true, rest: [0.8, 1.7] }, other: POLE, clips: SLAM },
  9: { name: 'hoe', thing: 'hoe', from: -0.62, to: 0.7, blow: { near: 1.45, weight: 0.72, both: true, heavy: true, dull: true, rest: [1, 2.1] }, other: POLE, clips: SLAM },
  10: { name: 'fork', thing: 'fork', from: -0.7, to: 1.0, blow: { near: 1.75, weight: 0.62, both: true, pierces: true, rest: [0.9, 1.9] }, other: POLE, clips: ['spear-thrust'] },
  11: { name: 'flail', thing: 'flail', from: -0.62, to: 1.1, blow: { near: 1.75, weight: 0.85, blunt: true, both: true, heavy: true, rest: [1.3, 2.4] }, other: POLE, clips: SLAM },
  12: { name: 'club', thing: 'club', from: -0.1, to: 0.62, blow: { near: 1.4, weight: 0.75, blunt: true, rest: [0.8, 1.7] }, clips: ['sword-regular-a', 'sword-regular-b', 'two-handed-overhead-slam'] },
  13: { name: 'rake', thing: 'rake', from: -0.68, to: 0.75, blow: { near: 1.5, weight: 0.5, blunt: true, both: true, rest: [1, 2] }, other: POLE, clips: SLAM },
  14: { name: 'spade', thing: 'spade', from: -0.42, to: 0.86, blow: { near: 1.5, weight: 0.78, both: true, dull: true, rest: [1, 2] }, other: [[-0.4, -0.15], [0.16, 0.45]], clips: SLAM },
}; // prettier-ignore
for (const o of Object.values(SHED)) o.blow.long = max(0, o.to - 0.05);
// What somebody grabs on the way out: mostly a stick or a hoe, seldom nothing at all. u: 0 to 1.
const OFTEN = [[8, 0.28], [9, 0.2], [12, 0.16], [10, 0.12], [13, 0.07], [14, 0.07], [11, 0.05], [-1, 0.05]]; // prettier-ignore
export function grabbed(u) {
  for (const [gear, k] of OFTEN) if ((u -= k) < 0) return gear;
  return OFTEN[0][0];
}
