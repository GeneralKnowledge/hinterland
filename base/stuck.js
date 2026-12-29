// What has hit something and stays there: arrows, bolts and throwing spears in people, in shields, in animals, in shields that lie about, and in the ground.
// All of it together is a few lists of numbers and at most two draw calls for each kind of thing, however much there is. What stands in the ground is written
// down once and not looked at again until something is added.
//   const s = stuckIn(stage, mat)                      one for all lands of a game; mat: what things people hold are drawn with (Crowd.held.mat)
//   s.body(people, id, hit, { kind, way, deep })       it stays in somebody, or in their shield (hit.part, as solid.js says it); false: there is no room
//   s.ground({ x, y, z }, way, { kind, deep })         it stands in the ground, a wall or a tree
//   s.lies({ x, y, z }, yaw, { kind })                 it lies there
//   s.beast(bodies, b, { kind, bone, at, way })        it stays in an animal, which keeps it itself (b.shafts)
//   s.held(at, { kind, group, most })                  for what only somebody else can place: at() gives { x, y, z, way }, undefined: not to be seen now, null: gone
//   s.count(people, id)    how many are in somebody    s.load(people, id)     how heavy what is in their shield is, 1: two throwing spears
//   s.pulls(people, id)    all of them drawn out       s.sheds(people, id, piece)   their shield is a thing of its own now (pieces.js), with all that is in it
// Nobody ever looks like a hedgehog. MOST says how many there can be. One more still wounds, and falls to the ground; and in the ground the oldest makes room.
import { Held } from './held.js';
import { WEAR } from './crowd.js';
import { PART } from './moves.js';

const { hypot, sin, cos, min, sqrt } = Math;
export const MOST = { body: 4, plates: 2, shield: 5, darts: 2, beast: 3, people: 160, ground: 240 };
export const LOAD = { shaft: 0.05, bolt: 0.04, dart: 0.5 };
// thing: which of held.js it is; long: from its end to its point; deep: how much of that is inside; seen: from how far off it is worth drawing
export const KINDS = {
  shaft: { thing: 'shaft', long: 0.74, deep: 0.18, ground: 0.12, seen: 75, r: 0.012 },
  bolt: { thing: 'bolt', long: 0.36, deep: 0.1, ground: 0.09, seen: 50, r: 0.012 },
  dart: { thing: 'dart', long: 1.45, deep: 0.24, ground: 0.2, seen: 130, r: 0.02 },
};
const HEALS = 25, // seconds after a fight until somebody who lives has got them out
  LOOK = 1.5; // and how often anybody asks

export const stuckIn = (stage, mat) => {
  const s = stage.root ?? stage;
  return (s.stuck ??= new Stuck(s, mat));
};
// How something is turned that points along way: the frame that Held wants.
const frame = ([x, y, z], [a, b, c], l = hypot(a, b, c) || 1) => {
  const Y = [a / l, b / l, c / l],
    h = hypot(Y[0], Y[2]),
    X = h > 1e-3 ? [Y[2] / h, 0, -Y[0] / h] : [1, 0, 0];
  return { at: [x, y, z], X, Y, Z: [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]] }; // prettier-ignore
};
const spin = (q, [x, y, z]) => {
  const a = 2 * (q[1] * z - q[2] * y),
    b = 2 * (q[2] * x - q[0] * z),
    c = 2 * (q[0] * y - q[1] * x);
  return [
    x + q[3] * a + q[1] * c - q[2] * b,
    y + q[3] * b + q[2] * a - q[0] * c,
    z + q[3] * c + q[0] * b - q[1] * a,
  ];
};

