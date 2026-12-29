// A great funeral as one sees it: who carries, marches, weeps and speaks. Where everybody walks is base/funeral.js, and what comes after it when they have had enough is
// base/backlash.js; the way through the streets is rites.js. Here it gets people of this town, in the clothes of that day, a coffin, a pyre, a camera, and words.
import { Mason } from 'base/blocks.js';
import { Crowd, Throng, GEAR, WEAR } from 'base/crowd.js';
import { Funeral } from 'base/funeral.js';
import { Backlash } from 'base/backlash.js';
import { bier, coffin, dais, pyre, stand } from 'base/bier.js';
import { Line } from 'base/makeway.js';
import { Flame } from 'base/flame.js';
import { Puffs } from 'base/water.js';
import { habit } from 'base/moves.js';
import { USES } from 'base/uses.js';
import { outfit, inOne } from 'base/clothes.js';
import { stature } from 'base/stature.js';
import { hash, lerp, smooth } from 'base/random.js';
import { carried } from './rites.js';
import { speech } from './kings.js';
import { alive } from './past.js';

const { hypot, floor, min, max, sin, cos, PI, sqrt, atan2, round, abs } = Math,
  HIGH = 0.75,
  FLAMES = 11,
  TORCHES = 6,
  BLACK = 0x1b191e, // for one of the court; for a preacher cloth as it comes from the loom, because everybody has some
  UNDYED = 0xe6dfcd,
  CLIPS = ['idle-a', 'idle-subtle', 'idle-foldarms', 'idle-talking', 'idle-listening', 'walk', 'walk-relaxed', 'walk-female', 'walk-formal', 'jog', 'sprint', 'pray', 'singing', 'fixing-kneeling', 'sit-ground-idle']; // prettier-ignore

// The dead, in words: their name and what is truly known of them.
function words(past, r, homes) {
  const { e, king } = r;
  if (king) return speech(past, king, homes);
  if (e.kind === 'martyr') {
    const began = past.tale.findLast(p => p.kind === 'preacher' && p.year < e.year && p.text.startsWith(e.who) && /begins/.test(p.text)); // prettier-ignore
    return [
      `${e.who} buried our dead when nobody else would touch them.`,
      began ? `For ${e.year - began.year} years we heard the same thing at the gate: that nobody is worth more than anybody.` : 'You all know what was said at the gate.', // prettier-ignore
      'Yesterday morning somebody found the body at the foot of the wall.',
      'We all know who wished it. They know that we know.',
      `There are ${e.many} of us here. Count them in that hall.`,
      'Now give the fire what is the fire’s.',
    ];
  }
  const n = e.text.match(/(\d+) poorest/)?.[1],
    age = e.text.match(/dies at (\d+)/)?.[1];
  return e.fed
    ? [`Nobody told ${e.who} to do it.`, `${n} houses had bread every winter. I have lived in one of them.`, 'She did not send somebody. She came herself, and asked what the children were called.', e.riot ? 'I am told that the bread stops tomorrow.' : 'I am told that the bread will go on. We shall see that it does.'] // prettier-ignore
    : [`${e.who} was ${age} years old.`, 'There were plans for the day of the crown. The cloth for it had been bought.', 'It is the same cloth. That is all I can say.']; // prettier-ignore
}
export const named = r => (r.king ? `${r.king.title} ${r.king.name}` : r.e.kind === 'martyr' ? `${r.e.who} the preacher` : `${r.e.fed ? 'Queen' : r.e.she ? 'Princess' : 'Prince'} ${r.e.who}`); // prettier-ignore

