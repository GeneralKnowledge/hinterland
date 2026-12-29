// The places the automatic test is to go to, as whoever reads its results wants them just now. They are written into the page's own database, so another
// question needs no new version of the game: the document `tests/next` is
//   { id: any name, to find the answer by, say: in a few words what is to be found out, stops: [...] }
// A stop is the name of one the game has (or the beginning of it), or { name, and if wanted at: { x, z, yaw, pitch, T, sky }, go, seconds, closely, why }: with
// `at` it is any place at all, T being the time of day (0 to 1) and sky the weather, if the game can do that (its `place`).
const wait = ms => new Promise(r => setTimeout(r, ms));
export const MOST = 40; // stops of one test

// What is asked for, or null: nothing there, no answer, or nothing that can be used.
export async function fetched(db, ms = 9000) {
  try {
    const q = await Promise.race([
      (async () => {
        const D = await db;
        return D ? (await D.doc('tests/next').get()).data() : null;
      })(),
      wait(ms),
    ]);
    return sound(q);
  } catch {
    return null;
  }
}
// It comes from outside, so nothing of it is taken on trust.
export function sound(q) {
  if (!q || !Array.isArray(q.stops)) return null;
  const words = (v, n) => String(v ?? '').slice(0, n),
    number = v => (Number.isFinite(v) ? v : undefined),
    stops = q.stops.slice(0, MOST).flatMap(s => {
      const o = typeof s === 'string' ? { name: s } : s;
      if (!o || !o.name) return [];
      const { at } = o,
        there = at && Number.isFinite(at.x) && Number.isFinite(at.z);
      if (at && !there) return [];
      return [
        {
          name: words(o.name, 90),
          ...(there && { at: { x: at.x, z: at.z, yaw: number(at.yaw) ?? 0, pitch: number(at.pitch) ?? 0, T: number(at.T), sky: at.sky && words(at.sky, 20) } }), // prettier-ignore
          ...(['walk', 'jog', 'stay'].includes(o.go) && { go: o.go }),
          ...(number(o.seconds) && { seconds: Math.max(3, Math.min(60, o.seconds)) }),
          ...(o.closely && { closely: true }),
        },
      ];
    });
  return stops.length ? { id: words(q.id, 60), say: words(q.say, 200), stops } : null;
}
// The stops themselves. all: those the game has; place(at): how it goes to any other. Gives [stops, the names nobody knows].
export function found(q, all, place) {
  const l = [],
    lost = [];
  for (const { name, at, ...how } of q.stops) {
    const s = at
      ? place && { name, ...place(at) }
      : (all.find(s => s.name === name) ?? all.find(s => s.name.startsWith(name)));
    if (s) l.push({ ...s, ...how });
    else lost.push(name);
  }
  return [l, lost];
}
// About how long it takes, in seconds.
export const long = stops => stops.reduce((n, s) => n + (s.seconds ?? 6.5) + 2, 9);
