// How somebody goes down for good. Most of them simply fall, as recorded (`falls` in battle.js, `fell` in brawl.js). A blow that leads to it takes them another way,
// out of the planned fights (acts.js): to the knees and then the face, spun round, sitting down to look at it, doubled over, or with a leg gone from under them.
import { Actor } from './acting.js';
import { ACTS } from './acts.js';
import { Tumble } from './tumble.js';

const { sin, cos, atan2, hypot, min, PI } = Math;
// hit: from solid.js or battle.js, with part, side, dx, dz, edge; front: whether it came at them from in front; yaw: how they stand; thrust: a point and not an edge;
// weight: as elsewhere, 1 is a good blow with a sword; off: something has come off; turns: whether they may end up on their side; luck: 0 to 1, their own.
// Gives { name, mirror, lies }, lies as battle.js has it, or null: they just fall.
export function wayDown({
  hit,
  front,
  yaw = 0,
  thrust = false,
  weight = 1,
  off = null,
  turns = true,
  luck = Math.random(),
}) {
  const { part } = hit ?? {},
    // which way across them the blow went: 1 to their right
    across = cos(yaw) * (hit?.dx ?? 0) - sin(yaw) * (hit?.dz ?? 0) > 0 ? 1 : -1,
    take = (share, name, lies, mirror = false) => (luck < share ? { name, lies, mirror } : (((luck = (luck - share) / (1 - share)), null))); // prettier-ignore
  if (off && off.what !== 'arm') return null;
  if (part === 'leg') return turns ? take(0.6, 'buckles', 'curled', (hit.side ?? 1) < 0) : null;
  if (part === 'head' || part === 'neck')
    return part === 'neck' && front ? take(0.3, 'sinks', 'belly') : null;
  if (!front) return part === 'chest' ? take(0.3, 'sinks', 'belly') : null;
  if (part === 'belly') return (turns && take(0.55, 'folds', 'curled', across < 0)) || (thrust ? take(0.6, 'sitsdown', 'back') : null); // prettier-ignore
  if (thrust) return take(0.4, 'sitsdown', 'back');
  // a heavy edge that comes from the side takes the shoulder with it
  if (weight >= 0.95 && hit?.edge)
    return take(0.35, 'spins', 'back', across < 0) ?? take(0.3, 'sinks', 'belly');
  return part === 'chest' && hit?.edge ? take(0.3, 'sinks', 'belly') : null;
}
// The same without a movement made for it: a loose body for as long as the blow has them (tumble.js), from the pose they were in, and then they lie as they came down.
// pose: 63 numbers (Crowd.posed); at: { x, z, yaw, tall }; hit: from solid.js, with dx, dy, dz the way it went. tone: how much strength is left in them, 0 for the dead.
export class Topples {
  constructor(
    pose,
    at,
    hit,
    {
      weight = 1,
      tone = 0.2,
      awake = false,
      who = 0,
      vx = 0,
      vz = 0,
      ring = [],
      flung = null,
      floor = null,
      stops = null,
    } = {},
  ) {
    const v = [hit?.dx ?? 0, (hit?.dy ?? 0) * 0.4, hit?.dz ?? 0],
      l = hypot(...v) || 1,
      n = (1.5 + 1.9 * min(1.7, weight)) / l,
      part = hit?.part === 'leg' ? (hit.side > 0 ? 'legR' : 'legL') : hit?.part === 'head' || hit?.part === 'neck' ? 'head' : 'body'; // prettier-ignore
    // flung: by more than a blow, [x, y, z] metres a second, all of them at once; floor(x, z): how high the ground is there, against where they stood
    this.T = new Tumble(pose, at, flung ? { part: 'whole', to: flung, low: hit.part === 'leg', tone, awake, who, ring, floor, stops } : { part, to: v.map(e => e * n), vx, vz, tone, awake, who, ring, stops }); // prettier-ignore
    this.#says();
  }
  #says() {
    const { T } = this;
    Object.assign(this, { x: T.x, z: T.z, yaw: T.yaw, done: !T.loose, lies: T.lies, look: { plays: { made: T.a, whole: true } } }); // prettier-ignore
  }
  update(dt) {
    this.T.step(dt);
    this.#says();
    return this;
  }
  // How high over the ground the middle of them is, when it is more than somebody who lies there.
  get high() {
    return Math.max(0, this.T.a[1] + 0.75);
  }
  // As what medley.js knows them from here on, and which way they then face: those on their back have the head behind them.
  get kind() {
    return this.lies === 'left' || this.lies === 'right' ? 'curled' : this.lies;
  }
  rests() {
    return this.lies === 'belly' ? this.yaw : this.yaw + PI;
  }
}
export class Down extends Actor {
  constructor(way, at) {
    super(way.name, { ...at, mirror: way.mirror });
    this.way = way;
  }
  // Facing the way they will be told to face once they lie there: along their body, `ahead`: whether the head is in front.
  rests(ahead) {
    if (ACTS[this.name].ends !== 'side') return this.yaw;
    // over to their right, or their left
    const x = (this.mirror ? -1 : 1) * cos(this.yaw),
      z = (this.mirror ? 1 : -1) * sin(this.yaw);
    return atan2(-x, -z) + (ahead ? 0 : PI);
  }
}
