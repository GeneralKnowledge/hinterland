// What one hears of a great funeral: the bell, the drum they walk to, a hum of a thousand people that goes quiet when somebody speaks, the speech, which is a voice and no words
// (base/voices.js), those who weep, each when it takes them, and the shafts of the spears on the stones, all at once.
import { utter } from 'base/voices.js';
import { sexOf } from 'base/clothes.js';
import { hash } from 'base/random.js';

const { hypot, min, max, floor, cos, sin } = Math,
  KNOCKS = [1.26, 3.42, 5.58], // of the twelve seconds of `honours` (base/drill.js): when they come down
  STEP = 1.9, // seconds from one stroke of the drum to the next
  TOLL = 7.5;

export class Keening {
  constructor(city) {
    this.city = city;
    this.clear();
  }
  clear() {
    this.next = 0; // by the clock on the wall: when whoever speaks begins the next sentence
    this.weeps = 0;
    this.last = null;
    this.loud = 0;
  }
  #from(x, z, near) {
    const { eye } = this.city.stage,
      dx = x - eye.x,
      dz = z - eye.z,
      d = hypot(dx, dz);
    return { d, near: 1 / (1 + (d / near) ** 1.7), pan: d < 1 ? 0 : (0.75 * (dx * cos(eye.yaw ?? 0) - dz * sin(eye.yaw ?? 0))) / d }; // prettier-ignore
  }
  // t: seconds into it; f: the procession; P: what was spent; mid: where it halts, in the world; n: how many onlookers there are
  update(t, { f, P, R, mid, n }) {
    const { city } = this,
      { sound } = city.g,
      { T } = f,
      was = this.last ?? t;
    this.last = t;
    const quiet = P.says && t > T.says - 3 && t < T.lit;
    // how much of a hum there is, for spots() below
    this.loud =
      min(1, n / 700) *
      (t < -200 || t > f.long + 60 ? 0.3 : quiet ? 0.28 : t > T.out && t < T.on ? 0.6 : 0.85);
    this.at = mid;
    if (!sound?.ctx || city.g.inside?.() || t - was > 2 || t < was) return;
    const crossed = (every, from, to) => t > from && t < to && floor((t - from) / every) !== floor((was - from) / every); // prettier-ignore
    if (P.grade > 0.3 && (crossed(TOLL, -240, T.halt) || crossed(TOLL, T.up, f.long))) {
      const C = city.site.place('church'),
        o = this.#from(C.x + city.at.x, C.z + city.at.z, 130);
      sound.bell(0.75 * o.near * (0.5 + 0.5 * P.grade), o.pan, 104);
    }
    const B = f.body(max(0, t)),
      moves = (t > T.out && t < T.halt) || (t > T.on && t < T.over);
    if (P.before && moves && crossed(STEP, T.out, T.over)) {
      const o = this.#from(B.x + city.at.x, B.z + city.at.z, 22);
      // one, and one, and a third that is only half as loud
      if (o.near > 0.03) sound.thud(0.5 * o.near * (floor((t - T.out) / STEP) % 3 === 2 ? 0.5 : 1));
    }
    if (P.honours)
      for (const from of [T.halt + 6, T.lit])
        for (const k of KNOCKS)
          if (was < from + k && t >= from + k) {
            const o = this.#from(...mid, 26),
              v = o.near * min(1, (P.before + P.behind) / 60);
            sound.thud(0.55 * v);
            // so many shafts, and not one of them quite with the next
            for (let i = 0; i < 5; i++) setTimeout(() => sound.knock(0.5 * v, max(-1, min(1, o.pan + 0.5 * (hash(i, floor(t), 2731) - 0.5)))), 14 * i); // prettier-ignore
          }
    const now = sound.ctx.currentTime;
    if (P.says && f.speaker !== null && t > T.says && t < T.lit - 3 && now > this.next && f.dais) {
      const m = city.folk[f.speaker] ?? city.funerals.comers.of(f.speaker),
        o = this.#from(f.dais.x + city.at.x, f.dais.z + city.at.z, 15),
        long = utter(sound, { own: hash(f.speaker, 1, 2732), she: m && sexOf(m.p) === 1, near: o.near, pan: o.pan, strong: 0.55 + 0.4 * hash(floor(t), 2, 2732) }); // prettier-ignore
      this.next = now + (long || 2) + 0.45 + 1.3 * hash(floor(t), 3, 2732);
    }
    if (now < this.weeps) return;
    // whoever it takes just now, out of those who are near enough to be heard
    const l = city.people.list.filter(o => !o.dead && o.d < 32 && (o.act === 'wails' || o.act === 'mourns')),
      o = l[floor(Math.random() * l.length)];
    this.weeps = now + 0.35 + (2.4 * Math.random()) / (0.4 + l.length / 12);
    if (!o) return;
    const at = this.#from(o.x, o.z, 6),
      p = o.p ?? {},
      small = p.trade === 'child';
    utter(sound, { kind: o.act === 'wails' && Math.random() < 0.6 ? 'wails' : 'sobs', own: hash(o.id, 1, 2733), she: small || sexOf(p) === 1, near: at.near * (R.dear > 0.3 ? 1 : 0.5), pan: at.pan, strong: 0.4 }); // prettier-ignore
  }
  spots() {
    return this.loud > 0.02 && this.at ? [{ kind: 'crowd', x: this.at[0], y: this.city.at.y, z: this.at[1], loud: this.loud, near: 26 }] : []; // prettier-ignore
  }
}
