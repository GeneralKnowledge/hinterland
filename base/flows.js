// What somebody good does with a sword besides standing there and striking, taken from the planned fights (hinterland/film/): not as movements that are played,
// but as ways of coming to a blow. Each takes where the other one, their blade and their body are at that moment, and gives a swing (swing.js) through a spot on
// them, and for some the way the feet go meanwhile. Everybody does them in a manner of their own, and nobody twice quite the same.
//   slides    a blow has just been stopped on their blade: along it and on into a cut, with no winding up
//   passes    a step past the other one's shoulder, and a cut from there
//   whirls    once round on one foot, and flat across. It gathers speed, and shows its back
//   butts     too near for a blade: the end of the hilt in the face, the left hand on the arm that holds the other blade
//   sweeps    down on bent legs under what the other one holds up, at the shins
// Who chooses among them is brawl.js.
import { swing, own, stops, held } from './swing.js';
import { hash } from './random.js';

const { PI, min, max, hypot, atan2, sin, cos } = Math,
  between = (a, b) => a + (b - a) * Math.random(),
  clamp = (x, a, b) => max(a, min(b, x)),
  ease = v => v * v * (3 - 2 * v),
  call = v => (typeof v === 'function' ? v() : v);

// near, far: how far apart the two may be, metres. skill: from which on somebody knows it. secs: about how long until it lands. shows: how open they are meanwhile, 0 to 1
export const FLOWS = {
  slides: { near: 0.7, far: 1.75, skill: 0.35, secs: 0.34, shows: 0.1 },
  passes: { near: 0.8, far: 1.7, skill: 0.5, secs: 0.86, shows: 0.45 },
  whirls: { near: 1.0, far: 1.75, skill: 0.6, secs: 0.78, shows: 0.9 },
  butts: { near: 0.45, far: 0.88, skill: 0.25, secs: 0.46, shows: 0.2 },
  sweeps: { near: 0.9, far: 1.6, skill: 0.4, secs: 0.58, shows: 0.5 },
};
// How much each is worth now, [[name, worth], ...], best first; those that cannot be done are left out.
// me: { x, y, z, yaw, tall, id, skill, sore: 0 to 1 how much their legs hurt }; arm: { long, both, blunt, heavy }; foe: { x, y, z, yaw, tall, ward: { shield, high } or null, open, stun };
// how: { stopped: they have just stopped a blow on their blade, bound: the two blades are against each other, crowd: how many others stand near enough to use it, room: false if there is a wall about }
export function open(me, arm, foe, { stopped = false, bound = false, crowd = 0, room = true } = {}) {
  const D = hypot(foe.x - me.x, foe.z - me.z),
    loose = foe.open > 0 || foe.stun > 0,
    likes = name => 0.55 + 0.9 * hash(me.id, name.length * 7 + name.charCodeAt(0), 1987), // everybody has their favourites
    list = [];
  for (const [name, F] of Object.entries(FLOWS)) {
    if (D < F.near || D > F.far || me.skill < F.skill) continue;
    let v = 0;
    if (name === 'slides') v = stopped && !arm.heavy ? 1 : 0;
    if (name === 'butts') v = arm.blunt || arm.long < 0.5 ? 0 : bound ? 1 : D < 0.8 ? 0.6 : 0;
    // round whoever holds something up in front of them
    if (name === 'passes') v = room && !(me.sore > 0.3) ? (foe.ward ? 0.6 : 0.2) + (stopped ? 0.25 : 0) : 0;
    if (name === 'sweeps') v = me.sore > 0.5 ? 0 : foe.ward ? (foe.ward.high > 0.5 ? 0.8 : foe.ward.shield ? 0.4 : 0.25) : 0.12; // prettier-ignore
    // nobody turns their back on two, or on somebody who is ready
    if (name === 'whirls') v = room && !crowd && !(me.sore > 0.2) ? (loose ? 0.5 : 0.04) : 0;
    v *= likes(name) * (0.4 + 0.6 * me.skill);
    if (v > 0.02) list.push([name, v]);
  }
  return list.sort((a, b) => b[1] - a[1]);
}
// One of them, now. by: for `slides`, { swing, from, yaw }: the blow that was stopped, as brawl.js has it in `ward.by`.
// Gives { name, swing, spot, part, goes, shows }: swing, spot and part as choose() in aiming.js gives them, so follow() keeps it on whoever moves;
// goes(t): where their feet are and which way they face t seconds in, { x, z, yaw }, or null: they stay where they are. It is over before the blade is let go.
export function flow(name, me, arm, foe, { by } = {}) {
  const own1 = n => hash(me.id, n, 1989), // how they do it
    tall = foe.tall ?? 1,
    F = FLOWS[name],
    slow = 1.12 - 0.2 * me.skill + 0.14 * (own1(1) - 0.5) + between(-0.04, 0.04),
    lands = F.secs * slow * (arm.heavy ? 1.2 : 1),
    hard = clamp(0.35 + 0.4 * own1(2) + between(-0.12, 0.12), 0.2, 1),
    base = { long: arm.long, both: !!arm.both, keeps: !!arm.keeps, hard, lands },
    // [from the middle of the other one: to their right, up, ahead of them] in metres
    on = (x, y, z) => {
      const c = cos(foe.yaw ?? 0) * tall,
        s = sin(foe.yaw ?? 0) * tall;
      return [c * x - s * z, y * tall, -s * x - c * z];
    },
    at = (spot, from = me) => own([foe.x + spot[0], (foe.y ?? 0) + spot[1], foe.z + spot[2]], from, from.yaw),
    miss = 0.02 + 0.09 * (1 - me.skill),
    near = v => v.map((q, i) => q + (i < 2 ? between(-miss, miss) : 0));
  let part,
    spot,
    goes = null,
    s;
  if (name === 'slides') {
    const q = stops(by.swing, call(by.from), call(by.yaw), me, me.yaw),
      after = held(q, arm.long),
      // it goes on to the side it was pushed to, and comes back from there
      left = q.comes[0] < 0,
      high = own1(3) + between(-0.3, 0.3);
    [part, spot] = high > 0.62 ? ['neck', on(0, 1.5, 0)] : high > 0.3 ? ['chest', on(0, 1.28, 0)] : ['arm', on(0.2, 1.15, 0.1)]; // prettier-ignore
    s = swing({ ...base, at: near(at(spot)), after, way: (left ? 0 : 1) * PI + between(-0.22, 0.22) }); // prettier-ignore
  }
  if (name === 'butts') {
    [part, spot] = ['head', on(0, 1.57, 0.08)];
    s = swing({ ...base, both: false, at: near(at(spot)), thrust: true, butt: true, palm: arm.keeps ? null : at(on(0.24, 1.12, 0.16)) }); // prettier-ignore
  }
  if (name === 'sweeps') {
    const right = own1(4) + between(-0.35, 0.35) > 0.5;
    [part, spot] = ['leg', on(right ? 0.09 : -0.09, 0.34 + between(-0.08, 0.12), 0)];
    s = swing({ ...base, at: near(at(spot)), low: 0.75 + 0.25 * own1(5), way: (right ? 0.94 : 0.06) * PI });
  }
  if (name === 'whirls') {
    const round = own1(6) + between(-0.2, 0.2) > 0.45 ? 1 : -1;
    [part, spot] = own1(7) < 0.5 ? ['neck', on(0, 1.48, 0)] : ['chest', on(0, 1.24, 0)];
    s = swing({ ...base, hard: min(1, hard + 0.25), at: near(at(spot)), round, way: (round > 0 ? 1 : 0) * PI + between(-0.15, 0.15) }); // prettier-ignore
  }
  if (name === 'passes') {
    // past the side they do not hold anything up on, else the one they like better
    const D = hypot(foe.x - me.x, foe.z - me.z),
      side = foe.ward?.shield ? 1 : own1(8) + between(-0.3, 0.3) > 0.5 ? 1 : -1, // 1: past the other one's right, which is on the left
      a0 = atan2(me.x - foe.x, me.z - foe.z),
      far = side * (0.95 + 0.4 * own1(9)), // how far round
      R = clamp(D, 0.95, 1.2),
      until = lands - 0.25;
    goes = t => {
      const p = clamp(t / until, 0, 1),
        k = ease(p),
        a = a0 - far * k,
        r = D + (R - D) * k;
      const x = foe.x + sin(a) * r,
        z = foe.z + cos(a) * r;
      // the eyes stay on them, the feet go where they go
      return { x, z, yaw: atan2(x - foe.x, z - foe.z) };
    };
    const end = { ...me, ...goes(until) };
    [part, spot] = own1(10) < 0.4 ? ['neck', on(0, 1.5, 0)] : own1(10) < 0.75 ? ['chest', on(0, 1.2, 0)] : ['leg', on(0.09 * side, 0.6, 0)]; // prettier-ignore
    s = swing({ ...base, at: near(at(spot, end)), way: (side > 0 ? 0 : 1) * PI + between(-0.3, 0.3) });
  }
  return { name, swing: s, spot, part, goes, shows: F.shows };
}
