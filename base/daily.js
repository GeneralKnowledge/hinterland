// Where somebody is at an hour of the day, for everybody who has a day worked out for them. A day is a plain list of what they do, one thing after the next:
//   { t: when they set off for it, as a share of the day, p: [x, z] where it is, or l: the whole way there, long, speed: metres a second, in: indoors, ... }
// What is on such a list, and what somebody carries, holds or sits on, is the business of whoever writes it. The first entry is where they wake: { t: -1, p, in: true }.
//   stage(l, part, secs, v)   which of it they are at when that much of the day has gone. secs: how long a day lasts
//                             { k: the number of it, s: the entry, w: the one before, u: how much of the way there is behind them, 0 to 1, m: in metres,
//                               there: they have come, since: so many seconds ago }
//   new Day(at, secs, v)      writes one: go(p, stay, what), along(points, what), wait(t), fits(way, till, stay)
const { hypot, max, min } = Math;
export const WALK = 1.25;
const D = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);

export function stage(l, part, secs, v = WALK) {
  let k = l.length - 1;
  while (k > 0 && l[k].t > part) k--;
  const s = l[k],
    w = l[k - 1] ?? s,
    far = s.long ?? (k ? D(w.p, s.p) : 0),
    gone = (part - s.t) * secs,
    needs = far / (s.speed ?? v),
    u = far < 0.05 ? 1 : min(1, gone / needs);
  return { k, s, w, u, m: far * u, there: u >= 1, since: gone - needs };
}
export class Day {
  constructor(at, secs, v = WALK) {
    this.l = [{ t: -1, p: at, in: true }];
    this.at = at;
    this.t = 0;
    this.speed = v * secs; // metres in a day of walking
  }
  // Goes there and does something for so long, a share of the day. more.till: until then instead.
  go(p, stay = 0, { till, ...more } = {}) {
    this.l.push({ t: this.t, p, ...more });
    this.t += D(this.at, p) / this.speed + stay;
    if (till) this.t = max(this.t, till);
    this.at = p;
    return this;
  }
  along(l, more) {
    for (const p of l) this.go(p, 0, more);
    return this;
  }
  wait(t) {
    this.t = max(this.t, t);
    return this;
  }
  // Is there time for it before then, there and back?
  fits(l, till, stay = 0.02) {
    let d = 0;
    for (let i = 1; i < l.length; i++) d += D(l[i], l[i - 1]);
    return this.t + (2 * d) / this.speed + stay < till;
  }
}
