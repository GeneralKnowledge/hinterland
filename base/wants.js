// What a body wants: food, sleep and warmth. How they run down, what they do to somebody who goes without, and how good a night was. Gentle on purpose: one
// missed meal is nothing, nothing here kills, and a game says it in words, never with a bar. Plain data on whoever has it:
//   w = { full, rest, chill, wet }    full, rest: 1 eaten and slept well, 0 not for a long time; chill: 0 warm, 1 frozen; wet: 0 dry, 1 soaked
// Time is in days. Nothing here draws or knows a game.
import { smooth } from './random.js';

const { exp, max, min } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  FOOD = 2.6, // days from a full belly to an empty one
  SLEEP = 2.3, // days awake until somebody falls asleep standing
  LEFT = 0.25; // as far down as it goes while somebody is out of it: whoever carried them off gave them something
export const well = () => ({ full: 0.9, rest: 1, chill: 0, wet: 0 });

// What of it can be felt, each from 0 to 1. One day without is nothing yet.
export const hungry = w => smooth(0.46, 0, w.full),
  tired = w => smooth(0.42, 0, w.rest),
  cold = w => smooth(0.38, 0.95, w.chill);

// Some time goes by. asleep: one wants half as much then. rests: sitting down for a while, which is not a bed but helps.
export function goes(w, days, { asleep = false, rests = false } = {}) {
  w.full = max(0, w.full - (days / FOOD) * (asleep ? 0.5 : 1));
  w.rest = asleep
    ? w.rest
    : rests
      ? min(max(w.rest, 0.8), w.rest + days * 1.6)
      : max(0, w.rest - days / SLEEP);
}
// Time has gone by that nobody can account for: beaten and left lying, locked up, rowed across.
export function skips(w, days) {
  const was = w.full;
  goes(w, min(days, 3));
  w.full = max(w.full, min(was, LEFT));
  w.rest = max(w.rest, 0.5);
  w.chill = min(w.chill, 0.3);
  w.wet = 0;
}
export const eats = (w, n) => (w.full = min(1, w.full + n));

// How cold a place wants to make somebody, 0 to 1. warm: as in breath.js, 0 a frosty night, 1 a hot noon; snow: 0..1 falling or lying; go: 0..1 how fast they
// move; roof: 0 under the sky, 1 in a room others keep warm; leaks: 0..1 of that roof; fire: one is burning beside them.
export function bites(w, { warm = 0.5, snow = 0, go = 0, roof = 0, leaks = 0, fire = false }) {
  const out = smooth(0.34, 0.02, warm) + 0.3 * snow - 0.25 * go,
    kept = roof * (1 - 0.6 * leaks);
  return clamp((max(0, out) * (1 - kept) + 0.45 * w.wet) * (fire ? 0.1 : 1), 0, 1);
}
// days of it. rain: 0..1 that reaches them; wades: they stand in water.
export function weathers(w, days, { rain = 0, wades = false, ...how }) {
  if (wades) w.wet = max(w.wet, 0.8);
  w.wet = rain > 0.05 ? min(1, w.wet + (days * rain) / 0.06) : w.wet * exp(-days / (how.fire ? 0.015 : how.roof > 0.5 ? 0.05 : 0.12)); // prettier-ignore
  const to = bites(w, how);
  w.chill += (to - w.chill) * (1 - exp(-days / (to > w.chill ? 0.09 : how.fire ? 0.012 : 0.05)));
}

// ------------------------------------------------------------------ what it does
// Running on an empty belly: puff goes from 1 to 0 in half a minute of it, and comes back at a walk. Gives how fast the legs still are, for running and for walking.
export function legs(w, puff) {
  return { jog: 1 - 0.28 * hungry(w) * (1 - puff) - 0.1 * cold(w), walk: 1 - 0.07 * cold(w) };
}
export const puffs = (w, puff, dt, runs) =>
  clamp(puff + (runs ? (-dt / 28) * (hungry(w) > 0 ? 1 : 0) : dt / 20), 0, 1);
// How well wounds close, and how long an arm takes for a blow.
export const mends = w => 1 - 0.55 * cold(w) - 0.25 * hungry(w),
  arms = w => 1 + 0.22 * tired(w) + 0.08 * cold(w);

// ------------------------------------------------------------------ a night
// bed: how good what one lies on is, 0 to 1; the rest as for bites(), for where they lie. Changes w, and gives { rest: 0..1 how much good it did, why: what was wrong
// with it most, 'cold', 'wet', 'hungry', 'bed' or null }.
export function night(w, days, bed, how) {
  const ill = bites({ ...w, wet: w.wet * 0.5 }, { ...how, go: 0 }),
    wet = (how.rain ?? 0) * (1 - (how.roof ?? 0) * (1 - (how.leaks ?? 0))),
    off = { cold: 0.45 * smooth(0.2, 0.9, ill), wet: 0.3 * wet, hungry: 0.2 * hungry(w), bed: 0.8 * (1 - bed) }, // prettier-ignore
    why = Object.keys(off).reduce((a, b) => (off[b] > off[a] ? b : a)),
    rest = clamp(1 - off.cold - off.wet - off.hungry - 0.5 * off.bed, 0.3, 1);
  goes(w, days, { asleep: true });
  w.rest = max(w.rest, rest);
  w.chill = ill * 0.9;
  w.wet = wet > 0.2 ? 0.5 * wet : 0;
  return { rest, why: off[why] > 0.1 ? why : null };
}
// Does somebody with this much care for others, this hungry themselves, ask in a stranger who is in this much need? liked: -1 to 1.
export const asksIn = ({ care, hungry }, need, liked = 0) =>
  care + 0.35 * need + 0.4 * liked - 0.8 * hungry > 0.72;
