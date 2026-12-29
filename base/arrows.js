// Arrows, bolts and throwing spears: on the string, and in the air. One that was well aimed follows whoever it was meant for, so that a moving
// target can be hit at all; anything solid in between stops it. What has hit something is no longer kept here but in stuck.js, where there is one.
//   new Arrows(stage, material, { stops(x, y, z), people, onHit(mark, yaw, hurt) }); shoot(...); every frame update(dt)
import { Vector3, Mesh } from 'base/vendor/three.module.min.js';
import { arrow, dart } from './arms.js';
import { KINDS } from './stuck.js';
const FALL = 9.8,
  MOST = 32, // how many there are before the oldest is used again
  STAYS = 45;
export class Arrows {
  // onSelf(p, q, o): the same for whoever is playing, for arrows that others shoot (cast): null, or { what, at(): where it is from then on }.
  // onTouch(t, o): one has met somebody (People.touch); gives 'stick', 'bounce' or 'gone'. Without people.touch() onHit is asked when one gets there.
  // onBeast(mark, p, way, o): one has got to an animal: 'stick', 'past', or undefined for onHit. onAim(mark): where on it to aim.
  constructor(stage, mat, { stops, people, onHit, onTouch, onSelf, onBeast, onAim }) {
    Object.assign(this, { stage, stops, people, onHit, onTouch, onSelf, onBeast, onAim, next: 0 });
    this.shapes = { shaft: arrow(), bolt: arrow(true), dart: dart() };
    const make = () => {
      const o = { x: 0, y: 0, z: 0, mesh: new Mesh(this.shapes.shaft, mat), left: 0 };
      o.mesh.visible = false;
      o.mesh.frustumCulled = false;
      stage.put(o.mesh, o);
      return o;
    };
    this.list = Array.from({ length: MOST }, make);
    this.ready = make();
    this.y = new Vector3(0, 1, 0);
    this.v = new Vector3();
  }
  get store() {
    return (this.stage.root ?? this.stage).stuck;
  }
  // The one on the string: where its end is and which way it points; at: null for none.
  nock(at, way, bolt) {
    const o = this.ready;
    o.mesh.visible = !!at;
    if (!at) return;
    o.mesh.geometry = this.shapes[bolt ? 'bolt' : 'shaft'];
    o.x = at.x;
    o.y = at.y;
    o.z = at.z;
    o.mesh.quaternion.setFromUnitVectors(this.y, this.v.copy(way).normalize());
  }
  // Whether nothing solid is between two places.
  free(a, b) {
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z),
      n = Math.ceil(d / 0.6);
    for (let i = 1; i < n; i++) {
      const k = i / n;
      if (this.stops(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k)) return false;
    }
    return true;
  }
  // from { x, y, z }, aim { yaw, pitch }. mark: one of marks(), or null. sure: whether it goes where it is meant to. kind: of KINDS in stuck.js. off: [x, y, z], how
  // far beside that.
  shoot(from, { yaw, pitch }, mark, { speed, hurt, kind = 'shaft', sure = true, off: beside = null }) {
    const o = this.list[this.next++ % MOST];
    Object.assign(o, from, {
      left: STAYS,
      stuck: false,
      hurt,
      yaw,
      kind,
      off: beside,
      mark: sure ? mark : null,
      t: 0,
      by: null,
    });
    o.on = o.spin = null;
    o.mesh.geometry = this.shapes[kind];
    if (mark) {
      const off = sure ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.7 + 0.5 * Math.random()),
        x = mark.x + Math.cos(yaw) * off,
        z = mark.z - Math.sin(yaw) * off;
      o.due = Math.hypot(x - from.x, z - from.z) / speed;
      if (sure) this.#after(o, mark);
      else this.#steer(o, x, mark.y + mark.high, z);
    } else {
      const c = Math.cos(pitch) * speed;
      Object.assign(o, {
        vx: -Math.sin(yaw) * c,
        vy: Math.sin(pitch) * speed,
        vz: -Math.cos(yaw) * c,
        due: 1e9,
      });
    }
    this.#show(o);
  }
  // One that somebody else shoots, to where they think their mark will be; it follows nobody. by: who.
  cast(by, from, to, { speed, hurt, kind = 'shaft' }) {
    const o = this.list[this.next++ % MOST];
    Object.assign(o, from, { left: STAYS, stuck: false, hurt, kind, off: null, mark: null, t: 0, by });
    o.on = o.spin = null;
    o.mesh.geometry = this.shapes[kind];
    o.due = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) / speed;
    this.#steer(o, to.x, to.y, to.z);
    o.due = 1e9;
    this.#show(o);
  }
  // To where its mark is now, and as far beside that as it goes astray.
  #after(o, m) {
    const p = this.onAim?.(m) ?? { x: m.x, y: m.y + m.high, z: m.z },
      [a, b, c] = o.off ?? [0, 0, 0];
    this.#steer(o, p.x + a, p.y + b, p.z + c);
  }
  // So fast, and so high, that it gets there in the time it has left.
  #steer(o, x, y, z) {
    const t = Math.max(0.01, o.due - o.t);
    o.vx = (x - o.x) / t;
    o.vy = (y - o.y) / t + (FALL / 2) * t;
    o.vz = (z - o.z) / t;
  }
  #show(o) {
    o.mesh.visible = true;
    o.mesh.quaternion.setFromUnitVectors(this.y, this.v.set(o.vx, o.vy, o.vz).normalize());
  }
  // It has come to rest: from now on it is one of many.
  #rests(o) {
    o.left = 0;
    o.mesh.visible = false;
    return true;
  }
  // It does not go in, and drops.
  #drops(o) {
    this.#off(o);
    Object.assign(o, { vx: o.vx * 0.3, vz: o.vz * 0.3, vy: 0.4 });
    return true;
  }
  // It bounces off something hard.
  #off(o) {
    const back = -(0.08 + 0.1 * Math.random());
    o.vx = o.vx * back + (Math.random() - 0.5) * 3;
    o.vz = o.vz * back + (Math.random() - 0.5) * 3;
    o.vy = 1.5 + 2 * Math.random();
    o.spin = 14 + 10 * Math.random();
    o.left = 12;
    return true;
  }
  // It has met somebody. Whether it goes no further.
  #met(o, t) {
    const v = Math.hypot(o.vx, o.vy, o.vz) || 1,
      way = [o.vx / v, o.vy / v, o.vz / v],
      what = this.onTouch(t, o, way);
    o.mark = null;
    Object.assign(o, { x: t.hit.x, y: t.hit.y, z: t.hit.z });
    if (what === 'bounce') return this.#off(o);
    const { store } = this;
    if (store) {
      const fixed = what === 'stick' && store.body(t.of, t.who.id, t.hit, { kind: o.kind, way, wear: Math.max(0, t.who.wear ?? 0), man: t.who.man }); // prettier-ignore
      if (fixed && t.hit.part === 'shield') t.of.laden?.(t.who, o.kind);
      return fixed || what === 'gone' ? this.#rests(o) : this.#drops(o);
    }
    const crowd = t.of.crowd,
      deep = o.kind === 'bolt' ? 0.28 : t.hit.part === 'shield' ? 0.6 : 0.56,
      fixed =
        what === 'stick' &&
        crowd.fix(
          t.who.id,
          t.hit.part,
          t.hit.side,
          { x: o.x - way[0] * deep, y: o.y - way[1] * deep, z: o.z - way[2] * deep },
          way,
        );
    if (fixed) o.on = { crowd, id: t.who.id, ...fixed };
    else {
      o.left = 0;
      o.mesh.visible = false;
    }
    return true;
  }
  update(dt) {
    for (const o of this.list) {
      if (!(o.left > 0)) continue;
      if ((o.left -= dt) <= 0) {
        o.mesh.visible = false;
        continue;
      }
      if (o.on) {
        // it goes along with whoever it is stuck in
        const s = o.on.crowd ? o.on.crowd.stuck(o.on.id, o.on) : o.on.at();
        if (s === null && !o.on.crowd) o.left = 0;
        o.mesh.visible = !!s;
        if (s) {
          Object.assign(o, { x: s.x, y: s.y, z: s.z });
          o.mesh.quaternion.setFromUnitVectors(this.y, this.v.set(...s.way).normalize());
        }
        continue;
      }
      if (o.stuck) continue;
      const m = o.mark;
      if (m) {
        const now = this.people.marks(o, 30).find(q => q.id === m.id && q.of === m.of);
        if (now) {
          o.mark = now;
          this.#after(o, now);
        }
      }
      const arrives = m && o.t + dt >= o.due,
        n = Math.max(1, Math.ceil((dt * Math.hypot(o.vx, o.vy, o.vz)) / 0.5)),
        h = (arrives ? Math.max(0, o.due - o.t) : dt) / n;
      for (let i = 0; i < n && !o.stuck; i++) {
        const was = [o.x, o.y, o.z];
        o.x += o.vx * h;
        o.y += o.vy * h - (FALL / 2) * h * h;
        o.z += o.vz * h;
        o.vy -= FALL * h;
        if (!o.spin && this.onTouch && this.people.touch) {
          const t = this.people.touch(was, [o.x, o.y, o.z]);
          if (t && !(o.by && (t.who.id === o.by.id || o.t < 0.06)) && this.#met(o, t)) break;
          const s = o.by && this.onSelf?.(was, [o.x, o.y, o.z], o);
          if (s) {
            if (s.what === 'bounce') this.#off(o);
            else if (s.at && this.store) {
              const { group, most } = s;
              if (this.store.held(s.at, { kind: o.kind, group, most })) this.#rests(o);
              else this.#drops(o);
            } else if (s.at) o.on = { at: s.at };
            else o.left = 0;
            if (!(o.left > 0)) o.mesh.visible = false;
            break;
          }
        }
        if (o.t + i * h > 0.03 && this.stops(o.x, o.y, o.z)) o.stuck = true;
      }
      o.t += dt;
      if (o.on || !(o.left > 0)) continue;
      if (o.spin) {
        o.mesh.rotateX(o.spin * dt);
        if (!o.stuck) continue;
        o.spin = null;
        if (this.store) {
          this.store.lies(o, Math.atan2(-o.vx, -o.vz) + o.t, { kind: o.kind, by: o.by ? null : 'you' });
          this.#rests(o);
        }
        continue;
      }
      this.#show(o);
      if (o.stuck && this.store) {
        this.store.ground(o, this.v.toArray(), { kind: o.kind, by: o.by ? null : 'you' });
        this.#rests(o);
      } else if (o.stuck) {
        // in it, not in front of it
        const v = this.v;
        for (const k of ['x', 'y', 'z']) o[k] -= v[k] * 0.45;
      } else if (arrives && m.of?.crowd?.moves)
        o.mark = null; // it goes past them
      else if (arrives) {
        const { x, y, z } = this.v,
          s = this.onBeast?.(o.mark, o, [x, y, z], o);
        if (s === 'past') o.mark = null;
        else if (s) this.#rests(o);
        if (s) continue;
        o.left = this.onHit(o.mark, Math.atan2(-o.vx, -o.vz), o.hurt) ? 0 : o.left;
        o.mark = null;
        if (!o.left) o.mesh.visible = false;
      } else if (o.t > 5) o.left = 0.01;
    }
  }
}
