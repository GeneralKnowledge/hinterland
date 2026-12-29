// The battle before Langemouth in the last year of the two towns, and what is left of the field afterwards. Both sides are the soldiers of Hinterland (base/battle.js,
// base/battlefield.js) and nobody tells them what to do, but for one man of the first rank, whom no blow brings down: the film needs him.
// The end is a second battle of the same people on the same field, fought out beforehand without a picture (it has to be there the moment the film cuts to it).
import { People } from 'base/people.js';
import { Battle } from 'base/battle.js';
import { Battlefield } from 'base/battlefield.js';
import { GEAR, WEAR } from 'base/crowd.js';
import { PART } from 'base/moves.js';
import { Pieces, KINDS } from 'base/pieces.js';
import { Stains } from 'base/stains.js';
import { hash, smooth } from 'base/random.js';
import { muster } from 'hinterland/js/lines.js';

const { hypot, sin, cos, atan2, min, max, abs, PI } = Math,
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  FAR = { x: 1e6, y: 0, z: 1e6, yaw: 0, pitch: 0, hp: 1, out: true, sword: 0, shield: 0, wear: 0, vx: 0, vz: 0 };
// The middle of the field, and which way the men of Osterford go: towards the walls of the others.
export const FIELD = { x: 88, z: 226, yaw: -PI / 2 };
const FOLK = { osterford: { dye: 4 }, langemouth: { dye: 3 } };

