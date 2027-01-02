// What whoever plays does with their own hands in the yard behind a fighting pit: every blow at the sack, every stone, hand over hand on the rope, round the sand; the sand
// swept, the water carried, the pot stirred; and what one does in the morning before any of it. What each is worth is base/pitlife.js and base/pitday.js, how far one gets is
// base/training.js; here it is begun, done with the buttons there are, seen, and left off again. One at a time: house.toil is what goes on, or null.
//   word       what Strike is called meanwhile; asks: what Block and Push are; held: they stand at it, and the stick takes them away from it
//   walks(dt, want)   in place of walking, if it returns true. press(): Strike. step(dt). body(): how they look, for the crowd. things(put): what is drawn besides
//   within(l)  what else can be done there
// Nothing of it counts presses. Whoever stops halfway has done half of it.
import { lifted } from 'base/acts.js';
import { Climb, Laps, Lift } from 'base/training.js';
import { KIT } from 'base/clothes.js';
import { GEAR, WEAR } from 'base/crowd.js';
import { CUT } from 'base/looks.js';
import { hash } from 'base/random.js';

const { hypot, min, max, sin, cos, abs, floor, atan2, PI } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  AWAY = 0.35; // so long the stick is pushed before somebody lets go of what they are at
export const turned = yaw => ({ X: [cos(yaw), 0, -sin(yaw)], Y: [0, 1, 0], Z: [sin(yaw), 0, cos(yaw)] });

export class Toil {
  held = true;
  look = [0.55, -0.1, 0.2]; // from where it is seen: turned from behind them, how steeply, how high
  get word() {
    return null;
  }
  bare = false;
  constructor(yard) {
    this.yard = yard;
    this.house = yard.house;
    this.g = yard.g;
    this.t = 0;
    this.away = 0;
  }
  get at() {
    return this.g.vale.rooms.now.at;
  }
  get spots() {
    return this.yard.plan.spots;
  }
  get seen() {
    return !!this.body;
  }
  get work() {
    return this.yard.back.work;
  }
  // Somebody stands or sits at a place of the yard, and it is seen from behind them.
  stands(q, yaw = q.yaw) {
    Object.assign(this, { x: q.x, y: q.y ?? 0, z: q.z, yaw });
  }
  walks(dt, want) {
    if (!this.held) return false;
    const { g, at } = this,
      { st, body } = g;
    Object.assign(st, { x: at.x + this.x, y: at.y + this.y, z: at.z + this.z });
    body.vx = body.vz = body.vy = 0;
    this.away = hypot(want.x, want.z) > 0.5 ? this.away + dt : 0;
    if (this.away > AWAY) this.ends();
    return true;
  }
  press() {}
  step() {}
  things() {}
  within() {}
  body() {
    return { act: 'idle-subtle' };
  }
  // done: it has come to its own end
  ends(done = false) {
    if (this.over) return;
    this.over = true;
    this.house.toils(null);
    this.left?.(done);
  }
  hint(s, n = 5) {
    if (s) this.g.hint(s, n);
  }
}

