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
  wants: null, // how long since they ate and slept, how cold and wet they are, and who has taken them in: js/wants.js, rules in base/wants.js
  sores: null, // what a bad blow has left in a leg or an arm, and whether they go on a crutch: js/sores.js
  sword: 2, // what is in the hand: 0 nothing, or one of ARMS in base/arms.js
  arms: [2], // which of those are owned
  shield: 0,
  weak: -1, // until when they are not themselves again after guards had them (beaten.js)
  shots: 0, // how many arrows they have shot, for the hand gets steadier with it (base/fight.js)
  axe: 1,
  wear: 0, // helmet and armour: WEAR in base/crowd.js
  spare: 0, // the same, what is in the pack and not worn
  dress: { cloak: 'red', tunic: 'linen', head: 'hood' }, // see wares.js
  closet: { cloak: ['red'], tunic: ['linen'], head: ['hood', 'bare'] },
  soft: 1, // how much of a blow what is worn under the armour lets through
  tent: 1, // whether a tent is on the back, not standing somewhere
  pack: 1, // what is on the back: 1 a frame with the tent on it, 2 a rolled-up blanket, 0 nothing (craft.js sees to it)
  slung: 1, // and whether there is a satchel at the side
  cult: false,
  fame: {},
  evil: 0,
  kit: {}, // what has been made with a knife, to set or to keep: js/traps.js
  bag: { food: 0, wood: 0, coin: 0, goods: {}, fish: {}, fresh: 0, skins: [], plumes: {} }, // goods: { tea: 2, ... }, by the names in base/garden.js and base/needs.js; fish: js/angling.js; skins, plumes: js/skins.js
  caught: [], // small creatures in jars and folded leaves, as base/cabinet.js has them: js/cabinet.js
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
  heard: [], // what was said on the screen lately, { t, d: the day }, to be read again (pages.js)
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

// ---- how a game is written down. Whenever that changes, or the land does (other towns, other roads): VERSION one up. While the land is still being
// made, older games are not brought up to it: base/keep.js puts them aside and a new one begins.
export const VERSION = 30;
// Can somebody go on from here?
export const sound = s => ['x', 'z', 'T', 'era', 'seed', 'played'].every(k => Number.isFinite(s[k]));
