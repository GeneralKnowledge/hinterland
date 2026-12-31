// What somebody does who lies there hurt and alive. There is no list of scenes: every few seconds they go over to another way of lying, sitting or getting along, and
// which one follows from where they are hurt, by what, how they lie just now, how much strength is left, who stands over them, and what sort of person they are.
// Pain comes in waves. battle.js and brawl.js both ask here; how it looks is medleys.js.
//
//   q.plight = new Plight(q, id)       q: { lies, falls, sore: { part, side, how, cut }, legs, t, x, z, yaw }, all of which it changes as they turn and drag themselves
//   q.plight.step(dt, { strength: 0 to 1, foe: { x, z } who stands near and means harm, help: somebody who might, home: [x, z], led })
//   Object.assign(q.mixes, q.plight.shows())
import { hash } from './random.js';

const { PI, sin, cos, min, max, atan2, exp, hypot } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI));

// Everything they can be on the ground. ahead: their head is in front of them, as it is face down, and not behind; curled up it may be either.
// least: with less strength than that it cannot be done; arms, legs: how many good ones it takes; goes: metres a second at their best.
// What follows says how much each way of being hurt leans to it: any other way counts `any`.
export const LIES = {
  back: { goes: 0.2, any: 1, head: 1.2, neck: 1.3, arm: 0.7, leg: 0.8, belly: 0.6, weak: 1.8 },
  belly: { ahead: true, goes: 0.22, any: 0.8, leg: 1, belly: 0.4, chest: 0.6, spine: 4, weak: 1.6 },
  curled: { any: 1, belly: 3, chest: 1.6, arm: 1.3, head: 1, leg: 0.5, spine: 0, weak: 1.2 },
  sits: { least: 0.2, goes: 0.24, any: 0.6, leg: 3, arm: 1.6, neck: 1.6, chest: 1, belly: 0.5, spine: 0 },
  // forehead on the ground and the knees under them, round whatever hurts
  folded: { ahead: true, least: 0.12, legs: 1, any: 0.3, belly: 2.2, arm: 1.6, chest: 0.9, head: 0.9, spine: 0 },
  // along on one hip and one elbow, the legs behind them
  elbow: { ahead: true, least: 0.14, arms: 1, goes: 0.24, any: 0.4, leg: 2, belly: 1.6, chest: 0.6, spine: 1 },
  fours: { ahead: true, least: 0.32, arms: 2, legs: 2, goes: 0.42, any: 0.8, head: 1.8, chest: 1.1, belly: 0.4, spine: 0 },
  // up on their knees: from there somebody might stand, and they do not
  kneels: { ahead: true, least: 0.4, legs: 2, any: 0.35, arm: 1.4, head: 0.7, belly: 0.3, neck: 0.8, spine: 0 },
}; // prettier-ignore
// What somebody sinks into who was up on something when they died.
export const DROPS = { sits: 'back', fours: 'belly', folded: 'curled', elbow: 'belly', kneels: 'belly' };
// How bad the waves are and how often they come, by what did it, and by where it is.
const BY = { cut: 0.7, stab: 0.75, blunt: 0.6, broken: 1, off: 0.9, arrow: 0.7 },
  AT = { belly: 1, leg: 0.9, chest: 0.7, arm: 0.75, head: 0.45, neck: 0.4 };

// 1: their head lies behind them, -1: in front.
export const headOf = q => (LIES[q.lies]?.ahead || (q.lies === 'curled' && q.falls === 'behind') ? -1 : 1);
// To lie another way: at once if the head stays where it is, otherwise they have to roll over.
export function turns(q, to) {
  if (to === 'curled' || headOf(q) === (LIES[to].ahead ? -1 : 1)) q.lies = to;
  else q.rolls ??= { to, t: 0, half: false };
}

