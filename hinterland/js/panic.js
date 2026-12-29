// Fear in the streets, and what somebody does who stands by.
//
// Fear in the streets, for those who are only pictures: whoever is too far off to have a body, and to think for themselves (base/people.js), still runs when somebody is
// struck down over there. One rule, worked out once for each of them: a moment later the further off they are, by the streets to the nearest door that lies away
// from it, in, and back to what they were doing when it has been quiet for a while. Whoever comes near in the middle of it gets a body where the picture was, and runs on.
//   panic.scares(x, z, r)   something dreadful at x, z in metres from the city's middle
//   panic.takes(m, o, day)  o: where somebody is and what they do (city.js, where); changed if they are running from it. False: they are indoors
import { hash } from 'base/random.js';

// What somebody makes of it who stands there while another is beaten or cut down: 'run', 'hide', 'stare' or 'step in'. All numbers are 0 to 1 unless it says otherwise.
//   bold, kind   how they are; age in years; well: their health
//   tie          what the one who is beaten is to them; weak: that one cannot hold their own (a child, somebody old or hurt, or who does not hit back)
//   hits         blows so far; dead: it has gone all the way; blade: the other has more than their hands; others: how many have stepped in already
//   anger, fear  what they feel about the other from before (base/memory.js); d: metres away; door: metres to a door they could be behind
// The second blow on somebody who only stands there is what turns a street, and whoever is first makes it easier for the next.
export function onlooker({ bold = 0.5, kind = 0.5, age = 30, well = 1, tie = 0, weak = 0, hits = 1, dead = false, blade = false, others = 0, anger = 0, fear = 0, d = 8, door = 99 }) {
  const danger = (blade ? 0.5 : 0.12) + (dead ? 0.25 : 0),
    able = age < 13 ? 0 : age < 17 ? 0.5 : age > 62 ? 0.45 : 1,
    dares = 0.5 * bold + 0.3 * kind + 0.7 * tie + 0.3 * weak + 0.09 * min(5, hits - 1) + 0.13 * min(4, others) + 0.35 * anger - 0.45 * fear - danger - 0.012 * d;
  if (able && well > 0.35 && dares * able > 0.65) return 'step in';
  const dread = danger + 0.5 * fear + 0.35 * (1 - bold) + (able < 1 ? 0.15 : 0) - 0.3 * tie - 0.01 * d;
  if (dread < 0.4) return 'stare';
  return door < 14 && door < d + 6 ? 'hide' : 'run';
}

const { hypot, atan2, min, max, floor } = Math,
  RUNS = 13, // metres a second at which a scream goes down a street
  LASTS = 7, // seconds during which somebody may still take fright at it
  FEW = 4, // ways in one frame: whoever is not among them starts one frame later
  LOOKS = 16; // doors somebody thinks of
