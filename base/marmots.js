// Marmots: a family round its burrows on a mountain meadow. One stands upright and keeps watch while the others eat; when somebody comes it whistles, and there
// are none. After a while one looks out, and then the rest. By day only, fewer in the heat of noon, and asleep under the ground from autumn to spring.
//   const m = new Marmots(stage, uniforms, { h(x, z), date(), year, holes(x, z, r), threats(), fewer(id), lost(id) }, { say(what, b) });
//   holes gives [{ id, x, y, z, yaw, warren }] as habitats do; threats [{ x, z, speed }] whatever else they fear; every frame m.update(dt, who, speed).
// hunt, marks(), struck() and dead as in drinkers.js.
import { Bodies } from './bodies.js';
import { hash } from './random.js';
import { own } from './herds.js';

const { hypot, sin, cos, atan2, abs, min, max, floor, exp } = Math,
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  COATS = { marmot: [[0x7d6243, 0x94794f, 0x3c3630, 0x17120e], [0x6a5a48, 0x887352, 0x3a352f, 0x17120e]] }, // prettier-ignore
  SEEN = 150;
// From when to when in the year they are about, and in the day.
export const awake = year => year > 0.05 && year < 0.6;
export const out = part => (part < 0.03 || part > 0.57 ? 0 : part > 0.24 && part < 0.38 ? 0.45 : 1);
// How far off the one on watch notices somebody who goes that fast.
export const sees = speed => (speed > 5 ? 75 : speed > 0.4 ? 48 : 16);

