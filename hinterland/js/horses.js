// Horses, as one meets them: the wild herds, how one comes near, puts a rope round a neck and brings it home, how it gets used to people, how one learns to stay
// on, and whoever is found standing about with a saddle and nobody in it. What becomes of each of them while nobody looks is base/horses.js; this is what is seen, and
// what the one hand and the stick do. There is no luck in any of it: a horse shows what it is about to do, and does it.
//   st.book.ridden   metres on a horse's back, ever, which is all there is to being a rider        st.book.saddles   saddles that lie at home
//   st.book.knots    how many times something has been tied up: the knots get better
// They are drawn with the animals of the farms (g.yard.teams): each b here is one of theirs.
import * as THREE from 'base/vendor/three.module.min.js';
import { HOLD } from 'base/horses.js';
import { paceOf, sped } from 'base/paces.js';
import { habit } from 'base/atease.js';
import { ofHorse, paint, traits } from 'base/strain.js';
import { Prints } from 'base/prints.js';
import { cry } from 'base/calls.js';
import { hash, smooth } from 'base/random.js';
import { YEAR } from 'base/world.js';
import { WIND } from 'base/dunes.js';
import { WORKS } from 'base/works.js';
import { sample, water, out } from './map.js';

const { hypot, atan2, sin, cos, min, max, abs, exp, floor, round, PI } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  SEEN = 420, // a herd on open grass is seen from here
  NEAR = 260, // and one alone from here
  ROPE = 4.6,
  SADDLE = 1.52, // its top
  BARE = 1.4, // and a back without one
  PEN = 3.4, // half of what a paddock gives them
  LEAD = 2.3,
  SITS = 0.5, // so much it has to trust somebody before they may put anything on its back
  SHY = 34, // from here on somebody who walks upright is too near for a wild one
  STILL = 0.35,
  TRAIL = 60,
  // a hoof with a shoe on: the wall of it, open at the back
  SHAPE = `float shape(vec2 p){
  vec2 q=p*vec2(1.12,1.);float r=length(q),w=smoothstep(.2,-.06,abs(r-.72)-.13);
  return max(w*smoothstep(-.95,-.55,q.y),.35*smoothstep(.2,-.2,r-.55));}`,
  INK = 'vec3(.045,.03,.018)';

// How good somebody has become at staying on, 0 to 1, by how far they have ridden.
export const skill = m => 1 - exp(-(m ?? 0) / 7000);
// What it wants, in words.
export function wants(h) {
  if (h.dry > 2.5) return 'It has had nothing to drink for days.';
  if (h.empty > 6) return 'Its ribs can be counted.';
  if (h.dry > 1) return 'It is thirsty.';
  if (h.empty > 2) return 'It is hungry.';
  return '';
}
const mood = h =>
  h.trust < 0.12 ? 'It would be anywhere else.'
  : h.trust < 0.3 ? 'It watches your hands.'
  : h.trust < 0.5 ? 'It lets you stand beside it.'
  : h.trust < 0.75 ? 'It comes when it hears you.'
  : 'It puts its head on your shoulder, which is heavier than one thinks.'; // prettier-ignore

