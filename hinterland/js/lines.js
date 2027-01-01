// Two lines of soldiers who run at each other: who they are, how they come on and how the ground lies is chosen on a page (Try the fighting), everything after that
// is base/battle.js and base/charge.js. Nobody is told how it ends; what is said afterwards was counted while it happened (Tale).
import { GEAR, WEAR } from 'base/crowd.js';
import { Tale } from 'base/charge.js';
import { Battle } from 'base/battle.js';
import { armed } from 'base/brawl.js';
import { grabbed } from 'base/shed.js';
import { decide, learns } from 'base/commander.js';

const { sin, cos, PI, round } = Math;
export const SIDES = ['Blue', 'Red'];
// What each side can be. The numbers are how brave and how well taught they are in the middle; everybody differs from that.
export const DRILL = {
  peasants: [0.42, 0.15, 0.15],
  raw: [0.5, 0.25, 0.3],
  taught: [0.75, 0.5, 0.65],
  old: [0.95, 0.75, 0.9],
};
export const COMES = { holds: 0, walks: 1.2, runs: 3, charges: 4.8 };
export const start = () => ({
  sides: [0, 1].map(side => ({
    n: 50,
    form: 'line',
    comes: 'charges',
    drill: 'taught',
    arms: 'mixed',
    shields: side ? 'few' : 'all', // one side has enough of them
    bows: 0,
    darts: 'none', // throwing spears, for the moment before they meet
    lead: 'you',
  })),
  hill: 0, // more than 0: blue stands above
});
const THROWS = { none: 0, half: 0.5, all: 1 };
// Who has a shield: every so many of them. Whoever leads puts those in front.
const SHIELDS = { none: 0, few: 0.2, half: 0.5, all: 1, tall: 1 };
const ARMS = {
  mixed: i => (i % 5 < 2 ? GEAR.spear : i % 7 === 6 ? GEAR.mace : GEAR.sword),
  spears: () => GEAR.spear,
  swords: () => GEAR.sword,
  shed: (i, r) => grabbed(r()),
  heavy: i => (i % 2 ? GEAR.mace : GEAR.tool),
};
// Two villages who have had enough of each other: nobody has learnt anything, and each has what was in the shed.
export const VILLAGES = () => {
  const set = start();
  for (const S of set.sides) Object.assign(S, { form: 'loose', comes: 'runs', drill: 'peasants', arms: 'shed', shields: 'none', darts: 'none' }); // prettier-ignore
  return set;
};
// Who leads them. Each keeps what they have seen from one time to the next.
const LEADS = {
  rash: { skill: 0.05, rash: 0.9 },
  young: { skill: 0.45, rash: 0.4 },
  wise: { skill: 0.95, rash: 0.1 },
};
// Fought out small and fast, without anybody to see it: what is left of each side in the end.
export function tries(ours, theirs, hill, seed) {
  const b = new Battle({ seed, up: (x, z) => 0.16 * hill * z });
  muster(b, { sides: [ours, theirs], hill }, { x: 0, z: 0, yaw: 0 }, (s, i) => ({ id: s * 1000 + i, p: {}, world: {} })); // prettier-ignore
  while (b.over === null && b.t < 45) b.update(1 / 12);
  const [p, q] = b.tally();
  return { us: p.stand / p.of, them: q.stand / q.of };
}
// Whoever is led by somebody gets the order that one gives.
export function orders(set, r = Math.random) {
  const hill = i => (i ? -set.hill : set.hill),
    who = i => ((set.leads ??= {})[i + set.sides[i].lead] ??= { ...LEADS[set.sides[i].lead], past: [] });
  set.sides.forEach((S, i) => {
    S.order = S.lead === 'you' ? null : decide(who(i), S, set.sides[1 - i], hill(i), tries, r);
  });
  // both wait for the others to come: whoever has the least patience goes, and thinks again how
  const does = S => (S.order ?? S).comes;
  if (set.sides.every(S => does(S) === 'holds')) {
    const l = [0, 1].filter(i => set.sides[i].order).sort((a, b) => who(b).rash - who(a).rash || r() - 0.5);
    if (l.length) {
      const i = l[0],
        them = set.sides[1 - i];
      set.sides[i].order = decide(who(i), set.sides[i], { ...them, ...them.order }, hill(i), tries, r, true);
    }
  }
}
// How it went stays with them.
export function remember(set, battle) {
  if (battle.over === null) return;
  const won = battle.tally()[battle.over],
    much = 0.4 + (0.6 * won.stand) / won.of;
  set.sides.forEach((S, i) => {
    if (S.order) learns(set.leads[i + S.lead], S.order, i === battle.over ? much : -much);
  });
}
const APART = 64;
// Puts them there. ground: { x, z, yaw }: the middle, and which way blue goes; who(side, i): gives { id, p, world }.
export function muster(battle, set, { x, z, yaw }, who) {
  const { r } = battle;
  // archers want some way to shoot over
  const far = set.sides.some(S => S.bows) ? APART * 1.4 : APART;
  // so placed that they meet in the middle, however fast each of them comes
  const [p, q] = set.sides.map(S => COMES[(S.order ?? S).comes]),
    on = p + q ? far * (p / (p + q) - 0.5) : 0;
  set.sides.forEach((as, side) => {
    const S = { ...as, ...as.order },
      face = yaw + (side ? PI : 0),
      [heart, skill, keeps] = DRILL[S.drill],
      at = (right, back) => ({
        x: x + cos(face) * right + sin(face) * (far / 2 + back) + sin(yaw) * on,
        z: z - sin(face) * right + cos(face) * (far / 2 + back) + cos(yaw) * on,
      }),
      add = (i, gear, wear, right = 0, back = 0, darts = 0) =>
        battle.add({ ...who(side, i), side, gear, wear, darts, heart: heart + 0.3 * (r() - 0.5), skill: skill + 0.3 * (r() - 0.5), yaw: face, home: Object.values(at(0, 60)), ...at(right, back) }), // prettier-ignore
      wall = S.form === 'wall',
      men = Array.from({ length: S.n }, (_, i) => {
        const board = i < round(S.n * SHIELDS[S.shields ?? 'half']),
          own = ARMS[S.arms](i, r),
          // nobody swings a long axe with a shield on their arm
          gear = board && armed(own).both && own !== GEAR.spear ? (own === GEAR.tool ? GEAR.mace : 12) : own,
          iron = S.drill !== 'peasants';
        return add(i, gear, (iron && i % 5 ? WEAR.helmet : 0) + (iron && !(i % 3) ? WEAR.plates : 0) + (board ? (S.shields === 'tall' ? WEAR.tall : WEAR.shield) : 0), 0, 0, (i * 7) % 10 < 10 * THROWS[S.darts ?? 'none'] ? 2 : 0); // prettier-ignore
      }),
      place = { ...at(0, 0), yaw: face },
      pace = COMES[S.comes];
    if (wall || !pace) {
      // in a wall nobody runs
      const w = battle.wall(men, { ...place, goes: pace > 0, ranks: S.n > 60 ? 3 : 2, loose: 1 - keeps });
      for (const q of w.slots) Object.assign(q.m, { x: q.x, z: q.z, yaw: q.yaw });
    } else {
      // some held back behind the middle
      const back = round(S.n * (S.back ?? 0));
      battle.line(men.slice(0, S.n - back), { ...place, form: S.form, pace, keeps, from: far });
      if (back) battle.line(men.slice(S.n - back), { ...at(0, 12), yaw: face, form: 'deep', pace, keeps, waits: true }); // prettier-ignore
    }
    for (let i = 0; i < S.bows; i++)
      add(S.n + i, GEAR.bow, i % 3 ? 0 : WEAR.helmet, (i - (S.bows - 1) / 2) * 1.5, 9 + (i % 2));
  });
  battle.tale = new Tale(battle, { x, z, yaw });
}
const some = (n, one, many = one + 's') => (n === 0 ? `no ${many}` : n === 1 ? `one ${one}` : `${n} ${many}`);
// What happened when they met, in a few sentences.
const SAYS = {
    line: 'two ranks',
    deep: 'a deep block',
    wedge: 'a wedge',
    loose: 'loose order',
    wall: 'a shield wall',
  },
  GOES = { holds: 'stand', walks: 'walk up to them', runs: 'run at them', charges: 'charge' };
