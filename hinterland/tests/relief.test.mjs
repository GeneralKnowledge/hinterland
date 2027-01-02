// Behind and between the lines of a long battle (base/relief.js): ranks that change places, helpers who wait, and people who are got out from under the blows.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Moves, Mover, PART, PARTS, OFF, JOINT } = await import('base/moves.js'),
  { swap, starts, waits, runs, Rescue } = await import('base/relief.js'),
  { Solid, moved } = await import('base/solid.js'),
  M = new Moves(),
  DT = 1 / 30,
  { hypot, max, min, sin, cos, PI } = Math,
  show = !!process.env.SHOW,
  far = (a, b) => hypot(...a.map((v, i) => v - b[i]));
// Somebody drawn as the crowd would: walking the way they go, with what is asked for on top.
class Man {
  constructor(id, o) {
    Object.assign(this, { id, tall: 1, gear: -1, wear: 0, act: 'idle-sword', ...o });
    this.mover = new Mover(id);
    this.out = new Float32Array(PARTS * 8);
    this.t = 0;
  }
  goes({ x, z, yaw }, look, dt = DT) {
    const dx = x - this.x,
      dz = z - this.z,
      d = hypot(dx, dz);
    if (d > 1e-5) {
      this.aside = (cos(yaw) * dx - sin(yaw) * dz) / d;
      this.ahead = -(sin(yaw) * dx + cos(yaw) * dz) / d;
    }
    Object.assign(this, { ward: null, ducks: null, drags: null, lifts: null, act: 'idle-sword' }, look, { x, z, yaw }); // prettier-ignore
    this.t += dt;
    this.mover.show(M, this, d / dt, dt, this.t, this.out, 0);
    assert.ok(this.out.every(Number.isFinite));
    return (this.solid = Solid.from(this.out, 0, { x, y: 0, z, yaw, tall: this.tall }, { gear: this.gear, board: !!(this.wear & 128) })); // prettier-ignore
  }
  now() {
    return [0, 9, 10, 11, 12, 13, 14].map(i => this.spot(i));
  }
  spot(part, p = JOINT[part]) {
    const q = moved(this.out, 0, part, p).map(v => v * this.tall),
      [c, s] = [cos(this.yaw), sin(this.yaw)];
    return [this.x + c * q[0] + s * q[2], q[1], this.z + c * q[2] - s * q[0]];
  }
}
const TRUNK = /head|chest|belly/,
  on = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k),
  // how far the trunk of one is inside that of another, metres
  into = (p, q) => {
    let most = 0;
    for (const a of p.caps.filter(c => TRUNK.test(c.part)))
      for (const b of q.caps.filter(c => TRUNK.test(c.part)))
        for (const i of [0, 0.5, 1]) for (const j of [0, 0.5, 1]) most = max(most, a.r + b.r - far(on(a.a, a.b, i), on(b.a, b.b, j))); // prettier-ignore
    return most;
  },
  // and how far the board of one is inside the trunk of another
  board = (p, q) => {
    const S = p.shield;
    if (!S) return 0;
    const n = S.out,
      u = hypot(n[0], n[2]) > 0.2 ? [-n[2], 0, n[0]].map(v => v / hypot(n[0], n[2])) : [1, 0, 0],
      v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    let most = 0;
    for (const r of [0, 0.5, 1])
      for (let a = 0; a < 2 * PI; a += PI / 4) {
        const at = S.at.map((e, i) => e + S.r * r * (u[i] * cos(a) + v[i] * sin(a)));
        for (const c of q.caps.filter(c => TRUNK.test(c.part))) for (const i of [0, 0.25, 0.5, 0.75, 1]) most = max(most, c.r - far(at, on(c.a, c.b, i))); // prettier-ignore
      }
    return most;
  };
const PLACES = (n, seed) =>
  Array.from({ length: 2 * n }, (_, i) => ({ x: ((i % n) - (n - 1) / 2) * 0.9, z: i < n ? 0 : 0.95, yaw: 0, id: seed * 100 + i * 7, board: true })); // prettier-ignore

