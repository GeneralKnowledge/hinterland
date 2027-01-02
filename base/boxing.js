// Two people who box with bare fists, by sums only: nothing here is drawn, and the same seed always gives the same fight, whether somebody looks at it (step by
// step, with poses) or only wants to know how it ended (`run`).
//
//   const b = new Bout(seed, { skill, strong, tough, quick, heart, bold, lefty, tall }, { ... }, { rounds, throws })   all dials 0 to 1
//                               style: 'kicker' | 'elbows' | 'brawler' for whoever does more than box (STYLES in blows.js), who: any number, their own way of doing it
//   b.step(dt)                  goes on; b.men[0].look is what the crowd is told of the first: { x, z, yaw, plays | act, go, seat }, from the middle of the ring
//                               wind, worn: how much breath they come with and how beaten up, 0 to 1, hurt: what is already the matter with them (see HURT)
//                               knows: { reach, hooks, kicks, sets, feet, breath, tired }, each 0 to 1, for whoever has trained for just that (practice.js); nobody needs to have
//                               hides: 'knuckles' (a bar of brass in the rag round the right hand) | 'club' (a short one in the belt). See HIDDEN
//   b.men[0].did                how much of each of those they have done in it, for practice.js
//   b.men[0].bars               how much breath is left, in tenths (BARS); every blow costs so many of them (PUNCHES[..].bars), and they come back at a steady rate
//   b.men[0].hurt, .wounds      where they have been hurt, and what of it is open and bleeds: [{ place, side: -1 left | 1 right | 0, much, t }]
//   level(skill)                'nobody', 'beginner', 'medium', 'expert' or 'champion' (LEVELS)
//   b.over                      { won: 0 | 1, how: 'knocked out' | 'given up' | 'stopped' | 'cheated', round, t } once it is. 'cheated': the other one was found out
//   b.blade                     a knife that has come out of the crowd (how.knife): { x, y, z, way, lies }; and .knife of one of the men, once it stays in them
//   b.news                      what happened since it was last emptied: [{ what: 'hit' | 'blocked' | 'missed' | 'down' | 'up' | 'round' | 'over', who, hard, part, t }]
//                               'knee', 'ground', 'rolls', 'apart': beaten to one knee, and the short scramble that comes of it when both are (scramble.js)
//                               'foul' (hit with what was hidden), 'found' (that was seen), 'thrown', 'stabbed', 'sliced', 'pulled' (the knife)
//                               and with how.wall 'people' instead of ropes 'shoved': the wall has thrown them back in, from part: [x, z]
//
// Nothing is played from a list, and no dice say whether something lands. A blow takes so long to get there; the other one takes so long to see it (#eyes) and to
// move (NEEDS), and both follow from how good they are, how much breath is left and what hurts. Then an arm is in its way (covers), or the head is not there any
// more, or it lands. Whoever has struck and not landed stands open for a moment, and whoever is good enough sees that in time and strikes there (#answers).
// They see the other's fist start, a little late, and slip, duck, weave under it, pull back, catch it on an arm, or do not; a fist arrives where the head was a moment before it did, so whoever has moved it is missed. Every part of the body goes after where it should be like
// something on a spring, and a blow is a push to those springs: so whatever somebody was doing is broken off by it at once, from the pose they are in.
// A round lasts until one of them goes down. Then their friends have half a minute to get them on their feet; who does not come back to the line has lost.
import { PART, OFF, JOINT } from './moves.js';
import { pose, spun, bent, rot, times, from, over, reach, tipOf, touching } from './acting.js';
import { ACTS } from './acts.js';
import { course, STYLES } from './blows.js';
import { Tumble } from './tumble.js';
import { Scramble } from './scramble.js';
import { rng, hash } from './random.js';

const { sin, cos, min, max, abs, hypot, atan2, exp, PI } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  smooth = u => ((u = clamp(u, 0, 1)), u * u * (3 - 2 * u)),
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  own = v => [v[0], v[1], -v[2]],
  // [to the right, forwards] of somebody who looks along yaw, in the ring; and back
  world = (yaw, r, f) => [cos(yaw) * r - sin(yaw) * f, -sin(yaw) * r - cos(yaw) * f],
  seen = (yaw, x, z) => [cos(yaw) * x - sin(yaw) * z, -sin(yaw) * x - cos(yaw) * z];
export const HALF = 2.45, // from the middle of the ring to the ropes
  REST = 20, // seconds between two rounds
  LONG = 300, // seconds in one round, after which others stop it: two who are both spent can go on for ever without either falling
  BARS = 10, // of breath
  STEP = 1 / 50,
  PROUD = 5.5; // for how long whoever has won holds an arm up
// How good somebody is, in five steps: from which skill on.
export const LEVELS = [['nobody', 0], ['beginner', 0.2], ['medium', 0.4], ['expert', 0.6], ['champion', 0.8]]; // prettier-ignore
export const level = skill => LEVELS.findLast(l => skill >= l[1])?.[0] ?? 'nobody';
// How long it takes to get an arm or oneself where it helps, in seconds, for somebody who can do it; and what that costs, in bars.
const NEEDS = { parry: [0.08, 0.1], shell: [0.09, 0.1], block: [0.1, 0.1], low: [0.1, 0.1], ward: [0.11, 0.2], pull: [0.12, 0.25], slip: [0.12, 0.25], duck: [0.14, 0.4], weave: [0.18, 0.5] }, // prettier-ignore
  // Where somebody can be hurt, each 0 (nothing) to 1: an eye that closes sees what comes from that side late, a brow bleeds into it, ribs cost breath, a hand
  // that is broken no longer hits, a leg makes them slow.
  HURT = ['eyeL', 'eyeR', 'browL', 'browR', 'cheekL', 'cheekR', 'nose', 'mouth', 'ribL', 'ribR', 'handL', 'handR', 'legL', 'legR', 'cutL', 'cutR'], // prettier-ignore
  OPENS = { brow: 0.3, cheek: 0.45, nose: 0.28, mouth: 0.4, rib: 0.75 }, // from here on the skin has burst
  BROKEN = 0.8,
  // the forearm that is in the way: so near to the way of the fist, in metres
  THICK = 0.085,
  RINGS = 0.8, // how much a blow to the head shakes them
  // What can be hidden: how much harder it hits, and how much of it is seen each time, by whoever is looking. A bout has so many eyes on it (Bout.eyes); once
  // they have seen that much, it is over.
  HIDDEN = { knuckles: { hard: 1.3, shows: 0.05 }, club: { hard: 1, shows: 0.4 } },
  FLIES = 11; // a thrown knife, in metres a second
const NEW = { reach: 0, hooks: 0, kicks: 0, sets: 0, feet: 0, breath: 0, tired: 0 },
  ROW = 0.95, // seconds, no more than that between two that belong together
  // what somebody has to know for it
  sort = P => (P.act && !/punch|hand/.test(P.act) ? 'kicks' : P.arc === 'straight' ? 'reach' : 'hooks');
const CORNERS = [[-1, -1], [1, 1], [-1, 1], [1, -1]], // prettier-ignore
  STOOL = HALF - 0.38,
  FAR = 1.32, // how far apart they are when nobody is trying anything
  LINE = 0.62; // from the middle to the mark each of them comes up to
// What a fist can do. lands: seconds until it is there. to: 'head' or 'body'. near: at which distance it is thrown. force. bend: the back when it arrives, [bowed,
// leaning, turned] for the hand on the right. on: how far the hips go with it; low: and down. arc: the way there. lead: with the hand that is in front.
export const PUNCHES = {
  jab: { lead: true, lands: 0.21, near: 1.0, force: 0.3, bend: [5, 2, -20], on: 0.1, arc: 'straight' },
  cross: { lands: 0.27, near: 0.98, force: 0.75, bend: [10, 4, -40], on: 0.13, arc: 'straight' },
  hook: { lead: true, lands: 0.29, near: 0.78, force: 0.85, bend: [6, -4, -44], on: 0.05, arc: 'round' },
  swing: { lands: 0.4, near: 0.86, force: 0.95, bend: [14, 8, -52], on: 0.14, arc: 'round', wild: true },
  uppercut: { lands: 0.32, near: 0.7, force: 0.95, bend: [-6, 2, -26], on: 0.08, low: 0.13, arc: 'under' },
  dig: { lead: true, lands: 0.3, near: 0.76, force: 0.7, bend: [16, 10, -34], on: 0.07, low: 0.14, arc: 'round', body: true },
  bodyjab: { lead: true, lands: 0.27, near: 0.98, force: 0.32, bend: [20, 4, -20], on: 0.12, low: 0.17, arc: 'straight', body: true },
  bodycross: { lands: 0.3, near: 0.9, force: 0.7, bend: [22, 6, -36], on: 0.12, low: 0.15, arc: 'straight', body: true },
}; // prettier-ignore
// Those that come out of recordings (blows.js), for whoever does not only box: act is the movement, and the whole body goes with it. leg: it is for the thigh.
const MOVE = (act, lands, force, arc, o) => ({ act, lands, force, arc, bend: [0, 0, 0], on: 0, ...o });
Object.assign(PUNCHES, {
  lungepunch: MOVE('lungepunch', 0.41, 0.8, 'straight', { tires: 1.4 }),
  knifehand: MOVE('knifehand', 0.4, 0.82, 'round'),
  frontkick: MOVE('frontkick', 0.45, 0.66, 'straight', { tires: 1.5, body: true }),
  sidekick: MOVE('sidekick', 0.48, 0.85, 'straight', { tires: 1.5, body: true }),
  roundkick: MOVE('roundkick', 0.49, 1.35, 'round', { tires: 1.5 }),
  legkick: MOVE('legkick', 0.4, 0.5, 'round', { tires: 1.3, leg: true }),
  lowkick: MOVE('lowkick', 0.4, 0.48, 'straight', { leg: true }),
  knee: MOVE('knee', 0.33, 0.8, 'straight', { body: true }),
  elbow: MOVE('elbow', 0.33, 0.78, 'round', { lead: true }),
  elbowup: MOVE('elbowup', 0.34, 0.76, 'under'),
  elbowdown: MOVE('elbowdown', 0.36, 0.85, 'round'),
  spinelbow: MOVE('spinelbow', 0.48, 1.15, 'round'),
  headbutt: MOVE('headbutt', 0.36, 0.8, 'straight'),
});
// From one knee: into the other one's knee, or the belly.
Object.assign(PUNCHES, {
  kneepunch: { lands: 0.29, near: 0.86, force: 0.7, bend: [14, 6, -30], on: 0.08, arc: 'straight', leg: true, fells: true },
  lowpunch: { lands: 0.3, near: 0.8, force: 0.6, bend: [4, 2, -30], on: 0.08, arc: 'straight', body: true },
}); // prettier-ignore
// Out of the belt, once round, and back in again. tool: how far it reaches beyond the hand.
PUNCHES.club = {
  lands: 0.5,
  near: 1.02,
  force: 1.3,
  bend: [12, 4, -44],
  on: 0.08,
  arc: 'round',
  tool: 0.2,
  right: true,
  belt: true,
};
// With a stick as long as an arm, wound in rag so that it breaks nothing that matters.
Object.assign(PUNCHES, {
  stick: { lands: 0.4, near: 1.22, force: 0.82, bend: [12, 4, -44], on: 0.08, arc: 'round', tool: 0.36, right: true },
  lowstick: { lands: 0.38, near: 1.18, force: 0.7, bend: [18, 8, -36], on: 0.08, low: 0.12, arc: 'round', tool: 0.36, right: true, body: true },
  poke: { lands: 0.33, near: 1.24, force: 0.5, bend: [14, 4, -26], on: 0.14, arc: 'straight', tool: 0.4, right: true, body: true },
}); // prettier-ignore
// What each costs, in bars: a jab half of one, a kick to the head two.
for (const P of Object.values(PUNCHES))
  P.bars = Math.round(4 * (0.3 + 0.85 * P.force) * (P.tires ?? 1) * (P.wild ? 1.4 : 1)) / 4;
const part = P => (P.body ? 'body' : P.leg ? 'leg' : 'head'),
  SKIP = 0.16, // the first moment of a recording is only waiting
  AWAY = { body: 0.12, leg: 0.05, head: 0.04 };
// Where a blow ends, from where the hips are then: [right, up, forwards]; how far they themselves go with it; and from how far off it is thrown.
const ends = new Map();
function endOf(P) {
  let e = ends.get(P.act);
  if (e) return e;
  const A = ACTS[P.act],
    a = new Float64Array(63);
  pose(P.act, A.hits, a, {});
  const t = tipOf(a, A.by, 1),
    go = course(P.act).hips(A.hits)[2];
  e = { tip: [t[0], t[1], -t[2] - go], go, by: A.by, hits: A.hits, long: course(P.act).long };
  P.near = e.tip[2] + go + AWAY[part(P)] + 0.02;
  ends.set(P.act, e);
  return e;
}
for (const n in PUNCHES) if (PUNCHES[n].act) Object.defineProperty(PUNCHES[n], 'near', { configurable: true, enumerable: true, get() { delete this.near; endOf(this); return this.near; }, set(v) { Object.defineProperty(this, 'near', { value: v, writable: true, enumerable: true }); } }); // prettier-ignore
// What is thrown together, and from what skill on.
const SETS = [
  [['jab'], 0], [['jab', 'jab'], 0.2], [['cross'], 0], [['jab', 'cross'], 0.15], [['jab', 'jab', 'cross'], 0.35], [['jab', 'cross', 'hook'], 0.45],
  [['bodyjab', 'cross'], 0.5], [['dig', 'hook'], 0.45], [['cross', 'hook', 'cross'], 0.5], [['jab', 'bodycross', 'hook'], 0.6], [['uppercut', 'hook'], 0.5],
  [['dig', 'dig', 'hook'], 0.6], [['bodycross'], 0.3], [['hook'], 0.2], [['jab', 'uppercut'], 0.55], [['bodyjab'], 0.3],
]; // prettier-ignore
// What an opening is good for.
const ANSWERS = {
  boxer: ['jab', 'cross', 'hook', 'uppercut', 'dig', 'bodycross'],
  kicker: ['jab', 'cross', 'knifehand', 'frontkick', 'sidekick', 'legkick'],
  elbows: ['jab', 'cross', 'elbow', 'elbowup', 'knee'],
  brawler: ['jab', 'cross', 'headbutt', 'knee', 'uppercut'],
  sticks: ['poke', 'stick', 'lowstick', 'jab'],
};
const WILD = [['swing'], ['swing', 'swing'], ['cross', 'swing'], ['swing', 'swing', 'swing']];

