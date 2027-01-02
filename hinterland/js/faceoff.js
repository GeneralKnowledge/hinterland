// Two armies on the road that settle it with one fight (base/champions.js), where somebody can see it. The trade knows only that it is to be settled; here they draw up in
// two lines on the nearest open ground, one of each comes out, and how that ends is how it ends: wayfarers.js tells the trade who stood. If nothing comes of it, because
// whoever watched has gone or the two cannot get at each other, the trade settles it by itself.
//   new Faceoff(roads, f)     f: the fight, with f.duel
//   update(dt)                  stage: 'forms', 'steps', 'fight', 'over', then 'home' until everybody is back in their place on the road
//   place(m, o)                 where one of them is and what they do, in place of o, which is where the march would have them
import { GEAR, WEAR } from 'base/crowd.js';
import { hash } from 'base/random.js';
import { beholds } from 'base/lookon.js';
import { TIERS } from 'base/trade.js';

const { PI, hypot, min, max, sin, cos, atan2, ceil, floor, sign } = Math,
  FRONT = 17, // metres from the middle to each front rank
  LONGEST = 50, // seconds the two have for it
  left = q => q.m.hp / TIERS[q.m.tier].hp,
  turn = (a, b, k) => a + (b - a - 2 * PI * Math.round((b - a) / (2 * PI))) * k;

// Open and level, as near as there is such a place.
export function opening(g, x, z, r = 15) {
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4,
      d = 15 * Math.sqrt(i),
      X = x + cos(a) * d,
      Z = z + sin(a) * d;
    if (g.walls(X, Z, r).length) continue;
    const h = g.sample(X, Z);
    let bad = 0;
    for (let k = 0; k < 8; k++) {
      const p = X + cos(k * 0.785) * r,
        q = Z + sin(k * 0.785) * r,
        y = g.sample(p, q);
      if (Math.abs(y - h) > 2.4 || g.water(p, q) > y - 0.1) bad++;
    }
    if (bad < 2) return { x: X, z: Z };
  }
  return null;
}