// ---- training
class Stones extends Toil {
  look = [2.5, -0.06, 0.1];
  word = 'Heave';
  bare = true;
  constructor(yard) {
    super(yard);
    const { you: y } = yard.back;
    this.L = new Lift({ strong: y.strong, tough: y.tough, wind: 1 - 0.4 * min(1, y.worn), stone: y.strong > 0.62 ? 1 : 0 }); // prettier-ignore
    this.stands(this.spots.stones);
  }
  get wind() {
    return this.L.wind;
  }
  press() {
    this.L.heave();
  }
  step(dt) {
    const { L } = this;
    L.step(dt);
    for (const e of L.news.splice(0)) {
      if (e === 'down' || e === 'fell') this.g.sound.thud?.(e === 'fell' ? 0.7 : 0.35);
      const s = {
        fell: 'It has gone down by itself. Your feet were not under it.',
        breath: 'There is nothing left to lift it with. Let it lie, and breathe.',
        next: ['', 'The next one. It looks the same, and is not.', 'The third one. Somebody has stopped what they were doing, to look.', 'The fourth. There is blood on it, and it is old.', 'The last one. Nobody has ever lifted that one.'][L.stone], // prettier-ignore
        up: L.stone === 4 && 'It is up. It is UP. Nobody says anything at all.',
      }[e];
      if (s && this.told !== s) this.hint((this.told = s), 4);
    }
    if (L.mode === 'down' && this.t > 70) this.ends(true);
  }
  body() {
    return { plays: { name: 'liftsstone', t: this.L.t } };
  }
  things(put) {
    const { L, yaw, x, z } = this,
      [up, on] = lifted(L.t),
      { X, Y, Z } = turned(yaw),
      k = 0.82 + 0.13 * L.stone;
    put('boulder', [x - sin(yaw) * (on + 0.03), up, z - cos(yaw) * (on + 0.03)], X.map(v => v * k), Y.map(v => v * k), Z.map(v => v * k)); // prettier-ignore
  }
  left() {
    const { L } = this;
    if (L.all > 0.3) this.yard.trained('stones', L.well, ['', 'The first one has been up. It is where everybody begins.', 'The second one went up today.', 'The third one went up today. It came down again as well.', 'The fourth. You cannot close your hands, and it is the best thing that has happened this week.', 'All five. By tonight they will say that you did it with one hand.'][L.best]); // prettier-ignore
  }
}
class Rope extends Toil {
  look = [1.15, 0.08, 0.3];
  word = 'Next hand';
  bare = true;
  constructor(yard) {
    super(yard);
    const { you: y } = yard.back;
    this.C = new Climb({ strong: y.strong, quick: y.quick, tough: y.tough, wind: 1 - 0.4 * min(1, y.worn) });
    this.stands(this.spots.rope);
  }
  get wind() {
    return this.C.wind;
  }
  press() {
    if (this.C.pull()) this.g.sound.step?.('sand', 0.5);
  }
  step(dt) {
    const { C } = this;
    C.step(dt);
    for (const e of C.news.splice(0)) {
      const s = {
        slip: 'That hand was not there yet. One, and then the other.',
        breath: 'Your arms are full of sand. Stand there until they are arms again.',
        lets: 'You let go, or something does.',
        beam: ['', 'You have touched the beam. It is dusty up there, and quiet.', 'Twice.', 'Three times. The rope is warm.'][C.climbs], // prettier-ignore
      }[e];
      if (s && (e === 'beam' || this.told !== s)) this.hint((this.told = s), 3.5);
    }
    if (C.mode === 'ground' && (C.climbs >= 3 || this.t > 75)) this.ends(true);
  }
  body() {
    return this.C.high > 0.01 ? { plays: { name: 'climbs', t: this.C.t }, up: this.C.high, rides: true } : { act: 'idle-subtle' }; // prettier-ignore
  }
  left() {
    if (this.C.climbs) this.yard.trained('rope', this.C.well, this.C.climbs > 2 ? 'Your hands smell of rope, and will until tomorrow.' : null); // prettier-ignore
  }
}
class Round extends Toil {
  held = false;
  bare = true;
  constructor(yard) {
    super(yard);
    this.L = new Laps(this.spots.sand[0], this.spots.sand[2]);
    this.wind = 1 - 0.4 * min(1, yard.back.you.worn);
    this.hint('Round and round, and do not stop: five times is a morning. Hurry, if you have the breath.', 6);
  }
  step(dt) {
    const { g, at, L } = this,
      { st, body } = g,
      v = hypot(body.vx, body.vz),
      { tough } = this.yard.back.you;
    this.wind = clamp(
      this.wind +
        dt * (v > 2.6 ? -0.035 * (1.5 - tough) : v > 1.6 ? -0.018 * (1.5 - tough) : v > 0.8 ? 0.02 : 0.08),
    );
    if (L.at(st.x - at.x, st.z - at.z, v, dt)) {
      const n = Math.round(L.laps);
      if (n < 5)
        this.hint(['', 'Once.', 'Twice. Somebody has begun to count with you.', 'Three times.', 'Once more.'][n], 2.5); // prettier-ignore
      else return this.ends(true);
    }
    // whoever stops, or walks off, has stopped
    if ((L.slow > 8 && this.t > 10) || hypot(st.x - at.x - L.x, st.z - at.z - L.z) > 6) this.ends();
  }
  // whoever has no breath left walks
  walks(dt, want) {
    if (this.wind < 0.06) this.blown = true;
    if (this.wind > 0.3) this.blown = false;
    if (this.blown) ((want.x *= 0.4), (want.z *= 0.4), (want.jog = false));
    return false;
  }
  body() {
    return {}; // on their own legs
  }
  left() {
    const { laps, well } = this.L;
    if (laps > 0.9)
      this.yard.trained('sand', well, 'Round and round, until somebody says that you are making them dizzy.');
  }
}

