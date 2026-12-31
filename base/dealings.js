// Buying and selling, and anything else that goes from one to another, for whoever happens to stand at it: coin over the counter, goods back, a word, and
// the next one. Nothing here is bought: who has what is the game's. It only sees to it that hands do what the numbers do. For everybody in a crowd's list.
//   const d = new Dealings(o => true for whoever sells)
//   d.update(list, dt, eye)       changes `act`, `time` and `yaw` of those who are at it
//   d.hand(from, to, what)        by number in the list: this goes from one to the other as soon as they stand near enough (within 3 s, or not at all)
// What they do is in crafttools.js: pays and paid, gives-… and takes-…, each 2 seconds long.
import { hash } from './random.js';
const { hypot, atan2, abs, cos, sin } = Math,
  SEEN = 30,
  NEAR = [0.75, 2.3], // so far apart they reach each other, if they lean
  LONG = 2, // seconds for each part
  GOODS = ['bale', 'crate', 'bale'],
  LAZY = /^(idle|talk|interact|pick-up|stands|argues|laughs)/;
export class Dealings {
  constructor(sells) {
    this.sells = sells;
    this.on = new Map(); // by the number of who gives or sells
    this.rest = new Map(); // seconds until they do it again
    this.asked = [];
  }
  hand(from, to, what = 'bale') {
    this.asked.push({ from, to, what, left: 3 });
  }
  #free(o) {
    return !o.go && !o.fray && !o.down && !o.dead && !o.plays && !o.seat && !o.hauls && !o.piece && !o.touch && !o.load && !(o.sit > 0) && (!o.act || LAZY.test(o.act)); // prettier-ignore
  }
  update(list, dt, eye) {
    const near = list.filter(o => hypot(o.x - eye.x, o.z - eye.z) < SEEN),
      by = new Map(near.map(o => [o.id, o]));
    for (const e of [...this.asked]) {
      const [a, b] = [by.get(e.from), by.get(e.to)];
      if ((e.left -= dt) < 0) this.asked.splice(this.asked.indexOf(e), 1);
      else if (a && b && hypot(a.x - b.x, a.z - b.z) < NEAR[1] && !this.on.has(e.from)) {
        this.asked.splice(this.asked.indexOf(e), 1);
        this.on.set(e.from, { to: e.to, what: e.what, t: LONG, coin: false });
      }
    }
    for (const o of near) {
      if (this.on.has(o.id) || !this.sells(o) || !this.#free(o)) continue;
      const left = (this.rest.get(o.id) ?? 3 + 9 * hash(o.id, 1, 6011)) - dt;
      this.rest.set(o.id, left);
      if (left > 0) continue;
      // whoever stands before them, on the side they look to
      let best = null,
        far = NEAR[1];
      for (const c of near) {
        const [dx, dz] = [c.x - o.x, c.z - o.z],
          d = hypot(dx, dz);
        if (c === o || d < NEAR[0] || d > far || this.sells(c) || !this.#free(c)) continue;
        if ((-sin(o.yaw) * dx - cos(o.yaw) * dz) / d < 0.3 || abs((c.y ?? 0) - (o.y ?? 0)) > 0.5) continue;
        ((best = c), (far = d));
      }
      if (best)
        this.on.set(o.id, { to: best.id, t: 0, coin: true, what: GOODS[Math.floor(hash(o.id, best.id, 6012) * 3)] }); // prettier-ignore
      else this.rest.set(o.id, 2);
    }
    for (const [id, e] of this.on) {
      const o = by.get(id),
        c = by.get(e.to);
      e.t += dt;
      const part = Math.floor(e.t / LONG);
      if (
        !o ||
        !c ||
        part > 1 ||
        o.fray ||
        c.fray ||
        o.go ||
        c.go ||
        hypot(o.x - c.x, o.z - c.z) > NEAR[1] + 0.3
      ) {
        this.on.delete(id);
        this.rest.set(id, 9 + 22 * hash(id, Math.floor(e.t * 97) + e.to, 6013));
        continue;
      }
      const d = hypot(o.x - c.x, o.z - c.z),
        time = e.t % LONG,
        turn = atan2(o.x - c.x, o.z - c.z);
      Object.assign(o, { act: part ? `gives-${e.what}` : 'paid', yaw: turn });
      Object.assign(c, { act: part ? `takes-${e.what}` : 'pays', yaw: turn + Math.PI });
      for (const q of [o, c]) Object.assign(q, { time, reach: d, gear: -1, sit: 0, work: 0 });
    }
  }
}
