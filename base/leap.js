// How a champion goes at somebody who has spears to throw and is waiting for it: at a run, the shield up and the sword still at the hip. A spear in the shield is a
// spear on the arm, so the shield is let go of at once. The next one they see leave the hand, and the head is not there when it comes. And from three or four metres
// off, at the moment the other one stands open, they leave the ground, draw on the way up, and come down past a shoulder with the point in the neck.
// Nothing of it is arranged. Where a spear goes is known only to the spear; it meets a shield, a face or nothing (solid.js), and so does the sword. Skill says how soon
// they see something and how near they are with what they do about it. Whoever is not open when they get there is fought in the ordinary way, and so is
// whoever is still standing afterwards.
// For those of People.fray with `champion: true` (brawl.js asks step() for them); everybody else knows nothing of it.
//   f.sheathed   what they have at the hip and not in the hand
//   f.flung      the last spear that was thrown at them: { kind, x, y, z, vx, vy, vz, t, err }, as brawl.js lets it go
//   f.leap       { t, ... } while they are in the air and as they come down
import { GEAR, WEAR } from './crowd.js';
import { swing, own } from './swing.js';
import { longOf } from './acting.js';
import { flies } from './flight.js';

const { min, max, hypot, atan2, sin, cos, abs } = Math,
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  clamp = (v, a, b) => max(a, min(b, v)),
  between = (a, b) => a + (b - a) * Math.random();
const RUN = 5.3, // metres a second, with a shield
  AIR = 0.66, // seconds off the ground
  MEETS = 0.5, // and after how many of them the point is there
  NEAR = 1.12, // how far apart the two are then
  G = 9.8;
export const LEAP = { RUN, AIR, MEETS, far: NEAR + RUN * MEETS };