// Everything about how the body is held, as numbers that go after a wanted one: hips [right, up, forwards], the way the back leans out of them [right, forwards],
// the chest [bowed, leaning, turned], the head the same.
const HX = 0,
  HY = 1,
  HF = 2,
  UR = 3,
  UF = 4,
  BOW = 5,
  LEAN = 6,
  TURN = 7,
  NOD = 8,
  TILT = 9,
  FACE = 10,
  N = 11, // prettier-ignore
  QUICK = [17, 15, 17, 17, 17, 19, 19, 21, 17, 17, 17];

class Boxer {
  // team: 0 or 1, next: a second one of them, in a corner of their own.
  constructor(bout, i, o, r, team = i, next = false) {
    this.bout = bout;
    this.i = i;
    this.team = team;
    this.corner = CORNERS[team + 2 * next];
    this.r = r;
    this.o = {
      skill: 0.5,
      strong: 0.5,
      tough: 0.5,
      quick: 0.5,
      heart: 0.5,
      bold: 0.5,
      tall: 1,
      lefty: false,
      ...o,
    };
    this.style = STYLES[this.o.style] ?? null; // none: a boxer
    this.side = this.o.lefty ? -1 : 1; // -1: everything the other way round, the right hand in front
    [this.x, this.z] = this.corner.map(v => v * STOOL);
    this.yaw = atan2(this.x, this.z);
    this.vx = this.vz = 0;
    this.wind = o.wind ?? 1; // breath
    this.spent = 0; // since when they have done nothing that costs any
    this.hurt = Object.fromEntries(HURT.map(k => [k, o.hurt?.[k] ?? 0]));
    this.wounds = o.wounds ?? []; // a new list whenever something is added, so that whoever keeps an old one still has it as it was
    this.daze = 0; // how much the last blows still ring
    this.worn = o.worn ?? 0; // what does not come back before tomorrow
    this.face = 0; // how it looks
    this.q = new Float64Array(N);
    this.v = new Float64Array(N);
    this.to = new Float64Array(N);
    this.hands = [0, 1].map(() => ({ p: [0, 1.3, 0.25], v: [0, 0, 0] }));
    this.feet = [0, 1].map(() => ({ x: 0, z: 0, up: 0, t: 1 }));
    this.mode = 'corner';
    this.t = 0;
    this.rest = 0.6 + r();
    this.circles = r() < 0.5 ? -1 : 1;
    this.punch = null;
    this.list = [];
    this.def = null;
    this.beat = r() * 6;
    this.a = new Float64Array(63);
    this.hides = o.hides ?? null;
    this.noticed = 0; // how much of that has been seen
    this.knife = null; // one that stays in them: { at, way } on somebody at rest
    this.bleeds = o.bleeds ?? 0; // out of what a blade has opened: so much worn a second
    this.count = { thrown: 0, landed: 0, blocked: 0, missed: 0, downs: 0 };
    this.knows = { ...NEW, ...o.knows };
    this.did = { ...NEW };
    this.row = { n: 0, t: -9 }; // blows that were there, one after the other
    this.#stance();
    this.q.set(this.to);
    this.places();
  }
  get other() {
    return this.bout.foe(this);
  }
  // How well everything still goes: 1 fresh, less when out of breath or dazed.
  get fresh() {
    return (
      clamp(0.42 + 0.07 * this.knows.tired + (0.58 - 0.07 * this.knows.tired) * this.wind, 0, 1) *
      (1 - 0.4 * min(1, this.daze)) *
      (1 - 0.28 * min(1, this.worn))
    );
  }
  get bars() {
    return this.wind * BARS;
  }
  // Minutes of this round past the first, three at the most: legs get heavy.
  get #long() {
    return this.mode === 'box' ? clamp(this.t / 60 - 1, 0, 3) : 0;
  }
  // The most breath there can be: less for whoever has been beaten up, or has it in the ribs.
  get #most() {
    return (
      (1 - 0.35 * min(1, this.worn) - 0.06 * this.#long) * (1 - 0.15 * max(this.hurt.ribL, this.hurt.ribR))
    );
  }
  // So many bars. Whoever knows how needs less for the same.
  #costs(bars) {
    return (
      (bars / BARS) *
      (1.3 - 0.4 * this.o.skill) *
      (1.15 - 0.3 * this.o.tough) *
      (1 - 0.05 * this.knows.breath)
    );
  }
  spends(bars) {
    this.#spends(bars);
  }
  reads(p, side) {
    return this.#eyes(p, side);
  }
  #spends(bars) {
    this.wind = max(0, this.wind - this.#costs(bars));
    this.did.breath += bars;
    this.spent = 0;
  }
  // ---- how somebody stands who is waiting for the other: chin down, sideways on, on bent knees that never keep quite still
  #stance() {
    const { to, side: s, o } = this,
      tired = 1 - this.wind,
      b = this.beat;
    to[HX] = 0.02 * sin(b * 0.5);
    to[HY] = 0.875 - 0.03 * o.skill - 0.03 * tired + 0.012 * sin(b);
    to[HF] = -0.02 + 0.015 * sin(b * 0.5 + 1);
    to[UR] = 0.03 * sin(b * 0.5);
    to[UF] = 0.08 + 0.1 * tired;
    to[BOW] = 12 + 12 * tired + (1.5 + 4 * tired) * sin(this.breath ?? 0);
    to[LEAN] = 3 * sin(b * 0.5 + 0.5);
    to[TURN] = s * 26;
    to[NOD] = 6 + 6 * o.skill;
    to[TILT] = 0;
    to[FACE] = -s * 20;
    if (this.knee) {
      // one knee on the ground, the other foot before it
      const k = this.knee.up ? 1 - smooth(this.knee.up / 0.5) : smooth(this.knee.t / 0.22);
      to[HY] += (0.5 - to[HY]) * k;
      to[HF] += 0.03 * k;
      to[TURN] *= 1 - 0.4 * k;
      to[FACE] *= 1 - 0.4 * k;
      to[NOD] -= 14 * k; // they have to look up
    } else if (this.style) {
      const [low, bow, turn] = this.style.stand;
      to[HY] -= low;
      to[BOW] += bow;
      to[TURN] += s * turn;
      to[FACE] -= s * turn * 0.9;
    }
  }
  // Where head, shoulders and body are, as this one sees it: [right, up, forwards] in metres from between their feet.
  places() {
    const { q } = this,
      T = this.o.tall,
      turn = from([0, 1, 0], unit([q[UR], 1, -q[UF]])),
      chest = times(turn, bent([q[BOW], q[LEAN], q[TURN]])),
      head = times(chest, bent([q[NOD], q[TILT], q[FACE]])),
      hips = [q[HX], q[HY], -q[HF]],
      c = plus(hips, rot(turn, OFF[PART.chest])),
      n = plus(c, rot(chest, OFF[PART.head])),
      to = v => [v[0] * T, v[1] * T, -v[2] * T];
    this.at = {
      head: to(plus(n, rot(head, [0, 0.12, -0.02]))),
      body: to(plus(c, rot(chest, [0, 0.06, -0.08]))),
      arms: [-1, 1].map((x, i) => to(plus(c, rot(chest, OFF[PART.armL + i])))),
    };
    if (this.punch?.go) this.#carried();
    const f = this.feet[+(this.side < 0)],
      l = this.mine([f.x, 0, f.z]);
    this.at.leg = [(l[0] + this.at.body[0]) / 2, 0.56 * T, (l[2] + this.at.body[2]) / 2 - 0.02];
  }
  // In the middle of a movement of the whole body, head and chest are where that has them.
  #carried() {
    const { at } = this,
      { go } = this.punch,
      T = this.o.tall,
      C = course(this.punch.P.act),
      h = C.hips(go.at),
      w = go.w,
      to = (v, c) => { const n = [go.s * (v[0] - h[0]), v[1], v[2] - h[2]]; return c.map((e, i) => e + (n[i] * T - e) * w); }; // prettier-ignore
    at.head = to(C.head(go.at), at.head);
    at.body = to(C.body(go.at), at.body);
  }
  // A place of theirs in the ring, [x, up, z]; and one in the ring as they see it.
  out(v) {
    const [x, z] = world(this.yaw, v[0], v[2]);
    return [this.x + x, v[1], this.z + z];
  }
  mine([x, y, z]) {
    const [r, f] = seen(this.yaw, x - this.x, z - this.z);
    return [r, y, f];
  }
  // ---------------------------------------------------------------- one step of the fight
  step(dt) {
    this.t += dt;
    this.daze = max(0, this.daze - dt * (0.09 + 0.09 * this.o.tough));
    this.spent += dt;
    // it comes back at a steady rate, once they have stopped spending it for a moment
    this.wind = min(
      max(this.wind, this.#most),
      this.wind +
        dt *
          (this.mode === 'corner' ? 0.03 : (this.spent < 0.7 ? 0.026 : 0.085) * (0.8 + 0.4 * this.o.tough)) *
          (1 + 0.12 * this.knows.breath),
    );
    const { hurt: H } = this;
    // blood runs into the eye, until somebody wipes it off
    if (this.mode === 'box') for (const s of 'LR') if (H['brow' + s] > OPENS.brow) H['eye' + s] = min(0.75, max(H['eye' + s], H['eye' + s] + dt * 0.006 * H['brow' + s])); // prettier-ignore
    if (this.mode === 'corner') for (const s of 'LR') if (H['eye' + s] > 0.2) H['eye' + s] = max(0.2, H['eye' + s] - dt * 0.006); // prettier-ignore
    if (this.bleeds) this.#bleeds(dt);
    this.breath = (this.breath ?? 0) + dt * (3 + 5 * (1 - this.wind));
    this.beat += dt * (3.2 + 3.5 * this.o.quick) * (0.5 + 0.5 * this.fresh);
    if (this.mode === 'box') this.#box(dt);
    else if (this.mode === 'down') this.#down(dt);
    else this.#walks(dt);
  }
  #box(dt) {
    if (this.ground) {
      // the one who came down on the other one does it for both
      if (this.ground.top === this) this.ground.step(dt);
      return;
    }
    const { other: O, bout } = this,
      D = (this.D = hypot(O.x - this.x, O.z - this.z)),
      to = atan2(this.x - O.x, this.z - O.z),
      slow = this.reel > 0 ? 0.35 : 1;
    if (!this.punch?.go) this.yaw += clamp(wrap(to - this.yaw), -1, 1) * (1 - exp(-dt * 9 * slow));
    this.#stance();
    this.reel = max(0, (this.reel ?? 0) - dt);
    if (O.mode !== 'box') {
      // it is not done to hit somebody who is down
      this.punch = this.def = null;
      this.list.length = 0;
      this.#go(dt, D < 1.8 ? -0.8 : 0, 0);
    } else {
      if (this.def) this.def.since = (this.def.since ?? 0) + dt;
      if (this.def && (this.def.t += dt) > this.def.long) this.def = null;
      if (this.clinch) this.#holds(dt);
      else if (this.punch) this.#throws(dt);
      else if (this.reel <= 0) this.#thinks(dt, D);
      if (this.punch?.go) this.#goes();
      else if (!this.clinch) this.#moves(dt, D);
    }
    if (this.knee) this.#kneels(dt, D);
    if (this.def) this.#defends();
    if (this.reel > 0) this.#reels();
    this.#springs(dt);
    this.places();
    this.#arms(dt);
    this.#steps(dt);
  }
  // What next: wait, go in with one or more, or feint.
  #thinks(dt, D) {
    const { o, r, other: O } = this;
    this.rest -= dt * (0.5 + 0.5 * this.fresh);
    if (this.you) return this.#told(D);
    if (this.knee) return this.#low(dt, D);
    if (this.list.length) return this.#next(D);
    if (this.hides === 'club' && this.#cheats(D)) return;
    if (this.#answers(dt, D)) return;
    // out of breath: whoever knows better keeps away until it is back
    if (this.wind < 0.22 && o.skill > 0.3 && !(O.reel > 0.15)) this.airs = 0.35 + 0.3 * o.skill;
    if (this.airs) {
      if (this.wind < min(this.airs, this.#most - 0.05) && !(O.wind < this.wind - 0.1))
        this.away = max(this.away ?? 0, 0.1);
      else this.airs = 0;
    }
    if (this.rest > 0 || this.def) return;
    // two on one get into each other's way, and mostly let each other go first
    if (this.bout.men.length > 2 && r() > 0.02 + 0.06 * o.bold && this.bout.men.some(m => m !== this && m.team === this.team && m.mode === 'box' && m.other === O && (m.punch || m.list.length))) return; // prettier-ignore
    if (this.airs && r() > dt * 0.5) return;
    // too tired, too close and too dazed: hang on to them
    if (
      D < 0.95 &&
      !O.clinch &&
      !O.punch &&
      (this.wind < 0.3 || this.daze > 0.55) &&
      r() < 0.05 + 0.25 * o.skill
    )
      return this.bout.clinches(this);
    const wild = o.skill < 0.3 || (this.daze > 0.5 && r() < 0.3) || (o.bold > 0.8 && r() < 0.15);
    let l;
    const { sets = SETS, wild: worst = WILD } = this.style ?? {};
    if (wild && r() < 0.75) l = worst[Math.floor(r() * worst.length)];
    else {
      const can = sets.filter(([, s]) => s <= o.skill + 0.1);
      // the better they are, the more they look for what is open before they choose
      for (let i = 1 + Math.floor(3.5 * o.skill * this.fresh); i > 0; i--) {
        l = can[Math.floor(r() * can.length)][0];
        if (this.#free(l[0])) break;
      }
      if (D > 1.2 && r() < 0.6 && !/jab|cross/.test(l[0]) && PUNCHES[l[0]].near < 1) l = ['jab', ...l]; // nobody walks into range with a hook
    }
    // no more than there is breath for; and whoever is good keeps some for what the other one may do, unless they see the end of it
    let has = this.wind - (O.daze > 0.6 || wild ? 0 : 0.1 + 0.28 * o.skill);
    this.list = l.filter(n => (has -= this.#costs(PUNCHES[n].bars)) > 0);
    if (!this.list.length) return void (this.rest = 0.4);
    this.keen = 0.7 + r() * 0.8; // for how long they try to get near enough
    this.#next(D);
  }
  // ---- on one knee
  // They have gone down on it: hurt there, out of breath or not quite here any more. secs: for how long at least.
  kneels(secs, soft = false) {
    this.knee = { t: 0, long: secs, up: 0 };
    this.away = 0;
    if (soft) return;
    this.punch = this.def = this.clinch = null;
    this.list.length = 0;
    this.vx *= 0.3;
    this.vz *= 0.3;
    this.bout.tells('knee', this, 0.5);
  }
  #kneels(dt, D) {
    const { knee: K, other: O } = this;
    K.t += dt;
    if (K.up) {
      if ((K.up += dt) > 0.5) this.knee = null;
      return;
    }
    // up again as soon as they can, though not into a fist
    const free = !O.punch || O.punch.done || D > 1.25;
    if (this.reel <= 0 && !this.punch && ((K.t > K.long && free) || K.t > K.long + 1.4)) K.up = dt;
    // both of them down and within reach: whoever has more left goes for the other one
    if (O.knee && !O.knee.up && D < 1.15 && K.t > 0.45 && O.knee.t > 0.25 && this.fresh * (0.5 + this.o.strong) >= O.fresh * (0.5 + O.o.strong)) this.bout.grounds(this); // prettier-ignore
  }
  // What can be done from there: a fist into the knee before them as soon as that is open, or into the belly.
  #low(dt, D) {
    const { o, other: O } = this;
    if (this.rest > 0 || this.def || this.reel > 0 || this.knee.up || this.knee.t < 0.35) return;
    const n = O.punch && !O.punch.done && o.skill < 0.7 ? null : D < PUNCHES.kneepunch.near + 0.09 && O.hurt.legL + O.hurt.legR < 1.6 && !O.knee ? 'kneepunch' : D < PUNCHES.lowpunch.near + 0.09 ? 'lowpunch' : null; // prettier-ignore
    if (!n || this.#costs(PUNCHES[n].bars) > this.wind) return;
    this.throws(n);
    this.rest = 0.5 + 0.8 * (1 - this.fresh);
  }
  // From the ground back on to their feet: where hands and feet are then. was: the pose they were in, and where.
  keeps(was) {
    const { v } = this,
      T = this.o.tall,
      a = spun(was.a, was.yaw - this.yaw),
      [right, on] = seen(this.yaw, was.x - this.x, was.z - this.z);
    a[0] += right / T;
    a[2] -= on / T;
    this.fade = { a, t: this.t, long: 0.8 };
    this.was = null;
    v.fill(0);
    this.#stance();
    this.q.set(this.to);
    this.q[HY] = 0.5;
    this.mode = 'box';
    this.places();
    this.feet.forEach((f, i) => {
      const [x, z] = this.#home(i);
      Object.assign(f, { x, z, up: 0, t: 1 });
    });
  }
  // ---- what is against the rules
  // With the club: when it goes badly, the other one does not see it coming, and there has not been too much of it already. Whoever is good judges that better.
  #cheats(D) {
    const { o, other: O, bout } = this,
      P = PUNCHES.club;
    if (D > P.near + 0.06 || bout.t - (this.fouled ?? -99) < 7 || this.wind < 0.15 || O.punch?.go)
      return false;
    const bad = this.worn + 0.35 * this.daze + 0.2 * (1 - this.wind) - O.worn - 0.2 * (1 - O.wind),
      thinks = bout.eyes * (1 + (1 - o.skill) * 0.5 * (o.bold - 0.3)); // how much they believe they can still do
    if (bad < 0.16 - 0.2 * o.bold || !(O.reel > 0.1 || O.punch?.missed || O.wind < 0.3)) return false;
    if (this.noticed + this.#shows('club') > thinks && bad < 0.5) return false;
    this.throws('club');
    return true;
  }
  #shows(what) {
    return HIDDEN[what].shows * (1.35 - 0.7 * this.o.skill);
  }
  // A blow with it has landed, or the club was out for nothing.
  #fouls(what, k = 1) {
    this.fouled = this.bout.t;
    this.noticed += this.#shows(what) * k;
    this.bout.tells('foul', this, k, what);
  }
  // Out of the crowd, and it goes where it has met them. part: 'body' | 'head'; stays: it is still in there. from: the way it flies, in the ring.
  cuts(way, up, stays) {
    const { hurt: H, v } = this,
      [r, f] = seen(this.yaw, way[0], way[2]),
      l = hypot(r, f) || 1,
      // as somebody at rest has it, who looks along -z: the side it came from
      at = [(-r / l) * 0.15, clamp(up / this.o.tall, 1.08, 1.36), (f / l) * 0.1],
      side = Math.sign(at[0]) || 1,
      K = side < 0 ? 'cutL' : 'cutR';
    H[K] = min(1, max(H[K], stays ? 0.9 : 0.55));
    this.#opens('cut', side, H[K], { at, stays });
    this.wind *= stays ? 0.5 : 0.7;
    this.worn += stays ? 0.22 : 0.1;
    this.bleeds += stays ? 0.0016 : 0.0022; // as long as it is in there it also keeps it shut
    if (stays) this.knife = { at, way: [r / l, 0, -f / l] };
    this.punch = this.def = null;
    this.list.length = 0;
    this.reel = max(this.reel ?? 0, 0.45);
    this.hit = { part: 'body', arc: 'straight', s: side, k: 0.8, t: 0, long: 0.45 };
    v[BOW] += 90;
    v[LEAN] -= side * 120;
    v[HY] -= 0.6;
    this.vx += way[0] * 0.5;
    this.vz += way[2] * 0.5;
    this.bout.tells(stays ? 'stabbed' : 'sliced', this, 0.9, 'body');
    if (stays && this.o.heart < 0.75 && !this.knee) this.kneels(1.1 + 0.8 * (1 - this.fresh));
  }
  // What is done to whoever cannot get up any more. aims: how far beside the middle of the chest.
  pierced([x, z]) {
    const side = Math.sign(x) || 1;
    this.#opens('cut', side, 1, { at: [x, 1.24 + z, -0.1], stays: false });
    this.hurt.cutL = this.hurt.cutR = 1;
    this.bout.tells('pierced', this, 1, 'body');
  }
  // And they stay as they lie. a: the pose
  stays(a) {
    this.ground = null;
    this.tumble = new Tumble(
      a,
      { x: this.x, z: this.z, yaw: this.yaw, tall: this.o.tall },
      { tone: 0, half: HALF },
    );
    this.goes('down');
    this.dead = true;
    this.lies = this.turns = Infinity;
  }
  // It runs, until there is time on the stool: then it comes out, and somebody ties a rag round.
  #bleeds(dt) {
    this.worn += this.bleeds * dt;
    if (this.mode !== 'corner' || this.t < 6) return;
    if (this.knife) {
      this.knife = null;
      this.worn += 0.06;
      this.bout.tells('pulled', this, 0.5);
    }
    this.bleeds = min(this.bleeds, 0.0006);
  }
  // Which hand, or side, it is done with: 0 left, 1 right. Nobody hits with a broken one if they have another.
  #hand(P) {
    if (P.right) return 1;
    const h = +(P.lead ? this.side < 0 : this.side > 0);
    if (P.act && !/punch|hand/.test(P.act)) return h;
    const [l, r] = [this.hurt.handL, this.hurt.handR];
    return [l, r][h] > BROKEN && [l, r][1 - h] < BROKEN ? 1 - h : h;
  }
  // Whether nothing of the other one is in the way of it now.
  #free(name) {
    const P = PUNCHES[name],
      O = this.other;
    return P.leg || !O.meets(this, P, this.#hand(P), P.body ? O.at.body : O.at.head);
  }
  // The other one has struck and not landed, or is still shaken: for so long they are open. Whoever sees it in time strikes there, with the hardest that gets there
  // before it is over. Whoever has never learnt it sees it when it has passed.
  #answers(dt, D) {
    const { o, other: O } = this,
      p = O.punch,
      left = p?.done && (p.missed || p.caught) ? p.lands + p.back - p.t : O.reel > 0.12 ? O.reel : 0;
    if (!left) return !!(this.saw = 0);
    this.saw = (this.saw ?? 0) + dt;
    if (this.saw < 0.3 - 0.27 * o.skill + 0.12 * (1 - this.fresh) || this.answered === (p ?? O.hit))
      return false;
    let best = null;
    for (const n of this.style ? ANSWERS[o.style] : ANSWERS.boxer) {
      const P = PUNCHES[n],
        near = (P.near + 0.09) * (0.5 + 0.5 * o.tall);
      if (D > near || (P.act && P.near > 1 && D < P.near * 0.84) || this.#lasts(P) > left + 0.1 || this.#costs(P.bars) > this.wind) continue; // prettier-ignore
      if (P.force > (best?.force ?? 0) && this.#free(n)) best = { n, force: P.force };
    }
    if (!best) return false;
    this.answered = p ?? O.hit;
    this.list = o.skill > 0.6 && this.wind > 0.4 ? [this.style ? 'cross' : 'hook'] : [];
    this.keen = 0.4;
    this.rest = 0;
    this.throws(best.n);
    this.punch.answer = !!p;
    return true;
  }
  // How well they know a blow like that.
  #own(P) {
    return P.tool ? 0 : this.knows[sort(P)];
  }
  // Seconds until one of theirs is there.
  #lasts(P) {
    const own = this.#own(P),
      again = this.row.n && this.t - this.row.t < ROW ? 0.08 * this.knows.sets : 0;
    return ((P.lands * (1.16 - 0.2 * this.o.quick - 0.12 * this.o.skill)) / (0.55 + 0.45 * this.fresh)) * (1 - 0.06 * own) * (1 - again); // prettier-ignore
  }
  #next(D) {
    const name = this.list[0],
      P = PUNCHES[name];
    if (D > (P.near + 0.09) * (0.5 + 0.5 * this.o.tall)) {
      this.keen -= STEP;
      if (this.keen < 0) {
        this.list.length = 0;
        this.rest = 0.3 + this.r() * 0.6;
      }
      return;
    }
    if (P.act && D < P.near * 0.84 * (0.5 + 0.5 * this.o.tall) && P.near > 1) {
      // no room for a leg like that: a step back first, or something else
      this.keen -= STEP * 2.5;
      this.away = 0.06;
      if (this.keen < 0) this.list.length = 0;
      return;
    }
    this.list.shift();
    this.throws(name);
  }
  // A blow is begun. hand: 0 left, 1 right.
  throws(name) {
    const P = PUNCHES[name],
      { o, r, other: O } = this,
      hand = this.#hand(P),
      lands = this.#lasts(P);
    if (this.#iron(P, hand)) this.count.foul = (this.count.foul ?? 0) + 1;
    this.punch = { name, P, hand, t: 0, lands, back: lands * 0.75, from: [...this.hands[hand].p], to: null, off: [0, 1, 2].map(() => (r() - 0.5) * (P.wild ? 0.2 : 0.17 - 0.13 * o.skill) * (1 - 0.3 * this.#own(P))) }; // prettier-ignore
    if (P.act) this.#sets(this.punch);
    this.#spends(P.bars * (P.act ? 1 - 0.25 * this.#own(P) : 1));
    this.count.thrown++;
    this.def = null;
    this.punch.by = this;
    O.sees(this.punch);
  }
  // Whether there is brass in it.
  #iron(P, hand) {
    return this.hides === 'knuckles' && hand === 1 && (!P.act || /punch/.test(P.act));
  }
  // A movement of the whole body: from where they stand now it goes over the ground the way it was recorded, in steps as long as it takes to get there.
  #sets(p) {
    const e = endOf(p.P),
      T = this.o.tall,
      D = hypot(this.other.x - this.x, this.other.z - this.z) / T,
      need = D - AWAY[part(p.P)] - e.tip[2];
    p.back = p.lands * 0.95;
    p.go = {
      e,
      s: p.hand ? 1 : -1,
      x: this.x,
      z: this.z,
      long: e.go > 0.1 ? clamp(need / e.go, 0, 1.5) : 1,
      at: SKIP,
      w: 0,
      feet: this.feet.map(f => ({ ...f })),
      last: 0,
    };
  }
  #goes() {
    const p = this.punch,
      { go: G } = p,
      { e } = G,
      T = this.o.tall,
      C = course(p.P.act);
    G.at = p.t < p.lands ? SKIP + (e.hits - SKIP) * (p.t / p.lands) : e.hits + (e.long - e.hits) * min(1, (p.t - p.lands) / p.back); // prettier-ignore
    G.w = smooth(p.t / 0.14);
    const h = C.hips(G.at),
      h0 = C.hips(SKIP),
      place = (r, f) => world(this.yaw, G.s * r * T, f * G.long * T),
      [x, z] = place(h[0] - h0[0], h[2] - h0[2]),
      O = this.other;
    this.x = G.x + x;
    this.z = G.z + z;
    this.vx = this.vz = 0;
    // no nearer than bodies can be. Whoever has come in under a kick has spoilt it
    if (
      p.P.near > 1 &&
      p.t < p.lands &&
      p.t > 0.1 &&
      hypot(this.x - O.x, this.z - O.z) < 0.7 &&
      O.mode === 'box'
    ) {
      this.punch = null;
      this.list.length = 0;
      this.reel = max(this.reel ?? 0, 0.12);
      this.hit = null;
      return;
    }
    // the other one gives way, or if it is they who are pushed the whole of it is
    const dx = this.x - O.x,
      dz = this.z - O.z,
      d = hypot(dx, dz) || 1e-6;
    if (d < 0.46 && O.mode === 'box') {
      for (const o of [O, O.punch?.go]) if (o) ((o.x -= (dx / d) * (0.46 - d)), (o.z -= (dz / d) * (0.46 - d))); // prettier-ignore
    }
    const m = HALF - 0.3;
    for (const c of ['x', 'z']) {
      const past = max(0, abs(this[c]) - m) * Math.sign(this[c]);
      G[c] -= past;
      this[c] -= past;
    }
    this.feet.forEach((f, i) => {
      const [r, up, on] = C.foot(G.at, G.s > 0 ? i : 1 - i),
        [fx, fz] = place(r - h0[0], on - h0[2]),
        was = G.feet[i];
      f.x = was.x + (G.x + fx - was.x) * G.w;
      f.z = was.z + (G.z + fz - was.z) * G.w;
      f.up = up * T * G.w;
      f.t = 1;
    });
  }
  #throws(dt) {
    const p = this.punch,
      { P } = p,
      O = this.other,
      s = p.hand ? 1 : -1,
      { to } = this;
    p.t += dt;
    const u = p.t / p.lands;
    // where it is going: until shortly before it is there they still follow the head with it
    if (u < (p.go ? 0.68 : 0.55) || !p.to) {
      const v = this.mine(O.out(P.body ? O.at.body : P.leg ? O.at.leg : O.at.head));
      p.to = v.map((e, i) => e + p.off[i]);
      if (P.arc === 'under') p.to[1] -= 0.09 * this.o.tall;
      if (P.arc === 'round') p.to[0] += s * 0.08;
      else if (!P.body) p.to[2] -= 0.08;
      if (P.act === 'headbutt') p.to[2] -= 0.1; // there are two heads there
      if (P.body && P.arc !== 'round') p.to[2] -= 0.1;
      if (P.tool) {
        // it is the club that is to be there, and the hand that far before it
        const s = this.at.arms[p.hand],
          d = p.to.map((e, i) => e - s[i]),
          l = hypot(...d) || 1;
        p.tool = d.map(e => (e / l) * P.tool);
        p.to = p.to.map((e, i) => e - p.tool[i]);
      }
    }
    // an arm that is in the way: it lands on that
    if (u > 0.72 && !p.caught && !p.done) {
      const c = O.covers(this, p);
      if (c) {
        p.caught = c;
        p.to = this.mine(O.out(c.at));
        const l = hypot(p.to[0], p.to[2]),
          k = 0.09 + (P.tool ?? 0);
        p.to[0] *= 1 - k / l;
        p.to[2] *= 1 - k / l;
      }
    }
    if (p.go) {
      const to = this.#strides(p);
      p.aim = p.aim ? p.aim.map((e, i) => e + (to[i] - e) * (1 - exp(-dt * 45))) : to;
    }
    // first a little away from it, then with all of the back and the hips
    const k =
        u < 0.32
          ? -0.35 * smooth(u / 0.32)
          : u < 1
            ? -0.35 + 1.35 * smooth((u - 0.32) / 0.6)
            : max(0, 1 - (p.t - p.lands - 0.05) / p.back),
      bend = P.bend;
    to[BOW] += bend[0] * max(k, 0);
    to[LEAN] += s * bend[1] * k;
    to[TURN] += (s * bend[2] - (k > 0 ? to[TURN] * 0.6 : 0)) * k;
    to[HF] += P.on * k;
    to[HY] -=
      (P.low ?? 0) *
      (P.arc === 'under'
        ? u < 0.6
          ? smooth(u / 0.4)
          : max(0, 1 - (u - 0.6) * 3)
        : max(0, min(1, k * 1.3 + 0.3)));
    to[FACE] += -(to[TURN] - this.side * 26) * 0.75;
    if (u >= 1 && !p.done) {
      p.done = true;
      this.#lands(p);
    }
    if (p.t > p.lands + p.back * (this.list.length ? 0.35 : 1)) {
      this.punch = null;
      if (this.list.length) this.#next(this.D);
      else {
        // out again, or on to the next thing
        this.rest = (0.25 + this.r() * 1.9) * (1.3 - 0.8 * this.o.bold) * (1.9 - 0.9 * this.wind);
        this.away = this.r() < 0.35 + 0.5 * this.o.skill ? 0.5 + this.r() * 0.5 : 0;
      }
    }
  }
  // The fist is there. Is anybody?
  #lands(p) {
    const O = this.other,
      { P } = p,
      end = p.go ? this.#strides(p) : this.#reaches(p.to, p.hand),
      h = O.mine(this.out(p.tool ? end.map((e, i) => e + p.tool[i]) : end)),
      a = P.body ? O.at.body : P.leg ? O.at.leg : O.at.head,
      d = P.body
        ? max(0, hypot(h[0] - a[0], h[2] - a[2]) - 0.14, abs(h[1] - a[1]) - 0.1)
        : P.leg
          ? max(0, hypot(h[0] - a[0], h[2] - a[2]) - 0.1, abs(h[1] - a[1]) - 0.15)
          : hypot(h[0] - a[0], h[1] - a[1], h[2] - a[2]) - 0.07,
      iron = this.#iron(P, p.hand),
      fist = !iron && !P.tool && (!P.act || /punch|knifehand/.test(P.act)),
      K = p.hand ? 'handR' : 'handL',
      force = P.force * (0.6 + 0.8 * this.o.strong) * (0.5 + 0.5 * this.fresh) * (fist && this.hurt[K] > BROKEN ? 0.35 : 1) * (iron ? HIDDEN.knuckles.hard : 1) * (1 + 0.07 * this.#own(P)) * (1 - 0.75 * (this.bout.how.soft ?? 0)); // prettier-ignore
    p.iron = iron || !!P.belt;
    // bone on bone: the top of a head and the point of an elbow are harder than a hand
    const hard = p.caught ? 0.5 : !P.body && !P.leg && d < 0.13 ? (h[1] - a[1] > 0.02 ? 1 : 0.3) : 0;
    if (fist && hard) {
      const was = this.hurt[K];
      this.hurt[K] = min(1, was + 0.07 * hard * force * force * (1.4 - 0.6 * this.o.tough));
      if (was < BROKEN && this.hurt[K] >= BROKEN) {
        this.worn += 0.12;
        this.#opens('hand', p.hand ? 1 : -1, 1);
        this.bout.tells('broken', this, 1, 'hand');
      }
    }
    if (p.caught || d < 0.13) this.#there(P, (p.caught ? 0.6 : 1) * min(1.2, force / (0.3 + 0.5 * P.force)));
    if (p.caught) {
      p.back *= 1.2;
      this.count.blocked++;
      O.catches(this, p, force);
      if (P.belt) this.#fouls('club', 0.8);
    } else if (d < 0.13) {
      const clean = d < 0.075 ? 1 : 0.4;
      this.count.landed++;
      O.struck(this, p, force * clean, clean < 1, [h[0] - a[0], h[1] - a[1]]);
      if (p.iron) this.#fouls(P.belt ? 'club' : 'knuckles', clean);
    } else {
      p.missed = true;
      this.row.n = 0;
      if (O.def && O.def.kind !== 'shell') O.did.feet += 2.5; // it was not luck
      this.count.missed++;
      p.back *= P.wild ? 2 : 1.45; // there was nothing to stop it: it takes a moment to be back
      this.#spends(0.15);
      if (P.belt) this.#fouls('club', 1.2); // there it is, in the air, for everybody to see
      this.bout.tells('missed', this, 0, part(P));
      if (P.wild) this.v[TURN] += (p.hand ? -1 : 1) * 240; // it takes them round with it
    }
  }
  // One of theirs was there: what they have learnt by that.
  #there(P, much) {
    const { did, row } = this;
    // from too near it is not distance that is learnt
    if (!P.tool) did[sort(P)] += sort(P) === 'reach' && this.D < 0.84 ? 0.3 * much : much;
    row.n = this.t - row.t < ROW ? row.n + 1 : 1;
    row.t = this.t;
    if (row.n > 1) did.sets += 0.5 * much;
    if (this.wind < 0.35) did.tired += much;
  }
  // The same for a movement of the whole body: it can be brought a hand's breadth or two from where it was recorded to go.
  #strides(p) {
    const { tip } = p.go.e,
      T = this.o.tall,
      at = [p.go.s * tip[0] * T, tip[1] * T, tip[2] * T],
      d = p.to.map((e, i) => e - at[i]),
      l = hypot(...d);
    return l > 0.34 ? at.map((e, i) => e + (d[i] / l) * 0.34) : p.to;
  }
  // How far an arm goes.
  #reaches(v, hand) {
    const s = this.at.arms[hand],
      d = v.map((e, i) => e - s[i]),
      l = hypot(...d),
      most = 0.585 * this.o.tall;
    return l > most ? s.map((e, i) => e + (d[i] / l) * most) : v;
  }
  // ---------------------------------------------------------------- not being hit
  // The other one's shoulder has moved. What they do about it, if they can still do anything.
  sees(p) {
    if (this.mode !== 'box' || this.clinch || this.you) return;
    // nobody sees what comes from behind them
    if (p.by && p.by !== this.other && this.mine([p.by.x, 0, p.by.z])[2] < 0.1) return;
    const { o, r } = this,
      { P } = p,
      side = p.hand ? -1 : 1, // on which side of me it comes: their right is my left
      late = this.#eyes(p, side),
      left = p.lands - late;
    if (this.punch?.go || this.reel > 0.15 || (this.punch && this.punch.t > this.punch.lands * 0.4)) return; // in the middle of something
    if (left < 0.03) return; // it is there before they know of it
    if (this.def?.t < this.def?.long * 0.5 && this.def.kind === 'weave') return; // under that one as well
    if (P.leg) {
      // there is no arm down there: a step back, if there is time for one
      if (left > 0.3 - 0.1 * o.skill) this.away = max(this.away ?? 0, left + 0.1);
      return;
    }
    // what there is time for. Whoever has not learnt it takes longer over the same
    const slow = (1.6 - 0.72 * o.skill) * (1 + 0.3 * (1 - this.fresh)),
      can = kind => NEEDS[kind][0] * slow <= left && this.#costs(NEEDS[kind][1]) <= this.wind,
      round = P.arc === 'round',
      W = this.style?.wards;
    let kind;
    if (W && can('ward') && r() < 0.35 + 0.4 * o.skill) {
      const l = P.body ? W.low : round ? W.round : W.straight;
      this.defend(P.body ? 'low' : 'block', side, late);
      Object.assign(this.def, { act: l[Math.floor(r() * l.length)], long: max(this.def.long, left + 0.22), up: late + NEEDS.ward[0] * slow }); // prettier-ignore
      this.def.lands = left;
      this.#spends(NEEDS.ward[1]);
      if (this.punch && !this.punch.done) this.punch = null;
      return;
    }
    // to be out of the way leaves both hands free: whoever is good and has the breath for it likes that better
    const away = P.body ? ['pull'] : round ? ['duck', 'weave', 'pull'] : P.arc === 'under' ? ['pull', 'slip'] : ['slip', 'slip', 'duck', 'pull'], // prettier-ignore
      arm = P.body ? 'low' : round ? 'block' : P.arc === 'under' ? 'shell' : p.name === 'jab' && r() < 0.7 ? 'parry' : 'shell', // prettier-ignore
      free = away.filter(can);
    if (o.skill < 0.2)
      kind = r() < 0.75 ? 'shell' : 'pull'; // both arms up, whatever it is
    else if (free.length && (r() < (0.15 + 0.6 * o.skill) * min(1, 2 * this.wind) || !can(arm)))
      kind = free[Math.floor(r() * free.length)]; // prettier-ignore
    else kind = arm;
    // not sooner than it is wanted, or the fist would only follow
    const waits = o.skill > 0.4 && free.includes(kind) ? max(late, p.lands * 0.5 - 0.03) : late;
    this.defend(kind, side, waits);
    this.#spends(NEEDS[kind][1]);
    if (this.punch && !this.punch.done) this.punch = null; // rather that than go on with it
  }
  // How long until they see that something is coming, from where it starts. A little of it is different every time, as it is with everybody.
  #eyes(p, side) {
    const { o, r, hurt: H, other: O } = this;
    return max(
      0.05,
      0.29 -
        0.2 * o.skill -
        0.03 * o.quick +
        0.12 * (1 - this.fresh) +
        0.13 * (side < 0 ? H.eyeL : H.eyeR) +
        (this.def?.t > 0 ? 0.04 : 0) - // still busy with the last one
        0.07 * (1 - O.o.skill) - // it is written all over whoever has never learnt to hide it
        (p.P.wild ? 0.05 : 0) +
        0.09 * (r() - 0.5),
    );
  }
  // kind: slip, duck, weave, pull (back), block (one arm at the side of the head), shell (both before the face), low (elbows on the ribs), parry.
  defend(kind, side = 1, late = 0) {
    const away = kind === 'slip' ? (this.r() < 0.7 ? -side : side) : side,
      long = {
        slip: 0.34,
        duck: 0.36,
        weave: 0.56,
        pull: 0.38,
        block: 0.36,
        shell: 0.42,
        low: 0.36,
        parry: 0.26,
      }[kind];
    this.def = { kind, side: away, t: -max(0, late), long };
  }
  #defends() {
    const { kind, side: s, t, long } = this.def,
      { to } = this;
    if (t < 0) return;
    const k = smooth(t / 0.09) * smooth((long - t) / 0.16);
    if (kind === 'slip') {
      to[HX] += s * 0.09 * k;
      to[HY] -= 0.05 * k;
      to[UR] += s * 0.24 * k;
      to[LEAN] += s * 15 * k;
      to[TURN] += -s * 16 * k;
      to[TILT] += -s * 6 * k;
    } else if (kind === 'duck') {
      to[HY] -= 0.25 * k;
      to[UF] += 0.14 * k;
      to[BOW] += 14 * k;
      to[NOD] -= 18 * k;
      to[HF] -= 0.08 * k;
    } else if (kind === 'weave') {
      // down on the one side, under it, and up on the other
      const u = clamp(t / (long - 0.1), 0, 1),
        x = -cos(u * PI) * s,
        low = sin(u * PI);
      to[HY] -= 0.24 * low;
      to[HX] += x * 0.13 * k;
      to[UR] += x * 0.2 * k;
      to[LEAN] += x * 14 * k;
      to[BOW] += 14 * low;
      to[UF] += 0.1 * low;
      to[NOD] -= 14 * low;
    } else if (kind === 'pull') {
      to[HF] -= 0.12 * k;
      to[UF] -= 0.3 * k;
      to[BOW] -= 14 * k;
      to[HY] -= 0.03 * k;
      to[NOD] += 8 * k;
    } else if (kind === 'block') {
      to[LEAN] -= s * 5 * k;
      to[TURN] -= s * 8 * k;
      to[NOD] += 8 * k;
    } else if (kind === 'shell') {
      to[BOW] += 10 * k;
      to[NOD] += 12 * k;
      to[HY] -= 0.03 * k;
    } else if (kind === 'low') {
      to[BOW] += 12 * k;
      to[LEAN] += s * 9 * k;
      to[HY] -= 0.06 * k;
    } else if (kind === 'parry') to[TURN] -= this.side * 14 * k;
  }
  // Whether an arm of theirs is where that blow is going: { at: the place on it, hand: which }.
  covers(who, { P, hand, to }) {
    if (P.leg) return null;
    const d = this.def;
    // an arm that goes to meet it (made) is brought there, if it has had the time
    if (d?.act) return (d.since ?? 0) >= d.up && d.t < d.long && d.side === (hand ? -1 : 1) ? { at: this.hands[+(d.side > 0)].p.slice(), hand: +(d.side > 0) } : null; // prettier-ignore
    return this.meets(who, P, hand, this.mine(who.out(to)));
  }
  // The last of the way it comes, and the two forearms as they are at this moment. goal: where it goes, as this one sees it.
  meets(who, P, hand, goal) {
    const side = hand ? -1 : 1,
      from = this.mine(who.out(who.at.arms[hand])),
      l = hypot(from[0] - goal[0], from[2] - goal[2]) || 1,
      [r, f] = [(from[0] - goal[0]) / l, (from[2] - goal[2]) / l],
      way = P.arc === 'round' ? [0.75 * side + 0.3 * r, 0.05, 0.6 * f] : P.arc === 'under' ? [0.3 * r, -0.85, 0.45 * f] : [r, 0, f]; // prettier-ignore
    let best = THICK,
      at = null;
    for (const i of [0, 1]) {
      const h = this.hands[i].p,
        e = this.#elbow(i);
      for (let u = 0.09; u < 0.34; u += 0.05) {
        const q = goal.map((v, c) => v + way[c] * u),
          k = clamp(((q[0] - h[0]) * (e[0] - h[0]) + (q[1] - h[1]) * (e[1] - h[1]) + (q[2] - h[2]) * (e[2] - h[2])) / (hypot(e[0] - h[0], e[1] - h[1], e[2] - h[2]) ** 2 || 1), 0, 1), // prettier-ignore
          on = h.map((v, c) => v + (e[c] - v) * k),
          d = hypot(q[0] - on[0], q[1] - on[1], q[2] - on[2]);
        if (d < best) ((best = d), (at = { at: on, hand: i }));
      }
    }
    return at;
  }
  // Where an elbow is: two bones as long as each other, and it hangs down and a little out.
  #elbow(i) {
    const s = this.at.arms[i],
      h = this.hands[i].p,
      d = h.map((v, c) => v - s[c]),
      l = max(0.05, hypot(...d)),
      half = 0.29 * this.o.tall,
      off = Math.sqrt(max(0, half * half - (l * l) / 4)),
      n = d.map(v => v / l),
      pole = [(i ? 1 : -1) * 0.35, -1, -0.1],
      k = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2],
      o = pole.map((v, c) => v - k * n[c]),
      ol = hypot(...o) || 1;
    return s.map((v, c) => v + d[c] / 2 + (o[c] / ol) * off);
  }
  // ---------------------------------------------------------------- being hit
  // It is on the arm. That shakes them, and no more.
  catches(who, p, force) {
    const s = p.hand ? -1 : 1,
      h = this.hands[p.caught.hand];
    h.v[2] -= 2.2 * force;
    if (p.P.arc === 'round') h.v[0] -= s * 1.6 * force;
    this.v[BOW] -= 60 * force;
    this.v[HF] -= 0.5 * force;
    this.v[TURN] -= s * 40 * force;
    this.wind = max(0, this.wind - 0.03 * force);
    this.worn += 0.008 * force;
    if (p.iron) {
      const K = p.caught.hand ? 'handR' : 'handL';
      this.hurt[K] = min(1, this.hurt[K] + 0.3 * force);
    }
    this.#pushed(who, 0.35 * force);
    this.bout.tells('blocked', who, force, part(p.P));
    this.rest = min(this.rest, 0.1 + 0.4 * this.r()); // and now it is their turn
  }
  // Skin that has burst: seen from now on.
  #opens(place, side, much, more) {
    this.wounds = [...this.wounds.filter(w => w.place !== place || w.side !== side), { ...more, place, side, much, t: this.wounds.find(w => w.place === place && w.side === side)?.t ?? this.bout.t }]; // prettier-ignore
  }
  // What it does to the place it has met. off: from the middle of the head, or the body, to the right and up, in metres; edge: elbows and heads cut, fists bruise.
  #marks(P, s, force, off, iron) {
    const { hurt: H, o } = this,
      edge = iron || /elbow|headbutt/.test(P.act ?? ''),
      n = 0.14 * force * (1.35 - 0.6 * o.tough),
      adds = (place, side, by) => {
        const k = place + (side ? (side < 0 ? 'L' : 'R') : '');
        H[k] = min(1, H[k] + by);
        const at = OPENS[place];
        if (at && H[k] > at) this.#opens(place, side, H[k]);
        else if (place === 'eye' && H[k] > 0.6) this.#opens('eye', side, H[k]);
      },
      side = P.arc === 'round' ? s : Math.sign(off[0]) || s,
      wide = P.arc === 'round' || abs(off[0]) > 0.022;
    if (P.leg) return adds('leg', s, 1.3 * n);
    if (P.body) return adds('rib', side, n);
    if (!wide) return adds(off[1] > 0.035 ? 'brow' : off[1] > -0.02 && P.arc !== 'under' ? 'nose' : 'mouth', off[1] > 0.035 ? side : 0, 1.3 * n); // prettier-ignore
    if (off[1] > 0.02) return (adds('brow', side, n * (edge ? 2.2 : 1.1)), adds('eye', side, 0.5 * n));
    if (off[1] > -0.03 && P.arc !== 'under') return (adds('eye', side, 1.3 * n), adds('cheek', side, n * (edge ? 1.5 : 0.7))); // prettier-ignore
    adds(P.arc === 'under' ? 'mouth' : 'cheek', P.arc === 'under' ? 0 : side, 1.2 * n);
  }
  struck(who, p, force, graze = false, off = [0, 0]) {
    const { v, o, r } = this,
      s = p.hand ? -1 : 1, // where it came from, on my side
      { P } = p,
      k = clamp(force, 0.1, 1.3);
    this.#marks(P, s, force, off, p.iron);
    // whatever they were at is over
    if (!graze || force > 0.3) {
      this.punch = this.def = null;
      this.list.length = 0;
      this.reel = max(this.reel ?? 0, 0.12 + 0.34 * k * (1.2 - 0.4 * o.tough));
      this.hit = { part: part(P), arc: P.arc, s, k, t: 0, long: this.reel };
    }
    if (P.leg) {
      v[HY] -= 1.5 * k;
      v[UR] += s * 1.4 * k;
      v[LEAN] += s * 120 * k;
      v[NOD] += 120 * k;
      this.wind = max(0, this.wind - 0.04 * k);
      this.daze += 0.04 * k;
      this.worn += 0.06 * k * (1.4 - 0.8 * o.tough);
    } else if (P.body) {
      v[BOW] += 150 * k;
      v[HF] -= 1.9 * k;
      v[HY] -= 0.7 * k;
      v[UF] += 1.2 * k;
      if (P.arc === 'round') {
        v[LEAN] += s * 170 * k;
        v[HX] -= s * 0.8 * k;
      }
      this.wind = max(0, this.wind - 0.11 * k);
      this.daze += 0.09 * k;
      this.worn += 0.03 * k * (1.4 - 0.8 * o.tough);
    } else {
      if (P.arc === 'round') {
        v[FACE] -= s * 620 * k;
        v[TILT] -= s * 330 * k;
        v[TURN] -= s * 130 * k;
        v[UR] -= s * 1.5 * k;
        v[HX] -= s * 0.6 * k;
      } else if (P.arc === 'under') {
        v[NOD] -= 760 * k;
        v[BOW] -= 190 * k;
        v[HY] += 0.35 * k;
        v[UF] -= 1.7 * k;
      } else {
        v[NOD] -= 560 * k;
        v[BOW] -= 110 * k;
        v[UF] -= 1.8 * k;
        v[HF] -= 0.6 * k;
        v[FACE] -= s * 190 * k;
      }
      this.daze += force * RINGS * (0.98 - 0.46 * o.tough) * (1 + 0.7 * min(1.6, this.worn));
      this.worn += 0.045 * force * (1.4 - 0.8 * o.tough);
      this.face = min(1, this.face + 0.05 * force);
    }
    for (const h of this.hands) {
      h.v[1] -= 1.6 * k;
      h.v[0] += (r() - 0.5) * 2 * k;
    }
    this.#pushed(who, 0.5 * k + 0.9 * k * k);
    this.rest = max(this.rest, 0.1 + 0.3 * r());
    this.bout.tells('hit', who, force, part(P));
    const { throws } = this.bout.how;
    if (throws && throws.who === this.i && this.bout.round >= throws.round && k > 0.25)
      return this.falls({ ...p, force: k }, true);
    // how near that was to being the end of it
    const least = 1 + 0.22 * o.heart - 0.22 * min(1.6, this.worn) - 0.1 * this.#long;
    if (
      this.daze > 1 + 0.22 * o.heart - 0.22 * min(1.6, this.worn) - 0.1 * this.#long ||
      (P.body && this.wind < 0.05 && k > 0.45 && r() < 0.5)
    )
      return this.falls({ ...p, force: k });
    // not quite: on to one knee
    const leg = max(this.hurt.legL, this.hurt.legR);
    if (!this.ground && !this.knee && ((k > 0.35 && this.daze > least - 0.17) || (P.leg && k > 0.3 && (P.fells || leg > 0.55)) || (P.body && k > 0.4 && this.wind < 0.14)))
      this.kneels(0.9 + 0.9 * (1 - this.fresh) + 0.7 * r()); // prettier-ignore
  }
  #pushed(who, by) {
    const d = hypot(this.x - who.x, this.z - who.z) || 1;
    this.vx += ((this.x - who.x) / d) * by * 1.7;
    this.vz += ((this.z - who.z) / d) * by * 1.7;
  }
  // As long as it still has them: the hands come down, or go up over the head, the knees give.
  #reels() {
    const { hit: H, to } = this;
    if (!H) return;
    const k = smooth(this.reel / 0.25) * H.k;
    to[HY] -= 0.09 * k + 0.05 * min(1, this.daze);
    if (H.part === 'body') {
      to[BOW] += 26 * k;
      to[UF] += 0.12 * k;
      to[NOD] += 10 * k;
    } else {
      to[UF] -= 0.1 * k;
      to[NOD] += 10 * k;
      to[LEAN] -= H.s * 6 * k;
      if (H.arc === 'round') to[FACE] -= H.s * 20 * k;
    }
    // dazed, they sway
    to[UR] += 0.12 * min(1, this.daze) * sin(this.t * 5.2);
  }
  // Down. The blow takes them the way it went, for as long as it has them (tumble.js); then they are somebody again who lies there, and gets up or does not.
  falls(p, played = false) {
    const { P, hand } = p ?? { P: PUNCHES.cross, hand: 1 },
      s = hand ? -1 : 1, // the side it came from
      { r, o, other: O } = this,
      k = clamp(p?.force ?? 0.6, 0.2, 1.2),
      out = !played && this.daze > 1.12 + 0.5 * o.heart,
      d = hypot(this.x - O.x, this.z - O.z) || 1,
      on = [(this.x - O.x) / d, (this.z - O.z) / d],
      aside = world(this.yaw, -s, 0),
      way = (a, b, up) => [on[0] * a + aside[0] * b, up, on[1] * a + aside[1] * b],
      blow = P.leg
        ? { part: s > 0 ? 'legR' : 'legL', to: way(0.4, 1.4 + 1.8 * k, 0) }
        : P.body
          ? { part: 'body', to: P.arc === 'round' ? way(0.5, 0.9 + 0.9 * k, 0) : way(0.8 + 1.1 * k, 0, 0) }
          : P.arc === 'round'
            ? { part: 'head', to: way(0.5, 1.2 + 2.2 * k, 0.1) }
            : P.arc === 'under'
              ? { part: 'head', to: way(0.9 + 1.4 * k, 0.3, 0.6 + k) }
              : { part: 'head', to: way(1.2 + 2 * k, 0.25, 0.2) }; // prettier-ignore
    this.foe = { x: O.x, z: O.z, r: 0.2 };
    // out on their feet: stiff as a post, or everything goes at once
    const tone = out ? (r() < 0.45 ? 0.95 : 0.05) : P.body ? 0.1 + 0.3 * r() : 0.3 + 0.5 * r(),
      people = this.bout.how.wall === 'people';
    this.tumble = new Tumble(this.#shape(), { x: this.x, z: this.z, yaw: this.yaw, tall: o.tall }, {
      ...blow, tone, awake: !out, vx: this.vx * 0.5, vz: this.vz * 0.5, who: r(), half: HALF, wide: people ? 0.35 : 0.08, ring: [this.foe],
    }); // prettier-ignore
    if (this.ground) this.ground.lets(O);
    this.knee = null;
    this.mode = 'down';
    this.t = 0;
    this.punch = this.def = this.clinch = null;
    this.reel = 0;
    this.list.length = 0;
    this.count.downs++;
    this.vx = this.vz = 0;
    const left =
      (played ? 0 : 1) *
      (o.heart * 1.15 +
        0.3 * o.tough +
        0.75 -
        this.worn * 0.62 -
        0.32 * this.count.downs * (1 - 0.6 * o.heart) -
        (out ? 0.3 : 0) -
        0.3 * r());
    this.lies = left > 0 ? 2.6 + 7 * clamp(1 - left, 0, 1) + 3 * r() : Infinity;
    // whoever lies there for long comes to on their side
    this.turns = this.lies > 5.5 && r() < 0.6 ? 3 + 2 * r() : Infinity;
    this.bout.fell(this, left > 0, played);
  }
  #down(dt) {
    const { tumble: T, other: O } = this;
    [this.foe.x, this.foe.z] = [O.x, O.z];
    T.step(dt);
    [this.x, this.z] = [T.x, T.z];
    if (this.t > this.turns && !T.loose) {
      this.turns = Infinity;
      T.turns();
    }
    if (this.t > this.lies && !T.stands) T.rises(2.5 + 1.3 * this.r());
    if (T.up) {
      this.yaw = T.yaw;
      this.tumble = null;
      this.daze = min(this.daze, 0.45);
      this.bout.tells('up', this, 0);
      this.goes('corner');
    }
  }
  // ---------------------------------------------------------------- holding on
  #holds(dt) {
    const O = this.other,
      { to } = this;
    this.clinch.t += dt;
    to[UF] += 0.16;
    to[BOW] += 8;
    to[HY] -= 0.02;
    to[TURN] *= 0.3;
    to[FACE] = this.clinch.side * 34;
    to[TILT] = this.clinch.side * 12;
    // they lean on each other and shuffle round
    const a = atan2(this.x - O.x, this.z - O.z) + 0.25 * dt,
      mx = (this.x + O.x) / 2,
      mz = (this.z + O.z) / 2,
      d = this.D / 2 + (0.27 - this.D / 2) * (1 - exp(-dt * 4));
    this.x = mx + sin(a) * d;
    this.z = mz + cos(a) * d;
    this.wind = min(1, this.wind + dt * 0.035);
  }
  // ---------------------------------------------------------------- the feet
  #moves(dt, D) {
    const { o } = this,
      O = this.other;
    let on = 0;
    if (this.knee) return this.#go(dt, 0, 0);
    if (this.you) return this.#go(dt, this.you.on * 1.5 * (1 + 0.16 * this.knows.feet), this.you.by * 1.3 * (1 + 0.16 * this.knows.feet)); // prettier-ignore
    if (this.away > 0) {
      this.away -= dt;
      on = -1.1;
    } else if (this.list.length || (this.punch && !this.punch.done)) {
      const P = PUNCHES[this.punch?.name ?? this.list[0]];
      on = clamp((D - P.near * (0.5 + 0.5 * o.tall) + 0.02) * 7, -0.4, 1.9);
    } else {
      const want = FAR + (this.style?.near ?? 0) + 0.15 * (0.5 - o.bold) + 0.12 * (1 - this.wind);
      on = clamp((D - want) * 2.2, -1, 0.75);
    }
    if ((this.turn = (this.turn ?? 0) - dt) < 0) {
      this.turn = 1.2 + 3 * this.r();
      if (this.r() < 0.45) this.circles *= -1;
      this.idle = this.r() < 0.3;
    }
    // with the ropes behind them they go round, and not back
    const back = max(abs(this.x), abs(this.z)) / HALF;
    let by =
      this.circles * (this.idle ? 0.08 : 0.34 + 0.25 * o.quick) * (this.punch ? 0.3 : 1) +
      (back > 0.78 && on < 0 ? this.circles * 0.6 : 0);
    if (O.punch?.go && !O.punch.done) on = min(on, -0.2); // nobody walks into a foot or an elbow that is on its way
    if (O.reel > 0.2 && o.bold > 0.5 && this.wind > 0.4 && D > 0.9) on = max(on, 1.1);
    const more = this.bout.men.length > 2 && o.skill > 0.2 && this.#second();
    if (more) {
      // round the one before them, so that this one stands in the way of the other; and never between the two
      const [x, , z] = this.mine([more.x, 0, more.z]),
        d = hypot(x, z),
        k = o.skill * clamp((2.6 - d) / 1.2, 0, 1);
      by += (-Math.sign(x) * 1.5 - by) * k;
      if (d < 1.35 && !this.punch?.go) on = min(on, on * (1 - k) - 1.1 * k);
    }
    const lame = 1 - 0.45 * max(this.hurt.legL, this.hurt.legR);
    this.#go(dt, on * (0.6 + 0.4 * this.fresh) * lame, by * (0.5 + 0.5 * this.fresh) * lame);
  }
  // Of those against them, whoever is not the one they look at.
  #second() {
    return this.bout.men.find(m => m.team !== this.team && m !== this.other && m.mode === 'box');
  }
  #go(dt, on, by) {
    if (this.reel > 0.1) on = by = 0;
    const [x, z] = world(this.yaw, by, on),
      k = 1 - exp(-dt * (this.reel > 0 ? 4.5 : 8));
    this.vx += (x - this.vx) * k;
    this.vz += (z - this.vz) * k;
    this.did.feet += 0.12 * hypot(this.vx, this.vz) * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    // never through each other
    for (const O of this.bout.men) {
      if (O === this || O.mode !== 'box') continue;
      const dx = this.x - O.x,
        dz = this.z - O.z,
        d = hypot(dx, dz) || 1e-6;
      if (d >= 0.52) continue;
      this.x += (dx / d) * (0.52 - d) * 0.5;
      this.z += (dz / d) * (0.52 - d) * 0.5;
      O.x -= (dx / d) * (0.52 - d) * 0.5;
      O.z -= (dz / d) * (0.52 - d) * 0.5;
    }
    // the ropes give, and send them back; people do not wait for that
    const m = HALF - 0.3;
    if (this.bout.how.wall === 'people') return this.#caught(dt, m);
    for (const [c, v] of [
      ['x', 'vx'],
      ['z', 'vz'],
    ]) {
      const over = abs(this[c]) - m;
      if (over <= 0) continue;
      const s = Math.sign(this[c]);
      this[v] -= s * over * 60 * dt;
      if (over > 0.16) this[c] = s * (m + 0.16);
      if (this[v] * s > 0.8) this.bout.tells('ropes', this, this[v] * s);
      this[v] *= exp(-dt * 6);
    }
  }
  // Where there are no ropes, people stand shoulder to shoulder. Whoever comes up against them is held off by hands, and thrown back in by the same hands:
  // a step or two that they did not mean to take, with the head left behind. Never down: nobody has paid to see that.
  #caught(dt, m) {
    const { v, r } = this;
    this.held = max(0, (this.held ?? 0) - dt);
    for (const [c, w] of [
      ['x', 'vx'],
      ['z', 'vz'],
    ]) {
      const over = abs(this[c]) - m;
      if (over <= 0) continue;
      const s = Math.sign(this[c]),
        fast = max(0, this[w] * s);
      if (over > 0.2) this[c] = s * (m + 0.2);
      this[w] -= s * over * 45 * dt;
      if (fast) this[w] *= exp(-dt * 7);
      // a moment of hands on their back before it comes, longer for whoever only leans there
      this.leant = (this.leant ?? 0) + dt * (1 + 5 * fast);
      if (this.leant < 0.22 || this.held > 0 || this.clinch) continue;
      const hard = min(1, 0.45 + 0.3 * r() + 0.35 * fast),
        aside = (r() - 0.5) * 1.1,
        [x, z] = c === 'x' ? [-s, aside] : [aside, -s],
        [right, on] = seen(this.yaw, x, z);
      this.leant = 0;
      this.held = 0.55 + 0.5 * r();
      this.vx = x * (1.7 + 1.5 * hard);
      this.vz = z * (1.7 + 1.5 * hard);
      this.punch = this.def = this.hit = null;
      this.list.length = 0;
      this.reel = max(this.reel, 0.2 + 0.16 * hard);
      v[HF] += 1.5 * on * hard;
      v[HX] += 1.1 * right * hard;
      v[UF] += 1.5 * on * hard;
      v[UR] += 1.6 * right * hard;
      v[NOD] -= 330 * on * hard;
      v[TILT] -= 200 * right * hard;
      v[HY] -= 0.5 * hard;
      for (const h of this.hands) h.v[1] -= 1.3 * hard;
      this.bout.tells('shoved', this, hard, [this.x, this.z]);
    }
    if (max(abs(this.x), abs(this.z)) < m) this.leant = max(0, (this.leant ?? 0) - dt);
  }
  // One foot after the other, each to where it belongs under them, and never both at once.
  #home(i) {
    const s = this.side,
      T = this.o.tall,
      front = i === +(s < 0), // the one in front
      [, , , on, wide] = this.style?.stand ?? [0, 0, 0, 0, 0],
      low = this.knee && !this.knee.up ? 0.13 : 0,
      [x, z] = world(
        this.yaw,
        (i ? 1 : -1) * (0.13 + wide) * T + this.q[HX] * 0.3,
        (front ? 0.23 + on / 2 + low : -0.25 - on / 2 - low) * T,
      );
    return [this.x + x + this.vx * 0.09, this.z + z + this.vz * 0.09];
  }
  #steps(dt) {
    if (this.punch?.go) return;
    const v = hypot(this.vx, this.vz),
      home = i => this.#home(i);
    this.feet.forEach((f, i) => {
      const [x, z] = home(i),
        G = this.feet[1 - i];
      if (f.t < 1) {
        f.t = min(1, f.t + dt / (v > 1.2 ? 0.13 : 0.17));
        const k = smooth(f.t);
        f.x = f.fx + (x - f.fx) * k;
        f.z = f.fz + (z - f.fz) * k;
        f.up = sin(PI * f.t) * min(0.07, 0.02 + 0.16 * hypot(x - f.fx, z - f.fz));
        return;
      }
      f.up = 0;
      const off = hypot(f.x - x, f.z - z);
      if (off > 0.9) ((f.x = x), (f.z = z)); // put down somewhere else altogether
      else if (off > (v > 0.25 ? 0.12 : 0.17) && G.t >= 0.75 && off >= hypot(G.x - home(1 - i)[0], G.z - home(1 - i)[1]) - 0.02) ((f.t = 0), (f.fx = f.x), (f.fz = f.z)); // prettier-ignore
    });
  }
  // ---------------------------------------------------------------- the body going after where it should be
  #springs(dt) {
    const { q, v, to } = this,
      weak = 0.72 + 0.28 * this.fresh;
    for (let i = 0; i < N; i++) {
      const w = QUICK[i] * weak * (this.reel > 0 ? 0.8 : 1);
      v[i] += (w * w * (to[i] - q[i]) - 1.7 * w * v[i]) * dt;
      q[i] += v[i] * dt;
    }
    q[HY] = clamp(q[HY], 0.5, 0.95);
    q[NOD] = clamp(q[NOD], -52, 40);
    q[FACE] = clamp(q[FACE], -62, 62);
    q[TILT] = clamp(q[TILT], -38, 38);
    q[BOW] = clamp(q[BOW], -24, 58);
  }
  // Where the hands want to be: before the face, at the side of the head, round the other one; and the one that strikes on its way.
  #arms(dt) {
    const { head, body } = this.at,
      s = this.side,
      T = this.o.tall,
      d = this.def?.t > 0 ? this.def : null,
      low = (1 - this.wind) * 0.13 + 0.05 * (1 - this.o.skill),
      { punch: p } = this;
    this.hands.forEach((h, i) => {
      const x = i ? 1 : -1,
        lead = x !== s,
        breathes = 0.012 * sin(this.beat + i * 2);
      if (p?.to && !p.go && p.hand === i && p.t < p.lands + 0.045) {
        this.#strikes(h, p, x, dt);
        return;
      }
      let to = lead
          ? [head[0] + x * 0.07, head[1] - 0.09 - low, head[2] + 0.27]
          : [head[0] + x * 0.1, head[1] - 0.12 - low * 0.7, head[2] + 0.13],
        w = 20;
      to[1] += breathes - (this.style?.stand[5] ?? 0);
      if (d?.kind === 'block' && d.side === x)
        ((to = [head[0] + x * 0.13, head[1] + 0.03, head[2] + 0.06]), (w = 32));
      else if (d?.kind === 'shell') ((to = [head[0] + x * 0.065, head[1] + 0.0, head[2] + 0.17]), (w = 30));
      else if (d?.kind === 'parry' && !lead)
        ((to = [head[0] - x * 0.02, head[1] - 0.03, head[2] + 0.3]), (w = 34));
      else if (d?.kind === 'low' && d.side === x)
        ((to = [body[0] + x * 0.16, body[1] + 0.02, body[2] + 0.12]), (w = 30));
      else if (d?.kind === 'pull' && lead) to[2] += 0.1;
      if (this.clinch) {
        const O = this.other,
          v = this.mine(O.out(O.at.body));
        to = [v[0] + x * 0.17, v[1] + (i === +(this.clinch.side > 0) ? 0.26 : 0.02), v[2] + 0.2];
        w = 14;
      } else if (this.reel > 0 && this.hit) {
        const k = this.hit.k;
        if (this.hit.part === 'body') to = [body[0] + x * 0.09, body[1] + 0.02, body[2] + 0.2];
        else if (this.o.skill < 0.3)
          to = [head[0] + x * 0.05, head[1] + 0.05, head[2] + 0.15]; // both arms over it
        else to = [head[0] + x * (0.16 + 0.12 * k), head[1] - 0.2 - 0.22 * k, head[2] + 0.2];
        w = 13;
      }
      w *= 0.65 + 0.35 * this.fresh;
      for (let c = 0; c < 3; c++) {
        h.v[c] = clamp(h.v[c] + (w * w * (to[c] - h.p[c]) - 1.8 * w * h.v[c]) * dt, -7, 7);
        h.p[c] += h.v[c] * dt;
      }
    });
  }
  // On its way: straight, round from the side with the elbow up, or up from below.
  #strikes(h, p, x, dt) {
    const u = min(1, p.t / p.lands),
      { arc } = p.P,
      to = this.#reaches(p.to, p.hand),
      a = p.from,
      load = p.P.belt
        ? [x * 0.12, -0.42, -0.16] // down to the belt for it
        : p.tool && arc === 'round' && !p.P.body
          ? [x * 0.14, 0.2, -0.16]
          : arc === 'round'
            ? [x * 0.1, -0.05, -0.1]
            : arc === 'under'
              ? [x * 0.04, -0.3, -0.08]
              : [x * 0.02, -0.02, -0.07],
      by =
        arc === 'round'
          ? [x * (p.P.wild ? 0.42 : 0.3), 0.04, -0.04]
          : arc === 'under'
            ? [0, -0.3, 0.05]
            : [0, -0.01, 0],
      k = u < 0.32 ? 0 : ((u - 0.32) / 0.68) ** 1.6,
      l = smooth(u / 0.3) * (1 - k),
      was = [...h.p];
    for (let c = 0; c < 3; c++) {
      const s = a[c] + load[c] * l,
        m = (s + to[c]) / 2 + by[c];
      h.p[c] = (1 - k) ** 2 * s + 2 * k * (1 - k) * m + k * k * to[c];
      h.v[c] = p.t < p.lands ? clamp((h.p[c] - was[c]) / dt, -7, 7) * 0.4 : 0;
    }
  }
  // ---------------------------------------------------------------- not fighting: to the corner, on the stool, back to the line
  goes(mode) {
    this.mode = mode;
    this.proud = 0;
    this.t = 0;
    if (this.ground) for (const { m } of this.ground.men) m.ground = null;
    this.punch = this.def = this.clinch = this.knee = null;
    this.list.length = 0;
    this.reel = 0;
  }
  #walks(dt) {
    const c = this.corner,
      done = this.mode === 'won',
      sits = this.mode === 'corner' || this.mode === 'beaten',
      to =
        this.mode === 'stands'
          ? this.place
          : sits
            ? [c[0] * STOOL, c[1] * STOOL]
            : done
              ? [c[0] * 0.3, c[1] * 0.3]
              : [c[0] * LINE * 0.71, c[1] * LINE * 0.71],
      dx = to[0] - this.x,
      dz = to[1] - this.z,
      d = hypot(dx, dz),
      face =
        this.mode === 'stands'
          ? this.place[2]
          : done
            ? this.yaw + (this.proud > PROUD ? 0.3 * dt : 0)
            : atan2(to[0], to[1]); // they look at the middle
    this.go = 0;
    if (d > 0.06) {
      const v = min(sits && this.daze > 0.3 ? 0.75 : 1.1, d / dt);
      this.x += (dx / d) * v * dt;
      this.z += (dz / d) * v * dt;
      this.go = v;
      this.yaw += wrap(atan2(-dx, -dz) - this.yaw) * (1 - exp(-dt * 7));
    } else this.yaw += wrap(face - this.yaw) * (1 - exp(-dt * 6));
    this.ready = d <= 0.06 && abs(wrap(face - this.yaw)) < 0.2;
    if (done && d <= 0.06) this.proud = (this.proud ?? 0) + dt;
  }
  // Begins to box from where they stand now.
  begins() {
    this.goes('box');
    this.rest = 0.5 + 1.5 * this.r();
    this.vx = this.vz = 0;
    this.v.fill(0);
    this.#stance();
    this.q.set(this.to);
    this.q[HY] = 0.94;
    this.q[BOW] = 2;
    this.places();
    this.hands.forEach((h, i) => ((h.p = [(i ? 1 : -1) * 0.2, 1.0 * this.o.tall, 0.15]), h.v.fill(0)));
    this.feet.forEach((f, i) => {
      const [x, z] = world(this.yaw, (i ? 1 : -1) * 0.1, 0);
      Object.assign(f, { x: this.x + x, z: this.z + z, up: 0, t: 1 });
    });
  }
  // Somebody plays this one: `you` is { on, by: where they want to go, -1 to 1; next: a blow, guard: the arms
  // are up, dodge: out of the way, by where they want to go }.
  #told(D) {
    const y = this.you;
    if (y.dodge) {
      y.dodge = false;
      const side = Math.sign(y.by) || 1,
        kind = abs(y.by) > 0.45 ? (this.r() < 0.6 ? 'slip' : 'weave') : y.on > 0.45 ? 'duck' : y.on < -0.45 ? 'pull' : null; // prettier-ignore
      if (kind)
        this.def = { kind, side, t: 0, long: { slip: 0.42, weave: 0.6, duck: 0.44, pull: 0.44 }[kind] };
    }
    if (y.guard && !this.punch && (!this.def || this.def.kind === 'shell'))
      this.def =
        this.def?.kind === 'shell'
          ? { ...this.def, t: min(this.def.t, 0.2) }
          : { kind: 'shell', side: 1, t: 0, long: 0.42 };
    if (y.next) {
      const n = y.next;
      y.next = null;
      if (n === 'club' && this.hides !== 'club') return;
      if (this.wind > this.#costs(PUNCHES[n].bars)) this.throws(n);
      else if (this.wind > this.#costs(PUNCHES.jab.bars)) this.throws('jab'); // for more there is no breath
    }
  }
  // ---------------------------------------------------------------- what is seen of it
  get look() {
    if (this.tumble) {
      // from the pose they were last seen in
      const { look: l, t, yaw } = this.tumble,
        k = smooth(t / 0.14);
      if (this.drawn && k < 1 && yaw === this.yaw) l.plays.made = over(Float64Array.from(this.drawn), l.plays.made, k); // prettier-ignore
      return l;
    }
    const { x, z, yaw } = this;
    const p = this.punch;
    if (this.mode === 'box')
      return {
        x,
        z,
        yaw,
        go: 0,
        ...(this.armed
          ? { grips: this.armed }
          : this.hides === 'knuckles'
            ? { grips: 'knuckles' }
            : this.o.style === 'sticks'
              ? { grips: 'stick' }
              : p?.P.belt && p.t > 0.28 * p.lands && p.t < p.lands + 0.8 * p.back && { grips: 'cosh' }),
        plays: { made: this.made(), eases: true },
      };
    const o = { x, z, yaw, go: this.go ?? 0 };
    if (o.go) return o;
    if (this.mode === 'corner' || this.mode === 'beaten')
      return { ...o, act: 'sitting-idle', seat: [0.46, 0.14], sits: true };
    // first the arm goes up, for everybody to see, and then the rest of them
    if (this.mode === 'won' && !(this.proud > PROUD))
      return { ...o, plays: { name: 'armraised', t: this.proud ?? 0 } };
    return { ...o, act: this.mode === 'won' ? 'cheers' : 'idle-subtle' };
  }
  made() {
    return this.#fades(this.#shape());
  }
  // The pose by the sums alone, the same whether anybody has looked at the ones before it or not.
  #shape() {
    if (this.ground) return (this.a.set(this.ground.shape(this)), this.a);
    const a = this.#made(),
      p = this.punch,
      T = this.o.tall,
      d = this.def;
    if (p?.go) {
      const { go: G } = p,
        b = (this.b ??= new Float64Array(63)),
        h = course(p.P.act).hips(G.at);
      pose(p.P.act, G.at, b, { mirror: G.s < 0, who: this.o.who ?? this.i, stretch: G.long });
      // from between the feet, where they themselves are now
      b[0] -= G.s * h[0];
      b[2] += h[2] * G.long;
      if (G.w >= 1) a.set(b);
      else over(a, b, G.w);
      const left = p.t < p.lands ? p.lands - p.t : (p.lands - p.t) * 0.7;
      if (p.aim) reach(a, G.e.by, p.hand, own(p.aim.map(v => v / T)), touching(left));
    } else if (d?.act && d.t > 0) {
      const b = (this.b ??= new Float64Array(63)),
        A = ACTS[d.act],
        left = d.lands - d.since,
        side = +(d.side > 0),
        foe = this.other.punch;
      pose(d.act, clamp(A.hits - left, 0.1, A.hits + 0.2), b, { mirror: !side, who: this.o.who ?? this.i });
      over(a, b, smooth(d.t / 0.12) * smooth((d.long - d.t) / 0.16), UPPER);
      // the forearm is where the blow is
      if (foe?.caught && foe.to) reach(a, 'arm', side, own(this.mine(this.other.out(foe.to)).map(v => v / T)), touching(foe.lands - foe.t)); // prettier-ignore
    }
    return a;
  }
  // From lying where the blow has left them into whatever comes now. was: the pose, and where.
  lay(was) {
    const T = this.o.tall,
      a = spun(was.a, was.yaw - this.yaw),
      [right, on] = seen(this.yaw, was.x - this.x, was.z - this.z);
    a[0] += right / T;
    a[2] -= on / T;
    this.fade = { a, t: this.t, long: 0.8 };
    this.was = this.ground;
    (this.drawn ??= new Float64Array(63)).set(a);
  }
  // Whatever was broken off goes over into what comes next, and does not snap.
  #fades(a) {
    const now = this.ground ?? (this.punch?.go ? this.punch : this.def?.act ? this.def : null);
    if (this.was && now !== this.was) {
      this.fade = {
        a: Float64Array.from(this.drawn),
        t: this.t,
        long: this.ground || this.was.men ? 0.4 : 0.2,
      };
      this.was = null;
    }
    if (now) this.was = now;
    const F = this.fade;
    if (F) {
      const k = (this.t - F.t) / F.long;
      if (k >= 0 && k < 1) over(a, F.a, 1 - smooth(k));
      else this.fade = null;
    }
    (this.drawn ??= new Float64Array(63)).set(a);
    return a;
  }
  #made() {
    const { q, feet, hands, o } = this,
      T = o.tall,
      p = this.punch,
      foot = f => {
        const [r, on] = seen(this.yaw, f.x - this.x, f.z - this.z);
        return [r / T, f.up / T, on / T];
      },
      now = {
        at: 0,
        hips: [q[HX], q[HY], q[HF]],
        up: [q[UR], 1, q[UF]],
        front: [0, 0, 1],
        bend: [q[BOW], q[LEAN], q[TURN]],
        head: [q[NOD], q[TILT], q[FACE]],
        feet: feet.map(foot),
        hands: hands.map((h, i) => ({ x: i ? 1 : -1, from: null, to: h.p.map(v => v / T), far: 1 })),
        narrow: true,
        // the elbow goes up behind a hook, and stays down otherwise
        elbows: hands.map((_, i) => {
          const s = i ? 1 : -1,
            k =
              p?.hand === i && p.P.arc === 'round'
                ? smooth(p.t / p.lands / 0.6) * smooth((p.lands + p.back - p.t) / p.back)
                : 0;
          return [s * (0.35 + 0.9 * k), -1 + 1.15 * k, 0.1 - 0.35 * k];
        }),
      };
    return pose(now, 0, this.a, {});
  }
}
const UPPER = [9, 10, 5, 6, 7, 8, 11, 12]; // head, chest and arms
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  unit = v => {
    const l = hypot(...v) || 1;
    return v.map(e => e / l);
  };