export class Burial {
  constructor({ stage, past, homes, touch, brief }, rite) {
    Object.assign(this, { stage, past, homes, rite, t: 0, put: new Map(), was: new Map() });
    const c = (this.c = carried(past, rite)),
      { e } = rite,
      count = past.count[max(0, rite.year - 1)],
      one = past.union !== null && rite.year >= past.union,
      lives = one ? count[0] + count[1] : count[rite.town],
      pyred = (this.pyred = e.kind === 'martyr'),
      dear = pyred ? 1 : e.fed ? 0.95 : rite.king ? 0.2 + 0.7 * rite.king.just : 0.65,
      many = pyred ? e.many : round(lives * (0.25 + 0.7 * dear));
    this.dear = dear;
    this.cloth = pyred ? UNDYED : BLACK;
    this.line = new Line(c.pts);
    const P = this.#beside(c.pts, c.halt);
    this.middle = P.slice(0, 2);
    // who there is: numbers of their own, the first few with a task
    const n = min(touch ? 170 : 420, many),
      f = pyred ? 10 : lives > 220 ? 16 : 8,
      take = (from, k) => Array.from({ length: k }, (_, i) => from + i);
    this.folk = [];
    const parts = { bearers: take(0, 6), front: take(6, f), back: take(30, f - 4), kin: take(50, pyred ? 3 : 5), court: pyred ? [] : take(60, lives > 400 ? 8 : 5), speaker: 70 }; // prettier-ignore
    for (const [k, l] of Object.entries(parts)) for (const i of [l].flat()) this.#one(i, k);
    const D = this.#dais(P),
      wide = s => {
        const [x, z, fx, fz] = this.line.at(max(0, min(this.line.long, s)));
        return c.sq.wide(x, z, fx, fz, hypot(x - this.middle[0], z - this.middle[1]) < 14 ? 6 : 3.1);
      };
    this.speech = words(past, rite, lives);
    const watch = this.#watch(n, wide, D);
    this.up = (x, z) => this.#floor(x, z);
    const fun = (this.f = new Funeral({
      id: rite.year,
      way: c.pts,
      up: this.up,
      wide,
      kind: pyred ? 'pyre' : rite.king || (e.fed && dear) ? 'coffin' : 'bier',
      halt: c.halt,
      says: this.speech.length * 5.2,
      dais: D,
      ...parts,
      watch,
      armed: !pyred,
      burns: 240,
    }));
    this.#angry(fun);
    this.long = max(fun.long, this.b ? this.b.from + this.b.long : 0);
    const { U } = homes;
    stage.moves && (this.crowd = Burial.crowd ??= new Crowd(stage, { max: touch ? 44 : 78, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce, mat: homes.mat })); // prettier-ignore
    this.most = touch ? 44 : 78;
    this.throng = Burial.throng ??= new Throng(stage, stage.moves, CLIPS, { max: 440, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce }); // prettier-ignore
    this.fires = Burial.fires ??= [
      ...Array.from({ length: FLAMES }, (_, i) => new Flame(stage, [1.3 + 0.5 * hash(i, 1, 2646), 1.7 + 0.9 * hash(i, 2, 2646)])), // prettier-ignore
      ...Array.from({ length: TORCHES }, () => new Flame(stage, [0.42, 0.5], { bare: true })),
    ];
    this.smoke = Burial.smoke ??= new Puffs(stage, 46, 9);
    this.shots = this.#shots();
    // within a longer film only what one has to see of it
    if (brief) {
      const says = this.shots.filter(q => q.say.startsWith('“')),
        some = pyred ? [says[0], says.at(-3), says.at(-1)] : [says[0], says.at(-1)];
      this.shots = this.shots.filter(
        (q, i) => (i > 0 || q.to - q.from > 9) && (!says.includes(q) || some.includes(q)),
      );
    }
  }
  // Somebody of this town, and what they have on that day.
  #one(i, task) {
    const h = n => hash(i, this.rite.year, 4600 + n),
      { cloth, dear, pyred } = this,
      soldier = task === 'guard' || (!pyred && (task === 'front' || task === 'back')),
      court = task === 'court' || (task === 'speaker' && !pyred),
      sex = soldier || task === 'bearers' ? 0 : +(h(1) < 0.5),
      age = task === 'watch' ? 8 + 58 * h(2) : court ? 40 + 30 * h(2) : task === 'kin' && !pyred ? 14 + 40 * h(2) : 20 + 25 * h(2), // prettier-ignore
      p = { id: 7000 + i, sex, name: null },
      rank = court || (task === 'kin' && !pyred) ? 0.95 : soldier ? 0.5 : min(1, 0.75 * h(3) ** 1.6 + 0.05),
      { fit } = outfit(p.id, { trade: soldier || task === 'bearers' ? 'guard' : undefined, rank, sex, age, family: floor(p.id / 3), armed: soldier }), // prettier-ignore
      // some have no black, and some have none for this one
      same = !soldier && (task !== 'watch' || (age > 12 && h(4) < (pyred ? 0.92 : (0.15 + 0.75 * dear) * (0.35 + 0.65 * smooth(0.1, 0.5, rank))))); // prettier-ignore
    return (this.folk[i] = { i, id: p.id, task, soldier, tall: stature(p, age), folk: this.rite.town, tone: h(5), hood: 0, stoop: age > 56 ? 0.2 * h(6) : 0, fit: same ? inOne(p.id, fit, cloth) : fit, age }); // prettier-ignore
  }
  #beside(pts, s) {
    return new Line(pts).at(s);
  }
  // Underfoot: the ground, or the bridge.
  #floor(x, z) {
    const { past } = this;
    if (past.land.wet(x, z) > 2.6) return past.y(x, z);
    this.bridges ??= past.ways.filter(w => alive(w, this.rite.year));
    let y = past.y(x, z);
    for (const r of [4, 8, 12, 16])
      for (let i = 0; i < 8; i++) y = max(y, past.y(x + r * cos(i * 0.785), z + r * sin(i * 0.785)));
    return min(y, past.land.level(x) + 3) + 0.12;
  }
  #dais([x, z, fx, fz]) {
    const { sq } = this.c,
      l = [1, -1].flatMap(s => (this.pyred ? [5.4, 6.4] : [3.4, 4.6]).map(v => [x - fz * s * v + fx * 1.2, z + fx * s * v + fz * 1.2])), // prettier-ignore
      [X, Z] = l.find(p => sq.open(...p) && sq.open(p[0] + 1, p[1]) && sq.open(p[0] - 1, p[1])) ?? l[0];
    return { x: X, z: Z, yaw: atan2(X - (x - fx * 5), Z - (z - fz * 5)), high: HIGH, y: this.past.y(X, Z) };
  }
  // Along the streets in rows, and round the place where it halts.
  #watch(n, wide, D) {
    const { c, line, middle: M, pyred, dear, rite } = this,
      taken = new Set(),
      cell = (x, z) => floor(x / 0.75) * 4096 + floor(z / 0.75),
      room = (x, z) => !taken.has(cell(x, z)) && c.sq.open(x, z) && hypot(x - D.x, z - D.z) > 2.2,
      passes = (x, z) => {
        const o = line.of(x, z, 3);
        return o && abs(o[1]) < 2.3;
      },
      l = [];
    for (let i = 100; i < 100 + n; i++) {
      const h = k => hash(i, rite.year, 4650 + k);
      let at = null;
      for (let k = 0; k < 16 && !at; k++) {
        const u = q => h(10 + k * 4 + q);
        if (h(1) < (pyred ? 0.3 : 0.5)) {
          const s = 9 + u(0) * (line.long * (pyred ? 1 : 0.93) - 14);
          if (abs(s - c.halt) < 6) continue;
          const v = wide(s) + 0.1 - 0.62 * floor(u(1) * 3) - 0.2 * u(2),
            [x, z, fx, fz] = line.at(s),
            q = u(3) < 0.5 ? -1 : 1,
            X = x - fz * v * q,
            Z = z + fx * v * q;
          if (v > 1.75 && room(X, Z)) at = { x: X, z: Z, yaw: atan2(X - x, Z - z), s };
        } else {
          const a = u(0) * 2 * PI,
            r = (pyred ? 8.6 : 4.4) + 10 * sqrt(u(1)) * (0.45 + 0.55 * u(2)),
            X = M[0] + cos(a) * r,
            Z = M[1] + sin(a) * r;
          if (room(X, Z) && !passes(X, Z)) at = { x: X, z: Z };
        }
      }
      if (!at) continue;
      taken.add(cell(at.x, at.z));
      this.#one(i, 'watch');
      l.push({ id: i, ...at, joins: at.s < c.halt - 8 && h(2) < 0.35 + 0.5 * dear, fond: min(1, max(0, dear + 0.5 * (h(3) - 0.5))) }); // prettier-ignore
    }
    return l;
  }
  // After a murder to the hall of the masters, with fire; when the bread stops to the nearest baker, with stones.
  #angry(f) {
    const { past, rite, c, middle: M } = this,
      { e, year } = rite;
    this.b = null;
    if (e.kind !== 'martyr' && !e.riot) return;
    const q = e.kind === 'martyr' ? past.places.find(p => p.id === e.hall) : past.places.filter(p => alive(p, year) && p.trade === 'baker' && p.town === rite.town).sort((a, b) => hypot(a.x - M[0], a.z - M[1]) - hypot(b.x - M[0], b.z - M[1]))[0]; // prettier-ignore
    if (!q) return;
    // to whichever side of it there is most room before
    const room = [0, 1, 2, 3].map(i => {
        const yaw = q.yaw + (i * PI) / 2,
          [w, d] = i & 1 ? [q.deep, q.wide] : [q.wide, q.deep];
        let n = i ? 0 : 6;
        for (let r = 1.5; r < 15; r += 1.5) for (let v = -w / 2 - 2; v <= w / 2 + 2; v += 1.5) n += c.sq.open(q.x + sin(yaw) * (d / 2 + r) + cos(yaw) * v, q.z + cos(yaw) * (d / 2 + r) - sin(yaw) * v) ? 1 : 0; // prettier-ignore
        return { n, yaw, wide: w, deep: d };
      }),
      side = room.sort((a, b) => b.n - a.n)[0];
    const burns = e.kind === 'martyr',
      from = burns ? f.T.lit + 60 : f.T.on + 4,
      front = [q.x + sin(side.yaw) * (side.deep / 2 + 3), q.z + cos(side.yaw) * (side.deep / 2 + 3)],
      way = c.sq.between(M, front);
    if (!way) return;
    const who = [...f.who].filter(([id, w]) => w.role === 'watch' && this.folk[id].age > 13 && hash(id, year, 4640) < (burns ? 0.6 : 0.3)).map(([id]) => [id, f.at(id, from)]).filter(([, o]) => o).slice(0, burns ? 110 : 50).map(([id, o]) => ({ id, x: o.x, z: o.z, yaw: o.yaw })), // prettier-ignore
      guard = burns ? [90, 91, 92, 93, 94, 95] : [];
    for (const i of guard) this.#one(i, 'guard');
    this.at = {
      x: q.x,
      z: q.z,
      yaw: side.yaw,
      wide: side.wide,
      deep: side.deep,
      tall: burns ? 6.5 : 3,
      in: side.deep / 2,
    };
    this.b = Object.assign(new Backlash({ id: year, way, up: this.up, who, guard, at: this.at, level: burns ? 2 : 1, held: false, tall: this.at.tall, free: (x, z) => c.sq.open(x, z) }), { from, line: new Line(way) }); // prettier-ignore
  }

  // ---------------------------------------------------------------- the camera
  // What is shown of it, shot by shot: [{ from, to (seconds of the funeral), say, see(t) → { x, y, z, at: [x, y, z] } }]
  #shots() {
    const { f, line, past, c, b, rite } = this,
      { T } = f,
      l = [],
      up = this.up,
      on = (s, h) => {
        const [x, z] = line.at(max(0, min(line.long, s)));
        return [x, up(x, z) + h, z];
      },
      // the same point, some seconds sooner and later, so that the camera does not turn with every bend
      soft = (s, h) => [-3, -1.5, 0, 1.5, 3].map(d => on(s + d, h)).reduce((a, p) => a.map((v, i) => v + p[i] / 5), [0, 0, 0]), // prettier-ignore
      far = t => line.of(f.body(t).x, f.body(t).z, 6)?.[0] ?? 0,
      shot = (from, long, say, see) => (
        (from = max(from, l.at(-1)?.to ?? 0)),
        l.push({ from, to: from + long, say, see })
      ),
      body = t => {
        const B = f.body(t);
        return [B.x, B.y - 0.2, B.z];
      },
      who = named(rite),
      goes = T.halt - T.out,
      D = f.dais,
      dir = [-sin(D.yaw), -cos(D.yaw)];
    // before them, going backwards, from the first moment on when there is room for that: not under somebody's upper floor
    const before = t => far(t) + f.ahead + 5,
      room = t => min(...[0, 3, 6, 9].flatMap(d => [0, -4, -8].map(e => { const [x, z, fx, fz] = line.at(max(0, min(line.long - 1, before(t + d) + e))); return min(3, c.sq.wide(x, z, fx, fz, 3.2)); }))), // prettier-ignore
      start = [4, 9, 14, 19, 25, 31, 38, 45].map(d => T.out + d).filter((t, i) => !i || t < T.out + goes * 0.3).reduce((a, t) => (room(t) > room(a) + 0.35 ? t : a)), // prettier-ignore
      opens = room(start) > 1.5, // if not, one sees them first from the side
      first = rite.king
        ? `${who} is carried out of the house on the hill`
        : this.pyred
          ? `${who} is carried to the market, in the open`
          : `${who} is carried down into the town`;
    if (opens) shot(start, 9, first, t => ({ p: soft(before(t), 1.75), at: body(t) })); // prettier-ignore
    // from the edge of the street, as they go by
    const by = q => {
        const s = T.out + goes * q,
          [x, z, fx, fz] = line.at(min(line.long - 1, far(s + 5) + 1));
        return { s, x, z, fx, fz, v: c.sq.wide(x, z, fx, fz, 3.6) * 0.9 };
      },
      // where there is most room to stand; and where there is none, over their heads
      { s: s1, x: sx, z: sz, fx, fz, v } = [0.45, 0.4, 0.5, 0.35, 0.55, 0.3, 0.6, 0.25, 0.65].map(by).reduce((a, b) => (b.v > a.v + 0.3 ? b : a)), // prettier-ignore
      side = [sx - fz * v, up(sx, sz) + (v < 2.4 ? 3.3 : 1.62), sz + fx * v];
    shot(s1, 10, !opens ? first : this.pyred ? 'Everybody has come in cloth nobody has dyed' : rite.king ? 'Soldiers go before the coffin, the council behind it' : 'Nobody has opened a shop today', t => ({ p: side, at: body(t) })); // prettier-ignore
    // from above, into the market
    const M = this.middle,
      high = this.#free(M);
    shot(T.halt - 14, 11, 'On the market it is set down', t => ({ p: [high[0], high[1] + (t - T.halt) * 0.12, high[2]], at: [M[0], up(...M) + 0.5, M[1]] })); // prettier-ignore
    // the speech: whoever speaks, those who listen, and again
    const says = f.says / this.speech.length,
      near = [D.x + dir[0] * 4.6 - dir[1] * 1.7, D.y + 1.9, D.z + dir[1] * 4.6 + dir[0] * 1.7],
      over = [D.x - dir[0] * 2.4 + dir[1] * 1.3, D.y + HIGH + 2.9, D.z - dir[1] * 2.4 - dir[0] * 1.3],
      wide = [D.x + dir[0] * 10 + dir[1] * 3, D.y + 3.7, D.z + dir[1] * 10 - dir[0] * 3];
    for (let i = 0; i < this.speech.length; i++) {
      const u = i % 3;
      shot(T.says + i * says, says, `“${this.speech[i]}”`, t => u === 0 ? { p: near, at: [D.x, D.y + HIGH + 1.5, D.z] } : u === 1 ? { p: over, at: [M[0] + dir[0] * 3, D.y + 1.1, M[1] + dir[1] * 3] } : { p: wide.map((w, k) => w + 0.05 * (t - T.says) * (k === 0 ? dir[1] : k === 2 ? -dir[0] : 0)), at: [D.x, D.y + 1.6, D.z] }); // prettier-ignore
    }
    if (this.pyred) {
      const B = f.body(T.halt + 9),
        a = atan2(high[0] - M[0], high[2] - M[1]);
      shot(T.lit - 5, 13, 'One of those who loved them brings the fire', () => ({ p: [M[0] + sin(a) * 5.6, up(...M) + 1.9, M[1] + cos(a) * 5.6], at: [B.x, B.y - 0.3, B.z] })); // prettier-ignore
      shot(T.lit + 40, 9, `${rite.e.many} people, and nobody goes home`, () => ({
        p: high,
        at: [M[0], up(...M) + 1.5, M[1]],
      }));
    } else
      shot(T.on + 3, 9, 'Then it goes on, to the church', t => ({
        p: soft(far(t) - f.behind - 5, 3.7),
        at: soft(far(t) + 3, 1),
      }));
    if (b) {
      const A = this.at,
        o = b.from,
        [ox, oz] = [sin(A.yaw), cos(A.yaw)],
        y = up(A.x + ox * (A.in + 5), A.z + oz * (A.in + 5)),
        hall = [A.x + ox * A.in, y + A.tall * 0.45, A.z + oz * A.in],
        burns = b.level > 1,
        away = this.#sees(hall, [ox, oz]),
        nearer = this.#sees(hall, [ox, oz], away);
      shot(o + b.there * 0.45, 8, burns ? 'And then somebody walks towards the hall of the masters' : 'The bread stops tomorrow, somebody says', t => { const [x, z] = b.line.at(min(b.line.long, 1.5 * (t - o) * 0.8 + 9)); return { p: [x, up(x, z) + 2.3, z], at: [M[0], up(...M) + 1.2, M[1]] }; }); // prettier-ignore
      shot(o + b.there + 12, 9, burns ? 'Six men stand before it' : 'The shutters of the baker are torn off', () => ({ p: away, at: hall })); // prettier-ignore
      if (burns) {
        shot(o + b.lit + 2, 11, 'The same torches', () => ({ p: nearer, at: hall }));
        shot(o + b.lit + 58, 12, 'By morning it is four walls. It takes years to build it again', t => ({ p: [away[0], away[1] + 0.35 * (t - o - b.lit - 58), away[2]], at: [hall[0], hall[1] + 1, hall[2]] })); // prettier-ignore
      }
    } else {
      const C = c.to;
      if (C && !this.pyred) shot(T.open - 6, 9, rite.king ? `So ends the reign of ${who}` : `${who} is left in the church`, t => ({ p: soft(far(t) - 7, 3.6), at: [body(t)[0], body(t)[1] + 0.6, body(t)[2]] })); // prettier-ignore
    }
    return l;
  }
  // From where the front of a house can be seen, some way off and with nothing between; not: somewhere else than there. If there is no such place, from above the roofs.
  #sees([X, , Z], [ox, oz], not) {
    const { sq } = this.c;
    let best = null;
    for (let r = 7; r < 24; r += 1.5)
      for (let i = -5; i <= 5; i++) {
        const a = i * 0.22,
          [dx, dz] = [ox * cos(a) + oz * sin(a), oz * cos(a) - ox * sin(a)],
          p = [X + dx * r, Z + dz * r];
        if (!sq.open(...p) || !sq.clear([X + dx * 2.5, Z + dz * 2.5], p)) continue;
        const v =
          -abs(r - 14) - abs(abs(i) - 2) + (not ? 0.5 * min(8, hypot(p[0] - not[0], p[1] - not[2])) : 0);
        if (!best || v > best.v) best = { v, p };
      }
    if (!best)
      return [X + ox * 17 + (not ? 6 * oz : 0), this.up(X, Z) + 11, Z + oz * 17 - (not ? 6 * ox : 0)];
    return [best.p[0], this.up(...best.p) + (not ? 2 : 2.7), best.p[1]];
  }
  // A place above the roofs from which the market can be seen: on the side where most of it is open.
  #free([x, z]) {
    let best = null;
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8;
      let n = 0;
      for (let r = 4; r < 24; r += 1.5) if (this.c.sq.open(x + sin(a) * r, z + cos(a) * r)) n++;
      if (!best || n > best.n) best = { n, a };
    }
    const { a } = best;
    return [x + sin(a) * 19, this.past.y(x, z) + 15, z + cos(a) * 19];
  }
  // Which shot it is after so many seconds of the film, and what it shows.
  film(s) {
    for (const q of this.shots) {
      const long = q.to - q.from;
      if (s < long) return { t: q.from + s, q, u: s };
      s -= long;
    }
    return null;
  }
  get seconds() {
    return this.shots.reduce((n, q) => n + q.to - q.from, 0);
  }
  // The same view with no house in it: round a corner the eye comes closer and higher, slowly, and goes back afterwards.
  #nearer(t, q) {
    const v = q.see(t),
      { sq } = this.c;
    if (v.p[1] - this.past.y(v.p[0], v.p[2]) > 5 || !sq.open(v.at[0], v.at[2])) return v;
    const open = t => {
        const { p, at } = q.see(t);
        let k = 1;
        while (
          k > 0.15 &&
          !sq.clear(
            [at[0], at[2]],
            [0, 2].map(i => lerp(at[i], p[i], k)),
          )
        )
          k -= 0.06;
        return k;
      },
      l = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].map(d => open(t + d)),
      k = [1, 2, 3, 4, 5, 6, 7].reduce((n, i) => n + min(l[i - 1], l[i], l[i + 1]) / 7, 0);
    if (k > 0.99) return v;
    const d = hypot(v.p[0] - v.at[0], v.p[2] - v.at[2]) || 1,
      m = min(1, max(min(k, l[4]), 2.6 / d));
    return { at: v.at, p: [lerp(v.at[0], v.p[0], m), max(v.p[1], v.at[1]) + 0.9 * (1 - m) * min(1, d / 6), lerp(v.at[2], v.p[2], m)] }; // prettier-ignore
  }
  // Where the eye is and which way it looks.
  eye(t, q) {
    const { p, at } = this.#nearer(t, q),
      d = hypot(at[0] - p[0], at[2] - p[2]);
    return { x: p[0], y: max(p[1], this.past.y(p[0], p[2]) + 1.2), z: p[2], yaw: atan2(p[0] - at[0], p[2] - at[2]), pitch: atan2(at[1] - p[1], d) }; // prettier-ignore
  }
  // For whoever walks along: what is being said, or what is going on.
  told(t) {
    const { f, b } = this,
      n = floor(((t - f.T.says) / f.says) * this.speech.length);
    if (n >= 0 && n < this.speech.length) return `“${this.speech[n]}”`;
    if (b && t > b.from) return { goes: 'They go', shouts: 'They shout, and throw what lies about', burns: 'It burns', over: '' }[b.part(t - b.from)] + (b.part(t - b.from) === 'goes' ? (b.level > 1 ? ' to the hall of the masters' : ' to the baker') : ''); // prettier-ignore
    return { gathers: `People come together for ${named(this.rite)}`, goes: `${named(this.rite)} is carried to the market`, speech: '', burns: '', 'goes on': 'To the church', 'goes in': 'Into the church', over: 'They go home' }[f.part(t)]; // prettier-ignore
  }

  // ---------------------------------------------------------------- what is there at one moment
  show(t, dt) {
    const { f, b, sees: eye } = Object.assign(this, { sees: this.stage.eye, t }),
      { crowd, throng, folk } = this,
      tb = b ? t - b.from : -1,
      near = [];
    this.torches = [];
    throng.begin();
    for (const m of folk) {
      if (!m) continue;
      let o = tb >= 0 ? b.at(m.i, tb) : null;
      if (!o && !(tb >= 0 && b.who.has(m.i))) o = f.at(m.i, t);
      if (!o) continue;
      const d = hypot(o.x - eye.x, o.z - eye.z);
      // nobody stands before the camera
      if (this.films && d < 1.7 && m.task === 'watch' && eye.y - o.y < 3) continue;
      const        armed = m.soldier,
        q = { ...m, x: o.x, y: o.y, z: o.z, yaw: o.yaw, go: o.go ?? 0, act: o.torch && !o.plays && o.act !== 'lights' ? 'torch' : o.act, plays: o.plays, gear: armed ? GEAR.spear : GEAR.none, wear: armed ? WEAR.helmet : 0, fray: o.fray, work: 0, sit: 0 }; // prettier-ignore
      if (o.torch) {
        const [c, s] = [cos(o.yaw), sin(o.yaw)];
        this.torches.push([
          o.x + m.tall * (0.36 * c - 0.52 * s),
          o.y + 1.86 * m.tall,
          o.z - m.tall * (0.36 * s + 0.52 * c),
          d,
        ]);
      }
      near.push([d, m, q]);
    }
    near.sort((a, b) => a[0] - b[0]);
    const l = [];
    near.forEach(([d, m, q], i) => {
      if (i < this.most && d < 48) {
        throng.bodied(m);
        l.push(q);
        return;
      }
      const s = throng.step(m, habit(q, q.go, this.stage.U.uTime.value, USES), crowd.known.get(m.id)?.mover);
      throng.add(q.x, q.y, q.z, q.yaw, m.tall, s.clip, s.t, m.folk, m.tone, m.hood, m.soldier ? GEAR.spear + WEAR.helmet : -1, m.fit, 1); // prettier-ignore
    });
    crowd.show(l, dt);
    throng.end();
    this.#things(t, dt);
  }
  #mesh(id, make, d) {
    let q = this.put.get(id);
    if (!q) {
      const m = new Mason(0.37);
      make(m);
      this.put.set(id, (q = { d, on: this.homes.thing('burial ' + id, d, m, {}).on.map(o => o.object) }));
    }
    return q;
  }
  #drop(id) {
    if (this.put.delete(id)) this.homes.drop('burial ' + id);
  }
  #things(t, dt) {
    const { f, b, rite, pyred, middle: M, stage } = this,
      B = f.body(max(0, t)),
      y = this.up(...M),
      yaw = f.body(f.T.halt + 6).yaw;
    if (B.on !== 'gone' && !(B.burnt > 0.35)) {
      const young = rite.e.kind === 'mourning' && !rite.e.fed,
        d = { x: B.x, y: B.y, z: B.z, yaw: B.yaw },
        q = this.#mesh('body', m => f.kind === 'coffin' ? coffin(m, { dye: 6, edge: 14, rank: 1, crown: !!rite.king }) : bier(m, { dye: 5, edge: young ? 14 : undefined }), d); // prettier-ignore
      Object.assign(q.d, d);
      for (const o of q.on) ((o.rotation.order = 'YXZ'), o.rotation.set(0, B.yaw, B.roll));
    } else this.#drop('body');
    const D = f.dais;
    this.#mesh('dais', m => dais(m, HIGH, pyred ? 5 : 15), { x: D.x, y: D.y, z: D.z, yaw: D.yaw });
    if (pyred) {
      const n = floor(4 * B.burnt);
      if (this.stage4 !== n) this.#drop('pyre');
      this.stage4 = n;
      this.#mesh('pyre', m => pyre(m, { burnt: n / 4, k: rite.year }), { x: M[0], y, z: M[1], yaw });
    } else this.#mesh('stand', m => stand(m), { x: M[0], y, z: M[1], yaw });
    // fires, and the smoke of them
    const l = [],
      puffs = [];
    if (B.fire > 0.01) {
      for (let i = 0; i < 4; i++) l.push([M[0] + 0.75 * cos(i * 1.7), y + 0.7 + 0.5 * (i & 1), M[1] + 0.75 * sin(i * 1.7), B.fire]); // prettier-ignore
      for (let i = 0; i < 9; i++) puffs.push({ x: M[0], y: y + 1.6, z: M[1], k: B.fire, i });
    }
    const k = b ? b.fire(t - b.from) : 0;
    if (k > 0.01) {
      const { at } = this,
        [sx, sz] = [sin(at.yaw), cos(at.yaw)],
        h = this.up(at.x + sx * at.in, at.z + sz * at.in),
        own = [];
      for (let i = 0; i < 9; i++) {
        const u = (hash(i, 3, 2646) - 0.5) * at.wide * 0.8,
          x = at.x + sx * (at.in + 0.3) + sz * u,
          z = at.z + sz * (at.in + 0.3) - sx * u;
        own.push([x, h + 0.4 + at.tall * 0.75 * hash(i, 4, 2646), z, min(1, max(0, k * 1.7 - 0.5 * hash(i, 5, 2646))), 0.38 * at.tall]); // prettier-ignore
        for (let j = 0; j < 4; j++) puffs.push({ x, y: h + at.tall * 0.8, z, k, i: i * 5 + j });
      }
      // whichever of the two is nearer gets most of the flames
      const nearer =
        hypot(at.x - this.sees.x, at.z - this.sees.z) < hypot(M[0] - this.sees.x, M[1] - this.sees.z);
      nearer ? l.unshift(...own) : l.push(...own);
    }
    this.fires.slice(0, FLAMES).forEach((q, i) => q.u.uSize.value.set((1.3 + 0.5 * hash(i, 1, 2646)) * (l[i]?.[4] ?? 1), (1.7 + 0.9 * hash(i, 2, 2646)) * (l[i]?.[4] ?? 1))); // prettier-ignore
    this.fires.slice(0, FLAMES).forEach((q, i) => (l[i]?.[3] > 0.02 ? q.burn(l[i][0], l[i][1], l[i][2], dt, l[i][3], i < 2 ? 2.2 : 0.6) : q.out())); // prettier-ignore
    const air = b ? b.thrown(t - b.from).slice(0, 14) : [],
      is = new Set(air.map(o => 'air ' + o.id));
    for (const id of [...this.put.keys()]) if (id.startsWith('air ') && !is.has(id)) this.#drop(id);
    for (const o of air) {
      const q = this.#mesh('air ' + o.id, m => (o.torch ? m.round([0, -0.3, 0], [0, 0.3, 0], 0.02, 0.05, { mat: 2, solid: false }, 6) : m.block(0, -0.05, 0, 0.1, 0.09, 0.12, { solid: false })), { x: o.x, y: o.y, z: o.z }); // prettier-ignore
      Object.assign(q.d, { x: o.x, y: o.y, z: o.z });
      if (o.torch) this.torches.push([o.x, o.y, o.z, 0]);
    }
    const hot = this.torches.sort((a, b) => a[3] - b[3]).slice(0, TORCHES);
    this.fires.slice(FLAMES).forEach((q, i) => (hot[i] ? q.burn(hot[i][0], hot[i][1], hot[i][2], dt, 1, 0) : q.out())); // prettier-ignore
    const now = stage.U.uTime.value;
    this.smoke.list = puffs.slice(0, 46).map(p => {
      const h = n => hash(p.i, n, 2643),
        u = (now * (0.07 + 0.03 * h(1)) + h(2)) % 1;
      return { x: p.x + (h(3) - 0.5) * 1.5 + u * u * 7, y: p.y + u * 15, z: p.z + (h(4) - 0.5) * 1.5 + u * u * 3, w: 1.2 + 4.5 * u, h: 1.2 + 4 * u, thick: 0.55 * p.k * min(1, u * 6) * (1 - u), climb: 0, seed: h(5) }; // prettier-ignore
    });
  }
  end() {
    for (const id of [...this.put.keys()]) this.#drop(id);
    for (const q of this.fires) q.out();
    this.smoke.list = [];
    this.crowd.show([], 0);
    this.throng.begin();
    this.throng.end();
  }
}
