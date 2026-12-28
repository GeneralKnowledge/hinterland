// What people do for their animals, and with the sheds, barns and pastures of their place: eggs from the henhouse, the pen mucked out and the dung wheeled
// to its heap, hay and water for the cattle, a look at the bees. days.js asks morning() and evening() once a day and idle() of the old; they are written
// like the days there. The pastures belong to all of a hamlet, so the houses take turns, a day each. Where everything stands is spots.js, and which of it
// a family has is farmyard.js. The cattle keep their own hours in the pasture (they lie by its shed at night), and nobody has to drive them.
import { PEN, inside, turn } from '../steading.js';
import { kinds } from '../pens.js';
import { cellAt } from './bounds.js';
import { has } from './farmyard.js';
import { milk } from './dairy.js';
import { way } from './spots.js';

// What this one's house has that they can walk to: the places of spots.js, or null.
export function own(P, s) {
  return (s.own ??= (() => {
    const e = has(P.o, s.h.i, s.h),
      q = s.home;
    return Object.fromEntries(['barn', 'shed', 'coop', 'bees', 'dung'].map(k => [k, e[k] ? q[k] : null])); // prettier-ignore
  })());
}
// The pastures whose turn it is for this house today.
const turns = (P, s) => {
  const homes = P.farms.s.at[P.o.id].homes.filter(h => h.built >= 1);
  return s.k === 0
    ? P.at.closes.filter((c, i) => c.trough && homes[(P.date + i) % homes.length] === s.h)
    : [];
};
function* water(P, s, c) {
  P.to(s, P.at.well, 0.011, { act: 'draw', carry: 'yoke', use: 'well' });
  yield;
  P.to(s, c.trough, 0.008, { act: 'pour', carry: 'yoke' });
  yield;
}
// Whom one milks in the pen of this house: how far from the stool her middle is and how far she stands forward of it, how long it takes, and how.
const YIELDS = {
  cow: { off: 0.72, on: 0.6, long: 0.02, act: 'milk' },
  goat: { off: 0.6, on: 0.26, long: 0.009, act: 'milklow' },
  sheep: { off: 0.6, on: 0.28, long: 0.006, act: 'milklow' },
};
// One after the other is milked, before breakfast and again before dusk, and the milk goes home in the pail. She stands still for it, and the others keep to the
// back of the pen: `beast` says which one is asked and where to (see `asks` in base/farmyard.js).
export function* milking(P, s) {
  const { o, date } = P,
    { h, home } = s;
  if (milk(o, h, date) < 0.8) return;
  const l = kinds(`farm ${o.id}/${h.i} the ${h.line}s`).filter(k => YIELDS[k]),
    [x, z, yaw] = home.milk,
    // in plan: ahead of whoever sits there, and the way she looks
    [ax, az] = [-Math.sin(yaw), -Math.cos(yaw)],
    turned = yaw - Math.PI / 2,
    [bx, bz] = [-Math.sin(turned), -Math.cos(turned)];
  for (const [n, kind] of l.entries()) {
    const Y = YIELDS[kind];
    const beast = { key: `farm ${o.id}/${h.i}`, kind, n, x: x + ax * Y.off + bx * Y.on, z: z + az * Y.off + bz * Y.on, yaw: turned }; // prettier-ignore
    // the next one has to be fetched
    if (n) P.to(s, home.milk, 0.004, { act: 'idle-subtle', carry: 'pail', l: [s.at, s.at], beast });
    // the fence is open on one side only: from behind the house they come round the corner of the pen
    const [u, v] = inside(o, o.plots[h.i], ...s.at),
      round = cellAt(o, ...s.at)?.i === h.i && u > PEN.x - PEN.w / 2 && v > PEN.z ? [turn(o.plots[h.i], PEN.x - PEN.w / 2 - 0.7, PEN.z + PEN.d / 2 + 0.7)] : []; // prettier-ignore
    P.to(s, home.milk, Y.long, {
      act: Y.act,
      seat: 'stool',
      carry: n ? undefined : 'pail',
      l: n
        ? [s.at, s.at]
        : [
            ...(round.length ? [s.at, ...round, home.into[0]] : way(o, s.at, home.into[0])),
            home.into[1],
            [x, z],
          ],
      beast,
    });
    yield;
  }
  P.to(s, home.wash, 0.003, {
    act: 'pick-up',
    carry: 'pail',
    l: [s.at, home.into[1], ...way(o, home.into[0], home.wash)],
  });
  yield;
}
// Grain or scraps thrown down before the door, and the hens come running to it.
export function* hens(P, s) {
  if (!own(P, s).coop) return;
  const [x, z, yaw] = s.home.yard;
  P.to(s, [x, z, yaw], 0.009, { act: 'scatter', carry: 'basket', hens: { key: `farm ${P.o.id}/${s.h.i}`, fowl: true, x: x - 1.1 * Math.sin(yaw), z: z - 1.1 * Math.cos(yaw), r: 0.75 } }); // prettier-ignore
  yield;
}
// Shut in before the fox is about.
export function* shut(P, s) {
  const { coop } = own(P, s);
  if (!coop) return;
  P.to(s, coop, 0.004, { act: 'interact' });
  yield;
}
export function* morning(P, s) {
  const { coop, dung, barn } = own(P, s),
    { at } = P,
    lone = s.grown === 1;
  if (coop && (s.k === 1 || lone)) {
    P.to(s, coop, 0.005, { act: 'pick-up', carry: 'basket' });
    yield;
    P.to(s, s.home.wash, 0.003, { act: 'pick-up', carry: 'basket' });
    yield;
  }
  for (const c of turns(P, s)) {
    // the grass does until the leaves fall, and after that they live on hay
    const hay = P.f > 0.7 || P.f < 0.08 ? (barn ?? at.rick) : null;
    if (hay && c.shed) {
      P.to(s, hay, 0.006, { act: 'pitch', use: barn ? undefined : 'rick' });
      yield;
      P.to(s, c.shed, 0.008, { act: 'pitch', carry: 'sheaf' });
      yield;
    }
    yield* water(P, s, c);
  }
  if (dung && (P.date + s.h.i) % 3 === 0 && (s.k === 2 || (s.grown < 3 && s.k === 0))) {
    P.to(s, s.home.pen, 0.014, { act: 'pitch' });
    yield;
    P.to(s, dung, 0.008, { act: 'pitch', carry: 'barrow' });
    yield;
  }
}
export function* evening(P, s) {
  // not where the pasture is so far off that they would come home after supper: that one has been filled in the morning
  const { well } = P.at,
    walk = c => way(P.o, well, c.trough).reduce((v, q, i, l) => v + (i && Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1])), 0); // prettier-ignore
  for (const c of turns(P, s)) if (s.t + (2 * walk(c)) / 1.25 / P.secs < 0.655) yield* water(P, s, c);
}
// For those who are past the fields. true if there was something.
export function* idle(P, s) {
  const { bees } = own(P, s);
  if (!bees || s.bees || P.f < 0.1 || P.f > 0.6) return false;
  s.bees = true;
  P.to(s, bees, 0.018, { act: 'idle-foldarms' });
  yield;
  return true;
}