export class Bout {
  // how: { rounds: the most there are before somebody stops it, throws: { who, round }: that one has been paid to go down in that round, and stay there,
  // with: [who stands beside the first, beside the second], either may be null: then there are no rounds, and whoever goes down is out of it,
  // last: it is over when one of them cannot get up, not before, and then whoever stands may go on to the end (finishes),
  // once: whoever goes down has lost, soft: 0 to 1, for practice: how much of each blow is held back, wall: 'people' when there are no ropes, knife: { who, round, after }: whom somebody in the crowd throws one at, and when: so many seconds into that round }
  constructor(seed, a, b, how = {}) {
    this.how = { rounds: 14, ...how };
    this.r = rng(hash(seed, 7, 3301)); // any number will do
    const h = i => hash(seed % 65521, i, 3302); // not from the same stream: whoever has nothing hidden has the same fight as ever
    this.eyes = 0.5 + 0.8 * h(1);
    this.from = h(2) - 0.5;
    this.blade = null;
    this.t = 0;
    this.left = 0;
    this.news = [];
    this.round = 0;
    this.over = null;
    this.men = [];
    this.men.push(new Boxer(this, 0, a, this.r), new Boxer(this, 1, b, this.r));
    for (const [team, o] of (how.with ?? []).entries()) if (o) this.men.push(new Boxer(this, this.men.length, o, this.r, team, true)); // prettier-ignore
    this.stage = 'comes'; // comes to the line, boxes, rests, over
    for (const m of this.men) m.goes('line');
    this.since = 0;
  }
  tells(what, who, hard = 0, part) {
    if (this.news.length < 80) this.news.push({ what, who: who?.i, hard, part, t: this.t });
  }
  // Somebody at the corner of the ith, between two rounds: 'water', 'wipes' what runs into the eyes, 'shuts' what is open, or a word, 'waits' or 'goes', which lasts for the
  // next round. Returns false if nobody sits there just now.
  helps(i, what) {
    const m = this.men[i],
      H = m?.hurt;
    if (!m || this.stage !== 'rests' || m.mode !== 'corner') return false;
    m.bold ??= m.o.bold;
    if (what === 'water') m.wind = min(1, m.wind + 0.16);
    else if (what === 'wipes') for (const k of ['eyeL', 'eyeR']) H[k] = max(min(H[k], 0.1), H[k] - 0.18);
    else if (what === 'shuts') {
      for (const k of ['browL', 'browR']) H[k] *= 0.6;
      m.bleeds *= 0.4;
    } else m.o.bold = clamp(m.bold + { waits: -0.3, goes: 0.3 }[what], 0, 1);
    return true;
  }
  // Goes on by dt seconds, in steps that are always the same.
  step(dt) {
    this.left += dt;
    while (this.left >= STEP) {
      this.left -= STEP;
      this.#on(STEP);
    }
  }
  #on(dt) {
    this.t += dt;
    this.since += dt;
    const { men } = this,
      [a, b] = men;
    // who comes first changes, so that neither is always the quicker one
    if (men.length > 2) this.#chooses();
    if (Math.round(this.t / STEP) & 1) for (const m of men) m.step(dt);
    else for (let i = men.length; i--;) men[i].step(dt);
    if (this.blade) this.#flies(dt);
    if (this.last) this.#kills();
    if (this.stage === 'comes' && men.every(m => m.ready) && this.since > 1.2) {
      this.round++;
      for (const m of men) m.begins();
      this.#is('boxes');
      this.tells('round', null);
    } else if (this.stage === 'boxes') {
      if (a.clinch && b.clinch && a.clinch.t > a.clinch.long) this.#parts();
      const K = this.how.knife;
      if (K && !this.threw && this.round >= K.round && this.since > (K.after ?? 8))
        this.#thrown(this.men[K.who]);
      const m = this.men.find(m => m.noticed > this.eyes && this.t - m.fouled > 0.7);
      if (m) {
        this.tells('found', m, 1, m.hides);
        this.#ends(1 - m.i, 'cheated');
      } else if (this.since > LONG && !this.how.last) this.#stopped();
    } else if (this.stage === 'falls' && this.since > 0.9) {
      const up = this.men.find(m => m.mode === 'box');
      if (men.length > 2) return this.#ends(1 - this.lost, 'knocked out');
      if (this.how.once && up) return this.#ends(up.i, 'knocked out');
      up?.goes('corner');
      this.#is('rests');
    } else if (this.stage === 'rests' && this.since > REST) {
      const lost = this.men.find(m => m.mode === 'down');
      if (lost) this.#ends(1 - lost.i, 'knocked out');
      else {
        // somebody who has had enough says so; and after so many rounds others say it for them
        const worse = this.#worse(),
          paid = this.how.throws?.who;
        const blind = this.men.find(m => m.hurt.eyeL > 0.8 && m.hurt.eyeR > 0.8);
        if (this.how.last) this.#again();
        else if (blind && paid === undefined)
          this.#ends(1 - blind.i, 'given up'); // nobody can box who sees nothing
        else if (worse.i !== undefined && worse.worn > 1.05 + 0.75 * worse.o.heart && paid === undefined)
          this.#ends(1 - worse.i, 'given up');
        else if (this.round >= this.how.rounds) this.#stopped();
        else this.#again();
      }
    }
  }
  #again() {
    for (const m of this.men) {
      m.goes('line');
      m.airs = 0;
    }
    this.#is('comes');
  }
  // how.last: it does not end before one of them lies there and cannot get up, and then it has not ended yet. There is a knife in the sand beside them; whoever
  // stands goes and does it. Nobody has to.
  finishes() {
    const m = this.men[this.over?.won];
    if (!m || this.last || !this.how.last) return false;
    const O = m.other,
      T = O.tumble ?? O,
      [r] = [Math.sign(seen(T.yaw, m.x - T.x, m.z - T.z)[0]) || 1],
      [x, z] = world(T.yaw, 0.42 * r, 0);
    m.goes('stands');
    m.place = [T.x + x, T.z + z, atan2(x, z)];
    this.last = 'goes';
    return true;
  }
  #kills() {
    const m = this.men[this.over.won],
      O = m.other;
    if (this.last === 'goes' && m.ready) {
      this.last = 'does';
      this.blade = null;
      m.armed = 'dirk';
      m.mode = O.mode = 'box';
      const was = O.tumble && { a: Float64Array.from(O.tumble.a), x: O.tumble.x, z: O.tumble.z, yaw: O.tumble.yaw }; // prettier-ignore
      this.ground = new Scramble(m, O, this.r, 3);
      if (was) O.lay(was);
    } else if (this.last === 'does' && O.dead) {
      this.last = 'done';
      this.since = 0;
      this.tells('dead', O, 1);
    } else if (this.last === 'done' && m.mode === 'box' && this.since > 2) {
      m.armed = null;
      this.blade = { x: m.x + 0.3, y: 0.02, z: m.z, way: [1, 0, 0], lies: true };
      m.place = [m.x, m.z, m.yaw];
      m.goes('stands');
    }
  }
  // Somebody up there has coin on the other one, and a knife. They throw it at where this one will be, from where nobody stands between.
  #thrown(m) {
    const O = m.other;
    if (m.mode !== 'box' || m.clinch || m.ground || hypot(m.x - O.x, m.z - O.z) < 0.7) return;
    this.threw = true;
    const a = atan2(m.x - O.x, m.z - O.z) + 2 * this.from,
      far = 2.6 + abs(this.from),
      b = m.out(m.at.body),
      x = b[0] + sin(a) * far,
      z = b[2] + cos(a) * far,
      t = far / FLIES,
      to = [b[0] + m.vx * t, b[1], b[2] + m.vz * t],
      y = 2.1,
      l = hypot(to[0] - x, to[2] - z);
    this.blade = { x, y, z, v: [((to[0] - x) / l) * FLIES, (to[1] - y) / t + 4.9 * t, ((to[2] - z) / l) * FLIES], t: 0, lies: false, way: [0, 0, 0] }; // prettier-ignore
    this.tells('thrown', m, 0.5);
  }
  #flies(dt) {
    const { blade: B } = this;
    if (B.lies) return void (this.stage === 'comes' && (this.blade = null)); // somebody picks it up
    B.t += dt;
    B.v[1] -= 9.8 * dt;
    B.x += B.v[0] * dt;
    B.y += B.v[1] * dt;
    B.z += B.v[2] * dt;
    const l = hypot(...B.v);
    B.way = B.v.map(v => v / l);
    for (const m of this.men) {
      if (m.mode !== 'box' || B.cut) continue;
      // how far beside the middle of them it goes by
      const [x, y, z] = m.out(m.at.body),
        h = hypot(B.way[0], B.way[2]),
        on = ((x - B.x) * B.way[0] + (z - B.z) * B.way[2]) / h,
        by = abs((x - B.x) * B.way[2] - (z - B.z) * B.way[0]) / h;
      if (abs(on) > 0.13 || by > 0.19 || B.y < 0.75 || B.y > y + 0.22) continue;
      const stays = by < 0.12;
      m.cuts(B.way, B.y, stays);
      if (stays) return void (this.blade = null);
      B.cut = true;
    }
    if (B.y < 0.06) ((B.y = 0.06), (B.lies = true));
    else if (max(abs(B.x), abs(B.z)) > HALF + 1.5) this.blade = null; // into a post, or somebody's ale
  }
  #worse() {
    const [a, b] = this.men;
    return a.worn - 0.4 * a.o.heart > b.worn - 0.4 * b.o.heart ? a : b;
  }
  #stopped() {
    this.#ends(1 - (this.how.throws?.who ?? this.#worse().team), 'stopped');
  }
  #is(stage) {
    this.stage = stage;
    this.since = 0;
  }
  fell(m, up, played) {
    this.tells('down', m, up ? 0.5 : 1);
    this.played ||= played;
    if (this.men.length > 2) {
      if (this.men.some(o => o.team === m.team && o.mode === 'box')) return;
      this.lost = m.team;
    } else m.other.clinch = null;
    this.#is('falls');
  }
  // Whom each of them has before them: with more than two, whoever is nearest and still stands, and they stay with that one while anything is going on between them.
  foe(m) {
    return m.faces ?? this.men[1 - m.team];
  }
  #chooses() {
    for (const m of this.men) {
      const l = this.men.filter(o => o.team !== m.team && (o.mode === 'box' || this.stage !== 'boxes'));
      if (!l.length || (m.punch && m.faces?.mode === 'box')) continue;
      const far = o => hypot(o.x - m.x, o.z - m.z) - (o === m.faces ? 0.5 : 0) + (this.men.some(q => q !== m && q.team === m.team && q.mode === 'box' && q.faces === o) ? 0.35 : 0); // prettier-ignore
      m.faces = l.reduce((a, b) => (far(b) < far(a) ? b : a));
    }
  }
  #ends(won, how) {
    this.over = { won, how, round: this.round, t: this.t, ...(this.played && { fixed: true }) };
    for (const m of this.men) {
      if (m.team !== won) m.mode !== 'down' && m.mode !== 'corner' && m.goes('beaten');
      else if (this.how.last) {
        // nobody holds up an arm
        m.place = [m.x, m.z, atan2(m.x - m.other.x, m.z - m.other.z)];
        m.goes('stands');
        this.blade = { x: 0.25 * m.x, y: 0.02, z: 0.25 * m.z, way: [0.6, 0, 0.8], lies: true };
      } else if (m.mode === 'box' || m.i === won) m.mode !== 'down' && m.goes('won');
    }
    this.#is('over');
    this.tells('over', this.men[won], 1);
  }
  // One of them gives up of their own accord, or leaves.
  yields(i) {
    if (!this.over) this.#ends(1 - i, 'given up');
  }
  // m goes for the other one, down there.
  grounds(m) {
    if (this.men.length > 2) return; // there is somebody else, who would not wait
    this.ground = new Scramble(m, m.other, this.r);
    this.tells('ground', m, 0.5);
  }
  clinches(m) {
    if (this.men.length > 2) return void (m.rest = 0.3);
    const long = 1.1 + 1.6 * this.r(),
      side = this.r() < 0.5 ? -1 : 1;
    for (const o of this.men) {
      o.punch = o.def = null;
      o.list.length = 0;
      o.reel = 0;
      o.clinch = { t: 0, long, side };
    }
    this.tells('clinch', m);
  }
  #parts() {
    for (const m of this.men) {
      m.clinch = null;
      m.rest = 0.6 + 0.8 * this.r();
      m.away = 0.45;
      const [x, z] = world(m.yaw, 0, -1.5);
      m.vx = x;
      m.vz = z;
    }
  }
  // To the end, without anybody looking.
  run(most = 1500) {
    while (!this.over && this.t < most) {
      this.#on(STEP);
      this.news.length = 0;
    }
    return this.over ?? (this.#ends(+(this.men[0].worn > this.men[1].worn), 'stopped'), this.over);
  }
}
