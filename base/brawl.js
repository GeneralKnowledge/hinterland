// People who fight, one step after another: closing in, going round each other, striking, warding off, being hit, going down on one knee, being knocked
// flat and getting up again. What a blow does follows from what it meets (solid.js): a shield or a blade in its way stops it, a helmet turns an edge, a
// hurt leg leaves somebody limping or on one knee and still swinging. Works on the entries of People.fray; only for crowds whose bodies have poses of
// their own (moves.js).
// An entry can say more about how somebody fights: fists: with bare hands, whatever they carry, and they go back to what they were doing afterwards; takes: how many
// blows they stand, where no harm is done (no world.harm), and onDown(f) when that was the last; mild: they only practise, and pull every blow; keep(f): puts them back inside whatever walls there are.
import { GEAR, WEAR } from './crowd.js';
import { BLOWS, LANDS } from './moves.js';
import { Solid, entry, sweep, aimed, raised, BEFORE } from './solid.js';
import { hash } from './random.js';
import { severs } from './wounds.js';
import { opens, skin } from './gore.js';
import { ROUND } from './medley.js';
import { LIES, Plight, headOf, howOf, near } from './plight.js';
import { tread } from './tread.js';
import { lifts, quick, strong } from './frail.js';
import { choose, follow } from './aiming.js';
import { about, speed, during, kindOf, ways, placed, stops } from './swing.js';
import { shoots, blocked, NEAR as CLOSE } from './archery.js';
import { ACTS } from './acts.js';
import { longOf, pushed } from './acting.js';
import { Down, Topples, wayDown } from './ends.js';
import { SHED } from './shed.js';
import { Grapples, held } from './grapple.js';
import { Pains } from './pains.js';
import { Gives } from './gives.js';
import { Piles } from './piles.js';
import { Refuge } from './refuge.js';
import { open as openings, flow } from './flows.js';
import { mangles } from './crushed.js';
import { Leaps, errs } from './leap.js';
import { lays } from './flight.js';
import { burden, fresh, costs, comes, notices, means, WAYS } from './wits.js';

const HURL = ACTS.throws.flings,
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  chance = () => Math.random(),
  between = (a, b) => a + (b - a) * Math.random(),
  // by what is in the hand: how far it reaches beyond the hand, how near they come, how heavy a blow of it is, whether an edge or not, seconds between blows
  ARMED = {
    [GEAR.none]: { long: 0, near: 1.15, weight: 0.55, blunt: true, rest: [0.5, 1.3] },
    [GEAR.tool]: { long: 0.8, near: 1.45, weight: 1.15, both: true, heavy: true, rest: [1, 2] },
    [GEAR.spear]: { long: 1.4, near: 2.2, weight: 0.8, both: true, pierces: true, rest: [0.8, 1.7] },
    [GEAR.pike]: { long: 3.1, near: 3.5, weight: 0.85, both: true, pierces: true, rest: [0.9, 1.9] },
    [GEAR.sword]: { long: 0.93, near: 1.65, weight: 0.8, point: true, rest: [0.7, 1.6] },
    [GEAR.mace]: { long: 0.68, near: 1.45, weight: 1.25, blunt: true, heavy: true, rest: [1, 1.9] },
  },
  AIMS = [
    ['chest', 1.22],
    ['head', 1.58],
  ];
const LOW = ['chest', 0.25];
const RING = 8; // how many who have learnt it can get at one at the same time
for (const k in SHED) ARMED[k] = SHED[k].blow;
export const armed = gear => ARMED[gear] ?? ARMED[GEAR.none];
// How much of a blow comes through to somebody: by the part, and what is worn there.
export function through(part, wear, blunt) {
  const k = { head: 1.55, neck: 3.2, chest: 1, belly: 0.95, arm: 0.6, leg: 0.6 }[part] ?? 1;
  if (part === 'head' && wear & WEAR.helmet) return k * (blunt ? 0.75 : 0.25);
  if ((part === 'chest' || part === 'belly' || part === 'arm') && wear & WEAR.plates)
    return k * (blunt ? 0.8 : 0.42);
  return k;
}
// How much of a blow is left when it does not come straight on: square is 1 when it does, 0 when it only slides past.
export const biting = square => (square < 0.3 ? 0.12 : square < 0.55 ? 0.55 : 1);
export const rings = (part, wear) =>
  (part === 'head' && !!(wear & WEAR.helmet)) ||
  ((part === 'chest' || part === 'belly') && !!(wear & WEAR.plates));

// Whether they went there, and were not put somewhere else.
const playing = (st, x, z) => x !== undefined && Math.hypot(st.x - x, st.z - z) < 2;

const BOARDS = WEAR.shield | WEAR.tall;
const FALLEN = 1.9; // seconds until they have come to lie there
// How much worse than any other a blow is that opens somebody up: opens in gore.js.
const DEEP = { shoulder: 4, skull: 9, neck: 9, belly: 1.8, leg: 1.7, arm: 1.5, hand: 0.6 };
// Pulled over forwards, and up again: how long each takes (acts.js).
const OVER = longOf('pulledover'),
  UP = longOf('getsup') * 0.9;
