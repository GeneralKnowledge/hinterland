// What can be owned: weapons (base/arms.js says what they do), armour and clothes; what they cost, and who sells what.
import { ARMS, SWORD, AXE, DAGGER, SPEAR, LONG, MACE, BOW, CROSSBOW, DARTS, SHEAF } from 'base/arms.js';
import { WEAR } from 'base/crowd.js';

// Kept in saves by these names (st.dress says what is worn, st.closet what is owned). soft: how much of a blow gets through. hush: how much softer one treads.
export const CLOTHES = {
  cloak: {
    red: { name: 'the red-brown cloak', dye: null }, // the one everybody starts in
    green: { name: 'a green cloak', dye: [0.07, 0.115, 0.05], cost: 8 },
    blue: { name: 'a blue cloak', dye: [0.055, 0.075, 0.125], cost: 10 },
    black: { name: 'a black cloak', dye: [0.028, 0.027, 0.03], cost: 12 },
    wool: { name: 'an undyed wool cloak', dye: [0.3, 0.27, 0.215], cost: 6 },
    yellow: { name: 'a yellow cloak', dye: [0.34, 0.215, 0.05], cost: 9 },
    none: { name: 'no cloak' },
  },
  tunic: {
    linen: { name: 'the linen tunic', dye: [0.36, 0.285, 0.2] },
    green: { name: 'a green tunic', dye: [0.1, 0.15, 0.065], cost: 5 },
    blue: { name: 'a blue tunic', dye: [0.085, 0.11, 0.155], cost: 6 },
    russet: { name: 'a russet tunic', dye: [0.24, 0.095, 0.05], cost: 5 },
    leather: { name: 'a leather jerkin', dye: [0.3, 0.24, 0.17], over: 'leather', soft: 0.82, cost: 16 },
    soft: {
      name: 'the soft dark leathers',
      dye: [0.05, 0.042, 0.036],
      over: 'leather',
      soft: 0.9,
      hush: 0.1,
    },
  },
  head: {
    hood: { name: 'your hood up' },
    bare: { name: 'your head bare' },
    straw: { name: 'a straw hat', cost: 2 },
  },
};
const COST = {
  [SWORD]: 20,
  [DAGGER]: 7,
  [SPEAR]: 10,
  [LONG]: 36,
  [MACE]: 17,
  [BOW]: 16,
  [CROSSBOW]: 32,
  [DARTS]: 9,
};

// ---- having things
// A weapon is owned from now on, and in the hand. n: how many throwing spears.
export function arm(st, i, n = SHEAF) {
  if (!st.arms.includes(i)) st.arms.push(i);
  st.sword = i;
  if (i === DARTS) st.darts = Math.min(SHEAF, (st.darts ?? 0) + n);
}
export function disarm(st, i) {
  st.arms = st.arms.filter(k => k !== i);
  if (i === DARTS) st.darts = 0;
  if (i === SWORD) st.blade = null; // a sword with a name does not come back with the next one
  if (st.sword === i) st.sword = st.arms.includes(AXE) ? AXE : (st.arms[0] ?? 0);
}
// Clothes are owned from now on, and worn. what: 'cloak', 'tunic' or 'head'.
export function dress(st, what, id) {
  if (!st.closet[what].includes(id)) st.closet[what].push(id);
  st.dress[what] = id;
  st.soft = CLOTHES.tunic[st.dress.tunic].soft ?? 1;
}
// Armour is gone for good, worn or not.
export function strip(st, bit) {
  st.wear &= ~bit;
  st.spare &= ~bit;
  if (bit & WEAR.plates) st.coat = null;
}
// Into the pack, and on again.
export function doff(st, bit) {
  st.spare |= st.wear & bit;
  st.wear &= ~bit;
}
export function don(st, bit) {
  st.wear |= st.spare & bit;
  st.spare &= ~bit;
}
export const owns = (st, bit) => !!((st.wear | st.spare) & bit);
// How the figure is to be dressed (Traveller.dress). crown: which one they rule in, if they do; it needs a bare head.
export function looks(st, crown = null) {
  const cloak = CLOTHES.cloak[st.dress.cloak],
    tunic = CLOTHES.tunic[st.dress.tunic];
  return {
    cloth: cloak.dye ?? undefined,
    cloak: st.dress.cloak !== 'none' || st.cult,
    tunic: tunic.dye,
    head:
      st.wear & WEAR.helmet && !st.cult
        ? 'helmet'
        : st.cult
          ? 'hood'
          : crown !== null && st.dress.head === 'bare'
            ? 'crown' + crown
            : st.dress.head,
    body: st.wear & WEAR.plates ? (st.coat ? 'mail' : 'plates') : (tunic.over ?? null),
  };
}
// The cloak nearest to a colour: for one that is taken from somebody.
export function cloakLike(c) {
  let best = 'wool',
    least = 9;
  for (const [id, { dye }] of Object.entries(CLOTHES.cloak)) {
    if (!dye) continue;
    const tint = v => v.map(e => e / Math.hypot(...v)),
      [a, b] = [tint(dye), tint([c.r + 1e-3, c.g + 1e-3, c.b + 1e-3])],
      d =
        Math.hypot(...a.map((e, i) => e - b[i])) +
        0.4 * Math.abs(Math.hypot(...dye) - Math.hypot(c.r, c.g, c.b));
    if (d < least) {
      least = d;
      best = id;
    }
  }
  return best;
}