export class Riding {
  constructor(g) {
    this.g = g;
    this.beasts = new Map(); // id: what is drawn of it
    this.shown = [];
    this.on = null; // { h, b, sway, fear, ... } whoever is ridden
    this.led = null; // { h, b }
    this.tug = null; // { h, b, ... } a rope with something wild at the end
    this.t = 0;
    this.wait = 0;
    this.steps = 0;
    g.yard.teams.push(() => this.shown);
    this.prints = new Prints(g.stage, 260, { shape: SHAPE, size: [0.13, 0.15], ink: INK, deep: 0.5 });
    this.line = new THREE.Line(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(33), 3)),
      new THREE.LineBasicMaterial({ color: 0x4a3824 }),
    );
    this.line.frustumCulled = false;
    this.line.visible = false;
    g.stage.put(this.line, (this.lineAt = { x: 0, y: 0, z: 0 }));
  }
  get sim() {
    return this.g.roads.trade?.horses;
  }
  get book() {
    return this.g.st.book;
  }
  get skill() {
    return skill(this.book.ridden);
  }
  // Those that are the traveller's, for the page about oneself.
  get mine() {
    return this.sim?.of('you') ?? [];
  }
  clear() {
    this.beasts.clear();
    this.shown = [];
    if (this.on) this.on.b.carries = false;
    this.on = this.led = this.tug = null;
    this.line.visible = false;
  }
  #say(s, t = 5) {
    this.g.hint(s, t);
  }
  #once(k, s, t = 7) {
    const { seen } = this.g.st;
    if (seen['horse ' + k]) return;
    seen['horse ' + k] = 1;
    this.#say(s, t);
  }
  #cries(what, b) {
    const { eye } = this.g.stage,
      dx = b.x - eye.x,
      dz = b.z - eye.z,
      d = hypot(dx, dz);
    if (d < 260)
      cry(this.g.sound, what, b.seed, 1 / (1 + (d / 60) ** 2), sin(atan2(dx, -dz) + eye.yaw) * 0.7);
  }

  // ---------------------------------------------------------------- what is there
  // The body of one of them, made when somebody can see it.
  #beast(h, x, z) {
    let b = this.beasts.get(h.id);
    if (!b) {
      const seed = hash(h.seed, 1, 3301),
        years = max(0, this.sim.age(h)),
        T = traits('horse', ofHorse(h)),
        P = paceOf('horse', seed);
      this.beasts.set(
        h.id,
        (b = {
          id: `horse ${h.id}`, kind: 'horse', horse: h.id, h, seed, x, z, y: sample(x, z), yaw: 6.28 * hash(h.seed, 2, 3301), v: 0, step: 9 * seed, low: 0, lie: 0, look: 0, hop: 0, bank: 0, tip: 0,
          full: T.size, size: (0.46 + 0.54 * smooth(0, 3, years)) * T.size, ...paint('horse', ofHorse(h), h.mare), pace: { ...P, top: T.top, from: T.from, trot: P.trot * (1 + T.pace) / 2 * (1 + 0.5 * max(0, T.amble - 0.5)) }, lasts: T.wind, amble: T.amble, calm: T.calm, o: {}, H: { wide: 0.6 * T.size * T.girth, meat: round(12 * T.size ** 3 * T.girth), high: 1.3 }, hp: 2.4 * T.size ** 2, mark: -1, fear: 0, tempo: 0.8 + 0.5 * hash(h.seed, 5, 3301),
        }), // prettier-ignore
      );
    }
    if (typeof b.fear === 'object') this.#struck(h, b); // farmyard.js, whatever has been struck
    b.h = h;
    if (h.reared || h.mum) b.size = (0.46 + 0.54 * smooth(0, 3, this.sim.age(h))) * b.full; // it grows
    b.held = this.on?.h === h; // whoever sits on it does not hit it by mistake
    b.gear = h.saddle > 0 && (h.state !== 'kept' || h.owner === 'you') ? 'saddle' : undefined; // at home it hangs on a peg
    b.seenAt = this.t;
    return b;
  }
  // An arrow, or a blade: it does not forget that.
  #struck(h, b) {
    const { st, roads } = this.g,
      { sim } = this,
      H = h.state === 'herd' && sim.herds.find(H => H.id === h.herd);
    b.fear = 0.6;
    b.runs = this.t + 9;
    b.away = atan2(b.x - st.x, b.z - st.z);
    h.trust = max(0, h.trust - 0.4);
    if (H) sim.scared(H, st.x, st.z, 4);
    else if (h.owner && h.owner !== 'you' && !h.of && !b.wronged) {
      b.wronged = true;
      sim.trade.crime(sim.trade.s.nodes[h.home?.[2]]?.side, 'you', b.x, b.z, 0.4);
    }
    if (!b.fall) return;
    roads.trade.note('horse killed', b, { by: 'you', to: h.owner, name: h.name, w: 1 });
    this.beasts.delete(h.id);
    sim.gone(h);
  }
  hide() {
    this.shown = [];
    this.line.visible = false;
    this.prints.g.instanceCount = 0;
  }
  update(dt, v) {
    const { sim, g } = this,
      { st } = g;
    if (!sim) return;
    dt = min(dt, 0.1);
    this.t += dt;
    this.v = v;
    const day = g.date(),
      here = [];
    // Whoever has been carried off somewhere has not brought a horse (beaten.js); one that was only let run ahead in time has.
    if (this.last && D(this.last, st) > 45) this.#moved();
    this.last = { x: st.x, z: st.z };
    for (const h of sim.l) if (h.by === 'you' && !this.#mine(h)) this.#takesUp(h);
    for (const H of sim.herds) if (D(H, st) < SEEN + 80) here.push(...this.#herd(H, dt, day));
    for (const h of sim.l) {
      if (h.state === 'herd' || h.state === 'ridden' || h.by === 'you') continue;
      if (D(h, st) > NEAR + (this.beasts.has(h.id) ? 60 : 0)) continue;
      const b = this.#one(h, dt, day);
      if (b) here.push(b);
    }
    for (const p of g.roads.trade.s.parties) {
      if (!p.horse || D(p, st) > NEAR) continue;
      const h = sim.get(p.horse);
      if (h?.by === p.id) here.push(this.#mount(p, h, dt, day));
    }
    if (this.tug) here.push(this.#tugs(dt));
    else if (this.led) here.push(this.#leads(dt));
    if (this.on) here.push(this.on.b);
    this.shown = here.filter(Boolean).map(b => ({ id: b.id, x: b.x, z: b.z, body: b }));
    for (const [id, b] of this.beasts) if (this.t - b.seenAt > 4) this.beasts.delete(id);
    this.#rope();
    if ((this.wait -= dt) < 0) {
      this.wait = 0.5;
      this.#tracks(day);
      this.#news(day);
    }
    this.prints.place();
  }
  #mine(h) {
    return this.on?.h === h || this.led?.h === h || this.tug?.h === h;
  }
  // A game that was kept while somebody sat on it, or had it on a rope.
  #takesUp(h) {
    const { st } = this.g,
      b = this.#beast(h, st.x + 1.5, st.z);
    if (D(b, st) > 20) Object.assign(b, { x: st.x + 1.5, z: st.z });
    if (h.state === 'ridden') this.#up(h, b);
    else this.led = { h, b, balk: 0 };
  }
  #moved() {
    const { st } = this.g,
      o = this.on ?? this.led ?? this.tug;
    if (!o) return;
    if (this.on) this.on.b.carries = false;
    this.on = this.led = this.tug = null;
    this.g.one.plays = null;
    this.g.one.mount = 0;
    if (st.out || this.g.lift?.() > 0 || this.hurt) this.sim.drops(o.h, true);
    else {
      Object.assign(o.b, { x: st.x + 1.6, z: st.z });
      Object.assign(o.h, { x: st.x, z: st.z, px: st.x, pz: st.z });
      this.sim.leads(o.h);
      this.led = { h: o.h, b: o.b, balk: 0 };
    }
  }
  // The traveller has been laid out: it is gone, or stands where it is tied.
  lost() {
    const o = this.on ?? this.led ?? this.tug;
    if (this.on) this.on.b.carries = false;
    this.on = this.led = this.tug = null;
    this.g.one.plays = null;
    this.g.one.mount = 0;
    if (o) this.sim.drops(o.h, true);
  }

  // Towards a place, at a speed, with the turns a horse can make. Gives how far it still is.
  #goes(b, x, z, v, dt, near = 1) {
    const dx = x - b.x,
      dz = z - b.z,
      d = hypot(dx, dz),
      P = (b.pace ??= paceOf('horse', b.seed)),
      want = d < near ? 0 : min(v, 0.6 + (d - near) * 1.1);
    b.v = sped(P, b.v, want, dt);
    if (b.v < 0.05) b.v = 0;
    if (d > near * 0.6) {
      const most = (2.6 / (1 + b.v * 0.22)) * dt;
      b.yaw += max(-most, min(most, wrap(atan2(-dx, -dz) - b.yaw)));
    }
    this.#on(b, dt);
    return d;
  }
  #on(b, dt) {
    const x = b.x - sin(b.yaw) * b.v * dt,
      z = b.z - cos(b.yaw) * b.v * dt,
      y = sample(x, z);
    if (b.v && water(x, z) > y + 1.1) {
      b.yaw += 1.8 * dt; // it goes along the water, not into it
      b.v *= 0.9;
    } else {
      b.x = x;
      b.z = z;
    }
    b.y = sample(b.x, b.z);
    b.step += dt * b.v * (b.v > 5 ? 2.2 : 4.4);
  }
  #ease(b, dt, o) {
    const k = 1 - exp(-dt * 3);
    for (const q of ['low', 'look', 'bank', 'tip', 'lie', 'hop']) b[q] += ((o[q] ?? 0) - b[q]) * k;
  }
  // It stands or eats, near its place.
  #rests(b, dt, x, z, r, how, mates) {
    const o = habit(b, dt, { way: 'donkey', mood: how, mates, walk: 1.1, home: { x, z, r } });
    b.v = sped((b.pace ??= paceOf('horse', b.seed)), b.v, o.v, dt);
    if (b.v < 0.03) b.v = 0;
    b.yaw += max(-1.6 * dt, min(1.6 * dt, wrap(o.yaw - b.yaw)));
    this.#on(b, dt);
    this.#ease(b, dt, o);
  }
  #stares(b, dt, at, more) {
    b.doing = null;
    b.v = sped((b.pace ??= paceOf('horse', b.seed)), b.v, 0, dt);
    const off = wrap(atan2(b.x - at.x, b.z - at.z) - b.yaw);
    if (abs(off) > 0.9) b.yaw += max(-1.3 * dt, min(1.3 * dt, off));
    this.#ease(b, dt, { low: -0.25, look: clamp(-off, -0.9, 0.9), ...more });
    this.#on(b, dt);
  }

  // ---------------------------------------------------------------- a wild herd
  // How much nearer somebody has come than it likes, 0 to 1: it is the speed that frightens them, and what the wind brings, and how it went the last time.
  threat(b, shy, trust = 0) {
    const { st, body, one } = this.g,
      v = this.on ? this.on.b.v * 0.6 : (this.v ?? 0),
      d = D(b, st),
      w = hypot(...WIND) || 1,
      smells = ((b.x - st.x) * WIND[0] + (b.z - st.z) * WIND[1]) / (d || 1) / w, // 1: the wind goes from here to there
      far = SHY * (v < STILL ? 0.05 : v < 1.1 ? 0.26 : v < 1.7 ? 0.5 : v < 3 ? 1 : 1.9) * (0.7 + 0.6 * shy) * (1 + 0.35 * max(0, smells)) * (this.on ? 0.6 : 1) * (one?.aim || body?.low > 0.5 ? 1.1 : 1) * (1 - 0.75 * trust); // prettier-ignore
    return d < far ? 0.25 + 1.1 * (1 - d / far) : 0;
  }
  #herd(H, dt, day) {
    const { sim } = this,
      { st } = this.g,
      l = sim.in(H).slice(0, 14),
      at = sim.where(H, day),
      lead = l.find(h => h.mare && sim.age(h) > 3) ?? l[0],
      moves = at.far > 5 || (H.goal && !H.run),
      out = [];
    let worst = 0,
      close = 1e9;
    const hour = day % 1,
      rest = hour > 0.72 || (hour > 0.27 && hour < 0.36);
    l.forEach((h, i) => {
      const a = i * 2.4 + 0.7 * hash(h.seed, 6, 3301),
        r = 3 + 3.6 * Math.sqrt(i) + 1.5 * hash(h.seed, 7, 3301),
        mum = h.mum && sim.age(h) < 1 ? this.beasts.get(h.mum) : null,
        x = mum ? mum.x + cos(mum.yaw) * 1.3 : at.x + cos(a) * r,
        z = mum ? mum.z - sin(mum.yaw) * 1.3 : at.z + sin(a) * r,
        b = this.#beast(h, x, z);
      if (D(b, at) > 330) Object.assign(b, { x, z });
      const t = this.#mine(h) ? 0 : this.threat(b, H.shy, h.trust),
        d = D(b, st);
      b.fear = clamp(b.fear + (t > 0 ? t * dt * 0.55 : -0.12 * dt), 0, 1.4);
      if (b.fear > worst) worst = b.fear;
      close = min(close, d);
      const off = hypot(x - b.x, z - b.z);
      if (H.run || off > 40) {
        // all of them at once, the old mare in front and the stallion behind
        this.#goes(b, x, z, h === lead ? 14 : 12.5 + 2 * hash(h.seed, 8, 3301), dt, 3);
        this.#ease(b, dt, { low: 0.05 });
        b.doing = null;
      } else if (b.fear > 0.35) this.#stares(b, dt, st);
      else if (moves && off > 5) {
        this.#goes(b, x, z, 1.7 + (off > 18 ? 2 : 0), dt, 2);
        this.#ease(b, dt, { low: 0.3 });
        b.doing = null;
      } else if (off > 16 || (mum && off > 5)) this.#goes(b, x, z, 1.6, dt, 2);
      else this.#rests(b, dt, x, z, mum ? 2.5 : 6, rest && h !== lead ? 'rest' : 'graze', out);
      out.push(b);
    });
    if (close < 170 && this.g.shell?.playing) this.#once('herd', 'Wild horses. They have seen you, and one of them always looks. Go slowly, stand still when their heads go up, and let them get used to you.', 9); // prettier-ignore
    // Somebody who only stands there day after day is part of the hill.
    if (close < 45 && worst < 0.35 && (this.v ?? 0) < STILL) H.shy = max(0.05, H.shy - dt * 0.0016);
    if (worst > 1 && !H.run) {
      sim.scared(H, st.x, st.z);
      for (const b of out) b.fear = 0.6;
      if (out[0]) this.#cries('neigh', out[0]);
      this.#once(
        'ran',
        'They are gone, and they will know you next time from further off. Let some time go by.',
      );
    }
    return out;
  }

  // ---------------------------------------------------------------- one by itself
  #spot(h) {
    // where it stands at home: beside the houses, not in them
    if (h.spot?.[2] === h.home?.[2] && h.spot) return h.spot;
    const [x, z, n] = h.home ?? [h.x, h.z];
    for (let k = 0; k < 60; k++) {
      const a = 6.283 * hash(h.seed, k, 3302),
        r = (this.sim.trade.node[n]?.kind === 'city' ? 290 : 14) + 1.3 * k,
        X = x + r * cos(a),
        Z = z + r * sin(a),
        y = sample(X, Z);
      if (water(X, Z) > y - 0.3 || out.rock > 0.4 || this.g.solid?.(X, Z, 2)) continue;
      return (h.spot = [X, Z, n]);
    }
    return (h.spot = [x + 14, z, n]);
  }
  #one(h, dt, day) {
    const { sim, g } = this,
      { st } = g;
    let at = sim.where(h, day);
    if (h.state === 'kept') {
      if (h.home?.[2] === 'you') return this.#shutIn(h, dt);
      const [x, z] = h.gang ? [h.x + 7, h.z + 5] : this.#spot(h);
      at = { x, z, far: 0 };
    }
    const b = this.#beast(h, at.x, at.z),
      d = D(b, st);
    if (D(b, at) > 120) Object.assign(b, { x: at.x, z: at.z });
    if (h.state === 'tied') return this.#tied(h, b, dt);
    const t = h.state === 'kept' ? 0 : this.threat(b, 0.35 * h.bold + 0.25 * (1 - h.trust), min(1, h.trust * 1.2 + 0.25 * h.broke + (h.owner === 'you' ? 0.3 : 0))); // prettier-ignore
    b.fear = clamp(b.fear + (t > 0 ? t * dt * 0.5 : -0.15 * dt), 0, 1.4);
    if (b.fear > 1 && !(b.runs > this.t)) {
      // away, a little, and then it looks back
      b.runs = this.t + 5;
      b.away = atan2(b.x - st.x, b.z - st.z) + 0.8 * (hash(h.seed, floor(this.t), 3303) - 0.5);
      b.fear = 0.55;
      this.#cries('snort', b);
    }
    if (b.runs > this.t) {
      this.#goes(b, b.x + sin(b.away) * 30, b.z + cos(b.away) * 30, 9, dt, 2);
      this.#ease(b, dt, {});
      b.moved = this.t;
      this.#keeps(h, b);
      return b;
    }
    if (h.state === 'loose' && d < 60) {
      // with somebody so near it is where it is, and the quarter of an hour does not carry it off
      h.held = sim.trade.s.t + 2;
      this.#keeps(h, b);
      if (b.fear > 0.3) this.#stares(b, dt, st);
      else if (h.trust > 0.7 && h.owner === 'you' && d > 4)
        this.#goes(b, st.x, st.z, d > 14 ? 4 : 1.6, dt, 3);
      else this.#rests(b, dt, b.x, b.z, 5, 'graze');
      return b;
    }
    if (D(b, at) > 5) this.#goes(b, at.x, at.z, h.mind === 'home' || at.far > 60 ? 3.4 : 1.6, dt, 2);
    else this.#rests(b, dt, at.x, at.z, 5, 'graze');
    return b;
  }
  #keeps(h, b) {
    h.x = h.px = b.x;
    h.z = h.pz = b.z;
  }
  #tied(h, b, dt) {
    const { sim } = this,
      need = sim.need(h),
      [x, z] = h.tie.at,
      d = hypot(b.x - x, b.z - z);
    b.fear = max(0, b.fear - 0.1 * dt);
    // the worse it gets, the more it goes round and round, and leans back on the rope
    const u = (this.t * (0.05 + 0.1 * need) + b.seed) % 1;
    if (d > 2.6) this.#goes(b, x, z, 1.4, dt, 1.9);
    else if (u < 0.12 + 0.45 * need) {
      b.doing = need > 0.3 && u > 0.1 ? null : 'paw';
      b.did = (b.did ?? 0) + dt;
      b.v = 0;
      const off = wrap(atan2(b.x - x, b.z - z) - b.yaw);
      b.yaw += clamp(off, -1.2 * dt, 1.2 * dt);
      this.#ease(b, dt, { low: need > 0.3 ? -0.2 : 0.6, tip: 0.1 * need * max(0, sin(this.t * 2.1)) });
      if (d < 2.3) this.#shift(b, sin(b.yaw) * 0.25 * dt, cos(b.yaw) * 0.25 * dt);
    } else this.#rests(b, dt, x, z, 1.8, need > 0.4 ? 'rest' : 'graze');
    if (D(b, this.g.st) < 30 && need > 0.45 && !this.#told(h, 'thirst')) this.#say(`${h.name ?? 'It'} has been standing here for days. ${wants(h)}`, 6); // prettier-ignore
    return b;
  }
  #told(h, what) {
    const k = `${h.id} ${what}`,
      l = (this.tells ??= new Set());
    return l.has(k) || !l.add(k);
  }
  #shift(b, dx, dz) {
    b.x += dx;
    b.z += dz;
    b.y = sample(b.x, b.z);
  }
  // In the traveller's own paddock.
  #shutIn(h, dt) {
    const { st } = this.g,
      { sim } = this,
      [x, z] = h.home,
      b = this.#beast(h, x, z),
      d = D(b, st);
    if (hypot(b.x - x, b.z - z) > PEN + 0.6) Object.assign(b, { x, z });
    b.fear = clamp(b.fear + (this.threat(b, 0.4, min(1, 0.45 + h.trust)) > 0 ? 0.4 * dt : -0.2 * dt), 0, 1);
    if (h.trust < 0.3 && b.fear > 0.3) {
      // round and round along the rails, on the other side from whoever is there
      const a = atan2(b.z - z, b.x - x) + 0.5,
        to = [x + cos(a) * PEN, z + sin(a) * PEN];
      this.#goes(b, ...to, d < 6 ? 3.6 : 2, dt, 0.4);
      this.#ease(b, dt, { low: -0.1 });
    } else if (h.trust > 0.5 && d < 14 && d > 2) {
      // to the rails, where the hand is
      const k = min(1, PEN / (hypot(st.x - x, st.z - z) || 1));
      this.#goes(b, x + (st.x - x) * k, z + (st.z - z) * k, 1.5, dt, 0.8);
      this.#ease(b, dt, { low: 0.1 });
    } else this.#rests(b, dt, x, z, PEN - 0.8, sim.need(h) > 0.3 ? 'rest' : 'graze');
    const e = hypot(b.x - x, b.z - z);
    if (e > PEN) this.#shift(b, ((x - b.x) / e) * (e - PEN), ((z - b.z) / e) * (e - PEN));
    return b;
  }
  // One that belongs to somebody, who is sitting on it or has it beside them (wayfarers.js draws the rider by at()).
  #mount(p, h, dt, day) {
    const w = this.g.roads.trade.where(p, day),
      b = this.#beast(h, w.x, w.z);
    if (p.camp) {
      const fx = -sin(w.yaw), fz = -cos(w.yaw); // prettier-ignore
      this.#rests(b, dt, w.x + fz * 11, w.z - fx * 11, 1.5, 'graze');
      if (D(b, w) > 40) Object.assign(b, { x: w.x + fz * 11, z: w.z - fx * 11 });
      b.rider = null;
      return b;
    }
    const d = D(b, w);
    if (d > 30) Object.assign(b, { x: w.x, z: w.z, yaw: w.yaw });
    b.v += ((dt > 0 ? min(8, D(b, w) / dt) : 0) - b.v) * (1 - exp(-dt * 5));
    b.x = w.x;
    b.z = w.z;
    b.y = sample(w.x, w.z);
    b.yaw += wrap(w.yaw - b.yaw) * (1 - exp(-dt * 5));
    b.step += dt * b.v * 4.4;
    this.#ease(b, dt, { low: 0.12 });
    b.doing = null;
    b.rider = p.id;
    return b;
  }
  // For wayfarers.js: where whoever rides for party p sits, or null.
  seat(p) {
    const b = this.beasts.get(p.horse);
    if (!b || b.rider !== p.id) return null;
    return { x: b.x, z: b.z, y: b.y + SADDLE * b.size + 0.015 * sin(b.step), yaw: b.yaw, rides: true, act: 'rides', exact: true }; // prettier-ignore
  }

  // ---------------------------------------------------------------- a rope round a neck
  #ropes(h, b) {
    const { st } = this.g;
    this.sim.catches(h);
    b.fear = 0;
    b.doing = null;
    if (h.broke > 0.3 || h.trust > 0.4) {
      this.led = { h, b, balk: 0 };
      return this.#say(h.saddle ? `It lets you take the reins.` : `It lets you put the rope round its neck. Somebody has done that before.`, 5); // prettier-ignore
    }
    this.tug = {
      h,
      b,
      hold: 1,
      calm: 0,
      t: 0,
      till: 1.2,
      pulls: true,
      away: atan2(b.x - st.x, b.z - st.z),
      n: 0,
    };
    this.#cries('neigh', b);
    this.#say(
      'It feels the rope. When it pulls, go with it, so that the rope hangs. When it stands, stand.',
      8,
    );
  }
  // It throws itself about and stands, throws itself about and stands. Whoever goes along with it wears it out; whoever holds against it loses the rope.
  #tugs(dt) {
    const T = this.tug,
      { h, b } = T,
      { st, one } = this.g,
      d = D(b, st);
    this.#beast(h, b.x, b.z);
    T.t += dt;
    if (T.t > T.till) {
      T.t = 0;
      T.pulls = !T.pulls;
      T.n++;
      const r = hash(h.seed, T.n, 3304);
      T.till = T.pulls ? 1.3 + 2.4 * r * (1 - 0.6 * T.calm) : 1.3 + 2.2 * r + 1.5 * T.calm;
      if (T.pulls) T.away = atan2(b.x - st.x, b.z - st.z) + 1.9 * (hash(h.seed, T.n, 3305) - 0.5);
    }
    const taut = clamp((d - ROPE) / 1.2),
      v = this.v ?? 0;
    if (T.pulls) {
      this.#goes(b, b.x + sin(T.away) * 12, b.z + cos(T.away) * 12, (5.4 - 3 * T.calm) * (1 - 0.75 * taut), dt, 1); // prettier-ignore
      this.#ease(b, dt, {
        low: -0.3,
        tip: 0.25 * taut * abs(sin(this.t * 5)),
        hop: 0.12 * abs(sin(this.t * 6)),
      });
      T.calm = clamp(T.calm + (taut ? -0.05 : 0.036) * dt);
    } else {
      this.#stares(b, dt, st);
      // somebody who comes on now, while it is only getting its breath, begins it all again
      if (v > 1.4 && d < ROPE - 0.8) T.t += dt * 1.5;
      T.calm = clamp(T.calm + (v < 0.6 && !taut ? 0.052 : 0.006) * dt);
    }
    if (taut) {
      T.hold -= dt * (T.pulls ? 0.2 + 0.16 * h.strong : 0.05) * (0.5 + taut);
      const p = (0.5 + 1.6 * taut) * dt;
      one.shove = [((b.x - st.x) / d) * p * 6, ((b.z - st.z) / d) * p * 6];
      if (T.hold < 0.45 && !T.warned) {
        T.warned = true;
        this.#say('The rope runs through your hands. Go with it!', 4);
      }
    } else T.hold = min(1, T.hold + 0.03 * dt);
    this.#keeps(h, b);
    if (T.hold <= 0 || d > ROPE + 5) {
      this.tug = null;
      this.sim.drops(h, true);
      h.rope = true;
      b.runs = this.t + 7;
      b.away = atan2(b.x - st.x, b.z - st.z);
      this.#cries('neigh', b);
      this.#say(
        'The rope is gone, and most of the skin of one hand. There it goes, with the end of it trailing.',
        6,
      );
    } else if (T.calm >= 1) {
      this.tug = null;
      h.trust = max(h.trust, 0.1);
      this.led = { h, b, balk: 0 };
      this.#cries('snort', b);
      this.#say(`It stands, and shakes, and then it takes one step towards you. You call it ${h.name}. Now it needs somewhere to stay: a paddock costs ${WORKS.paddock.wood} wood.`, 9); // prettier-ignore
    }
    return b;
  }

  // ---------------------------------------------------------------- beside somebody
  #leads(dt) {
    const L = this.led,
      { h, b } = L,
      { st } = this.g,
      v = this.v ?? 0,
      d = D(b, st);
    this.#beast(h, b.x, b.z);
    // One that does not know much yet stops, now and then, and looks at something nobody else can see.
    if (L.balk > 0) {
      L.balk -= dt * (v < 0.4 ? 1.6 : 0.5);
      this.#stares(b, dt, { x: b.x - sin(b.yaw + 0.6) * 9, z: b.z - cos(b.yaw + 0.6) * 9 });
      if (d > ROPE) h.trust = max(0, h.trust - 0.01 * dt);
    } else {
      if (
        h.trust < 0.45 &&
        d > 1.8 &&
        hash(h.seed, floor(this.t / 6), 3306) < 0.16 * (1 - 2 * h.trust) &&
        L.beat !== floor(this.t / 6)
      ) {
        // prettier-ignore
        L.beat = floor(this.t / 6);
        L.balk = 2.5;
        this.#once(
          'balks',
          'It has stopped. Pulling makes it worse. Stand, and it will think of something else.',
          6,
        );
      }
      if (d > LEAD + 0.3) this.#goes(b, st.x, st.z, d > 5 ? 9 : max(1.7, v * 1.05), dt, LEAD);
      else {
        b.v = sped((b.pace ??= paceOf('horse', b.seed)), b.v, 0, dt);
        this.#on(b, dt);
      }
      this.#ease(b, dt, { low: v < 0.3 && d < 3 ? 0.55 : 0.15 });
      b.doing = null;
    }
    this.#keeps(h, b);
    if (d > 16) {
      this.led = null;
      this.sim.drops(h, false);
      this.#say(`You have let go of ${h.name}.`, 4);
    }
    return b;
  }
  #rope() {
    const { g, line } = this,
      o = this.tug ?? this.led,
      t = !o && this.shown.find(s => s.body.h?.state === 'tied' && D(s, g.st) < 60)?.body;
    if (!o && !t) return void (line.visible = false);
    const b = o?.b ?? t,
      [x, y, z] = o ? [g.st.x - sin(g.one.yaw) * 0.25, g.st.y + 1.0, g.st.z - cos(g.one.yaw) * 0.25] : [b.h.tie.at[0], sample(...b.h.tie.at) + 1.2, b.h.tie.at[1]], // prettier-ignore
      n = [b.x - sin(b.yaw) * 0.85 * b.size, b.y + (1.45 - 0.9 * max(0, b.low)) * b.size, b.z - cos(b.yaw) * 0.85 * b.size], // prettier-ignore
      sag = max(0, 0.75 - 0.17 * hypot(n[0] - x, n[2] - z)),
      P = line.geometry.attributes.position;
    Object.assign(this.lineAt, { x: g.st.x, y: g.st.y, z: g.st.z });
    for (let i = 0; i < 11; i++) {
      const u = i / 10;
      P.setXYZ(i, x + (n[0] - x) * u - g.st.x, y + (n[1] - y) * u - sag * 4 * u * (1 - u) - g.st.y, z + (n[2] - z) * u - g.st.z); // prettier-ignore
    }
    P.needsUpdate = true;
    line.visible = true;
  }

  // ---------------------------------------------------------------- in the saddle
  #up(h, b) {
    const { g } = this,
      { st, one } = g;
    this.led = this.tug = null;
    this.sim.rides(h);
    this.on = { h, b, sway: 0, lean: 0, fear: 0, t: 0, n: 0, wind: 1, from: [st.x, st.z] };
    b.doing = null;
    b.yaw = wrap(b.yaw);
    st.x = b.x;
    st.z = b.z;
    st.yaw = b.yaw;
    one.yaw = b.yaw;
    g.body.vx = g.body.vz = 0;
    if (h.broke < 0.35) {
      this.on.bucks = { t: 0, need: (9 + 9 * h.bold) * (1 - h.broke), lean: 0, v: 0 };
      this.#say('Keep over its middle: lean against wherever it throws you. It gets tired before it gives in.', 8);
    } else this.#once('ride', 'A little and it walks, more and it trots, and with the run held it gallops. In front of water and steep ground it has a mind of its own.', 9); // prettier-ignore
  }
  // For whoever puts the traveller on one without their hand: a test, a film.
  mounts(h) {
    this.#up(h, this.#beast(h, h.x, h.z));
  }
  // How high above the ground whoever rides is sitting, for the eye and for the figure.
  get lift() {
    const o = this.on;
    return o ? (o.h.saddle > 0 ? SADDLE : BARE) * o.b.size + (o.bob ?? 0) : 0;
  }
  get eye() {
    return this.on ? this.lift - 0.83 : 0;
  }
  // Every frame while somebody rides, in place of their own legs (walking.js). ground, around: what the walker asks of the land.
  ride(dt, want, world) {
    const { on, g } = this,
      { st, body, one } = g,
      { h, b } = on,
      m = min(1, hypot(want.x, want.z));
    this.#beast(h, b.x, b.z);
    on.t += dt;
    if (on.bucks) this.#bucks(dt, want);
    if (!this.on) return;
    const P = (b.pace ??= paceOf('horse', b.seed)),
      s = this.skill,
      sure = 0.5 * h.broke + 0.5 * s,
      loaded = h.saddle > 0 ? 1 : 0.86;
    this.#fears(dt);
    if (!this.on) return;
    // a blow that shoves whoever stands shakes whoever sits
    if (one.shove) {
      on.sway = clamp(on.sway + 0.09 * hypot(...one.shove) * (1.1 - 0.7 * s), 0, 1.2);
      one.shove = null;
    }
    this.#rides(b, h, dt);
    if (!this.on) return;
    const bolts = on.bolts > this.t,
      // whoever has only just learned to sit does not get out of it what is in it
      top = P.top * 0.95 * (0.55 + 0.45 * sure) * (0.45 + 0.55 * smooth(0, 0.25, on.wind)) * loaded,
      ask = bolts
        ? P.top * 0.8
        : on.bucks || m < 0.12
          ? 0
          : m < 0.62
            ? P.walk * 1.05
            : want.jog
              ? top
              : P.trot,
      to = bolts ? on.away : m > 0.12 ? st.yaw + atan2(-want.x, -want.z) : b.yaw,
      off = wrap(to - b.yaw),
      // it has to slow down for a corner, and says so
      corner = 1 - 0.55 * smooth(0.5, 2, abs(off)) * (b.v > 3 ? 1 : 0.5),
      turn = 2.5 / (1 + b.v * 0.24);
    if (!on.bucks) {
      const was = b.v;
      b.v = sped(P, b.v, ask * corner, dt);
      if (b.v < 0.05) b.v = 0;
      const dy = max(-turn * dt, min(turn * dt, off * (1 - exp(-dt * 6))));
      b.yaw += dy;
      // What the turn, the stop and the slope do to somebody who is not part of it yet
      const side = (dy / max(dt, 1e-3)) * b.v,
        stop = max(0, (was - b.v) / max(dt, 1e-3) - 4),
        shakes = (0.05 * abs(side) + 0.09 * stop + (b.v > 6 ? 0.1 : 0) + (bolts ? 0.22 : 0)) * (1.25 - 1.1 * s) * (h.saddle > 0 ? 1 : 1.5) * (1.3 - 0.6 * (b.amble ?? 0.5)); // prettier-ignore
      on.sway = clamp(on.sway + (shakes - 0.42 - 0.3 * s) * dt, 0, 1.2);
      on.lean += (clamp(-side * 0.03, -0.3, 0.3) - on.lean) * (1 - exp(-dt * 5));
      if (on.sway > 0.55 && !on.said) {
        on.said = true;
        this.#say('You are slipping. Slower!', 3);
      }
      if (on.sway < 0.2) on.said = false;
      if (on.sway > 1)
        return this.#thrown(b.v > 8 ? 0.3 : 0.16, 'The horse went round the corner, and you went on.');
    }
    // water, and ground that falls away or goes up like a wall
    const fx = -sin(b.yaw),
      fz = -cos(b.yaw),
      look = 1.4 + b.v * 0.35,
      y0 = sample(st.x, st.z),
      y1 = sample(st.x + fx * look, st.z + fz * look),
      deep = water(st.x + fx * look, st.z + fz * look) - y1,
      steep = abs(y1 - y0) / look;
    if (b.v > 0 && (deep > 1.35 || steep > (y1 > y0 ? 0.95 : 1.15))) {
      b.v = max(0, b.v - (P.stop * 1.9 + 4) * dt);
      if (this.balked !== floor(this.t / 8)) {
        this.balked = floor(this.t / 8);
        this.#say(deep > 1.35 ? 'It will not go into water it cannot stand in.' : 'It puts its feet together and looks down. Not there.', 3); // prettier-ignore
      }
    }
    const wet = water(st.x, st.z) - y0,
      slow = 1 - 0.55 * smooth(0.25, 1.1, wet);
    Object.assign(body, { walk: b.v * slow, jog: b.v * slow, grip: 40, stride: null });
    const { x, z } = st;
    body.step(dt, { x: 0, z: b.v > 0 ? -1 : 0, jog: false, yaw: b.yaw }, { ...world, still: false, onStep: undefined, onLand: undefined }); // prettier-ignore
    const went = hypot(st.x - x, st.z - z);
    if (dt > 0 && b.v > 3 && went < b.v * dt * 0.4) b.v *= 0.8; // a wall, a tree
    body.dip = body.bob = 0;
    st.walked += went;
    // further on, and both of them know a little more of it
    this.book.ridden = (this.book.ridden ?? 0) + went;
    h.broke = clamp(h.broke + went / 30000);
    h.trust = clamp(h.trust + went / 45000);
    on.wind = clamp(on.wind + (b.v > 8 ? (-0.012 * (b.v / 12)) / b.lasts : b.v > 3 ? 0.006 : 0.02) * dt);
    if (on.wind < 0.12 && want.jog && !this.#told(h, `wind ${floor(this.g.date() * 8)}`)) this.#say(`${h.name} is blowing. Let it walk for a while.`, 4); // prettier-ignore
    Object.assign(b, { x: st.x, z: st.z, y: st.y });
    b.step += dt * b.v * (b.v > 5 ? 2.2 : 4.4);
    const run = smooth(3, 8, b.v);
    on.bob = on.bucks
      ? 0
      : (0.018 * (1 - run) * (1.8 - 1.6 * (b.amble ?? 0.5)) + 0.06 * run) *
        sin(b.step * (run > 0.5 ? 1 : 2)) *
        smooth(0.2, 1.5, b.v);
    if (!on.bucks) this.#ease(b, dt, { low: b.v ? 0.1 - 0.12 * run : 0.3, look: clamp(-off, -0.5, 0.5) * 0.6, bank: on.lean * 0.5 }); // prettier-ignore
    b.sweats = 1 - on.wind;
    one.mount = this.eye;
    b.carries = true;
    one.yaw = b.yaw;
    one.plays = { name: 'rides', t: on.t * (0.4 + min(1.6, 0.22 * b.v)) };
    this.#keeps(h, b);
    this.#hooves(went, b, wet);
    // it is drunk from when it stands in it
    if (wet > 0.12 && b.v < 0.2) h.dry = max(0, h.dry - 0.25 * dt);
  }
  #hooves(went, b, wet) {
    this.steps += went;
    const each = b.v > 6 ? 1.15 : b.v > 2.6 ? 1.15 : 0.62;
    if (this.steps < each) return;
    this.steps = 0;
    this.g.sound.step(wet > 0.02 ? 'splash' : out.rock > 0.15 || this.g.air?.dry > 0.5 ? 'earth' : 'grass', 0.9 + 0.06 * b.v, { jog: true, up: 0, side: (this.foot = -(this.foot ?? 1)) }); // prettier-ignore
  }
  // It does what it can to be alone again. Which way it throws is seen in its back before it is felt.
  #bucks(dt, want) {
    const { on, g } = this,
      { h, b } = on,
      B = on.bucks,
      s = this.skill;
    B.t += dt;
    const beat = floor(B.t / 1.15),
      u = (B.t / 1.15) % 1,
      side = hash(h.seed + h.id, beat + 40 * floor(h.broke * 50), 3307) < 0.5 ? -1 : 1,
      wild = (0.75 + 0.5 * h.strong) * (1 - 0.6 * h.broke) * (1 - 0.35 * smooth(B.need * 0.6, B.need, B.t));
    // before each it gathers itself, and leans the way it is going to go
    const kick = smooth(0.35, 0.5, u) * smooth(0.95, 0.7, u);
    B.v += (side * kick * 5.2 * wild + want.x * 5.4 * (1 + 0.35 * s) + B.lean * 0.9) * dt;
    B.v *= exp(-dt * 1.7);
    B.lean += B.v * dt;
    on.lean = B.lean;
    Object.assign(b, { v: 0, hop: 0.42 * wild * sin(PI * clamp((u - 0.3) / 0.55)), tip: 0.42 * wild * sin(2 * PI * u) * (beat % 3 === 2 ? 1 : -0.7), bank: -0.16 * side * smooth(0, 0.3, u), low: 0.7 * kick, look: 0.4 * side }); // prettier-ignore
    b.yaw += side * 1.1 * kick * dt;
    on.bob = b.hop;
    if (u < dt / 1.15 + 0.01) this.g.sound.thud?.(0.5);
    if (beat % 4 === 1 && this.neighed !== beat) {
      this.neighed = beat;
      this.#cries('snort', b);
    }
    if (abs(B.lean) > 1) {
      h.broke = clamp(h.broke + 0.045 * min(1, B.t / B.need)); // it learned something too, if not what was meant
      return this.#thrown(0.12, `${h.name} stands a little way off and looks at you.`, true);
    }
    if (B.t < B.need) return;
    on.bucks = null;
    h.broke = clamp(h.broke + 0.17 + 0.1 * h.trust);
    h.trust = clamp(h.trust + 0.04);
    this.#ease(b, 1, {});
    this.#say(h.broke < 0.35 ? `It has stopped, blowing, with its legs apart. That is enough for today; get down before it thinks again. ${h.name} will try once or twice more.` : `${h.name} stands. Then it walks, because you want it to. That is all there is to it, and it has taken this long.`, 8); // prettier-ignore
    if (h.broke < 0.35) on.done = true;
    g.roads.trade.note?.('horse broken in', h, { by: 'you', name: h.name, what: h.broke < 0.35 ? 'nearly' : 'done', w: h.broke < 0.35 ? 0 : 1 }); // prettier-ignore
  }
  #thrown(hurt, line, stays) {
    const { on, g } = this,
      { h, b } = on,
      { st, body, one } = g,
      a = b.yaw + (on.lean > 0 ? -1.3 : 1.3);
    this.on = null;
    one.plays = null;
    one.mount = 0;
    b.carries = false;
    one.shove = [-sin(a) * 3.5, -cos(a) * 3.5];
    body.vx = body.vz = 0;
    b.fear = 0.3;
    b.tip = b.hop = 0;
    one.play?.('hit-chest', {});
    g.sound.thud?.(1);
    this.#say(line, 5);
    const pen = this.#paddock(h.x, h.z, 7);
    if (pen) this.sim.shuts(h, pen.x, pen.z);
    else {
      this.sim.drops(h, !stays);
      if (!stays) b.runs = this.t + 4;
      b.away = b.yaw + PI;
    }
    this.hurt = true;
    g.fight.bitten({ x: st.x + 0.3, z: st.z + 0.3 }, hurt * (1 - 0.4 * this.skill));
    this.hurt = false;
  }
  // Blood, iron, wolves and fire. It gets used to it, if it has been through it and nothing came of it (war, base/horses.js).
  dread(b) {
    const { g } = this,
      { st } = g;
    let k = 0;
    for (const m of g.crowd.marks(st, 26)) {
      if (!m.foe) continue;
      const beast = ['wolf', 'bear'].includes(m.id?.kind);
      k += (beast ? 0.6 : 0.3) * clamp(1.3 - D(m, b) / 24);
    }
    for (const l of g.crowd.lying) if (D(l, b) < 12 && !((l.age ?? 0) > 3)) k += 0.18 * (1 - D(l, b) / 12);
    if (g.air?.storm > 0.6) k += 0.12;
    return min(1.2, k);
  }
  #fears(dt) {
    const { on } = this,
      { h, b } = on;
    if ((on.look = (on.look ?? 0) - dt) < 0) {
      on.look = 0.3;
      on.dread = this.dread(b);
    }
    const k = on.dread * (1 - 0.85 * h.war) * (1.2 - 0.5 * h.trust) * (1.25 - 0.5 * (b.calm ?? 0.5)); // and some are born seeing wolves in every bush
    if (on.bolts > this.t) return;
    on.fear = clamp(on.fear + (k > 0.12 ? 0.55 * k : -0.12) * dt, 0, 1.1);
    // it was near it, and somebody sat still on its back
    if (on.dread > 0.12 && on.fear < 0.95) h.war = clamp(h.war + 0.0035 * dt);
    if (on.fear > 0.5 && !on.warned) {
      on.warned = true;
      this.#cries('snort', b);
      this.#say(`${h.name}’s ears are flat. Talk to it, or turn round.`, 4);
    }
    if (on.fear < 0.2) on.warned = false;
    if (on.fear < 1) return;
    on.fear = 0.45;
    on.bolts = this.t + 4.5 + 3 * h.bold;
    const near = this.g.crowd.marks(this.g.st, 40).filter(m => m.foe),
      [x, z] = near.length ? [near[0].x, near[0].z] : [b.x - sin(b.yaw) * 5, b.z - cos(b.yaw) * 5];
    on.away = atan2(x - b.x, z - b.z);
    this.#cries('neigh', b);
    this.#say(`${h.name} has had enough, and takes you with it.`, 4);
  }
  // Somebody in the way. A horse steps over people if it can and does not run at them; one that has learned to does, and then they lie there.
  #rides(b, h, dt) {
    const { g, on } = this,
      { st, crowd } = g;
    if (b.v < 2.8 || (on.over = (on.over ?? 0) - dt) > 0) return;
    const fx = -sin(b.yaw),
      fz = -cos(b.yaw);
    for (const m of crowd.marks(st, 3.4)) {
      const x = m.x - b.x,
        z = m.z - b.z,
        far = x * fx + z * fz,
        by = x * fz - z * fx; // how far beside the middle of it
      if (m.low || !m.of?.tackled || abs(by) > 0.75 || far < 0 || far > 1.5 + b.v * 0.12) continue;
      on.over = 0.35;
      // it swerves, and whoever leans on it hardest does not change its mind
      if (h.war < 0.35 && !(on.bolts > this.t)) {
        b.yaw = wrap(b.yaw + (by > 0 ? 0.5 : -0.5) * (1 - h.war));
        b.v *= 0.55;
        on.fear = clamp(on.fear + 0.12, 0, 1.1);
        h.war = clamp(h.war + 0.004);
        this.#cries('snort', b);
        return;
      }
      const s = by > 0 ? -0.35 : 0.35,
        k = b.v / 12;
      if (!crowd.tackled(m, fx + fz * s, fz - fx * s)) continue;
      if (b.v > 5) crowd.struck(st, atan2(-x, -z), 3.4, 0.1 + 0.3 * k * k, m, true);
      g.sound.thud?.(0.8);
      b.v *= 0.72;
      on.sway = clamp(on.sway + 0.22 * k * (1.2 - this.skill), 0, 1.2);
      return;
    }
  }
  // The button beside: a hand on its neck.
  calm() {
    const { on } = this;
    if (!on) return this.#cares();
    if (on.calmed > this.t) return true;
    on.calmed = this.t + 1.1;
    on.fear = max(0, on.fear - 0.3);
    on.h.war = clamp(on.h.war + (on.dread > 0.12 ? 0.012 : 0));
    return true;
  }
  #cares() {
    const n = this.beside;
    if (!n || this.g.fight.shovable()) return false;
    this.#page(n.h, n.b);
    return true;
  }
  #down() {
    const { on, g } = this,
      { st, body, one } = g,
      { h, b } = on,
      a = b.yaw + PI / 2; // to its left, as everybody does
    if (b.v > 2.2) return this.#say('Not while it runs.', 2);
    this.on = null;
    one.plays = null;
    one.mount = 0;
    b.carries = false;
    b.v = 0;
    b.tip = b.hop = 0;
    for (const s of [1, -1]) {
      const x = b.x - sin(a) * s * 1.05,
        z = b.z - cos(a) * s * 1.05;
      if (g.solid?.(x, z, 0.4)) continue;
      st.x = x;
      st.z = z;
      break;
    }
    body.vx = body.vz = 0;
    const pen = this.#paddock(b.x, b.z, 4.5);
    this.last = { x: st.x, z: st.z };
    if (pen) this.sim.shuts(h, pen.x, pen.z);
    else {
      this.sim.leads(h);
      this.led = { h, b, balk: 0 };
    }
  }

  // ---------------------------------------------------------------- what the one hand can do
  #paddock(x, z, r) {
    return this.g.ledger.made(x, z, r, 'paddock').find(o => o.done >= 1);
  }
  // Something to tie it to: a tree, and how much the branch at that height can take.
  #post(x, z) {
    const { g } = this;
    let best = null,
      d = 3.4;
    for (const { d: t } of g.grove.around(x, z, 6)) {
      const e = hypot(t.x - x, t.z - z);
      if (e < d) [best, d] = [t, e];
    }
    return best;
  }
  // How long it will hold, in days of pulling, and what to say of it.
  knot(t) {
    const { g } = this,
      n = this.book.knots ?? 0,
      thick = g.craft.felling?.thick?.(t) ?? 0.25,
      branch = 0.35 + 9 * clamp(thick - 0.06, 0, 0.7), // a sapling, or an oak
      k = n < 2 ? HOLD.slip : n < 7 ? HOLD.hitch : HOLD.sound;
    return { hold: min(k * 1.2, branch), poor: k <= HOLD.slip, thin: branch < k };
  }
  hands(st) {
    const { sim, g } = this;
    this.beside = null;
    if (!sim || g.flight.on || g.inside()) return [];
    if (this.on) return this.on.bucks ? [] : [{ d: 0.05, label: 'Get down', act: () => this.#down() }];
    if (this.tug) return [];
    if (this.led) {
      const { h, b } = this.led,
        pen = this.#paddock(st.x, st.z, 8),
        t = this.#post(b.x, b.z);
      this.beside = this.led;
      if (pen && !sim.l.some(o => o !== h && o.home?.[2] === 'you' && hypot(o.home[0] - pen.x, o.home[1] - pen.z) < 2)) return [{ d: 0.6, label: `Let ${h.name} into the paddock`, act: () => this.#shuts(pen) }]; // prettier-ignore
      const home = this.#returns(h, st);
      if (home) return [{ d: 0.5, label: `Give the horse back`, act: home }];
      if (h.broke >= 0.35 && D(b, st) < 3.4) return [{ d: 1.2, label: `Get on ${h.name}`, act: () => this.#up(h, b) }, ...(t ? [{ d: 1.5, label: 'Tie it to the tree', act: () => this.#ties(t) }] : [])]; // prettier-ignore
      if (t) return [{ d: 1.2, label: 'Tie it to the tree', act: () => this.#ties(t) }];
      return D(b, st) < 3 ? [{ d: 2, label: `See to ${h.name}`, act: () => this.#page(h, b) }] : [];
    }
    const l = [];
    for (const { body: b } of this.shown) {
      const { h } = b,
        d = D(b, st);
      if (d > 3.6 || !h || b.rider) continue;
      const tag = (label, act) => l.push({ d: 0.4 * d, label, act });
      if (h.state === 'kept' && h.home?.[2] === 'you') {
        this.beside = { h, b };
        if (h.broke >= 0.35) tag(`Get on ${h.name}`, () => this.#up(h, b));
        else tag(`See to ${h.name}`, () => this.#page(h, b));
      } else if (h.state === 'kept') tag('Look at the horse', () => this.#looks(h, b));
      else if (h.state === 'tied') {
        this.beside = { h, b };
        tag(h.owner === 'you' ? `Untie ${h.name}` : 'Look at the horse', () => (h.owner === 'you' ? this.#unties(h, b) : this.#page(h, b))); // prettier-ignore
      } else if (b.runs > this.t) continue;
      else if (h.owner === 'you') tag(`Take ${h.name}’s rope`, () => this.#ropes(h, b));
      else if (h.saddle > 0 || h.broke) {
        this.beside = { h, b };
        if (h.bags && !h.bags.seen) tag('Look in the bags', () => this.#bags(h, b));
        else tag('Take the reins', () => this.#ropes(h, b));
      } else if (sim.age(h) < 1) continue;
      else if (h.trust < 0.1) tag('Hold out your hand', () => this.#offers(h, b));
      else tag('Put the rope round its neck', () => this.#ropes(h, b));
    }
    for (const f of sim.fallen) {
      const d = D(f, st);
      if (!f.found && d < 2.6) l.push({ d, label: 'See who it is', act: () => this.#sees(f) });
    }
    return l;
  }
  // Grass on an open hand, and an arm that does not move.
  #offers(h, b) {
    if (b.fear > 0.6) {
      b.fear += 0.3;
      return this.#say('Its head goes up. Not yet.', 3);
    }
    h.trust = 0.12;
    b.fear = 0;
    b.doing = null;
    this.#cries('snort', b);
    this.g.one.play?.('reach', { arms: true });
    this.#say('It blows on your hand, and takes the grass, and does not go away.', 5);
  }
  #shuts(pen) {
    const { h, b } = this.led;
    this.led = null;
    this.sim.shuts(h, pen.x, pen.z);
    Object.assign(b, { x: pen.x, z: pen.z });
    this.g.sound.thud?.(0.4);
    this.g.roads.trade.note?.('horse penned', h, { by: 'you', name: h.name, w: 0 });
    this.#once('penned', `${h.name} goes round twice and stops in the furthest corner. Water and hay every day, and somebody who stands there and wants nothing: that is all it takes, and some days.`, 10); // prettier-ignore
  }
  #ties(t) {
    const { h, b } = this.led,
      { hold, poor, thin } = this.knot(t);
    this.led = null;
    this.sim.ties(h, hold, t.x, t.z);
    this.book.knots = (this.book.knots ?? 0) + 1;
    b.doing = null;
    this.#say(thin ? 'It is tied. It is not much of a tree.' : poor ? 'It is tied, more or less. You have not done this often.' : 'It is tied, and well.', 5); // prettier-ignore
  }
  #unties(h, b) {
    this.sim.leads(h);
    this.led = { h, b, balk: 0 };
    h.trust = clamp(h.trust - (h.dry > 1.5 ? 0.12 : 0));
    if (wants(h)) this.#say(wants(h), 4);
  }
  // What it lacks and what it gets, on one page, for a horse that is one's own or could be.
  #page(h, b) {
    const { g, sim } = this,
      { st } = g,
      { bag } = st,
      day = floor(g.date() * 2),
      yours = h.owner === 'you' || h.by === 'you';
    const page = () => {
      const kept = h.state === 'kept',
        r = [],
        add = (label, f) => r.push([label, f]);
      if (kept) {
        if (!(h.hay > 1.5))
          add('Pull grass for it, an armful', () => {
            // prettier-ignore
            h.hay = (h.hay ?? 0) + 2;
            st.T += 0.015;
            h.trust = clamp(h.trust + (h.fed === floor(g.date()) ? 0 : 0.02));
            h.fed = floor(g.date());
            return 'It waits until you are at the rails again, and then it eats as if it had been about to anyway.';
          });
        if (!(h.water > 1.5))
          add('Fill the trough', () => {
            // prettier-ignore
            h.water = 2.5;
            st.T += 0.012;
            h.trust = clamp(h.trust + (h.watered === floor(g.date()) ? 0 : 0.02));
            h.watered = floor(g.date());
            return 'Four walks with a bucket. It drinks as long as you do not look.';
          });
      } else {
        const w = water(b.x, b.z) > sample(b.x, b.z) || this.#wet(b);
        if (h.dry > 0.5 && w) add('Let it drink', () => ((h.dry = 0), 'It drinks for a long time, and the water runs out of the corners of its mouth.')); // prettier-ignore
        if (h.empty > 0.5) add('Let it graze', () => ((h.empty = 0), (st.T += 0.03), 'You stand there with the rope and look at the hills. It takes its time.')); // prettier-ignore
      }
      if (h.stroked !== day && (yours || h.trust > 0.1))
        add('Stroke its neck', () => {
          // prettier-ignore
          h.stroked = day;
          if (h.trust < 0.15) return ((b.fear = 0.5), 'It moves away just as far as your arm is long.');
          h.trust = clamp(h.trust + 0.03);
          return h.trust < 0.4
            ? 'Its skin shivers under your hand, as if you were a fly. Then it does not.'
            : 'It leans on you. That is meant kindly.';
        });
      if (bag.food > 0 && h.treat !== floor(g.date()))
        add('Give it something of your own food', () => {
          // prettier-ignore
          bag.food--;
          h.treat = floor(g.date());
          h.trust = clamp(h.trust + 0.03);
          return 'It is gone before you have opened your hand, and then it looks for the other one.';
        });
      if (yours && h.trust > SITS && !(h.saddle > 0) && this.book.saddles > 0) add('Put the saddle on', () => ((this.book.saddles--), (h.saddle = 1), 'It blows itself up while you pull the girth, and lets the air out when you have finished. You pull again.')); // prettier-ignore
      if (yours && h.saddle > 0) add('Take the saddle off', () => ((h.saddle = undefined), (this.book.saddles = (this.book.saddles ?? 0) + 1), 'There is a dark patch on its back in the shape of it. It shakes itself from one end to the other.')); // prettier-ignore
      if (yours && !(h.saddle > 0) && !(this.book.saddles > 0)) {
        const hides = g.skins?.l.filter(s => s.dry && ['deer', 'boar', 'cow', 'ox', 'ibex', 'gazelle', 'horse'].includes(s.kind)) ?? []; // prettier-ignore
        if (hides.length > 1 && bag.wood > 0)
          add('Make a saddle: two dried hides and some wood', () => {
            // prettier-ignore
            for (const s of hides.slice(0, 2)) g.skins.l.splice(g.skins.l.indexOf(s), 1);
            bag.wood--;
            st.T += 0.2;
            this.book.saddles = 1;
            return 'It takes the whole afternoon, and it is not beautiful. It has a front and a back.';
          });
      }
      if (yours && h.trust > SITS) add(h.broke < 0.35 ? 'Get on its back' : 'Get on', () => (g.shell.play(), this.#up(h, b), '')); // prettier-ignore
      if (yours && g.breeding) add('Look it over', () => (g.breeding.look(g.breeding.horse(h)), ''));
      if (h.bags) add('Look in the bags', () => this.#opens(h));
      if (kept || h.state === 'tied') add('Lead it out', () => (this.#leadOut(h, b), g.shell.play(), ''));
      else if (yours) add('Let it go', () => (this.#frees(h, b), g.shell.play(), ''));
      const years = sim.age(h),
        what = `${years < 3 ? 'A young' : years > 16 ? 'An old' : 'A'} ${h.mare ? 'mare' : 'stallion'}${h.wild ? ', born wild' : ''}.`;
      return {
        name: h.name ?? 'The horse',
        text: [
          [what, mood(h), wants(h)].filter(Boolean).join(' '),
          h.state === 'kept' ? `There is hay for ${days(h.hay)} and water for ${days(h.water)}.` : '',
          h.broke < 0.02 ? (h.trust > SITS ? 'Nobody has ever sat on it. It might let you try.' : '') : h.broke < 0.35 ? 'It has not made up its mind about being sat on.' : h.war > 0.5 ? 'It has stood in worse than this.' : '', // prettier-ignore
        ].filter(Boolean),
        replies: r,
      };
    };
    g.errands.talk(page);
  }
  #wet(b) {
    for (let k = 0; k < 8; k++) {
      const x = b.x + 5 * cos(k * 0.785),
        z = b.z + 5 * sin(k * 0.785);
      if (water(x, z) > sample(x, z)) return true;
    }
    return false;
  }
  #leadOut(h, b) {
    this.sim.leads(h);
    if (h.owner !== 'you') this.sim.catches(h);
    this.led = { h, b, balk: 0 };
  }
  #frees(h, b) {
    this.led = null;
    this.sim.drops(h, false);
    b.fear = 0;
    this.#say(
      h.trust > 0.6
        ? `${h.name} stays where it is and eats.`
        : `${h.name} waits, to see whether you mean it.`,
      4,
    );
  }

  // ---------------------------------------------------------------- a saddle with nobody in it
  #looks(h) {
    const { trade } = this.sim,
      who = trade.residents.person(h.owner)?.name;
    this.#say(
      who
        ? `${h.name ?? 'It'} belongs to ${who}. It looks at you, and then over you.`
        : 'It belongs to somebody here.',
      5,
    );
  }
  #opens(h) {
    const { trade } = this.sim,
      { bag } = this.g.st,
      { coin = 0, food = 0 } = h.bags,
      n = floor(coin),
      from = trade.node[h.home?.[2]]?.name;
    h.bags = undefined;
    bag.coin += n;
    bag.food += food;
    trade.note('looked in the bags', h, { by: 'you', to: h.owner, name: h.name, of: h.of?.name, n, w: 0 });
    const l = [n && `${n} coin in a sock`, food && 'bread, wrapped in a cloth'].filter(Boolean);
    return `${l.length ? `There is ${l.join(' and ')}.` : 'There is nothing in them but crumbs and a spare strap.'} ${h.of?.name ? `Inside the flap somebody has written ${h.of.name}${from ? `, of ${from}` : ''}.` : ''}`; // prettier-ignore
  }
  #bags(h, b) {
    const { g, sim } = this,
      from = sim.trade.node[h.home?.[2]]?.name,
      dried = h.of?.dead && sim.trade.day - h.of.day < 6;
    g.errands.talk(() => ({
      name: 'A horse with a saddle, and nobody in it',
      text: [
        `${h.name ? 'There is a name cut into the leather: ' + h.name + '.' : ''} The reins hang down, and it has stepped on them.${h.saddle < 0.4 ? ' The girth is nearly through.' : ''}${dried ? ' There is something dried on the saddle, and it is not mud.' : ''}`, // prettier-ignore
        h.of?.name
          ? `It keeps looking the same way, ${way(h, h.of)}. The ground is soft enough for tracks.`
          : '',
      ].filter(Boolean),
      replies: [
        ...(h.bags ? [['Look in the bags', () => this.#opens(h)]] : []),
        ['Take the reins', () => (g.shell.play(), this.#ropes(h, b), '')],
      ],
    }));
    if (h.bags) h.bags.seen = true;
  }
  // Home with it, where they know it: there may be thanks, or nobody left to say it.
  #returns(h, st) {
    const n = this.sim.trade.node[h.home?.[2]],
      f = this.sim.fallen.find(f => f.horse === h.id);
    if (!n || h.owner === 'you' || hypot(n.x - st.x, n.z - st.z) > (n.kind === 'city' ? 330 : 70))
      return null;
    return () => {
      const { trade } = this.sim,
        { bag } = st,
        pay = min(6 + floor(8 * h.broke), floor(trade.purses.of(n.id) * 0.2));
      this.led = null;
      Object.assign(h, { state: 'kept', by: undefined, of: undefined, track: undefined, dry: 0, empty: 0 });
      trade.purses.take(n.id, pay);
      bag.coin += pay;
      trade.note('horse brought back', n, { by: 'you', to: n.id, name: h.name, of: f?.name, w: 1 });
      this.#say(f && !f.found ? `They know the horse. Then they look behind it. Somebody puts ${pay} coin into your hand without counting, and asks where you found it.` : `They know the horse. ${pay} coin, and more thanks than that.`, 8); // prettier-ignore
      if (f && !f.found) f.sought = { day: trade.day + 0.5, e: undefined, fresh: true, node: n.id };
    };
  }
  #sees(f) {
    const { sim, g } = this,
      { trade } = sim,
      from = trade.node[f.from]?.name,
      h = sim.get(f.horse);
    sim.found(f, 'you');
    g.errands.talk(() => ({
      name: f.name,
      text: [
        f.by ? `It was not the fall. Whoever did it has been through the pockets, and had no use for the boots.` : 'One foot is still turned the way it was in the stirrup. There is a stone, and it is dark on one side.', // prettier-ignore
        `${f.name}${from ? `, of ${from}` : ''}. ${h ? `The horse was called ${h.name}.` : ''} It has been ${days(trade.day - f.day)}.`,
        f.blamed ? 'Somebody has been held for this who was never here.' : '',
      ].filter(Boolean),
      replies: [['Close their eyes, and tell somebody on the road', () => (g.shell.play(), '')]],
    }));
  }
  // Who lies there, for wayfarers.js: they are dressed like anybody on the road.
  lying(show) {
    const { sim } = this,
      { st } = this.g;
    if (!sim) return;
    for (const f of sim.fallen) if (D(f, st) < 160 && !(f.found && sim.trade.day - f.found > 0.2)) show(f);
  }
  // Hoof prints from where it began to where it is now, near whoever walks there.
  #tracks(day) {
    const { st } = this.g,
      l = [];
    let nearest = null;
    for (const h of this.sim.l) {
      const T = h.track;
      if (!T || h.state === 'herd') continue;
      const pts = h.of ? [[h.of.x, h.of.z, h.of.day], ...T, [h.x, h.z, day]] : [...T, [h.x, h.z, day]];
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1],
          [bx, bz, d] = pts[i],
          L = hypot(bx - ax, bz - az),
          k = 1.5 * (1 - (day - d) / 6);
        if (k <= 0 || L < 1) continue;
        const u = clamp(((st.x - ax) * (bx - ax) + (st.z - az) * (bz - az)) / (L * L)),
          off = hypot(ax + (bx - ax) * u - st.x, az + (bz - az) * u - st.z);
        if (off > 45) continue;
        const yaw = atan2(-(bx - ax), -(bz - az)),
          from = max(0, u * L - 45),
          to = min(L, u * L + 45);
        if (!nearest || off < nearest.off) nearest = { h, off };
        for (let s = Math.ceil(from / 0.8); s * 0.8 < to && l.length < 250; s++) {
          const m = s * 0.8,
            w = 1.3 * sin(m * 0.11 + i) + 0.5 * sin(m * 0.37), // nobody walks a line, and a horse with an empty saddle least
            side = s % 2 ? 1 : -1,
            x = ax + ((bx - ax) * m) / L + cos(yaw) * (w + side * 0.16),
            z = az + ((bz - az) * m) / L - sin(yaw) * (w + side * 0.16),
            y = sample(x, z);
          if (out.rock > 0.35 || water(x, z) > y) continue;
          l.push({ x, y, z, yaw: yaw - 0.14 * cos(m * 0.11 + i), side, k });
        }
      }
    }
    this.prints.show(l);
    if (nearest?.off < 6 && nearest.h.saddle > 0 && nearest.h.of?.name && D(nearest.h, st) > 25 && !this.#told(nearest.h, 'tracks')) this.#say('The tracks of one horse, shod, and nobody walking beside it. The reins have dragged.', 6); // prettier-ignore
  }
  // What comes to the traveller of their own horse.
  #news(day) {
    const { ledger } = this.g;
    for (const e of ledger.deeds({ to: 'you', since: floor(day) }, 6)) {
      if (e.kind !== 'over the fence' && e.kind !== 'horse died' && e.kind !== 'empty saddle') continue;
      if ((this.heard ??= new Set()).has(e.id)) continue;
      this.heard.add(e.id);
      if (hypot(e.x - this.g.st.x, e.z - this.g.st.z) > TRAIL) continue;
      this.#say({ 'over the fence': `${e.name} has gone over the rails. Nobody had filled the trough.`, 'horse died': `${e.name} is dead.`, 'empty saddle': `${e.name} has come home by itself.` }[e.kind], 7); // prettier-ignore
    }
  }
}
const days = n => (!(n > 0.05) ? 'no time at all' : n < 0.8 ? 'less than a day' : n < 1.6 ? 'a day' : `${Math.round(n)} days`),
  way = (a, b) => ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'][((Math.round(atan2(a.x - b.x, a.z - b.z) / 0.7854) % 8) + 8) % 8]; // prettier-ignore
