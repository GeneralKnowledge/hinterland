// A room somebody furnishes by hand, piece by piece: what there is, where a piece can stand, how much a chest holds, and who comes for what is in it while
// nobody is at home. Nothing here draws (household.js does) or knows a game. Everything is plain data on whatever was built:
//   o.has    [{ kind, x, z, yaw, k, day, holds, ajar }]   kind: one of PIECES; x, z, yaw in the frame of the house, the back of a piece at its +z;
//            holds (a chest): { food: 6, coin: 20, eggs: 4, 'arm 1': 1 }; ajar: somebody has left the lid up
//   o.lost   { e: the deed, day, by, name, node, took, seen, known, told, sure, wants, back }  who was last at the chest (hinterland/js/ownroom.js)
import { GOODS, some } from './everyday.js';
import { fits, touch, walls } from './household.js';

const { hypot, min, max, floor, round, ceil, abs, atan2, sin, cos, PI, log2 } = Math,
  GAP = 0.03;
// wood: what it takes; w, d: the ground it covers; wall: it wants one behind it; draw: which piece of household.js it is.
export const PIECES = {
  bed: { name: 'a bed', wood: 4, w: 1, d: 2.02, wall: true, draw: 'bed', small: 'To sleep in. On the floor one wakes half as well.' }, // prettier-ignore
  chest: { name: 'a chest', wood: 3, w: 0.98, d: 0.5, wall: true, draw: 'ownChest', small: 'For what you do not want to carry about. It holds only so much.' }, // prettier-ignore
  table: { name: 'a table', wood: 2, w: 1.05, d: 0.8, draw: 'ownTable', small: 'To eat at.' },
  chair: { name: 'a chair', wood: 1, w: 0.5, d: 0.5, draw: 'ownChair', small: 'A meal does more good sitting down.' }, // prettier-ignore
  case: { name: 'a case', wood: 3, also: { wax: 1 }, w: 1.04, d: 0.64, wall: true, draw: 'ownCase', small: 'A tray with a lid, lined with linen and shut with wax. For butterflies, and for whatever else is dry and keeps.' }, // prettier-ignore
  box: { name: 'a box with a grid', wood: 3, w: 1, d: 0.56, wall: true, draw: 'ownBox', small: 'For what is alive, and has to be fed. One snake, or three of anything else.' }, // prettier-ignore
  ants: { name: 'an ant box', wood: 2, also: { wax: 1 }, w: 0.96, d: 0.36, wall: true, draw: 'ownAnts', small: 'Two panes with a finger of earth between them. It wants a queen, and she wants the rest of them.' }, // prettier-ignore
  hearth: { name: 'a hearth', wood: 3, w: 1.35, d: 1, wall: true, draw: 'smallFire', small: 'With stones from round about, and a chimney through the roof.' }, // prettier-ignore
};
// ------------------------------------------------------------------ where it can stand
// room: as in household.js, with ways and taken; has: what stands there already. Somebody at (x, z) who looks along (fx, fz) holds a piece before them, turned `turn` quarters
// further round. Gives the place nearest to where they hold it: { x, z, yaw, w, d, ok }.
export function held(room, has, kind, [x, z], [fx, fz], turn = 0) {
  const P = PIECES[kind],
    E = walls(room.pts),
    deep = turn % 2 ? P.w : P.d;
  let first = null;
  for (let far = deep / 2 + 1; far > deep / 2 + 0.3; far -= 0.12) {
    const p = { x: x + fx * far, z: z + fz * far, yaw: atan2(fx, fz), w: P.w, d: P.d },
      // the wall it is nearest to
      near = E.map(e => {
        const t = (p.x - e.x) * e.ux + (p.z - e.z) * e.uz,
          off = -((p.x - e.x) * e.ox + (p.z - e.z) * e.oz);
        return { e, t, off, on: t > -0.3 && t < e.L + 0.3 && off > -1 };
      })
        .filter(o => o.on)
        .sort((a, b) => abs(a.off - deep / 2) - abs(b.off - deep / 2)),
      [n] = near;
    if (n && P.wall && n.off < deep / 2 + 0.75) {
      const in1 = deep / 2 + GAP,
        half = (turn % 2 ? P.d : P.w) / 2 + GAP,
        t = n.e.L > 2 * half ? max(half, min(n.e.L - half, n.t)) : n.t; // and into the corner, not through it
      p.x = n.e.x + n.e.ux * t - n.e.ox * in1;
      p.z = n.e.z + n.e.uz * t - n.e.oz * in1;
      p.yaw = atan2(n.e.ox, n.e.oz);
    } else if (near.length) {
      // nobody sets a table down quite askew
      const q = near.map(o => o.e).flatMap(e => [0, 1, 2, 3].map(i => atan2(e.ox, e.oz) + (i * PI) / 2)),
        a = q.map(v => abs(atan2(sin(v - p.yaw), cos(v - p.yaw)))),
        i = a.indexOf(min(...a));
      if (a[i] < 0.5) p.yaw = q[i];
    }
    p.yaw += (turn * PI) / 2;
    p.ok = stands(room, has, p) && !touch(p, { x, z, yaw: 0, w: 0.3, d: 0.3 });
    if (p.ok) return p;
    first ??= p;
  }
  return first;
}
// Whether it can stand there: wholly in the room, off the other pieces, and never in a doorway or right before a built fire.
export function stands(room, has, p) {
  const before = (d, w, deep) => ({ x: d.x, z: d.z, yaw: d.yaw ?? 0, w, d: deep });
  return (
    fits(room.pts, p, -0.005) &&
    has.every(o => !touch(p, { ...PIECES[o.kind], ...o }, -0.01)) &&
    [room.door, ...(room.ways ?? [])]
      .filter(Boolean)
      .every(d => !touch(p, { ...before(d, 1.15, 1.9), yaw: along(room, d) })) && // prettier-ignore
    (!room.hearth || !touch(p, before(room.hearth, 1.75, 3))) &&
    (room.posts ?? []).every(([x, z, r]) => !touch(p, { x, z, yaw: 0, w: 2 * r, d: 2 * r })) &&
    (room.taken ?? []).every(o => !touch(p, { yaw: 0, ...o }))
  );
}
const along = (room, d) => {
  const off = e => abs((d.x - e.x) * e.ox + (d.z - e.z) * e.oz) + max(0, -((d.x - e.x) * e.ux + (d.z - e.z) * e.uz)),
    e = walls(room.pts).reduce((a, b) => (off(b) < off(a) ? b : a));
  return atan2(e.ox, e.oz);
}; // prettier-ignore

