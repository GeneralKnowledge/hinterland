// Which sixty? A village and one street of the town its people have most to do with, in a world that history/ has grown. Nothing is changed here.
import { now } from '../record/form.js';

const YEAR = 96;
export function choose(b, { most = 62 } = {}) {
  const { w } = b,
    crowd = id => b.members(id).flatMap(h => b.members(h)),
    far = (x, y) => Math.sqrt((x.at[0] - y.at[0]) ** 2 + (x.at[1] - y.at[1]) ** 2),
    live = w.places.filter(p => p.end === null && p.kind !== 'camp' && p.kind !== 'lone'),
    stands = (s, ...kinds) => w.things.some(t => t.place === s && t.end === null && kinds.includes(t.kind)),
    towns = live.filter(
      p =>
        crowd(p.id).length >= 80 &&
        stands(p.id, 'fence', 'wall') &&
        b.w.posts.some(o => o.of === p.id && now(o.held)),
    ),
    villages = live.filter(p => crowd(p.id).length >= 16 && crowd(p.id).length <= 34);
  // Where somebody was born, as far as anybody knows.
  const parents = p => [b.get(p).father, b.get(p).mother].filter(Boolean),
    line = p => new Set([p, ...parents(p), ...parents(p).flatMap(parents)]);
  let best = null;
  for (const town of towns) {
    const there = crowd(town.id),
      kin = new Map(); // ancestor -> who in the town has them
    for (const p of there) for (const a of line(p)) kin.set(a, [...(kin.get(a) ?? []), p]);
    for (const village of villages) {
      const d = far(town, village);
      if (d > 5000) continue;
      const folk = crowd(village.id),
        tied = new Map(); // household in the town -> how many family ties to the village
      for (const p of folk)
        for (const a of line(p))
          for (const q of kin.get(a) ?? []) tied.set(b.home(q), (tied.get(b.home(q)) ?? 0) + 1);
      const farmers = b.members(village.id).filter(h => b.get(h).trade === 'farmer').length,
        rank =
          Math.min(
            40,
            [...tied.values()].reduce((a, n) => a + n, 0),
          ) +
          farmers * 6 -
          d / 250 +
          (now(village.under) === town.id ? 8 : 0);
      if (farmers >= 2 && tied.size && (!best || rank > best.rank))
        best = { rank, town, village, folk, tied, far: Math.round(d) };
    }
  }
  if (!best) return null;
  const { town, village, tied } = best,
    homes = [...b.members(village.id)],
    street = [];
  let n = best.folk.length;
  const take = h => {
    const size = h ? b.members(h).length : 0;
    if (!size || street.includes(h) || n + size > most) return;
    street.push(h);
    n += size;
  };
  // First whoever the bread and the gate cannot do without, then relatives of the village, then neighbours.
  const all = b.members(town.id),
    of = trade =>
      all.filter(h => b.get(h).trade === trade && b.members(h).some(p => b.day - b.get(p).born > 18 * YEAR)),
    near = (x, y) => (tied.get(y) ?? 0) - (tied.get(x) ?? 0) || +x.slice(1) - +y.slice(1),
    seat = w.posts.find(o => o.of === town.id && now(o.held));
  take(b.home(now(seat.held)));
  const mill = w.things.find(t => t.kind === 'mill' && t.place === town.id && t.end === null);
  take([now(mill?.work ?? []), ...of('miller').sort(near)].find(h => h && all.includes(h)));
  for (const h of of('guard').sort(near).slice(0, 2)) take(h);
  const left = all.filter(h => !street.includes(h)).sort(near);
  for (const h of left.filter(h => b.members(h).length > 1)) if (street.length < 12) take(h);
  for (const h of left) take(h);
  return {
    town: town.id,
    village: village.id,
    far: best.far,
    homes,
    street,
    mill: mill?.id ?? null,
    seat: seat.id,
  };
}
