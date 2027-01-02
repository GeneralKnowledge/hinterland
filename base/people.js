// The people of a world as someone walking through sees them: where each one is this moment and what they are at. The world
// (base/world.js) says who they are, where they live, what work they do and who is on the road. This only gives it a body.
import { livery } from './livery.js';
import { Aside } from './aside.js';
import { Stops } from './stops.js';
import { Weave } from './weave.js';
import { Makeway } from './makeway.js';
import { Stir } from './stir.js';
import { stroll } from './winding.js';
import { task } from './fieldwork.js';
import { round as rounds, bring, pace } from './rounds.js';
import { Crowd, GEAR, WEAR, SKINS } from './crowd.js';
import { colours } from './homes.js';
import { onTheRoad, outfit, sexOf, withBag } from './clothes.js';
import { stature, ducks } from './stature.js';
import { tinted, found } from './hues.js';
import { hunt } from './pack.js';
import { about, hash, smooth } from './random.js';
import { Laid } from './laid.js';
import { cartAt, LEADS, LONG, lead } from './carts.js';
import { talk } from './talk.js';
import { Brawl, biting, through, rings } from './brawl.js';
import { Wounds, severs } from './wounds.js';
import { helps } from './aids.js';
import { Pieces } from './pieces.js';
import { Doorways } from './doorway.js';
import { shares, round as ring, lane } from './together.js';
import { Dealings } from './dealings.js';
import { fidgets } from './fidgets.js';
import { Gore } from './gore.js';
import { Drops } from './drops.js';
import { stuckIn } from './stuck.js';
import { Errands } from './errands.js';
import { sweep, aimed } from './solid.js';
import { ways, placed, during, speed } from './swing.js';
import { spare } from './spare.js';
import { DROPS } from './plight.js';

const SLOT = 0.03,
  KIND = { human: 0, machine: 2, old: 3 },
  FIGHTS = new Set([
    'raid',
    'assault',
    'taken',
    'skirmish',
    'robbed',
    'feud',
    'rising',
    'fight at the crossing',
  ]),
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);
const LOOK = {
  farmer: [1, 0, GEAR.tool],
  woodcutter: [1, 0, GEAR.tool],
  digger: [1, 0, GEAR.tool],
  gatherer: [0.35, 0, GEAR.basket],
  guard: [0, 0, GEAR.spear],
  merchant: [0, 0, GEAR.none],
  'keeping watch': [0, 0, GEAR.spear],
  'by the fire': [0, 1, GEAR.none],
  'at the door': [0.35, 0, GEAR.none],
  'on their knees': [0, 1, GEAR.none],
};
// Farm work that nobody takes a hoe to.
const NO_HOE = new Set(['reap', 'glean', 'sow', 'stack', 'thresh']);
// Where there is room for a ring of people between the houses, 27 m from the middle. to: which ring, and so from which side to begin looking.
function open(h, to) {
  const kept = (h.rings ??= {});
  if (kept[to]) return kept[to];
  const l = [...h.plots.map(m => [m.x, m.z, Math.hypot(m.w ?? 7, m.d) / 2]), [h.store.x, h.store.z, 5]],
    at = i => [Math.cos(to * 2.4 + i * 0.4) * 27, Math.sin(to * 2.4 + i * 0.4) * 27],
    free = ([x, z]) => Math.min(...l.map(([u, v, r]) => Math.hypot(x - u, z - v) - r));
  let best = at(0);
  for (let i = 1; i < 16 && free(best) < 4; i++) if (free(at(i)) > free(best)) best = at(i);
  return (kept[to] = best);
}

// Which of the houses of a place somebody lives in. n: how many of them stand.
export const houseOf = (p, n) =>
  (p.house ?? (p.partner ? Math.min(p.id, p.partner) : p.parents[0] ? Math.min(...p.parents) : p.id)) %
  Math.max(1, n);

const ROUND = 120, // metres: further off nobody sees whether somebody goes round a tree
  CLOSE = 60, // or through somebody else
  // whoever sits has their knees before them, and whoever has a tub has the tub; two at these stand in each other's arms
  LOW = /^(sit|kneel|darns|beg)/,
  SPREAD = /^(rub|treads|sleeping)/,
  PAIR = /^(hugs|shakeshands|armwrestles)/,
  THINKS = 3, // while the game is thrifty all is thought through for one picture in so many (#haste)
  APART = 60; // or whether anybody has moved in this very picture (#haste)
