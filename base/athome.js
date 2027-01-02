// The people of a house whose door stands open: who sits at which place at the table, who is at the fire, who sleeps in which bed. The room says where one
// can do what (the spots of household.js), whoever keeps the people says what each is at, and from one to the next they walk round the furniture.
//   const home = new AtHome();  home.update(now, dt, l) → [{ id, x, y, z, yaw, act, seat }, ...] in the world, for People (y: their floor)
//   now: that of base/within.js; l: [{ id, at: 'cook', 'table', 'hearth', 'sleep' or 'leave', or 'does' for something they stand at: act, secs: how long ago they came in, eats: false when there is nothing on the table }]
// Nothing of it is kept: when the door is shut for good they are where the hour has them.
import { hash } from './random.js';
import { toWorld } from './within.js';

const WALK = 1.05,
  { hypot, atan2, min, PI } = Math,
  // what they do in a place where somebody sits, by what brought them there
  DOES = {
    table: ['sup', 'sup', 'sup', 'bread', 'drink'],
    hearth: ['sitting-idle', 'whittle', 'sitting-talking', 'sitting-idle', 'drink'],
  },
  // where to look for room, the best first: which spots, and how many of them are at a table
  WANTS = {
    cook: [['cook'], ['sit', false], ['sit', true], ['floor']],
    table: [['sit', true], ['sit', false], ['floor'], ['work'], ['cook'], ['pray']],
    hearth: [['sit', false], ['sit', true], ['work'], ['floor'], ['cook'], ['pray']],
    sleep: [['sleep'], ['floor'], ['sit', false]],
    does: [['floor'], ['work'], ['cook'], ['sit', false]], // something for which one stands
  };