// ------------------------------------------------------------------ what a chest holds
export const ROOM = 40; // as much as 40 measures of grain
const armOf = k => (k.startsWith('arm ') ? +k.slice(4) : null),
  ONE = { food: 1, wood: 1.5, coin: 0.02 },
  COIN = { food: 1, wood: 0.5, coin: 1 };
export const bulk = k => ONE[k] ?? (armOf(k) !== null ? 3 : 0.5),
  worth = k => COIN[k] ?? (armOf(k) !== null ? 12 : (GOODS[k]?.coin ?? 1)),
  full = (holds = {}) => Object.entries(holds).reduce((n, [k, m]) => n + m * bulk(k), 0),
  value = (holds = {}) => Object.entries(holds).reduce((n, [k, m]) => n + m * worth(k), 0),
  isFood = k => k === 'food' || (!(k in ONE) && armOf(k) === null && GOODS[k]?.food !== false);
// How many more of k there is room for.
export const space = (c, k) => max(0, floor((ROOM - full(c.holds) + 1e-6) / bulk(k)));
// n of k in, or out with n below 0. Gives back how many really went.
export function puts(c, k, n) {
  c.holds ??= {};
  n = n > 0 ? min(n, space(c, k)) : -min(-n, c.holds[k] ?? 0);
  c.holds[k] = (c.holds[k] ?? 0) + n;
  if (!(c.holds[k] > 0)) delete c.holds[k];
  return n;
}
// In words: '6 of grain, 4 eggs and 20 coins'. arm(i): what a weapon is called.
export function words(holds, arm = () => 'a weapon') {
  const l = Object.entries(holds ?? {})
    .filter(([, n]) => n >= 1)
    .map(([k, n]) =>
      armOf(k) !== null ? arm(armOf(k)) : k === 'food' ? `${floor(n)} of grain` : k === 'wood' ? `${floor(n)} of wood` : k === 'coin' ? (n < 2 ? 'a coin' : `${floor(n)} coins`) : GOODS[k] ? some(k, floor(n)) : `${floor(n)} ${k}`,
    ); // prettier-ignore
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : (l[0] ?? 'nothing');
}

// ------------------------------------------------------------------ who comes by, and what they do
// How likely it is that somebody looks in on one day: d metres from where people live, the door open or shut, for how many days nobody has been there.
export const looksIn = (d, open, gone) =>
  gone < 2
    ? 0
    : min(0.5, 0.035 * Math.exp(-max(0, d - 250) / 800) * (open ? 2.5 : 1) * (gone > 20 ? 1.5 : 1));
// Somebody has looked in and seen what is there. who: { care, hungry, poor } from 0 to 1. Gives what they carry off, or null: most people leave another's things
// alone, unless they need them. As in folk.js, nobody is a thief, and whoever goes hungry takes food and not the silver.
export function tempted(holds, { care, hungry, poor }) {
  const food = Object.keys(holds).some(isFood),
    rest = value(holds) - Object.keys(holds).filter(isFood).reduce((n, k) => n + holds[k] * worth(k), 0), // prettier-ignore
    eats = food ? hungry : 0,
    wants = rest > 0 ? 0.75 * poor + 0.05 * log2(1 + rest) : 0,
    gain = max(eats, wants) + 0.45 * (1 - care),
    cost = 0.8 + 0.4 * care;
  if (gain <= cost) return null;
  const took = {};
  let back = 9; // what one pair of arms can carry
  const grab = (k, most = Infinity) => {
    const n = min(floor(holds[k]), most, floor(back / bulk(k)));
    if (n > 0) ((took[k] = n), (back -= n * bulk(k)));
  };
  const foods = Object.keys(holds).filter(isFood);
  if (eats >= wants) for (const k of foods) grab(k, 2 + ceil(6 * hungry));
  // and once they are at it, those who do not mind much
  if (wants > eats || care < 0.3) for (const k of Object.keys(holds).filter(k => !isFood(k)).sort((a, b) => worth(b) / bulk(b) - worth(a) / bulk(a))) grab(k); // prettier-ignore
  return Object.keys(took).length ? took : null;
}
// It weighs on them, or it does not: how likely they are on one day to bring it back by themselves, and once they have been asked to.
export const sorry = ({ care, hungry }) => (care > 0.5 && hungry < 0.4 ? 0.05 * care : 0),
  yields = ({ care, hungry }) => min(0.95, 0.3 + 0.7 * care - 0.3 * hungry);
// How far somebody at (x, z) is from a piece.
export const reach = (p, x, z) => max(0, hypot(p.x - x, p.z - z) - hypot(PIECES[p.kind].w, PIECES[p.kind].d) / 2); // prettier-ignore