export function said(battle, set) {
  const T = battle.tale,
    { down, dead, limbs } = T.first,
    b = T.buckled(),
    out = [0, 1].map(s => [...T.through].filter(m => m.side === s).length),
    l = [];
  set?.sides.forEach((S, i) => {
    if (S.order) l.push(`${SIDES[i]} was told to ${GOES[S.order.comes]} in ${SAYS[S.order.form]}${S.order.back ? ', a quarter of them held back' : ''}.`); // prettier-ignore
  });
  l.push(`They met after ${round(T.at)} seconds.`);
  const shot = T.before[0] + T.before[1];
  if (shot) l.push(`${some(shot, 'man was', 'men were')} already down by then.`);
  l.push(`In the first three seconds ${down[0]} of blue and ${down[1]} of red went down, ${dead[0] + dead[1]} of them dead, and ${some(T.first.thrown, 'more was', 'more were')} knocked off their feet.`); // prettier-ignore
  if (limbs) l.push(`${some(limbs, 'arm, leg or head', 'arms, legs and heads')} came off.`);
  if (b && b.by > 1.2)
    l.push(`${SIDES[b.side]} gave way most ${Math.abs(b.at) < 6 ? 'in the middle' : (b.at > 0) === !b.side ? 'on its right' : 'on its left'}, by ${round(b.by)} metres.`); // prettier-ignore
  else l.push('Neither gave ground at first.');
  for (const s of [0, 1])
    if (out[s]) l.push(`${out[s]} of ${SIDES[s].toLowerCase()} came out behind the others.`);
  return l.map(t => t[0].toUpperCase() + t.slice(1));
}
export function ended(battle) {
  const t = battle.tally();
  return battle.over === null
    ? 'They are still at it.'
    : `${SIDES[battle.over]} holds the field: ${t[battle.over].stand} of ${t[battle.over].of} still stand. ${SIDES[1 - battle.over]} lost ${t[1 - battle.over].hurt + t[1 - battle.over].dead}, and ${t[1 - battle.over].ran} ran.`; // prettier-ignore
}
// The page on which it is set up. g: the game; again: does it with what has been chosen.
export function choices(set, go, last) {
  const pick = (S, k, words, l) => ({ pick: [words, l, () => S[k], v => (S[k] = v)] }),
    l = [];
  if (last) l.push({ head: 'Last time' }, ...last.map(text => ({ text })));
  l.push({ act: [last ? 'Again' : 'Begin', go] });
  set.sides.forEach((S, i) => {
    l.push({ head: SIDES[i] });
    l.push(
      pick(
        S,
        'n',
        'How many',
        [20, 50, 100, 200].map(n => [String(n), n]),
      ),
    );
    l.push(pick(S, 'lead', 'Who decides how', [['you', 'you'], ['a hothead', 'rash'], ['a young captain', 'young'], ['an old commander', 'wise']])); // prettier-ignore
    if (S.lead === 'you') l.push(pick(S, 'comes', 'They', [['stand', 'holds'], ['walk', 'walks'], ['run', 'runs'], ['charge', 'charges']])); // prettier-ignore
    if (S.lead === 'you') l.push(pick(S, 'form', 'In', [['two ranks', 'line'], ['a deep block', 'deep'], ['a wedge', 'wedge'], ['loose order', 'loose'], ['a shield wall', 'wall']])); // prettier-ignore
    l.push(pick(S, 'shields', 'Shields', [['none', 'none'], ['a few', 'few'], ['half of them', 'half'], ['everybody', 'all'], ['everybody, tall ones', 'tall']])); // prettier-ignore
    l.push(pick(S, 'arms', 'With', [['a mixture', 'mixed'], ['spears', 'spears'], ['swords', 'swords'], ['sticks and hoes', 'shed'], ['axes and maces', 'heavy']])); // prettier-ignore
    l.push(pick(S, 'darts', 'Throwing spears', [['none', 'none'], ['half of them', 'half'], ['everybody', 'all']])); // prettier-ignore
    l.push(
      pick(S, 'drill', 'They are', [
        ['peasants', 'peasants'],
        ['new to it', 'raw'],
        ['trained', 'taught'],
        ['old soldiers', 'old'],
      ]),
    );
    l.push(
      pick(
        S,
        'bows',
        'Archers behind them',
        [0, 10, 25].map(n => [n ? String(n) : 'none', n]),
      ),
    );
  });
  l.push({ head: 'The ground' });
  l.push(
    pick(set, 'hill', 'It is', [
      ['level', 0],
      ['a slope, blue above', 1],
      ['a slope, red above', -1],
    ]),
  );
  return l;
}