// ---- the work of the house
const PATCHES = 7;
// Where it is foul today, in the yard or in the ring: more in the middle, where they fall.
export function patches(what, day, plan, ring) {
  return Array.from({ length: PATCHES }, (_, i) => {
    const h = n => hash(i * 5 + n, day * 2 + (what === 'ring'), 3371),
      a = ((i + 0.6 * h(1)) / PATCHES) * 2 * PI;
    if (what === 'ring') {
      const r = 0.5 + 1.5 * h(2);
      return { x: ring[0] + sin(a) * r, y: ring[1], z: ring[2] + cos(a) * r, turn: 6 * h(3) };
    }
    const [x, y, z] = plan.spots.sand,
      far = i > 4; // two of them by the rooms and the table
    return far ? { x: x + (h(1) - 0.5) * 5, y: 0.004, z: i > 5 ? plan.front - 0.9 : z - 2.75, turn: 6 * h(3) } : { x: x + sin(a) * 2.3, y: y + 0.002, z: z + cos(a) * 1.5, turn: 6 * h(3) }; // prettier-ignore
  });
}
export const much = (left, i) => clamp(left * PATCHES - i);
const STROKE = 1.05; // seconds
class Sweeps extends Toil {
  held = false;
  word = 'Sweep';
  constructor(yard, what = 'sand') {
    super(yard);
    this.what = what;
    // what the evening leaves lies where what is left of it in the morning will lie
    this.ring = what !== 'sand';
    this.places = patches(this.ring ? 'ring' : 'sand', floor(this.g.date()), yard.plan, this.house.now.V.ring).map((p, i) => ({ ...p, n: much(this.work.left[what], i) })); // prettier-ignore
    this.stroke = null;
  }
  get near() {
    const { st } = this.g,
      { at } = this;
    return this.places.filter(p => p.n > 0 && abs(at.y + p.y - st.y) < 0.6 && hypot(at.x + p.x - st.x, at.z + p.z - st.z) < 1.35).sort((a, b) => hypot(at.x + a.x - st.x, at.z + a.z - st.z) - hypot(at.x + b.x - st.x, at.z + b.z - st.z))[0]; // prettier-ignore
  }
  press() {
    if (this.stroke) return void (this.again = true);
    const { near: p, g, at } = this;
    if (!p) return this.hint('It is clean here. Cleaner than it was.', 2.5);
    this.stroke = { t: 0, p, yaw: atan2(g.st.x - at.x - p.x, g.st.z - at.z - p.z) };
  }
  walks(dt, want) {
    const { stroke: S, g } = this;
    if (!S) return false;
    g.body.vx = g.body.vz = 0;
    if (hypot(want.x, want.z) > 0.6 && S.t > 0.55) this.stroke = null;
    return !!this.stroke;
  }
  step(dt) {
    const { stroke: S, house } = this;
    if (this.what === 'night' && house.now.bout) {
      this.hint('“Out of the ring!” Two are standing at the gate who want to get in.', 4);
      return this.ends();
    }
    if (!S) return;
    const was = S.t;
    S.t += dt;
    if (was < 0.5 && S.t >= 0.5) {
      // it goes where the broom goes
      const n = min(S.p.n, 0.36);
      S.p.n = S.p.n - n < 0.08 ? 0 : S.p.n - n;
      S.p.x += 0.12 * cos(S.yaw);
      this.g.sound.step?.('sand', 0.9);
      const sum = this.places.reduce((a, p) => a + p.n, 0) / PATCHES,
        got = this.work.does(this.what, this.work.left[this.what] - sum);
      if (got) ((this.got = got), (this.stroke.last = true));
    }
    if (S.t > STROKE) {
      this.stroke = null;
      if (this.got) return this.ends(true);
      if (this.again) ((this.again = false), this.press());
    }
  }
  body() {
    const { stroke: S } = this;
    return S ? { act: 'sweep', time: (S.t / STROKE) * 1.9, yaw: S.yaw } : { act: 'has-broom' };
  }
  things(put) {
    for (const p of this.places) if (p.n > 0) heap(put, p);
  }
  within(l) {
    l.push({ d: 1.4, label: 'Put the broom away', act: () => this.ends() });
  }
  left(done) {
    this.work.drops();
    if (done) this.yard.paid(this.got, this.what === 'night' ? 'You go over it twice. Somebody up there claps, and means it as a joke.' : this.what === 'ring' ? 'It is sand again. By tonight nobody will know, and by midnight everybody.' : 'It is as clean as it gets where seven people live.'); // prettier-ignore
  }
}
// One of them, as large as there is left of it.
export function heap(put, { x, y, z, turn, n }) {
  const { X, Z } = turned(turn),
    k = 0.45 + 0.75 * n;
  put(
    'sweepings',
    [x, y, z],
    X.map(v => v * k),
    [0, 0.6 + 0.6 * n, 0],
    Z.map(v => v * k),
  );
}

