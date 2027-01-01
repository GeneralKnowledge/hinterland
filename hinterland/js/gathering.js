// A gathering round a fire at night, as a matter of time alone, so that everybody sees and hears the same: who is where and does what at a second of the
// night, and who calls when. js/wild.js gives it bodies and voices. ways: base/bands.js.
import { hash, smooth } from 'base/random.js';

export const LEAP = [2.05, 6.7]; // where the bed of embers lies that some of them jump: which way from the fire, and how far
export const ROUND = 36, // seconds: once round the fire, a dance, and a call
  RUN = 14,
  DANCE = 24,
  CALL = 27,
  BPM = 108,
  R = 4.1;
const any = (l, a, b) => l[Math.floor(hash(a, b, 1541) * l.length) % l.length];

// Who calls, and when in the round: [who, seconds]. One begins and the others join in.
export function voices(ways, n) {
  if (!(ways.call > 0.15) || ['still', 'kneel', 'spar', 'leap'].includes(ways.rite)) return [];
  return Array.from({ length: Math.max(1, Math.min(6, Math.round(ways.call * n * 0.7))) }, (_, j) => [
    (j * 3) % n,
    j ? CALL + 0.7 + 0.5 * j + 0.3 * hash(j, 1, 1542) : CALL,
  ]);
}
// Where the i-th of n is at a second of the night, from the fire: { x, z, yaw, act, beats, call, fours }. moon: the yaw that looks at it.
export function rite(ways, i, n, secs, { moon = 0, bpm = BPM } = {}) {
  const turn = Math.floor(secs / ROUND),
    t = secs - turn * ROUND,
    { rite: how = 'ring' } = ways,
    wide = Math.max(R, n * 0.21 + 2.2),
    a0 = (i / n) * 6.2831853,
    put = (a, r, more) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: a, ...more }),
    beat = (secs * bpm) / 60;
  if (how === 'still') return put(a0, wide + 0.6, { act: i % 3 ? 'pray' : 'sit-ground-idle', sit: 1 });
  if (how === 'kneel') return put(a0, wide, { act: 'kneel' });
  if (how === 'walk') {
    const a = a0 + (secs * 1.05) / wide;
    return put(a, wide, { yaw: a - Math.PI / 2 });
  }
  if (how === 'spar') {
    // two at a time, beside the fire and with nothing in their hands, until one has had enough; everybody else has an opinion
    const k = turn % n,
      l = (k + 1) % n,
      mid = (k / n + 0.5 / n) * 6.2831853,
      s = i === k ? -1 : i === l && n > 1 ? 1 : 0,
      won = hash(turn, n, 1543) < 0.5 ? -1 : 1;
    if (!s) return put(a0, wide + 0.5, { act: t > 24 && t < 30 ? 'cheer-one-arms' : any(['clapping', 'idle-foldarms', 'angry', 'cheer-two-arms', 'idle-listening'], i + 3 * turn, 7) }); // prettier-ignore
    const near = smooth(1, 5, t) - smooth(29, 34, t),
      from = [Math.sin(a0) * wide, Math.cos(a0) * wide],
      gap = s * (0.52 + 0.16 * Math.sin(t * 1.3)),
      to = [
        Math.sin(mid) * (wide - 1.1) + Math.cos(mid) * gap,
        Math.cos(mid) * (wide - 1.1) - Math.sin(mid) * gap,
      ],
      side = Math.atan2(s * Math.cos(mid), -s * Math.sin(mid)),
      o = { x: from[0] + (to[0] - from[0]) * near, z: from[1] + (to[1] - from[1]) * near, yaw: side };
    if (t < 5) return { ...o, ...(t > 1 && { yaw: Math.atan2(from[0] - to[0], from[1] - to[1]) }) };
    if (t < 24) {
      // blow for blow; whoever is hit feels it
      const beat = Math.floor((t - 5) / 0.95),
        u = t - 5 - beat * 0.95,
        mine = hash(beat, turn, 1544) < 0.5 === s > 0,
        lands = hash(beat, turn, 1545) < 0.6;
      return { ...o, act: mine ? any(['punch-jab', 'punch-cross', 'melee-hook', 'punch-jab', 'kick-front'], beat, turn) : u < 0.22 || !lands ? 'fighting-idle' : beat % 3 ? 'hit-head' : 'hit-chest', at: mine ? u : Math.max(0, u - 0.22) }; // prettier-ignore
    }
    if (t < 29) return { ...o, act: s === won ? 'cheer-two-arms' : 'fixing-kneeling' };
    return { ...o, yaw: t < 34 ? Math.atan2(to[0] - from[0], to[1] - from[1]) : a0 };
  }
  if (how === 'leap') {
    // one after another over a bed of embers, and whoever has been over it stands differently afterwards
    const [A, far] = LEAP,
      j = [0, 1, 2].findIndex(j => (turn * 3 + j) % n === i && j < n),
      u = t - 7.5 * j;
    if (j < 0 || u < 0 || u > 20) return put(a0, wide + 0.3, { act: any(['clapping', 'clapping', 'idle-listening', 'cheer-one-arms'], i + turn, 9) }); // prettier-ignore
    const pass = [-1, 1].map(s => [Math.sin(A) * far + Math.cos(A) * 2.9 * s, Math.cos(A) * far - Math.sin(A) * 2.9 * s]), // prettier-ignore
      way = ([x, z], k) => {
        // round behind the others to where it begins
        const a = a0 + (((Math.atan2(x, z) - a0 + 9.424778) % 6.2831853) - 3.1415927) * k,
          r = wide + 0.3 + (Math.hypot(x, z) - wide - 0.3) * k + 0.9 * Math.sin(k * 3.1415927);
        return [Math.sin(a) * r, Math.cos(a) * r];
      },
      where = u => {
        if (u < 9) return way(pass[0], smooth(0, 8.5, u));
        const k = smooth(9, 11.6, u);
        return u < 11.6
          ? pass[0].map((v, c) => v + (pass[1][c] - v) * k)
          : way(pass[1], 1 - smooth(12, 20, u));
      },
      [x, z] = where(u),
      [X, Z] = where(u + 0.1),
      over = u > 9.75 && u < 10.85;
    return { x, z, yaw: Math.hypot(X - x, Z - z) > 0.004 ? Math.atan2(x - X, z - Z) : Math.atan2(x, z), ...(over && { act: 'jump-air', at: u - 9.75 }) }; // prettier-ignore
  }
  if (how === 'gift' && i === turn % n) {
    const k = smooth(4, 9, t) - smooth(17, 23, t);
    return put(a0, wide - (wide - 1.9) * k, { act: t > 10 && t < 17 ? 'kneel' : undefined, yaw: t > 17 && t < 23 ? a0 + Math.PI : a0 }); // prettier-ignore
  }
  if (how === 'gift') return put(a0, wide, { act: 'idle-listening' });
  // Round the fire one way, and the next time the other.
  const long = how === 'stamp' ? 0 : (3.1 * RUN) / wide,
    k = how === 'stamp' ? 0 : Math.min(1, t / RUN),
    a = a0 + long * (turn % 2 ? 1 - k : k),
    r =
      how === 'stamp'
        ? wide - 0.7 * smooth(0, 2, t) * smooth(DANCE, DANCE - 3, t) * (1 - Math.cos((beat / 8) * 6.2831853))
        : wide;
  if (how !== 'stamp' && t < RUN)
    return put(a, r, { yaw: a + (turn % 2 ? 1 : -1) * (Math.PI / 2), fours: turn % 2 === 1 });
  if (t < DANCE)
    return put(a, r, {
      act: how === 'stamp' ? any(['angry', 'dance-simple'], i, 3) : any(['dance-simple', 'dance-charleston', 'cheer-two-arms', 'dance-simple'], i + turn, 5), // prettier-ignore
      beats: beat,
    });
  const mine = voices(ways, n).find(v => v[0] === i)?.[1] ?? CALL + 3;
  return put(a, r, {
    yaw: ways.call > 0.15 ? moon : a,
    act: 'idle-a',
    call: ways.call > 0.15 ? smooth(mine - 0.7, mine, t) - smooth(34, 35.6, t) : 0,
  });
}
