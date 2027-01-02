// Fire among people: pitch that burns on the ground, and whoever it has caught. It climbs from one to the next where they stand close, hair and cloth first. Somebody
// who burns forgets everything else: they run, beat at themselves, throw themselves down and roll, and that puts it out if anything does. Only sums; enginery.js
// draws the flames.
//   new Fires(engines)        pool(x, z, r)   burning pitch there      catches(m, much)   somebody is on fire, much: 0 to 1, how much of them
const { hypot, min, max } = Math;

export class Fires {
  constructor(engines) {
    this.battle = engines.battle;
    engines.fires = this;
    this.pools = []; // { x, z, r, t, long, high }
    this.on = []; // who burns
    this.caught = 0;
  }
  // high: how far over the ground, for a fire that is not on it
  pool(x, z, r = 1.2, { long = 16 + 10 * this.battle.r() } = {}) {
    if (this.battle.fort?.wet?.(x, z)) return;
    this.pools.push({ x, z, r, t: 0, long, hand: this.battle.r() });
    for (const m of this.battle.about(x, z, r)) if (hypot(m.x - x, m.z - z) < r * 0.8) this.catches(m, 0.5);
  }
  catches(m, much = 0.3) {
    if (m.mode === 'gone' || m.iron) return;
    if (!m.fire) {
      m.fire = { much: 0, t: 0, rolls: 0 };
      this.on.push(m);
      this.caught++;
      this.battle.onCaught?.(m);
    }
    m.fire.much = min(1, m.fire.much + much);
  }
  update(dt) {
    const { battle } = this,
      { r } = battle;
    for (const p of this.pools) {
      p.t += dt;
      // a little of it at a time: nobody stands in it for long
      if ((p.look = (p.look ?? 0) - dt) > 0) continue;
      p.look = 0.3;
      const R = p.r * this.strength(p);
      for (const m of battle.about(p.x, p.z, R + 0.5))
        if (hypot(m.x - p.x, m.z - p.z) < R && r() < 0.35) this.catches(m, 0.25);
    }
    this.pools = this.pools.filter(p => p.t < p.long);
    this.on = this.on.filter(m => this.#burns(m, dt));
  }
  strength(p) {
    return min(1, p.t * 2.5) * min(1, (p.long - p.t) / 5);
  }
  #burns(m, dt) {
    const { battle } = this,
      { r } = battle,
      F = m.fire;
    F.t += dt;
    const up = m.mode === 'fight' || m.mode === 'flee',
      down = m.flat > 0 || m.mode === 'hurt';
    // the dead burn on for a while, and nobody puts them out
    F.much += dt * (m.mode === 'dead' ? -0.035 : down && m.mode !== 'hurt' ? -0.3 : F.t < 3 ? 0.14 : -0.045);
    if (F.much <= 0 || m.mode === 'gone') {
      m.fire = null;
      m.singed = min(1, (m.singed ?? 0) + 0.2);
      return false;
    }
    if (m.mode === 'dead') return true;
    m.health -= dt * 0.075 * F.much;
    F.sore = (F.sore ?? 0) + dt * F.much;
    if (F.sore > 1) {
      F.sore = 0;
      this.onSore?.(m);
    }
    if (m.health <= 0) {
      if (m.mode === 'hurt') battle.ends(m);
      else battle.fell(m, { part: 'chest', dx: 0, dz: 1 }, 0, null);
      return true;
    }
    if (!up) return true;
    if ((F.look = (F.look ?? 0.2) - dt) < 0) {
      F.look = 0.4;
      for (const q of battle.about(m.x, m.z, 0.9))
        if (q !== m && !q.fire && hypot(q.x - m.x, q.z - m.z) < 0.7 && r() < 0.1 * F.much) this.catches(q, 0.15); // prettier-ignore
    }
    if (m.flat > 0) {
      // rolling about: as long as it burns there is no getting up
      m.flat = max(m.flat, 0.6);
      return true;
    }
    // out of the ranks, and away from wherever it is hot; some think of it sooner than others
    if (m.mode === 'fight' && F.much > 0.3) {
      m.heart = min(m.heart, 0.05);
      battle.flees(m);
    }
    if (F.t > 1.4 + 2.4 * m.hand && F.much > 0.12 && !m.lift) battle.falls(m, m.vx || 0.1, m.vz || 0.1);
    return true;
  }
}
