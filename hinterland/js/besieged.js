// An army before the gate of a city (base/sieges.js), where somebody can see it. While they camp there, what they have built stands where it will be used: the ladders
// lie in the grass, the trebuchet is a frame and then has a beam, and once it is ready it throws at the gate. When they go for it, it is a battle with everybody in it
// who is really there (sieges.js, base/storm.js): each of the army, each of the garrison, and what they have in their hands is what they had. Who falls has fallen, and
// how it ends is how it ends: the trade is told who stood. If whoever watched goes away, the trade goes on by itself from as many as are left.
// The same for those who come out of the wood for a crown (base/conquest.js), who do not camp first.
//   new Besieged(roads, p)      p: the army
//   update(dt, day)             over: nothing more of it
//   has(p)                      whether those are in the battle, and not where the march would have them
//   show(add)                   draws the battle
//   place(m, o, dt)             where one of them is who is on the way back from it, in place of o
//   works(men, l, day)          the same list as bivouac.js gives, with some of them at work on what is being built
import { GEAR, WEAR } from 'base/crowd.js';
import { Battle } from 'base/battle.js';
import { Battlefield } from 'base/battlefield.js';
import { Enginery } from 'base/enginery.js';
import { din } from 'base/din.js';
import { PART, JOINT } from 'base/moves.js';
import { Air } from 'base/flight.js';
import { TIERS } from 'base/trade.js';
import { COST } from 'base/sieges.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/world.js';
import { TOUCH } from 'base/stage.js';
import { gateOf, yardOf, storms } from './sieges.js';

const { hypot, min, max, sin, cos, atan2, floor } = Math,
  SPOT = { legL: 'thighL' },
  AFTER = 24, // seconds in which those who are left see to theirs
  LONGEST = 900;