// Where an edge or a point goes in, on somebody who stands there; for blood nobody saw being shed.
const SPOT = {
  head: s => [0.05 * s, 1.63, -0.1],
  neck: s => [0.04 * s, 1.5, -0.07],
  chest: s => [0.08 * s, 1.28, -0.13],
  belly: s => [0.06 * s, 1.03, -0.13],
  arm: s => [0.21 * s, 1.22, -0.05],
  leg: s => [0.1 * s, 0.7, -0.08],
};
// Whoever limps away stands still now and then; the one the camera goes with (-9) doesn't.
const halts = (o, t) => o.stops >= 0 && sin(t * 0.7 + 9 * o.stops) > 0.75;
export class War {
  constructor(town, { touch = false } = {}) {
    this.town = town;
    this.touch = touch;
    const stage = (this.stage = town.stage.part()),
      up = (this.up = (x, z) => town.past.y(x, z)),
      s = { people: {}, folks: {}, parties: [], log: [], marks: [], places: {}, roads: {}, you: {}, hour: 12 };
    this.each = touch ? 64 : 120;
    this.r = k => hash(k, 5, 8801);
    // a soldier's own clothes; most of them walked behind a plough a month ago
    stage.clothes = p => ({ trade: this.r(p.id) < 0.5 ? 'guard' : 'farmer', rank: 0.15 + 0.4 * this.r(p.id + 9), livery: 3 });
    this.world = {
      tag: 977,
      s,
      set: { folks: FOLK },
      at: () => [],
      abroad: () => true,
      kin: () => 'human',
      age: p => p.age,
      def: f => ({ name: f, wants: {}, arms: 1, dye: FOLK[f].dye, sign: 3 }),
      leader: () => null,
      fighters: () => [],
      own: () => 0,
      you: () => 0,
      wrong() {},
      friend: () => false,
      bold: () => 0.6,
      bond: () => 0,
      strike: () => false,
      harm: () => false,
      out() {},
      talk: () => null,
    };
    this.people = new People(stage, town.homes, { up, clear: () => true }, { day: 1800, max: touch ? 110 : 230 });
    stage.stains = this.stains = new Stains(stage, { up });
    this.day = 0.4;
    this.people.more = add => {
      // whoever stands right before the lens is left out of the picture, but for him
      const { eye } = this.town.stage;
      this.field?.show((w, p, o) => (o.man === this.hero || hypot(o.x - eye.x, o.z - eye.z) > (this.goes ? 1.35 : 0.5)) && add(w, p, o));
      this.#others(add);
    };
    // what stands in the ground and in people, drawn with the rest of what lies about
    this.stands = new Pieces();
    const { pieces, brawls } = this.people,
      show = pieces.show.bind(pieces),
      meet = brawls.meet.bind(brawls);
    pieces.show = (add, eye) => (show(add, eye, 90), this.after && this.stands.show(o => hypot(o.x - eye.x, o.z - eye.z) > 2.2 && add(o), eye, 90)); // none so near that it is a post before the lens
    // whatever comes at him he catches
    brawls.meet = (o, q, hit, how) => {
      if (q.man === this.hero && this.hero) hit.part = q.wear & (WEAR.shield | WEAR.tall) && hit.part !== 'head' ? 'shield' : 'blade';
      if (o.man === this.hero && hit.part !== 'shield' && hit.part !== 'blade') how.hurt *= 2.2;
      meet(o, q, hit, how);
    };
    brawls.maims = (f => (q, ...a) => q.man !== this.hero && f(q, ...a))(brawls.maims.bind(brawls));
    this.stage.show(false);
  }
  #battle(tag, seed) {
    const { world, people, up, each: n } = this,
      battle = new Battle({ seed, wet: 0.35, up }),
      side = arms => ({ n, form: 'line', comes: 'charges', drill: 'taught', arms, shields: 'half', bows: this.touch ? 5 : 10, lead: 'you' });
    muster(battle, { sides: [side('mixed'), side('mixed')], hill: 0 }, FIELD, (side, i) => {
      const id = tag + side * 1000 + i,
        p = (world.s.people[id] = { id, name: null, sex: 0, age: 17 + 34 * this.r(id), folk: side ? 'langemouth' : 'osterford', job: 'guard', home: null, health: 1, bold: 0.6, born: 0, grudge: {}, parents: [] }); // prettier-ignore
      return { id: people.id(world, p), p, world };
    });
    // One of them, bareheaded, is put into the middle of the first rank.
    const hero = battle.men[0],
      front = battle.men.filter(m => m.side === 0 && m.slot?.[1] === 0),
      mid = front.sort((a, b) => abs(a.slot[0]) - abs(b.slot[0]))[0];
    if (mid !== hero) for (const k of ['slot', 'x', 'z']) [mid[k], hero[k]] = [hero[k], mid[k]];
    Object.assign(hero, { gear: GEAR.sword, wear: WEAR.shield, heart: 1, brave: 1, skill: 0.95, health: 3 });
    Object.assign(hero.p, { age: 31, hood: 0, tone: 0.3 });
    for (const m of front) if (m !== hero && abs(m.slot[0] - hero.slot[0]) < 3) m.wear &= ~WEAR.tall;
    const { fell, falls } = battle;
    battle.fell = (q, ...a) => (q === hero ? void Object.assign(q, { health: 2, leg: 0, arm: 0 }) : fell.call(battle, q, ...a));
    battle.falls = (q, ...a) => q !== hero && falls.call(battle, q, ...a);
    return [battle, hero];
  }
  // Sets both up. Yields now and then, for whoever waits before the title.
  *start() {
    this.stands.list.length = 0;
    this.after = this.goes = false;
    [this.battle, this.hero] = this.#battle(0, 7);
    yield 0.05;
    const [end, him] = this.#battle(4000, 23);
    this.end = end;
    this.him = him;
    him.p = this.hero.p; // the same man
    for (let i = 0; i < 200 * 14 && end.over === null; i++) {
      end.update(1 / 14);
      if (i % 24 === 23) yield 0.05 + 0.85 * min(1, i / 1300);
    }
    this.#lay();
    yield 1;
  }
  // ---- the field afterwards
  #lay() {
    const { end, him, up, r } = this,
      lie = end.men.filter(m => m.mode === 'dead' || m.mode === 'hurt'),
      // he stands where most of them lie
      near = (x, z, R) => lie.filter(q => hypot(q.x - x, q.z - z) < R).length;
    let best = -1;
    for (const q of lie)
      for (const [dx, dz] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) {
        const x = q.x + dx,
          z = q.z + dz,
          v = near(x, z, 9) - 6 * near(x, z, 0.95);
        if (v > best) [best, him.x, him.z] = [v, x, z];
      }
    const by = (x, z) => (a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z);
    lie.sort(by(him.x, him.z));
    this.lie = lie;
    // the living among them: who crawls, who sits, who asks
    const WAYS = ['belly', 'back', 'curled', 'sits', 'belly', 'back', 'belly'];
    let n = 0;
    lie.forEach((q, i) => {
      if (i > 60) return;
      const lives = i % 5 < 2 && i > 0;
      if (!lives) return void Object.assign(q, { mode: 'dead', health: 0, went: end.t - 99, lay: r(q.id + 3) < 0.6, lies: q.lies ?? 'back' });
      const lies = WAYS[n++ % WAYS.length];
      Object.assign(q, { mode: 'hurt', lies, health: 0.22 + 0.5 * r(q.id), bleeds: 0, moves: 1, tried: true, t: 9 + 9 * r(q.id + 1), legs: r(q.id + 2) < 0.4 ? 0 : 1, falls: lies === 'belly' ? 'behind' : 'front', rolls: null, lay: true, begs: lies === 'back', went: undefined }); // prettier-ignore
      q.sore ??= { part: 'belly', side: 1 };
      if (lies === 'sits') q.sore = { part: 'leg', side: r(q.id + 4) < 0.5 ? 1 : -1 };
      q.wound = q.sore.part;
    });
    // those still on their feet: some go about with a spear, some limp away
    him.yaw = FIELD.yaw;
    end.tend = 11;
    const up2 = end.men.filter(m => m.mode === 'fight' && m !== him).sort(by(him.x, him.z));
    this.kill = up2.slice(0, 5);
    this.kill.forEach((m, i) => {
      // behind him, where nobody of them gets between him and the camera
      const a = PI + 0.75 * (i - 2),
        R = 7 + 2.5 * i;
      Object.assign(m, { x: him.x + cos(a) * R, z: him.z + sin(a) * R, gear: i % 2 ? GEAR.sword : GEAR.spear, empty: false, foe: null, leg: 0, health: 1, vx: 0, vz: 0, line: null });
    });
    this.limps = up2.slice(5, 14).map((m, i) => {
      const a = PI + 0.42 * (i - 4),
        R = 6.5 + 1.9 * i;
      m.wear &= ~(WEAR.shield | WEAR.tall);
      return { m, holds: i % 3 === 0, x: him.x + cos(a) * R, z: him.z + sin(a) * R, yaw: (m.side ? -PI / 2 : PI / 2) + 0.7 * (r(m.id) - 0.5), v: i === 1 ? 0.52 : 0.4 + 0.25 * r(m.id + 1), lame: r(m.id + 2) < 0.5 ? -1 : 1, stops: i === 1 ? -9 : r(m.id + 3) }; // prettier-ignore
    });
    const gone = new Set([him, ...up2.slice(5, 14)]);
    // the rest have gone after those who ran, or home
    for (const m of up2.slice(14 + (this.touch ? 0 : 6))) gone.add(m);
    end.men = end.men.filter(m => !gone.has(m) && m.mode !== 'gone' && m.mode !== 'flee');
    end.over ??= 0;
    this.#dress(lie);
    // spears that nobody has pulled out, in them and in the ground
    this.stuck = [];
    lie.forEach((q, i) => {
      if (i < 70 && r(q.id + 20) < (i < 25 ? 0.34 : 0.2)) this.#spear(q.x, q.z, q);
    });
    for (let i = 0; i < 12; i++) {
      const a = 6.28 * r(i + 700),
        R = 3 + 16 * r(i + 720);
      this.#spear(him.x + cos(a) * R, him.z + sin(a) * R, null, i);
    }
  }
  #spear(x, z, q, k = 0) {
    const { r, up, people, world } = this,
      s = (q?.id ?? k * 31) + 40,
      a = 6.28 * r(s),
      t = 0.12 + 0.42 * r(s + 1),
      // the way it goes, from the butt to the point
      d = [sin(t) * cos(a), -cos(t), sin(t) * sin(a)],
      p = q?.p ?? this.hero.p,
      look = people.look(world, p, { x, z }),
      h = PI - t,
      ax = [d[2], 0, -d[0]],
      l = hypot(...ax) || 1,
      o = this.stands.throw(look, 'spear', [0, 0, 0], [0, 0, 0], [(ax[0] / l) * sin(h / 2), 0, (ax[2] / l) * sin(h / 2), cos(h / 2)]); // prettier-ignore
    // whoever lies there lies along their own yaw, with the middle of them at x, z
    const back = q ? (q.lies === 'belly' ? -0.35 : 0.35) : 0,
      X = x + (q ? sin(q.yaw) * back : 0),
      Z = z + (q ? cos(q.yaw) * back : 0),
      deep = q ? 0.93 : 0.86;
    Object.assign(o, { gear: GEAR.spear, held: true, of: q, x: X - d[0] * deep, y: up(X, Z) + 0.02 - d[1] * deep, z: Z - d[2] * deep }); // prettier-ignore
    this.stuck.push({ o, q, dx: q ? o.x - q.x : 0, dz: q ? o.z - q.z : 0 });
  }
  // What was done to them, as it is seen: wounds, blood, what is missing of them, and where that lies.
  #dress(lie) {
    const { people, r, up, world, stains, him } = this,
      { gore, wounds } = people,
      list = people.pieces.list;
    people.pieces.list = [];
    let limbs = 0,
      most = this.touch ? 14 : 30;
    lie.forEach((q, i) => {
      const s = q.id,
        h = k => r(s * 3 + k),
        side = q.sore?.side || (h(1) < 0.5 ? -1 : 1),
        part = q.sore?.part in SPOT ? q.sore.part : ['chest', 'belly', 'neck', 'head'][(h(2) * 4) | 0],
        way = [0.7 * -side, -0.5 + h(3), 0.5],
        dead = q.mode === 'dead';
      let off = null;
      if (i > 0 && limbs < most && h(4) < (i < 45 ? 0.36 : 0.12)) {
        const what = dead && h(5) < 0.16 ? 'head' : h(5) < 0.62 ? 'arm' : 'leg';
        off = { what, side: what === 'head' ? 0 : side, low: h(6) < 0.6 };
        limbs++;
      }
      const deep = !off && dead ? { chest: h(7) < 0.4 ? 'shoulder' : null, belly: h(7) < 0.6 ? 'belly' : null, head: h(7) < 0.4 ? 'skull' : null }[part] : null; // prettier-ignore
      for (let k = 0; k < (dead ? 3 : 2); k++)
        gore.struck(q.p, { part: k ? ['chest', 'belly', 'arm'][(h(8 + k) * 3) | 0] : part, side, edge: h(10 + k) < 0.6 }, { at: SPOT[k ? 'chest' : part](side).map((v, c) => v + (k && c < 2 ? 0.2 * (h(12 + k + c) - 0.5) : 0)), way, n: 0.2 + 0.3 * h(14 + k), blunt: false, off: k ? null : off, deep: k ? null : deep }); // prettier-ignore
      if (off) {
        wounds.lose(q.p, off);
        if (off.what === 'arm') q.sore = { part: 'arm', side, cut: true };
        const look = people.look(world, q.p, { x: q.x, z: q.z }),
          kind = off.what === 'head' ? 'head' : off.what + (side > 0 ? 'R' : 'L') + (off.low ? 'low' : ''),
          a = 6.28 * h(20),
          v = 0.8 + 1.8 * h(21),
          o = people.pieces.throw(look, kind, [q.x, up(q.x, q.z) + 0.9, q.z], [cos(a) * v, 1.5, sin(a) * v]);
        if (o && KINDS[kind]) o.gore = gore.piece(q.p, off);
      }
      // under them, and where they came from
      if (hypot(q.x - him.x, q.z - him.z) < 60) {
        stains.add(q.x + 0.4 * (h(30) - 0.5), q.z + 0.4 * (h(31) - 0.5), 0.45 + 0.5 * h(32), this.day - 0.01);
        if (q.mode === 'hurt' && q.lies === 'belly') for (let k = 1; k < 5; k++) stains.add(q.x + sin(q.yaw) * 0.62 * k, q.z + cos(q.yaw) * 0.62 * k, 0.2, this.day - 0.01); // prettier-ignore
      }
    });
    this.pools = stains.list;
    stains.list = [];
    // they lie still by the time one sees them
    for (let i = 0; i < 150; i++) people.pieces.update(1 / 30, up, null, []);
    this.parts = people.pieces.list;
    people.pieces.list = list;
    for (const { m } of this.limps) {
      for (const p of ['chest', 'foreR', 'thighL', 'head']) gore.on(m.p, p, 0.3 + 0.6 * r(m.id + p.length));
      gore.struck(m.p, { part: 'belly', side: 1, edge: true }, { at: SPOT.belly(1), way: [1, 0, 0.3], n: 0.3 });
    }
    for (const m of this.kill) for (const p of ['chest', 'foreR', 'foreL', 'weapon', 'head']) gore.on(m.p, p, 0.75);
  }
  // ---- while it is on the screen
  // The two lines stand there; nothing has begun.
  opens() {
    const { people, battle } = this;
    this.stage.show(true);
    this.after = false;
    this.goes = false;
    Object.assign(this.town.stage.U.uMire.value, { x: FIELD.x, y: FIELD.z, z: 62, w: 0.8 });
    people.pieces.list = [];
    this.field = new Battlefield(people, battle, { near: this.touch ? 40 : 72 });
    people.fray.clear();
    this.eye = null;
  }
  // Everybody runs.
  charge() {
    this.goes = true;
  }
  // It is over.
  falls() {
    const { people, end, stains } = this;
    this.stage.show(true);
    this.field?.stop();
    people.fray.clear();
    people.gore.drops.length = 0;
    this.after = true;
    Object.assign(this.town.stage.U.uMire.value, { x: FIELD.x, y: FIELD.z, z: 75, w: 1 });
    this.hero = this.him;
    this.eye = null; // the camera is with him at once
    this.t = 0;
    people.pieces.list = this.parts;
    const { him } = this,
      { gore } = people;
    him.p.kit = { gear: GEAR.sword, wear: 0 };
    for (const [p, k] of Object.entries({ head: 0.2, chest: 0.45, belly: 0.4, armR: 0.5, foreR: 1, foreL: 0.7, thighL: 0.5, thighR: 0.3, weapon: 1 })) gore.on(him.p, p, k); // prettier-ignore
    gore.struck(him.p, { part: 'head', side: -1, edge: true }, { at: [-0.045, 1.72, -0.1], way: [0.6, -0.6, 0.2], n: 0.12 });
    gore.struck(him.p, { part: 'arm', side: -1, edge: true }, { at: SPOT.arm(-1), way: [0.4, -1, 0.3], n: 0.25 });
    stains.list = this.pools;
    this.field = new Battlefield(people, end, { near: this.touch ? 40 : 90 });
    for (const { m } of this.limps) m.p.kit = { gear: GEAR.none, wear: m.wear };
    for (const m of this.lie) if (m.mode === 'dead') m.lay ??= true;
    this.jobs = this.kill.map((m, i) => ({ m, l: this.lie.filter((q, k) => q.mode === 'hurt' && !q.begs && k % 5 === i % 5 && k > 3) })); // prettier-ignore
    // the first of them goes to somebody who holds up a hand to him
    const beg = (this.beggar = this.lie.find(q => q.begs && hypot(q.x - this.him.x, q.z - this.him.z) > 3.5)),
      m = this.kill[0];
    if (beg) {
      this.jobs[0].l = [];
      beg.kept = true;
      beg.yaw = -PI / 2 + 0.9;
    }
    // nobody else takes that one away before he has come
    const takes = Object.getPrototypeOf(end).takes;
    end.takes = function (who, q, ...how) {
      if (q !== beg || who === m) takes.call(this, who, q, ...how);
    };
    for (const o of this.limps) Object.assign(o, { home: [o.x, o.z] });
  }
  // The one the camera goes with sets out from among the dead when one sees him.
  sets() {
    const o = this.limps[1];
    [o.x, o.z] = o.home;
  }
  // One of them comes to somebody who holds up a hand to him.
  mercy() {
    const { beggar: q } = this,
      m = this.kill[0];
    if (!q) return;
    Object.assign(m, { x: q.x - 3.4, z: q.z + 5.4, takes: null, mode: 'fight' });
    this.jobs[0].l = [q];
    this.jobs[0].wait = 0;
  }
  close() {
    if (this.field) (this.field.stop(), this.people.fray.clear());
    this.stage.show(false);
    this.field = null;
    this.stains.list = [];
    this.people.pieces.list = [];
    this.town.stage.U.uMire.value.w = 0;
  }
  // He has begun a blow that has not landed yet.
  get swings() {
    const { hero: m } = this;
    return !!m?.blow && m.lands > 0.1 && m.lands < 0.24;
  }
  #others(add) {
    if (!this.after) return;
    const { world, him, t } = this;
    for (const o of this.limps) {
      const stops = halts(o, t);
      add(world, o.m.p, { x: o.x, z: o.z, yaw: o.yaw, gear: GEAR.none, act: stops ? 'idle-subtle' : undefined, lame: stops ? 0 : o.lame, manner: { tired: 1, old: 0.55, belly: o.holds ? 0.8 : 0, limp: 0.9 * o.lame } });
    }
    add(world, him.p, { x: him.x, z: him.z, yaw: him.yaw, armed: true, plays: { made: this.#pants(t) }, mouth: 0.35 + 0.3 * sin(t * 4.6), fists: 3 });
  }
  // Out of breath, bent over what hurts, the sword hanging; now and then he looks up at what is there.
  #pants(t) {
    const M = this.people.crowd.moves,
      a = (this.pose ??= new Float64Array(63)),
      out = (this.out ??= new Float32Array(128)),
      breath = sin(t * 4.6),
      up = smooth(2.5, 5, t),
      turn = 0.75 * smooth(5, 8, t) - 1.3 * smooth(11, 15, t),
      bow = -0.52 + 0.3 * up - 0.045 * breath,
      upper = [PART.chest, PART.head, PART.armL, PART.armR, PART.foreL, PART.foreR, PART.handL, PART.handR, PART.grip];
    M.sample('idle-subtle', t, a);
    M.turn(a, upper, bow);
    M.turn(a, [PART.armL, PART.armR, PART.foreL, PART.foreR, PART.handL, PART.handR, PART.grip], -bow * 0.8);
    M.turn(a, [PART.head], 0.05 - 0.25 * (1 - up) + 0.12 * up);
    M.turn(a, [PART.head], turn, 1);
    a[1] -= 0.02 + 0.008 * breath;
    // the left hand on his side
    M.write(a, out, 0);
    M.reach(a, 0, [-0.13, 1.02, -0.17], [-0.9, -0.3, 0.3], out, 0, 0.92);
    return a;
  }
  update(dt) {
    const { people, field, battle, hero, stage } = this;
    if (!field) return;
    this.day += dt / 86400;
    people.world = this.world;
    if (this.after) {
      this.t += dt;
      for (const o of this.limps) {
        if (halts(o, this.t)) continue;
        o.x -= sin(o.yaw) * o.v * dt;
        o.z -= cos(o.yaw) * o.v * dt;
        // round whoever lies there: to the side, never back
        for (const q of this.lie) {
          const dx = o.x - q.x,
            dz = o.z - q.z;
          if (hypot(dx, dz) > 0.9) continue;
          const k = (dx * cos(o.yaw) - dz * sin(o.yaw) < 0 ? -1 : 1) * dt * 0.45;
          o.x += cos(o.yaw) * k;
          o.z -= sin(o.yaw) * k;
        }
      }
      for (const J of this.jobs) {
        if (J.m.takes || J.m.mode !== 'fight') continue;
        if ((J.wait = (J.wait ?? 0) - dt) > 0) continue;
        const q = J.l.shift();
        if (!q) continue;
        if (q.mode !== 'hurt' || q.led) continue;
        this.end.takes(J.m, q, 'ends');
        J.m.takes.blow = { name: J.m.gear === GEAR.spear ? 'spear-thrust' : 'sword-attack', lands: 0.8, up: -0.75 };
        J.wait = 1.6;
      }
      for (const q of this.lie) if (q.mode === 'hurt' && !q.led && q.begs) q.asks = true;
      if (this.beggar?.mode === 'hurt') this.beggar.asks = true;
      // he is not carried off either
      if (this.beggar && !this.kill[0].takes?.q?.begs) this.beggar.spared = true;
      field.update(dt);
      for (const { o, q, dx, dz } of this.stuck) if (q?.mode === 'hurt') ((o.x = q.x + dx), (o.z = q.z + dz));
    } else if (this.goes) {
      if (hero.health < 2) hero.health = 2;
      hero.breath = max(hero.breath, 0.5);
      field.update(dt);
    }
    this.stains.update(dt, this.day);
    people.update(dt, this.day, FAR, true);
    void battle;
    void stage;
  }
  // Where he is, for the camera: it follows a little behind.
  at(dt) {
    const { hero: m } = this,
      e = (this.eye ??= { x: m.x, z: m.z, yaw: m.yaw }),
      k = 1 - Math.exp(-dt * 7);
    e.x += (m.x - e.x) * k;
    e.z += (m.z - e.z) * k;
    e.yaw += wrap(m.yaw - e.yaw) * (1 - Math.exp(-dt * 2.2));
    e.y = this.up(e.x, e.z);
    return e;
  }
  face(x, z) {
    return atan2(this.hero.x - x, this.hero.z - z);
  }
}
