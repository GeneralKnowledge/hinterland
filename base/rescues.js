// Somebody lying there alive is got out, as it is seen: one helper or two walk to where they can take hold, bend down, lift, drag or carry, one of them perhaps
// with a shield over it, and set them down behind the line. Who fetches whom, and when, is respite.js and battle.js; how it moves is relief.js; this joins them,
// for those with bodies. The same for those whom the rows hand back, one hand after another (passes.js). Far off, battle.js moves them itself.
//   step(dt)   before the people are put on the list; the takes it has in hand have T.shown, and T.looks for each who helps
//   write(dt)  after crowd.show(): the pose of whom they have. It goes over into what they do by themselves afterwards, and never jumps.
import { WEAR } from './crowd.js';
import { PARTS } from './moves.js';
import { Rescue } from './relief.js';
import { Limp, choose } from './haul.js';

const N = PARTS * 8,
  FADE = 1.1, // seconds from hanging in somebody's hands to lying there by themselves
  { hypot, atan2, min, max, exp, sin, cos } = Math,
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Rescues {
  constructor(people, battle) {
    this.people = people;
    this.battle = battle;
    this.of = new Map(); // by whom they fetch
    this.tmp = new Float32Array(N);
  }
  #row(q) {
    return this.people.crowd.known.get(q.id)?.row;
  }
  step(dt) {
    const { battle, of, people } = this;
    for (const m of battle.men) {
      const T = m.takes;
      if (!T?.there || T.shown || T.what !== 'drags' || !T.to || !m.body || !T.q.body || T.q.rolls || of.has(T.q)) continue; // prettier-ignore
      const row = this.#row(T.q);
      if (row === undefined) continue;
      this.of.set(T.q, this.#begins(m, T, row));
    }
    const passes = battle.relief?.passes;
    for (const [q, P] of passes?.of ?? []) {
      const row = q.body && P.m?.body && !of.has(q) ? this.#row(q) : undefined;
      if (row !== undefined) of.set(q, this.#handed(q, P, row));
    }
    for (const [q, r] of of) {
      const { T, m } = r;
      if (r.fade !== undefined) continue;
      if (r.P) {
        this.#hands(q, r, dt, passes);
        continue;
      }
      if (m.takes !== T || q.mode !== 'hurt' || !q.body) {
        this.#lets(q, r);
        continue;
      }
      if (T.with && T.with.helps !== T) {
        // the other one has run, or is down: whoever is left lets go too, and may take hold again alone
        T.with = null;
        T.shown = false;
        this.#lets(q, r);
        continue;
      }
      this.#moves(q, r, dt, people.land.up);
    }
  }
  // Whoever lies there, as laid.js would have them.
  #lies(q, row) {
    const { people } = this,
      side = q.sore?.cut ? [{ what: q.sore.part === 'leg' ? 'leg' : 'arm', side: q.sore.side }] : [];
    return { x: q.x, z: q.z, yaw: q.yaw, how: { id: Math.floor(q.hand * 65000), tall: people.list.find(o => o.id === q.id)?.tall ?? 1, lost: people.wounds.get(q.p)?.lost ?? side }, pose: people.crowd.pose.slice(row * N, row * N + N) }; // prettier-ignore
  }
  // ---- from hand to hand
  #handed(q, P, row) {
    const { people } = this,
      l = this.#lies(q, row),
      { yaw } = P.m.pulls,
      [first] = choose(l, { x: q.x + sin(yaw) * 9, z: q.z + cos(yaw) * 9 }, l.how.id),
      by =
        /leg|arm/.test(first.by) && first.side
          ? { by: first.by, side: first.side, guard: true }
          : { by: 'collar' }; // whatever is nearest to him
    P.shown = true;
    return { P, l, by, on: true, limp: new Limp(l, people.land.up, max(0.1, min(1, q.health * 2))) };
  }
  #hands(q, r, dt, passes) {
    const { P, l, limp } = r,
      { m } = P;
    if (passes.of.get(q) !== P || !q.body || (m && !m.body)) {
      if (m) P.shown = false;
      return this.#lets(q, r);
    }
    const G = m?.pulls;
    if (G) {
      const u = G.u * G.u * (3 - 2 * G.u),
        o = this.people.list.find(o => o.id === m.id),
        // from before him, low, close past his leg to behind him: the arm swings through and the shoulder goes with it
        hand = [G.side * (0.2 + 0.2 * sin(Math.PI * min(1, u * 1.4) * 0.5)), 0.52 - 0.06 * sin(Math.PI * u), -0.62 + 0.92 * u]; // prettier-ignore
      G.look ??= { drags: { ...r.by } };
      G.look.drags.hand = hand;
      G.held = (G.held ?? 0) + dt;
      P.ready = limp.ready && G.held > 0.65;
      limp.step(dt, [Object.assign((G.as ??= {}), { id: Math.floor(m.hand * 65000), x: m.x, z: m.z, y: this.people.land.up(m.x, m.z), yaw: m.yaw, tall: o?.tall ?? 1, drags: G.look.drags })]); // prettier-ignore
    } else limp.step(dt, []);
    q.x = l.x;
    q.z = l.z;
    q.yaw = l.yaw;
  }
  #begins(m, T, row) {
    const { people, battle } = this,
      { q } = T,
      tall = k => people.list.find(o => o.id === k.id)?.tall ?? 1,
      two = [m, T.with].filter(k => k?.body && hypot(k.x - q.x, k.z - q.z) < 4),
      l = this.#lies(q, row),
      who = two.map(k => ({ id: Math.floor(k.hand * 65000), x: k.x, z: k.z, yaw: k.yaw, tall: tall(k), board: k.wear & (WEAR.shield | WEAR.tall) })); // prettier-ignore
    let foe = null,
      least = 25;
    for (const k of battle.men) {
      const d = k.side !== m.side && k.mode === 'fight' && !k.aid ? hypot(k.x - q.x, k.z - q.z) : 99;
      if (d < least) ((least = d), (foe = k));
    }
    T.shown = true;
    T.t = 0;
    return { T, m, two, who, l, R: new Rescue(l, who, people.land.up, { home: T.to, foe, life: max(0.1, min(1, q.health * 2)) }) }; // prettier-ignore
  }
  #moves(q, r, dt) {
    const { T, R, who, two, l } = r;
    if (!r.on) {
      // first to where each of them has to stand
      let ready = true;
      who.forEach((o, i) => {
        const p = R.places[i],
          x = p.x - o.x,
          z = p.z - o.z,
          d = hypot(x, z),
          k = d ? min(1, (1.5 * dt) / d) : 0;
        o.x += x * k;
        o.z += z * k;
        o.yaw += wrap((d > 0.5 ? atan2(-x, -z) : p.yaw) - o.yaw) * (1 - exp(-dt * 7));
        if (d > 0.04 || Math.abs(wrap(p.yaw - o.yaw)) > 0.2) ready = false;
      });
      r.on = ready;
      T.looks = null;
    } else {
      r.t = (r.t ?? 0) + dt;
      const near = hypot(T.to.x - l.x, T.to.z - l.z) < 1.5 + 2 * T.q.hand || r.t > 45;
      if (near && !r.low) ((r.low = r.t), R.lower());
      T.looks = R.step(dt, r.low ? null : this.battle.relief.round(r.m.side, l.x, l.z, T.to));
      q.x = l.x;
      q.z = l.z;
      q.yaw = l.yaw;
      if (r.low && (R.low || r.t - r.low > 2.5)) T.done = true;
    }
    who.forEach((o, i) => Object.assign(two[i], { x: o.x, z: o.z, yaw: o.yaw, vx: 0, vz: 0 }));
  }
  #lets(q, r) {
    if (r.T) r.T.looks = null;
    if (!r.on) return void this.of.delete(q);
    (r.R ?? { lets: () => r.limp.rest() }).lets();
    q.lies = 'back';
    q.x = r.l.x;
    q.z = r.l.z;
    q.yaw = r.l.yaw;
    r.fade = 0;
  }
  write(dt) {
    const { crowd } = this.people;
    for (const [q, r] of this.of) {
      if (!r.on) continue;
      const row = this.#row(q);
      if (row === undefined) {
        if (r.fade !== undefined) this.of.delete(q);
        continue;
      }
      const at = row * N;
      if (r.fade === undefined) (r.R ?? r.limp).write(crowd.pose, at);
      else {
        r.fade += dt / FADE;
        if (r.fade >= 1) {
          this.of.delete(q);
          continue;
        }
        const u = r.fade * r.fade * (3 - 2 * r.fade),
          out = crowd.pose,
          was = r.l.pose;
        for (let p = 0; p < N; p += 8) {
          let dot = 0;
          for (let k = 0; k < 4; k++) dot += was[p + k] * out[at + p + k];
          const s = dot < 0 ? -1 : 1;
          let len = 0;
          for (let k = 0; k < 8; k++) out[at + p + k] = out[at + p + k] * u + was[p + k] * s * (1 - u);
          for (let k = 0; k < 4; k++) len += out[at + p + k] ** 2;
          len = 1 / Math.sqrt(len || 1);
          for (let k = 0; k < 8; k++) out[at + p + k] *= len;
        }
      }
      crowd.poses.needsUpdate = true;
    }
  }
}
