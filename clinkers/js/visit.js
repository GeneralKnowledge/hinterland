// Somebody from above goes in. They walk, stoop and crawl by the shared walker (base/walker.js). They will not see anybody: whoever lives there
// hears them (`stranger` in warren.js) and is gone. What there is to find is what was done to their own things while they were away.
import { Walker } from 'base/walker.js';
import { scuttle } from './claws.js';
import { Hole } from './hole.js';
import { C, OPEN, cell, metres } from './rock.js';

const cellAt = (...p) => cell(...p.map(v => Math.floor(v / C))),
  ROOM = 0.52, // how wide a gap has to be for somebody from above
  RARE = 36000; // seconds in here for each time that one of them looks out: most people never see one
// What they have with them, and where it is put: a step to the side, a step ahead.
export const KIT = [
  { kind: 'lamp', name: 'your lamp', at: [0.1, 1.2] },
  { kind: 'bed', name: 'your bedroll', at: [-1.1, 1] },
  { kind: 'food', name: 'your sack of food', at: [0.9, 1.3] },
  { kind: 'iron', name: 'your iron bars', n: 3, at: [1.1, 0.6] },
  { kind: 'pot', name: 'your cooking pot', at: [0.5, 1.7] },
  { kind: 'axe', name: 'your axe', at: [-0.4, 1.7] },
];
export { ROOM };
export class Visit {
  // sound: base/sound.js; hint(text, seconds); out(): they are out of the crack again.
  // tread: how much noise their steps make, 1 as people do.
  constructor(warren, { sound, hint, out, chance = Math.random, tread = 1 }) {
    Object.assign(this, { w: warren, sound, hint, out, chance, tread });
    this.hole = new Hole(warren.rock);
    const [x, y, z] = metres(warren.s.door);
    this.p = { x, y, z, yaw: Math.PI, pitch: -0.1 };
    this.p.y = this.hole.stand(x, y, z) ?? y;
    this.lamp = true;
    this.next = 25 + 20 * chance(); // until something is heard
    this.scared = null;
    this.said = new Set();
    this.body = new Walker(this.p);
    Object.assign(this.body, { walk: 2.6, jog: 4.2 });
    // flat on one's belly one gets through where it is lower than on hands and knees, which is all the walker knows
    const { hole } = this;
    this.tight = {
      stand: (...q) => hole.stand(...q),
      push: (...q) => hole.push(...q),
      tall: (...q) => hole.tall(...q),
      roof: (...q) => (hole.roof(...q) ?? q[1]) + 0.22,
    };
    this.ground = { h: (x, z) => this.hole.stand(x, this.p.y, z) ?? this.p.y, rock: () => 1, step: 0.62 };
    this.near = [{ d: { x: 0, y: 0, z: 0, yaw: 0 }, solids: [], shape: this.tight }];
    this.w.stranger ??= { at: warren.s.door, noise: 1 };
  }
  #once(id, text) {
    if (this.said.has(id)) return;
    this.said.add(id);
    this.hint(text, 6);
  }
  // Gone, by the crack or because the page is left. They can come down again.
  quit() {
    if (this.over) return;
    this.over = true;
    this.w.stranger = null;
  }
  // ---------------------------------------------------------------- their own things
  get things() {
    return this.w.s.camp?.items ?? [];
  }
  canCamp() {
    return !this.w.s.camp && !this.climb && this.p.z > 5 && this.body.low < 0.2;
  }
  camp() {
    const { p, hole } = this,
      s = -Math.sin(p.yaw),
      c = -Math.cos(p.yaw);
    this.w.camp(
      KIT.map(({ kind, name, n = 1, at: [side, on] }) => {
        // as near to where it belongs as there is room
        for (let k = 1; k > 0.1; k -= 0.15) {
          const x = p.x + (s * on - c * side) * k,
            z = p.z + (c * on + s * side) * k,
            y = hole.floor(x, p.y + 0.6, z);
          if (y !== null && Math.abs(y - p.y) < 0.7)
            return { kind, name, n, p: [x, y, z], was: [x, y, z], yaw: p.yaw + side };
        }
        return { kind, name, n, p: [p.x, p.y, p.z], was: [p.x, p.y, p.z], yaw: p.yaw };
      }),
    );
    this.sound.thud(0.3);
  }
  // A way that could be shut from here: the cells across it, a step ahead, if they are few enough. { cells, along }
  way() {
    const { p, w } = this,
      { k } = w.rock,
      s = -Math.sin(p.yaw),
      c = -Math.cos(p.yaw),
      along = +(Math.abs(s) > Math.abs(c)),
      from = cellAt(p.x + s * 1.3, p.y + 0.5, p.z + c * 1.3),
      side = along ? cell(0, 0, 1) : 1,
      up = cell(0, 1, 0),
      cells = [from];
    if (p.z < 3 || this.climb || k[from] !== OPEN) return null;
    for (const q of cells)
      for (const o of [q + side, q - side, q + up, q - up])
        if (k[o] === OPEN && !cells.includes(o)) {
          cells.push(o);
          if (cells.length > 42) return null;
        }
    return { cells: cells.sort((a, b) => a - b), along };
  }
  // Boards one stands at.
  boards() {
    const { p, w } = this;
    return w.s.boards?.find(b => b.cells.some(c => Math.hypot(...metres(c).map((v, i) => v - [p.x, p.y + 0.4, p.z][i])) < 1.5)); // prettier-ignore
  }
  board() {
    const b = this.boards(),
      l = !b && this.way();
    if (b) this.w.unboard(b);
    else if (l) this.w.board(l.cells, l.along);
    else return;
    this.hole.renew();
    for (let i = 0; i < 3; i++) setTimeout(() => this.sound.knock?.(0.5), i * 260);
  }
  // Standing where something was left, one sees what has become of it.
  #missed() {
    const b = this.boards();
    if (b?.gap && !b.seen && (b.seen = true))
      return this.hint('There is a hole in your boards. It was made from the other side.', 7);
    const { p } = this,
      by = q => Math.hypot(q[0] - p.x, q[1] - p.y, q[2] - p.z);
    for (const t of this.things) {
      const how = t.gift ? 'gift' : t.at !== 'here' ? 'gone' : t.moved ? 'moved' + t.moved + t.p[0] : null;
      if (!how || t.seen === how || by(t.gift ? t.p : t.was) > 3.5) continue;
      if ((this.told ?? 0) > 0) return;
      t.seen = how;
      this.told = 6;
      const n = t.name[0].toUpperCase() + t.name.slice(1),
        s = /bars$/.test(n) ? 'were' : 'was';
      this.hint(
        how === 'gift'
          ? `There is ${t.name} here. You did not bring that.`
          : how === 'gone'
            ? `${n} ${s} here. Now there is nothing.`
            : `${n} ${s} here. Somebody has put ${s === 'were' ? 'them' : 'it'} over there.`,
        6,
      );
      return;
    }
  }
  // Where from, for the ears: -1 left, 1 right; and how near, 0..1.
  #ear([x, y, z]) {
    const { p } = this,
      a = x - p.x,
      b = z - p.z,
      d = Math.hypot(a, y - p.y, b);
    return [Math.max(-0.9, Math.min(0.9, (a * Math.cos(p.yaw) - b * Math.sin(p.yaw)) / (d + 0.5))), Math.max(0, 1 - d / 26)]; // prettier-ignore
  }
  // Claws on rock, a few quick ones; then it is quiet, and one is not sure.
  #heard(at, how) {
    const [pan, near] = this.#ear(at),
      { sound } = this;
    this.noise = { how, near };
    if (how === 'scuttle') scuttle(sound, 0.15 + 0.5 * near, pan, 4 + Math.floor(6 * this.chance()));
    else if (how === 'tap') sound.clang(0.03 + 0.07 * near, pan);
    else scuttle(sound, 0.1 + 0.4 * near, pan, 2, 0.24);
  }
  #noises(dt) {
    const { w } = this,
      { s } = w;
    if ((this.next -= dt) > 0) return;
    const l = s.people.filter(p => ['lurk', 'shadow', 'bolt'].includes(p.act?.k)).map(p => w.where(p, s.now));
    const q = l.filter(q => this.#ear(q.p)[1] > 0.2);
    this.next = 20 + 60 * this.chance();
    if (!q.length) return;
    const o = q[Math.floor(this.chance() * q.length)];
    this.#heard(o.p, o.moving ? 'scuttle' : this.chance() < 0.6 ? 'pebble' : 'tap');
  }
  // The glimpse. Whoever looks out is gone the moment one looks that way.
  #glimpse(dt) {
    const { w, p } = this,
      o = this.scared;
    if (!o) {
      if (this.chance() < dt / RARE) this.look();
      return;
    }
    if (o.act?.k !== 'peek') return void (this.scared = null);
    const q = w.where(o, w.s.now),
      e = this.eye(),
      d = [q.p[0] - e.x, q.p[1] + 0.4 - e.y, q.p[2] - e.z],
      n = Math.hypot(...d),
      flat = Math.hypot(d[0], d[2]) || 1,
      facing =
        (-Math.sin(p.yaw) * d[0] - Math.cos(p.yaw) * d[2]) / flat > 0.8 &&
        Math.abs(Math.atan2(d[1], flat) - p.pitch) < 0.7;
    if ((!facing && n > 3.5) || !this.clear(e, d, n)) return;
    if ((this.met = (this.met ?? 0) + dt) < 0.3) return;
    this.met = 0;
    this.scared = null;
    w.duck(o);
    this.#heard(q.p, 'scuttle');
  }
  // Nothing between the eye e and what is n metres off, by d.
  clear(e, d, n) {
    for (let k = 0.2; k < n - 0.2; k += 0.1)
      if (!this.hole.open(e.x + (d[0] * k) / n, e.y + (d[1] * k) / n, e.z + (d[2] * k) / n)) return false;
    return true;
  }
  look() {
    return (this.scared = this.w.peek(9));
  }
  // want: as hands.want() gives it
  update(dt, want) {
    if (this.over) return;
    const { p, body } = this;
    if (this.#scramble(dt)) return this.#felt(dt);
    body.step(dt, want, {
      ground: this.ground,
      around: () => this.near,
      onStep: ({ side, jog }) => this.sound.step('stone', 0.5 * (1 - 0.5 * body.low), { side, jog, up: 0 }),
    });
    const over =
      Math.hypot(want.x, want.z) > 0.4 && body.ground && this.#leap(p.yaw + Math.atan2(-want.x, -want.z));
    if (over) this.climb = { from: [p.x, p.y, p.z], to: over, t: 0, leap: 1 };
    // no way on by walking, for half a second: hands on the ledge, and up or through
    this.held = Math.hypot(want.x, want.z) > 0.4 ? (this.held ?? 0) + dt : 0;
    if (!this.held || !this.was) this.was = [p.x, p.z];
    if (this.held > 0.45) {
      const got = Math.hypot(p.x - this.was[0], p.z - this.was[1]);
      this.held = 0;
      this.was = [p.x, p.z];
      const to = got < 0.16 && this.ledge(p.yaw + Math.atan2(-want.x, -want.z));
      if (to) this.climb = { from: [p.x, p.y, p.z], to, t: 0 };
    }
    this.#felt(dt);
  }
  // A shaft in the way is stepped over, if the other side can be reached.
  #leap(way, { x, y, z } = this.p) {
    const { hole } = this,
      s = -Math.sin(way),
      c = -Math.cos(way),
      f = hole.floor(x + s * 0.4, y + 0.5, z + c * 0.4);
    if (f === null || y - f < 1.3) return null;
    for (let far = 0.8; far < 2.1; far += 0.2) {
      const a = x + s * far,
        b = z + c * far,
        g = hole.floor(a, y + 0.6, b);
      if (g === null || Math.abs(g - y) > 0.7 || !hole.fits(a, g, b, ROOM, 0.85)) continue;
      return hole.clear([x, y + 0.6, z], [a, g + 0.6, b], 0.15) === 1 ? [a, g, b] : null;
    }
    return null;
  }
  // Whether boards are between here and there. What they have gnawed in them is too small for anybody from above.
  #shut(a, b) {
    const { boards } = this.w.s;
    if (boards?.length)
      for (let i = 0; i <= 10; i++) {
        const c = cellAt(...a.map((v, j) => v + ((b[j] - v) * i) / 10));
        if (boards.some(b => b.cells.includes(c))) return true;
      }
    return false;
  }
  // Where one could pull or squeeze oneself to from here, in the direction one wants; and if there is nothing, anywhere up the shaft one stands in.
  ledge(way, { x, y, z } = this.p) {
    const { hole } = this,
      top = Math.max(1.1, Math.min(3.6, (hole.roof(x, y + 0.5, z) ?? y) - y));
    const ahead = [0, 0.4, -0.4, 0.8, -0.8],
      round = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.1];
    // up onto something, or else through where it is tight, or down, or up the shaft, or anywhere at all: [least, most, how near at least, which ways]
    const tries = [
      [0.35, 1.35, 0.4, ahead],
      [-0.35, 0.35, 0.65, ahead],
      [-1.35, -0.35, 0.4, ahead],
      [0.7, 2.3, 0.4, ahead, 1.8],
      [0.7, 2.3, 0.4, round],
      [-3, -0.35, 0.4, round],
      [-0.35, 0.35, 0.65, round],
    ];
    for (const [least, most, from, turns, reach = 1.25] of tries)
      for (const turn of turns)
        for (let far = from; far < reach; far += 0.25)
          for (let up = Math.max(0.3, least + 0.2); up < Math.min(most + 0.4, top); up += 0.4) {
            const a = x - Math.sin(way + turn) * far,
              b = z - Math.cos(way + turn) * far,
              f = hole.floor(a, y + up, b);
            if (f === null || f - y > most || f - y < least) continue;
            const h = Math.max(y, f) + 0.45; // up along here, across at that height, and down over there: not through the rock
            if (
              hole.fits(a, f, b, ROOM, 0.85) &&
              hole.clear([x, y + 0.4, z], [x, h, z], 0.02) === 1 &&
              hole.clear([x, h, z], [a, h, b], 0.04) === 1 &&
              !this.#shut([x, h, z], [a, h, b])
            )
              return [a, f, b];
          }
    return null;
  }
  #scramble(dt) {
    const c = this.climb;
    if (!c) return false;
    c.t += dt / (0.35 + 0.5 * Math.abs(c.to[1] - c.from[1]));
    if (c.leap) c.t += dt * 0.6;
    const k = Math.min(1, c.t),
      up = c.to[1] > c.from[1] ? Math.min(1, k * 1.6) : Math.max(0, k * 1.6 - 0.6); // first up and then on, or first on and then down
    const { p, body } = this;
    p.x = c.from[0] + (c.to[0] - c.from[0]) * k;
    p.z = c.from[2] + (c.to[2] - c.from[2]) * k;
    p.y = c.from[1] + (c.to[1] - c.from[1]) * up;
    body.low += (1 - body.low) * Math.min(1, dt * 6);
    body.vx = body.vz = body.vy = 0;
    if (k === 1) this.climb = null;
    return true;
  }
  // What it is like to be there, besides walking.
  #felt(dt) {
    const { p, body, w } = this,
      c = w.rock.near(this.#cell(), 3);
    if (c >= 0) w.stranger.at = c;
    w.stranger.noise = this.tread * (Math.hypot(body.vx, body.vz) > 3 ? 1.25 : 1);
    if ((this.due = (this.due ?? 0) - dt) < 0) {
      this.due = 0.4;
      w.notice();
      this.hole.renew();
      // the first of them running: far off, and only once
      const run = !this.fled && w.s.people.find(p => p.act?.k === 'bolt');
      if (run && (this.fled = true)) this.#heard(w.where(run, w.s.now).p, 'scuttle');
      this.#missed();
    }
    this.told = (this.told ?? 0) - dt;
    this.#noises(dt);
    this.#glimpse(dt);
    if (body.low > 0.6) this.#once('low', 'Too low for you here. You go on hands and knees.');
    if (p.z < 0.15) {
      this.quit();
      this.out();
    }
  }
  #cell() {
    return cellAt(this.p.x, this.p.y + 0.2, Math.max(C, this.p.z));
  }
  eye() {
    const { p, body, hole } = this,
      low = body.low,
      y = p.y + 1.62 - 0.92 * low,
      roof = hole.roof(p.x, p.y + 0.5, p.z) ?? y + 1;
    return {
      x: p.x,
      y: Math.min(y, roof - 0.14) + Math.sin(body.bob * 2) * 0.02 * (1 + low),
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
      roll: Math.sin(body.bob) * 0.025 * low,
    };
  }
}
