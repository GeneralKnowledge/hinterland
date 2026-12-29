// What to repair first, worked out from the results of the automatic test (tour.js). Everything is weighed in one coin, so that it can be put in order:
// milliseconds that somebody who plays had to wait, or was without sound. What costs triangles but no time comes last, by how many there are.
//   findings(result) -> [{ kind, what, harm, text, places }], the worst first
import { vain } from './examine.js';
const GOAL = 1000 / 60,
  r1 = v => +(+v).toFixed(1),
  many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export function findings(r) {
  const rows = r.rows.filter(q => q.p50),
    names = r.names ?? [],
    all = new Map(),
    note = (kind, what, harm, place, more = {}) => {
      const key = `${kind}|${what}`,
        e = all.get(key) ?? { kind, what, harm: 0, n: 0, worst: 0, places: new Map() };
      e.harm += harm;
      e.n++;
      e.worst = Math.max(e.worst, more.worst ?? harm);
      Object.assign(e, more.keep);
      e.places.set(place, (e.places.get(place) ?? 0) + harm);
      all.set(key, e);
    };
  const goal = r.capped ? 2 * GOAL : GOAL;
  for (const q of rows) {
    // single slow frames: whoever took longest in that very frame
    for (const s of q.spikes ?? []) {
      const [top] = s.parts ?? [],
        late = Math.max(0, s.ms - q.p50);
      if (top && top[1] > s.ms * 0.3) note('stutter', names[top[0]], late, q.name, { worst: s.ms });
      else if (s.sent > 1)
        note('stutter', 'much is given to the graphics chip at once', late, q.name, { worst: s.ms });
      else note('stutter', s.why || 'nobody knows why', late, q.name, { worst: s.ms });
    }
    // slow all the time: is it the game that works things out, or the graphics chip?
    const over = (q.p50 - goal * 1.12) * ((q.n ?? 300) / 10); // a tenth, for one gets used to it: a jolt is worse
    if (over > 0) {
      const busy = q.work > q.p50 * 0.55;
      if (busy && q.parts?.length) {
        const sum = q.parts.reduce((n, p) => n + p[1], 0);
        for (const [i, ms] of q.parts.slice(0, 3))
          note('slow, by working things out', names[i], (over * ms) / sum, q.name, { worst: ms });
      } else if (q.things?.length) {
        const sum = q.things.reduce((n, t) => n + t[1] + t[2], 0);
        for (const [i, a, b] of q.things.slice(0, 3))
          note('slow, by drawing', names[i], (over * (a + b)) / sum, q.name, { worst: a + b });
      } else
        note(busy ? 'slow, by working things out' : 'slow, by drawing', 'not known by name', over, q.name, {
          worst: q.p50,
        });
    }
    // sound
    const s = q.sound;
    if (s) {
      if (s.lost) note('sound', 'the sound stood still', s.lost, q.name);
      if (s.gaps)
        note('sound', 'the sound fell silent in the middle', s.gaps * 50, q.name, { worst: s.gaps });
      if (s.states?.length) note('sound', `the phone ${s.states.at(-1)} the sound`, 500, q.name);
      if (s.most > 90) note('sound', 'very many sounds at once', s.most - 90, q.name, { worst: s.most });
    }
    // drawn for nothing: many triangles for each dot they change
    for (const [i, k, dots, of] of q.waste ?? [])
      if (k > 15 && vain(k * 1000, dots, of) > 4)
        note('waste', names[i], k / 1000, q.name, { worst: k, keep: { dots } });
  }
  // what is kept and never let go
  const kept = rows.filter(q => q.mb);
  if (kept.length > 2 && !r.few) {
    const a = kept[0],
      b = kept.at(-1);
    if (a.name && b.name.startsWith(a.name) && b.mb > a.mb * 1.5)
      note('memory', 'shapes are kept that nobody needs any more', b.mb - a.mb, b.name, {
        worst: b.mb,
        keep: { from: a.mb },
      });
  }
  const text = e => {
    const n = e.places.size,
      where = [...e.places].sort((a, b) => b[1] - a[1])[0][0],
      at = n > 1 ? `in ${n} places, worst at "${where}"` : `at "${where}"`;
    if (e.kind === 'stutter') return `${many(e.n, 'jolt')} ${at}, up to ${Math.round(e.worst)} ms`;
    if (e.kind === 'slow, by working things out') return `${at}, up to ${r1(e.worst)} ms in every frame`;
    if (e.kind === 'slow, by drawing') return `${at}, up to ${Math.round(e.worst)},000 triangles`;
    if (e.kind === 'waste')
      return `up to ${Math.round(e.worst)},000 triangles for hardly any of the picture, ${at}`;
    if (e.kind === 'memory')
      return `${Math.round(e.from)} MB in the beginning, ${Math.round(e.worst)} MB in the same place at the end`;
    if (/at once/.test(e.what)) return `up to ${e.worst} ${at}`;
    return /stood still/.test(e.what) ? `${Math.round(e.harm)} ms altogether, ${at}` : at;
  };
  return [...all.values()]
    .sort((a, b) => b.harm - a.harm)
    .map(e => ({ kind: e.kind, what: e.what, harm: Math.round(e.harm), text: text(e), places: [...e.places].sort((a, b) => b[1] - a[1]).slice(0, 5).map(p => p[0]) })); // prettier-ignore
}
// One of them as a sentence for somebody who reads the results on the phone.
export const said = f => `${f.kind[0].toUpperCase()}${f.kind.slice(1)}: ${f.what}, ${f.text}`;
// Two results of the same test: what has become slower or faster, in ms of a frame that nothing makes wait, and in triangles.
export function against(old, now, least = 0.12) {
  const was = new Map(old.rows.map(q => [q.name, q])),
    out = [];
  for (const q of now.rows) {
    const o = was.get(q.name);
    if (!o?.cost || !q.cost) continue;
    const time = q.cost / o.cost - 1,
      shapes = o.tri && q.tri ? q.tri / o.tri - 1 : 0;
    if (Math.abs(time) > least || Math.abs(shapes) > least) out.push({ name: q.name, time: r1(time * 100), shapes: r1(shapes * 100), cost: [o.cost, q.cost], tri: [o.tri, q.tri] }); // prettier-ignore
  }
  return out.sort((a, b) => b.time - a.time);
}
