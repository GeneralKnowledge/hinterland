// What people do for their animals, and with the sheds, barns and pastures of their place: eggs from the henhouse, the pen mucked out and the dung wheeled
// to its heap, hay and water for the cattle, a look at the bees. days.js asks morning() and evening() once a day and idle() of the old; they are written
// like the days there. The pastures belong to all of a hamlet, so the houses take turns, a day each. Where everything stands is spots.js, and which of it
// a family has is farmyard.js. The cattle keep their own hours in the pasture (they lie by its shed at night), and nobody has to drive them.
import { has } from './farmyard.js';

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
  for (const c of turns(P, s)) if (s.t < 0.6) yield* water(P, s, c);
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