export class Faceoff {
  constructor(roads, f) {
    Object.assign(this, { roads, f, id: f.id, stage: 'forms', t: 0, at: new Map(), won: null });
    const { trade, g } = roads,
      T = trade.champions.two(f);
    this.two = [
      { p: T.a, m: T.x },
      { p: T.b, m: T.y },
    ];
    this.parties = [T.a, T.b];
    this.mid = opening(g, f.x, f.z);
    if (!this.mid) return void (this.stage = 'never');
    // the first stands on the side they came from
    const from = trade.where(T.a, g.date()),
      to = trade.where(T.b, g.date()),
      far = hypot(from.x - to.x, from.z - to.z);
    this.yaw = far > 3 ? atan2(from.x - to.x, from.z - to.z) : hash(f.id, 1, 2771) * 2 * PI;
    // the better of the two comes running with a shield and the sword put away, the other has spears to throw, if these are people who have such things
    const k = this.two.map(q => trade.champions.prowess(q.p, q.m)),
      r = k[0] >= k[1] ? 0 : 1;
    this.two.forEach((q, i) => {
      q.skill = k[i];
      const wild = q.p.wild && q.p.gang;
      q.kit = wild
        ? null
        : i === r
          ? { gear: GEAR.sword, wear: WEAR.shield }
          : { gear: GEAR.sword, wear: WEAR.helmet };
      q.darts = !wild && i !== r && q.m.tier > 1 ? 2 : 0;
      q.runs = i === r;
    });
    this.#ranks();
  }
  #ranks() {
    this.slots = new Map();
    const s = sin(this.yaw),
      c = cos(this.yaw);
    this.two.forEach(({ p, m }, i) => {
      const d = i ? -1 : 1,
        men = p.men.filter(o => o !== m && o.hp > 0 && o.down === undefined),
        row = max(5, ceil(men.length / (men.length > 24 ? 3 : 2))),
        put = (o, u, v) => this.slots.set(o.i, { x: this.mid.x + c * u + s * v * d, z: this.mid.z - s * u + c * v * d, yaw: this.yaw + (i ? PI : 0), off: hypot(u, v), i }); // prettier-ignore
      men.forEach((o, n) => {
        const k = (n % row) - (row - 1) / 2,
          h = j => hash(o.i, j, 2772) - 0.5;
        put(o, k * 1.05 + sign(k || 1) * 1.3 + 0.3 * h(1), FRONT + floor(n / row) * 1.4 + 0.5 * h(2));
      });
      put(m, 0, FRONT - 1.5);
    });
  }
  // Whoever is hurt in this is hurt: nobody fights for all of them for show.
  #real(q) {
    const { world, g } = this.roads;
    return Object.assign(Object.create(world), {
      harm: (p, n) => {
        q.m.hp = max(0, q.m.hp - n * TIERS[q.m.tier].hp);
        p.health = q.m.hp / TIERS[q.m.tier].hp;
        if (p.health > 0.03) return false;
        q.m.hp = 0;
        p.health = 0;
        return (p.dead = g.date() || 1);
      },
    });
  }
  #to(stage) {
    this.stage = stage;
    this.t = 0;
  }
  has(p) {
    return this.stage !== 'never' && this.parties.includes(p);
  }
  update(dt) {
    const { roads, f, two } = this,
      { trade, people } = roads;
    this.t += dt;
    if (this.stage === 'never') {
      if (this.t > 12) ((this.over = true), trade.s.fights.includes(f) && f.duel && trade.round(f));
      return;
    }
    if (!f.duel && this.stage !== 'home') return void (this.over = true); // it was settled elsewhere, or they fight after all
    if (this.stage === 'forms') {
      const all = [...this.slots].filter(([i]) => this.at.has(i)),
        there = all.filter(([i, s]) => hypot(this.at.get(i).x - s.x, this.at.get(i).z - s.z) < 1.2).length;
      if ((all.length && there > 0.85 * all.length && this.t > 6) || this.t > 70) this.#to('waits');
    } else if (this.stage === 'waits' && this.t > 5) {
      const s = this.slots.get(two[this.#slow()].m.i);
      s.x += (this.mid.x - s.x) * 0.55; // who has spears comes out first, and waits there
      s.z += (this.mid.z - s.z) * 0.55;
      this.#to('steps');
    } else if (this.stage === 'steps' && this.t > 7) this.#begins();
    else if (this.stage === 'fight') {
      let down = two.findIndex(q => !(q.m.hp > 0));
      // with nothing in their hands any more, and hit: nobody has to die of that
      if (down < 0) {
        for (const q of two) {
          const F = people.fray.get(q.id);
          // on the ground, or running: that is an answer too
          const lies = F?.mode === 'down' || F?.mode === 'flee';
          q.empty = lies || (F && F.gear === GEAR.none && !F.sheathed && !F.leap) ? (q.empty ?? 0) + dt : 0;
          q.lies = lies;
        }
        down = two.findIndex(q => q.empty > 3.5 && (q.lies || left(q) < 0.95));
        // they have gone at each other for so long that whoever is worse off says so
        if (down < 0 && this.t > LONGEST) down = left(two[0]) < left(two[1]) ? 0 : 1;
        if (down >= 0) ((this.yields = true), this.#rests());
      }
      if (down >= 0) {
        this.won = 1 - down;
        this.#to('over');
      }
    } else if (this.stage === 'over' && this.t > 7) {
      this.#rests();
      const won = two[this.won].p;
      this.#to('home');
      trade.champions.ends(f, won, !this.yields);
      // they would not have it: the others are already running
      const on = trade.s.fights.includes(f);
      roads.onNews?.(on ? 'They gave their word, and now they come all the same.' : `${two[this.won].m.n} has won. The others are going home.`); // prettier-ignore
      if (on) this.over = true;
    } else if (this.stage === 'home' && (this.t > 45 || !this.at.size)) this.over = true;
  }
  #slow() {
    return this.two[0].runs ? 1 : 0;
  }
  #rests() {
    const { people } = this.roads;
    for (const q of this.two) {
      const f = q.id !== undefined && people.fray.get(q.id);
      if (!f || !(q.m.hp > 0)) continue;
      this.at.set(q.m.i, { x: f.x, z: f.z, yaw: f.yaw, v: 0 });
      people.fray.delete(q.id);
    }
  }
  #begins() {
    const { people, body } = this.roads;
    this.two.forEach(q => {
      q.b = body.call(this.roads, q.p, q.m).p;
      q.b.skill = q.skill;
      q.world = this.#real(q);
      q.id = people.id(q.world, q.b);
    });
    this.two.forEach((q, i) => {
      const at = this.at.get(q.m.i) ?? this.slots.get(q.m.i);
      people.fray.set(q.id, { mode: 'fight', world: q.world, p: q.b, x: at.x, z: at.z, yaw: this.slots.get(q.m.i).yaw, t: 0, next: 0.4, end: 1e9, reach: 99, foe: this.two[1 - i].id, champion: true, darts: q.darts }); // prettier-ignore
    });
    this.#to('fight');
  }
  // The two are in a world where a blow does harm; the others are where everybody on the road is.
  world(m) {
    return this.stage === 'home' ? null : this.two.find(q => q.m === m)?.world;
  }
  // dt is what has passed since this was last asked.
  place(m, o, dt) {
    const q = this.at.get(m.i) ?? { x: o.x, z: o.z, yaw: o.yaw ?? 0, v: 0 },
      s = this.slots.get(m.i),
      home = this.stage === 'home';
    if (this.stage === 'home' && !this.at.has(m.i)) return o;
    this.at.set(m.i, q);
    if (!s) return o;
    const cheers = home && s.i === this.won && this.t < 9,
      to = home ? (cheers ? q : o) : s,
      X = to.x - q.x,
      Z = to.z - q.z,
      d = hypot(X, Z),
      most = d > 12 ? 3.1 : 1.3 + 0.35 * hash(m.i, 3, 2772);
    q.v += (min(most, d * 1.6) - q.v) * min(1, dt * 3);
    if (d > 0.05) {
      q.x += (X / d) * min(d, q.v * dt);
      q.z += (Z / d) * min(d, q.v * dt);
    }
    q.yaw = turn(q.yaw, d > 0.5 ? atan2(-X, -Z) : (to.yaw ?? q.yaw), min(1, dt * 4));
    if (home && !cheers && d < 0.6) this.at.delete(m.i);
    const mood = { forms: 'waits', waits: 'loud', steps: 'loud', fight: 'hushed', over: this.t < 3.5 ? 'still' : s.i === this.won ? 'cheers' : 'lost', home: cheers ? 'cheers' : 'waits' }[this.stage], // prettier-ignore
      two = this.two[s.i].m === m ? this.two[s.i] : null,
      stands = d < 1 && !two;
    return {
      ...o,
      sit: 0,
      x: q.x,
      z: q.z,
      yaw: q.yaw,
      ...(stands && beholds(m.i, mood, this.stage === 'over' ? max(0, this.t - 3.5) : this.t, s.off, {})),
      ...(two?.kit && !home && { ...two.kit, armed: true, sheathed: two.runs && this.stage !== 'fight' && this.stage !== 'over', ...(two.darts && this.stage !== 'fight' && this.stage !== 'over' && { gear: GEAR.spear }) }), // prettier-ignore
      ...(two &&
        this.yields &&
        this.stage === 'over' &&
        s.i !== this.won && { kneel: true, gear: GEAR.none }),
      ...(two && { tall: two.runs ? 0.98 : 1.08 }),
    };
  }
}
