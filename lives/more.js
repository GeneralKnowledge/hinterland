// What goes on from dealings.js, hung on every Lives there is once this file has been read: things that anything fitting can fill (slots.js), one small thing
// that leads to another (ripples.js), and somebody young who is not at home (missing.js), what a family hands on (houses.js), who courts whom (suitors.js), what
// several mean to do together (plots.js), who comes from a far land (afar.js), whose a
// thing once was (keepsakes.js), mice, cats and whoever begs for one (pests.js), and a great house that owns the land (lords.js). Each lives only where it was begun, so a world from before goes on
// as it was until `begin` is asked for. These need days.js read first, which is why days.js does not name them itself.
import { MORE } from './days.js';
import { Slots } from './slots.js';
import { Ripples } from './ripples.js';
import { Missing } from './missing.js';
import { Houses } from './houses.js';
import { Suitors } from './suitors.js';
import { Plots } from './plots.js';
import { Afar } from './afar.js';
import { Keepsakes } from './keepsakes.js';
import { Pests } from './pests.js';
import { Lords } from './lords.js';

MORE.push(L => {
  L.missing = new Missing(L, L.dealings);
  L.slots = new Slots(L, L.dealings);
  L.ripples = new Ripples(L, L.dealings, L.slots);
  L.houses = new Houses(L);
  L.suitors = new Suitors(L);
  L.plots = new Plots(L);
  L.afar = new Afar(L);
  L.keepsakes = new Keepsakes(L, L.dealings);
  L.pests = new Pests(L);
  L.lords = new Lords(L);
});
// All of it, where there is none yet. often: how often something of it begins. 1 is as the trials were, and that is a village where something is
// always the matter; OFTEN leaves most days ordinary. ties: without the last three, to see what they are good for. past: the world has
// only just begun (afar.js).
export const OFTEN = 0.3;
export function begin(L, { often = OFTEN, ties = true, past = false } = {}) {
  if (!L.missing.r) L.missing.begin({ often });
  if (!L.slots.r) L.slots.begin({ often });
  if (!L.ripples.r) L.ripples.begin({ often });
  if (!L.pests.r) L.pests.begin();
  if (!L.lords.r) L.lords.begin(); // and nothing comes of it until somebody says whose the land is
  if (!ties) return;
  if (!L.houses.r) L.houses.begin();
  if (!L.suitors.r) L.suitors.begin();
  if (!L.plots.r) L.plots.begin();
  if (!L.afar.r) L.afar.begin({ past });
  if (!L.keepsakes.r) L.keepsakes.begin();
}