// ---- buying: [{ name, cost, has(st), give(st), what it is good for }]
const weapon = (i, small) => ({
    i,
    name: ARMS[i].name,
    cost: COST[i],
    small,
    has: st => st.arms.includes(i),
    give: st => arm(st, i),
  }),
  cloth = (what, id, small) => ({
    icon: what === 'head' ? 'hat' : what,
    name: CLOTHES[what][id].name,
    cost: CLOTHES[what][id].cost,
    small,
    has: st => st.closet[what].includes(id),
    give: st => dress(st, what, id),
  }),
  SHIELD = {
    icon: 'shield',
    name: 'a shield',
    cost: 12,
    small: 'Stops nearly everything that comes from in front. For use beside a one-handed weapon.',
    has: st => !!st.shield,
    give: st => (st.shield = 1),
  },
  HELMET = {
    icon: 'helmet',
    name: 'a helmet',
    cost: 14,
    small: 'A quarter off every blow.',
    has: st => owns(st, WEAR.helmet),
    give: st => (st.wear |= WEAR.helmet),
  },
  PLATES = {
    icon: 'plates',
    name: 'plate armour',
    cost: 42,
    small: 'Half off every blow.',
    has: st => owns(st, WEAR.plates),
    give: st => (st.wear |= WEAR.plates),
  };
const TENT = {
  icon: 'tent',
  name: 'a tent',
  cost: 9,
  small: 'Canvas, two poles and a rope. Pitch it anywhere that is level.',
  has: st => !!st.tent,
  give: st => (st.tent = 1),
};
const W = {
  sword: weapon(SWORD, 'Quick enough, and goes with a shield.'),
  dagger: weapon(DAGGER, 'Short and very fast. From behind it hits three times as hard.'),
  spear: weapon(SPEAR, 'Keeps people at a distance.'),
  long: weapon(LONG, 'Slow and heavy, in both hands. A wide swing catches everybody in front of you.'),
  mace: weapon(MACE, 'Armour is no help against it.'),
  bow: weapon(BOW, 'Hold to draw, let go to shoot. For deer too. Arrows never run out.'),
  crossbow: weapon(CROSSBOW, 'Hits harder than anything else, and takes its time over the next one.'),
};
W.darts = {
  ...weapon(
    DARTS,
    'Three of them, and they can be picked up again. One that sticks in a shield drags it down.',
  ),
  name: 'three throwing spears',
  has: st => st.arms.includes(DARTS) && st.darts >= SHEAF,
};
export const SHOPS = {
  smith: { title: 'The smith', stock: [W.sword, W.dagger, W.mace, W.long, SHIELD, HELMET, PLATES] },
  bowyer: {
    title: 'The bowyer',
    stock: [
      W.bow,
      W.crossbow,
      W.spear,
      W.darts,
      W.dagger,
      cloth('tunic', 'leather', 'Takes some of the sting out of a blow.'),
    ],
  },
  weaver: {
    title: 'The weaver',
    stock: [
      ...['wool', 'green', 'yellow', 'blue', 'black'].map(id => cloth('cloak', id)),
      ...['green', 'russet', 'blue'].map(id => cloth('tunic', id)),
      cloth('tunic', 'leather', 'Takes some of the sting out of a blow.'),
      cloth('head', 'straw'),
      TENT,
    ],
  },
  cart: {
    title: 'What is on the cart',
    stock: [
      W.dagger,
      W.spear,
      W.bow,
      SHIELD,
      cloth('cloak', 'wool'),
      cloth('cloak', 'green'),
      cloth('head', 'straw'),
      TENT,
    ],
  },
};
// What each thing in the smith's shop is called on the smith's shelf (base/workshops.js).
export const SHELF = new Map(
  Object.entries({ ...W, shield: SHIELD, helmet: HELMET, plates: PLATES }).map(([k, o]) => [o, k]),
);
// What a trader gives for a weapon.
export const worth = i => Math.floor((COST[i] ?? 0) / 2);
