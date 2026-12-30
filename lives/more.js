// What goes on from dealings.js, hung on every Lives there is once this file has been read: things that anything fitting can fill (slots.js), one small thing
// that leads to another (ripples.js), and somebody young who is not at home (missing.js). Each lives only where it was begun, so a world from before goes on
// as it was until `begin` is asked for. These three need days.js read first, which is why days.js does not name them itself.
import { MORE } from './days.js';
import { Slots } from './slots.js';
import { Ripples } from './ripples.js';
import { Missing } from './missing.js';

MORE.push(L => {
  L.missing = new Missing(L, L.dealings);
  L.slots = new Slots(L, L.dealings);
  L.ripples = new Ripples(L, L.dealings, L.slots);
});
// All of it, where there is none yet. often: how often something of it begins. 1 is as the trials were, and that is a village where something is
// always the matter; OFTEN leaves most days ordinary.
export const OFTEN = 0.3;
export function begin(L, { often = OFTEN } = {}) {
  if (!L.missing.r) L.missing.begin({ often });
  if (!L.slots.r) L.slots.begin({ often });
  if (!L.ripples.r) L.ripples.begin({ often });
}
