// What is known about the traveller, and nothing else: where they are, what they carry, what they have done. One plain object, `st`, saved
// as it is. The world keeps its own: see README.md, "Who keeps what".
export const fresh = () => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0.04,
  T: 0.09, // the day, counted from the beginning of this game, with the hour as its fraction
  walked: 0,
  played: 0,
  era: 0, // how many days the world had behind it when this game began
  seed: 1,
  first: false,
  back: 6.5,
  high: 0,
  hp: 1,
  sword: 2, // what is in the hand: 0 nothing, or one of ARMS in base/arms.js
  arms: [2], // which of those are owned
  shield: 0,
  axe: 1,
  wear: 0, // helmet and armour: WEAR in base/crowd.js
  dress: { cloak: 'red', tunic: 'linen', head: 'hood' }, // see wares.js
  closet: { cloak: ['red'], tunic: ['linen'], head: ['hood', 'bare'] },
  soft: 1, // how much of a blow what is worn under the armour lets through
  tent: 1, // whether a tent is on the back, not standing somewhere
  pack: 1, // how the pack looks: 1 with the tent on it, 2 without (craft.js sees to it)
  cult: false,
  fame: {},
  evil: 0,
  cityDead: {},
  kit: {}, // what has been made with a knife, to set or to keep: js/traps.js
  bag: { food: 0, wood: 0, coin: 0, goods: {} }, // goods: { tea: 2, ... }, by the names in base/garden.js and base/needs.js
  herds: {}, // the day of each gazelle or wild goat killed, by oasis or herd: js/watering.js, js/ibex.js
  book: {}, // what base/ledger.js keeps
  life: null, // whose life it is, and how it stands: js/life.js
  task: null,
  blade: null,
  savage: null, // which people of the wild they have become one of, since when, and how those live: js/wild.js
  coat: null,
  night: null, // the day on which it stays night, if it does
  alone: 0, // how long and how far somebody has walked in the old desert
  far: 0,
  seen: {},
  stir: {},
  open: {},
  taken: { ashlar: {}, weald: {} },
  out: false, // carried off or knocked down just now; never saved
});
// How somebody likes to look at things stays when they begin again.
const LIKING = ['first', 'back', 'high'];

// Both of these keep `st` and its lists of what has been taken the same objects, because the lands hold on to them.
function fill(st, o) {
  const { taken } = st;
  Object.assign(st, o, { taken });
  for (const k in taken) {
    for (const i in taken[k]) delete taken[k][i];
    Object.assign(taken[k], o.taken?.[k]);
  }
  return st;
}
export function begin(st, more) {
  const liked = Object.fromEntries(LIKING.map(k => [k, st[k]]));
  return fill(st, { ...fresh(), ...liked, ...more });
}
export function restore(st, saved) {
  const o = fresh();
  for (const k in o) if (saved[k] !== undefined && saved[k] !== null) o[k] = saved[k];
  o.out = false;
  return fill(st, o);
}

// ---- how a game is written down. Whenever that changes: VERSION one up, one more step at the end of STEPS, and a test in tests/state.test.mjs
// that an older game is still taken up. base/keep.js counts the steps through.
export const VERSION = 5;
export const STEPS = [
  // 0, everything before 28 December 2026
  s => {
    if (!s.axe) s.sword = 2; // from before there was anything to hold but the axe
    s.axe = 1;
    if (s.task && !Array.isArray(s.task)) s.task = [{ ...s.task, kind: 'waiting' }]; // there was only one errand once
    s.seed ??= 1;
    return s;
  },
  // 1, when there was nothing to own but one sword
  s => {
    s.arms = s.sword === 1 ? [2, 1] : [2];
    return s;
  },
  // 2, when everybody was nobody in particular
  s => {
    s.life = null;
    return s;
  },
  // 3, when nobody grew anything but corn
  s => {
    s.bag = { food: 0, wood: 0, coin: 0, ...s.bag, goods: s.bag?.goods ?? {} };
    return s;
  },
  // 4, when nobody could go wild
  s => {
    s.savage = null;
    return s;
  },
];
// Can somebody go on from here?
export const sound = s => ['x', 'z', 'T', 'era', 'seed', 'played'].every(k => Number.isFinite(s[k]));
