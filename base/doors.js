// Doors that open and shut: a leaf of boards on a hinge. Shut, it is in the way; open, or on its way, it is not. Who opens it is up to the game: the
// traveller's hand (hands), or a rule (open, shut), such as an innkeeper at closing time.
//   const doors = new Doors(homes, { sound })
//   doors.set(id, { x, y, z, yaw, wide, high, open, way })   (x, y, z): the middle of the sill; yaw: the wall's, so that the leaf lies along its x;
//                                                            open: 0 to 1; way: 1 or -1, to which side it swings (to its own +z, or -z)
//   doors.shut(id) doors.open(id) doors.closed(id) doors.drop(id), and doors.update(dt) every frame
import { Mason } from './blocks.js';
import { WOOD, IRON } from './homes.js';

const WIDE = 1.75, // radians it swings
  key = id => 'door ' + id;
export class Doors {
  constructor(homes, { sound, onTurn } = {}) {
    Object.assign(this, { homes, sound, onTurn, all: new Map() });
  }
  set(id, { x, y, z, yaw, wide = 1, high = 1.95, open = 0, way = 1 }) {
    const was = this.all.get(id),
      sig = [x, y, z, yaw, wide, high, way].map(v => v.toFixed(3)).join();
    if (was?.sig === sig) return was;
    const b = new Mason(0.37),
      w = wide - 0.04,
      n = Math.max(3, Math.round(w / 0.24)),
      no = { solid: false };
    for (let i = 0; i < n; i++)
      b.block(
        ((i + 0.5) * w) / n,
        0.03 + 0.012 * (i % 2),
        0,
        w / n - 0.012,
        high - 0.05 - 0.02 * ((i * 2) % 3),
        0.055,
        { mat: WOOD, ...no, seed: 0.3 + 0.13 * i },
      );
    for (const v of [0.3, high - 0.42])
      for (const s of [-1, 1]) {
        b.block(w / 2, v, s * 0.042, w - 0.1, 0.13, 0.035, { mat: WOOD, ...no });
        if (s > 0) b.block(w * 0.3, v + 0.045, 0.066, w * 0.55, 0.045, 0.012, { mat: IRON, ...no });
      }
    for (const s of [-1, 1]) b.block(w - 0.14, high * 0.5, s * 0.06, 0.05, 0.16, 0.05, { mat: IRON, ...no });
    b.solidOnly(
      [0, high].flatMap(v => [[0, v, -0.06], [w, v, -0.06], [w, v, 0.06], [0, v, 0.06]]), // prettier-ignore
      WOOD,
    );
    const hinge = { x: x - (Math.cos(yaw) * w) / 2, y, z: z + (Math.sin(yaw) * w) / 2 },
      d = { id, sig, x, y, z, yaw, way, wide, to: open, now: open };
    d.e = this.homes.thing(key(id), { ...hinge, yaw }, b, { reach: wide + 0.5 });
    d.solids = d.e.solids;
    this.all.set(id, d);
    this.#turn(d);
    return d;
  }
  drop(id) {
    if (this.all.delete(id)) this.homes.drop(key(id));
  }
  open(id, to = 1) {
    const d = this.all.get(id);
    if (!d || d.to === to) return;
    d.to = to;
    this.sound?.thud?.(0.25);
    this.onTurn?.(d);
  }
  shut(id) {
    this.open(id, 0);
  }
  closed(id) {
    const d = this.all.get(id);
    return !!d && d.now < 0.05;
  }
  // The button for whoever stands at one, not turned away from it: [{ d, label, act }]
  hands(st, reach = 1.9) {
    const l = [];
    for (const d of this.all.values()) {
      const r = Math.hypot(d.x - st.x, d.z - st.z);
      if (r < reach && Math.abs(d.y - st.y) < 1.7)
        l.push({
          d: r,
          label: d.to ? 'Shut the door' : 'Open the door',
          act: () => this.open(d.id, d.to ? 0 : 1),
          door: d,
        });
    }
    return l;
  }
  #turn(d) {
    const a = d.yaw - d.way * WIDE * d.now * (2 - d.now);
    d.e.d.yaw = a;
    for (const p of d.e.on) p.object.rotation.y = a;
    d.e.solids = d.now === d.to ? d.solids : [];
  }
  update(dt) {
    for (const d of this.all.values()) {
      if (d.now === d.to) continue;
      d.now += Math.sign(d.to - d.now) * Math.min(Math.abs(d.to - d.now), dt * 1.9);
      this.#turn(d);
      if (d.now === d.to) this.homes.stage.dirty?.();
      if (d.now === 0) this.sound?.thud?.(0.5);
    }
  }
}