let turns = 0;
const LINTEL = 1.72; // how high the doors of a village are (door() in handmade.js)
const ARMED = /sword|weapon|swing|slam|thrust|display|reload|spear/; // movements for which a weapon is in the hand
export class People {
  // land: { up(x, z) what is underfoot there, posts: [{ world, road, at(i) }] where crossings are kept, clear(x, z) whether one can camp there }. day: seconds in one.
  constructor(stage, homes, land, { day = 1800, max = 72 } = {}) {
    Object.assign(this, {
      stage,
      homes,
      land,
      secs: day,
      near: 0,
      quiet: 0,
      list: [],
      fray: new Map(),
      lying: [],
      fits: new Map(),
      heard: new Map(),
      said: new Map(),
      led: null, // { has(world, p), show(add) }: those who are not at home because they go with somebody
      donkeys: null, // (party) => whether a donkey pulls its cart, in a game that draws donkeys
    });
    this.crowd = new Crowd(stage, {
      max,
      uFolk: homes.U.uFolk,
      uFire: homes.U.uFire,
      uBounce: homes.U.uBounce,
      mat: homes.mat,
    });
    // what has hit them, or the ground beside them, and stays there
    this.stuck = this.crowd.held && stage.before ? stuckIn(stage, homes.mat) : null;
    this.wounds = new Wounds();
    this.gore = new Gore();
    this.pieces = new Pieces();
    this.pieces.ended = (o, l) => this.gore.piece(o.p, l);
    this.brawls = this.crowd.moves ? new Brawl(this) : null;
    // stage.inWay(x, z, r), given by a game that wants it: the things there that whoever walks goes round (aside.js)
    this.aside = stage.inWay ? new Aside(stage.inWay) : null;
    // stage.walls(x, z, r), given by a game that wants it: whatever stands there, as walker.js has it, so that nobody fights, falls or is shoved through it (stops.js)
    this.blocks = stage.walls ? new Stops(stage.walls) : null;
    // stage.others(people), given by a game that wants it: who and what else is about, [{ id, x, z, r }]. Then everybody finds their way through the others
    // (weave.js). stage.inWall(x, y, z): something stands there that whoever steps aside must not step into.
    // stage.low(x, z, y): tables and stalls near a place, as weave.js wants them.
    this.weave = stage.others
      ? new Weave({ shut: stage.inWall && ((x, z, y) => stage.inWall(x, y, z)), low: stage.low })
      : null;
    // stage.marches(), given by a game that has them: the columns that go through a street just now, [{ id, way, head, tail, wide, cheer }], for whom
    // everybody makes way (makeway.js). Those of a column have `march: true`. this.trodden(o, column), if given, is told who has died under their feet.
    this.makeway = stage.marches
      ? new Makeway({
          shut: (x, z, y) => !!stage.inWall?.(x, y, z),
          up: (x, z) => land.up(x, z),
          trodden: (o, c) => this.trodden?.(o, c),
        })
      : null;
    // Where people mind each other, they also mind it when one of them is shoved, beaten or left lying (stir.js).
    this.stir =
      this.weave && this.brawls ? new Stir(this, { shut: (x, z, y) => !!stage.inWall?.(x, y, z) }) : null;
    // stage.laid, given by a game that wants it: whoever dies stays where they fell until somebody fetches them (laid.js), however many they are. Without it
    // the last sixteen are left lying until the next day.
    this.laid = stage.laid && this.crowd.moves ? new Laid(this) : null;
    this.errands = new Errands(this);
    this.clock = 0;
  }
  // The how many-th of how many they are of those who do the same work there. Settled for the day, so that nobody has to change places at work.
  #part(p, h) {
    const day = Math.floor(h.world?.day ?? 0);
    if (h.parts?.day !== day) h.parts = { day, of: shares(h.world?.at?.(p.home) ?? []) };
    return h.parts.of.get(p.id) ?? [(p.id * 0.618) % 1, 1];
  }
  // A place to be, for someone doing something during one stretch of the day.
  // to: which house they have gone to see somebody at; side: of its door, -1 or 1. Comes back as
  // [x, z, whether it is work, what they look at, the corners on the way in, what those lead into, which work in the fields].
  #spot(
    p,
    h,
    doing,
    k,
    { to = 0, side = 0, round = null, at = null, look = null, way = null, within = null, wide = 2.6 } = {},
  ) {
    const r = i => hash(p.id, k, 880 + i),
      a = r(1) * 6.283,
      // which part of the work is theirs: their own side of the store, their own lane in the field
      [i, n] = this.#part(p, h),
      by = turn =>
        ring(i, n, { turn: hash(Math.round(h.x), Math.floor(h.world?.day ?? 0), 897) + turn, luck: r(1) });
    switch (doing) {
      case 'farmer': {
        if (!h.fields.length) return [h.store.x + 3, h.store.z, 1];
        const f = h.fields[p.id % h.fields.length],
          g = h.fields.filter(q => q.used),
          q = g.length ? g[(Math.floor(i) + (k >> 2)) % g.length] : f,
          job = task(h, q, h.world?.day ?? 0, r(4)),
          u = job ? job.u + (r(2) - 0.5) * (job.wide - 1.2) : (r(2) - 0.5) * 1.7 * q.w,
          v = lane(i, n, r(3)) * 0.85 * q.d,
          [sa, ca] = by(0);
        if (!job)
          return [h.store.x + 3 * sa, h.store.z + 3 * ca, 1, [h.store.x, h.store.z], null, null, 'thresh']; // nothing to do out there
        // what was cut goes to the store, every third time
        if (this.crowd.moves?.uses && (job.work === 'reap' || job.work === 'glean') && k % 3 === 2)
          return [h.store.x + 3.2 * sa, h.store.z + 3.2 * ca, 1, [h.store.x, h.store.z], null, null, 'stack']; // prettier-ignore
        return [q.x + u * q.c + v * q.s, q.z - u * q.s + v * q.c, 1, null, null, null, job.work];
      }
      case 'woodcutter': {
        // not all of them at the pile at once, and there each at a side of it
        const j = k + Math.floor(i),
          [s, c] = by(0.3);
        if (j % 3 === 0)
          return [h.pile.x + 1.9 * s, h.pile.z + 1.9 * c, 1, [h.pile.x, h.pile.z], null, null, 'split'];
        const b =
            (h.side > 0 ? 0 : Math.PI) +
            (hash(p.id, Math.floor(j / 3), 890) - 0.5) * 2.4 +
            (Math.PI / 2) * (p.id % 2 ? 1 : -1) * 0.8,
          q = 60 + 14 * r(3);
        return [Math.cos(b) * q, Math.sin(b) * q, 1];
      }
      case 'digger': {
        const [s, c] = by(0);
        return [h.dig.x + c * 2.3, h.dig.z + s * 2, 1];
      }
      case 'gatherer': {
        const b = p.id * 1.3 + k * 0.35,
          q = 48 + 16 * r(2);
        return [Math.cos(b) * q, Math.sin(b) * q, 1];
      }
      case 'guard':
      case 'keeping watch': {
        const b = p.id * 2.1 + k * 0.7;
        return [Math.cos(b) * 39, Math.sin(b) * 39, 0];
      }
      case 'merchant': {
        const [s, c] = by(0.5);
        return [h.store.x + c * 3, h.store.z + s * 3, 0];
      }
      case 'by the fire': {
        const b = ((p.id * 0.618) % 1) * 6.283;
        return [Math.cos(b) * 2.75, Math.sin(b) * 2.75, 0];
      }
      case 'child':
        return [Math.cos(a) * (5 + 14 * r(2)), Math.sin(a) * (5 + 14 * r(2)), 0];
      case 'leader':
        return k % 2 ? [Math.cos(a) * 7, Math.sin(a) * 7, 0] : [Math.cos(a) * 24, Math.sin(a) * 24, 0];
      case 'asleep':
      case 'ill': {
        const m = h.plots[houseOf(p, Math.min(h.plots.length, h.drawn ?? 3))];
        return [m.x - Math.sin(m.yaw) * (m.d / 2 + 0.3), m.z - Math.cos(m.yaw) * (m.d / 2 + 0.3), 0];
      }
      case 'at the door':
      case 'visiting': {
        const m = h.plots[to % Math.max(1, Math.min(h.plots.length, h.drawn ?? 3))],
          b = m.d / 2 + 1.5,
          c = side * 0.65 || (hash(p.id, 6, 880) - 0.5) * 5,
          x = m.x - Math.sin(m.yaw) * b,
          z = m.z - Math.cos(m.yaw) * b;
        return [x + Math.cos(m.yaw) * c, z - Math.sin(m.yaw) * c, 0, side ? [x, z] : null];
      }
      // A few of them in a ring at the edge of the clearing, each looking to the middle. to: which ring; side: the how many-th of how many, as a part of 1.
      // wide: how far from the middle, if somebody stands in it. act: what they do there, gear: what with.
      case 'gathering': {
        const c = side * 6.283,
          m = round ? [round[0] - h.x, round[1] - h.z] : open(h, to), // round: a place of their own
          q = wide;
        return [m[0] + Math.cos(c) * q, m[1] + Math.sin(c) * q, 0, m];
      }
      // Somewhere of a game's own: at, looking at look. way: the corners they pass on their way in from outside;
      // within: a name for what is inside, so that nobody goes out and in again to get from one spot in it to another.
      // act: what they do there; carry: what they bring; plain: without arms, for a guard at home; seat: what they sit on (seat.js); says: what they tell whoever stops beside them;
      // turns: a round they walk instead of staying, [{ x, z, stay, act, look, carry, fast, up }] as rounds.js has them, up: how high above the ground.
      // live: instead of at and turns, for those who do something together: live(day, secs) says where they are at that very moment, { x, z, yaw, act,
      // look, seat, going, exact, time: how many seconds they have been at the act, where two have to keep together }. secs: how many seconds a day has. The same function for as long as it is the same thing they do.
      case 'there':
      case 'on their knees': {
        const own = ([x, z]) => [x - h.x, z - h.z];
        return [...own(at), 0, look && own(look), way?.map(own), within];
      }
      default:
        return [Math.cos(a) * 9, Math.sin(a) * 9, 0];
    }
  }
  // The door of a village's house nearest to a place (doorway.js).
  #doorAt(x, z) {
    let best = null,
      far = 2;
    for (const h of this.homes.list)
      if (Math.hypot(h.x - x, h.z - z) < 70)
        for (const [i, m] of (h.plots ?? []).entries()) {
          if (i >= (h.drawn ?? 3)) break;
          const at = Math.max(-0.5, Math.min(0.5, m.seed - 0.5)) * m.w * 0.35, // as house() in homes.js has it
            [c, s] = [Math.cos(m.yaw), Math.sin(m.yaw)],
            u = h.x + m.x + at * c - (s * m.d) / 2,
            v = h.z + m.z - at * s - (c * m.d) / 2,
            d = Math.hypot(u - x, v - z);
          if (d < far) ((far = d), (best = { id: `${h.id}:${i}`, x: u, y: this.land.up(u - s * 0.5, v - c * 0.5), z: v, yaw: m.yaw, wide: 1, high: 1.8 })); // prettier-ignore
        }
    return best;
  }
  // Where somebody of a place would be at this moment if nothing had taken them away from it: { x, z, yaw, ... }, or null while they are indoors.
  due(world, p, day) {
    const h = this.homes.list.find(h => h.world === world && h.id === p.home);
    return h ? this.#inPlace(p, h, world, day) : null;
  }
  #inPlace(p, h, world, day) {
    const rite = world.rite?.(p, day);
    if (rite) return this.#rite(p, h, rite, day);
    h.drawn = world.s.places[p.home].houses;
    const off = hash(p.id, 1, 895) * SLOT,
      k = Math.floor((day + off) / SLOT),
      t0 = k * SLOT - off,
      fire = q => (q.k === undefined ? q.doing : 'by the fire'),
      at = world.where(p, t0 + 1e-4),
      from = world.where(p, t0 - SLOT * 0.5),
      now = fire(at),
      was = fire(from);
    if (now === 'travelling' || was === 'travelling') return null;
    const live = at.live?.(day, this.secs),
      left = from.live && from.live !== at.live && from.live(t0, this.secs),
      B = this.#spot(p, h, now, k, live ? { at: [live.x, live.z] } : at),
      A =
        live && from.live === at.live
          ? B
          : this.#spot(p, h, was, k - 1, left ? { at: [left.x, left.z] } : from);
    // Whoever is somewhere in the way of these goes round it: h.shut, [{ x, z, r }] from the middle of the place.
    if (h.shut)
      for (const q of [A, B])
        if (!q[4])
          for (const o of h.shut) {
            const d = Math.hypot(q[0] - o.x, q[1] - o.z);
            if (d < o.r)
              [0, 1].forEach(i => (q[i] = [o.x, o.z][i] + ((q[i] - [o.x, o.z][i]) * o.r) / (d || 1)));
          }
    // With corners on the way, only the leg they are on counts.
    let legs = 0;
    const same = A[4] && B[4] && A[5] === B[5],
      path = [A, ...((!same && A[4]) || []).slice().reverse(), ...((!same && B[4]) || []), B];
    for (let i = 1; i < path.length; i++) legs += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); // prettier-ignore
    const far = legs,
      gone = (day - t0) * this.secs,
      v = Math.max(1.25, far / (SLOT * this.secs * 0.8)),
      u = far < 0.05 || A === B ? 1 : Math.min(1, (gone * v) / far);
    let m = u * far,
      i = 1,
      l = 0;
    for (; i < path.length; i++) {
      l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      if (m <= l || i === path.length - 1) break;
      m -= l;
    }
    // nobody walks along a ruler; where a way with corners is given, that is kept to
    const { dx, dz, ...at0 } = stroll(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1], l ? Math.min(1, m / l) : 1, p.id + k, path.length > 2 ? 0 : 3.5); // prettier-ignore
    let { x, z } = at0;
    if (h.shut && u < 1 && !A[4] && !B[4])
      for (const o of h.shut) {
        const d = Math.hypot(x - o.x, z - o.z);
        if (d < o.r) [x, z] = [o.x + ((x - o.x) * o.r) / (d || 1), o.z + ((z - o.z) * o.r) / (d || 1)];
      }
    const inside = now === 'asleep' || now === 'ill',
      door = Math.min(inside ? far - u * far : 9, was === 'asleep' || was === 'ill' ? u * far : 9); // how far from the door they go in or come out by
    if (u >= 1 && inside) {
      if (!this.fray.has(this.id(world, p))) return null;
      return { x: h.x + x, z: h.z + z, yaw: 0, gear: (LOOK[p.job] ?? [0, 0, GEAR.none])[2], doing: now };
    } // hurt or roused from bed, they are still about
    // with real tools the work goes on in rounds, and nobody comes back with empty hands (rounds.js)
    const uses = this.crowd.moves?.uses && !inside,
      r = q => hash(p.id, k, 860 + q),
      hour = day - Math.floor(day),
      there = now === 'there',
      turns =
        uses &&
        u >= 1 &&
        !B[4] &&
        !live &&
        (there
          ? at.turns?.map(q => ({ ...q, x: q.x - h.x, z: q.z - h.z, look: q.look && [q.look[0] - h.x, q.look[1] - h.z] })) // prettier-ignore
          : rounds(p, h, now, B, r, hour)),
      n = live
        ? u >= 1 && { ...live, x: live.x - h.x, z: live.z - h.z, look: live.look && [live.look[0] - h.x, live.look[1] - h.z] } // prettier-ignore
        : turns && pace(turns, gone - far / v, SLOT * this.secs - far / v);
    if (n) ({ x, z } = n);
    if ((u < 1 || n?.going) && !n?.up) {
      for (const m of h.plots.slice(0, h.drawn)) {
        const c = Math.cos(m.yaw),
          s = Math.sin(m.yaw),
          ex = x - m.x,
          ez = z - m.z,
          a = ex * c - ez * s,
          b = ex * s + ez * c,
          W = m.w / 2 + 0.5,
          D = m.d / 2 + 0.6;
        if (Math.abs(a) < W && Math.abs(b) < D && !(inside && u > 0.9)) {
          const q =
            D - Math.abs(b) < W - Math.abs(a) ? [a, Math.sign(b || 1) * D] : [Math.sign(a || 1) * W, b];
          x = m.x + q[0] * c + q[1] * s;
          z = m.z - q[0] * s + q[1] * c;
        }
      }
      const e = Math.hypot(x, z);
      if (e < 2.2 && now !== 'by the fire') {
        x *= 2.2 / (e || 1);
        z *= 2.2 / (e || 1);
      }
    }
    const yaw =
        u < 1
          ? Math.atan2(-dx, -dz)
          : n && (n.going || !n.look || live)
            ? (n.yaw ??
              (n.look ? Math.atan2(x - n.look[0], z - n.look[1]) : hash(p.id, k + (n.i ?? 0), 896) * 6.283))
            : n
              ? Math.atan2(x - n.look[0], z - n.look[1])
              : now === 'by the fire'
                ? Math.atan2(x, z)
                : B[3]
                  ? Math.atan2(-(B[3][0] - x), -(B[3][1] - z))
                  : hash(p.id, k, 896) * 6.283,
      L = LOOK[now] ?? [0, 0, GEAR.none];
    return {
      x: h.x + x,
      z: h.z + z,
      yaw,
      work: u >= 1 && B[2] ? L[0] : 0,
      sit: u >= 1 ? L[1] : 0,
      gear:
        uses && NO_HOE.has(B[6]) ? GEAR.none : now === 'gathering' && at.gear !== undefined ? at.gear : L[2],
      doing: now,
      task: B[6],
      act: u < 1 ? (uses && ((there && at.carry) || bring([was, A[6]], [now, B[6]], r, hour))) || undefined : n?.act ? n.act : (there || now === 'gathering') && !n?.going ? at.act : undefined, // prettier-ignore
      seat: there && u >= 1 && !n?.going ? (n?.seat ?? at.seat) : undefined,
      says: there || now === 'at the door' ? at.says : undefined, // why somebody stands at their door
      plain: (there && at.plain) || undefined,
      lift: n?.up,
      exact: n?.exact,
      time: n?.time,
      low: door < 1.5 ? LINTEL : undefined,
      under: smooth(1.5, 0.6, door),
    };
  }
  // On the way to where their people go at night, or back from it; nobody sees them while they are there.
  #rite(p, h, { k, back, way, doing }, day) {
    if (k >= 1) return null;
    const long = way.reduce(
        (a, q, i) => a + (i ? Math.hypot(q[0] - way[i - 1][0], q[1] - way[i - 1][1]) : 0),
        0,
      ),
      at = m => {
        m = Math.max(0, Math.min(long, m));
        for (let i = 1; ; i++) {
          const A = way[i - 1],
            B = way[i],
            l = Math.hypot(B[0] - A[0], B[1] - A[1]);
          if (m <= l || i === way.length - 1)
            return [A[0] + ((B[0] - A[0]) * m) / l, A[1] + ((B[1] - A[1]) * m) / l];
          m -= l;
        }
      };
    const a = at(k * long - 1.2),
      b = at(k * long + 1.2),
      c = at(k * long),
      s = back ? -1 : 1,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      off = (p.id % 2 ? 0.45 : -0.45) * smooth(1, 0.95, k),
      [fx, fz] = this.#spot(p, h, 'by the fire', 0),
      e = 1 - smooth(0, 0.14, k);
    return {
      x: c[0] - ((b[1] - a[1]) / l) * off + (h.x + fx - way[0][0]) * e,
      z: c[1] + ((b[0] - a[0]) / l) * off + (h.z + fz - way[0][1]) * e,
      yaw: Math.atan2(-(b[0] - a[0]) * s, -(b[1] - a[1]) * s),
      work: 0,
      sit: 0,
      gear: GEAR.none,
      doing,
      light: p.id % 3 === 0,
    };
  }
  // How someone looks: whose colours, how old, and what a people puts on those who guard it.
  look(world, p, o = {}) {
    const a = world.age(p),
      kin = world.kin(p),
      d = world.def(p.folk),
      tall = stature(p, a, kin),
      arms =
        (p.job === 'guard' && !o.plain) || // plain: a guard by their work, who carries nothing
        (p.job === 'leader' && d.chooses === 'strength'),
      steel = d.arms ?? 0.5;
    let gear = o.gear ?? GEAR.none,
      wear = 0;
    if (arms || o.armed) {
      if ((gear === GEAR.none && o.armed) || (gear === GEAR.spear && !o.ranks))
        // ranks: they march, and all carry the same
        gear =
          hash(p.id, 5, 897) < steel * 0.7
            ? this.brawls && hash(p.id, 8, 897) < 0.22
              ? GEAR.mace
              : GEAR.sword
            : GEAR.spear;
      if (this.brawls && gear !== GEAR.spear && gear !== GEAR.bow && hash(p.id, 9, 897) < 0.25 + steel * 0.6)
        wear += WEAR.shield;
      if (hash(p.id, 6, 897) < steel) wear += WEAR.helmet;
      if (hash(p.id, 7, 897) < steel - 0.2) wear += WEAR.plates;
    }
    const own = p.livery && livery(o.plain || o.gear === GEAR.none ? { ...p.livery, bare: true } : p.livery); // a sworn brother: { to, white } (livery.js)
    if (own) ({ gear, wear } = own.kit);
    if (p.kit) ({ gear, wear } = p.kit); // somebody whose things are settled
    // skin: a whole one of an animal; worn: more of WEAR; wound: 'face' or 'chest'
    if (o.skin) wear |= SKINS[o.skin] ?? 0;
    wear |= (o.worn ?? 0) | (o.wound ? WEAR[o.wound] : 0);
    if (o.plate) wear = (wear | WEAR.plates) & ~WEAR.helmet; // a whole suit of iron, whose helmet goes on when it has to (suited.js)
    const hood = own ? 0 : (p.hood ?? (d.robe ? 4 : KIND[kin] || +(d.hoods || hash(p.id, 4, 897) < 0.3))),
      id = (world.tag ?? 0) * 1e5 + p.id;
    return {
      id,
      p,
      world,
      tall,
      folk: own?.dye ?? p.dye ?? colours(world, p.folk).dye,
      hood,
      // how they hold themselves and go: the dials of takes.js
      manner: kin === 'human' && a > 52 ? { old: 0.9 * smooth(52, 76, a) } : undefined,
      work: 0,
      sit: 0,
      ...o,
      // under a door as low as `low`, in metres, even the young bend
      stoop: Math.max(o.stoop ?? 0, kin === 'human' ? 0.02 + 0.28 * smooth(52, 74, a) + (p.health < 0.6 ? 0.15 : 0) : 0, o.low ? ducks(o.tall ?? tall, o.low) * (o.under ?? 1) : 0), // prettier-ignore
      gear,
      wear,
      tone: this.tone(world, p, o),
      ...(own && { hood, slung: own.slung }),
      // bag: what they have at their side instead of what they mostly have (bags.js)
      fit: own?.fit ?? withBag(o.fit ?? this.fit(world, p, { ...o, hood: o.hood ?? hood, armed: arms || o.armed }), o.bag, gear === GEAR.pack), // prettier-ignore
    };
  }
  // The colours of their skin, hair and eyes (hues.js), as the crowd takes them. Whose parents nobody knows looks like the people of the country they are met in.
  tone(world, p, { tone = hash(p.id, 3, 897), x, z } = {}) {
    return tinted(tone, p.hues ?? found(p, () => world.set?.sun ?? (x === undefined ? 0.3 : ((this.stage.clothes?.(p, { x, z }).warm ?? 0) + 0.35) / 1.05))); // prettier-ignore
  }
  // What they have on (clothes.js): worked out once, and again if their work, their means or their age has moved on. stage.clothes(p, o), given by a game that
  // wants this: what else it knows of them, as outfit() takes it, asked when they are first met; so how warm it is there decides for good.
  // p.bound: the colour of the house they belong to (bound.js), if they do.
  // p.office: what they are in a court of law or at the post, if it has clothes of its own.
  // p.made: the means they had when their clothes were made, if a game remembers it. world.style: the fashion there, { mode, own, set: { id: ... } } as outfit()
  // takes it, own being whoever guards the ruler; another object means that something about it has changed.
  // This is asked for everybody in every frame, so whoever is known already must cost next to nothing.
  fit(world, p, { x, z, hood, armed }) {
    if (!this.stage.clothes || hood > 1) return undefined;
    const id = this.id(world, p),
      { style } = world,
      age = world.age(p),
      trade = p.trade ?? p.job,
      rank = p.rank === undefined ? -1 : Math.round(p.rank * 8),
      sort = (age < 13 ? 1 : age > 58 ? 2 : 0) + (hood ? 4 : 0) + (armed ? 8 : 0);
    let f = this.fits.get(id);
    if (
      f &&
      f.trade === trade &&
      f.rank === rank &&
      f.sort === sort &&
      f.mode === style?.mode &&
      f.set === style?.set[p.id] &&
      f.brought === p.brought &&
      f.bound === p.bound &&
      f.office === p.office
    )
      return f.fit;
    if (!f) {
      if (this.fits.size > 12000) this.fits.clear();
      this.fits.set(id, (f = { made: p.made ?? p.rank, more: this.stage.clothes(p, { x, z }) }));
    }
    const family = p.house ?? Math.min(p.id, p.partner ?? p.id, ...(p.parents ?? []));
    Object.assign(f, {
      trade,
      rank,
      sort,
      mode: style?.mode,
      set: style?.set[p.id],
      brought: p.brought,
      bound: p.bound,
      office: p.office,
    });
    return (f.fit = outfit(id, { trade, rank: p.rank, made: f.made, sex: sexOf(p), age, family, hood: !!hood, armed: !!armed, mode: f.mode, own: style?.own.includes(p.id), set: f.set, brought: p.brought, bound: p.bound, ...(p.office && { office: p.office }), ...f.more }).fit); // prettier-ignore
  }
  // While the game is thrifty (spare.js) not everything is thought through for every picture. 'wait': nobody of them is near, and every third picture is enough
  // (at 60 metres a walker goes less than a dot in the time of three). 'glide': they are, and for two pictures out of three everybody only goes on, limbs and
  // all (#drawn). The time is made up for. '': all of it, as always where somebody fights, pulls a cart close by, or was drawn from somewhere else.
  #haste(dt) {
    const { eye } = this.stage,
      e = (this.stood ??= { x: 1e9, z: 0, n: (turns = (turns + 1) % 6), dt: 0 }),
      apart = (this.list?.[0]?.d ?? Infinity) > APART;
    e.n++;
    if (
      !spare.thrifty ||
      !(dt > 0) ||
      !this.list ||
      this.fray.size ||
      Math.hypot(eye.x - e.x, eye.z - e.z) > 4 ||
      e.dt + dt > (apart ? 0.12 : 0.075) ||
      e.n % THINKS === 0 ||
      (!apart && (this.onDrawn || this.shown || this.list.some(o => o.d < 20 && (o.rig || o.fray)))) // whoever has a last word on a pose has it in every picture
    ) {
      Object.assign(e, { x: eye.x, z: eye.z });
      return '';
    }
    e.dt += dt;
    return apart ? 'wait' : 'glide';
  }
  // In the picture for which it was all thought through they are drawn a third of the way from where they were, and in the next two, the gliding ones, further on, up
  // to where they are now: nobody ever goes too far and has to come back.
  #drawn(list, dt, since) {
    const { crowd } = this,
      { known } = crowd,
      moved = [];
    this.round = (this.round ?? 0) + 1;
    for (const o of list) {
      const k = o.d < 60 && known.get(o.id);
      if (!k) continue;
      const w = (k.was ??= [o.x, o.y, o.z, 0]),
        { x, y, z } = o;
      if (w[3] === this.round - 1 && Math.hypot(x - w[0], z - w[2]) < 7 * dt)
        moved.push([o, w[0], w[1], w[2], x, y, z]);
      w[0] = x;
      w[1] = y;
      w[2] = z;
      w[3] = this.round;
    }
    this.moved = { l: moved, n: 0 };
    this.#glide(list, since);
  }
  #glide(list, since) {
    const { l, n } = this.moved ?? { l: [], n: THINKS },
      a = Math.min(1, (n + 1) / THINKS);
    if (this.moved) this.moved.n++;
    if (a < 1)
      for (const [o, x, y, z, X, Y, Z] of l) {
        o.x = x + (X - x) * a;
        o.y = y + (Y - y) * a;
        o.z = z + (Z - z) * a;
      }
    this.crowd.show(list, since);
    if (a < 1)
      for (const m of l) {
        m[0].x = m[4];
        m[0].y = m[5];
        m[0].z = m[6];
      }
  }
  // Everyone near enough to be seen, and the carts and fires of those on the road.
  update(dt, day, st, playing) {
    const haste = this.#haste(dt),
      apart = (this.list?.[0]?.d ?? Infinity) > APART,
      since = dt; // since the last picture
    if (haste) return haste === 'glide' ? this.#glide(this.list, dt) : undefined;
    dt += this.stood.dt;
    this.stood.dt = 0;
    const { eye } = this.stage,
      { up } = this.land,
      list = [],
      carts = [],
      camps = [],
      seen = 260,
      worlds = (this.worlds = [...new Set(this.homes.list.map(h => h.world))]),
      add = (world, p, o) => {
        const d = Math.hypot(o.x - eye.x, o.z - eye.z);
        if (d > seen || world.age(p) < 1.5) return;
        // y: for whoever stands on a floor; lift: for whoever is up a ladder
        list.push({
          ...this.look(world, p, o),
          d,
          floor: o.y !== undefined,
          y: (o.y ?? up(o.x, o.z)) + (o.lift ?? 0),
        });
      };
    for (const world of worlds) {
      const { s } = world;
      this.#listen(world, day);
      for (const c of s.parties) {
        const w = world.along(c, day),
          d = Math.hypot(w.x - eye.x, w.z - eye.z);
        if (d > seen + 40) continue;
        const fx = -Math.sin(w.yaw),
          fz = -Math.cos(w.yaw),
          camp = w.still && !world.abroad(),
          side = c.free ? 0.15 : hash(c.id, 1, 898) > 0.5 ? 1 : -1;
        let cx = w.x + fz * side * 7,
          cz = w.z - fx * side * 7;
        if (this.land.clear && !this.land.clear(cx, cz)) {
          cx = w.x - fz * side * 7;
          cz = w.z + fx * side * 7;
        }
        if (camp) camps.push({ x: cx, y: up(cx, cz), z: cz });
        const cart = ['trade', 'aid', 'founding', 'mend'].includes(c.kind),
          rig = cart && carts.length < 10 ? {} : null,
          donkey = !!rig && !!this.donkeys?.(c);
        c.who.forEach((id, i) => {
          const p = s.people[id];
          if (!p) return;
          if (camp) {
            const [a, r] = about(c.who.length, c.id)[i];
            return add(world, p, {
              x: cx + Math.cos(a) * 1.7 * r,
              z: cz + Math.sin(a) * 1.7 * r,
              yaw: Math.atan2(Math.cos(a), Math.sin(a)),
              sit: 1,
              party: c,
              doing: 'camp',
            });
          }
          const back = i * 1.7 + (cart && i > 0 ? 2.4 : 0) + (donkey ? (i ? LONG : 0.35) : 0),
            out = (i % 2 ? 0.55 : -0.35) + 0.8 * side + (donkey && !i ? LEADS : 0),
            [loaded, bag] = onTheRoad(p.id),
            armed = c.kind === 'raid' || c.kind === 'war' || c.kind === 'patrol' || c.kind === 'band';
          add(world, p, {
            x: w.x - fx * back - fz * out,
            z: w.z - fz * back + fx * out,
            yaw: w.yaw,
            armed,
            gear:
              armed || p.job === 'guard' ? GEAR.spear : loaded && !(cart && i === 0) ? GEAR.pack : GEAR.none,
            bag: armed || p.job === 'guard' || cart ? undefined : bag,
            party: c,
            doing: c.kind,
            hauls: i === 0 && !donkey ? rig : null, // the hands are on its shafts, where no donkey is between them
            rig: i === 0 ? rig : null,
          });
        });
        if (rig) {
          const out = -0.35 + 0.8 * side,
            stands = camp ? { x: cx + 2.6, z: cz + 1 } : null;
          carts.push(Object.assign(rig, cartAt(`${world.set.name ?? ''} cart ${c.id}`, w, out, up, { donkey, camp: stands }))); // prettier-ignore
        }
      }
    }
    const night = day - Math.floor(day) > 0.7;
    for (const g of this.land.posts ?? [])
      g.world().s.roads[g.road].post.forEach((id, i) => {
        const p = g.world().s.people[id];
        if (p && !(night && i % 2))
          add(g.world(), p, { ...g.at(i), gear: GEAR.spear, doing: 'post', road: g.road });
      });
    for (const h of this.homes.list)
      if (Math.hypot(h.x - eye.x, h.z - eye.z) < seen + 90)
        for (const p of h.world.at(h.id))
          if (!p.away && !this.led?.has(h.world, p)) {
            const o = this.#inPlace(p, h, h.world, day);
            if (o) add(h.world, p, o);
          }
    this.led?.show(add);
    this.more?.(add, day, seen); // whoever else a game has about, who live in no village
    this.#round(list, dt);
    this.makeway?.update(list, this.stage.marches(), this.clock, eye);
    for (const h of this.makeway?.carts ?? []) if (!h.rig && h.phase !== 'taken') carts.push(h); // whoever had it is not there
    this.stir?.update(list, this.clock, dt, st);
    this.#weave(list);
    this.errands.lead(list, dt);
    for (const f of this.fray.values())
      if (f.dies) add(f.world, f.p, { x: f.x, z: f.z, yaw: f.yaw, armed: true, gear: GEAR.spear });
    this.#fight(list, dt, st, playing, night);
    for (let i = list.length; i--;) if (list[i].unseen) list.splice(i, 1); // behind a door (refuge.js)
    for (const l of this.lying)
      if (l.ends) {
        const { x, z, done } = l.ends.update(dt);
        Object.assign(l, { x, z });
        if (l.ends.T) l.yaw = l.ends.yaw;
        if (done && l.ends.T) l.how.plays = l.ends.look.plays; // they stay as they came down
        if (done) l.ends = null;
      }
    if (this.laid) this.laid.show(list, seen);
    else this.lying = this.lying.filter(l => day - l.day < 1.2);
    for (const l of this.laid ? [] : this.lying) {
      const d = Math.hypot(l.x - eye.x, l.z - eye.z);
      if (d < seen)
        list.push({
          ...l.how,
          d,
          x: l.x,
          y: up(l.x, l.z),
          z: l.z,
          yaw: l.yaw,
          work: 0,
          sit: 0,
          down: !l.how.mixes,
          plays: l.ends?.look.plays ?? l.how.plays,
          dead: true,
        });
      if (l.how.mixes) l.how.mixes.limp = Math.min(1, l.how.mixes.limp + dt / 1.5);
    }
    // what they carry about with them of all that has been done to them, and what of them lies about
    this.wounds.day = day;
    for (const o of list) {
      const w = this.wounds.now(o.p);
      if (w)
        ((o.frail = w.frail),
          (o.lost = w.lost.length ? w.lost : null),
          o.d < 60 && this.gore.shows(o.p, w.list, w.lost.length ? w.lost : null, day));
      // what they lost long ago, for whoever keeps that: lostBy(o) gives it as wounds.js has it
      else if (!o.lost && this.lostBy) {
        const l = this.lostBy(o);
        if (l?.length) {
          for (const q of l) this.wounds.lose(o.p, q);
          o.lost = l;
        }
      }
      // and what they go about with because of it, once they are up again (aids.js); old people have a stick
      const old = o.manner?.old ?? 0;
      if ((w || old > 0.5) && !o.dead && !o.piece && o.d < 60) {
        const late = !w || w.lost.length || w.list.some(q => q.care > 0.25 || day - q.day > 0.5);
        o.aids = late ? helps(w, day, o.p.id ?? o.id, { old, free: !o.fray && !o.down }) : null;
        if (o.aids?.crutch && (o.gear === GEAR.tool || o.gear === GEAR.basket)) o.gear = GEAR.none;
      }
    }
    this.pieces.update(dt, up, this.stops, list);
    this.pieces.show(o => list.push(o), eye);
    this.st = st;
    this.#bleed(dt, day, list);
    list.sort((a, b) => a.d - b.d);
    this.#meet(list, dt, st, playing);
    if (this.crowd.held) {
      this.doorways ??= new Doorways((x, z) => this.doorAt?.(x, z) ?? this.#doorAt(x, z));
      this.doorways.update(list, dt, eye);
      this.crowd.also = this.doorways.things;
      if (this.crowd.moves?.uses) {
        fidgets(list, this.clock, day - Math.floor(day), eye);
        this.dealings ??= new Dealings(o => o.sells || o.doing === 'merchant');
        this.dealings.update(list, dt, eye);
      }
    }
    // whoever has nobody to fight wears what they fight with (sheathed.js)
    for (const o of list)
      if (!o.piece)
        o.calm =
          (o.sheathed && 'blade') ||
          ((!o.fray || o.fray === 'back') && !(o.bow?.up > 0 || o.blow || (o.act && ARMED.test(o.act))));
    this.onPlaced?.(list, dt);
    if (spare.thrifty && !apart && !this.onDrawn && !this.shown && !this.fray.size)
      this.#drawn(list, dt, since);
    else {
      this.moved = null;
      this.crowd.show(list, apart ? dt : since);
    }
    this.onDrawn?.();
    this.laid?.settle(dt);
    this.shown?.(dt);
    this.list = list;
    this.carts = carts;
    this.camps = camps;
  }

  // Whoever is on the way somewhere steps round trunks and rocks. Not those with a cart behind them: they are on a road.
  // Blood on people, off them and in the air (gore.js). stage.rain: 0 to 1, if the game says so.
  #bleed(dt, day, list) {
    const { gore, stage, crowd } = this;
    this.atPart ??= (id, part, at) => crowd.stuck(id, { part, at, way: [0, 0, 0] });
    gore.update(dt, list, { days: Math.max(0, day - (this.bled ?? day)), rain: stage.rain, up: this.land.up, at: this.atPart, stains: stage.stains }); // prettier-ignore
    this.bled = day;
    for (const o of list) o.gore ??= gore.get(o.p);
    if (gore.drops.length || this.drops) (this.drops ??= new Drops(stage)).show(gore.drops);
  }
  #round(list, dt) {
    const { aside } = this;
    this.clock += dt;
    if (this.blocks) this.blocks.now = this.clock;
    if (!aside) return;
    for (const o of list) {
      if (o.d > ROUND || o.seat || o.hauls || o.dead || o.lift || o.floor) continue;
      const f = this.fray.get(o.id),
        going = !!o.party || !!o.net;
      if (f || o.sit) {
        if (going) aside.at(o.id, f?.x ?? o.x, f?.z ?? o.z, this.clock);
        continue;
      }
      const [x, z, turn] = aside.step(o.id, o.x, o.z, o.yaw, this.clock, going);
      if (x === o.x && z === o.z && !turn) continue;
      Object.assign(o, { x, z, y: this.land.up(x, z), yaw: o.yaw + turn });
    }
  }
  // Whoever walks finds their way through the others and strays a little from side to side; whoever pulls or leads a cart takes it with them.
  // o.exact: they have to be just where they are said to be,
  // as has whoever dances. o.rig: the cart they are in charge of, as carts.js has it.
  #weave(list) {
    const { weave } = this,
      at = [];
    if (!weave) return;
    weave.begin(this.clock);
    for (const o of list) {
      if (o.d > ROUND || o.dead || o.lift) continue;
      const f = this.fray.get(o.id),
        going = !(
          f ||
          o.sit ||
          o.seat ||
          o.exact ||
          o.down ||
          o.rides ||
          /^(dance|cheer|clapping)/.test(o.act)
        ),
        of = o.party?.id ?? null,
        minds = o.d < CLOSE,
        w = weave.put(o.id, f?.x ?? o.x, f?.z ?? o.z, {
          y: o.y,
          r: o.rig
            ? 0.9
            : o.rides
              ? 0.7
              : o.sprawls || SPREAD.test(o.act)
                ? 0.5
                : o.sit || o.seat || LOW.test(o.act)
                  ? 0.42
                  : 0.27,
          going,
          close: PAIR.test(o.act),
          of,
          heavy: !!o.rig,
          firm: !!o.march || (p => p.job === 'guard' && !o.party)(o.p),
          minds,
        });
      if (going) at.push(o);
      for (const c of o.rig ? [o.rig, o.rig.beast] : [])
        if (c)
          Object.assign(weave.put(`${c.id} ${c === o.rig}`, c.x, c.z, { r: 0.8, of, minds }), {
            ox: w.ox,
            oz: w.oz,
          });
    }
    for (const { id, x, z, r, beast } of this.stage.others(this)) weave.put(id, x, z, { r, beast });
    for (const h of this.makeway?.carts ?? [])
      if (h.phase !== 'taken') weave.put(`${h.id} over`, h.x, h.z, { r: 1 });
    // nobody walks through the ring round a fight (stir.js)
    for (const s of this.stir?.scenes ?? [])
      if (s.kind === 'beating' && !s.over && this.clock - s.t > 1.5)
        weave.put(`ring ${s.id}`, s.x, s.z, { r: 1.7 });
    // nobody treads on the dead
    for (const l of this.lying)
      if (!l.bones && Math.hypot(l.x - this.stage.eye.x, l.z - this.stage.eye.z) < CLOSE)
        for (const k of [-0.45, 0.45])
          weave.put(`lies ${l.how.id} ${k}`, l.x + k * Math.sin(l.yaw), l.z + k * Math.cos(l.yaw), {
            r: 0.35,
          });
    weave.step();
    for (const o of at) {
      const [x, z, turn] = weave.of(o.id),
        p = { x, z };
      if (!o.floor) this.aside?.off(p);
      if (!o.floor && this.blocks && Math.hypot(p.x - o.x, p.z - o.z) > 0.02) this.#steps(o, p);
      const dx = p.x - o.x,
        dz = p.z - o.z,
        rise = this.land.up(p.x, p.z) - this.land.up(o.x, o.z);
      if (o.rig) lead(o.rig, o, dx, dz, turn * 0.7, this.land.up);
      Object.assign(o, {
        x: p.x,
        z: p.z,
        y: o.floor && !(Math.abs(rise) < 0.4) ? o.y : o.y + rise,
        yaw: o.yaw + turn,
      });
    }
  }

  // ---------------------------------------------------------------- blows
  // A fight that happens in the world while someone is there to see it is fought out in front of them, and its dead are left lying until the next day.
  #listen(world, day) {
    const { eye } = this.stage,
      last = this.heard.get(world) ?? 0,
      { log, people } = world.s;
    if (!log.length) return;
    this.heard.set(world, log.at(-1).id);
    if (log.at(-1).id === last) return;
    for (let i = log.length - 1; i >= 0 && log[i].id > last; i--) {
      const e = log[i];
      if (!FIGHTS.has(e.kind) || world.day - e.day > 1) continue;
      const h = this.homes.list.find(h => h.world === world && h.id === e.place),
        at = e.at && Array.isArray(e.at) ? e.at : h && [h.x, h.z];
      if (!at || Math.hypot(at[0] - eye.x, at[1] - eye.z) > 240) continue;
      const a = hash(e.id, 1, 899) * 6.283,
        R = e.at ? 0 : 17,
        X = at[0] + Math.cos(a) * R,
        Z = at[1] + Math.sin(a) * R,
        spot = k => [X + Math.cos(k * 2.4) * (1.5 + k * 0.7), Z + Math.sin(k * 2.4) * (1.5 + k * 0.7)];
      const fell = log.filter(o => o.kind === 'died' && o.why.includes(e.id)).map(o => o.who[0]),
        shown = last && e.sides;
      fell.forEach(
        (o, k) => people[o] && !shown && this.lie(world, people[o], ...spot(k), world.day - (last ? 0 : 0.3)),
      );
      if (!last) continue;
      const c = world.s.parties.find(c => c.last === e.id),
        A = (e.sides?.[0] ?? c?.who ?? []).map(i => people[i]).filter(Boolean),
        B = (
          e.sides
            ? e.sides[1].map(i => people[i]).filter(Boolean)
            : e.at
              ? world.s.parties
                  .filter(o => o !== c && o.last === e.id)
                  .flatMap(o => o.who)
                  .map(i => people[i])
              : h
                ? world.fighters(h.id).filter(p => p.folk !== c?.folk)
                : []
        ).slice(0, 6),
        n = Math.min(A.length, B.length);
      for (let k = 0; k < Math.max(A.length, B.length) && n; k++) {
        const p = A[k % A.length],
          q = B[k % B.length],
          [x, z] = spot(k);
        if (A[k]) this.brawl(world, p, q, x, z, fell.includes(p.id));
        if (B[k]) this.brawl(world, q, p, x + 1.2, z + 0.5, fell.includes(q.id));
      }
    }
  }
  id(world, p) {
    return (world.tag ?? 0) * 1e5 + p.id;
  }
  // dies: the world has already said so. They fight for a while, and then fall.
  brawl(world, p, foe, x, z, dies = false) {
    const was = this.list.find(o => o.id === this.id(world, p));
    if (was) {
      x = was.x;
      z = was.z;
    }
    this.fray.set(this.id(world, p), {
      world,
      p,
      dies,
      x,
      z,
      yaw: 0,
      mode: 'fight',
      foe: this.id(world, foe),
      t: 0,
      next: Math.random(),
      end: dies ? 6 + 9 * Math.random() : 16 + 8 * Math.random(),
    });
  }
  lie(world, p, x, z, day = world.day, yaw = hash(p.id, 9, 899) * 6.283) {
    const { mixes, flips, ends } = this.fray.get(this.id(world, p)) ?? {};
    this.fray.delete(this.id(world, p));
    // whoever is at rest already is somebody else: a game may give the place of one who died to the next
    if (!this.lying.some(l => l.how.p === p && l.how.world === world && !l.pose && !l.bones && !l.old))
      this.lying.push({ how: this.look(world, p, { armed: p.job === 'guard' }), x, z, yaw, day: day + 0.0 });
    // and whoever is still falling goes on falling
    if ((ends?.T || ends?.way?.name === 'chokes') && this.lying.at(-1)?.how.p === p)
      this.lying.at(-1).ends = ends;
    // whoever has lain there for a while stays as they were, only that it goes out of them
    if (mixes && this.lying.at(-1)?.how.p === p)
      Object.assign(this.lying.at(-1).how, { flips, mixes: { ...mixes, kind: DROPS[mixes.kind] ?? mixes.kind, asks: 0, moves: 0, pang: 0 } }); // prettier-ignore
    if (this.lying.length > 16 && !this.laid) this.lying.shift();
  }
  // onPlaced(list, dt), onDrawn(): for a game that has the last word on where somebody is, and on their pose once it is worked out (hinterland/js/borne.js).
  // onRoused(o, f): somebody begins to fight or to run, o as in list and f their entry in fray.
  // Everyone near who is on the side of whoever was struck: some come at the one who did it, the others run.
  alarm(world, folk, x, z, r = 32, who = null) {
    if (world.calm?.(x, z)) return; // nobody minds, here
    this.onAlarm?.(world, x, z); // those who have no body here may still hear of it
    const answers = who && world.answers; // answers(o, who): what o does about it, { how, spares, end }, null for nothing at all
    for (const o of this.list)
      if (o.world === world && o.p.folk === folk && !o.dead && Math.hypot(o.x - x, o.z - z) < r)
        if (!answers) this.rouse(o);
        else {
          const a = answers(o, who);
          if (a === null) continue;
          this.rouse(o, a?.how, a);
          const f = a?.does && this.fray.get(o.id);
          if (f) ((f.does = a.does), (f.for = who.id)); // run, hide or step in, and because of whom
        }
  }
  // spares: they keep what they have in their hands between them, and do not strike. end: for how many seconds.
  rouse(o, how, { spares, end = 40 } = {}) {
    const k = o.id,
      was = this.fray.get(k);
    if (was?.spares && was.mode === 'fight') return void Object.assign(was, { spares, end: was.t + end });
    if (was && ((was.foe === 'you' && was.mode !== 'back') || was.pick)) return; // or somebody who chooses for themselves whom to fight
    const age = o.world.age(o.p),
      brave =
        o.p.job === 'guard' ||
        o.p.job === 'leader' ||
        o.world.kin(o.p) === 'machine' ||
        (o.p.bold > 0.55 && age < 60);
    this.fray.set(k, {
      x: o.x,
      z: o.z,
      yaw: o.yaw,
      mode: how ?? (age > 15 && brave && o.p.health > 0.35 ? 'fight' : 'flee'),
      foe: 'you',
      t: 0,
      next: 0.6 + Math.random(),
      end,
      spares,
    });
    this.onRoused?.(o, this.fray.get(k)); // a game may know more about how that one fights
  }
  // Whoever a blow could be meant for within r: [{ of, id, x, y, z, high: the middle of them above y, yaw, foe: means harm, low: has given up }]. Children are not among them.
  marks(st, r) {
    const l = [];
    for (const o of this.list) {
      if (o.dead || Math.abs(o.x - st.x) > r || Math.abs(o.z - st.z) > r || o.world.age(o.p) < 16) continue;
      if (o.world.friend?.(o.p)) continue;
      const f = this.fray.get(o.id);
      l.push({
        of: this,
        id: o.id,
        x: o.x,
        z: o.z,
        y: o.y,
        high: 1.15 * (o.tall ?? 1),
        yaw: o.yaw,
        foe: f?.mode === 'fight' && (f.foe === 'you' || !!f.pick),
        low: f?.mode === 'down' || !!o.sprawls,
      });
    }
    return l;
  }
  // A blow from the one who is playing. Returns who it reached, if anyone. Children are never reached. mark: one of marks(), who it is meant for:
  // then it reaches them or nobody. blunt: armour is no help.
  // how: { name, long, high, weight }, the movement it was struck with, how far the weapon reaches, how high it is aimed and how heavy it is: then it lands
  // on whatever is in its way (solid.js), and `part` says what. Without it, or for bodies without a pose, it always reaches them.
  struck(st, yaw, reach, hurt, mark, blunt, how) {
    let who = null,
      best = reach + (mark ? 0.4 : 0);
    for (const o of this.list) {
      if ((mark && o.id !== mark.id) || o.dead || o.world.age(o.p) < 16) continue;
      const dx = o.x - st.x,
        dz = o.z - st.z,
        d = Math.hypot(dx, dz),
        a = Math.abs(wrap(Math.atan2(-dx, -dz) - yaw));
      if (d < best && (mark || a < 0.85 || d < 0.7)) {
        best = d;
        who = o;
      }
    }
    if (!who) return null;
    const hit = how && this.#strikes(who, st, yaw, best, how);
    if (hit && (hit.part === 'shield' || hit.part === 'blade')) this.brawls?.seizes(who);
    if (hit)
      return this.landed(who, hit, hurt, {
        weight:
          how.weight * (how.swing && !how.swing.thrust ? Math.max(0.7, Math.min(1.4, hit.fast / 19)) : 1),
        blunt,
      });
    const { world, p } = who,
      led = Object.values(world.s.folks).some(F => F.leader === p.id),
      stop = blunt ? 1 : who.wear & WEAR.plates ? 0.55 : who.wear ? 0.8 : 1,
      down = this.fray.get(who.id)?.mode === 'down',
      dead = world.strike(p, hurt * stop * (down ? 2 : 1));
    this.alarm(world, p.folk, who.x, who.z, 32, who);
    if (dead) {
      this.lie(world, p, who.x, who.z, world.s.hour / 24, who.yaw);
      this.onDeath?.(who, led);
    } else {
      const f = this.fray.get(who.id);
      if (f) {
        f.back = 0.35;
        f.wind = 0;
        f.next = Math.max(f.next, 0.75); // whoever is hit has to find their feet before they strike
        f.bx = (who.x - st.x) / (best || 1);
        f.bz = (who.z - st.z) / (best || 1);
        if (p.health < 0.28) {
          f.mode = 'down';
          f.t = 0;
        }
      }
    }
    return { who, dead, led };
  }
  // What of somebody a blow from whoever is playing meets. They are helped: it always reaches something.
  #strikes(who, st, yaw, d, { name, long, high, swing: S, edge }) {
    const solid = this.crowd.solid(who.id);
    if (!solid) return null;
    const dx = (who.x - st.x) / (d || 1),
      dz = (who.z - st.z) / (d || 1),
      [x, y, z] = solid.head,
      way = S && ways(S),
      hit = solid.blow(
        S
          ? placed(way.ways, { x: st.x, y: st.y, z: st.z }, yaw)
          : aimed(
              sweep(this.crowd.moves, name, long),
              st,
              yaw,
              // at the head: at wherever that is now, for they sway and lean, and a shoulder is close by
              high > 1.5
                ? { x, y, z }
                : {
                    x: who.x,
                    y: Math.max(who.y + 0.12, Math.min(who.y + high * (who.tall ?? 1), solid.high - 0.07)),
                    z: who.z,
                  },
            ),
        0.03,
        way?.at,
      ) ?? {
        part: 'chest',
        side: 0,
        x: who.x - dx * 0.2,
        y: solid.mid[1],
        z: who.z - dz * 0.2,
        dx,
        dy: 0,
        dz,
        when: 0,
      };
    return { ...hit, fx: dx, fz: dz, edge: !!edge, fast: S ? speed(S) : 8 };
  }
  // The same before it does: how long after the moment it should land it will meet mark.
  reaches(mark, st, yaw, how) {
    const o = this.brawls && this.list.find(o => o.id === mark.id);
    return (o && this.#strikes(o, st, yaw, Math.hypot(o.x - st.x, o.z - st.z), how)?.when) || 0;
  }
  // Something from whoever is playing has met one of these: hit says what and where (solid.js), with fx, fz the way from them. The same answer as struck(), and
  // part; stopped: it did no harm; rung: it struck iron.
  landed(who, hit, hurt, { weight = 1, blunt = false, arrow = false, kind } = {}) {
    const { world, p } = who,
      led = Object.values(world.s.folks).some(F => F.leader === p.id),
      wear = Math.max(0, who.wear ?? 0),
      stopped = hit.part === 'shield' || hit.part === 'blade',
      down = this.fray.get(who.id)?.mode === 'down',
      n = stopped ? 0 : hurt * through(hit.part, wear, blunt) * biting(hit.square ?? 1) * (down ? 2 : 1);
    if (who.man) {
      // one of many: battle.js knows what becomes of them
      const off = stopped || arrow ? null : severs(hit, weight, wear),
        k = stopped || arrow || off ? 1 : this.brawls.deep(who, hit, weight, wear, blunt);
      hit.arrow = arrow;
      if (!stopped) this.brawls.marks(who, hit, { n, weight, blunt, by: null, off });
      if (this.fray.has(who.id)) this.brawls.feel(who, hit, { weight, n, arrow });
      const { out } = who.man.battle.struck(who.man, hit, { weight, blunt, arrow, kind, off, k });
      if (out) this.fray.delete(who.id);
      return {
        who,
        dead: who.man.mode === 'dead',
        led: false,
        part: hit.part,
        at: hit,
        stopped,
        rung: rings(hit.part, wear),
      };
    }
    // with bare hands it is a matter between the two of them, and of whoever stands there
    if (!arrow && this.stir?.punched(who, hit, { weight, stopped }))
      return { who, dead: false, led, part: hit.part, at: hit, stopped, rung: rings(hit.part, wear) };
    this.alarm(world, p.folk, who.x, who.z, 32, who);
    const off = !stopped && !arrow && this.brawls && severs(hit, weight, wear),
      k = stopped || arrow || off || !this.brawls ? 1 : this.brawls.deep(who, hit, weight, wear, blunt),
      dead = !stopped && world.strike(p, off ? (off.what === 'head' ? 9 : Math.max(n, 0.35)) : n * k);
    hit.arrow = arrow;
    if (!stopped && this.brawls) this.brawls.marks(who, hit, { n, weight, blunt, by: null, off });
    if (dead) {
      const a = Math.atan2(hit.fx, hit.fz),
        back = Math.abs(wrap(a - who.yaw)) < 1.9; // over backwards, or on their face
      this.lie(world, p, who.x, who.z, world.s.hour / 24, down ? who.yaw : back ? a : a + Math.PI);
      const l = this.lying.at(-1);
      if (l?.how.p === p) {
        l.how.fall = down ? this.fray.get(who.id)?.fell : back ? 'front' : 'behind';
        if (!down && !arrow) this.brawls?.ends(l, Object.assign(hit, { weight, blunt, off }), who.tall);
      }
      this.onDeath?.(who, led);
    } else {
      this.brawls.feel(who, hit, { weight, n, arrow });
      const f = this.fray.get(who.id);
      if (f && !stopped && p.health < 0.28) this.brawls.drop(f, hit);
    }
    return { who, dead, led, part: hit.part, at: hit, stopped, rung: rings(hit.part, wear) };
  }
  // A blow from whoever is playing is on its way to mark, and lands in so many seconds.
  warn(mark, secs, st, { name, long, high, arrow, swing: S }) {
    const o = this.brawls && this.list.find(o => o.id === mark.id);
    if (o)
      this.brawls.warn(
        o,
        secs,
        st.x,
        st.z,
        high,
        arrow ? 0 : S ? -Math.sign(during(S, S.from).tip[0]) : -Math.sign(sweep(this.crowd.moves, name, long).ways[0][1][0]), // prettier-ignore
        arrow ? 0 : 0.35,
        arrow,
        S && {
          swing: S,
          from: () => ({ x: st.x, y: st.y, z: st.z }),
          yaw: () => Math.atan2(st.x - o.x, st.z - o.z),
        },
      );
  }
  // Whoever something small meets between p and q: { of, who, hit }, the nearest of them.
  touch(p, q) {
    let best = null;
    for (const o of this.brawls ? this.list : []) {
      if (o.dead || Math.abs(o.x - p[0]) > 2.5 || Math.abs(o.z - p[2]) > 2.5 || o.world.age(o.p) < 16)
        continue;
      // they have moved since the last look too: somebody who runs at it could be past it otherwise, shield and all
      const f = this.fray.get(o.id),
        k = f ? (this.beat ?? 0) : 0,
        hit = this.crowd.solid(o.id)?.line(k ? [p[0] + (f.vx ?? 0) * k, p[1], p[2] + (f.vz ?? 0) * k] : p, q);
      if (hit && hit.k < (best?.hit.k ?? 9)) best = { of: this, who: o, hit };
    }
    return best;
  }
  // An arrow that was not meant for them, from one of their own: it hurts, and nobody is blamed.
  grazed(who, hit, hurt) {
    const n = hurt * through(hit.part, Math.max(0, who.wear ?? 0), false);
    if (hit.part !== 'shield' && hit.part !== 'blade') {
      who.p.health = Math.max(0.3, who.p.health - n);
      hit.arrow = true;
      this.brawls.marks(who, hit, { n, weight: 0.6, blunt: false, by: null, off: null });
    }
    this.brawls.feel(who, hit, { weight: 0.6, n, arrow: true });
  }
  // Something has stuck in their shield. A throwing spear in it drags it down, and before long they let go of it.
  laden(who, kind) {
    const f = this.fray.get(who.id);
    if (kind === 'dart' && f && !who.man) this.brawls.laden(f);
  }
  // Somebody throws themselves at mark, going that way. Whether they went down.
  tackled(mark, dx, dz) {
    const o = this.brawls && this.list.find(o => o.id === mark.id);
    if (!o) return null;
    if (!this.fray.has(o.id) && this.stir?.push('you', o, dx, dz, 1)) return o;
    this.alarm(o.world, o.p.folk, o.x, o.z);
    return this.brawls.floor(o, dx, dz) ? o : null;
  }
  // Shoved by whoever is playing, that way. hard: 0..1
  pushed(mark, dx, dz, hard) {
    const o = this.stir && this.list.find(o => o.id === mark.id);
    return o && this.stir.push('you', o, dx, dz, hard) ? o : null;
  }
  // One whose blow was turned aside: they have to find their feet again.
  stagger(o) {
    const f = this.fray.get(o.id);
    if (!f) return;
    f.wind = 0;
    f.next = 1.7;
    f.stun = 1.2;
    f.open = 1.4;
    f.push = 2.6;
    f.back = 0.3;
    f.bx = Math.sin(f.yaw) * 0.8;
    f.bz = Math.cos(f.yaw) * 0.8;
  }
  // friend(o), given by a game: whether that one has a reason of their own not to begin on the traveller.
  #fight(list, dt, st, playing, night) {
    const at = new Map(list.map(o => [o.id, o])),
      { up } = this.land;
    for (const o of list)
      if (
        playing &&
        !this.fray.has(o.id) &&
        o.d < 20 &&
        (o.p.job === 'guard' || (o.party && ['raid', 'war', 'patrol', 'band'].includes(o.party.kind))) &&
        (o.world.you(o.p.folk) < -0.45 ||
          (o.world.def(o.p.folk).wants.apart &&
            !(night && o.sit) &&
            o.d < 9 &&
            o.world.you(o.p.folk) < 0.2)) &&
        !st.out &&
        !this.friend?.(o)
      )
        this.rouse(o, 'fight');
    this.beat = Math.min(0.06, dt);
    if (this.brawls) return this.brawls.update(list, dt, st);
    this.hunted = 0;
    const packs = this.packs(at, dt, st);
    for (const [id, f] of this.fray) {
      const o = at.get(id);
      f.t += dt;
      if (!o || (o.p.dead && !f.dies) || f.t > f.end + 30) {
        this.fray.delete(id);
        continue;
      }
      if (f.dies && f.t > f.end) {
        this.lie(f.world, f.p, f.x, f.z, f.world.s.hour / 24, f.yaw);
        o.d = 1e9;
        continue;
      }
      let tx = o.x,
        tz = o.z,
        v = 0;
      const foe = f.foe === 'you' ? st : (this.fray.get(f.foe) ?? at.get(f.foe)),
        D = foe ? Math.hypot(foe.x - f.x, foe.z - f.z) : 99;
      o.doing = f.mode === 'fight' ? 'fighting' : f.mode;
      if (f.gear === undefined)
        f.gear =
          o.gear === GEAR.spear || o.gear === GEAR.sword || o.gear === GEAR.tool
            ? o.gear
            : o.world.def(o.p.folk).unarmed
              ? GEAR.none
              : hash(o.p.id, 5, 897) < 0.5
                ? GEAR.sword
                : GEAR.tool;
      if (f.mode === 'fight') {
        if (!foe || D > (f.foe === 'you' ? 45 : 90) || f.t > f.end || (f.foe === 'you' && st.out))
          f.mode = 'back';
        else {
          if (f.foe === 'you') this.hunted++;
          if (packs.has(f)) {
            // moved already, with the others
            Object.assign(o, {
              x: f.x,
              z: f.z,
              y: up(f.x, f.z),
              yaw: f.yaw,
              sit: 0,
              work: 0,
              act: undefined,
            });
            Object.assign(o, { fray: f.mode, wind: f.wind, fours: true, gear: GEAR.none, call: 0 });
            if (packs.get(f)) this.onBlow?.(o, 0.1 * (0.7 + 0.6 * Math.random()));
            o.stung = f.back > 0;
            if (f.back > 0) f.back -= dt;
            continue;
          }
          tx = foe.x;
          tz = foe.z;
          v = D > 1.65 ? 4.1 : 0;
          o.gear = f.gear;
          f.yaw = Math.atan2(-(foe.x - f.x), -(foe.z - f.z));
          o.work = D < 2.6 ? 1 : 0;
          if (D < 2 && f.next - dt < 0.45) {
            f.wind = 0.45;
          }
          o.wind = f.wind;
          if (D < 2 && (f.next -= dt) < 0) {
            f.wind = 0;
            f.next = 1.1 + 0.9 * Math.random();
            if (f.foe === 'you') {
              o.x = f.x;
              o.z = f.z;
              this.onBlow?.(o, (o.world.kin(o.p) === 'old' ? 0.26 : 0.13) * (0.7 + 0.6 * Math.random()));
            } else if (foe) {
              foe.back = 0.25;
              foe.bx = (foe.x - f.x) / D;
              foe.bz = (foe.z - f.z) / D;
              this.onClash?.(f.x, f.z);
            }
          }
        }
      }
      if (f.mode === 'flee') {
        if (f.t > 14 || D > 60) f.mode = 'back';
        else {
          tx = f.x + ((f.x - st.x) / (D || 1)) * 9 + Math.sin(id + f.t) * 3;
          tz = f.z + ((f.z - st.z) / (D || 1)) * 9;
          v = 4.7;
        }
      }
      if (f.mode === 'down') {
        o.down = true;
        if (f.t > 20) {
          f.mode = 'flee';
          f.t = 0;
        }
      }
      if (f.mode === 'back') {
        v = 1.5;
        if (Math.hypot(tx - f.x, tz - f.z) < 0.6 || f.t > f.end + 25) {
          this.fray.delete(id);
          continue;
        }
      }
      o.stung = f.back > 0;
      if (f.back > 0) {
        f.back -= dt;
        f.x += f.bx * 2.6 * dt;
        f.z += f.bz * 2.6 * dt;
      } else if (v) {
        let dx = tx - f.x,
          dz = tz - f.z;
        const d = Math.hypot(dx, dz) || 1;
        dx /= d;
        dz /= d;
        for (const [k, g] of this.fray)
          if (k !== id) {
            const a = f.x - g.x,
              b = f.z - g.z,
              e = Math.hypot(a, b);
            if (e < 1.1 && e > 0.01) {
              dx += (a / e) * 0.8;
              dz += (b / e) * 0.8;
            }
          }
        const go = Math.min(v * dt, d);
        f.x += dx * go;
        f.z += dz * go;
        this.aside?.off(f);
        this.blocks?.keep(f, o.y, dt, { goes: true });
        if (f.mode !== 'fight') f.yaw = Math.atan2(-dx, -dz);
      }
      o.x = f.x;
      o.z = f.z;
      o.y = up(f.x, f.z);
      o.yaw = f.yaw;
      o.sit = 0;
      o.fray = f.mode;
      if (f.mode !== 'fight') o.work = 0;
    }
  }
  // Whoever steps aside from where they would be steps against a wall, and not into it.
  #steps(o, p) {
    const q = { x: p.x, z: p.z, walled: { x: o.x, z: o.z, free: true, side: 0, hugs: 0, stuck: 0 } },
      { blocks } = this;
    // (somebody who stands in a doorway or behind a stall is not moved about by it)
    if (blocks.in(o.x, o.y, o.z)) return;
    blocks.keep(q, o.y, 0);
    p.x = q.x;
    p.z = q.z;
  }
  // Those who hunt together (`pack` in what their people are like) are moved together. Comes back as a list of them, and whether their leap has just arrived.
  packs(at, dt, st) {
    const all = new Map(),
      by = new Map(),
      was = this.prey ?? st,
      k = dt > 0 ? 1 / dt : 0,
      v = [(st.x - was.x) * k, (st.z - was.z) * k],
      fast = Math.hypot(...v) > 12 ? 0 : 1; // put somewhere else, not run there
    this.prey = { x: st.x, z: st.z };
    for (const [id, f] of this.fray) {
      const o = at.get(id);
      if (
        f.mode !== 'fight' ||
        f.foe !== 'you' ||
        !o ||
        o.p.dead ||
        f.stun > 0 ||
        f.flat > 0 ||
        f.back > 0 ||
        f.t > f.end ||
        st.out
      )
        continue;
      if (!o.world.def(o.p.folk).pack || Math.hypot(f.x - st.x, f.z - st.z) > 45) continue;
      (by.get(o.p.folk) ?? by.set(o.p.folk, []).get(o.p.folk)).push(f);
    }
    for (const l of by.values()) {
      const bit = hunt(l, { x: st.x, z: st.z, vx: v[0] * fast, vz: v[1] * fast }, dt);
      for (const f of l) all.set(f, bit.includes(f));
    }
    return all;
  }
  // Stand by someone and they look up; stay, and they say what is on their mind.
  #meet(list, dt, st, playing) {
    let who = null,
      best = 3.1;
    for (const o of list) {
      if (o.id === this.talks && !o.sit && !o.seat) {
        // a page is open on which they are spoken with; whoever opened it says so, and takes it back
        o.work = o.look = 0;
        o.yaw = Math.atan2(-(st.x - o.x), -(st.z - o.z));
        continue;
      }
      if (o.dead || o.down || o.busy) continue; // busy: with something that is not left for a stranger
      const d = Math.hypot(o.x - st.x, o.z - st.z);
      if ((d < 7 && o.doing !== 'child') || d < 4) {
        const a = wrap(Math.atan2(-(st.x - o.x), -(st.z - o.z)) - o.yaw);
        o.look = Math.abs(a) < 2 ? -a : 0;
        if (d < best && playing && !o.fray) {
          best = d;
          who = o;
        }
      }
    }
    const slow = Math.hypot(st.x - (this.px ?? st.x), st.z - (this.pz ?? st.z)) < 0.9 * dt + 1e-4;
    this.px = st.x;
    this.pz = st.z;
    this.quiet = Math.max(0, this.quiet - dt);
    this.near = who && slow ? this.near + dt : 0;
    if (!who) {
      this.now = null;
      return;
    }
    if (this.near > 0.7 && this.quiet <= 0) {
      const n = this.said.get(who.id) ?? 0,
        line = (n % 2 ? null : who.says) ?? who.world.talk?.(who, n) ?? talk(who.world, who, n);
      this.said.set(who.id, n + 1);
      this.now = who.id;
      // '' from a world: they have nothing to say just now
      const old = (this.lately ??= []);
      if (!line || old.includes(line)) return void (this.quiet = 6); // and nobody has to hear the same again while it is still in their ear
      old.push(line);
      if (old.length > 14) old.shift();
      this.quiet = 4.5 + line.length * 0.045;
      this.onSay?.(line, this.quiet - 0.4, who);
    }
    if (this.now === who.id && !who.party && !who.fray) {
      who.work = 0;
      who.yaw = who.sit || who.seat ? who.yaw : Math.atan2(-(st.x - who.x), -(st.z - who.z));
      who.look = 0;
    }
  }
}