export class Stuck {
  constructor(stage, mat) {
    Object.assign(this, { stage, mat, list: [], still: [], beasts: new Map(), air: new Set(), seen: 0, look: 0, t: 0, n: 0 }); // prettier-ignore
    this.stale = true;
    stage.before?.push(() => this.draw());
  }
  // ---- putting it there
  #of(people, id, board) {
    return this.list.filter(o => o.people === people && o.id === id && (board === undefined || !!o.board === board)); // prettier-ignore
  }
  #add(o) {
    o.n = this.n++;
    o.since = this.t;
    this.list.push(o);
    if (this.list.length > MOST.people) this.list.shift();
    return o;
  }
  // hit: { part, side, x, y, z }; way: [x, y, z] the way it flies.
  body(people, id, hit, { kind = 'shaft', way, deep = KINDS[kind].deep, wear = 0, man = null }) {
    const board = hit.part === 'shield',
      l = this.#of(people, id, board);
    if (board ? l.length >= MOST.shield || (kind === 'dart' && l.filter(o => o.kind === kind).length >= MOST.darts) : l.length >= (wear & WEAR.plates ? MOST.plates : MOST.body)) return false; // prettier-ignore
    const back = KINDS[kind].long - deep,
      on = people.crowd?.fix(id, board ? hit.part : (hit.bone ?? hit.part), hit.side, { x: hit.x - way[0] * back, y: hit.y - way[1] * back, z: hit.z - way[2] * back }, way); // prettier-ignore
    return on ? this.#add({ ...on, kind, people, id, board, man }) : false;
  }
  ground(p, way, { kind = 'shaft', deep = KINDS[kind].ground, ...more } = {}) {
    const back = KINDS[kind].long - deep;
    return this.#stands({ kind, ...more, ...frame([p.x - way[0] * back, p.y - way[1] * back, p.z - way[2] * back], way) }); // prettier-ignore
  }
  lies(p, yaw, { kind = 'shaft', ...more } = {}) {
    const way = [-sin(yaw), 0.02, -cos(yaw)],
      half = KINDS[kind].long / 2;
    return this.#stands({ kind, flat: true, ...more, ...frame([p.x - way[0] * half, p.y + KINDS[kind].r, p.z - way[2] * half], way) }); // prettier-ignore
  }
  #stands(o) {
    this.still.push(o);
    if (this.still.length > MOST.ground) this.still.shift();
    this.stale = true;
    return o;
  }
  beast(bodies, b, o) {
    const l = (b.shafts ??= []);
    if (o) l.push(o);
    if (l.length > MOST.beast) l.shift();
    if (l.length) this.beasts.set(b, { bodies, seen: this.t });
  }
  held(at, { kind = 'shaft', group, most = MOST.body, ...more }) {
    const l = this.list.filter(o => o.group === group);
    if (l.length >= most) return null;
    return this.#add({ kind, group, held: at, ...more });
  }
  group(name) {
    return this.list.filter(o => o.group === name);
  }
  // Whoever held them has let go: they are gone, or, with a piece, they lie there with it. at.local says where they are on it.
  drops(name, piece, pieces, turn = v => v) {
    for (const o of this.group(name)) {
      if (!piece || !o.held.local) this.take(o);
      else Object.assign(o, { held: null, group: null, piece, pieces, at: turn(o.held.local.at), way: turn(o.held.local.way) }); // prettier-ignore
    }
  }
  // ---- asking, and taking it away
  count(people, id) {
    return this.#of(people, id, false).length;
  }
  load(people, id) {
    return this.#of(people, id, true).reduce((n, o) => n + LOAD[o.kind], 0);
  }
  pulls(people, id) {
    const l = this.#of(people, id, false);
    if (l.length) this.list = this.list.filter(o => !l.includes(o));
    return l.length;
  }
  // An arm or a leg has come off, and what was in it falls down with it. off: { what, side, low }, as wounds.js has it.
  loses(people, id, { what, side, low }) {
    const s = side > 0 ? 'R' : 'L',
      gone = { arm: low ? ['fore', 'hand'] : ['arm', 'fore', 'hand'], leg: low ? ['shin', 'foot'] : ['thigh', 'shin', 'foot'] }[what]?.map(p => PART[p + s]) ?? (what === 'head' ? [PART.head] : []); // prettier-ignore
    for (const o of this.#of(people, id, false)) {
      if (!gone.includes(o.part)) continue;
      const p = this.#where(o);
      this.take(o);
      if (p)
        this.lies({ x: p.at[0], y: people.land.up(p.at[0], p.at[2]), z: p.at[2] }, o.n, { kind: o.kind });
    }
  }
  take(o) {
    for (const k of ['list', 'still']) {
      const i = this[k].indexOf(o);
      if (i < 0) continue;
      this[k].splice(i, 1);
      if (k === 'still') this.stale = true;
      return true;
    }
    return false;
  }
  // Where somebody's shield went, everything in it goes too: it was fixed to the arm, and a shield that lies about is turned about its own middle.
  sheds(people, id, piece) {
    const l = this.#of(people, id, true),
      t = piece?.look?.tall ?? 1;
    for (const o of l) {
      if (!piece) this.take(o);
      else Object.assign(o, { people: null, id: null, board: false, piece, pieces: people.pieces, at: o.at.map((v, i) => (v - piece.K.mid[i]) * t) }); // prettier-ignore
    }
    return l.length;
  }
  // A shield is picked up again: whoever does it pulls them out first.
  bares(piece) {
    this.list = this.list.filter(o => o.piece !== piece);
  }
  // The nearest thing of a kind that can be pulled out of the ground, or out of a shield that lies there.
  near(kind, x, z, r) {
    let best = null;
    const ask = (o, p) => {
      const d = p ? hypot(p.at[0] - x, p.at[2] - z) : r;
      if (d < r) ((r = d), (best = o));
    };
    for (const o of this.still) if (o.kind === kind) ask(o, o);
    for (const o of this.list) if (o.kind === kind && o.piece) ask(o, this.#where(o));
    return best && { o: best, d: r };
  }
  // people: only what is in those; nothing: all of it.
  clear(people) {
    this.list = people ? this.list.filter(o => o.people !== people && o.pieces !== people.pieces) : [];
    if (!people) ((this.still = []), this.beasts.clear());
    this.stale = true;
  }
  // The ground of a battlefield that was only borrowed is swept.
  sweep(x, z, r) {
    this.still = this.still.filter(o => hypot(o.at[0] - x, o.at[2] - z) > r);
    this.stale = true;
  }
  // ---- where each of them is now, or nothing
  #where(o) {
    if (o.held) {
      const s = o.held();
      if (s === null) o.gone = true;
      return s ? frame([s.x, s.y, s.z], s.way) : null;
    }
    if (o.piece) {
      const { piece: p } = o,
        a = spin(p.q, o.at);
      return frame([p.x + a[0], p.y + a[1], p.z + a[2]], spin(p.q, o.way));
    }
    const s = o.people.crowd.stuck(o.id, o);
    return s ? frame([s.x, s.y, s.z], s.way) : null;
  }
  // Those who live get them out when it is over; the dead keep them for as long as they lie there. Shields that are gone take theirs along.
  #tends() {
    const out = new Set();
    this.list = this.list.filter(o => {
      if (o.gone) return false;
      if (o.held) return true;
      if (o.piece) return o.pieces.list.includes(o.piece);
      const { people, id, man } = o,
        fights = people.fray?.has(id) || (man && man.battle.over === null);
      if (man ? man.mode === 'dead' || man.mode === 'hurt' : people.lying?.some(l => l.how.id === id))
        return true;
      if (fights) return ((o.since = this.t), true);
      if (this.t - o.since < HEALS) return true;
      out.add(o);
      return false;
    });
    // and drop them where they stand
    for (const o of out) {
      const w = o.people.crowd.known?.get(o.id);
      if (w && o.people.land) this.lies({ x: w.x + 0.4 * sin(o.n * 2.4), z: w.z + 0.4 * cos(o.n * 2.4), y: o.people.land.up(w.x, w.z) }, o.n * 1.7, { kind: o.kind }); // prettier-ignore
    }
    for (const [b, e] of this.beasts) if (!b.shafts?.length || this.t - e.seen > 90) this.beasts.delete(b);
  }
  update(dt) {
    this.t += dt;
    if ((this.look -= dt) > 0) return;
    this.look = LOOK;
    this.#tends();
  }
  #put(on, kind, T) {
    on.add(KINDS[kind].thing, T);
    this.seen++;
  }
  draw() {
    const { eye } = this.stage,
      now = performance.now();
    this.update(min(0.1, (now - (this.was ?? now)) / 1e3));
    this.was = now;
    if (!this.mat || !(this.list.length || this.still.length || this.beasts.size || this.air.size || this.moving)) return; // prettier-ignore
    const near = (T, kind) => hypot(T.at[0] - eye.x, T.at[2] - eye.z) < KINDS[kind].seen;
    this.moving ??= new Held(this.stage, this.mat, MOST.people + 160);
    this.standing ??= new Held(this.stage, this.mat, MOST.ground);
    const M = this.moving;
    this.seen = 0;
    M.begin();
    for (const o of this.list) {
      const T = this.#where(o);
      if (T && near(T, o.kind)) this.#put(M, o.kind, T);
    }
    for (const [b, e] of this.beasts) {
      const { at: A } = e.bodies;
      if (!e.bodies.drawn || !e.bodies.rowOf.has(b)) continue;
      e.seen = this.t;
      for (const o of b.shafts) {
        const m = e.bodies.bone(b, o.bone, (this.m ??= new e.bodies.m.constructor()))?.elements;
        if (!m) continue;
        const [x, y, z] = o.at,
          [a, d, c] = o.way,
          T = frame(
            [m[0] * x + m[4] * y + m[8] * z + m[12] + A.x, m[1] * x + m[5] * y + m[9] * z + m[13] + A.y, m[2] * x + m[6] * y + m[10] * z + m[14] + A.z], // prettier-ignore
            [m[0] * a + m[4] * d + m[8] * c, m[1] * a + m[5] * d + m[9] * c, m[2] * a + m[6] * d + m[10] * c],
          );
        // drawn at its own size, and as deep in as it went, in a large animal and in a small one
        if (near(T, o.kind)) this.#put(M, o.kind, T);
      }
    }
    for (const f of this.air) f((x, y, z, vx, vy, vz, kind = 'shaft') => {
      const l = sqrt(vx * vx + vy * vy + vz * vz) || 1,
        k = KINDS[kind].long / l;
      this.#put(M, kind, frame([x - vx * k, y - vy * k, z - vz * k], [vx, vy, vz], l));
    }); // prettier-ignore
    M.end();
    // the eye is always the middle of the picture, and that has been seen to for this one already
    for (const k of M.kinds.values()) k.o.position.set(0, 0, 0);
    this.seen += min(this.still.length, MOST.ground);
    const S = this.standing;
    if (!this.stale && hypot(S.base.x - eye.x, S.base.z - eye.z) < 60) return;
    this.stale = false;
    S.begin();
    for (const o of this.still) S.add(KINDS[o.kind].thing, o);
    S.end();
    for (const k of S.kinds.values()) k.o.position.set(0, 0, 0);
  }
}