// Free floor where somebody can sit down who has found no seat: near the table or the fire, and with room about them.
function floors(all) {
  // in a house of several rooms only in the one behind the front door
  const plan = all.parts?.[0] ?? all,
    { room, spots, items } = plan,
    xs = room.pts.map(p => p[0]),
    zs = room.pts.map(p => p[1]),
    [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
    mid = plan.hearth ?? items.find(o => o.kind === 'table') ?? { x: (x0 + x1) / 2, z: (z0 + z1) / 2 },
    l = [];
  for (let x = x0 + 0.5; x < x1 - 0.4; x += 0.35)
    for (let z = z0 + 0.5; z < z1 - 0.4; z += 0.35) {
      const way = plan.route(plan.start, [x, z]);
      // the last step of a way goes to the place itself, from the nearest free floor
      if (!way || way.length < 2 || hypot(way.at(-2)[0] - x, way.at(-2)[1] - z) > 0.16) continue;
      if (hypot(x - plan.start[0], z - plan.start[1]) < 0.9) continue;
      if (spots.some(s => hypot(s.x - x, s.z - z) < 0.62)) continue;
      l.push({ act: 'floor', x, z, yaw: atan2(x - mid.x, z - mid.z), d: hypot(x - mid.x, z - mid.z) });
    }
  l.sort((a, b) => a.d - b.d);
  const out = [];
  for (const s of l) if (out.every(q => hypot(q.x - s.x, q.z - s.z) > 0.8)) out.push(s);
  return out;
}
// Where somebody would be found who hides in here: the free places furthest from the door, [{ x, z, yaw towards it }] in the house's own frame.
export function corners(plan) {
  const [x, z] = plan.start;
  return floors(plan)
    .map(s => ({ x: s.x, z: s.z, yaw: atan2(s.x - x, s.z - z), d: hypot(s.x - x, s.z - z) }))
    .sort((a, b) => b.d - a.d);
}
const places = new WeakMap();
// Who has which place: [{ ...spot, does }] in the order of l, or null where there is none left. A place somebody has already is theirs for as long as it suits.
export function seated(plan, l, had = new Map()) {
  if (!places.has(plan)) places.set(plan, [...plan.spots, ...floors(plan)]);
  const all = places.get(plan),
    taken = new Set(),
    out = l.map(o => {
      const s = had.get(o.id);
      if (!s || s.for !== o.at || taken.has(s.spot)) return null;
      taken.add(s.spot);
      return s;
    });
  l.forEach((o, i) => {
    if (out[i] || o.at === 'leave') return;
    for (const [act, table] of WANTS[o.at] ?? WANTS.hearth) {
      const s = all.find(q => q.act === act && !taken.has(q) && (table === undefined || !!q.table === table));
      if (!s) continue;
      taken.add(s);
      out[i] = { spot: s, for: o.at };
      return;
    }
  });
  return out;
}
const n = id => (typeof id === 'number' ? id : [...String(id)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 1e6); // prettier-ignore
// What somebody does in a place: { act, seat, up: how high over the floor they lie }
export function doing({ spot: s, for: at }, id, eats = true, act = null) {
  if (at === 'does' && act) return { act };
  const pick = l => l[Math.floor(hash(n(id), 1, 2041) * l.length)];
  if (s.act === 'sleep') return { act: 'sleeping', up: s.high, turn: PI };
  if (s.act === 'cook') return { act: at === 'cook' ? 'pot' : 'idle-subtle' };
  if (s.act === 'sit')
    return { act: at === 'cook' ? 'sitting-idle' : pick(DOES[eats ? at : 'hearth'] ?? DOES.hearth), seat: [s.seat, 0.17] }; // prettier-ignore
  if (s.act === 'floor') return { act: at === 'sleep' ? 'sleeping' : at === 'table' && eats ? 'munch' : 'sit-ground-idle' }; // prettier-ignore
  if (s.act === 'pray') return { act: 'pray' };
  return s.seat ? { act: 'sitting-idle', seat: [s.seat, 0.17] } : { act: 'idle-foldarms' };
}
export class AtHome {
  constructor() {
    this.known = new Map(); // id: { spot, for, x, z, way, gone }
    this.of = null;
  }
  update(now, dt, l) {
    const { plan, h } = now;
    if (this.of !== plan) {
      this.known.clear();
      this.of = plan;
    }
    const first = !this.known.size,
      ids = new Set(l.map(o => o.id));
    for (const k of this.known.keys()) if (!ids.has(k)) this.known.delete(k);
    const got = seated(plan, l, this.known),
      out = [];
    l.forEach((o, i) => {
      let k = this.known.get(o.id);
      const g = got[i],
        to = o.at === 'leave' ? plan.start : g && [g.spot.x, g.spot.z];
      if (!to) return;
      if (!k) {
        // who has only just come in comes from the door
        const from = (o.secs < 5 && !first) || o.secs < 1.5 ? plan.start : to;
        this.known.set(o.id, (k = { x: from[0], z: from[1], yaw: g?.spot.yaw ?? 0, way: null, to: from }));
      }
      if (hypot(k.to[0] - to[0], k.to[1] - to[1]) > 0.01) {
        k.way = (plan.route([k.x, k.z], to) ?? [[k.x, k.z], to]).slice(1);
        k.to = to;
      }
      k.spot = g?.spot;
      k.for = o.at;
      let go = WALK * min(dt, 0.2);
      while (k.way?.length && go > 0) {
        const [x, z] = k.way[0],
          d = hypot(x - k.x, z - k.z);
        if (d > 0.02) k.yaw = atan2(k.x - x, k.z - z);
        const m = min(1, go / (d || 1e-6));
        k.x += (x - k.x) * m;
        k.z += (z - k.z) * m;
        go -= d;
        if (m === 1) k.way.shift();
      }
      if (k.way?.length) now.pass?.(k.x, k.z);
      const walks = k.way?.length > 0,
        { act, seat, up = 0, turn = 0 } = walks || !g ? {} : doing(g, o.id, o.eats, o.act),
        [x, z] = toWorld(h.d, k.x, k.z);
      out.push({ id: o.id, x, z, y: h.d.y + up, yaw: (walks || !g ? k.yaw : g.spot.yaw + turn) + h.d.yaw, act, seat, home: true }); // prettier-ignore
    });
    return out;
  }
}