// Two buckets from the barrels in the great room to the butt behind. Whoever hurries leaves some of it on the way.
const CARRIES = 0.36;
// Whether a hand is fit to hold anything by.
export const bad = (yard, ...of) => of.some(k => (yard.back.you.hurt[k] ?? 0) > 0.45);
class Water extends Toil {
  held = false;
  what = 'water';
  constructor(yard) {
    super(yard);
    this.full = 0;
    this.one = bad(yard, 'handL', 'handR');
    this.hint(
      this.one
        ? 'One bucket: the other hand does not close. It will be twice as far. The barrels are by the bar.'
        : 'Water is in the barrels by the bar, on the other side. Two buckets, and do not run with them.',
      6,
    );
  }
  #near(q) {
    const { st } = this.g,
      { at } = this;
    return hypot(at.x + q.x - st.x, at.z + q.z - st.z);
  }
  press() {
    if (this.does) return;
    const { spots } = this,
      fill = this.yard.barrels;
    if (!this.full && this.#near(fill) < 1.9) this.does = { what: 'fill', t: 0, long: 4.3, q: fill };
    else if (this.full && this.#near(spots.butt) < 1.5) this.does = { what: 'pour', t: 0, long: 3.3, q: spots.butt };
    else this.hint(this.full ? 'It belongs in the butt, beside the tub.' : 'They are empty. The barrels are on the other side, by the bar.', 3); // prettier-ignore
  }
  get word() {
    return this.full ? 'Pour' : 'Fill';
  }
  walks(dt, want) {
    if (this.does) return ((this.g.body.vx = this.g.body.vz = 0), true);
    // and they are heavy
    if (this.full > 0.1) ((want.x *= 0.8), (want.z *= 0.8));
    return false;
  }
  step(dt) {
    const { body, sound } = this.g,
      D = this.does;
    if (D) {
      const was = D.t;
      D.t += dt;
      const at = D.what === 'fill' ? 2.4 : 1.8;
      if (was < at && D.t >= at) {
        sound.step?.('splash', 1.1);
        if (D.what === 'fill') this.full = 1;
        else {
          this.got = this.work.does('water', CARRIES * this.full * (this.one ? 0.5 : 1));
          this.full = 0;
        }
      }
      if (D.t > D.long) {
        this.does = null;
        if (this.got) return this.ends(true);
        if (D.what === 'pour') this.hint(['That is the bottom of it covered. Once or twice more.', 'You can see yourself in it. Once more.'][+(this.work.water > 0.6)], 4); // prettier-ignore
      }
      return;
    }
    const v = hypot(body.vx, body.vz);
    if (this.full && v > 2) {
      this.full = max(0.25, this.full - dt * 0.09 * (v - 1.6));
      if (this.full < 0.8 && !this.wet)
        ((this.wet = true), this.hint('It goes over your feet. It was to go into the butt.', 3.5));
    }
  }
  body() {
    const D = this.does;
    return D ? { act: D.what === 'fill' ? 'scoop' : 'pour', time: D.t * (D.what === 'fill' ? 1 : 1.4), yaw: atan2(this.g.st.x - this.at.x - (D.q.is?.[0] ?? D.q.x), this.g.st.z - this.at.z - (D.q.is?.[1] ?? D.q.z)) } : { act: this.one ? 'bucket' : 'buckets' }; // prettier-ignore
  }
  within(l) {
    l.push({ d: 1.4, label: 'Put the buckets down', act: () => this.ends() });
  }
  left(done) {
    this.work.drops();
    if (done) this.yard.paid(this.got, 'It is full to the third ring. By noon somebody will have washed their feet in it.'); // prettier-ignore
  }
}

class Pot extends Toil {
  look = [0.9, -0.16, 0.2];
  word = 'Stir';
  what = 'pot';
  constructor(yard) {
    super(yard);
    this.stands(this.spots.pot);
    this.turns = this.to = 0;
    this.since = 0;
  }
  press() {
    if (this.to - this.turns < 0.7) this.to += 1;
    this.since = 0;
  }
  step(dt) {
    const was = this.turns;
    this.turns = min(this.to, this.turns + dt / 1.15);
    this.since += dt;
    if (this.turns > was) {
      const got = this.work.does('pot', (this.turns - was) / 15);
      if (got) return ((this.got = got), this.ends(true));
    }
    if (this.since > 5 && !this.stuck) {
      this.stuck = true;
      this.hint('It smells of something. It has begun to sit down on the bottom.', 4);
    }
    if (floor(this.turns) > floor(was)) {
      const s = { 1: 'Barley, water, and a bone that has been here before.', 5: 'It is getting thicker, or your arm is.', 10: 'Somebody has looked over your shoulder, and gone to get a bowl.' }[floor(this.turns)]; // prettier-ignore
      if (s) this.hint(s, 4);
      this.stuck = false;
    }
  }
  body() {
    return { act: 'pot', time: this.turns * 2.4 };
  }
  left(done) {
    this.work.drops();
    if (done) this.yard.paid(this.got, this.stuck ? 'It is done. Some of it is black, and that is in every bowl.' : 'It is done. They come before you have called.'); // prettier-ignore
  }
}

// ---- what takes only a moment, and is done by nobody else for them
class Moment extends Toil {
  constructor(yard, { q, yaw, long, body, then, hint, bare = false, look }) {
    super(yard);
    if (look) this.look = look;
    this.stands(q, yaw ?? q.yaw);
    Object.assign(this, { long, then, bare });
    this.body = () => body(this.t);
    if (hint) this.hint(hint, 4);
  }
  step() {
    if (this.t > this.long) this.ends(true);
  }
  left(done) {
    if (done) this.then?.();
  }
}
// At the table, or on the straw: eaten is after a while, and sat there can be for as long as one likes.
class Meal extends Toil {
  look = [1.05, -0.24, -0.35];
  constructor(yard, { q, seat, words, next }) {
    super(yard);
    this.stands(q);
    Object.assign(this, { seat, next });
    this.hint(words, 6);
    this.say = 4;
  }
  step(dt) {
    if ((this.say -= dt) < 0) {
      const s = this.next?.();
      this.say = s ? 3 + s.length / 14 : 99;
      if (s) this.hint(s, 3 + s.length / 15);
    }
  }
  body() {
    return { act: this.t < 24 ? 'sup' : 'sitting-idle', seat: this.seat };
  }
  within(l) {
    l.push({ d: 0, label: 'Get up', act: () => this.ends() });
  }
}

export const KINDS = { stones: Stones, rope: Rope, sand: Round, sweep: Sweeps, water: Water, pot: Pot, moment: Moment, meal: Meal }; // prettier-ignore

// How whoever plays looks there: to the waist as in the ring, or in what they have been given. look: that of somebody of the city.
export function shirt(look, bare) {
  const fit = [...(look.fit ?? [0, 0, 0, 0, 0, 0, 0, 0])];
  fit[4] = CUT.short | (1 << 13);
  fit[0] = KIT.rope | KIT.strips | (bare ? KIT.stripped : 0);
  fit[1] = bare ? 0x8a3325 : 0xa39474;
  fit[2] = 0x9a8a6a;
  fit[5] = 0;
  return { ...look, id: -7, tall: 1, folk: 0, tone: 0.67, hood: 0, work: 0, sit: 0, stoop: 0, gear: GEAR.none, fit, wear: bare ? WEAR.bare : 0 }; // prettier-ignore
}