export class Brawl {
  constructor(people) {
    this.people = people;
    this.kits = new Map(); // what those had who have lost something of it in a fight
    this.clock = 0;
    this.flowed = {}; // how often each of flows.js was done
    this.gives = new Gives(this); // arms that go from one to another
    this.pains = new Pains(this); // what a hurt leg does to each
    this.grips = new Grapples(this);
    this.piles = new Piles(people); // who has whoever is playing by the arms
    this.refuge = new Refuge(people); // where those go who run away
    this.leaps = new Leaps(this); // what champions do about spears, and how they come at somebody
  }
  get moves() {
    return this.people.crowd.moves;
  }
  skill(o) {
    return this.#able(o) * fresh(this.people.fray.get(o.id)?.wind ?? 1);
  }
  #able(o) {
    const { p } = o,
      w = this.people.wounds.now(p);
    // a head that rings, or one eye gone, and they misjudge everything
    // whoever has lost something and lived knows what it costs, and makes fewer mistakes
    const was = this.people.wounds.tells(p)?.knows ?? 0;
    if (w) return Math.min(0.97, this.#skill(o) + 0.25 * was) * (1 - 0.4 * (w.frail.head ?? 0)) * (this.people.wounds.has(p, 'eye') ? 0.85 : 1); // prettier-ignore
    return this.#skill(o);
  }
  #skill(o) {
    const { p } = o;
    return (
      p.skill ??
      (p.job === 'guard' || p.job === 'commander'
        ? 0.7
        : p.job === 'leader'
          ? 0.65
          : o.party || o.armed
            ? 0.5
            : 0.12 + 0.25 * (p.bold ?? 0.3))
    );
  }
  // How much of an arm is of no use to them, 0 to 1, and how quick they still are with what is in their hand (frail.js). side: -1 left, 1 right.
  sore(o, side) {
    const w = this.people.wounds.now(o.p);
    return w ? 1 - lifts(w, side) : 0;
  }
  quick(o) {
    const w = this.people.wounds.now(o.p);
    return w ? quick(w) : 1;
  }
  strong(o) {
    const w = this.people.wounds.now(o.p);
    return w ? strong(w) : 1;
  }
  leg(p, more = 0) {
    const { wounds } = this.people;
    if (more) wounds.add(p, chance() < 0.5 ? 'legL' : 'legR', more);
    return wounds.leg(p);
  }
  shielded(o, f) {
    return !!(Math.max(0, o.wear ?? 0) & (WEAR.shield | WEAR.tall)) && (!!f.post || !armed(f.gear).both);
  }

  // ---- being struck at
  // A blow is on its way to o and lands in so many seconds: they may see it coming. x, z: where it comes from; high: how high it is aimed; side: from which
  // side it comes, as they see it. hard: 0 to 1, how hard it is to read.
  // arrow: there is no stepping out of its way, only putting something up.
  // by: { swing, from, yaw }: what comes exactly, if it is one of swing.js.
  warn(o, secs, x, z, high, side, hard = 0, arrow = false, by = null, weight = 0.8) {
    const f = this.people.fray.get(o.id);
    if (arrow && f?.ward?.shield) return void (f.hold = secs + 0.3); // it stays up
    if (
      !f ||
      f.mode !== 'fight' ||
      f.flat > 0 ||
      f.sees > 0 ||
      f.tug ||
      (arrow && (f.stun > 0 || f.open > 0))
    )
      return;
    if (f.lands > 0 && f.lands < 0.25) return; // busy with a blow of their own
    if (Math.abs(wrap(Math.atan2(f.x - x, f.z - z) - f.yaw)) > 1.1) return;
    f.sees = secs + 0.1;
    const board = this.shielded(o, f);
    if (arrow) {
      const s = this.skill(o) * (1 - 0.45 * hard);
      if (!board || chance() > (1 - 0.85 * this.sore(o, -1)) * s * 1.6)
        return void (f.ward && !board && (f.ward = null));
      f.lands = 0;
      f.blow = null;
      f.ward = this.#ward(
        o,
        f,
        side,
        chance() < 0.45 + 0.5 * s ? (high > 1.45 ? 1 : high < 0.7 ? -1 : 0.15) : 0.15,
      );
      f.hold = secs + 0.3;
      return;
    }
    // how soon they see what it is, and have something there: who strikes, who is struck at, and how much breath and arm are left to them (wits.js)
    const s = this.skill(o),
      late = Math.max(0, f.open ?? 0, f.stun ?? 0) * 0.8,
      when =
        late + notices(secs, hard, s, { board, sore: this.sore(o, board ? -1 : 1) }) + between(-0.04, 0.04);
    if (when > secs + 0.04) return void (f.ward && !board && (f.ward = null)); // too late for that one
    const at = Math.max(0, when - (board ? 0.03 : 0.1));
    f.notes = { in: at, at, secs, spare: secs - when, x, z, high, side, by, s, weight }; // prettier-ignore
  }
  // They have seen it: out of its way, or something into it.
  #notes(o, f) {
    const { secs, spare, x, z, high, side, by, s, weight } = f.notes,
      left = secs - f.notes.at,
      board = this.shielded(o, f),
      bare = f.gear === GEAR.none || f.fetch > 0;
    f.notes = null;
    if (f.mode !== 'fight' || f.stun > 0 || f.flat > 0 || f.tug) return;
    if (f.lands > 0 && f.lands < left + 0.04) return; // their own is there first, or as soon
    f.lands = 0;
    f.blow = null;
    // what is too heavy for a blade, or for an arm that is tired out, is better not there; and whoever is quick would rather have it miss
    const room = !f.post && !f.battle && !(f.kneel || f.lame) && left > (f.fetch > 0 ? 0.12 : 0.2);
    if (
      room &&
      (bare || (!board && (weight > 1 || (f.tired ?? 0) > 0.6)) || (f.means === 'circles' && spare > 0.03))
    ) {
      f.hop = 0.42;
      f.ward = null;
      const d = Math.hypot(f.x - x, f.z - z) || 1;
      f.hx = (f.x - x) / d;
      f.hz = (f.z - z) / d;
      f.once = { name: 'dodge-back', rate: 1.9 };
      return;
    }
    if (bare) return;
    // whoever has a little time also sees how high it comes
    const up = high > 1.45 ? 1 : high < 0.7 ? -1 : 0.15;
    f.ward = this.#ward(o, f, side, spare > 0.02 || s > 0.5 ? up : 0.15);
    if (by) {
      // held where it will come through, or where they think it will
      const off = 0.02 + 0.2 * (1 - Math.min(1, s));
      Object.assign(f.ward, { by, err: [between(-off, off), between(-off, off), between(-off, off) * 0.4] });
      this.#holds(o, f);
      f.ward.long = armed(f.gear).long;
    }
    f.ward.spare = spare;
    f.hold = left + 0.3;
  }
  // What they hold up goes with the blow that comes, as long as that can still change.
  #holds(o, f) {
    const { by, err } = f.ward,
      q = stops(by.swing, by.from(), by.yaw(), this.#me(o, f), f.yaw);
    for (let i = 0; i < 3; i++) q.at[i] += err[i];
    f.ward.stops = q;
  }
  #ward(o, f, side = 0, high = 0.15) {
    return { shield: this.shielded(o, f), both: armed(f.gear).both, side, high };
  }
  // What o feels of something that has met them. hit: from Solid, with dx, dz the way it went; weight: 1 is a good blow. n: how much harm it did.
  // Returns whether it was stopped.
  feel(o, hit, { weight = 1, n = 0, arrow = false } = {}) {
    const f = this.people.fray.get(o.id),
      l = Math.hypot(hit.dx, hit.dz) || 1,
      dx = hit.dx / l,
      dz = hit.dz / l,
      stops = hit.part === 'shield' || hit.part === 'blade',
      wear = Math.max(0, o.wear ?? 0),
      rung = rings(hit.part, wear);
    if (!f) return stops;
    f.jolt = { part: hit.part, side: hit.side, dx, dz, force: weight * (stops ? 0.45 : rung ? 0.75 : 1) };
    // pushed along the way it went, and away from whoever did it
    const px = dx * 0.5 + (hit.fx ?? dx) * 0.8,
      pz = dz * 0.5 + (hit.fz ?? dz) * 0.8;
    if (stops) {
      if (!arrow) this.#wears(o, f, hit, weight);
      if (!arrow) {
        f.back = 0.12 * weight;
        f.push = 1.6 * weight;
        f.bx = px;
        f.bz = pz;
      }
      f.next = Math.min(f.next, between(0.15, 0.5)); // an answer comes soon after
      // holding against one after another wears the arm out
      f.tired =
        (f.tired ?? 0) + (f.post ? 0.35 : 1) * (arrow ? 0.1 : weight * (hit.part === 'shield' ? 0.3 : 0.42));
      // and some are too heavy to hold against at all, for a blade sooner than for a shield
      const held = (hit.part === 'shield' ? 1.75 : 1.2) * (0.8 + 0.4 * this.skill(o)) * (f.post ? 2 : 1) * (1 - 0.3 * Math.min(1, f.tired)); // prettier-ignore
      if (f.tired > 1 || (!arrow && weight > held)) {
        f.tired = 0;
        f.open = 0.95;
        f.ward = null;
        f.next = Math.max(f.next, 0.9);
      }
      // a mace does not have to get past it: it goes through the arm into the knees, and some go down under it
      if (!arrow && weight > 0.95 && !f.iron && !f.kneel) {
        const k = this.#shaken(o, f, 0.7 * weight);
        if (k > 1.6) this.floor(o, px, pz);
        else if (k > 0.85) this.#reels(o, f, px, pz, 0.45);
      }
      return true;
    }
    // whatever they were doing is over, as of now; in the middle of a turn they stay the way they had got to
    if (f.lands > 0 && f.blow?.swing?.round) f.yaw += about(f.blow.swing, f.blow.swing.lands - f.lands);
    f.ward = f.blow = f.close = f.slid = null;
    f.lands = f.hop = f.hold = 0;
    if (f.once && !f.once.stay) f.once = null;
    if (f.tug) this.grips.hurt(f, weight, n);
    f.stung = 0.3;
    f.back = 0.2 + 0.12 * weight;
    f.push = arrow ? 0.9 : 2.3 * weight;
    f.bx = px;
    f.bz = pz;
    // nobody swings straight after that
    f.stun = Math.max(
      f.stun ?? 0,
      0.35 + 0.45 * weight * (hit.part === 'head' || hit.part === 'neck' ? 1.35 : 1) * (rung ? 0.7 : 1),
    );
    f.next = Math.max(f.next, f.stun + between(0.1, 0.5));
    if (hit.part === 'leg') this.#legs(o, f);
    // and whether they keep their feet: how hard it was, and how well they stood
    const k = arrow
      ? 0
      : this.#shaken(o, f, weight * (hit.part === 'head' ? 1.15 : hit.part === 'arm' ? 0.75 : 1));
    if (!f.kneel && k > 1.6 && hit.part !== 'leg') this.floor(o, px, pz);
    // half up again, and struck once more
    if (f.flat > 0 && weight > 0.8 && !arrow && (f.over ? f.over.E?.T.stands : f.flat < 0.9)) {
      f.flat = 0;
      f.over = null;
      this.floor(o, px, pz);
    }
    if (!(f.flat > 0) && k > 0.62) this.#reels(o, f, px, pz, f.stun);
    return false;
  }
  // How much a blow has them off their balance, with what the ones before it had left: at 1.6 they fall.
  #shaken(o, f, weight) {
    const firm = (0.75 + 0.35 * this.skill(o)) * (1 - 0.45 * Math.min(1, this.lame(o, f))) * (Math.max(0, o.wear ?? 0) & WEAR.plates ? 1.15 : 1) * (f.post ? 2.5 : 1) * (f.lands > 0 || f.hop > 0 ? 0.85 : 1); // prettier-ignore
    return (f.shaken = (f.shaken ?? 0) + weight / firm);
  }
  // Thrown against somebody: nobody goes through anybody. They come to a stop there, and the other one feels it.
  #bumps(id, f, v) {
    const { fray } = this.people,
      l = Math.hypot(f.bx, f.bz) || 1;
    for (const [k, g] of fray) {
      if (g === f || k === id || g.mode === 'down' || g.flat > 0) continue;
      const x = g.x - f.x,
        z = g.z - f.z,
        d = Math.hypot(x, z);
      if (d > 0.75 || d < 0.01 || (x * f.bx + z * f.bz) / (d * l) < 0.45) continue;
      const heavy = Math.min(1, v / 3);
      f.x -= (x / d) * (0.75 - d) * 0.6;
      f.z -= (z / d) * (0.75 - d) * 0.6;
      f.push *= 0.25;
      if (g.bumped === f && g.bumpedAt > g.t - 0.5) continue;
      Object.assign(g, { bumped: f, bumpedAt: g.t });
      if (heavy < 0.35 || g.iron) continue;
      g.jolt = { part: 'chest', side: 0, dx: x / d, dz: z / d, force: 0.7 * heavy * (g.post ? 0.5 : 1) };
      if (g.lands > 0 && !g.post) ((g.lands = 0), (g.blow = null), (g.stun = Math.max(g.stun ?? 0, 0.25)));
      if (!(g.back > 0)) Object.assign(g, { back: 0.12, push: 1.6 * heavy * (g.post ? 0.3 : 1), bx: x / d, bz: z / d }); // prettier-ignore
    }
  }
  // Knocked a few steps out of the way they stood, whichever way it came from: from behind they stumble on, from the side they go sideways.
  #reels(o, f, x, z, stun = 0.4) {
    if (f.post || f.kneel || f.lame || f.tug || f.iron || f.mode !== 'fight' || f.flat > 0 || f.gives) return;
    const { name, mirror } = pushed(f.yaw, x, z, false);
    f.ward = f.blow = f.close = null;
    f.lands = 0;
    f.stun = Math.max(f.stun ?? 0, stun);
    f.next = Math.max(f.next, f.stun + 0.1);
    f.reel = { name, mirror, t: 0, until: Math.min(longOf(name), 0.5 + 0.9 * f.stun), n: (this.reeled = (this.reeled ?? 0) + 1) }; // prettier-ignore
  }
  // What stops a blow suffers for it. A shield splits after so many, an axe opens it sooner; a sword is struck out of a hand that is tired, hurt or was never
  // taught to hold it.
  #wears(o, f, hit, weight) {
    if (hit.part === 'shield') {
      f.board = (f.board ?? 1) - 0.035 * weight * (hit.edge ? 1.3 : 1) * (hit.splits ?? 1) * ((o.wear ?? 0) & WEAR.tall ? 0.6 : 1); // prettier-ignore
      if (f.board > 0) return;
      const it = this.loses(o, f, hit, true);
      if (it) it.broken = true;
      f.board = 1;
      f.bare = true;
      f.open = 0.5;
    } else if (
      (f.loose =
        (f.loose ?? 0) +
        0.16 * weight * (1.35 - this.skill(o)) * (1 + 2 * this.sore(o, 1)) * ((f.tired ?? 0) > 0.6 ? 2 : 1)) >
      1
    ) {
      f.loose = 0;
      this.loses(o, f, hit);
    }
  }
  #legs(o, f, dt = 0) {
    const v = f.battle ? f.leg : this.leg(o.p);
    if (f.iron) return;
    f.lame = v > 0.2;
    f.kneel = false;
    this.pains.update(o, f, v, dt);
  }
  // They do not get up again.
  stays(o, f) {
    const { lies, side } = f.pain,
      hit = { part: 'leg', side, dx: Math.sin(f.yaw), dz: Math.cos(f.yaw) };
    f.pain = null;
    f.flat = 0;
    if (f.battle) {
      f.battle.settles(f, hit, lies);
      this.people.fray.delete(o.id);
    } else {
      const { x, z, yaw } = f;
      this.drop(f, hit);
      Object.assign(f, {
        ends: null,
        x,
        z,
        yaw,
        lies,
        t: FALLEN + 0.01,
        fell: lies === 'belly' ? 'behind' : 'front',
      });
    }
  }
  // What they do down there: hold what is hurt, turn over, drag themselves away from whoever did it. Which of it follows from where they were struck.
  #lies(o, f, dt) {
    const { wounds } = this.people,
      hurts = wounds.now(o.p)?.frail ?? {},
      worst = Object.keys(hurts).sort((a, b) => hurts[b] - hurts[a])[0],
      M = (f.mixes ??= { round: chance() * 7, limp: 0, moves: 0, asks: 0 }),
      life = o.p.health ?? 0;
    f.falls = f.fell === 'behind' ? 'behind' : 'front';
    if (!f.sore || M.of !== worst) {
      M.of = worst;
      const part = { l: 'leg', a: 'arm', b: worst === 'belly' ? 'belly' : 'chest', h: 'head' }[worst?.[0]] ?? f.hit?.part ?? 'chest', // prettier-ignore
        side = worst?.endsWith('R') ? 1 : worst?.endsWith('L') ? -1 : f.hit?.side || 1;
      M.sore = f.sore = { part, side, cut: part === 'arm' && wounds.has(o.p, 'arm', side), how: howOf(f.hit && { ...f.hit, part }), lost: o.p.lost }; // prettier-ignore
      // one who was struck in the back may have no use of the legs
      f.legs ??= part === 'leg' || (part === 'chest' && f.falls === 'behind' && f.hit && !f.hit.blunt && chance() < 0.3) ? 0 : 1; // prettier-ignore
    }
    f.lies ??= f.falls === 'behind' ? 'belly' : f.sore.part === 'belly' ? 'curled' : f.sore.part === 'leg' ? 'sits' : chance() < 0.3 ? 'curled' : 'back'; // prettier-ignore
    // whoever did it, if they are still standing there
    if (!((f.looks = (f.looks ?? 0) - dt) > 0)) {
      f.looks = 0.7;
      const you = f.foe === 'you' && this.v ? { x: this.px, z: this.pz } : null,
        up = [...this.people.fray.values()].filter(q => q !== f && q.mode === 'fight' && Math.abs(q.x - f.x) < 4 && Math.abs(q.z - f.z) < 4), // prettier-ignore
        by = up.filter(q => q.p?.folk !== o.p.folk);
      f.looms = near(f, you ? [...by, you] : by, 3.4);
      f.sees = up.length > by.length;
    }
    f.plight ??= new Plight(f, o.p.id ?? 0);
    f.plight.step(dt, { strength: 0.1 + life * 1.5, foe: f.looms, help: f.sees });
    f.fell = f.falls;
    M.kind = f.rolls ? 'curled' : f.lies;
    M.behind = M.kind === 'curled' && (f.rolls ? (LIES[f.rolls.to].ahead ? -1 : 1) * (f.rolls.half ? 1 : -1) : headOf(f)) > 0; // prettier-ignore
    Object.assign(M, f.plight.shows());
    M.weak = Math.max(0, Math.min(1, 1 - life * 2.2));
    const k = 1 - Math.exp(-dt * 3);
    M.moves += ((f.crawl ? 1 : 0) - M.moves) * k;
    M.asks += ((f.asks ? 1 : 0) - M.asks) * k;
    M.round += ((f.crawl ?? 0) * dt) / ROUND;
    o.flips = f.flips ?? 0;
    return M;
  }
  // It runs out of them. Now and then it stops in time: somebody has bound it, or it was not as bad as it looked.
  #bleeds(o, f, dt) {
    f.ran = (f.ran ?? 0) + dt;
    if (f.ran > 12 && !f.bound) {
      f.bound = true;
      if (chance() < 0.2) return void (f.bleeds = 0);
    }
    if (o.p.health - f.bleeds * dt > 0.02) o.p.health -= f.bleeds * dt;
    else {
      f.bleeds = 0;
      if ((o.world.harm ?? o.world.strike)?.(o.p, 9, null)) this.#dead(o, f);
    }
  }
  // Knocked off their feet, that way.
  floor(o, dx, dz, secs = between(1.1, 1.8)) {
    const f = this.people.fray.get(o.id);
    if (!f || f.flat > 0 || f.mode === 'down') return false;
    if (f.mild && chance() > 0.12) return false; // whoever only practises lets go before the other one falls
    const E = this.#topples(o, f, { ...f.jolt, dx, dy: 0, dz }, { weight: 0.9 * (f.jolt?.force ?? 1), awake: true, tone: 0.25 + 0.4 * chance() }); // prettier-ignore
    if (E) {
      f.blow = f.ward = f.notes = f.reel = f.close = f.once = null;
      f.lands = f.hop = f.back = f.shaken = 0;
      f.over = { E, lies: secs * 0.6 };
      f.flat = 3;
      f.next = 3.3;
      if (chance() < 0.12) this.leg(o.p, between(0.08, 0.35));
      return true;
    }
    f.flat = secs + 1.05;
    f.blow = f.ward = null;
    f.lands = f.hop = 0;
    f.back = 0.45;
    f.push = 3.4;
    f.bx = dx;
    f.bz = dz;
    f.reel = f.close = null;
    f.next = f.flat + between(0.3, 0.9);
    // from in front they go over backwards; from behind on to their face, and from the side sideways: nobody turns round first to fall the usual way
    const way = pushed(f.yaw, dx, dz, true);
    f.yaw = way.yaw;
    if (way.name !== 'fallsback' || chance() < 0.4) {
      const L = longOf(way.name);
      f.once = null;
      f.over = { t: 0, name: way.name, mirror: way.mirror, long: L, lies: L + secs * 0.5 };
      f.flat = f.over.lies + UP;
      f.next = f.flat + between(0.3, 0.9);
      if (chance() < 0.12) this.leg(o.p, between(0.08, 0.35));
      return true;
    }
    f.once = { name: 'hit-knockback', from: 0.13, to: 0.62, rate: 1.35, stay: true };
    // now and then an ankle does not take it well
    if (chance() < 0.12) this.leg(o.p, between(0.08, 0.35));
    return true;
  }

  // Off their feet the way the blow went, from however they stood (tumble.js), where that is known and they are not one of a battle.
  #topples(o, f, hit, how) {
    const pose = !f.battle && !f.lift && this.people.crowd.posed?.(o.id);
    if (!pose) return null;
    const ring = [];
    for (const g of this.people.fray.values()) if (g !== f && g.mode !== 'down' && !(g.flat > 0) && Math.hypot(g.x - f.x, g.z - f.z) < 3) ring.push({ x: g.x, z: g.z, r: 0.2 }); // prettier-ignore
    return new Topples(pose, { x: f.x, z: f.z, yaw: f.yaw, tall: o.tall }, hit, { ...how, vx: f.vx, vz: f.vz, who: chance(), ring, stops: this.people.blocks && ((x, y, z, was) => this.people.blocks.out(x, y + o.y, z, was)) }); // prettier-ignore
  }
  // Dragged forwards off their feet, by what they would not let go of.
  pulledOver(o, dx, dz) {
    const f = this.people.fray.get(o.id);
    if (!f || f.flat > 0 || f.mode === 'down') return false;
    const lies = between(0.5, 1.1);
    this.floor(o, dx, dz, lies + OVER + UP - 1.05);
    f.once = null;
    f.yaw = Math.atan2(-dx, -dz);
    f.push = 2.4;
    f.over = { t: 0, name: 'pulledover', long: OVER, lies: OVER + lies };
    return true;
  }

  // ---- one step for everybody
  update(list, dt, st) {
    const { people } = this,
      { fray } = people,
      at = new Map(list.map(o => [o.id, o]));
    this.clock += dt;
    this.st = st;
    people.hunted = 0;
    // who is nearest to whom: only so many can get at one at a time, the others go round and wait
    const crowds = new Map();
    for (const [id, f] of fray) {
      if (f.mode !== 'fight') continue;
      if (f.battle && f.foe !== 'you') {
        f.turn = true;
        continue;
      }
      const foe = this.#foe(f, st, at);
      if (!foe) continue;
      f.D = Math.hypot(foe.x - f.x, foe.z - f.z);
      (crowds.get(f.foe) ?? crowds.set(f.foe, []).get(f.foe)).push([f.D - (f.turn ? 0.7 : 0), id, f]);
    }
    for (const [who, l] of crowds) {
      l.sort((a, b) => a[0] - b[0]);
      l.forEach(([, , f], i) => (f.turn = i < 2));
      if (who === 'you') this.#rings(l, st, at, dt);
    }
    // how fast whoever is playing goes, for those who shoot at them
    if (dt > 0 && playing(st, this.px, this.pz)) {
      const k = 1 - Math.exp(-dt * 6),
        v = (this.v ??= [0, 0]);
      v[0] += ((st.x - this.px) / dt - v[0]) * k;
      v[1] += ((st.z - this.pz) / dt - v[1]) * k;
    } else if (dt > 0) this.v = [0, 0];
    this.px = st.x;
    this.pz = st.z;
    this.packs = people.packs(at, dt, st);
    // once it is over they fetch what they need from wherever they had it
    for (const [id, { p, was }] of this.kits)
      if (!fray.has(id)) {
        this.kits.delete(id);
        if (!p.dead && !people.wounds.has(p, 'arm')) p.kit = was;
      }
    this.grips.update(dt, at, st);
    this.piles.update(dt, st);
    this.refuge.update(dt, st);
    this.gives.update(dt, at);
    for (const [id, f] of fray) this.#one(id, f, at.get(id), at, dt, st);
    this.grips.after();
    this.gives.after();
    this.piles.after(dt, at, st);
    for (const [id, f] of fray)
      if (!f.battle && (f.flat > 0 || f.mode === 'down')) this.#trodden(at.get(id), f, dt, st);
  }
  // Down among the feet of the others (tread.js): they do not get up as long as that goes on.
  #trodden(o, f, dt, st) {
    const { people } = this;
    if (!o || o.dead) return;
    const feet = [];
    for (const q of people.fray.values()) if (q !== f && q.mode !== 'down' && !(q.flat > 0) && Math.hypot(q.x - f.x, q.z - f.z) < 2.2) feet.push(q); // prettier-ignore
    if (this.v && Math.hypot(st.x - f.x, st.z - f.z) < 2.2)
      feet.push({ x: st.x, z: st.z, vx: this.v[0], vz: this.v[1] });
    if (!feet.length && !(f.press > 0) && !(f.air < 1)) return;
    const can = !!o.world.harm,
      end = tread(f, feet, dt, {
        ahead: f.mode === 'down' && f.fell === 'behind' ? -1 : 1,
        prone: f.mode === 'down' ? f.mixes?.kind === 'belly' : chance() < 0.5,
        wet: people.wet ?? 0,
        what: (n, part) => {
          people.wounds.add(o.p, { head: 'head', chest: 'back', belly: 'belly', leg: chance() < 0.5 ? 'legL' : 'legR', arm: chance() < 0.5 ? 'armL' : 'armR' }[part] ?? 'back', n * 1.2); // prettier-ignore
          if (o.p.health > n + 0.06) o.p.health -= n;
          if (o.p.health < 0.28 && f.mode === 'fight') this.drop(f, { part, side: 0, dx: 0, dz: 1 });
        },
        trips: q => q.p && !q.battle && this.floor({ id: people.id(q.world, q.p), p: q.p }, q.vx, q.vz),
      });
    if (f.flat > 0 && f.press > 0) f.flat = Math.max(f.flat, 1.1);
    if (end && can && o.world.harm(o.p, 9, null)) this.#dead(o, f);
  }
  // Three or more who have learnt to fight together do not wait for each other: they stand all round whoever it is, and strike at the same moment.
  #rings(l, st, at, dt) {
    for (const [, , f] of l) f.place = undefined;
    const all = l.filter(([, id, f]) => {
      const o = at.get(id);
      return o && f.D < 14 && !f.spares && !f.bow && !f.lead && !f.kneel && !(f.flat > 0) && f.gear !== GEAR.none && !f.fists && this.skill(o) >= 0.6; // prettier-ignore
    });
    // with their fists it needs no learning: they are all round whoever it is, only not at the same moment
    const mob = l.filter(([, id, f]) => f.fists && !f.spares && f.D < 9 && !(f.flat > 0) && at.has(id));
    if (mob.length > 2) return this.#round(mob.slice(0, RING), st, f => (f.turn = f.turn || f.D < 1.9));
    this.press = (this.press ?? 1) - dt;
    if (all.length < 3) return;
    const ring = all.slice(0, RING);
    this.#round(ring, st, f => (f.turn = true));
    if (this.press > 0) return;
    const there = ring
      .map(q => q[2])
      .filter(f => f.D < armed(f.gear).near + 0.55 && !(f.stun > 0) && !(f.open > 0) && !(f.lands > 0) && !(f.hop > 0)); // prettier-ignore
    if (there.length < 3) return;
    this.press = between(1.7, 2.8);
    for (const f of there) {
      f.next = Math.min(f.next, between(0, 0.16));
      f.waits = 0;
      f.dared = true;
    }
  }
  // Each a place of their own round st, as near as can be to where they are now.
  #round(ring, st, turn) {
    const n = ring.length,
      by = ring.map(([, , f]) => [Math.atan2(f.x - st.x, f.z - st.z), f]).sort((a, b) => a[0] - b[0]),
      off = by.map(([a], i) => a - (i / n) * 6.2831853),
      mid = Math.atan2(off.reduce((s, a) => s + Math.sin(a), 0), off.reduce((s, a) => s + Math.cos(a), 0)); // prettier-ignore
    by.forEach(([a, f], i) => {
      f.place = mid + (i / n) * 6.2831853;
      f.aside = wrap(f.place - a);
      turn(f);
    });
  }
  #foe(f, st, at) {
    if (f.battle && f.foe !== 'you') return f.battle.foe(f);
    return f.foe === 'you' ? st : (this.people.fray.get(f.foe) ?? at.get(f.foe));
  }
  #one(id, f, o, at, dt, st) {
    const { people } = this,
      { fray, land } = people;
    f.t += dt;
    if (!o || (o.p.dead && !f.dies) || f.t > f.end + 30) return void fray.delete(id);
    if (f.dies && f.t > f.end) {
      people.lie(f.world, f.p, f.x, f.z, f.world.s.hour / 24, f.yaw);
      o.d = 1e9;
      return;
    }
    if (f.gear === undefined) {
      // somebody from the street who steps in has their hands, and what they had in them; against bare hands nobody of them needs more
      const comes = f.does === 'step in' && o.p.job !== 'guard';
      if (comes && !((people.me?.().gear ?? GEAR.none) > GEAR.none)) f.fists = true;
      f.gear = f.fists
        ? GEAR.none
        : [GEAR.spear, GEAR.pike, GEAR.sword, GEAR.tool, GEAR.mace, GEAR.bow].includes(o.gear) ||
            o.gear in SHED
          ? o.gear
          : o.p.kit
            ? o.p.kit.gear
            : comes || o.world.def(o.p.folk).unarmed
              ? GEAR.none
              : hash(o.p.id, 5, 897) < 0.5
                ? GEAR.sword
                : GEAR.tool;
      // some of those who carry a spear have two more of them to throw (People.throwers: how many of them)
      if (f.darts > 0) [f.own, f.gear] = [f.gear, GEAR.spear];
      else if (people.throwers && !f.battle && f.gear === GEAR.spear && hash(o.p.id, 11, 897) < people.throwers) f.darts = 2; // prettier-ignore
      f.vx = f.vz = 0;
      f.way = chance() < 0.5 ? -1 : 1;
      if (f.champion) this.leaps.begins(f);
      this.#legs(o, f);
    }
    f.tired = Math.max(0, (f.tired ?? 0) - dt * 0.16);
    f.shaken = Math.max(0, (f.shaken ?? 0) - dt * 0.7);
    f.loose = Math.max(0, (f.loose ?? 0) - dt * 0.06);
    if (f.notes && (f.notes.in -= dt) <= 0) this.#notes(o, f);
    if (!f.battle) {
      f.load = burden(Math.max(0, o.wear ?? 0));
      const v = Math.hypot(f.vx ?? 0, f.vz ?? 0);
      f.wind = Math.min(1, (f.wind ?? o.p.wind ?? 1) + dt * (f.lands > 0 ? 0 : comes(f.load) * (v < 1 ? 1.3 : v < 2.5 ? 0.8 - 3 * f.load : -0.1 - f.load))); // prettier-ignore
    }
    if (f.ditch > 0 && !f.battle && (f.ditch -= dt) <= 0) this.loses(o, f, null, true);
    if (f.reels > 0 && (f.reels -= dt) <= 0) this.drop(f, f.hit);
    if (f.bleeds > 0 && !f.battle) this.#bleeds(o, f, dt);
    for (const k of ['stun', 'open', 'sees', 'stung', 'hold', 'hop', 'shy']) if (f[k] > 0) f[k] -= dt;
    if (this.refuge.moves(id, f, o, st, dt)) return;
    // whoever was hit up there comes down
    if (f.lift > 0 && !f.battle) {
      f.lift = Math.max(0, f.lift - (f.sinks = (f.sinks ?? 0) + 9.8 * dt) * dt);
      if (!f.lift) f.sinks = 0;
    }
    if (this.packs.has(f)) return this.#hunts(f, o, this.packs.get(f), land);
    let foe = this.#foe(f, st, at);
    if (f.pick && !f.tug && f.mode === 'fight' && (!foe || (f.look = (f.look ?? 0) - dt) < 0)) {
      f.look = between(0.8, 1.6);
      f.foe = f.pick(f, o) ?? f.foe;
      foe = this.#foe(f, st, at);
    }
    const D = foe ? Math.hypot(foe.x - f.x, foe.z - f.z) : 99,
      A = armed(f.gear),
      reach = f.reach ?? (f.foe === 'you' ? 45 : 90);
    o.doing = f.mode === 'fight' ? 'fighting' : f.mode;
    let tx = o.x,
      tz = o.z,
      vx = 0,
      vz = 0,
      turn = 0,
      led = null;
    if (f.mode === 'fight') this.#legs(o, f, dt);
    if (f.pain?.how === 'lies' && f.mode === 'fight') {
      o.plays = f.pain.plays ?? o.plays;
      if (f.pain.mixes) o.mixes = this.#lies(o, f, dt);
    }
    if (
      f.mode === 'fight' &&
      (f.empty || (f.bare && (!armed(f.gear).both || f.gear === GEAR.spear))) &&
      !f.kneel &&
      !(f.flat > 0) &&
      !f.gives &&
      !f.tug &&
      !f.picks &&
      !(f.stun > 0) &&
      (f.begs = (f.begs ?? 0) - dt) < 0
    ) {
      f.begs = 0.35;
      this.gives.asks(o, f, !f.empty, at);
    }
    if (f.over) {
      const O = f.over;
      if (!(f.flat > 0) || f.mode === 'down') f.over = null;
      else if (O.E) {
        const { E } = O,
          { T } = E.update(dt);
        Object.assign(f, { x: E.x, z: E.z, yaw: E.yaw, vx: 0, vz: 0 });
        // nobody gets up with a boot on them
        if (E.done && !T.stands && !(f.press > 0) && (O.lies -= dt) < 0) T.rises((1.5 + 0.5 * chance()) * (1 + (f.load ?? 0))); // prettier-ignore
        f.flat = T.stands ? 1.2 : 3;
        f.next = Math.max(f.next, 0.4);
        o.plays = E.look.plays;
        if (T.up) ((f.flat = 0.001), (f.over = null));
      } else {
        // being trodden on keeps them down longer
        if (f.press > 0) O.lies = Math.max(O.lies, O.t + 0.3);
        O.t += dt;
        o.plays = O.t < O.lies ? { name: O.name, mirror: O.mirror, t: Math.min(O.t, O.long) } : { name: 'getsup', t: O.t - O.lies }; // prettier-ignore
        f.flat = Math.max(f.flat, O.lies + UP - O.t);
      }
    }
    if (f.reel) {
      const R = f.reel;
      if ((R.t += dt) > R.until || f.mode !== 'fight' || f.flat > 0) f.reel = null;
      else o.plays = { name: R.name, mirror: R.mirror, t: R.t, n: R.n };
    }
    if (f.flat > 0) {
      f.flat -= dt;
      if (f.flat < 1.05 && f.once?.stay) f.once = { name: 'laytoidle', from: 0.08, rate: 1.4 };
      if (f.flat <= 0) f.once = null;
    } else if (f.battle) [vx, vz] = this.#ranks(o, f, foe, at, { D, A }, dt, st);
    else if (f.mode === 'fight' && f.champion && !foe)
      [vx, vz] = this.leaps.after(o, f, dt); // it is over, and they have what they have left
    else if (f.mode === 'fight') {
      if (!foe || D > reach || f.t > f.end || (f.foe === 'you' && st.out)) {
        if (!f.pick) f.mode = 'back';
      } else if (f.champion && (led = this.leaps.step(o, f, foe, D, at, dt))) {
        [vx, vz] = led;
      } else if (f.darts > 0 || f.hurl) {
        if (f.foe === 'you') people.hunted++;
        [vx, vz] = this.#hurls(o, f, foe, D, at, dt);
      } else if (f.gear === GEAR.bow && !f.spares) {
        if (f.foe === 'you') people.hunted++;
        o.gear = f.gear;
        const { x, z } = foe,
          y = foe.y ?? land.up(x, z);
        if (D < CLOSE && Math.abs(y - (f.y ?? y)) < 1.6 && !f.stays) {
          f.gear = GEAR.sword; // too close for a bow
          f.bow = null;
          f.shot = true;
          f.next = 0.7;
        } else
          [vx, vz] = shoots(people, f, o, { x, y, z, v: f.foe === 'you' ? this.v : null }, D, this.skill(o), dt); // prettier-ignore
      } else if ((led = f.lead?.(f, o, foe, D))) {
        // on their way there
        const to = led,
          l = Math.hypot(to.x - f.x, to.z - f.z) || 1,
          v = Math.min(to.v ?? 4.2, l / Math.max(dt, 1e-3));
        if (f.foe === 'you') people.hunted++;
        o.gear = f.gear;
        vx = ((to.x - f.x) / l) * v;
        vz = ((to.z - f.z) / l) * v;
        f.yaw += Math.max(-8 * dt, Math.min(8 * dt, wrap((to.yaw ?? Math.atan2(-vx, -vz)) - f.yaw)));
      } else {
        if (f.shot && D > 9) {
          f.gear = GEAR.bow;
          f.shot = false;
        }
        if (f.foe === 'you') people.hunted++;
        o.gear = f.gear;
        const to = Math.atan2(f.x - foe.x, f.z - foe.z),
          ux = (foe.x - f.x) / (D || 1),
          uz = (foe.z - f.z) / (D || 1);
        const nimble = (1 - f.load) * (0.7 + 0.3 * fresh(f.wind)),
          W = this.#means(o, f, foe, D, A, at, dt);
        turn = (f.stun > 0 ? 1.5 : f.lands > 0 ? 2.2 : f.kneel ? 3 : 8) * nimble;
        f.yaw += Math.max(-turn * dt, Math.min(turn * dt, wrap(to - f.yaw)));
        const off = Math.abs(wrap(to - f.yaw)),
          round = f.place !== undefined,
          near = f.spares ? 2.9 : f.turn ? A.near + (round && Math.abs(f.aside) > 0.5 ? 0.9 : 0) + (this.#dares(f) ? 0 : W.off) : 3.3; // prettier-ignore
        if (f.hop > 0) {
          vx = f.hx * 3.4;
          vz = f.hz * 3.4;
        } else if (f.kneel) {
          if (D > near) [vx, vz] = [ux * 0.35, uz * 0.35];
        } else if (!(f.stun > 0)) {
          if (f.lands > 0) {
            if (D > A.near - 0.25)
              [vx, vz] = f.hole || W.off > 0.5 ? [ux * 2.9, uz * 2.9] : [ux * 1.7, uz * 1.7]; // stepping into it
          } else {
            const go =
              f.shy > 0 ? -1.6 : D > near + 1.9 ? 4.2 : D > near + 0.15 ? (f.hole ? 3.4 : 1.9) : D < near - (W.off > 0.5 && !this.#dares(f) ? 0.2 : 0.45) ? (W.off > 0.5 ? -2.4 : -1.3) : 0; // prettier-ignore
            if ((f.round = (f.round ?? 0) - dt) < 0) {
              f.round = between(0.7, 2.4);
              f.way = chance() < (f.waits > 0 || W.round > 1 ? 0 : 0.3) ? 0 : chance() < 0.5 ? -1 : 1;
            }
            const s = round
              ? D < near + 4
                ? Math.max(-3.2, Math.min(3.2, f.aside * D * 1.6))
                : 0
              : D < near + 1.6
                ? f.way * (f.hole ? 0.3 : f.waits > 0 ? 1.7 : f.turn ? W.round : 1.15)
                : 0;
            vx = ux * go - uz * s;
            vz = uz * go + ux * s;
            // running in, somebody with nothing much in their hands may simply throw themselves at them
            if (go > 4 && D < near + 2.4 && f.gear <= 0 && f.foe !== 'you' && !f.threw && chance() < dt * 2) {
              f.threw = true;
              const q = at.get(f.foe);
              if (q && this.floor(q, ux, uz)) {
                f.once = { name: 'roll', from: 0.05, to: 0.8, rate: 1.7 };
                f.next = 1.2;
                people.onClash?.(f.x, f.z, 0.15);
              }
            }
          }
        }
        vx *= nimble;
        vz *= nimble;
        if (f.lame) {
          const v = Math.hypot(vx, vz),
            k = v > 1.15 ? 1.15 / v : 1;
          vx *= k;
          vz *= k;
        }
        this.#blows(o, f, foe, at, { D, A, off }, dt, st);
      }
    }
    if (f.mode === 'flee' && !f.battle) {
      if (f.t > Math.min(14, f.end) || D > 60) f.mode = 'back';
      else {
        tx = f.x + ((f.x - st.x) / (D || 1)) * 9 + Math.sin(id + f.t) * 3;
        tz = f.z + ((f.z - st.z) / (D || 1)) * 9;
        const d = Math.hypot(tx - f.x, tz - f.z) || 1,
          v = f.lame ? 1.4 : 4.7;
        // to a door that can be held shut, or up on something, if they know of any
        [vx, vz] = this.refuge.flees(id, f, o, st, dt) ?? [((tx - f.x) / d) * v, ((tz - f.z) / d) * v];
        if (f.mode !== 'flee') vx = vz = 0;
      }
    }
    if (f.mode === 'down') {
      if (f.ends) {
        // they go down in a way of their own, and lie where that ends
        const E = f.ends.update(dt);
        [f.x, f.z] = [E.x, E.z];
        o.plays = E.look.plays;
        if (E.T) {
          f.yaw = E.yaw;
          // whoever has only been beaten gets up again from there; the others stay the way they lie, as medley.js has it from here on
          if (f.fists) {
            if (f.t > 17 && !E.T.stands && !(f.press > 0)) E.T.rises(2.6);
            if (E.T.up) ((f.ends = null), (f.t = 21));
          } else if (E.done && f.t > FALLEN) {
            f.ends = f.mixes = null;
            f.lies = E.kind;
            f.fell = E.lies === 'belly' ? 'behind' : 'front';
            f.yaw = E.rests();
          }
        } else if (E.done) {
          f.ends = null;
          f.yaw = E.rests(f.fell === 'behind');
          f.t = Math.max(f.t, FALLEN + 0.01);
        }
      } else if (f.t > FALLEN && !f.fists) o.mixes = this.#lies(o, f, dt);
      else o.down = true;
      o.fall = f.fell;
      if (f.t > 20 && !f.pick && !f.ends) {
        f.mode = f.fists ? 'back' : 'flee';
        f.t = 0;
        f.once = null;
      }
    }
    if (f.mode === 'back') {
      const by = f.lead?.(f, o, null, D); // the way home, where that is not straight ahead
      if (by) ({ x: tx, z: tz } = by);
      const d = Math.hypot(tx - f.x, tz - f.z);
      if ((d < 0.6 && !by) || f.t > f.end + 25) {
        Object.assign(o, { x: f.x, z: f.z, y: land.up(f.x, f.z), yaw: f.yaw }); // from here they walk on
        return void fray.delete(id);
      }
      vx = ((tx - f.x) / d) * 1.5;
      vz = ((tz - f.z) / d) * 1.5;
    }
    if (f.tug) [vx, vz] = this.grips.pull(f);
    else if (f.gives) [vx, vz] = this.gives.pull(f);
    if (f.back > 0 && !f.tug) {
      f.back -= dt;
      const k = (f.push ?? 2.6) * Math.min(1, 0.35 + f.back * 3);
      this.#bumps(id, f, k);
      f.x += f.bx * k * dt;
      f.z += f.bz * k * dt;
      f.vx = f.vz = 0;
    } else {
      if (f.battle) {
        // battle.js has seen to that
      } else if (vx || vz)
        for (const [k, g] of fray)
          if (k !== id && g.mode !== 'down') {
            const a = f.x - g.x,
              b = f.z - g.z,
              e = Math.hypot(a, b);
            if (e < 1.15 && e > 0.01) {
              vx += (a / e) * 1.6 * (1.25 - e);
              vz += (b / e) * 1.6 * (1.25 - e);
            }
          }
      const k = 1 - Math.exp(-dt * (f.tug ? 14 : f.line ? 3.2 : 9)); // whoever runs with others does not stop at once
      f.vx += (vx - f.vx) * k;
      f.vz += (vz - f.vz) * k;
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      if (f.mode !== 'fight' && !f.battle && Math.hypot(f.vx, f.vz) > 0.3)
        f.yaw += Math.max(-7 * dt, Math.min(7 * dt, wrap(Math.atan2(-f.vx, -f.vz) - f.yaw)));
    }
    // nobody stands inside whoever is playing
    const a = f.x - st.x,
      b = f.z - st.z,
      e = Math.hypot(a, b);
    if (e < 0.75 && e > 0.01 && f.mode !== 'down' && !(f.flat > 0)) {
      f.x = st.x + (a / e) * 0.75;
      f.z = st.z + (b / e) * 0.75;
    }
    if (f.mode !== 'down') people.aside?.off(f); // trunks and rocks
    f.y = o.y;
    f.keep?.(f); // the pit's ring, and the top of a city wall
    const T = f.over?.E?.T; // while they come down tumble.js sees to every part of them
    if (people.blocks && !f.ladder && !f.top && !f.sails && !f.serves && !(f.lift > 0) && !T?.loose) {
      const thrown = f.back > 0,
        flat = f.mode === 'down' || f.flat > 0,
        met = people.blocks.keep(f, o.y, dt, { goes: !thrown && !flat && !f.tug, flat });
      if (T && met) ((T.x = f.x), (T.z = f.z));
      // knocked against a wall: it stops them, and it takes them a moment
      if (met && thrown && (f.bx * met.nx + f.bz * met.nz) * (f.push ?? 2.6) < -0.9) {
        f.back = 0;
        f.stun = Math.max(f.stun ?? 0, 0.35 + 0.12 * (f.push ?? 2.6));
        f.jolt = { part: 'chest', side: 0, dx: met.nx, dz: met.nz, force: 0.5 };
        f.next = Math.max(f.next, f.stun + 0.15);
        people.onWall?.(o, f.push ?? 2.6);
      }
    }
    const w = f.mode === 'fight' && !(f.flat > 0);
    Object.assign(o, {
      x: f.x,
      z: f.z,
      y: land.up(f.x, f.z) + (f.lift ?? 0),
      yaw: f.yaw,
      sit: 0,
      work: 0,
      act: undefined,
      fray: f.mode,
      stung: f.stung > 0,
      jolt: f.jolt,
      blow: f.blow,
      caught: f.caught,
      points: f.points,
      bow: w ? f.bow : null,
      once: f.mode === 'down' ? null : f.once,
      sheathed: !!f.sheathed,
      ward: w ? (f.steps ? f.steps.look.ward : f.ward) : null,
      ducks: w && f.steps ? f.steps.look.ducks : null,
      kneel: w &&
        f.kneel && {
          side: f.pain?.side,
          weak: 1 - Math.min(1, 1.6 * (f.battle ? f.health : (o.p.health ?? 1))),
        },
      lame: f.lame,
    });
    if (f.close) this.#close(o, f, foe, at, dt);
  }
  // Somebody by themselves with throwing spears: up to where they can hardly miss, and whatever else they have when there is no time for it any more.
  #hurls(o, f, foe, D, at, dt) {
    const { people } = this,
      to = Math.atan2(f.x - foe.x, f.z - foe.z),
      ux = (foe.x - f.x) / (D || 1),
      uz = (foe.z - f.z) / (D || 1);
    f.yaw += Math.max(-7 * dt, Math.min(7 * dt, wrap(to - f.yaw)));
    f.cast = (f.cast ?? between(0.1, 0.9)) - dt;
    // a champion throws from as far as it will carry, and keeps the last one until it can hardly miss
    const from = !f.manner ? 13 : f.darts > 1 ? f.manner.first : f.manner.last;
    f.ward = f.blow = null;
    f.lands = 0;
    o.gear = f.gear;
    const done = () => (
      (f.darts = 0),
      (f.hurl = null),
      (f.gear = f.own ?? f.gear),
      f.champion && (f.fetch = 0.45 + 0.5 * (1 - this.skill(o)) + 0.25 * chance())
    );
    if (f.stun > 0 || f.flat > 0) return ((f.hurl = null), [0, 0]);
    if (f.hurl) {
      f.hurl.t += dt;
      o.plays = { name: 'throws', t: f.hurl.t };
      if (!f.hurl.gone && f.hurl.t > HURL.lets) {
        const v = 17,
          t = D / v,
          s = (0.02 + 0.045 * (1 - this.skill(o))) * (f.champion ? 0.5 : 1),
          g = people.fray.get(f.foe),
          // what has been stopped by a shield goes at the face once that is gone
          high =
            f.champion && f.darts < 2 && g && !(Math.max(0, at.get(f.foe)?.wear ?? 0) & BOARDS) ? 1.6 : 1.15,
          wide = () => (chance() + chance() - 1) * s * D,
          from = { x: f.x + ux * 0.5, y: o.y + 1.75, z: f.z + uz * 0.5 },
          v0 = f.foe === 'you' ? (this.v ?? [0, 0]) : [foe.vx ?? 0, foe.vz ?? 0];
        f.hurl.gone = true;
        f.darts--;
        const to = { x: foe.x + v0[0] * t * 0.7 + wide(), y: (foe.y ?? o.y) + high + wide() * 0.6, z: foe.z + v0[1] * t * 0.7 + wide() }; // prettier-ignore
        people.onLoose?.(o, from, to, { speed: v, hurt: 0.34, kind: 'dart' });
        // whoever has put all of themselves into a throw stands open for a moment, and somebody good sees where it goes
        if (g?.champion) {
          const q = at.get(f.foe);
          f.open = Math.max(f.open ?? 0, 0.95 - 0.4 * this.skill(o));
          g.flung = { ...from, ...lays(from, to, v, { kind: 'dart' }), kind: 'dart', t: 0, err: errs(q ? this.skill(q) : 0.5) }; // prettier-ignore
        }
      }
      if (f.hurl.gone) o.gear = GEAR.none;
      if (f.hurl.t < HURL.long) return [ux * 0.5, uz * 0.5];
      f.hurl = null;
      f.cast = f.champion ? between(0.05, 0.5) : between(0.5, 1.4);
      if (!(f.darts > 0)) done();
      return [0, 0];
    }
    if (D < 3.4) return (done(), [0, 0]);
    const free = f.cast < 0 && D < from && Math.abs(wrap(to - f.yaw)) < 0.25 && !blocked(people.fray, f, [f.x, o.y + 1.7, f.z], [foe.x, (foe.y ?? o.y) + 1.2, foe.z]); // prettier-ignore
    if (free) f.hurl = { t: 0 };
    if (f.champion && foe.champion) return [0, 0]; // let them come
    return D > 10 ? [ux * 3.6, uz * 3.6] : [ux * 0.9, uz * 0.9];
  }
  // One of many (battle.js), which says where they want to be. What they strike, and what stops it, is as real as anywhere.
  #ranks(o, f, foe, at, { D, A }, dt, st) {
    const [vx, vz, to, turn] = f.battle.wants(f, dt),
      t = (f.lands > 0 ? 0.4 : 1) * turn * dt;
    if (!f.tug && !f.gives) f.yaw += Math.max(-t, Math.min(t, wrap(to - f.yaw)));
    if (f.mode !== 'fight') return [vx, vz];
    o.gear = f.gear;
    if (f.hurl) {
      // a throwing spear, back over the shoulder and away
      f.ward = f.blow = null;
      f.lands = 0;
      if (f.hurl.gone) o.gear = GEAR.none;
      o.plays = { name: 'throws', t: f.hurl.t };
      return [vx * 0.6, vz * 0.6];
    }
    if (foe) {
      const off = Math.abs(wrap(Math.atan2(f.x - foe.x, f.z - foe.z) - f.yaw));
      this.#blows(o, f, foe, at, { D, A, off }, dt, st);
    } else if (!(f.hold > 0)) f.ward = null;
    // in a pause some let it sink; and who has a pike in both hands holds that out instead
    if (f.post && !f.points && !(f.open > 0) && !f.tug && !(f.wall?.rests && f.hand > 0.45))
      f.ward ??= { shield: true, through: true, tall: true, side: 0, high: 0 };
    if (f.hop > 0) return [f.hx * 3.4, f.hz * 3.4];
    if (f.stun > 0) return [0, 0];
    return [vx, vz];
  }
  // One of a pack, on all fours: pack.js has moved it already, together with the others. bit: its leap has just arrived.
  #hunts(f, o, bit, land) {
    const { people } = this;
    people.hunted++;
    f.vx = f.vz = 0;
    f.blow = f.ward = f.once = null;
    f.lands = 0;
    Object.assign(o, {
      x: f.x,
      z: f.z,
      y: land.up(f.x, f.z),
      yaw: f.yaw,
      sit: 0,
      work: 0,
      act: undefined,
      call: 0,
    });
    Object.assign(o, { doing: 'fighting', fray: f.mode, fours: true, wind: f.wind, gear: GEAR.none });
    Object.assign(o, { stung: f.stung > 0, jolt: f.jolt, blow: null, once: null, ward: null, kneel: false });
    if (bit)
      people.onBlow?.(o, 0.1 * (0.7 + 0.6 * chance()), { name: 'punch-cross', long: 0.6, high: 1.25, weight: 0.9, blunt: true, yaw: f.yaw }); // prettier-ignore
  }
  // Striking, and holding something up in between.
  #blows(o, f, foe, at, { D, A, off }, dt, st) {
    const { people } = this,
      s = this.skill(o);
    if (f.tug) return this.#hangs(o, f, foe, at, { D, A, off }, dt, st);
    if (f.gives) return void (f.ward = null);
    if (this.#reaches(o, f, foe, dt, at)) return;
    if (f.ward?.by && f.hold > 0.3) this.#holds(o, f);
    if (f.empty) {
      // with nothing to strike with: the shield stays up, for them and for whoever stands beside them; without one it is time to go, if there is a way out
      if (this.shielded(o, f)) {
        f.ward ??= this.#ward(o, f, 0, 0.15);
        f.hold = Math.max(f.hold ?? 0, 0.3);
        f.next = Math.max(f.next, 0.5);
      } else if (!f.battle && !f.pick && chance() < dt * 0.6 * (1.3 - s) && !this.packed(f)) {
        f.mode = 'flee';
        f.t = 0;
        return;
      }
    }
    if (f.lands > 0) return this.#swung(o, f, foe, at, { D, A, off }, dt, st, s);
    if (f.stun > 0 || f.hop > 0) return;
    if (f.ward && !(f.hold > 0) && !f.post) f.ward = null;
    if (f.spares) return;
    f.next -= dt;
    // Is what they hold up in the way? Then rather go round it, or wait until it comes down, though not for ever.
    if (f.waits > 0) {
      f.waits -= dt;
      if (this.#covered(f, foe, at)) f.next = Math.max(f.next, 0.05);
      else {
        f.waits = 0;
        f.next = Math.min(f.next, 0.08);
      }
    } else if (
      f.next < 0 &&
      f.turn &&
      !f.kneel &&
      D < A.near + 0.35 &&
      !f.dared &&
      !f.battle &&
      this.#covered(f, foe, at)
    ) {
      f.dared = true;
      if (chance() < 0.35 + 0.5 * s) {
        f.waits = between(0.7, 1.9);
        if (!f.way) f.way = chance() < 0.5 ? -1 : 1;
        f.round = f.waits;
        return;
      }
    }
    if (
      f.next < 0 &&
      !(f.open > 0) &&
      (f.battle && f.foe !== 'you'
        ? f.battle.ready(f, foe, D)
        : f.turn &&
          D < A.near + (f.kneel ? 0.5 : f.means === 'presses' && f.held > 1.3 ? 0.65 : 0.35) &&
          off < 0.5 &&
          this.#dares(f))
    ) {
      f.dared = false;
      f.cut = false;
      if (f.battle) f.breath = Math.max(0, f.breath - 0.03);
      if (this.#closes(o, f, foe, at, D) || this.#pries(o, f, foe, at, D)) return;
      if (f.gear !== GEAR.none) this.#strikes(o, f, foe, at, A, s);
      else this.#punches(o, f, foe, at, A, s);
      return;
    }
    // behind a shield most of the time; a blade is only held up now and then
    if (!f.ward && f.gear !== GEAR.none && !(f.open > 0) && D < 4.5 && f.next > 0.25) {
      const board = this.shielded(o, f);
      if (chance() < dt * (board ? (f.means === 'waits' ? 9 : 2.2) : 0.35) * (0.3 + s)) {
        f.ward = this.#ward(o, f, between(-0.3, 0.3), chance() < 0.2 ? 0.7 : 0.1);
        f.hold =
          f.means === 'waits' && board ? between(1, 2) : Math.min(f.next, between(0.5, board ? 1.6 : 0.8));
      }
    }
  }
  // What they are about, and whether there is a hole in the other one's guard just now: they have missed, been stopped or been hit, look elsewhere, or are winding up
  // something slow. Whoever has learnt it sees that, the sooner the better they are.
  #means(o, f, foe, D, A, at, dt) {
    const you = f.foe === 'you',
      m = you ? this.people.me?.() : null,
      s = this.skill(o);
    // (at once the first time, even where no time goes by: whoever arrives somewhere is shown it standing still)
    if ((f.thinks = (f.thinks ?? 0) - dt) < 0 || !f.means) {
      f.thinks = between(1.2, 2.6);
      const q = you ? null : at.get(f.foe),
        wear = Math.max(0, (you ? (m?.wear ?? this.people.wearOf?.()) : q?.wear) ?? 0),
        T = armed(foe.gear ?? m?.gear);
      f.means = f.fists || f.gear === GEAR.none ? 'wild' : means(
        { skill: s, load: f.load, legs: 1 - Math.min(1, this.lame(o, f)), wind: f.wind, board: this.shielded(o, f) },
        { skill: q ? this.skill(q) : 0.5, load: burden(wear), legs: q ? 1 - Math.min(1, this.lame(q, foe)) : 1, wind: foe.wind ?? 1, board: !!(wear & BOARDS), iron: !!(wear & WEAR.plates), heavy: !!T.heavy },
        hash(o.p.id, Math.floor(f.t / 9), 883),
      ); // prettier-ignore
    }
    const W = WAYS[f.means],
      open = you ? (m?.open ?? 0) : Math.max(foe.open ?? 0, foe.stun ?? 0),
      aside = foe.yaw !== undefined && Math.abs(wrap(Math.atan2(foe.x - f.x, foe.z - f.z) - foe.yaw)) > 0.9;
    if (s >= 0.25 && f.means !== 'breathes' && !(f.stun > 0) && (open > 0.08 || aside) && D < A.near + 1.8) {
      if (!f.hole) f.next = Math.min(f.next, 0.03 + 0.4 * (1 - s));
      f.hole = 0.45;
    } else if (f.hole > 0 && (f.hole -= dt) <= 0) f.hole = 0;
    if (f.lands > 0) ((f.held = 0), (f.holds = between(0.6, 1.3)));
    else f.held = (f.held ?? 0) + dt;
    return W;
  }
  // Now, or rather wait until they show something? Nobody waits for ever.
  #dares(f) {
    return !!f.hole || f.kneel || !f.means || (f.held ?? 9) > WAYS[f.means].holds * (f.holds ?? 1);
  }
  // For leap.js.
  swings(...a) {
    this.#swung(...a, this.st, this.skill(a[0]));
  }
  arms(gear) {
    return armed(gear);
  }
  // Something heavy has stuck in the shield of f: how long until they let go of it. Who knows what it means does not wait.
  laden(f) {
    f.ditch = Math.min(f.ditch > 0 ? f.ditch : 9, f.champion ? between(0.16, 0.3) : 0.5 + 1.6 * chance());
    if (f.champion) this.leaps.count.shed++;
  }
  // A blow under way.
  #swung(o, f, foe, at, { D, A, off }, dt, st, s) {
    f.lands -= dt;
    const S = f.blow.swing,
      quick = S ? 1 : LANDS[f.name] / f.blow.lands,
      goes = S && f.meant?.goes;
    if (goes && !(f.stun > 0) && !f.tug) {
      // past somebody: the feet go their own way, from wherever they are
      const t = S.lands - f.lands,
        a = goes(Math.max(0, t - dt)),
        b = goes(t);
      f.x += b.x - a.x;
      f.z += b.z - a.z;
      f.vx = f.vz = 0;
    }
    // until it is let go it follows whom it is meant for
    if (S && f.lands > S.lands - S.from && f.meant.name !== 'leaps') {
      const q = f.foe === 'you' ? null : at.get(f.foe);
      follow(
        f.meant,
        this.#me(o, f),
        { x: foe.x, y: q?.y ?? foe.y ?? o.y, z: foe.z },
        1 - Math.exp(-dt * (2 + 16 * s)),
      );
    }
    if (!f.cut && f.lands <= (S ? 0.155 : BEFORE / quick)) {
      // it is on its way round: when will it meet something?
      f.cut = true;
      const w = this.#meets(o, f, foe, at, { D, A, off }, st, true);
      if (w) f.lands = Math.max(1e-3, f.lands + w.when / quick);
    }
    if (f.lands > 0) return;
    f.next = f.battle ? f.battle.rests(f) : between(...A.rest) * (1.35 - 0.5 * s) * (f.kneel ? 1.3 : 1) * (1.6 - 0.6 * fresh(f.wind ?? 1)) / this.quick(o); // prettier-ignore
    // nobody hurries up to somebody with one eye and a face like that
    const q = f.foe === 'you' ? null : at.get(f.foe),
      grim = q ? (this.people.wounds.tells(q.p)?.grim ?? 0) : 0;
    if (grim) f.next *= 1 + 0.5 * grim * (1 - s);
    this.#land(o, f, foe, at, { D, A, off }, st);
  }
  // Somebody has hold of what they have, or they of somebody else's (grapple.js). Whatever is not held may still be used, and so may a boot.
  #hangs(o, f, foe, at, how, dt, st) {
    const { tug: G } = f,
      { D, A } = how,
      s = this.skill(o),
      mine = !G.holds; // it is theirs
    if (f.lands > 0) return this.#swung(o, f, foe, at, how, dt, st, s);
    if (f.stun > 0 || f.close || (f.next -= dt) > 0) return;
    f.next = between(0.35, 0.8);
    if (f.kneel || f.lame) return;
    if (D < 1.6 && D > 0.8 && chance() < (mine ? 0.12 : 0.08) + 0.12 * s) {
      f.close = { name: 'boots', t: 0 };
      return;
    }
    if (mine ? G.weapon : A.both && !this.#stabs(f)) return; // it is held, or takes both hands
    if (D > A.near + 0.35 || how.off > 0.7) return;
    f.cut = false;
    if (f.gear !== GEAR.none) this.#strikes(o, f, foe, at, A, s);
    else if (mine) this.#punches(o, f, foe, at, A, s);
  }
  #me(o, f) {
    return { x: f.x, y: o.y, z: f.z, tall: o.tall, yaw: f.yaw, id: o.p?.id ?? o.id, skill: this.skill(o) };
  }
  // With something in their hand: at a spot they have chosen (aiming.js).
  #strikes(o, f, foe, at, A, s) {
    const { people } = this,
      you = f.foe === 'you',
      q = you ? null : at.get(f.foe),
      wear = Math.max(0, (you ? people.wearOf?.() : q?.wear) ?? 0),
      solid = you ? people.solidOf?.() : q && people.crowd.solid(f.foe),
      keeps = this.shielded(o, f),
      m =
        this.#flows(o, f, foe, q, { ...A, both: A.both && !keeps, keeps }, s) ??
        choose(
          this.#me(o, f),
          { ...A, both: A.both && !keeps, keeps },
          { x: foe.x, y: q?.y ?? foe.y ?? o.y, z: foe.z, yaw: foe.yaw, tall: q?.tall, solid, low: foe.mode === 'hurt' || foe.flat > 0 || foe.mode === 'down' }, // prettier-ignore
          {
            over: !!f.post,
            last: f.last,
            worth: (part, thrust) => through(part, wear, !!A.blunt && !thrust),
          },
        ),
      S = m.swing;
    f.meant = m;
    f.last = kindOf(S);
    // with a sore arm it takes longer to lift, and there is less in it
    const quick = this.quick(o);
    f.lands = S.lands;
    if (f.wind !== undefined)
      f.wind = Math.max(0, f.wind - costs(A.weight, f.load ?? 0) * (0.7 + 0.6 * S.hard));
    f.weak = 0.3 + 0.7 * quick;
    f.aim = [m.part, S.at[1]];
    f.name = null;
    f.blow = { swing: S, lands: S.lands };
    if (!f.post) f.ward = null;
    if (you) return void people.onWind?.({ x: f.x, z: f.z, high: S.at[1], secs: S.lands });
    if (!q) return;
    // the same again is easy to see coming, and so is what is wound up far
    const g = people.fray.get(q.id),
      seen = g && (g.knows?.of === o.id ? g.knows : (g.knows = { of: o.id }));
    const again = seen ? (seen[f.last] = (seen[f.last] ?? 0) + 1) - 1 : 0;
    this.warn(q, S.lands, f.x, f.z, S.at[1], -Math.sign(during(S, S.from).tip[0]), 0.15 + 0.6 * s - 0.5 * S.hard * (1 - s) - 0.35 * Math.min(3, again), false, { swing: S, from: () => this.#me(o, f), yaw: () => f.yaw }, A.weight * this.#force(S, A) * this.strong(o)); // prettier-ignore
  }
  // Something better than standing there and striking (flows.js), for those who know how, when there is a moment for it; or null.
  #flows(o, f, foe, q, A, s) {
    const G = f.slid;
    f.slid = null;
    if (held(f.gear)?.what !== 'blade' || s < 0.25 || f.kneel || f.lame || f.tug || foe.iron || foe.mode !== 'fight' || foe.flat > 0) return null; // prettier-ignore
    const stopped = !!G && G.of === f.foe && f.t - G.t < 0.35;
    // in a wall there is seldom room for more than a plain blow
    if (!stopped && chance() > (f.post ? 0.3 : 0.55 + 0.45 * s)) return null;
    const { fray } = this.people,
      D = Math.hypot(foe.x - f.x, foe.z - f.z),
      me = this.#me(o, f),
      they = { x: foe.x, y: q?.y ?? foe.y ?? o.y, z: foe.z, yaw: foe.yaw, tall: q?.tall ?? 1, open: foe.open, stun: foe.stun, ward: foe.ward ?? (this.#covered(f, foe) ? { shield: true, high: 0 } : null) }; // prettier-ignore
    let crowd = 0,
      by = null;
    for (const g of fray.values())
      if (g !== f && g !== foe && g.mode === 'fight' && Math.abs(g.x - f.x) + Math.abs(g.z - f.z) < 3 && (f.side === undefined ? g.foe === o.id : g.side !== f.side)) crowd++; // prettier-ignore
    me.sore = this.lame(o, f);
    if (stopped) by = G.by;
    for (const [name, worth] of openings(me, A, they, {
      stopped,
      bound: stopped && D < 0.95,
      crowd,
      room: !f.post && !f.keep && !this.packed(f),
    }))
      // prettier-ignore
      if (chance() < 1.8 * worth) {
        const m = flow(name, me, A, they, { by });
        f.open = Math.max(f.open ?? 0, m.shows * m.swing.lands);
        this.flowed[name] = (this.flowed[name] ?? 0) + 1;
        return m;
      }
    return null;
  }
  // How much their legs hurt, 0 to 1.
  lame(o, f) {
    return Math.max(f.leg ?? 0, o.frail?.legL ?? 0, o.frail?.legR ?? 0);
  }
  // A blow of `of` has just been stopped on their blade: there may be a way on along it.
  #slid(f, of) {
    if (f?.mode !== 'fight' || !f.ward?.by || f.ward.shield || f.lands > 0 || f.foe !== of) return;
    this.flowed.stopped = (this.flowed.stopped ?? 0) + 1;
    f.slid = { of, t: f.t, by: { ...f.ward.by } };
    if (held(f.gear)?.what === 'blade') f.next = Math.min(f.next ?? 0, 0.04);
  }
  // With nothing but fists and feet: one of the recorded ones.
  #punches(o, f, foe, at, A, s) {
    const { people } = this,
      l = BLOWS[-1],
      name = l[Math.floor(chance() * l.length)],
      w = sweep(this.moves, name, A.long);
    f.aim = foe.mode === 'hurt' ? LOW : chance() < 0.6 ? AIMS[0] : AIMS[1];
    f.lands = 0.52 + 0.1 * (1 - s);
    f.blow = { name, lands: f.lands, up: raised(w, f.aim[1], o.tall) };
    f.ward = null;
    f.name = name;
    if (f.foe === 'you') return void people.onWind?.({ x: f.x, z: f.z, high: f.aim[1], secs: f.lands });
    const q = at.get(f.foe);
    if (q) this.warn(q, f.lands, f.x, f.z, f.aim[1], -Math.sign(w.ways[0][1][0]), 0.1);
  }
  // What is done without a weapon, by whoever is near enough for it. Each comes out of the planned fights, and only when the moment is there.
  #closes(o, f, foe, at, D) {
    if (f.foe === 'you' || !at.has(f.foe) || foe.iron || f.kneel || f.lame) return false;
    const up = foe.mode === 'fight' && !(foe.flat > 0),
      // just now without a weapon, or not themselves for a moment
      loose = (foe.empty && foe.gear === GEAR.none) || foe.open > 0.15 || foe.stun > 0.2,
      name =
        foe.mode === 'fight' && foe.flat > 0 && foe.flat < 1.5 && D < 1.6 && chance() < 0.35
          ? 'stamps' // they are getting up
          : up && D < 1.55 && D > 0.8 && loose && chance() < 0.22
            ? 'boots'
            : up && D < 1.05 && f.gear === GEAR.none && chance() < 0.16
              ? ['knees', 'elbow', 'elbowup'][Math.floor(chance() * 3)]
              : null;
    if (!name) return false;
    f.close = { name, t: 0 };
    f.next = 1.4 + between(0, 0.5);
    f.ward = null;
    return true;
  }
  // The same with what whoever is playing holds: rather when they have just missed, or stand behind it.
  #yours(o, f, D, open = 1) {
    const { grips } = this,
      Y = D < 2.7 && !f.tug && !f.fists && grips.free(o, f) && grips.you(this.st);
    if (!Y || Y.f.mode !== 'fight') return false;
    for (const board of [true, false]) {
      const G = Y.f.tug?.[board ? 'shield' : 'weapon'],
        what = board ? (Y.o.wear & BOARDS ? 'shield' : null) : held(Y.f.gear)?.what;
      if (!what || (G?.hs.length ?? 0) > 1) continue;
      if (chance() < (G ? 1 : 0.4 * open) * grips.odds(o, f, Y.o, Y.f, what) && grips.takes(o, f, Y.o, Y.f, board)) return true; // prettier-ignore
    }
    return false;
  }
  // A blow of theirs has met a shield or a blade of o's: that is the moment for it.
  seizes(o) {
    const f = this.people.fray.get(o?.id);
    this.#slid(f, 'you');
    if (f?.mode === 'fight' && f.foe === 'you' && this.st) this.#yours(o, f, Math.hypot(f.x - this.st.x, f.z - this.st.z), 1.6); // prettier-ignore
  }
  // A short spear or a staff can be used with one hand at need, not well.
  #stabs(f) {
    return f.gear === GEAR.spear && chance() < 0.25;
  }
  // A shield is in the way, and it has an edge.
  #pries(o, f, foe, at, D) {
    const { grips } = this;
    if (f.foe === 'you') return this.#yours(o, f, D);
    const q = at.get(f.foe);
    if (!q || foe.iron || foe.mode !== 'fight' || foe.flat > 0 || foe.tug?.holds || !grips.free(o, f))
      return false;
    // somebody has hold of it already: a second hand
    for (const board of [false, true]) {
      const G = foe.tug?.[board ? 'shield' : 'weapon'];
      if (G && chance() < 2 * grips.odds(o, f, q, foe, G.what) && grips.takes(o, f, q, foe, board))
        return true;
    }
    if (D > 2.25 || foe.tug?.shield || !this.shielded(q, foe) || !(foe.ward?.shield || foe.post || foe.tug)) return false; // prettier-ignore
    // it takes some daring to go in under the points
    return chance() < 0.45 * grips.odds(o, f, q, foe, 'shield') && !!grips.takes(o, f, q, foe, true);
  }
  #close(o, f, foe, at, dt) {
    const C = f.close,
      was = C.t,
      q = at.get(f.foe),
      { hits } = ACTS[C.name],
      r = f.foe === 'you' ? null : this.people.fray.get(f.foe);
    C.t += dt;
    if (f.mode !== 'fight' || f.flat > 0 || f.stun > 0 || !foe || !q || C.t > longOf(C.name))
      return void (f.close = null);
    const elbow = /^elbow/.test(C.name);
    o.plays = { name: C.name, t: C.t };
    if (elbow) o.plays.meets = () => this.#face(o, f, q, foe);
    const x = foe.x - f.x,
      z = foe.z - f.z,
      d = Math.hypot(x, z) || 1,
      X = x / d,
      Z = z / d;
    if (C.name === 'wrests' || was > hits) return;
    // a step, so that it arrives
    const on = Math.max(
      0,
      Math.min(d - { knees: 0.62, boots: 1.05, stamps: 0.7, elbow: 0.74, elbowup: 0.66 }[C.name], 1.7 * dt),
    );
    f.x += X * on;
    f.z += Z * on;
    if (C.t <= hits) return;
    if (d > { knees: 1.15, boots: 1.6, stamps: 1.3, elbow: 1.05, elbowup: 1 }[C.name]) return;
    const high = { knees: 0.98, boots: 1.15, stamps: 0.25, elbow: 1.55, elbowup: 1.5 }[C.name],
      board = C.name === 'boots' && foe.ward?.shield;
    this.meet(o, q, { part: board ? 'shield' : C.name === 'knees' ? 'belly' : elbow ? 'head' : 'chest', side: 1, x: foe.x - X * 0.15, y: o.y + high * (o.tall ?? 1), z: foe.z - Z * 0.15, dx: X, dy: 0.1, dz: Z, fx: X, fz: Z, square: 1, fast: 6, edge: false }, { weight: C.name === 'knees' ? 0.62 : 0.5, blunt: true, hurt: 0.08 }); // prettier-ignore
    if (!r || r.mode !== 'fight') return;
    if (C.name === 'boots') this.floor(q, X, Z);
    else if (C.name === 'stamps') {
      // and down again
      r.flat = between(1.1, 1.8) + 1.05;
      r.once = { name: 'hit-knockback', from: 0.42, to: 0.62, rate: 1.2, stay: true };
      r.next = r.flat + between(0.3, 0.9);
    }
  }
  // The face of the one before them, as their own body sees it: [right, up, backwards], for somebody of ordinary height.
  #face(o, f, q, foe) {
    const T = o.tall ?? 1,
      x = foe.x - f.x,
      z = foe.z - f.z,
      c = Math.cos(f.yaw),
      s = Math.sin(f.yaw),
      back = s * x + c * z;
    return [(c * x - s * z) / T, ((q.y ?? 0) - (o.y ?? 0) + 1.56 * (q.tall ?? 1)) / T, (back + 0.12) / T];
  }
  // Whether whoever they fight has something up between them.
  #covered(f, foe, at) {
    if (f.foe === 'you') return !!this.people.guarded?.(f.x, f.z);
    return (
      !!foe.ward &&
      Math.abs(wrap(Math.atan2(foe.x - f.x, foe.z - f.z) - foe.yaw)) < (foe.ward.shield ? 1.1 : 0.7)
    );
  }
  // What the blow that is under way meets, or null. asks: only to know when.
  #meets(o, f, foe, at, { D, A, off }, st, asks) {
    const { people } = this,
      [, high] = f.aim,
      S = f.blow?.swing,
      heavy = this.#force(S, A);
    if (D > A.near + 0.95 || off > 0.95) return null;
    if (f.foe === 'you') {
      o.x = f.x;
      o.z = f.z;
      return people.onBlow?.(o, (o.world.kin(o.p) === 'old' ? 0.26 : 0.13) * heavy, {
        name: f.name,
        long: A.long,
        high,
        weight: A.weight * heavy * this.strong(o),
        blunt: A.blunt,
        yaw: f.yaw,
        swing: S,
        asks,
      });
    }
    const q = at.get(f.foe),
      solid = q && people.crowd.solid(f.foe);
    if (!solid) return f.battle && !asks ? f.battle.guess(f, foe) : null;
    const luck = asks ? 0 : 0.08,
      way = S && ways(S),
      going = S
        ? placed(way.ways, this.#me(o, f), f.yaw)
        : aimed(sweep(this.moves, f.name, A.long), { x: f.x, y: o.y, z: f.z, tall: o.tall }, f.yaw, {
            x: foe.x + between(-luck, luck),
            y: q.y + Math.min(high * (q.tall ?? 1), solid.high - q.y - 0.08),
            z: foe.z + between(-luck, luck),
          });
    let hit = solid.blow(going, 0.03, way?.at);
    // whoever stands beside them in a wall covers them too
    if (foe.post)
      for (const m of foe.wall.beside(foe)) {
        const s = people.crowd.solid(m.id),
          h = s?.shield && new Solid({ caps: [], shield: s.shield }).blow(going, 0.03, way?.at);
        if (h && !(hit && hit.when <= h.when)) hit = h;
      }
    // head and chest meet above and below the neck, and hide it from whatever does not come quite level: what goes in there from above goes through it all the same
    if (f.meant?.name === 'leaps' && hit && /^(chest|head)$/.test(hit.part)) {
      const neck = solid.caps.find(c => c.part === 'neck'),
        only = new Solid({ caps: [neck] }).blow(going, 0.045, way?.at);
      if (only) hit = { ...only, square: 1 };
    }
    return hit;
  }
  // How much more, or less, than usual there is behind it: a cut by how fast the weapon comes, a thrust by how much of them they put into it.
  #force(s, A) {
    if (!s) return 1;
    return s.thrust
      ? 0.85 + 0.4 * s.hard
      : Math.max(0.6, Math.min(1.45, speed(s) / 19)) * (A.heavy ? 1.08 : 1);
  }
  #land(o, f, foe, at, how, st) {
    const walled = this.people.blocks?.between(f, foe, o.y + 1.2), // with a wall between them it meets the wall
      hit = walled ? null : this.#meets(o, f, foe, at, how, st),
      { D, A } = how,
      weight =
        A.weight *
        this.strong(o) *
        this.#force(f.blow?.swing, A) *
        (f.weak ?? 1) *
        (f.battle ? f.battle.brings(f, foe) : 1);
    // whoever has thrown themselves into it and met nothing, or a shield, stands open for a moment
    const S = f.blow?.swing,
      s = this.skill(o);
    if (S && (!hit || hit.part === 'shield' || hit.part === 'blade')) f.open = Math.max(f.open ?? 0, (0.1 + 0.55 * S.hard) * (1.15 - s)); // prettier-ignore
    // and what has met nothing, or was stopped, is there to be taken hold of (grapple.js)
    if (
      f.foe !== 'you' &&
      !f.tug?.holds &&
      !foe.iron &&
      !f.iron &&
      (!hit || hit.part === 'shield' || hit.part === 'blade')
    ) {
      const q = at.get(f.foe),
        { grips } = this;
      if (
        q &&
        grips.free(q, foe) &&
        chance() < grips.odds(q, foe, o, f) * (S?.thrust ? 1.3 : 1) * (1.25 - 0.5 * s)
      ) {
        if (hit) this.people.onMeet?.(q, hit, { hard: true, wood: hit.part === 'shield', weight: 0.6 });
        if (grips.takes(q, foe, o, f)) return;
      }
    }
    if (!hit) return;
    if (
      hit.part === 'blade' &&
      f.foe !== 'you' &&
      at.has(f.foe) &&
      this.#wrests(o, f, at.get(f.foe), foe, hit, s)
    )
      return;
    // an edge that is not held straight does not bite
    if (S && !S.thrust && !A.blunt) hit.square = (hit.square ?? 1) * (1 - 0.75 * chance() * (1 - s));
    hit.fast = f.blow?.swing ? speed(f.blow.swing) : 8;
    hit.splits = A.heavy ? 2.4 : A.pierces ? 0.6 : 1;
    hit.edge = !A.blunt && !A.pierces && !A.dull && !S?.thrust;
    if (f.foe === 'you') {
      f.caught = { back: hit.stopped };
      return;
    }
    hit.fx = (foe.x - f.x) / (D || 1);
    hit.fz = (foe.z - f.z) / (D || 1);
    if (f.battle && !at.has(f.foe)) {
      // somebody too far off to have a body
      f.battle.struck(foe, hit, { weight, blunt: !!A.blunt, by: f });
      return;
    }
    this.meet(o, at.get(f.foe), hit, {
      weight,
      blunt: A.blunt || !!S?.butt,
      hurt: 0.17 * weight,
    });
    f.caught = { back: hit.part === 'shield' || hit.part === 'blade' };
  }
  // One of them has hit another. Whether it does any harm is the world's to say: harm(p, n, by) gives whether it killed them; without it nobody is hurt by it.
  // off: what it takes off them, if that is already known.
  meet(o, q, hit, { weight, blunt, hurt, off: gone }) {
    const { people } = this,
      wear = Math.max(0, q.wear ?? 0),
      stops = hit.part === 'shield' || hit.part === 'blade',
      f = people.fray.get(q.id),
      bite = stops ? 1 : biting(hit.square ?? 1),
      real = !!q.world.harm;
    if (hit.part === 'blade') this.#slid(f, o.id);
    let n = stops ? 0 : hurt * through(hit.part, wear, blunt) * bite;
    if (q.man) {
      if (q.man.iron) {
        q.man.battle.struck(q.man, hit, { weight, blunt, by: o.man });
        people.onMeet?.(q, hit, { hard: true, wood: false, weight });
        return;
      }
      const off = stops ? null : (gone ?? severs(hit, weight, wear));
      const k = stops || off ? 1 : this.deep(q, hit, weight, wear, blunt);
      if (!stops) this.marks(q, hit, { n, weight: weight * bite, blunt, by: o, off });
      if (f) this.feel(q, hit, { weight: weight * bite, n });
      if (q.man.battle.struck(q.man, hit, { weight, blunt, by: o.man, off, k }).out) people.fray.delete(q.id); // prettier-ignore
      people.onMeet?.(q, hit, { hard: stops || rings(hit.part, wear), wood: hit.part === 'shield', weight });
      return;
    }
    if (people.fray.get(o?.id)?.mild) {
      // practice: it is felt, and it is heard, and it leaves nothing behind
      if (f) f.shaken = 0;
      this.feel(q, hit, { weight: 0.3 * weight * bite, n: 0 });
      if (!stops) this.#takes(q, hit);
      people.onMeet?.(q, hit, { hard: stops, wood: true, weight: 0.5 * weight });
      return;
    }
    const off = !stops && real ? severs(hit, weight, wear) : null;
    Object.assign(hit, { weight, blunt: !!blunt, off });
    if (!stops && !off && real) n *= this.deep(q, hit, weight, wear, blunt);
    if (off) n = Math.max(n, off.what === 'head' ? 9 : 0.35);
    if (!stops) this.marks(q, hit, { n: real ? n : n * 0.3, weight: weight * bite, blunt, by: o, off });
    this.feel(q, hit, { weight: weight * bite, n: real ? n : 0 });
    if (!stops && real) {
      const dead = q.world.harm(q.p, n, o);
      if (dead) this.#dead(q, f, hit);
      else if (q.p.health < 0.28 && f) this.drop(f, hit);
    } else if (!stops) this.#takes(q, hit);
    people.onMeet?.(q, hit, { hard: stops || rings(hit.part, wear), wood: hit.part === 'shield', weight });
  }
  // What stays of a blow (wounds.js), and what flies off (pieces.js). off: from severs().
  marks(q, hit, { n, weight, blunt, by, off }) {
    const { people } = this,
      { gore } = people,
      f = people.fray.get(q.id),
      wear = Math.max(0, q.wear ?? 0);
    people.wounds.struck(q.p, hit, { n, weight, wear, blunt, gone: off });
    this.#stains(q, hit, { n, blunt, by, off });
    // some of it on the ground, behind them as the blow went
    if (off || (!blunt && n > 0.12)) people.stage.stains?.add(q.x + (hit.dx ?? 0) * 0.5, q.z + (hit.dz ?? 0) * 0.5, off ? 0.42 : Math.min(0.3, 0.08 + 0.3 * n)); // prettier-ignore
    // an arm that hangs by a shoulder, or by half of itself, holds nothing; a leg that is cut to the bone carries nobody
    const deep = f && hit.deep;
    if (deep === 'shoulder' || deep === 'arm' || deep === 'hand') {
      const right = (gore.get(q.p)?.open.find(c => c.group === deep)?.side ?? hit.side ?? 1) > 0;
      this.loses(q, q.man ?? f, hit, !right);
      if (!q.man && deep !== 'hand') ((f.bleeds = deep === 'arm' ? 0.02 : 0.06), (f.reels = between(0.6, deep === 'arm' ? 5 : 2.2))); // prettier-ignore
    } else if (deep === 'leg' && !q.man) ((f.bleeds = 0.025), this.drop(f, hit));
    // a broken arm is no use either
    else if (f && hit.crush?.what === 'arm') {
      const right = hit.crush.side > 0;
      if (right || armed(f.gear).both) this.loses(q, q.man ?? f, hit);
      if (!right) this.loses(q, q.man ?? f, hit, true);
      f.reels = Math.max(f.reels ?? 0, between(0.6, 2.4));
    } else if (hit.crush?.what === 'leg' && f && !q.man) this.drop(f, hit);
    if (!off) return;
    people.stuck?.loses(people, q.id, off);
    people.pieces.sever({ ...q, wear }, off, hit);
    if (f && off.what !== 'head') this.maims(q, f, off, hit);
    people.onMaimed?.(q, off, by);
  }
  // Where on them a blow has gone in, as they are at rest, or null for somebody who is not drawn.
  #place(q, hit, way = [hit.dx ?? 0, hit.dy ?? 0, hit.dz ?? 0]) {
    const s = hit.side > 0 ? 'R' : 'L',
      { part } = hit,
      name = hit.bone ?? (part === 'arm' ? (hit.low ? 'fore' : 'arm') + s : part === 'leg' ? (hit.low ? 'shin' : 'thigh') + s : part), // prettier-ignore
      at = this.people.crowd.fix(q.id, name, hit.side, hit.arrow ? entry(hit) : hit, way);
    return at && at.at.every(Number.isFinite) ? at : null;
  }
  // Whether it opens them up, and how much worse that makes it.
  deep(q, hit, weight, wear, blunt = false) {
    hit.crush = blunt ? mangles(hit, weight * biting(hit.square ?? 1), wear) : null;
    hit.deep = blunt ? null : this.#opens(q, hit, weight, wear);
    // a point that goes into a neck does not come out of it again to any good
    hit.pierced =
      !blunt && hit.edge === false && hit.part === 'neck' && weight > 0.6 && biting(hit.square ?? 1) === 1;
    return hit.crush ? 1.35 + 0.4 * hit.crush.much : hit.pierced ? 4 : (DEEP[hit.deep] ?? 1);
  }
  #opens(q, hit, weight, wear) {
    const e = this.#place(q, hit);
    return e && opens(hit, e.at, e.way, weight, wear);
  }
  // What one sees of it (gore.js): on them, on the blade, and on whoever stands near.
  #stains(q, hit, { n, blunt, by, off }) {
    const { gore, list } = this.people,
      e = this.#place(q, hit),
      lie = hit.lie && this.#place(q, hit, hit.lie)?.way,
      much = off ? 1 : Math.min(1, (hit.deep ? 0.9 : 0) + n * (blunt ? 0.5 : 1.7));
    if (hit.crush) gore.mangled(q.p, hit.crush, { at: e?.at, way: e?.way });
    gore.struck(q.p, hit, { at: e && skin(e.at, e.way), way: e?.way, lie, n, blunt, off, deep: hit.deep });
    if (blunt && hit.part !== 'head') return;
    const from = [hit.x ?? q.x, hit.y ?? q.y + 1.2, hit.z ?? q.z];
    if (by?.p) gore.on(by.p, 'weapon', 0.12 + 0.6 * much);
    else if (!hit.arrow) gore.mineOn('weapon', 0.12 + 0.6 * much);
    gore.flies(list, from, [hit.dx ?? 0, hit.dy ?? 0, hit.dz ?? 0], much, {
      by,
      of: q.p,
      st: hit.arrow ? null : this.people.st,
    });
  }
  // They have just lost an arm or a leg: what was in that hand falls, and nobody stays on their feet for long.
  maims(q, f, off, hit) {
    const { people } = this;
    if (q.man) {
      // one of many: what they carry is kept there, and so is what becomes of them
      if (off.what === 'arm')
        if (off.side > 0) this.loses(q, q.man, hit);
        else this.loses(q, q.man, hit, true);
      return;
    }
    if (off.what === 'arm') {
      if (off.side > 0) this.loses(q, f, hit);
      else {
        if (armed(f.gear).both) this.loses(q, f, hit);
        this.loses(q, f, hit, true);
      }
    }
    f.bleeds = 0.012 + 0.02 * chance();
    if (off.what === 'leg') this.drop(f, hit);
    else f.reels = between(0.8, 3.5); // then they go down
  }
  // What is in their hand is there no longer: it flies the way it was struck. Or the shield, if `board`.
  loses(q, f, hit, board = false) {
    const { people } = this,
      gear = f.gear ?? q.gear,
      wear = Math.max(0, q.wear ?? 0) & BOARDS;
    if (board ? !wear : !(gear >= 0) || gear === GEAR.none) return null;
    const k = (board ? 0.06 : 0.14) * (hit?.fast ?? 10),
      o = people.pieces.drop(q, board ? { wear } : { gear }, [hit?.x ?? q.x, hit?.y ?? q.y + 1.1, hit?.z ?? q.z], [(hit?.dx ?? 0) * k, 1.6 + Math.max(0, hit?.dy ?? 0) * k, (hit?.dz ?? 0) * k]); // prettier-ignore
    if (board) {
      // whatever has stuck in it lies there with it; and with a throwing spear in it nobody has any use for it
      if (people.stuck?.load(people, q.id) >= 0.5) o.broken = o.keeps = true;
      people.stuck?.sheds(people, q.id, o);
      f.ditch = 0;
      this.carries(q, f, { wear: (q.wear ?? 0) & ~BOARDS });
      f.bare = true;
    } else {
      this.carries(q, f, { gear: GEAR.none });
      f.empty = true;
      f.blow = f.ward = null;
      f.lands = 0;
    }
    return o;
  }
  // A blow that met the blade of somebody much better: round it goes, and out of the hand of whoever struck.
  #wrests(o, f, q, foe, hit, s) {
    if (foe.gear !== GEAR.sword || (f.gear !== GEAR.sword && f.gear !== GEAR.mace) || foe.close || foe.lands > 0) return false; // prettier-ignore
    const better = this.skill(q) - s + 0.35 * Math.min(1, f.tired ?? 0);
    // only one that came at half height, and that was seen in good time, can be taken round
    const high = (hit.y ?? 0) - (q.y ?? 0);
    if (better < 0.3 || !(foe.ward?.spare > 0.1) || high < 0.95 || high > 1.3) return false;
    foe.close = { name: 'wrests', t: 0 };
    foe.ward = null;
    foe.next = 0.55; // and the answer
    this.loses(o, f, { ...hit, dx: -(hit.dz ?? 0), dz: hit.dx ?? 0, dy: 1, fast: 14 });
    f.open = 0.9;
    f.next = Math.max(f.next, 1);
    this.people.onMeet?.(q, hit, { hard: true, wood: false, weight: 0.8 });
    return true;
  }
  // From now on this is what they have.
  carries(q, f, { gear = f.gear ?? q.gear ?? GEAR.none, wear = q.wear ?? 0 }) {
    f.gear = q.gear = gear;
    q.wear = wear;
    if (f.battle) f.wear = wear;
    else {
      if (!this.kits.has(q.id)) this.kits.set(q.id, { p: q.p, was: q.p.kit });
      q.p.kit = { gear, wear };
    }
  }
  // Something of use lies at their feet, or a spear is thrust at them that they can get hold of: nobody goes looking for it, and nobody bends down for it with
  // an iron over their head if they can help it.
  #reaches(o, f, foe, dt, at) {
    const { people } = this,
      T = f.picks;
    if (T) {
      if ((T.t -= dt) > 0) return true;
      f.picks = null;
      if (!people.pieces.take(T.it)) return false;
      if (T.it.wear) this.carries(o, f, { wear: Math.max(0, o.wear ?? 0) | T.it.wear });
      else {
        this.carries(o, f, { gear: T.it.gear });
        f.empty = false;
      }
      return false;
    }
    const board = !f.empty && f.bare && !armed(f.gear).both;
    if (!(f.empty || board) || f.lands > 0 || f.stun > 0 || (f.scan = (f.scan ?? 0) - dt) > 0) return false;
    f.scan = 0.3;
    if (foe && Math.hypot(foe.x - f.x, foe.z - f.z) < 1.9 && chance() < 0.75) return false;
    let it = null,
      least = 1.35;
    for (const p of people.pieces.list) {
      if (
        !p.thing ||
        p.broken ||
        !(p.still > 0.1) ||
        (board ? !p.wear : !(p.gear >= 0) || p.gear === GEAR.bow)
      )
        continue;
      const d = Math.hypot(p.x - f.x, p.z - f.z);
      if (d < least) ((least = d), (it = p));
    }
    if (!it) return false;
    f.picks = { it, t: 0.75 };
    f.ward = null;
    f.next = Math.max(f.next, 1.1);
    f.once = { name: 'pick-up', rate: 1.8 };
    return true;
  }
  // How many stand so close that nobody gets out between them.
  packed(f) {
    let n = 0;
    for (const q of this.people.fray.values()) if (q !== f && q.mode === 'fight' && Math.abs(q.x - f.x) < 1.5 && Math.abs(q.z - f.z) < 1.5) n++; // prettier-ignore
    return n > 4;
  }
  // A brawl with bare hands, where nobody dies of it: somebody who can take so many blows (`takes`) goes down after the last of them.
  #takes(q, hit) {
    const f = this.people.fray.get(q.id);
    if (!(f?.takes > 0) || --f.takes > 0) return;
    this.drop(f, hit);
    f.onDown?.(f);
  }
  // They stay where they fell.
  #dead(q, f, hit) {
    const { people } = this;
    if (f && hit) this.drop(f, hit);
    people.lie(q.world, q.p, q.x, q.z, q.world.s.hour / 24, f?.yaw ?? q.yaw);
    const l = people.lying.at(-1);
    if (l?.how.p !== q.p) return;
    l.how.fall = f?.fell;
    if (!l.how.mixes && hit) this.ends(l, hit, q.tall);
  }
  #way(hit, fell, yaw, turns) {
    return wayDown({ hit, front: fell === 'front', yaw, thrust: hit.edge === false && !hit.blunt, weight: hit.weight ?? 1, off: hit.off, turns }); // prettier-ignore
  }
  // How they go down, where the blow leads to more than a fall: ends.js.
  ends(l, hit, tall = 1) {
    if (l.ends?.T) return;
    const way = this.#way(hit, l.how.fall, l.yaw, false);
    if (!way) return;
    // what they come to rest as has to be what they will be seen lying as
    l.how.fall = way.lies === 'belly' ? 'behind' : 'front';
    l.ends = new Down(way, { x: l.x, z: l.z, yaw: l.yaw, tall });
  }
  // They have had enough, and go down.
  drop(f, hit) {
    if (f.mode === 'down') return;
    f.mode = 'down';
    f.pain = null;
    f.t = 0;
    f.flat = 0;
    f.once = f.blow = f.ward = null;
    const x = hit?.fx ?? hit?.dx ?? 0,
      z = hit?.fz ?? hit?.dz ?? 0,
      a = Math.atan2(x, z); // facing whoever did it
    f.hit = hit;
    f.fell = Math.abs(wrap(a - f.yaw)) < 1.9 ? 'front' : 'behind';
    const id = f.p && this.people.id(f.world, f.p),
      o = id !== null && this.people.list.find(o => o.id === id),
      // a point in the neck throws nobody anywhere: they stand, and then it goes out of them
      E = hit?.pierced && !f.fists ? this.#sinks(f) : hit && o && this.#topples(o, f, hit, { weight: hit.weight ?? 1, tone: f.p.dead ? 0.05 : 0.1 + 0.4 * chance(), awake: !f.p.dead && hit.part !== 'head' }); // prettier-ignore
    if (E) return void ((f.ends = E), this.#daunts(f));
    f.yaw = f.fell === 'front' ? a : a + Math.PI;
    const way = hit && !f.fists && f.p && this.#way(hit, f.fell, f.yaw, true);
    f.ends = way ? new Down(way, { x: f.x, z: f.z, yaw: f.yaw }) : null;
    if (way) {
      f.fell = way.lies === 'belly' ? 'behind' : 'front';
      f.lies = way.lies;
    }
    this.#daunts(f);
  }
  #sinks(f) {
    const E = new Down({ name: 'chokes', lies: 'belly' }, { x: f.x, z: f.z, yaw: f.yaw });
    f.fell = 'behind';
    f.lies = 'belly';
    return E;
  }
  // Those of their own who see it draw back a moment.
  #daunts(f) {
    for (const q of this.people.fray.values())
      if (
        q !== f &&
        q.mode === 'fight' &&
        q.p &&
        q.p.folk === f.p?.folk &&
        Math.hypot(q.x - f.x, q.z - f.z) < 6
      )
        if (chance() < 0.6) {
          q.shy = between(0.4, 0.9);
          q.next = Math.max(q.next, q.shy + 0.2);
        }
  }
}