// Where armies have lain before a city in the last years nothing has grown again yet. Once, as soon as it stands there.
export function stumps({ trade, g }, city) {
  for (const e of trade.ledger.deeds(
    { kind: 'laid siege', node: city.name, since: trade.day - 5 * YEAR },
    9,
  )) {
    const G = city.rampart.line.gates.map(q => ({ x: city.at.x + q.x, z: city.at.z + q.z, nx: q.nx, nz: q.nz })).sort((a, b) => hypot(a.x - e.x, a.z - e.z) - hypot(b.x - e.x, b.z - e.z))[0]; // prettier-ignore
    if (G) g.edge?.outside.fells(G);
  }
}
export class Besieged {
  constructor(roads, p) {
    Object.assign(this, { roads, p, id: p.id, stage: 'camp', t: 0, at: new Map(), seen: new Map(), node: p.works?.at ?? p.siege }); // prettier-ignore
    this.city = roads.g.cities.find(c => c.name === this.node || c.id === this.node);
  }
  get f() {
    const { trade } = this.roads;
    return this.p.fight && this.p.siege ? trade.s.fights.find(f => f.id === this.p.fight) : null;
  }
  // How high it is there, with the wall.
  up(x, z) {
    return this.before && hypot(x - this.before.gate.x, z - this.before.gate.z) < 260
      ? this.city.up(x, z)
      : null;
  }
  #finds() {
    const { city, roads, p } = this,
      { g, stage } = roads;
    if (!city?.built) return false;
    const w = roads.trade.where(p, g.date()),
      near = p.works ? w : roads.trade.sieges.gate(p);
    this.before = gateOf(city, {
      near,
      ground: (x, z) => stage.clip.h(x, z),
      clear: (x, z) => 2 * g.walls(x, z, 2.5).length + (g.water(x, z) > g.sample(x, z) - 0.1 ? 20 : 0),
    });
    if (!this.before) return ((this.stage = 'never'), false);
    g.edge?.outside.flee(city.name);
    g.edge?.outside.fells(this.before.gate);
    city.barred = this.before.gate;
    return true;
  }
  #level = q => {
    const { g } = this.roads,
      h = g.sample(q.x, q.z);
    let bad = g.walls(q.x, q.z, 7).length * 3;
    for (let i = 0; i < 8; i++) {
      const x = q.x + cos(i * 0.785) * 6,
        z = q.z + sin(i * 0.785) * 6,
        y = g.sample(x, z);
      bad += Math.abs(y - h) + (g.water(x, z) > y - 0.1 ? 20 : 0);
    }
    return bad;
  };
  // What stands there now. Made anew when they have finished something or begun the next.
  #lays() {
    const { p, roads } = this,
      { stage, g, people } = roads,
      W = p.works ?? { built: roads.trade.sieges.brings(p), gate: 1 },
      key = JSON.stringify(W.built) + (W.on ?? '');
    if (key === this.key) return;
    this.key = key;
    this.enginery?.end();
    this.battle = new Battle({ seed: p.id * 7919 + 1, wet: g.air?.rain ?? 0, up: (x, z) => this.city.up(x, z), air: new Air(stage) }); // prettier-ignore
    this.yard = yardOf(this.battle, this.before, { built: W.built, on: W.on, done: this.#done(), level: this.#level }); // prettier-ignore
    this.enginery = new Enginery(stage, roads.homes.mat, this.battle, {
      sound: din(g.sound, () => stage.eye),
      at: (m, part) => ((part = SPOT[part] ?? part), people.atPart?.(m.id, PART[part], JOINT[PART[part]])),
    });
    this.key = key;
  }
  #done() {
    const W = this.p.works;
    return W?.on ? max(0.05, 1 - (W.left > 0 ? W.left : COST[W.on]) / COST[W.on]) : 0;
  }
  has(p) {
    return this.stage === 'storm' && this.both?.includes(p);
  }
  update(dt) {
    const { p, roads } = this,
      { trade } = roads;
    this.t += dt;
    if (this.stage === 'never') return void (this.over = !p.works && !this.f);
    if (this.stage === 'home') {
      if (this.t > 60 || !this.at.size) this.over = true;
      return;
    }
    if (!this.before && !this.#finds()) return;
    if (this.stage === 'camp') {
      const { f } = this;
      if (!p.works && !f) return void (this.over = true);
      if (!trade.s.parties.includes(p)) return void (this.over = true);
      this.#lays();
      const d = this.#done();
      for (const o of [...this.yard.E.list, ...this.yard.F.rams]) if (o.made < 1) o.made = d;
      this.yard.F.door = p.works?.gate ?? 1;
      if (f) return this.#storms(f);
      // (there is nobody in this battle yet but the engines)
      this.yard.E.update(dt);
      this.enginery.update(dt);
      return;
    }
    const { battle, field } = this;
    field.update(dt);
    this.enginery.update(dt);
    if (this.yard.F.open) this.city.barred = null;
    if ((battle.over !== null && battle.after > AFTER) || this.t > LONGEST) this.#ends();
  }
  #kit(m, side, party) {
    if (m.levy) return { gear: m.tier > 1 ? GEAR.spear : GEAR.tool, wear: 0 };
    const own = this.roads.dress(m, party);
    if (party.gang) return { gear: own.gear, wear: max(0, own.wear ?? 0) };
    const good = m.tier > 2 || m.boss;
    return {
      gear: side && m.i % 3 === 1 ? GEAR.spear : GEAR.sword,
      wear: WEAR.helmet + (good ? WEAR.plates : 0) + (m.i % 3 ? WEAR.shield : 0),
    };
  }
  #storms(f) {
    const { roads, p, yard } = this,
      { trade, people, world } = roads,
      d = trade.party(f.a === p.id ? f.b : f.a),
      parties = [p, d],
      men = parties.map(q => trade.borne.able(q)),
      wall = q => q.wall ?? 1;
    this.both = parties;
    this.men = new Map();
    for (const o of roads.people.list) if (o.p.id !== undefined) this.seen.set(o.p.id, { x: o.x, z: o.z });
    const who = (side, i) => {
      const m = men[side][i],
        q = parties[side],
        b = roads.body(q, m).p,
        k = trade.skill(q),
        good = { 1: 0.3, 2: 0.5, 3: 0.62 }[m.tier] ?? 0.2,
        id = people.id(world, b);
      this.men.set(id, { m, p: q, b });
      return { id, p: b, world, ...this.#kit(m, side, q), skill: min(0.95, good * (0.6 + 0.4 * k) + 0.15 * hash(m.i, 3, 2791)), health: min(1.2, m.hp / (TIERS[m.tier].hp * wall(q))), heart: m.levy ? 0.62 : 0.9 }; // prettier-ignore
    };
    for (const e of yard.E.list) e.made = e.made < 1 ? e.made : 1;
    this.scene = storms(this.battle, this.before, who, {
      us: men[0].length,
      them: men[1].length,
      door: p.works?.gate ?? 1,
      yard,
      from: i => this.seen.get(men[0][i]?.i) ?? null,
    });
    Object.assign(this.battle, { over: null, after: 0 });
    this.field = new Battlefield(people, this.battle, { near: TOUCH ? 40 : 62 });
    this.city.cleared = true;
    this.stage = 'storm';
    this.t = 0;
    roads.onNews?.('They are going for the wall.');
  }
  // What has become of everybody goes back to where they are kept.
  #settles() {
    const { roads } = this,
      { trade, people, hurts } = roads;
    this.field.stop(true);
    for (const [id, { m, p, b }] of this.men) {
      const q = this.battle.at.get(id);
      people.fray.delete(id);
      b.kit = undefined;
      if (!q) continue;
      const wall = p.wall ?? 1;
      if (q.mode === 'dead') {
        b.health = 0;
        b.dead ||= roads.g.date() || 1;
        trade.slays(p, m);
      } else if (q.mode === 'hurt') {
        Object.assign(m, { hp: 0.05, down: trade.day, bad: 1 - max(0, min(1, q.health)) });
        hurts.lay(p, m, q);
      } else {
        m.hp = max(0.06, min(1, q.health) * TIERS[m.tier].hp * wall);
        if (q.mode === 'fight') this.at.set(m.i, { x: q.x, z: q.z, yaw: q.yaw, v: 0 });
      }
    }
  }
  #ends() {
    const { roads, battle } = this,
      { trade } = roads,
      { f } = this,
      won = battle.over;
    this.#settles();
    this.stage = 'home';
    this.t = 0;
    this.#clears();
    if (!f) return;
    if (won === null) return void trade.round(f);
    trade.settles(f, this.both[won]);
    roads.onNews?.(won ? 'The wall has held.' : 'They are in. The city is theirs.');
  }
  #clears() {
    const { city, roads } = this;
    this.enginery?.end();
    this.enginery = this.field = this.battle = this.key = null;
    if (!city) return;
    city.cleared = false;
    city.barred = null;
    roads.g.edge?.outside.flee(null);
  }
  // Nobody is there any more to see it.
  end() {
    if (this.stage === 'storm') this.#settles();
    if (this.stage !== 'home') this.#clears();
    this.over = true;
  }
  show(add) {
    if (this.stage === 'storm') this.field.show(add);
  }
  place(m, o, dt) {
    const q = this.stage === 'home' && this.at.get(m.i);
    if (!q) return o;
    const X = o.x - q.x,
      Z = o.z - q.z,
      d = hypot(X, Z);
    q.v += (min(3, d * 1.6) - q.v) * min(1, dt * 3);
    if (d > 0.05) {
      q.x += (X / d) * min(d, q.v * dt);
      q.z += (Z / d) * min(d, q.v * dt);
      q.yaw = atan2(-X, -Z);
    }
    if (d < 0.6) this.at.delete(m.i);
    return { ...o, sit: 0, x: q.x, z: q.z, yaw: q.yaw };
  }
  works(men, l, day) {
    const W = this.p.works,
      hour = day % 1;
    if (this.stage !== 'camp' || !this.yard || !W?.on || hour > 0.64 || hour < 0.03) return l;
    const { E, F } = this.yard,
      o = W.on === 'ram' ? F.rams[0] : W.on === 'ladder' ? F.ladders.at(-1) : E.list.filter(e => e.kind === W.on).at(-1), // prettier-ignore
      r = { ladder: 1.2, ram: 2.2, puller: 2, trebuchet: 4 }[W.on];
    if (!o) return l;
    return l.map((was, i) => {
      const m = men[i];
      if (!m || !was || m.boss || hash(m.i, floor(day * 12), 2792) > 0.62) return was;
      const a = 6.28 * hash(m.i, floor(day * 30), 2793),
        far = r + 1.6 * hash(m.i, 5, 2793),
        act = ['hammering', 'saw', 'chop-wood', 'fixing-kneeling', 'hammering', 'idle-talking'][floor(6 * hash(m.i, floor(day * 30), 2794))]; // prettier-ignore
      return { x: o.x + cos(a) * far, z: o.z + sin(a) * far, yaw: atan2(cos(a), sin(a)), act, gear: GEAR.none, armed: false }; // prettier-ignore
    });
  }
}