export class Plight {
  constructor(q, id) {
    this.q = q;
    this.id = id;
    this.n = 0;
    this.r = k => hash(id, k, 1201);
    // three things about them, whatever happens: how much they want to get away, how much of it comes out, and how well they can lie still
    this.grit = this.r(1);
    this.loud = 0.35 + 0.65 * this.r(2);
    this.calm = this.r(3);
    this.until = 1.5 + 7 * this.r(4) ** 2;
    this.pangs = 1 + 4 * this.r(5);
    this.pang = this.clock = this.goes = 0;
    this.clock = 20 * this.r(6);
    this.pulls = 0;
    this.strength = 1;
  }
  // By chance, but theirs: the same person in the same state does the same.
  #luck() {
    return hash(this.id, this.n++, 1202);
  }
  #can(kind) {
    const { q } = this,
      L = LIES[kind],
      s = q.sore ?? {},
      lost = what => (s.part === what ? 1 : 0) + (s.lost?.filter(l => l.what === what).length ?? 0);
    return this.strength >= (L.least ?? 0) && 2 - lost('arm') >= (L.arms ?? 0) && (q.legs ? 2 : 0) - lost('leg') >= (L.legs ?? 0); // prettier-ignore
  }
  #next(foe) {
    const { q, strength, grit } = this,
      s = q.sore ?? {},
      part = !q.legs && s.part !== 'leg' ? 'spine' : s.part,
      now = headOf(q),
      from = q.lies,
      odds = Object.entries(LIES).map(([k, L]) => {
        if (k === from || !this.#can(k)) return 0;
        let w = L[part] ?? L.any;
        // with little left they sink down and stay down; with more of it they want away
        w *= L.weak ? 1 + (L.weak - 1) * (1 - strength) : 0.35 + 0.65 * strength;
        if (L.goes) w *= 0.6 + 1.1 * grit + (foe ? 0.8 : 0);
        // to turn right over is an effort; and nobody gets on to their knees off their back
        if (k !== 'curled' && now !== (L.ahead ? -1 : 1)) w *= 0.8;
        if (k === 'kneels') w *= from === 'fours' || from === 'folded' ? 2.2 : 0;
        if (k === 'fours' && !/belly|elbow|folded|kneels/.test(from)) w *= 0.3;
        // a knock on the head: up, and down again, over and over
        if (s.how === 'blunt' && part === 'head' && (k === 'fours' || from === 'fours')) w *= 1.8;
        return w;
      });
    let k = this.#luck() * odds.reduce((a, b) => a + b, 0);
    const to = Object.keys(LIES).find((_, i) => (k -= odds[i]) < 0 && odds[i] > 0);
    if (to) turns(q, to);
    // on their knees nobody stays for long; lying down longer and longer
    const L = LIES[to ?? from];
    this.until = q.t + (L.least > 0.3 ? 2.5 + 5 * this.#luck() : (4 + 16 * this.#luck()) * (1.5 - 0.7 * this.loud) * (1.7 - strength)); // prettier-ignore
  }
  #hurts(dt) {
    const { q } = this,
      s = q.sore ?? {},
      bad = (BY[s.how] ?? 0.7) * (q.legs || s.part === 'leg' ? (AT[s.part] ?? 0.6) : 0.4);
    if ((this.pangs -= dt) < 0) {
      this.top = clamp(bad * this.loud * (0.6 + 0.9 * this.#luck()), 0, 1);
      this.holds = 0.6 + 2.6 * this.#luck() ** 2;
      this.pangs = this.holds + (2.5 + 11 * this.#luck()) * (1.6 - bad);
    }
    const to = (this.holds -= dt) > 0 ? this.top * (0.35 + 0.65 * this.strength) : 0;
    this.pang += (to - this.pang) * (1 - exp(-dt * (to > this.pang ? 5 : 1.3)));
  }
  step(dt, { strength = 0.5, foe = null, help = false, home = null, led = false } = {}) {
    const { q } = this;
    this.strength = clamp(strength, 0, 1);
    this.#hurts(dt);
    // somebody who means harm stands over them: some lie as if they were dead, some put a hand up, some try to get away. It is settled once.
    if (!foe) this.dares = null;
    else this.dares ??= this.#luck() < 0.2 + 0.5 * this.calm ? 'still' : this.#luck() < 0.25 + 0.6 * this.grit ? 'away' : 'begs'; // prettier-ignore
    const still = this.dares === 'still' && !led;
    if (still) this.pang *= exp(-dt * 4);
    this.clock += dt * (0.5 + 0.5 * this.strength) * (1 + 1.7 * this.pang) * (still ? 0.1 : 1);
    this.still = still;
    q.asks =
      (q.lies === 'back' || q.lies === 'sits') &&
      q.t > 4 &&
      (this.dares === 'begs' ||
        (help && !still && this.loud > 0.62 && hash(this.id, Math.floor(q.t / 7), 1203) < 0.55));
    if (this.#rolls(dt)) return;
    // what does not carry them any more lets them down
    if (!led && !this.#can(q.lies)) {
      turns(q, LIES[q.lies].ahead ? 'belly' : 'back');
      this.until = q.t + 4 + 8 * this.#luck();
    }
    q.crawl = 0;
    if (led || still) return;
    if (this.dares === 'away' && !this.fled) this.until = min(this.until, q.t + 0.4);
    this.fled = this.dares === 'away';
    if (q.t > this.until && this.strength > 0.03) this.#next(foe);
    this.#drags(dt, foe, home);
  }
  // Over on to the other side of them: halfway through they face the other way.
  #rolls(dt) {
    const { q } = this,
      R = q.rolls;
    if (!R) return false;
    R.t += dt * (0.55 + 0.45 * this.strength);
    q.crawl = 0;
    if (R.t > 0.9 && !R.half) {
      R.half = true;
      q.flips = (q.flips ?? 0) + 1;
      q.yaw += PI;
    }
    if (R.t > 1.5) {
      q.lies = R.to;
      q.falls = LIES[R.to].ahead ? 'behind' : 'front';
      q.rolls = null;
    }
    return true;
  }
  // A few pulls, and then a rest that is longer every time.
  #drags(dt, foe, home) {
    const { q, strength, grit } = this,
      L = LIES[q.lies];
    if (!L.goes || q.t < 2.5 || strength < 0.06) return void (this.pulls = 0);
    if ((this.pulls -= dt) < 0) {
      this.goes = !this.goes && (foe || this.#luck() < 0.35 + 0.6 * grit) ? 1 : 0;
      this.pulls = this.goes
        ? 1.5 + 6 * this.#luck() * (0.4 + 0.6 * strength)
        : (1 + 4 * this.#luck()) * (2 - strength) + min(6, q.t / 25);
    }
    if (!this.goes) return;
    q.crawl = L.goes * (0.35 + 0.65 * strength) * (0.75 + 0.5 * this.r(7)) * (foe ? 1.3 : 1) * (1 - 0.6 * this.pang); // prettier-ignore
    // Away from whoever stands there, otherwise home; head first, which is backwards for somebody on their back. A knock on the head and they go in a ring.
    const way = headOf(q), // whoever is face down goes the way they face, and that is -z
      dizzy = q.sore?.part === 'head' && q.sore.how === 'blunt';
    let to = null;
    if (foe) to = atan2(way * (q.x - foe.x), way * (q.z - foe.z));
    else if (home) to = atan2(way * (home[0] - q.x), way * (home[1] - q.z));
    if (dizzy) q.yaw += (this.r(8) < 0.5 ? -0.3 : 0.3) * (0.4 + this.r(9)) * dt;
    else if (to !== null) q.yaw += clamp(wrap(to - q.yaw), -0.3 * dt, 0.3 * dt);
    q.x += way * sin(q.yaw) * q.crawl * dt;
    q.z += way * cos(q.yaw) * q.crawl * dt;
  }
  // For medley.js.
  shows() {
    return { clock: this.clock, pang: this.pang, still: this.still ? 1 : 0 };
  }
}
// By what they were hurt, from the blow that did it.
export const howOf = hit =>
  !hit ? 'cut' : hit.off ? 'off' : hit.arrow ? 'arrow' : hit.blunt ? (/arm|leg/.test(hit.part) ? 'broken' : 'blunt') : hit.edge === false ? 'stab' : 'cut'; // prettier-ignore
// The one of them who is nearest, if nearer than that.
export const near = (q, list, far) => {
  let best = null;
  for (const m of list) {
    const d = hypot(m.x - q.x, m.z - q.z);
    if (d < far) [best, far] = [m, d];
  }
  return best;
};
