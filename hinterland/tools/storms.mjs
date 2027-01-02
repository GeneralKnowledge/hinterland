// How many it takes to storm a gate: so many of them, one seed after another, without a browser. What base/sieges.js reckons with was read off here, and has to be
// again when anything in base/storm.js or js/sieges.js changes that decides who wins.
//   node hinterland/tools/storms.mjs us them ['{"ladder":3,"ram":1}' [how much of the gate still holds, 0 to 1 [how many times]]]
import '../tests/hooks.mjs';
const { yardOf, storms } = await import('../js/sieges.js'),
  { Battle } = await import('base/battle.js'),
  { GEAR, WEAR } = await import('base/crowd.js');

const H = 7, // metres of wall, on both sides of a gate
  on = (x, z) => Math.abs(z) < 2.2 && z < 1.75 && Math.abs(x) > 17 && Math.abs(x) < 50,
  up = (x, z) => (on(x, z) ? H : Math.abs(x) > 5.5 && Math.abs(x) < 17 && z > -5 && z < 6.7 ? 9 : 0),
  run = x => ({ x, z: 0, ux: 1, uz: 0, nx: 0, nz: 1, L: 30, in: -2.1, out: 1.7, foot: 3.45, high: H });
export const GATE = { at: (u, v) => ({ x: u, z: v }), runs: [run(-47), run(17)], yaw: 0, gate: { x: 0, z: 0, nx: 0, nz: 1, half: 4.7, high: 7.5 }, up, ground: () => 0, inside: (x, z) => z < 0 }; // prettier-ignore

// Soldiers on both sides, equally good.
export function storm(seed, us, them, built, door = 1, secs = 600) {
  const battle = new Battle({ seed, up }),
    yard = yardOf(battle, GATE, { built });
  let id = 0;
  const who = (side, i) => ({ id: ++id, p: {}, world: {}, gear: side && i % 3 === 1 ? GEAR.spear : GEAR.sword, wear: WEAR.helmet + WEAR.plates + (i % 3 ? WEAR.shield : 0), skill: 0.59 + 0.15 * ((i * 0.37) % 1), health: 1, heart: 0.9 }), // prettier-ignore
    S = storms(battle, GATE, who, { us, them, door, yard });
  for (let i = 0; i < 30 * secs && battle.over === null; i++) battle.update(1 / 30);
  return { battle, S, won: battle.over, tally: battle.tally(), ...S.F.count, open: S.F.open };
}

if (process.argv[1].endsWith('storms.mjs')) {
  const [us = 30, them = 18] = process.argv.slice(2, 4).map(Number),
    built = JSON.parse(process.argv[4] ?? '{"ladder":3,"ram":1}'),
    door = +(process.argv[5] ?? 1),
    n = +(process.argv[6] ?? 10),
    l = Array.from({ length: n }, (_, i) => storm(i + 1, us, them, built, door)),
    mean = f => (l.reduce((s, r) => s + f(r), 0) / n).toFixed(0);
  console.log(`${us} against ${them}, ${JSON.stringify(built)}, gate ${door}: taken ${l.filter(r => r.won === 0).length} times in ${n}, never settled ${l.filter(r => r.won === null).length}; down ${mean(r => r.tally[0].hurt + r.tally[0].dead)} and ${mean(r => r.tally[1].hurt + r.tally[1].dead)}, after ${mean(r => r.battle.t)} s`); // prettier-ignore
}
