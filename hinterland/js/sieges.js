// Battles in which something heavy has a part (base/engines.js), set up to be looked at: who is there, where they stand, and what each of them has. How it goes
// is nobody's business here. arena.js lays the ground out and shows it, watch/siege.js is where one looks from.
//   marches(battle, ground, who, more)    the Order in its ranks, people with long spears who wait for it, and a trebuchet far off to the side
//   ground: { x, z, yaw }: the middle, and which way those of side 0 go;  who(side, i, as): gives { id, p, world }; as: 'brother', 'spear', 'crew'
//   Each gives { says(), ... }: what there is to say about it in the end, and what a camera wants to know.
import { GEAR, WEAR } from 'base/crowd.js';
import { Engines } from 'base/engines.js';
import { Fires } from 'base/ablaze.js';

const { sin, cos, PI, hypot } = Math;
// From the middle: to the right of those who come, and back.
export const from =
  ({ x, z, yaw }) =>
  (right, back) => ({
    x: x + cos(yaw) * right + sin(yaw) * back,
    z: z - sin(yaw) * right + cos(yaw) * back,
  });
const puts = w => {
  for (const q of w.slots) Object.assign(q.m, { x: q.x, z: q.z, yaw: q.yaw });
  return w;
};
const some = (n, one, many = one + 's') => (n === 0 ? `no ${many}` : n === 1 ? `one ${one}` : `${n} ${many}`);

// level(x, z): how badly an engine would stand there; less is better.
export function marches(battle, ground, who, { order = 80, folk = 64, level = () => 0 } = {}) {
  const { r } = battle,
    at = from(ground),
    { yaw } = ground,
    FAR = 88,
    // the side on which there is room for it
    side = [1, -1].sort((a, b) => level(at(a * FAR, 2)) - level(at(b * FAR, 2)))[0],
    E = new Engines(battle);
  new Fires(E);
  const brothers = Array.from(
      { length: order },
      (_, i) =>
      battle.add({ ...who(0, i, 'brother'), side: 0, skill: 0.75 + 0.1 * r(), heart: 1, health: 1.25, ...at(0, 34), yaw, home: Object.values(at(0, 200)) }), // prettier-ignore
    ),
    wall = puts(battle.wall(brothers, { ...at(0, 34), yaw, ranks: 4, pace: 0.95 })),
    spears = Array.from(
      { length: folk },
      (_, i) =>
      battle.add({ ...who(1, i, 'spear'), side: 1, gear: i % 9 === 8 ? GEAR.tool : GEAR.pike, skill: 0.12 + 0.15 * r(), heart: 0.55 + 0.25 * r(), ...at(0, -24), yaw: yaw + PI, home: Object.values(at(0, -220)) }), // prettier-ignore
    ),
    hedge = puts(battle.wall(spears, { ...at(0, -24), yaw: yaw + PI, ranks: 3, loose: 0.5, goes: false, stagger: 0.37 })), // prettier-ignore
    e = E.add({
      kind: 'trebuchet',
      ...at(side * FAR, 7),
      yaw: yaw - (side * PI) / 2,
      side: 1,
      pin: 0.1,
      marks: true,
      aims: at(side * 6.5, 5.5),
    });
  e.yaw = Math.atan2(e.x - e.aims.x, e.z - e.aims.z);
  E.serves(e, i => who(1, folk + i, 'crew'));
  const out = { brothers, spears, wall, hedge, e, side, at, hit: null, down: 0 };
  E.onStruck = (q, o) => ((out.hit ??= battle.t), (out.stone = o));
  out.says = () => {
    const { struck, bowled } = E.count,
      [a, b] = battle.tally(),
      first = struck
        ? `The stone struck ${some(struck, 'brother')} and they swept ${some(bowled, 'other')} off their feet.`
        : 'The stone missed.';
    return `${first} ${battle.over ? 'The spears held' : 'The Order went through the spears all the same'}: ${a.hurt + a.dead} of ${a.of} brothers are down, and of ${b.of} villagers ${b.hurt + b.dead}; ${b.ran} ran.`; // prettier-ignore
  };
  return out;
}