test('a whole rank is relieved, and nobody goes through anybody', () => {
  let bodies = 0,
    boards = 0,
    where,
    still = 0,
    fast = 0,
    jump = 0;
  for (const seed of [1, 2, 3, 4]) {
    const n = 4,
      post = PLACES(n, seed),
      men = post.map((p, i) => new Man(p.id, { ...p, gear: 4, wear: 128, fray: 'fight', skill: 0.6 }));
    let was;
    for (let t = -1; t < 4.6; t += DT) {
      // the ground they hold moves along with the rest of the line
      const drift = max(0, t) * 0.12,
        at = post.map(p => ({ ...p, z: p.z - drift }));
      for (let i = 0; i < n; i++) {
        const s = swap(max(0, t - starts(i, seed)), at[i], at[i + n]);
        men[i].goes(s.front, t > 3.9 ? waits(men[i].id, t, { tired: 1 }) : s.front.look);
        men[i + n].goes(s.rear, s.rear.look);
        if (t > 4.4) assert.ok(s.done && far([s.front.x, s.front.z], [at[i + n].x, at[i + n].z]) < 1e-6 && far([s.rear.x, s.rear.z], [at[i].x, at[i].z]) < 1e-6); // prettier-ignore
      }
      men.forEach((a, i) => {
        if (was && t > -0.6) {
          const v = hypot(a.x - was[i][0], a.z - was[i][1]) / DT;
          fast = max(fast, v);
          jump = max(jump, far(a.spot(PART.handL), was[i][2]) / DT);
        }
        men.forEach((b, j) => {
          if (i === j) return;
          const p = into(a.solid, b.solid),
            q = board(a.solid, b.solid);
          if (t < 0 && t > -0.3) still = max(still, q);
          if (t < 0) return;
          if (show && q > 0.08 && (t * 30) % 4 < 1)
            console.log('near', seed, i, j, t.toFixed(2), q.toFixed(2));
          bodies = max(bodies, p);
          if (q > boards) ((boards = q), (where = [seed, i, j, t]));
        });
      });
      was = men.map(a => [a.x, a.z, a.spot(PART.handL)]);
    }
  }
  if (show) console.log({ bodies, boards, where, still, fast, jump });
  assert.ok(bodies < 0.05, `one is ${bodies.toFixed(2)} m inside another`);
  assert.ok(boards < 0.09, `a shield goes ${boards.toFixed(2)} m into somebody`);
  assert.ok(fast < 2.2 && jump < 15, `${fast.toFixed(1)} and ${jump.toFixed(1)} m/s`);
});
test('no two wait alike, or run alike', () => {
  const ids = Array.from({ length: 40 }, (_, i) => 13 + i * 11),
    acts = [0, 30, 60].map(t => ids.map(id => waits(id, t).act));
  for (const l of acts) assert.ok(l.filter(a => a === 'crouches').length > 6 && l.filter(a => a === 'awaits').length > 6); // prettier-ignore
  assert.ok(acts[0].filter((a, i) => a !== acts[2][i]).length > 5, 'they never change');
  assert.equal(new Set(ids.map(id => JSON.stringify(runs(id, { board: true })))).size, 40);
  for (const act of ['awaits', 'crouches', 'spent']) {
    const poses = ids.slice(0, 12).map(id => {
      const m = new Man(id, { x: 0, z: 0, yaw: 0 });
      for (let t = 0; t < 2; t += DT) m.goes(m, { act });
      return m;
    });
    let least = 9;
    poses.forEach((a, i) => poses.slice(0, i).forEach(b => (least = min(least, max(...[9, 10, 11, 12].map(p => far(a.spot(p), b.spot(p)))))))); // prettier-ignore
    if (show) console.log(act, least);
    assert.ok(least > 0.03, `${act}: two are the same`);
    for (const a of poses) assert.ok(min(...a.solid.caps.map(c => min(c.a[1], c.b[1]))) > -0.03, `${act}: in the ground`); // prettier-ignore
  }
});
const hurt = (id, fall, yaw) => {
  const m = new Mover(id),
    pose = new Float32Array(PARTS * 8);
  for (let t = 0; t < 5; t += DT) m.show(M, { id, gear: -1, tall: 1, down: true, dead: true, fall }, 0, DT, t, pose, 0); // prettier-ignore
  return { pose, x: 3, z: -2, yaw, how: { id, tall: 1.02, lost: [] } };
};
test('somebody is got out by one or by two, from however they lie', () => {
  const seen = {};
  let grip = 0,
    bone = 0,
    bodies = 0,
    boards = 0,
    quick = 0,
    slow = 9;
  for (const boards2 of [[false], [true], [false, true], [true, true], [false, false]])
    for (const [i, yaw] of [0.2, 1.7, 3.1, 4.6].entries()) {
      const id = 31 + i,
        l = hurt(id, i % 2 ? 'front' : 'behind', yaw),
        who = boards2.map((b, j) => new Man(200 + i * 9 + j * 31, { board: b, wear: b ? 128 : 0, x: 0, z: 0, yaw: 0 })), // prettier-ignore
        home = { x: 3, z: 12 },
        R = new Rescue(l, who, () => 0, { home, foe: { x: 4, z: -7 }, life: 0.7 }),
        name = `${boards2} ${yaw} ${R.hows.map(h => h?.by ?? h?.end ?? 'cover')}`,
        out = new Float32Array(PARTS * 8);
      for (const h of R.hows) seen[h?.by ?? h?.end ?? 'cover'] = (seen[h?.by ?? h?.end ?? 'cover'] ?? 0) + 1;
      who.forEach((o, j) => Object.assign(o, R.places[j]));
      const from = l.z;
      let was;
      const mine = { bodies: 0, boards: 0, quick: 0 };
      for (let t = 0; t < 9; t += DT) {
        const old = who.map(o => ({ x: o.x, z: o.z })),
          looks = R.step(DT, home);
        who.forEach((o, j) => {
          const to = { x: o.x, z: o.z, yaw: o.yaw };
          Object.assign(o, old[j]);
          o.goes(to, { act: 'idle-a', ...looks[j] });
        });
        R.write(out, 0);
        assert.ok(out.every(Number.isFinite), name);
        const body = new Man(id, { x: l.x, z: l.z, yaw: l.yaw, tall: 1.02 });
        body.out = out;
        for (const [a, b] of [[5, 7], [7, 11], [6, 8], [8, 12], [1, 3], [3, 13], [2, 4], [4, 14]]) bone = max(bone, Math.abs(far(body.spot(a), body.spot(b)) / 1.02 - hypot(...OFF[b]))); // prettier-ignore
        if (was) mine.quick = max(mine.quick, ...body.now().map((p, k) => far(p, was[k]) / DT));
        was = body.now();
        const S = Solid.from(out, 0, { x: l.x, y: 0, z: l.z, yaw: l.yaw, tall: 1.02 }, {});
        who.forEach((o, j) => {
          if (t > 3 && R.hows[j]) {
            const held = R.looks[j].drags?.grips ?? R.looks[j].lifts.grips;
            held.forEach((h, k) => {
              if (!h) return;
              const at = moved(o.out, 0, PART.handL + k, JOINT[PART.handL + k]);
              grip = max(grip, far(at, h));
            });
          }
          if (t > 1) {
            const e = into(o.solid, S);
            if (e > mine.bodies) ((mine.bodies = e), (mine.t = t));
            who.forEach(
              (p, k) =>
                k < j &&
                into(o.solid, p.solid) > mine.bodies &&
                ((mine.bodies = into(o.solid, p.solid)), (mine.t = 'both ' + t.toFixed(1))),
            );
            who.forEach((p, k) => k !== j && (mine.boards = max(mine.boards, board(o.solid, p.solid))));
          }
        });
      }
      slow = min(slow, l.z - from);
      if (show) console.log(name, (l.z - from).toFixed(1), JSON.stringify(mine)); // prettier-ignore
      bodies = max(bodies, mine.bodies);
      boards = max(boards, mine.boards);
      quick = max(quick, mine.quick);
      // called off in the middle of it: hands off, and they lie there in one piece
      const m = R.lets();
      assert.ok(m.pose.every(Number.isFinite) && !R.limp);
    }
  if (show) console.log(seen, { grip, bone, bodies, boards, quick, slow });
  assert.ok(seen.collar && seen.cover && seen.shoulders && (seen.legs || seen.leg));
  assert.ok(grip < 0.09, `a hand is ${grip.toFixed(2)} m from what it holds`);
  assert.ok(bone < 0.01 && quick < 5.2, `${bone} ${quick}`);
  assert.ok(bodies < 0.13, `one is ${bodies.toFixed(2)} m inside another`);
  assert.ok(boards < 0.08, `a shield goes ${boards.toFixed(2)} m into somebody`);
  assert.ok(slow > 2.5, `only ${slow.toFixed(1)} m in nine seconds`);
});
test('whoever is hit in the middle of any of it goes on from the pose they are in', () => {
  const looks = [
    ['swap', (id, t) => swap(t, { x: 0, z: 0, yaw: 0, id, board: true }, { x: 0, z: 0.95, yaw: 0, id: id + 9, board: true }).front], // prettier-ignore
    ['waits', id => ({ x: 0, z: 0, yaw: 0, look: { act: id % 2 ? 'crouches' : 'spent' } })],
    ['runs', (id, t) => ({ x: 0, z: -3 * t, yaw: 0, look: runs(id, { board: true }) })],
    ['hauls', (id, t) => ({ x: 0, z: max(0, t) * 0.8, yaw: 0, look: { act: 'idle-a', drags: { by: 'collar' }, ward: { shield: true, through: true, side: 0, high: 0.8 } } })], // prettier-ignore
  ];
  for (const [name, f] of looks)
    for (const id of [5, 18, 31]) {
      const m = new Man(id, { x: 0, z: 0, yaw: 0, wear: 128 }),
        off = 0.7 + 0.1 * (id % 5);
      let was,
        now = 0;
      for (let t = 0; t < 2; t += 1 / 60) {
        const s = f(id, t);
        if (t < off) m.goes(s, s.look, 1 / 60);
        else m.goes({ x: m.x, z: m.z + 0.01, yaw: 0 }, { act: 'idle-a', stung: 0.3, jolt: (m.jolt ??= { part: 'chest', side: 1, dx: 0, dz: 1, force: 1 }) }, 1 / 60); // prettier-ignore
        const at = m.now().map(p => [p[0] - m.x, p[1], p[2] - m.z]);
        if (t > off - 0.02 && was) now = max(now, ...at.map((p, i) => far(p, was[i])));
        was = at;
      }
      if (show) console.log(name, id, now.toFixed(3));
      assert.ok(now < 0.2, `${name}: something jumps ${now.toFixed(2)} m in one frame when it is broken off`);
    }
});
