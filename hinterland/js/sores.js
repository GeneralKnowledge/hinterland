// What a bad blow leaves in whoever is played, once they are on their feet again: a leg that drags, an arm that is slow, and both of them worse from day to day if
// nobody sees to it. No list and no bars: it is told in words (g.feels), and felt in the legs (walking.js), in the arms and in how wounds close (beaten.js).
//   sores.hurt(part, n, side)   'leg' or 'arm', after a blow that cost n of a life (base/fight.js says so)
//   sores.legs, arms, mends     what the walker and the fight ask each frame
//   sores.does                  'binds' or 'crutch': what one can do about it oneself, or null. sores.act(what)
//   sores.tended(skill)         a barber has seen to it, or the healer. A crutch comes with it, for whoever needs one
// Saved in st.sores: { leg, arm: { deep, side, day, care: 0..1, fest: 0..1 }, crutch }. The same for the people out there is base/wounds.js, and that has far more to it.
import * as THREE from 'base/vendor/three.module.min.js';
import { shapeOf } from 'base/held.js';
import { unit, cross, sub } from 'base/grips.js';

const { max, min, exp, hypot, sin, cos } = Math,
  LEAST = 0.13, // what is less than that is only a bruise
  BAD = 0.42, // from here on a leg does not carry
  DAYS = { left: 9, seen: 2.6 }, // until two thirds of it have gone: nobody has looked at it, and somebody has who knows how
  TURNS = 1.2, // days until one that is left alone begins to fester
  OWN = 0.3, // how well one binds it oneself
  HELPS = 0.55; // how much of it a crutch takes away
const at = (q, day) => q.deep * exp(-max(0, day - q.day) / (DAYS.left + (DAYS.seen - DAYS.left) * q.care));
// ---- the rules, for anybody who keeps such a book: s is st.sores
export function adds(s, part, n, side, day) {
  const was = s[part],
    deep = min(1, (was ? at(was, day) : 0) + 1.6 * n);
  if (deep < LEAST) return null;
  return (s[part] = { deep, side: was?.side ?? (side || 1), day, care: (was?.care ?? 0) * 0.4, fest: was?.fest ?? 0 }); // prettier-ignore
}
export const bad = (s, part, day) => (s?.[part] ? min(1, at(s[part], day) + 0.35 * s[part].fest) : 0);
// days of it. What festers does not close; after a week or so it gives in by itself, for nobody who is played dies of a thing they were not told about.
export function goes(s, day, days) {
  for (const part of ['leg', 'arm']) {
    const q = s[part];
    if (!q) continue;
    const old = day - (q.hit ??= q.day),
      grows = q.care < 0.25 && old > TURNS && old < 9 && q.deep > 0.28;
    q.fest = max(0, min(1, q.fest + days * (grows ? 0.3 * q.deep : -0.12 - 0.5 * q.care)));
    if (q.fest > 0.2) q.day = min(day, q.day + days * 0.9);
    if (bad(s, part, day) < 0.05) delete s[part];
  }
  if (s.crutch && !s.leg) delete s.crutch;
}
export function tends(s, skill) {
  let did = false;
  for (const part of ['leg', 'arm'])
    if (s[part] && s[part].care < skill) ((s[part].care = skill), (s[part].fest *= 1 - 0.7 * skill), (did = true)); // prettier-ignore
  return did;
}
// How fast the legs still are. With a bad one nobody runs; with a crutch under the arm one gets along.
export function legs(s, day) {
  const v = bad(s, 'leg', day);
  if (!v) return { jog: 1, walk: 1 };
  const walk = 1 - 0.55 * v * (s.crutch ? 1 - HELPS : 1);
  return { walk, jog: v > BAD ? 0.42 * walk : 1 - 0.7 * v };
}

