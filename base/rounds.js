// What somebody in a village does with a stretch of the day, for people.js. That file says where each of them is at work (`#spot`), stretch by stretch;
// this one says how the work goes on there: a few steps on and the next plant, the wood that was cut carried to a heap, a word with somebody and back to
// the sacks. And what they have in their hands on the way from one stretch to the next, since whoever comes from the wood does not come empty-handed.
// Only for games whose people have uses (uses.js). Everything follows from who it is and which stretch, so nothing has to be kept.
//   round(p, h, doing, at, r)   [{ x, z, stay: seconds, act, carry: in their hands on the way there, look: [x, z] or a yaw, fast }], beginning and ending at
//                               `at`, or null: they stay where they are and do what they always did. act undefined: that same thing
//   bring(was, now, r)          an act for the way between two stretches, or undefined

import { stroll } from './winding.js';
const { sin, cos } = Math,
  dark = part => part > 0.66 || part < 0.02; // part: of the day, which begins at dawn
export function round(p, h, doing, at, r, part) {
  const [x, z, , look, , , task] = at,
    // so far from where they stand, a in turns
    off = (a, d) => [x + cos(a * 6.283) * d, z + sin(a * 6.283) * d],
    leg = ([X, Z], stay, act, more = {}) => ({ x: X, z: Z, stay, act, look, ...more }),
    here = (stay, act, more) => leg([x, z], stay, act, more);
  switch (doing) {
    case 'farmer':
      if (task === 'reap') return [here(9), leg(off(0.25, 1.3), 9), leg(off(0.25, 2.4), 6, 'bind'), here(3)];
      if (task === 'sow') {
        const go = { carry: 'sow', look: undefined };
        return [here(3, 'pick-up'), leg(off(0.25, 9), 0, 'sow', go), leg(off(0.27, 9), 0, 'sow', go), here(1, 'sow', go)]; // prettier-ignore
      }
      if (task === 'glean') return [here(4, 'pick-up'), leg(off(r(20), 2.5), 4, 'pick-up', { carry: 'armful' }), leg(off(r(21), 3), 5, 'bundle', { carry: 'armful' })]; // prettier-ignore
      if (task === 'thresh') return r(22) < 0.6 ? [here(14, 'thresh'), leg(off(r(23), 1), 7, 'winnow')] : [here(12, 'winnow'), leg(off(r(23), 1.2), 6, 'pick-up')]; // prettier-ignore
      return [here(11), leg(off(0.25, 1.4), 11), leg(off(0.25, 2.6), 5, r(24) < 0.4 ? 'idle-foldarms' : 'pick-up')]; // prettier-ignore
    case 'woodcutter': {
      if (task === 'split') return [here(12, 'split'), leg(off(r(25), 1.4), 3, 'pick-up'), leg(off(r(26), 4), 3, 'pick-up', { carry: 'armful' })]; // prettier-ignore
      return [here(15), leg(off(r(25), 2.6), 3, 'pick-up'), leg(off(r(26), 4.5), 4, 'bundle', { carry: 'armful' })]; // prettier-ignore
    }
    case 'digger':
      return [here(13), here(3, 'pick-up'), leg([x + 5 * sin(r(27) * 6), z + 5 * cos(r(27) * 6)], 3, 'pick-up', { carry: 'hamper' }), here(1, undefined, { carry: 'hamper' })]; // prettier-ignore
    case 'gatherer':
      return [0, 1, 2, 3].map(
        i =>
        leg(i ? off(r(28 + i), 2 + 2.5 * r(32 + i)) : [x, z], 4 + 4 * r(36 + i), i % 2 ? 'fixing-kneeling' : 'pick-up', { carry: 'basket' }), // prettier-ignore
      );
    case 'merchant': {
      // out of the store, counted, and spoken about
      const s = [h.store.x + (x - h.store.x) * 0.72, h.store.z + (z - h.store.z) * 0.72];
      return [here(10, r(40) < 0.5 ? 'idle-talking' : 'idle-foldarms'), leg(s, 3, 'pick-up', { look: [h.store.x, h.store.z] }), here(4, r(41) < 0.5 ? 'interact' : 'pick-up', { carry: r(42) < 0.6 ? 'sack' : 'hamper' })]; // prettier-ignore
    }
    case 'child': {
      const n = 3 + Math.floor(3 * r(43));
      return Array.from(
        { length: n },
        (_, i) =>
        leg(i ? off(r(44 + i), 3 + 5 * r(50 + i)) : [x, z], 1 + 7 * r(56 + i) ** 2, ['idle-subtle', 'kneel', 'pick-up', 'sit-ground-idle'][Math.floor(4 * r(62 + i))], { fast: r(43) < 0.65, look: undefined }), // prettier-ignore
      );
    }
    case 'at the door': {
      const v = r(70);
      if (v < 0.3) return [here(9, 'sweep'), leg(off(r(71), 1.3), 8, 'sweep'), here(4, 'idle-foldarms')];
      if (v < 0.5) return [here(5, 'scatter', { look: undefined }), leg(off(r(71), 1.8), 5, 'scatter', { carry: 'basket', look: undefined })]; // prettier-ignore
      return null;
    }
    case 'keeping watch':
      return dark(part) && p.id % 2 ? [here(20, 'lantern'), leg(off(r(72), 5), 9, 'lantern', { carry: 'lantern', look: undefined }), here(0, 'lantern', { carry: 'lantern' })] : null; // prettier-ignore
  }
  return null;
}
export function bring(was, now, r, part) {
  const [from, A] = was,
    [to, B] = now;
  if (from === 'farmer') {
    if (A === 'reap' || A === 'glean') return B === 'stack' ? 'sheaf' : B === A ? undefined : 'faggot';
    if (A === 'thresh') return B !== A ? 'sack' : undefined;
    if (B === 'sow') return 'sack';
    return to !== from && r(80) < 0.3 ? 'basket' : undefined;
  }
  if (from === 'woodcutter') return B === 'split' ? 'faggot' : to !== from ? 'armful' : undefined;
  if (from === 'digger') return to !== from ? 'hamper' : undefined;
  if (from === 'gatherer' || to === 'gatherer') return 'basket';
  if (to === 'keeping watch' && dark(part)) return 'lantern';
  if (to === 'by the fire') return r(81) < 0.2 ? 'armful' : r(81) < 0.35 ? 'bucket' : undefined;
  return undefined;
}
// Where in its round somebody is after so many seconds, going at v metres a second; left: how long there is altogether. The round is only gone as
// often as it can be finished, so that they are back where it began when the stretch ends. null: they are there, and stay.
export function pace(l, t, left, v = 1.2) {
  const n = l.length,
    way = l.map((q, i) => {
      const w = l[(i + n - 1) % n],
        d = Math.hypot(q.x - w.x, q.z - w.z, 2.2 * ((q.up ?? 0) - (w.up ?? 0))); // up a ladder it goes slowly
      return { d, s: d / (q.fast ? v * 2 : v) };
    }),
    // they stand at the first already: its stay comes first, and its way last
    all = l.reduce((a, q, i) => a + q.stay + way[i].s, 0);
  if (all < 1 || t >= Math.floor(left / all) * all) return null;
  let s = t % all;
  for (let i = 0; i < n; i++) {
    const q = l[i];
    if (s < q.stay) return { x: q.x, z: q.z, act: q.act, look: q.look, i, up: q.up };
    s -= q.stay;
    const j = (i + 1) % n,
      w = l[j];
    if (s < way[j].s) {
      const u = s / way[j].s,
        up = q.up || w.up ? (q.up ?? 0) + ((w.up ?? 0) - (q.up ?? 0)) * u : undefined,
        p = stroll(q.x, q.z, w.x, w.z, u, i + q.x, up === undefined ? 1.5 : 0); // a ladder is straight
      return { x: p.x, z: p.z, act: w.carry, yaw: Math.atan2(-p.dx, -p.dz), going: true, i: j, up };
    }
    s -= way[j].s;
  }
  return null;
}
// A way through these places, [[x, z], ...], and back to the first if it is closed: { long, at(m) }, at(m): { x, z, yaw } so many metres along it.
export function track(l, closed) {
  const n = l.length,
    legs = [];
  let long = 0;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [x, z] = l[i],
      [X, Z] = l[(i + 1) % n],
      d = Math.hypot(X - x, Z - z);
    if (d < 1e-6) continue;
    legs.push({ x, z, dx: (X - x) / d, dz: (Z - z) / d, d, from: long });
    long += d;
  }
  return {
    long,
    at(m) {
      m = closed ? ((m % long) + long) % long : Math.max(0, Math.min(long, m));
      let q = legs[0];
      for (const e of legs) if (e.from <= m) q = e; // prettier-ignore
      return { x: q.x + q.dx * (m - q.from), z: q.z + q.dz * (m - q.from), yaw: Math.atan2(-q.dx, -q.dz) };
    },
  };
}