export class Marmots {
  constructor(stage, uniforms, land, { say, bodies } = {}) {
    Object.assign(this, {
      land,
      say,
      families: new Map(),
      shown: [],
      dead: [],
      hunt: false,
      wait: 0,
      time: 0,
    });
    this.bodies = bodies ?? new Bodies(stage, uniforms, COATS, { h: land.h, many: 18 });
  }
  hide() {
    if (!this.shown.length && !this.families.size) return;
    this.families.clear();
    this.bodies.draw((this.shown = []));
  }
  #family(id, holes) {
    const n = max(0, 4 + floor(4 * own(String(id), 2901)) - (this.land.fewer?.(id) ?? 0)),
      year = (this.land.date() % this.land.year) / this.land.year,
      top = holes.reduce((a, b) => (b.y > a.y ? b : a)); // the watch stands where it sees most
    return {
      id,
      holes,
      top,
      hid: 0,
      list: Array.from({ length: n }, (_, i) => {
        const hole = i ? holes[i % holes.length] : top,
          young = i > 2 && i >= n - 3 && year > 0.28;
        return { kind: 'marmot', of: id, i, seed: own(String(id) + i, 2902), coat: i % 2, size: young ? 0.45 + 0.6 * (year - 0.28) : 0.95 + 0.12 * own(String(id) + i, 2903), hole, x: hole.x, y: hole.y, z: hole.z, yaw: hole.yaw ?? 0, v: 0, step: i, low: 0, look: 0, tip: 0, hop: 0, lie: 0, bank: 0, tail: 0, in: 0, wait: 6 * own(String(id) + i, 2904) }; // prettier-ignore
      }),
    };
  }
  update(dt, who, speed) {
    dt = min(dt, 0.1);
    this.time += dt;
    const { land } = this,
      now = land.date(),
      share = awake((now % land.year) / land.year) ? out(now % 1) : 0,
      k = r => 1 - exp(-dt * r),
      shown = [];
    if ((this.wait -= dt) < 0) {
      this.wait = 1.2;
      const all = new Map();
      for (const p of share ? land.holes(who.x, who.z, SEEN) : []) {
        const id = p.warren ?? p.id;
        if (!all.has(id)) all.set(id, []);
        all.get(id).push(p);
      }
      for (const [id, f] of this.families)
        if (!all.has(id) && !(share && far(f.top, who) < SEEN * 1.2)) this.families.delete(id);
      // only once all of it is in reach, so that it has all its holes
      for (const [id, holes] of all)
        if (!this.families.has(id) && holes.every(p => far(p, who) < SEEN - 25)) this.families.set(id, this.#family(id, holes)); // prettier-ignore
    }
    const threats = [{ x: who.x, z: who.z, speed }, ...(land.threats?.() ?? [])];
    for (const f of this.families.values()) {
      const danger = threats.find(t => far(t, f.top) < sees(t.speed ?? 2));
      if (danger) {
        if (!f.hid && f.list.some(b => !b.in)) {
          this.say?.('whistle', f.list[0]);
          this.onAlarm?.(f);
        }
        f.hid = 26;
      } else f.hid = max(0, f.hid - dt);
      for (const b of f.list) {
        // one looks out first, and the others wait for it
        const stays = f.hid > (b.i ? 0 : 9) || (b.i && b.i / f.list.length > share);
        let v = 0,
          to = b.yaw,
          tip = 0,
          low = 0;
        if (b.in) {
          b.in += dt;
          if (stays || b.in < 1 + 5 * b.seed) continue;
          Object.assign(b, { in: 0, x: b.hole.x, z: b.hole.z, y: b.hole.y, yaw: b.hole.yaw ?? 0, goal: null, wait: 2 + 4 * b.seed, v: 0 }); // prettier-ignore
        }
        if (stays) {
          // to the nearest hole that is not behind whoever comes
          b.home ??= f.holes.reduce((a, h) => (far(h, b) - 0.5 * far(h, who) < far(a, b) - 0.5 * far(a, who) ? h : a)); // prettier-ignore
          v = 4.6 * (0.9 + 0.2 * b.seed);
          to = atan2(b.x - b.home.x, b.z - b.home.z);
          if (far(b, b.home) < 0.45) {
            Object.assign(b, { hole: b.home, home: null, in: 0.01, v: 0 });
            continue;
          }
        } else if (!b.i) {
          b.home = null;
          // the watch: upright by its hole, turning now one way and now the other
          tip = 1;
          to = b.yaw;
          if ((b.wait -= dt) < 0) {
            b.wait = 2.5 + 5 * hash(floor(this.time), b.i, 2905);
            b.turn = 6.28 * hash(floor(this.time * 3), b.i, 2906);
          }
          if (b.turn !== undefined) to = b.turn;
        } else {
          b.home = null;
          if (b.goal) {
            const d = far(b, b.goal);
            to = atan2(b.x - b.goal.x, b.z - b.goal.z);
            v = d > 5 ? 1.6 : 0.5;
            low = 0.5;
            if (d < 0.3 || (b.wait -= dt) < 0) b.goal = null;
          } else {
            low = 1;
            if ((b.wait -= dt) < 0) {
              const t = floor(this.time * 7),
                a = 6.28 * hash(t, b.i, 2907),
                r = 3 + 9 * hash(b.i, t, 2908);
              if (hash(t, b.i, 2909) < 0.25 && !b.up) [b.up, b.wait] = [true, 3];
              else {
                b.up = false;
                b.goal = { x: b.hole.x + sin(a) * r, z: b.hole.z + cos(a) * r };
                b.wait = 9;
              }
            }
            if (b.up) [tip, low] = [0.9, 0];
          }
        }
        b.v += (v - b.v) * k(v > 3 ? 8 : 10);
        b.yaw += wrap(to - b.yaw) * k(v > 3 ? 11 : 4);
        b.x -= sin(b.yaw) * b.v * dt;
        b.z -= cos(b.yaw) * b.v * dt;
        b.y = land.h(b.x, b.z);
        b.step += dt * (b.v > 3 ? 14 : b.v * 14);
        b.hop = b.v > 3 ? 0.05 * abs(sin(b.step)) : 0;
        b.tip += (1.2 * tip - b.tip) * k(6);
        b.low += (low - b.low) * k(6);
        shown.push(b);
      }
    }
    for (const b of this.dead) {
      b.gone += dt;
      b.fall = min(1, b.fall + dt * 4);
      b.tip = b.hop = 0;
    }
    this.dead = this.dead.filter(b => b.gone < 600 && far(b, who) < SEEN * 1.5);
    this.shown = shown;
    this.bodies.draw(this.dead.length ? [...this.dead, ...shown] : shown);
  }
  marks(st, r) {
    if (!this.hunt) return [];
    return this.shown
      .filter(b => far(b, st) < r)
      .map(b => ({ of: this, id: b, x: b.x, y: b.y, z: b.z, high: 0.2 * b.size, foe: false, prey: true }));
  }
  struck(st, yaw, reach, hurt, mark) {
    if (!this.hunt) return null;
    let who = null,
      best = reach + 0.4;
    for (const b of this.shown) {
      const d = far(b, st);
      if (mark && mark.id !== b) continue;
      if (d < best && (mark || abs(wrap(atan2(st.x - b.x, st.z - b.z) - yaw)) < 0.95 || d < 0.6)) [best, who] = [d, b]; // prettier-ignore
    }
    if (!who) return null;
    const f = this.families.get(who.of);
    f.hid = 60;
    who.hp = (who.hp ?? 0.15) - hurt;
    if (who.hp > 0) return who;
    f.list = f.list.filter(b => b !== who);
    f.list.forEach((b, i) => (b.i = i));
    Object.assign(who, { fall: 0.01, gone: 0, v: 0, tip: 0, hop: 0, meat: who.size < 0.8 ? 1 : 2 });
    this.dead.push(who);
    this.land.lost?.(who.of);
    return who;
  }
}
export { COATS };
