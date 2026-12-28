// A gathering round a fire at night, as a matter of time alone, so that everybody sees and hears the same: who is where and does what at a second of the
// night, and who calls when. js/wild.js gives it bodies and voices. ways: base/bands.js.
import { hash, smooth } from 'base/random.js';

export const ROUND = 36, // seconds: once round the fire, a dance, and a call
  RUN = 14,
  DANCE = 24,
  CALL = 27,
  BPM = 108,
  R = 4.1;
const any = (l, a, b) => l[Math.floor(hash(a, b, 1541) * l.length) % l.length];

// Who calls, and when in the round: [who, seconds]. One begins and the others join in.
export function voices(ways, n) {
  if (!(ways.call > 0.15) || ways.rite === 'still' || ways.rite === 'kneel') return [];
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