export class Panic {
  // way(a, b): from one spot to another by the streets, { L, long }; doors(): [{ x, z, via, h }]; up(x, z): how high it is there; secs: seconds in a day
  constructor({ way, doors, up, secs }) {
    Object.assign(this, { way, doors, up, secs });
    this.list = [];
    this.of = new Map();
    this.left = FEW;
  }
  scares(x, z, r = 95) {
    const was = this.list.find(s => hypot(s.x - x, s.z - z) < 12 && this.now - s.t < 4);
    if (was) return;
    this.list.push({ x, z, r, t: this.now });
    if (this.list.length > 5) this.list.shift();
  }
  begin(day) {
    const now = day * this.secs;
    // days that are slept through, or another game
    if (!(Math.abs(now - this.now) < 30)) ((this.list.length = 0), this.of.clear());
    this.now = now;
    this.left = FEW;
    this.list = this.list.filter(s => now - s.t < s.r / RUNS + LASTS);
  }
  get quiet() {
    return !this.list.length && !this.of.size;
  }
  #hears(m, o) {
    const n = m.p.id;
    return this.list.find(s => {
      const d = hypot(o.x - s.x, o.z - s.z),
        t = this.now - s.t - d / RUNS - 1.6 * hash(n, floor(s.t), 2301);
      return t > 0 && d < s.r && hash(n, floor(s.t), 2302) > 0.75 * (d / s.r) ** 2;
    });
  }
  // The nearest door that is not on the other side of it.
  #door(m, o, s) {
    const l = this.doors(),
      dx = o.x - s.x,
      dz = o.z - s.z,
      far = max(1, hypot(dx, dz));
    let best = null,
      least = 1e9;
    for (let i = 0; i < LOOKS; i++) {
      const d = i ? l[floor(hash(m.p.id, i, 2303 + floor(s.t)) * l.length)] : m.home?.via ? m.home : l[0],
        [x, z] = d.via?.[0] ?? [d.x, d.z],
        away = ((x - o.x) * dx + (z - o.z) * dz) / far,
        e = hypot(x - o.x, z - o.z);
      const cost = e + (away < 4 ? 400 : 0) + (e < 9 ? 60 : 0); // round a corner is better than in here, where one was seen
      if (cost < least) ((least = cost), (best = d));
    }
    return best;
  }
  #sets(q, a, b, pace) {
    Object.assign(q, { ...this.way(a, b), t: this.now, pace });
  }
  takes(m, o, day, busy) {
    if (this.quiet) return true;
    let q = this.of.get(m);
    if (busy) {
      if (q) this.of.delete(m); // from here on they see to it themselves
      return true;
    }
    const y = o.y;
    if (!q) {
      const s = this.left > 0 && this.#hears(m, o);
      if (!s) return true;
      this.left--;
      const door = this.#door(m, o, s);
      if (!door) return true;
      this.of.set(m, (q = { leg: 'out', to: { x: door.x, z: door.z, h: door.h, via: door.via }, stays: 25 + 50 * hash(m.p.id, 7, 2304) }));
      this.#sets(q, { x: o.x, z: o.z }, q.to, (m.p.born > -14 ? 3.4 : 4.1) + 0.9 * hash(m.p.id, 8, 2305));
    }
    let d = (this.now - q.t) * q.pace;
    if (q.leg === 'out' && d >= q.long) {
      if (this.now - q.t < q.long / q.pace + q.stays || this.#hears(m, q.to)) return false;
      if (this.left <= 0) return false;
      this.left--;
      q.leg = 'back';
      this.#sets(q, q.to, { x: o.x, z: o.z, via: o.hid ? m.home?.via : undefined }, 1.35);
      d = 0;
    }
    if (q.leg === 'back' && d >= q.long) {
      const last = q.L.at(-1);
      // what they do goes on somewhere else by now
      if (last && hypot(o.x - last[2], o.z - last[3]) > 2.5 && (q.again = (q.again ?? 0) + 1) < 4) {
        if (this.left <= 0) d = q.long - 0.01;
        else {
          this.left--;
          this.#sets(q, { x: last[2], z: last[3] }, { x: o.x, z: o.z }, 1.5);
          d = 0;
        }
      } else {
        this.of.delete(m);
        return !o.hid;
      }
    }
    const s = q.L.find(s => d <= s[4] + s[5]) ?? q.L.at(-1);
    if (!s) return ((q.long = 0), q.leg !== 'out');
    const u = min(1, (d - s[4]) / s[5]);
    o.x = s[0] + (s[2] - s[0]) * u;
    o.z = s[1] + (s[3] - s[1]) * u;
    o.y = this.up(o.x, o.z) + s[6] + (s[7] - s[6]) * u;
    if (!Number.isFinite(o.y)) o.y = y;
    o.yaw = atan2(s[0] - s[2], s[1] - s[3]);
    o.go = q.pace;
    o.act = null;
    o.hid = o.seat = o.exact = false;
    o.high = undefined;
    return true;
  }
}
