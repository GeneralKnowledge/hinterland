// Things that are set and left, and what is in them when somebody comes back: a noose on a rabbit run, a box with a gate that drops, a woven basket
// that fish swim into and not out of, a fence of stakes across a brook that leads them to one. Only rules and plain data, no picture. Nobody has to be
// there: twice a day, at dusk and at first light, something may have happened, and the same trap in the same place always has the same luck.
//   const t = { kind, x, z, from: day }; settle(t, day, game)     from then on t.stage says how it stands, and t.got what is in it
//   t.upto: how far it has been lived through (whatever else is built has a `seen` of its own in the ledger)
//   game: { rabbits: how full the burrows near by are, 0..1, or fish: { kind: share of what the water could feed }, take(what) }
import { hash } from './random.js';

// chance: that something goes in, each dusk and each dawn, where there is as much as there can be. fox: that a fox has what hangs there, each time after
// that. trips: that something else has knocked it over. holds: how many fit in. keeps: for how many days what is in it can be eaten.
export const TRAPS = {
  snare: { name: 'a snare', game: 'rabbit', chance: 0.55, fox: 0.22, trips: 0.05, holds: 1, keeps: 3 },
  box: { name: 'a box trap', game: 'rabbit', chance: 0.34, fox: 0, trips: 0.03, holds: 1, keeps: 5 },
  creel: { name: 'a fish trap', game: 'fish', chance: 0.2, fox: 0.03, trips: 0, holds: 7, keeps: 9 },
  weir: { name: 'a fish weir', game: 'fish', chance: 0.34, fox: 0.08, trips: 0.01, holds: 14, keeps: 9 },
};
export const MOST = 14, // rabbits in one lot of burrows
  BREEDS = 0.045; // how fast they come back, a day, while there is room
// Which fish go into a basket: those that keep near the bottom and the bank, and few of the big ones.
const LIKES = { roach: 1, perch: 0.8, trout: 0.35, pike: 0.05 };

// The number of dusks and dawns up to that moment. A day begins with first light.
export const half = day => Math.floor(day * 2 + 1e-9);
const luck = (t, n, q) => hash(Math.round(t.x * 3) + n * 61, Math.round(t.z * 3) - n * 17, 1700 + q);

export const count = got => Object.values(got ?? {}).reduce((a, n) => a + n, 0);
export function settle(t, day, game) {
  const K = TRAPS[t.kind],
    now = half(day);
  t.stage ??= 'set';
  t.got ??= {};
  t.upto ??= half(t.from ?? day);
  // what happened longer ago than anything keeps makes no difference any more, but it has to be lived through once
  t.upto = Math.max(t.upto, now - 80);
  while (t.upto < now) {
    const n = ++t.upto;
    if (count(t.got)) {
      if (luck(t, n, 1) < K.fox) {
        Object.assign(t, { stage: 'robbed', got: {}, since: n / 2 });
        continue;
      }
      if (n / 2 - t.since >= K.keeps) {
        Object.assign(t, { stage: 'spoilt', got: {}, since: n / 2 });
        continue;
      }
    }
    if (t.stage !== 'set' && !(K.holds > 1 && t.stage === 'caught')) continue;
    if (luck(t, n, 2) < K.trips) {
      Object.assign(t, { stage: 'sprung', got: {}, since: n / 2 });
      continue;
    }
    if (K.game === 'rabbit') {
      if (luck(t, n, 3) < K.chance * game.rabbits) {
        Object.assign(t, { stage: 'caught', got: { rabbit: 1 }, since: n / 2 });
        game.take?.('rabbit');
      }
    } else
      for (const [i, k] of Object.keys(LIKES).entries())
        for (let q = 0; q < 3 && count(t.got) < K.holds; q++)
          if (luck(t, n, 4 + i * 3 + q) < K.chance * LIKES[k] * (game.fish[k] ?? 0)) {
            if (t.stage !== 'caught') Object.assign(t, { stage: 'caught', since: n / 2 });
            t.got[k] = (t.got[k] ?? 0) + 1;
            game.take?.(k);
          }
  }
  return t;
}
// Somebody has emptied it and set it again.
export function reset(t, day) {
  return Object.assign(t, { stage: 'set', got: {}, from: day, upto: half(day), since: undefined });
}

// ---- rabbits in their burrows: how many there are after so many days, when there were n
export function breed(n, days, most = MOST) {
  if (n >= most) return most;
  // a last pair, or a stranger who finds the holes empty
  const a = Math.max(n, 0.6);
  return most / (1 + ((most - a) / a) * Math.exp(-BREEDS * days));
}
