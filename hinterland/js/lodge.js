// About one hunter in four has lived long enough in one place, or has done well enough, for more than a hut: a longer house with a wing at the back,
// several rooms, and a porch somebody carved in the evenings. Drawn like any cabin of any shape (base/shaped.js), so the traveller could build the same.
//   lodge(k)      its plan, in the hut's own frame with the front at z = -2.05, or null: the same for the same k
//   LODGE         what hunter() in base/cabins.js needs of it to put its yard round it
import { hash } from 'base/random.js';
import { draw, hearthAt, hearthFor, inner } from 'base/shaped.js';

const known = new Map(),
  FRONT = -2.05;
export function lodge(k) {
  if (known.has(k)) return known.get(k);
  const h = n => hash(k, n, 1711);
  let plan = null;
  if (h(1) < 0.27) {
    const L = 7.6 + 1.3 * h(2),
      x = L / 2,
      z = FRONT + 4.3 + 0.6 * h(3),
      w = 3.5 + 0.7 * h(4),
      off = n => 0.3 * (h(n) - 0.5),
      wing = h(5) < 0.7,
      pts = wing
        ? [[-x, FRONT], [x, FRONT], [x + off(10), z], [w - x, z + off(11)], [w - x + off(12), z + 3 + h(6)], [-x + off(13), z + 3.1 + h(6)]]
        : [[-x, FRONT], [x, FRONT], [x + off(10), z + 0.5], [-x + off(13), z + 0.6 + off(11)]]; // prettier-ignore
    plan = {
      pts,
      trees: pts.map(() => 0),
      door: { i: 0, t: L * 0.3 },
      floor: 'boards',
      roof: h(7) < 0.45 ? 'grass' : 'straw',
      ends: h(8) < 0.75 ? 'gable' : 'slope',
    };
    if (h(9) < 0.7) plan.fine = 1;
    plan.hearth = hearthFor(plan);
    plan.inner = inner(plan, k);
  }
  known.set(k, plan);
  return plan;
}
// It has stood for a while: some of its straw is thin, but not so that it leaks.
export const LODGE = (plan, k, g) => ({
  L: plan.pts[1][0] - plan.pts[0][0],
  back: Math.max(...plan.pts.map(p => p[1])),
  pipe: (e => e && [...e.at(-0.1), e.top].map((_, i, l) => l[[0, 2, 1][i]]))(hearthAt(plan, g)),
  draw: b => draw(b, 1, { x: k, z: k * 0.37, plan, done: 1, worn: 0.1 * hash(k, 14, 1711) }, g).green,
});