export class Leaps {
  constructor(brawls) {
    this.brawls = brawls;
    this.count = { shed: 0, slipped: 0, leapt: 0, drawn: 0 };
  }
  // As they come: the sword stays where it is until it is needed.
  begins(f) {
    // nobody runs, waits or throws quite the same twice
    f.manner = {
      run: RUN * between(0.93, 1.07),
      first: between(18, 24),
      last: between(9, 11),
      side: between(0.5, 0.64),
    };
    if (f.gear === GEAR.sword && !(f.darts > 0)) [f.sheathed, f.gear] = [f.gear, GEAR.none];
  }
  // One step of it: how fast they want to go, [x, z], or null where it is a fight like any other.
  step(o, f, foe, D, at, dt) {
    f.saw = { x: foe.x, z: foe.z, mode: 'down' }; // where they were last
    if (f.leap) return this.#flies(o, f, foe, at, dt);
    // whoever has just thrown the last one has to get at their sword first
    if (f.fetch > 0 && !(f.stun > 0)) {
      f.fetch -= dt;
      o.gear = f.gear;
      if (f.hop > 0) return [f.hx * 3.6, f.hz * 3.6];
      f.yaw += clamp(wrap(atan2(f.x - foe.x, f.z - foe.z) - f.yaw), -6 * dt, 6 * dt);
      return [0, 0];
    }
    if (foe.p?.dead || foe.mode === 'down') return this.#done(o, f, foe, dt);
    if (f.darts > 0 || f.hurl || f.foe === 'you' || f.stun > 0) return null;
    const s = this.brawls.skill(o),
      to = atan2(f.x - foe.x, f.z - foe.z),
      ux = (foe.x - f.x) / (D || 1),
      uz = (foe.z - f.z) / (D || 1);
    if (!f.sheathed && !(D > 3.2 && !f.leapt)) return null;
    f.yaw += clamp(wrap(to - f.yaw), -7 * dt, 7 * dt);
    if (f.sheathed) o.gear = f.sheathed;
    const spear = this.#spear(o, f, foe, s, dt);
    // is there a way in?
    const open = foe.hurl?.gone || foe.fetch > 0 || foe.open > 0.05 || foe.stun > 0 || foe.lands > 0 || (!foe.ward && s > this.#skill(foe, at) + 0.3); // prettier-ignore
    if (
      D < LEAP.far &&
      D > LEAP.far - 1 &&
      !spear.busy &&
      !(f.lame || f.kneel) &&
      abs(wrap(to - f.yaw)) < 0.3
    ) {
      if (open && s > 0.6) return this.#leaps(o, f, foe, at, s);
    }
    if (D < LEAP.far - 0.9) return this.#draws(f);
    if (this.brawls.shielded(o, f)) f.hold = 0.3;
    else f.ward = null;
    const v = (f.lame ? 1.2 : f.manner.run) * (1 - 0.8 * (f.load ?? 0)) * min(1, 0.35 + f.t * 0.9);
    return [ux * v + -uz * spear.side, uz * v + ux * spear.side];
  }
  #skill(foe, at) {
    const q = [...at.values()].find(o => o.p === foe.p);
    return q ? this.brawls.skill(q) : 0.5;
  }
  #draws(f) {
    if (f.sheathed) {
      f.gear = f.sheathed;
      f.sheathed = f.ward = null;
      f.next = max(f.next, 0.4);
      this.count.drawn++;
    }
    return null;
  }
  // What they do about the spear that is about to come, or on its way. side: how fast to their right.
  #spear(o, f, foe, s, dt) {
    const F = f.flung,
      board = this.brawls.shielded(o, f);
    if (f.slip && (f.slip.t += dt) < longOf('slips'))
      o.plays = { name: 'slips', mirror: f.slip.mirror, t: f.slip.t };
    else f.slip = null;
    if (F) F.t += dt;
    if (!F || F.past) {
      if (board) f.ward = { shield: true, both: false, side: 0, high: 0.15 };
      return { side: 0, busy: !!foe.hurl && !foe.hurl.gone };
    }
    // where it will go through them, as they see it, and in how long: the eye goes on with the way it has come so far
    flies(F, dt, null);
    const P = { ...F },
      H = 0.02,
      vx = f.vx ?? 0,
      vz = f.vz ?? 0,
      on = t => own([P.x, P.y, P.z], { x: f.x + vx * t, y: o.y, z: f.z + vz * t, tall: o.tall }, f.yaw),
      // whoever runs leans into it: in front of that, and not inside it
      chest = board && this.brawls.people.crowd.solid(o.id)?.caps.find(c => c.part === 'chest'),
      ahead = chest
        ? min(-0.42, own(chest.b, { x: f.x, y: o.y, z: f.z, tall: o.tall }, f.yaw)[2] - 0.31)
        : -0.42,
      plane = board ? ahead : 0;
    let eta = 0,
      at = on(0);
    if (at[2] > plane) {
      F.past = true;
      return { side: 0, busy: false };
    }
    while (at[2] < plane && eta < 2) {
      flies(P, H, null);
      eta += H;
      at = on(eta);
    }
    at = at.map((v, i) => v + F.err[i]);
    if (board) {
      // the flat of it into its way
      const c = cos(f.yaw),
        n = sin(f.yaw),
        V = hypot(P.vx, P.vy, P.vz),
        [X, Y, Z] = [P.vx / V, P.vy / V, P.vz / V];
      f.ward = { shield: true, both: false, side: 0, high: 0.15, stops: { at: [clamp(at[0], -0.35, 0.3), clamp(at[1], 0.75, 1.6), ahead], way: [1, 0, 0], comes: [c * X - n * Z, Y, n * X + c * Z] } }; // prettier-ignore
      return { side: 0, busy: eta < 0.3 };
    }
    // no shield any more. Would it meet them at all?
    if (abs(at[0]) > 0.34 || at[1] > 1.95) return { side: 0, busy: false };
    if (F.t < 0.13 + 0.25 * (1 - s)) return { side: 0, busy: true }; // they have yet to see where it goes
    const high = at[1] > 1.38,
      way = at[0] > 0 ? -1 : 1; // whichever is the shorter
    if (!f.slip && eta < (high ? 0.24 : 0.3)) {
      f.slip = { t: 0, mirror: way < 0 };
      this.count.slipped++;
    }
    // and for what comes at the body a step has to help
    return { side: high ? 0 : way * 2.4 * (eta < 0.36), busy: true };
  }
  // Off the ground. Past the side on which the other one holds nothing up.
  #leaps(o, f, foe, at, s) {
    const q = at.get(f.foe),
      ux = foe.x - f.x,
      uz = foe.z - f.z,
      D = hypot(ux, uz) || 1,
      board = !!(max(0, q?.wear ?? 0) & (WEAR.shield | WEAR.tall)),
      side = board ? -1 : 1, // 1: with them on the right, where the sword is
      // to a spot beside them, and on
      tx = foe.x + (uz / D) * f.manner.side * side,
      tz = foe.z - (ux / D) * f.manner.side * side,
      far = hypot(tx - f.x, tz - f.z) || 1,
      v = clamp((D - NEAR) / MEETS, 4.2, 6.4),
      lands = MEETS - 0.1,
      tall = q?.tall ?? 1,
      spot = [0, 1.5 * tall, 0],
      me = { x: f.x, y: o.y, z: f.z, tall: o.tall },
      S = swing({ at: own([foe.x, (q?.y ?? o.y) + spot[1], foe.z], me, f.yaw), thrust: true, long: 0.93, keeps: false, hard: 0.9, lands }); // prettier-ignore
    f.leap = {
      t: 0,
      err: errs(s).map(v => v * 0.5),
      side,
      x: (tx - f.x) / far,
      z: (tz - f.z) / far,
      v,
      S,
      spot,
      of: f.foe,
      s,
    };
    f.leapt = f.t;
    f.ward = f.blow = f.slip = null;
    f.lift = 0.001;
    f.sinks = (-G * AIR) / 2;
    // whoever is very good, and has got their breath back from the throw, is not there any more when it comes
    if (q) this.brawls.warn(q, MEETS, f.x, f.z, 1.5, -side, 0.2 + 0.3 * s, false, { swing: S, from: () => f.leap?.me ?? me, yaw: () => f.leap?.yaw ?? f.yaw }, 1); // prettier-ignore
    this.count.leapt++;
    return this.#flies(o, f, foe, at, 0);
  }
  #flies(o, f, foe, at, dt) {
    const L = f.leap,
      { brawls } = this;
    L.t += dt;
    if (f.stun > 0 && L.t < MEETS) return ((f.leap = null), null); // something has met them up there
    const up = L.t < AIR,
      gone = foe.p?.dead || foe.mode === 'down' || L.met;
    f.back = 0;
    o.hurry = true;
    if (f.sheathed) [f.gear, f.sheathed] = [f.sheathed, null];
    o.gear = f.gear;
    o.plays = up ? { name: 'leaps', t: L.t } : { name: 'alights', t: L.t - AIR };
    // the eyes stay on them until it is done, and then go where the feet go
    const to = gone ? atan2(-L.x, -L.z) : atan2(f.x - foe.x, f.z - foe.z);
    f.yaw += clamp(wrap(to - f.yaw), -(gone ? 5 : 7) * dt, (gone ? 5 : 7) * dt);
    if (!f.blow && !L.struck && L.t > 0.1 - 1e-6) {
      L.struck = true;
      f.meant = { swing: L.S, spot: L.spot, part: 'neck', name: 'leaps' };
      f.aim = ['neck', L.S.at[1]];
      f.weak = 1;
      f.name = null;
      f.cut = true;
      f.lands = L.S.lands;
      f.blow = { swing: L.S, lands: L.S.lands };
    } else if (f.lands > 0) {
      this.#aims(o, f, foe, at);
      brawls.swings(
        o,
        f,
        foe,
        at,
        { D: hypot(foe.x - f.x, foe.z - f.z), A: brawls.arms(f.gear), off: 0 },
        dt,
      );
      if (!(f.lands > 0)) L.met = true;
    }
    if (!f.leap) return [0, 0];
    const k = up ? 1 : max(0, 1 - (L.t - AIR) / 0.75);
    if (!up && k <= 0) {
      f.leap = null;
      f.next = max(f.next, 0.5);
    }
    // in the air nobody changes their way
    f.vx = L.x * L.v * k * (up ? 1 : 0.8);
    f.vz = L.z * L.v * k * (up ? 1 : 0.8);
    return [f.vx, f.vz];
  }
  // To where the neck will be, from where they will be themselves when the point gets there. Nothing of that can be changed in the last moment.
  #aims(o, f, foe, at) {
    const L = f.leap,
      left = MEETS - L.t;
    if (left < 0.07 || L.s < 0.3) return;
    const q = at.get(f.foe),
      neck = q && this.brawls.people.crowd.solid(f.foe)?.caps.find(c => c.part === 'neck'),
      to = neck ? [0, 1, 2].map(i => (neck.a[i] + neck.b[i]) / 2) : [foe.x, (q?.y ?? o.y) + L.spot[1], foe.z],
      x = f.x + L.x * L.v * left,
      z = f.z + L.z * L.v * left,
      up = (G * MEETS * (AIR - MEETS)) / 2,
      yaw = atan2(x - foe.x, z - foe.z);
    L.me = { x, y: o.y - (f.lift ?? 0) + up, z, tall: o.tall };
    L.yaw = yaw;
    L.S.at = own(to, L.me, yaw).map((v, i) => v + L.err[i]);
  }
  // It is over. They walk on a few steps, and turn round to look.
  #done(o, f, foe, dt) {
    const W = (f.walks ??= { t: 0, x: -sin(f.yaw), z: -cos(f.yaw) });
    W.t += dt;
    f.ward = f.blow = f.slip = null;
    f.lands = 0;
    o.gear = f.sheathed ?? f.gear;
    if (W.t < 1.8) return [W.x * 1.1, W.z * 1.1];
    const to = atan2(f.x - foe.x, f.z - foe.z);
    f.yaw += clamp(wrap(to - f.yaw), -1.6 * dt, 1.6 * dt);
    return [0, 0];
  }
  // The same, when nobody has the other one among those who fight any more.
  after(o, f, dt) {
    return f.leap ? this.#flies(o, f, (f.saw ??= { x: f.x, z: f.z, mode: 'down' }), new Map(), dt) : this.#done(o, f, (f.saw ??= { x: f.x, z: f.z }), dt); // prettier-ignore
  }
}
// How far off what was thrown goes from where somebody thinks it goes, who is that good at seeing it.
export const errs = s => [0, 1, 2].map(() => between(-1, 1) * 0.12 * (1 - s));
