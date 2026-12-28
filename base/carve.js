// Whittling, seen on the traveller: they sit down with a knife and a piece of wood, and it gets smaller until it is something.
//   const c = new Carve(stage, one, mat); c.start(draw, long, done); every frame, before the traveller moves, c.update(dt, moving)
// draw(b, k): builds the piece at k 0..1 with a Mason. done(): it is finished. Walking off puts it down unfinished: then nothing is called.
import * as THREE from './vendor/three.module.min.js';
import { Mason } from './blocks.js';
import { knife } from './whittle.js';
import { lerp, smooth } from './random.js';

const { sin, cos } = Math,
  STEPS = 9;
export class Carve {
  constructor(stage, one, mat) {
    Object.assign(this, { stage, one, mat, on: false, at: { x: 0, y: 0, z: 0 }, tip: { x: 0, y: 0, z: 0 } });
    this.arms = [0, 1].map(() => ({ at: [0, 0, 0], w: 0 }));
  }
  #mesh(draw, at) {
    const b = new Mason(0.37);
    draw(b);
    const m = new THREE.Mesh(b.geometry(), this.mat);
    Object.assign(m, { frustumCulled: false, renderOrder: 1 });
    m.rotation.order = 'YXZ';
    const put = this.stage.put(m, at);
    return { m, put };
  }
  #piece(k) {
    if (this.piece) {
      this.stage.take(this.piece.put);
      this.piece.m.geometry.dispose();
    }
    this.piece = this.#mesh(b => this.draw(b, k), this.at);
  }
  start(draw, long, done) {
    if (this.on) return;
    Object.assign(this, { on: true, draw, long, done, t: 0, step: 0 });
    this.knife ??= this.#mesh(knife, this.tip);
    this.knife.m.visible = false;
    this.#piece(0);
    this.piece.m.visible = false;
    this.one.play('sit-ground-idle', { hold: true });
    this.one.reach = this.arms;
  }
  stop() {
    if (!this.on) return;
    this.on = false;
    this.one.reach = null;
    if (this.one.act?.name === 'sit-ground-idle') this.one.act = null;
    this.knife.m.visible = this.piece.m.visible = false;
  }
  update(dt, moving) {
    if (!this.on) return;
    if (moving) return this.stop();
    this.t += dt;
    const { one, t, long, arms } = this,
      J = one.J,
      u = t / long;
    if (u >= 1) {
      const { done } = this;
      this.stop();
      return done?.();
    }
    if (!J?.head) return;
    const step = Math.floor(u * STEPS);
    if (step !== this.step) this.#piece((this.step = step) / (STEPS - 1));
    const s = sin(one.yaw),
      c = cos(one.yaw),
      put = (x, y, f) => [J.head[0] + x * c - f * s, J.head[1] + y, J.head[2] - x * s - f * c],
      w = smooth(0, 0.7, t) * (1 - smooth(long - 0.4, long, t)),
      // a long slow cut away from the body, and back for the next; now and then a look at it from another side
      q = (t * 0.85) % 1,
      cut = q < 0.62 ? smooth(0, 0.62, q) : 1 - smooth(0.62, 1, q),
      turn = Math.floor(t / 2.4) * 0.9 + 0.9 * smooth(0.8, 1, (t / 2.4) % 1);
    arms[0].w = arms[1].w = w;
    arms[0].at = put(-0.07, -0.5, 0.33);
    arms[1].at = put(
      lerp(0.13, 0.06, cut),
      -0.47 + 0.03 * (q > 0.62 ? sin((q - 0.62) * 8) : 0),
      lerp(0.27, 0.42, cut),
    );
    const hold = (arm, at) => {
      const [, , wrist, tip] = J.arms[arm];
      Object.assign(at, { x: lerp(wrist[0], tip[0], 0.7), y: lerp(wrist[1], tip[1], 0.7), z: lerp(wrist[2], tip[2], 0.7) });
    }; // prettier-ignore
    hold(0, this.at);
    hold(1, this.tip);
    this.piece.m.visible = this.knife.m.visible = w > 0.6;
    this.piece.m.rotation.set(0.25, one.yaw + 0.35 + turn, 0);
    this.knife.m.rotation.set(-1.25, one.yaw + 0.9, 0);
  }
  // Is a shaving coming off just now? For the sound of it.
  get cuts() {
    return this.on && (this.t * 0.85) % 1 < 0.5 && this.t > 0.7;
  }
}
