// What a leg that is hurt does to somebody who still has some fight in them. There is no rule for it: how bad the leg is, how much they can bear, how much blood
// they have lost and how the moment turns out decide, and decide again a while later. One limps on and says nothing. One goes down on a knee and fights from there.
// One cannot bear it, falls, holds the leg, and is on their feet again before anybody thinks of it; or sinks from the knee on to their side as it runs out of them.
//   f.pain: { how: 'limps' | 'kneels' | 'lies', t, until, ... }, on an entry of People.fray; nobody has one who has two good legs.
import { ACTS } from './acts.js';
import { longOf } from './acting.js';
import { Down } from './ends.js';

const between = (a, b) => a + (b - a) * Math.random(),
  chance = () => Math.random(),
  // the ways down, and how they lie after each
  FALLS = [
    ['buckles', 3],
    ['sitsdown', 2],
    ['folds', 1],
    ['sinks', 1],
    ['fallsaside', 2],
  ],
  LIES = { prone: ['belly', 'curled'], supine: ['back', 'sits', 'sits'], side: ['curled', 'sits'] },
  pick = l => {
    let k = chance() * l.reduce((n, [, w]) => n + w, 0);
    return l.find(([, w]) => (k -= w) <= 0)[0];
  };
export class Pains {
  constructor(brawl) {
    this.brawl = brawl;
    this.seen = {}; // how often each, for those who count
  }
  // How much they can bear, 0 to 1 and a little more: practice, nerve, how much life there is in them, and luck.
  #grit(o, f) {
    const { brawl } = this,
      life = f.battle ? f.health : (o.p.health ?? 1);
    return (
      0.25 * brawl.skill(o) +
      0.25 * (f.brave ?? o.p.bold ?? 0.4) +
      0.2 * Math.min(1, life) +
      between(-0.3, 0.35)
    );
  }
  // v: how bad the leg is. Every step, for everybody in a fight.
  update(o, f, v, dt) {
    if (v <= 0.2 || f.mode !== 'fight') return void (f.pain = f.pain?.how === 'lies' ? this.#over(f) : null);
    let P = f.pain;
    // worse than it was: another blow on it, and all is open again
    if (!P || (v > P.v + 0.07 && P.how !== 'lies')) P = this.#choose(o, f, v, !P ? 'new' : 'worse');
    P.t += dt;
    P.v = Math.max(P.v, v);
    f.lame = true;
    f.kneel = P.how === 'kneels';
    if (P.how === 'lies') this.#lies(o, f, dt);
    else if (P.t > P.until) this.#choose(o, f, v, P.how);
  }
  #over(f) {
    f.flat = Math.min(f.flat ?? 0, 0);
    return null;
  }
  #choose(o, f, v, was) {
    const g = this.#grit(o, f),
      bad = Math.max(0, (v - 0.2) / 0.8), // 0 to 1 and more
      down = f.flat > 0 || f.tug;
    let how;
    if (was === 'lies') how = g > 0.35 + 0.35 * bad ? 'limps' : 'kneels';
    else if (was === 'kneels') how = g > 0.3 + 0.5 * bad ? 'limps' : g < 0.12 + 0.3 * bad ? 'lies' : 'kneels';
    else if (was === 'limps') how = g < 0.1 + 0.28 * bad ? (chance() < 0.7 ? 'kneels' : 'lies') : 'limps';
    else how = g > 0.42 + 0.42 * bad ? 'limps' : g > 0.12 + 0.3 * bad ? 'kneels' : 'lies';
    if (down && how === 'lies') how = 'kneels';
    const old = f.pain,
      side = f.jolt?.part === 'leg' ? f.jolt.side : (old?.side ?? (chance() < 0.5 ? -1 : 1));
    f.pain = { how, side, t: 0, v: Math.max(v, old?.v ?? 0), until: how === 'limps' ? between(5, 22) : how === 'kneels' ? between(1.6, 4 + 12 * bad) : between(2.5, 6 + 9 * bad) }; // prettier-ignore
    this.seen[how] = (this.seen[how] ?? 0) + 1;
    if (how === 'lies') this.#falls(o, f);
    return f.pain;
  }
  #falls(o, f) {
    const P = f.pain,
      name = pick(FALLS);
    P.ends = new Down({ name, mirror: P.side < 0 }, { x: f.x, z: f.z, yaw: f.yaw, tall: o.tall });
    P.lies = LIES[ACTS[name].ends][Math.floor(chance() * LIES[ACTS[name].ends].length)];
    f.flat = 9;
    f.once = f.blow = f.ward = f.close = null;
    f.lands = f.hop = 0;
    f.back = 0;
  }
  // Down there. It is theirs to say how long; being trodden on keeps them there.
  #lies(o, f, dt) {
    const P = f.pain;
    f.flat = 9;
    f.vx = f.vz = 0;
    if (P.ends) {
      const E = P.ends.update(dt);
      [f.x, f.z] = [E.x, E.z];
      P.plays = E.look.plays;
      P.mixes = null;
      if (!E.done) return;
      f.yaw = E.rests(P.lies === 'belly');
      P.ends = null;
      P.t = 0;
      f.lies = P.lies;
      f.mixes = null;
    }
    if (P.up !== undefined) {
      // up again, the way that goes from how they lay
      P.up += dt;
      const belly = P.lies === 'belly',
        long = belly ? longOf('getsup') * 0.92 : 1.05;
      P.mixes = P.plays = null;
      if (belly) P.plays = { name: 'getsup', t: P.up };
      else f.once ??= { name: 'laytoidle', from: 0.08, rate: 1.4 };
      if (P.up < long) return;
      f.once = null;
      f.flat = 0;
      f.lies = f.mixes = null;
      f.next = Math.max(f.next ?? 0, between(0.3, 0.9));
      this.#choose(o, f, P.v, 'lies');
      return;
    }
    P.plays = null;
    P.mixes = true;
    if (f.press > 0) P.until = Math.max(P.until, P.t + 0.6);
    if (P.t < P.until) return;
    const life = f.battle ? f.health : (o.p.health ?? 1);
    // some stay where they are
    if (chance() < 0.12 + 0.5 * Math.max(0, P.v - 0.45) + 0.5 * Math.max(0, 0.5 - life))
      return this.brawl.stays(o, f);
    P.up = 0;
  }
}
