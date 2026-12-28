// The year as growing things show it, from the time of year alone (u: 0..1 from the first of spring; season.js has the same u).
//   foliage(u, uYear.value) sets the one uniform that leaves, grass and the far woods are drawn by. Left at 0 it is always summer.
// uYear: x how far leaves have turned, y how many have come down (their twigs stay), z how pale grass and reeds are, w how fresh everything is.
// high(u): how much still water stands above its usual level in a marsh, in metres: full after winter, low when summer ends.
import { smooth } from './random.js';

const round = u => u - Math.floor(u);
export function foliage(u, to = {}) {
  u = round(u);
  to.x = smooth(0.49, 0.66, u) * (1 - smooth(0.86, 0.94, u));
  to.y = 1.01 * smooth(0.55, 0.78, u) * (1 - smooth(0.94, 1, u)); // buds open in the last days of winter, so that spring begins green
  to.z =
    u < 0.12 ? 0.75 * (1 - smooth(0, 0.12, u)) : 0.35 * smooth(0.36, 0.5, u) + 0.4 * smooth(0.55, 0.78, u);
  to.w = u < 0.5 ? 1 - smooth(0.1, 0.3, u) : smooth(0.95, 1, u);
  return to;
}
export const high = u => 0.18 * Math.cos((round(u) - 0.02) * 6.28318) - 0.04;
