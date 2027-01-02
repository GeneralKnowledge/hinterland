// Battles in which something heavy has a part (base/engines.js), set up to be looked at: who is there, where they stand, and what each of them has. How it goes
// is nobody's business here. arena.js lays the ground out and shows it, watch/siege.js is where one looks from.
//   marches(battle, ground, who, more)    the Order in its ranks, people with long spears who wait for it, and a trebuchet far off to the side
//   ground: { x, z, yaw }: the middle, and which way those of side 0 go;  who(side, i, as): gives { id, p, world }; as: 'brother', 'spear', 'crew'
//   gateOf(city, ground)      the gate of a city that is best stormed, as storm.js wants to be told of it
//   stormed(battle, place, who)      an army with a ram, ladders and a thrower before it, and those who hold it
//   Each gives { says(), ... }: what there is to say about it in the end, and what a camera wants to know.
import { GEAR, WEAR } from 'base/crowd.js';
import { Engines } from 'base/engines.js';
import { Fires } from 'base/ablaze.js';
import { Storm } from 'base/storm.js';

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

// ---------------------------------------------------------------- a city's own gate
const OUT = 3.45; // how far its foot comes out (rampart.js)
// clear(x, z): how badly it is there to walk and to stand; less is better.
// near: the gate that somebody has come to, where it matters which.
export function gateOf(city, { ground, clear = () => 0, near = null }) {
  const { rampart: W, at: C } = city,
    { w } = W,
    { max } = Math;
  let best = null;
  for (const g of W.line.gates) {
    const at = (u, v) => ({ x: C.x + g.x + g.nx * v - g.nz * u, z: C.z + g.z + g.nz * v + g.nx * u });
    // the two long whole pieces of wall that are nearest to it and look the same way, more or less: a wall hardly ever goes on straight at its gate. Rather
    // one without a wooden gallery (rampart.js), which would hang over the heads of those on the ladders
    const runs = w.parts
      .filter(p => !p.breach && !p.fate && p.u1 - p.u0 > 18)
      .map(p => {
        const s = W.line.sides[p.side],
          m = W.line.at(p.side, (p.u0 + p.u1) / 2, 0),
          u = (m[0] - g.x) * -g.nz + (m[1] - g.z) * g.nx,
          v = (m[0] - g.x) * g.nx + (m[1] - g.z) * g.nz,
          turned = 1 - s.nx * g.nx - s.nz * g.nz;
        return {
          p,
          s,
          turned,
          far: Math.hypot(u, v) + 45 * turned + (p.easy > 0.55 && (p.gate !== null || p.hoard) ? 60 : 0),
        };
      })
      .filter(o => o.turned < 0.6 && o.far < 150)
      .sort((a, b) => a.far - b.far)
      .slice(0, 2)
      .map(({ p, s, far }) => {
        const [x, z] = W.line.at(p.side, p.u0, 0);
        return { x: C.x + x, z: C.z + z, ux: s.ux, uz: s.uz, nx: s.nx, nz: s.nz, L: p.u1 - p.u0, in: -2.1, out: 1.7, foot: OUT, high: p.high, far }; // prettier-ignore
      });
    if (runs.length < 2) continue;
    let bad = 0;
    const y = ground(...Object.values(at(0, 9)));
    for (let u = -24; u <= 24; u += 8)
      for (let v = 10; v <= 52; v += 7) {
        const q = at(u, v);
        bad += clear(q.x, q.z) + 0.5 * max(0, Math.abs(ground(q.x, q.z) - y) - 0.06 * v);
      }
    for (const r of runs) bad += max(0, Math.min(r.far, 90) - 35) / 4;
    if (near) bad += 9 * Math.hypot(C.x + g.x - near.x, C.z + g.z - near.z);
    if (!best || bad < best.bad) best = { g, at, runs, bad };
  }
  if (!best) return null;
  const { g, at, runs, bad } = best,
    wall = (x, z) => W.walk(x - C.x, z - C.z);
  return {
    bad,
    at,
    runs,
    yaw: Math.atan2(g.nx, g.nz), // the way those go who come
    gate: { x: C.x + g.x, z: C.z + g.z, nx: g.nx, nz: g.nz, half: 4.7, wide: 4.24, high: 5.55, arch: 4.45 },
    up: (x, z) => city.up(x, z),
    ground: (x, z) => (wall(x, z) === null ? city.up(x, z) : ground(x, z)),
    inside: (x, z) => (x - C.x - g.x) * g.nx + (z - C.z - g.z) * g.nz < 0,
  };
}
export function stormed(battle, place, who, { army = 110, guards = 24, yard = 36, nerve = 0.8 } = {}) {
  const { r } = battle,
    { at, runs, gate, yaw } = place,
    E = new Engines(battle);
  new Fires(E);
  const F = new Storm(battle, place),
    add = (side, i, as, o) => {
      const m = battle.add({ ...who(side, i, as), side, ...o });
      m.keep = q => F.keep(q);
      return m;
    },
    home = [Object.values(at(0, 230)), Object.values(at(0, -120))];
  let n = 0;
  const comes = o =>
    add(0, n++, 'brother', { skill: 0.6 + 0.2 * r(), heart: 1, health: 1.2, yaw, home: home[0], ...o });
  // the ladders, two to each piece of wall, and the ram between them
  for (const run of runs)
    for (const q of [0.3, 0.68]) {
      const u = run.L * q,
        p = F.at(run, u, 40 + 5 * r());
      const L = F.ladder({ run, u, at: p });
      for (let i = 0; i < 6; i++) F.serve(L, comes({ x: p.x + run.nx * i * 0.9 + (i % 2 ? 0.5 : -0.5), z: p.z + run.nz * i * 0.9 }), p); // prettier-ignore
    }
  const ram = F.ram({ at: at(0, 42), yaw });
  for (let i = 0; i < 12; i++) F.serve(ram, comes(at(i % 2 ? 1.1 : -1.1, 39.5 + 0.9 * (i >> 1))), at(0, 42));
  for (let i = 0; n < army; i++) {
    const row = Math.floor(i / 22),
      u = ((i % 22) - 10.5) * 1.35;
    F.waits(comes(at(u + (u < 0 ? -2.2 : 2.2), 34 + row * 1.5 + 0.4 * r())));
  }
  // those up there, those with the oil over the gate, and the rest behind it with their spears
  let k = 0;
  const stands = o =>
    add(1, k++, 'guard', {
      skill: 0.5 + 0.2 * r(),
      heart: 0.85,
      home: home[1],
      x: gate.x,
      z: gate.z,
      yaw: yaw + PI,
      ...o,
    });
  for (let i = 0; i < guards; i++) {
    const R = runs[i % 2];
    F.holds(stands({ gear: i % 3 === 1 ? GEAR.spear : GEAR.sword, wear: WEAR.helmet + WEAR.plates + (i % 3 ? 0 : WEAR.shield) }), R, 1.5 + ((i >> 1) + 0.5) * ((R.L - 3) / Math.ceil(guards / 2))); // prettier-ignore
  }
  for (const s of [-1, 1]) {
    const p = at(s * 6.7, 5.5),
      o = at(s * 1.7, 6.2),
      hands = [at(s * 7.6, 4.9), at(s * 7.5, 6.1)].map(q => ({
        ...q,
        yaw: Math.atan2(q.x - o.x, q.z - o.z),
      })),
      P = F.pot({ ...p, over: [o.x, o.z], stands: hands });
    for (const q of hands) F.serve(P, stands({ gear: GEAR.none, wear: 0, ...q }), q);
  }
  const inside = Array.from({ length: yard }, (_, i) => stands({ heart: nerve, gear: GEAR.spear, wear: WEAR.plates + (i % 2 ? WEAR.helmet : WEAR.helmet + WEAR.shield), ...at(0, -13) })); // prettier-ignore
  const hedge = puts(battle.wall(inside, { ...at(0, -12), yaw: yaw + PI, ranks: 3, goes: false }));
  // behind the army: one that throws burning pitch over the wall, and one that throws stones along the top of it
  const thrower = (u, v, load, run, more) => {
    const e = E.add({ kind: 'puller', ...at(u, v), side: 0, load, pin: 0.55, aims: { ...F.at(run, run.L * 0.5, 0), high: 1 }, ready: 4 + 5 * r(), ...more }); // prettier-ignore
    e.yaw = Math.atan2(e.x - e.aims.x, e.z - e.aims.z);
    E.serves(e, i => who(0, army + 20 * E.list.length + i, 'crew'));
    return e;
  };
  const fire = thrower(-17, 56, 'fire', runs[0]),
    stones = thrower(17, 56, 'stones', runs[1]);
  const out = { F, E, ram, hedge, at, runs, gate, fire, stones, place };
  out.says = () => {
    const { fell, pushed, scalded, blows, over } = F.count,
      [a, b] = battle.tally();
    return `${battle.over ? 'The wall held' : 'The city is taken'}${F.open ? `${battle.over ? ', though' : ':'} the gate gave way after ${blows} blows` : ''}. ${over} came over the top, ${pushed === 1 ? 'one ladder was' : `${pushed || 'no'} ladders were`} thrown down, ${fell} people fell, ${scalded} were scalded and ${E.fires.caught} burned. ${a.hurt + a.dead} of ${a.of} who came are down, and ${b.hurt + b.dead} of ${b.of} who held it.`; // prettier-ignore
  };
  return out;
}
// The same with the people of a real army and a real garrison (besieged.js), however few they are, and with what those outside have really built.
//   us, them: how many;  yard: as yardOf() laid it out;  door: how much of the gate still holds;  who(side, i) as above, with gear and wear;  from(i): where the one with that number stands now, if anywhere
export function storms(battle, place, who, { us, them, door = 1, yard, from = () => null }) {
  const { r } = battle,
    { at, runs, gate, yaw } = place,
    { min, max, floor, ceil } = Math,
    { E, F } = yard,
    home = [Object.values(at(0, 230)), Object.values(at(0, -120))],
    add = (side, i, o) => {
      const m = battle.add({ heart: 0.9, skill: 0.55, yaw: side ? yaw + PI : yaw, home: home[side], ...who(side, i), side, ...o }); // prettier-ignore
      m.keep = q => F.keep(q);
      return m;
    };
  F.door = door;
  let n = 0;
  // whoever is seen somewhere sets out from there, unless that is under the wall or inside it
  const stood = i => {
    const o = from(i);
    return o && (o.x - gate.x) * gate.nx + (o.z - gate.z) * gate.nz > 30 ? o : null;
  };
  const comes = o => add(0, n, { ...o, ...stood(n++) }),
    ladders = F.ladders,
    ram = F.rams[0],
    // those with the thrower strike at nobody, so only a large army can spare them
    throwers = us > 27 ? E.list.filter(e => e.kind === 'puller').slice(0, 1) : [];
  for (const e of E.list) if (!throwers.includes(e)) e.shots = 0;
  for (const e of throwers) {
    const R = runs[E.list.indexOf(e) % 2];
    Object.assign(e, { shots: 1e9, load: us > 40 ? 'fire' : 'stones', pin: 0.55, aims: { ...F.at(R, R.L * 0.5, 0), high: 1 }, wait: 6 + 5 * r() }); // prettier-ignore
    e.yaw = Math.atan2(e.x - e.aims.x, e.z - e.aims.z);
    E.serves(e, () => ({ ...who(0, n), ...stood(n++) }), 5);
  }
  const left = us - n,
    rams = ram ? max(5, min(12, 2 * floor(left * 0.16))) : 0,
    each = ladders.length ? max(2, min(6, floor((left - rams) / ladders.length))) : 0;
  if (ram) {
    ram.K = { crew: rams + 2 };
    for (let i = 0; i < rams; i++) F.serve(ram, comes(at(i % 2 ? 1.1 : -1.1, 62 + 0.9 * (i >> 1))), { x: ram.x, z: ram.z, yaw }); // prettier-ignore
  }
  for (const L of ladders) {
    L.K = { crew: each };
    for (let i = 0; i < each; i++) F.serve(L, comes({ x: L.x + L.run.nx * i * 0.9, z: L.z + L.run.nz * i * 0.9 }), L); // prettier-ignore
  }
  for (let i = 0; n < us; i++) {
    const u = ((i % 12) - 5.5) * 1.5,
      p = at(u + (u < 0 ? -2.2 : 2.2), 36 + floor(i / 12) * 1.6),
      m = comes(p);
    m.storms = { kind: 'waits', ...p };
  }
  // the garrison: up there where the ladders will come, at the oil if they are enough for it, and the rest behind the gate
  let k = 0;
  const stands = o => add(1, k++, { heart: 0.85, x: gate.x, z: gate.z, ...o }),
    pots = F.pots.slice(0, them > 25 ? 2 : them > 13 ? 1 : 0),
    wall = ceil((them - pots.length * 2) * (ram ? 0.55 : 0.75));
  for (const P of F.pots) P.full = pots.includes(P) ? 2 : 0;
  for (let i = 0; i < wall; i++) {
    const R = runs[i % 2];
    F.holds(stands({}), R, 1.5 + ((i >> 1) + 0.5) * ((R.L - 3) / ceil(wall / 2)));
  }
  for (const P of pots) for (const q of P.stands) F.serve(P, stands({ gear: GEAR.none, wear: 0, ...q }), q);
  const inside = Array.from({ length: max(0, them - k) }, () => stands({ gear: GEAR.spear, ...at(0, -13) }));
  if (inside.length) puts(battle.wall(inside, { ...at(0, -12), yaw: yaw + PI, ranks: inside.length > 8 ? 2 : 1, goes: false })); // prettier-ignore
  return { E, F, at, runs, gate, place };
}
// What stands before a gate while an army lies there, and what waits above it. on: what they are building, done: how much of it, 0 to 1.
// level(p): how badly an engine would stand there.
export function yardOf(battle, place, { built, on = null, done = 0, level = () => 0 }) {
  const { at, runs, yaw } = place,
    E = new Engines(battle);
  new Fires(E);
  const F = new Storm(battle, place),
    has = k => (built[k] ?? 0) + (on === k ? 1 : 0),
    made = (k, i) => (i < (built[k] ?? 0) ? 1 : done),
    best = l => l.map(([u, v]) => ({ ...at(u, v), u, v })).sort((a, b) => level(a) - level(b))[0];
  for (let i = 0; i < has('ladder'); i++) {
    const run = runs[i % 2],
      u = run.L * (has('ladder') < 3 ? 0.5 : i < 2 ? 0.3 : 0.68);
    F.ladder({ run, u, at: at((i % 2 ? 1 : -1) * (7 + 2.2 * (i >> 1)), 72) });
  }
  if (has('ram')) F.ram({ at: at(0, 64), yaw }).made = made('ram', 0);
  for (let i = 0; i < has('puller'); i++) {
    const s = i ? -1 : 1,
      e = E.add({ kind: 'puller', ...best([0, 3, -3, 6].map(d => [s * (17 + d), 56])), side: 0, load: 'stones', shots: 0, yaw }); // prettier-ignore
    e.made = made('puller', i);
  }
  if (has('trebuchet')) {
    const p = best([-30, 30, -24, 24, -38, 38].flatMap(u => [104, 112, 96].map(v => [u, v]))),
      g = at(0, 0),
      e = E.add({ kind: 'trebuchet', x: p.x, z: p.z, side: 0, load: 'block', pin: 0.45, yaw: Math.atan2(p.x - g.x, p.z - g.z), shots: 0, ready: 20 }); // prettier-ignore
    e.made = made('trebuchet', 0);
    if (e.made >= 1) Object.assign(e, { shots: 1e9, aims: { ...at(0, 1.5), high: 2.6 } });
  }
  for (const s of [-1, 1]) {
    const p = at(s * 6.7, 5.5),
      o = at(s * 1.7, 6.2);
    F.pot({ ...p, over: [o.x, o.z], stands: [at(s * 7.6, 4.9), at(s * 7.5, 6.1)].map(q => ({ ...q, yaw: Math.atan2(q.x - o.x, q.z - o.z) })) }).full = 0; // prettier-ignore
  }
  return { E, F, place };
}
