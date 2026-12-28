// Somebody from above goes in and walks about, without a picture: nobody is to be seen, and yet somebody was there.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { Peaks } = await import('clinkers/js/peaks.js'),
  { Visit, ROOM } = await import('clinkers/js/visit.js'),
  { DAY } = await import('clinkers/js/warren.js'),
  { Teller } = await import('clinkers/js/tell.js'),
  { C, metres, far } = await import('clinkers/js/rock.js'),
  { carried, outside } = await import('clinkers/js/blast.js');

// Everywhere somebody from above can get to from the door, by walking, dropping, and pulling themselves up, and the way from there to a place.
const G = 0.3;
class Ways {
  constructor(v) {
    const h = v.hole,
      key = (a, y, b) => `${a},${Math.round(y / 0.45)},${b}`,
      put = (x, y, z) => {
        const a = Math.round(x / G),
          b = Math.round(z / G),
          f = h.stand(a * G, y + 0.1, b * G);
        if (f === null || !h.fits(a * G, f, b * G, ROOM, 0.85)) return -1;
        const k = key(a, f, b);
        if (!this.no.has(k)) {
          this.no.set(k, this.at.length);
          this.at.push([a * G, f, b * G]);
          this.back.push([]);
        }
        return this.no.get(k);
      };
    Object.assign(this, { no: new Map(), at: [], back: [] });
    put(v.p.x, v.p.y, v.p.z);
    for (let i = 0; i < this.at.length; i++) {
      const [x, y, z] = this.at[i],
        add = p => {
          const j = p ? put(...p) : -1;
          if (j >= 0) this.back[j].push(i);
        };
      for (const [u, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add([x + u * G, h.stand(x + u * G, y, z + c * G), z + c * G]); // prettier-ignore
      for (let t = 0; t < 8; t++) add(v.ledge(t * 0.785, { x, y, z }));
    }
  }
  near(p) {
    let b = 0,
      m = 1e9;
    this.at.forEach((q, i) => {
      const d = Math.hypot(q[0] - p[0], 1.5 * (q[1] - p[1]), q[2] - p[2]);
      if (d < m) ((m = d), (b = i));
    });
    return b;
  }
  // From every place, the next one on the way to p.
  to(p) {
    const t = this.near(p),
      next = new Int32Array(this.at.length).fill(-1),
      q = [t];
    next[t] = t;
    this.far = [];
    this.far[t] = 0;
    for (const j of q)
      for (const i of this.back[j])
        if (next[i] < 0) {
          next[i] = j;
          this.far[i] = this.far[j] + 1;
          q.push(i);
        }
    return next;
  }
}

let known = null;
const ways = {}; // by mountain; the same world each time
const quiet = { slap() {}, clang() {}, thud() {}, step() {} };
function enter(w, hints = [], chance = () => 0.5, o = w.list[0]) {
  // as the page does it: they have heard the steps on the hill
  o.stranger = { at: o.s.door, noise: 1 };
  for (let i = 0; i < 24; i++) {
    w.advance(w.now + 0.4 / DAY);
    o.notice();
  }
  const v = new Visit(o, { sound: quiet, hint: t => hints.push(t), out() {}, chance });
  known = ways[o.id] ??= new Ways(v);
  return { w, o, v, hints };
}
const world = () => new Peaks({}, JSON.parse(fs.readFileSync(new URL('../world.json', import.meta.url))));
// Who is in view: in front, near enough for the light, and with nothing between. Everybody is counted, for as long as it lasts, by what it was doing.
function sees(v, o) {
  const e = v.eye(),
    l = [];
  for (const p of o.s.people) {
    if (!p.act || (['wood', 'slag'].includes(p.act.k) && o.s.now > p.act.t0 + p.act.walk)) continue;
    const q = o.where(p, o.s.now).p,
      a = [q[0] - e.x, q[1] + 0.4 - e.y, q[2] - e.z],
      d = Math.hypot(...a);
    if (d > 14 || (-Math.sin(v.p.yaw) * a[0] - Math.cos(v.p.yaw) * a[2]) / d < 0.6) continue;
    let free = true;
    for (let k = 0.2; k < d - 0.2 && free; k += 0.1)
      free = v.hole.open(e.x + (a[0] * k) / d, e.y + (a[1] * k) / d, e.z + (a[2] * k) / d);
    if (free) l.push([p, d]);
  }
  return l;
}
// Goes to each of these places in turn, by a way somebody from above can take, and looks round there.
function walk({ w, o, v }, to, { pace = 2.2, stay = 12 } = {}) {
  const dt = 1 / 15,
    seen = {},
    near = {};
  let t = 0,
    hidden = null;
  for (const goal of to) {
    const next = known.to(goal);
    let i = known.near([v.p.x, v.p.y, v.p.z]),
      still = 0;
    while (still < stay && t < 900) {
      const j = next[i] < 0 ? i : next[i],
        [x, y, z] = known.at[j],
        d = Math.hypot(x - v.p.x, y - v.p.y, z - v.p.z),
        s = Math.min(1, (pace * dt) / (d || 1));
      if (i === j) ((still += dt), (v.p.yaw += dt * 0.6));
      else {
        v.p.yaw = Math.atan2(-(x - v.p.x), -(z - v.p.z));
        Object.assign(v.p, { x: v.p.x + (x - v.p.x) * s, y: v.p.y + (y - v.p.y) * s, z: v.p.z + (z - v.p.z) * s }); // prettier-ignore
        if (s === 1) i = j;
      }
      w.advance(w.now + dt / DAY);
      v.climb = null;
      const at = { ...v.p };
      v.update(dt, { x: 0, z: 0 });
      Object.assign(v.p, { x: at.x, y: at.y, z: at.z });
      for (const [p, d] of sees(v, o)) {
        if (process.env.WHO) console.log(t.toFixed(1), p.name, p.act.k, p.hid, d.toFixed(1), o.where(p, o.s.now).p.map(v => (v / C).toFixed(0)) + '', [v.p.x, v.p.y, v.p.z].map(v => (v / C).toFixed(0)) + ''); // prettier-ignore
        seen[p.act.k] = (seen[p.act.k] ?? 0) + dt;
        near[p.act.k] = Math.min(near[p.act.k] ?? 99, d);
      }
      t += dt;
      if (hidden === null && o.s.people.every(p => !p.act || ['lurk', 'shadow', 'wood', 'slag'].includes(p.act.k))) hidden = t; // prettier-ignore
    }
  }
  return { t, seen, near, hidden };
}
const halls = o => o.s.rooms.filter(r => r.kind !== 'loft').map(r => metres(r.at));
const sum = o => Object.values(o).reduce((a, b) => a + b, 0),
  days = (w, n) => w.advance(w.now + n);

test('whoever walks through all their halls sees nobody, and they are all still there', () => {
  for (const i of [0, 1]) {
    const w = world(),
      g = enter(w, [], undefined, w.list[i]),
      n = g.o.own.length,
      r = walk(g, halls(g.o));
    if (process.env.WHO) console.log(g.o.s.called, r);
    assert.ok(r.t > 100);
    assert.ok(sum(r.seen) < 1, 'seen: ' + JSON.stringify(r.seen));
    for (const k in r.seen) assert.ok(['bolt', 'shadow'].includes(k), 'somebody was seen at ' + k);
    assert.ok(g.o.own.length >= n - 1);
    g.v.quit();
    days(w, 0.3);
    assert.ok(
      g.o.own.some(p => !['bolt', 'lurk', 'shadow'].includes(p.act?.k)),
      'they never came out again',
    );
    if (process.env.WHO)
      console.log(
        g.o.s.things
          .filter(t => t.hid)
          .map(t => [t.name, t.at, JSON.stringify(g.o.who(t.at)?.act)?.slice(0, 300)]),
      );
    assert.ok(!g.o.s.things.some(t => t.hid), 'what they are proud of was not put back');
  }
});
test('nobody from above gets into a hole they hide in', () => {
  const g = enter(world());
  for (const r of g.o.s.rooms.filter(r => r.kind === 'loft')) {
    const [x, y, z] = metres(r.at),
      d = Math.min(...known.at.map(q => Math.hypot(q[0] - x, q[1] - y, q[2] - z)));
    assert.ok(d > 1.2, `one can come within ${d} m of the hole`);
    assert.ok(g.o.rock.route(r.at, g.o.s.rooms[0].at), 'and they cannot get out of it either');
  }
});
test('what is left there is taken, moved or added to by somebody who has a name', () => {
  const w = world(),
    hints = [],
    g = enter(w, hints),
    tell = new Teller(w);
  const [x, y, z] = known.at[known.near(metres(g.o.s.rooms[0].at))];
  Object.assign(g.v.p, { x, y, z });
  assert.ok(g.v.canCamp());
  g.v.camp();
  walk(g, [], {});
  for (let i = 0; i < 100; i++) (w.advance(w.now + 0.4 / DAY), g.o.notice());
  assert.ok(
    g.v.things.every(t => t.at === 'here' && !t.moved),
    'somebody came out while one stood there',
  );
  g.v.quit();
  days(w, 2.5);
  const l = g.o.s.camp.items,
    done = l.filter(t => t.at !== 'here' || t.moved || t.gift);
  if (process.env.WHO) console.log(l.map(t => [t.name, t.at, t.moved, t.gift].join(' ')));
  assert.ok(done.length >= 1, 'nothing was touched');
  assert.ok(
    l.some(t => t.at === 'here'),
    'everything was gone at once',
  );
  const told = tell.news(g.o, 60, 1).filter(q => ['pilfered', 'moved', 'gift'].includes(q.e.kind));
  assert.ok(told.length >= 1);
  for (const q of told) assert.ok(g.o.who(q.e.by), q.text);
  // it is the same for the next one who looks, and after the page was closed
  const again = new Peaks({}, JSON.parse(JSON.stringify(w.save()))).list[0];
  assert.deepEqual(again.s.camp, g.o.s.camp);
  const b = enter(w, hints);
  hints.length = 0;
  Object.assign(b.v.p, { x, y, z });
  for (let i = 0; i < 300; i++) b.v.update(1 / 15, { x: 0, z: 0 });
  if (process.env.WHO) console.log(hints);
  assert.ok(hints.length, 'one is not told what is missing');
});
test('a way that is boarded up has a hole in it when one comes back, too small for people', () => {
  const w = world(),
    g = enter(w),
    n = g.o.own.length;
  let l = null;
  const path = g.o.rock.route(g.o.s.door, g.o.s.rooms[0].at);
  for (const c of path) {
    const [x, y, z] = metres(c);
    Object.assign(g.v.p, { x, y, z, yaw: Math.PI });
    if ((l = g.v.way())) break;
  }
  assert.ok(l, 'there was nowhere to put boards');
  g.v.board();
  const b = g.o.s.boards[0];
  assert.ok(b.cells.length > 3);
  assert.equal(g.v.hole.open(...metres(b.cells[0]).map((v, i) => v + (i === 1 ? 0.2 : 0))), false);
  g.v.quit();
  days(w, 1.5);
  assert.ok(b.gap, 'nobody went through');
  g.v.hole.renew();
  const [x, y, z] = metres(b.gap);
  for (const s of [-1, 1]) {
    // from just before it on either side, whichever way one pushes
    const at = { x: x + (b.along ? 0.7 * s : 0), y, z: z + (b.along ? 0 : 0.7 * s) };
    for (let a = 0; a < 6.3; a += 0.3) {
      const to = g.v.ledge(a, at);
      if (process.env.WHO && to)
        console.log(b.along, s, a.toFixed(1), [at.x, at.y, at.z, ...to].map(v => (v / C).toFixed(2)) + '');
      assert.ok(!to || (b.along ? to[0] - x : to[2] - z) * s > -0.1, 'a person gets through');
    }
  }
  assert.ok(g.o.rock.route(g.o.s.door, g.o.s.rooms[0].at), 'they are shut in');
  if (process.env.WHO) console.log(g.o.s.gone.slice(-4).map(p => [p.name, JSON.stringify(p.gone)]));
  const lost = g.o.s.gone.filter(p => p.gone.day > w.now - 1.5 && !['slain', 'old'].includes(p.gone.how));
  assert.ok(g.o.own.length + g.o.s.gone.length >= n && lost.length < 2);
});
test('the one who looks out is gone as soon as one looks that way', () => {
  const g = enter(world());
  const [x, y, z] = known.at[known.near(metres(g.o.s.rooms[0].at))];
  Object.assign(g.v.p, { x, y, z });
  for (let i = 0; i < 10; i++) g.v.update(1 / 15, { x: 0, z: 0 });
  let p = null;
  for (let i = 0; i < 200 && !p; i++) {
    g.w.advance(g.w.now + 0.4 / DAY);
    p = g.v.look();
  }
  assert.ok(p, 'nobody ever looks out');
  let shown = 0,
    t = 0;
  for (; t < 25 && p.act?.k === 'peek'; t += 1 / 30) {
    const q = g.o.where(p, g.o.s.now);
    g.v.p.yaw = Math.atan2(-(q.p[0] - g.v.p.x), -(q.p[2] - g.v.p.z));
    if (sees(g.v, g.o).some(([o]) => o === p)) shown += 1 / 30;
    g.w.advance(g.w.now + 1 / 30 / DAY);
    g.v.update(1 / 30, { x: 0, z: 0 });
  }
  if (process.env.WHO) console.log({ shown, t });
  assert.ok(t < 20, 'it stayed');
  assert.ok(shown < 2, `in view for ${shown} s`);
});
test('all they go by is the noise: hardly any raises no alarm, until one is right beside them', () => {
  const run = noise => {
    const w = world(),
      o = w.list[0];
    o.stranger = { at: o.s.door, noise };
    for (let i = 0; i < 40; i++) (w.advance(w.now + 0.4 / DAY), o.notice());
    const n = () => o.own.filter(p => ['bolt', 'lurk', 'shadow'].includes(p.act?.k)).length;
    const far = n();
    const p = o.own.find(p => p.act?.path && !['wood', 'slag'].includes(p.act.k));
    o.stranger.at = p.act.path.at(-1);
    o.stranger.noise = noise * 5;
    for (let i = 0; i < 60; i++) (w.advance(w.now + 0.4 / DAY), o.notice());
    return [far, n(), o.own.length, !!o.stranger.told];
  };
  const [a, b, n] = run(1);
  assert.ok(a > n * 0.8 && b > n * 0.8, 'steps are heard');
  const [c, d, , told] = run(0.02);
  assert.equal(c, 0);
  assert.ok(d > 0 && told, 'one came right up to them and nobody minded');
});

test('powder in their own war is heard at the crack as a thud, for a minute; then somebody has told them, and it is quiet', () => {
  const w = world(),
    o = w.list[0],
    deep = () => o.own.filter(p => p.act?.k === 'fight' && far(o.cellOf(p), o.s.door) > 44).length;
  const left = () => (o.s.faith?.fight?.until ?? 0) - o.s.now;
  for (; w.now < 110 && (deep() < 2 || left() < 200);) w.advance(w.now + 2 / DAY);
  assert.ok(o.s.log.some(e => e.kind === 'powder') && deep() > 1, 'no powder, or no war');
  o.bangs.length = 0;
  o.s.have.powder = 40;
  const { v } = enter(w);
  let busy = 0,
    heard = 0,
    seen = 0;
  for (let t = 0; t < 130; t += 0.4) {
    w.advance(w.now + 0.4 / DAY);
    o.s.faith.bang = 0;
    v.update(0.4, { x: 0, z: 0 });
    if (t < 50) busy += o.own.some(p => ['fight', 'throw', 'charge'].includes(p.act?.k));
    seen += sees(v, o).length;
    for (const b of o.bangs.splice(0)) {
      const c = carried(o.rock, b.at, o.stranger.at);
      assert.ok(t < 85, 'it went on for too long');
      if (!c) continue;
      heard++;
      assert.ok(c.turns > 1 && c.thud > 0.03 && c.thud < 0.4 && c.crack < c.thud / 4, 'not muffled');
      assert.ok(outside(c, 10).thud < c.thud && outside(c, 95).thud === 0);
    }
  }
  assert.ok(busy > 20 && heard > 0, `they heard one at once: ${busy}, ${heard}`);
  assert.equal(seen, 0);
  assert.ok(!o.own.some(p => ['fight', 'throw', 'charge', 'taunt'].includes(p.act?.k)));
});