const SAYS = {
  leg: {
    fest: 'Your leg is hot, and it smells. Somebody has to look at that, a barber or a healer.',
    bad: 'Your leg does not carry you. With something under the arm you would get along.',
    helped: 'You go on a crutch. The leg hangs there and minds its own business.',
    sore: 'Your leg still hurts. You cannot run far on it.',
  },
  arm: {
    fest: 'Your arm is hot, and it throbs at night. Somebody has to look at that, a barber or a healer.',
    bad: 'You can hardly lift your arm. Every blow comes late.',
    sore: 'Your arm is stiff where you were hit.',
  },
};
export class Sores {
  constructor(g) {
    Object.assign(this, { g, k: 0, arm: [0, 1].map(() => ({ at: [0, 0, 0], w: 0 })) });
    g.feels?.push(() => this.#line('leg'), () => this.#line('arm')); // prettier-ignore
  }
  get s() {
    return (this.g.st.sores ??= {});
  }
  get day() {
    return this.g.date();
  }
  hurt(part, n, side) {
    const { s, day } = this,
      was = bad(s, part, day),
      q = adds(s, part, n, side, day);
    if (q) q.hit = day;
    if (q && was < BAD && bad(s, part, day) >= BAD) this.g.shell?.hint?.(part === 'leg' ? 'Something in your leg has given way.' : 'Something in your arm has given way.', 5); // prettier-ignore
  }
  of(part) {
    return this.g.st.sores ? bad(this.g.st.sores, part, this.day) : 0;
  }
  get legs() {
    return legs(this.g.st.sores ?? {}, this.day);
  }
  get arms() {
    return 1 + 0.45 * this.of('arm');
  }
  get mends() {
    return 1 - 0.5 * max(this.of('leg'), this.of('arm'));
  }
  // Something a barber would want to see.
  get open() {
    const s = this.g.st.sores;
    return !!s && ['leg', 'arm'].some(p => s[p] && s[p].care < 0.5 && this.of(p) > 0.1);
  }
  get does() {
    const s = this.g.st.sores;
    if (!s || this.g.st.sword) return null;
    if (['leg', 'arm'].some(p => s[p]?.care < OWN - 0.01 && this.of(p) > 0.15)) return 'binds';
    return this.of('leg') > BAD && !s.crutch && this.g.st.bag.wood > 0 ? 'crutch' : null;
  }
  act(what) {
    const { g, s } = this;
    if (what === 'binds') {
      tends(s, OWN);
      g.shell.hint('You tear a strip off your shirt and wind it round as tightly as you can bear. It will do until somebody looks at it.', 6); // prettier-ignore
    } else if (what === 'crutch') {
      g.st.bag.wood--;
      s.crutch = true;
      g.shell.hint(
        'A forked branch, and the rest of the shirt wound round the top of it. It is a crutch.',
        6,
      );
    }
  }
  tended(skill) {
    const { s } = this,
      did = tends(s, skill);
    if (this.of('leg') > BAD) s.crutch = true;
    return did;
  }
  #line(part) {
    const s = this.g.st.sores,
      v = this.of(part);
    if (v < 0.12) return null;
    const S = SAYS[part];
    return s[part].fest > 0.3 ? S.fest : v > BAD ? (part === 'leg' && s.crutch ? S.helped : S.bad) : S.sore;
  }
  // Every frame, after the figure stands as it stands. playing: time goes by.
  update(dt, { playing }) {
    const { g } = this,
      { st, one } = g;
    if (!st.sores) return;
    const day = this.day,
      days = this.was === undefined ? 0 : day - this.was;
    this.was = day;
    if (playing && days > 0) goes(st.sores, day, min(days, 2));
    this.#shows(dt, one, st);
  }
  // The crutch, under the arm of the other side: its foot goes forward with the bad leg, its top stays under the arm.
  #shows(dt, one, st) {
    const q = st.sores,
      on = !!q.crutch && !st.sword && !st.out && !one.armed && !one.act && !one.plays && !one.held && !one.carried && !one.seat && (!one.reach || one.reach === this.arm) && !elsewhere(this.g), // prettier-ignore
      { J } = one;
    this.k += ((on ? 1 : 0) - this.k) * (1 - exp(-dt * 7));
    if (!this.mesh) {
      if (!on || !J?.arms || !this.g.woods?.homes?.mat) return;
      const m = (this.mesh = new THREE.Mesh(shapeOf('crutch'), this.g.woods.homes.mat));
      m.frustumCulled = false;
      m.userData.at = { x: 0, y: 0, z: 0 };
      this.g.stage.put(m, m.userData.at);
      this.g.stage.figures?.push(m);
      this.g.stage.carried.push(m);
    }
    const show = this.k > 0.4 && one.mesh.visible && on;
    this.mesh.visible = show;
    if (!on) {
      if (one.reach === this.arm) one.reach = null;
      return;
    }
    const side = q.leg?.side > 0 ? -1 : 1,
      i = side > 0 ? 1 : 0,
      c = cos(one.yaw),
      n = sin(one.yaw),
      R = [c, 0, -n],
      ankle = J.legs[1 - i][2],
      pit = J.arms[i][0].map((v, j) => v - R[j] * side * 0.03 - (j === 1 ? 0.12 : 0)),
      low = min(ankle[1], J.legs[i][2][1]),
      tip = [ankle[0] + R[0] * side * 0.38, low - 0.08 + min(0.05, ankle[1] - low), ankle[2] + R[2] * side * 0.38]; // prettier-ignore
    const Y = unit(sub(pit, tip)),
      X = unit(R.map((v, j) => v - Y[j] * (R[0] * Y[0] + R[1] * Y[1] + R[2] * Y[2]))),
      Z = cross(X, Y),
      long = min(1.31, hypot(...sub(pit, tip))),
      grip = pit.map((v, j) => v - Y[j] * (0.45 + max(0, long - 1.31)));
    Object.assign(this.arm[i], { at: grip.map((v, j) => v + R[j] * side * 0.02 + (j === 1 ? 0.05 : 0)), w: this.k, dir: [-n * 0.4, -0.9, -c * 0.4] }); // prettier-ignore
    this.arm[1 - i].w = 0;
    one.reach = this.arm;
    Object.assign(this.mesh.userData.at, { x: grip[0], y: grip[1], z: grip[2] });
    this.mesh.quaternion.setFromRotationMatrix(TURN.makeBasis(...[X, Y, Z].map((v, j) => V[j].fromArray(v))));
  }
}
// Both hands are wanted elsewhere.
const TURN = new THREE.Matrix4(),
  V = [0, 1, 2].map(() => new THREE.Vector3()),
  elsewhere = g =>
    !!(g.horses?.on || g.life?.aboard || g.traps?.carve?.on || g.ownroom?.carry || g.flight?.on);
