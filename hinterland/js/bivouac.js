// An army that lies somewhere: at night, while it waits for an order, or in the clearing where people are brought together for one (base/musters.js). Who sits, who
// sleeps, who stands watch and who is being shown which end to hold follows from the hour and from who they are, so everybody finds the same camp who comes by.
// Nothing here is kept. wayfarers.js draws it.
import { hash } from 'base/random.js';
import { GEAR } from 'base/crowd.js';

const { PI, sin, cos, floor, max, min, atan2, ceil } = Math,
  ROUND = 7, // so many share a fire
  h = (a, b, c) => hash(a, b, c);
export const camps = p => p.kind === 'muster' || (p.camp && (p.kind === 'host' || p.kind === 'levy'));
// How far the camp is taken down, 0 to 1.
export const packing = (p, day) =>
  p.breaks === undefined ? 0 : min(1, max(0, 1 - (p.breaks - day) / (0.06 + p.men.length / 220)));

// The fires: [{ x, z, r }], the first in the middle.
export function fires(p, at, n = p.count ?? p.men.length) {
  const k = max(1, ceil(n / ROUND)),
    a0 = 6.28 * h(p.id, 1, 1211);
  return Array.from({ length: k }, (_, i) => {
    const ring = k < 3 ? 0.55 : i ? 1 : 0,
      a = a0 + (6.28 * i) / max(1, k - (ring === 1 ? 1 : 0)) + 0.5 * h(p.id, i, 1212),
      r = ring * (9 + 1.6 * k) * (0.85 + 0.3 * h(p.id, i, 1213));
    return { x: at.x + cos(a) * r, z: at.z + sin(a) * r, r };
  });
}
// The tents, for base/works.js: only where they stay longer than a night. They come down one after the other.
export function tents(p, at, day) {
  if (p.kind !== 'muster' && p.stands === undefined && !p.works) return [];
  const gone = packing(p, day),
    l = [];
  fires(p, at).forEach((f, i) => {
    for (let q = 0; q < 2; q++) {
      const k = i * 2 + q;
      if (h(p.id, k, 1214) < 0.25 || h(p.id, k, 1215) < gone) continue;
      const a = 6.28 * h(p.id, i, 1216) + q * (1.5 + h(p.id, k, 1217)),
        r = 4.6 + 1.2 * h(p.id, k, 1218),
        x = f.x + cos(a) * r,
        z = f.z + sin(a) * r;
      l.push({ id: `tent${p.id}.${k}`, kind: 'tent', x, z, yaw: atan2(x - f.x, z - f.z), done: 1, dye: [5, 0, 5, 1][k % 4] }); // prettier-ignore
    }
  });
  return l;
}
// What each of them does: a list like men, { x, z, yaw, act, sit, gear ... }. where: as trade.where gives it.
// Why one of them is at that, for base/ordinary.js, or null. o: what doings() has them do; packs: whether they are leaving; far: metres from the middle; waits: for word.
export function because(o, { packs, far, waits, bare }) {
  const to = (task, why) => ({ task, why });
  if (o.asleep) return null;
  if (o.act === 'stir') return to('stirspot', 'many');
  if (packs) return to('packsup', 'leaves');
  if (o.act === 'mend') return to('patches', 'march');
  if (o.act === 'fixing-kneeling') return to('blows', 'wet');
  if (bare && (o.act === 'idle-listening' || o.act === 'spear-thrust')) return to('drills', 'new');
  if (far > 20) return to('looksout', 'turn');
  return o.sit ? to('sitsround', waits ? 'waits' : 'tired') : null;
}
export function doings(p, men, at, day) {
  const F = fires(p, at),
    hour = day % 1,
    night = hour > 0.74 || hour < 0.02,
    packs = packing(p, day) > 0.02 && p.breaks !== undefined,
    boss = max(
      0,
      men.findIndex(m => m?.boss),
    );
  // those without anything in their hands yet, in two lines, and somebody who shows them
  const bare = p.kind === 'muster' && !night && !packs ? men.filter(m => m?.levy) : [],
    drill = floor(day * 24) % 5 < 2 && bare.length > 4;
  const face = 6.28 * h(p.id, 2, 1211);
  return men.map((m, i) => {
    if (!m) return null;
    const f = F[i % F.length],
      k = floor(i / F.length),
      q = c => h(m.i, c, 1219),
      a = 0.6 * q(1) + (6.28 * k) / ROUND + h(p.id, i % F.length, 1220) * 6,
      turn = floor(day * 40 + 9 * q(2)), // they change what they do now and then, each at a time of their own
      t = c => h(m.i, turn, c);
    if (drill && (i === boss || bare.includes(m))) {
      const j = i === boss ? -1 : bare.indexOf(m),
        side = j < 0 ? 0 : ((j % 8) - 3.5) * 1.5,
        back = j < 0 ? -4.2 : floor(j / 8) * 2.1 + 0.3 * q(3),
        ox = at.x + 17 * cos(face),
        oz = at.z + 17 * sin(face);
      // some of them have it the wrong way round
      return {
        x: ox + cos(face) * back - sin(face) * side,
        z: oz + sin(face) * back + cos(face) * side,
        yaw: atan2(-cos(face), -sin(face)) + (j < 0 ? 0 : PI) + PI + (q(4) < 0.12 ? 0.9 * (q(5) - 0.5) : 0),
        act: j < 0 ? 'talk' : m.tier > 1 && q(6) + t(1) > 0.7 ? 'spear-thrust' : 'idle-listening',
        ...(m.tier > 1 && { gear: GEAR.spear }),
      };
    }
    // two or three keep an eye on the dark
    if (men.length > 7 && !m.levy && q(7) * men.length < 3 && m !== men[boss]) {
      const b = 6.28 * q(8),
        r = 22 + 8 * q(9);
      return { x: at.x + cos(b) * r, z: at.z + sin(b) * r, yaw: atan2(-cos(b), -sin(b)), act: 'idle-subtle' };
    }
    const sits = {
      x: f.x + cos(a) * (1.8 + 0.5 * q(10)),
      z: f.z + sin(a) * (1.8 + 0.5 * q(10)),
      yaw: atan2(cos(a), sin(a)),
      sit: 1,
    };
    if (night) {
      if (q(11) < 0.18) return sits;
      return { x: f.x + cos(a) * (2.7 + q(10)), z: f.z + sin(a) * (2.7 + q(10)), yaw: atan2(-cos(a), -sin(a)) + 0.7 * (q(3) - 0.5), act: 'sleeping', asleep: true, gear: GEAR.none, armed: false }; // prettier-ignore
    }
    const r = 3.4 + 2.4 * t(2),
      b = a + 1.4 * (t(3) - 0.5),
      up = {
        x: f.x + cos(b) * r,
        z: f.z + sin(b) * r,
        yaw: 6.28 * t(4),
        gear: GEAR.none,
      };
    if (packs)
      return { ...up, act: ['bundle', 'pick-up', 'tie', 'fixing-kneeling', 'bundle'][floor(5 * t(5))] };
    const w = t(6);
    if (w < 0.5) return sits;
    if (w < 0.62) return { ...sits, sit: 0, x: up.x, z: up.z, act: 'idle-talking', gear: GEAR.none };
    if (w < 0.72) return { ...up, act: 'idle-foldarms' };
    if (w < 0.82) return { ...up, act: 'mend' };
    if (w < 0.9) return { ...up, act: 'fixing-kneeling' };
    if (k === 1) return { ...up, x: f.x + cos(a) * 1.1, z: f.z + sin(a) * 1.1, yaw: atan2(cos(a), sin(a)), act: 'stir' }; // prettier-ignore
    return { ...up, act: 'idle-subtle' };
  });
}
