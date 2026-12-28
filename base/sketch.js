// A sheet to draw an outline on, seen from above with whoever holds it in the middle: one stroke of a finger draws the whole shape, and then any
// corner can be pulled about. A tap on the ground puts a corner there, a tap on a wall puts the door there. Open it with shell.aside(sketch).
//   new Sketch({ title, me: () => ({ x, z, yaw }), ground(x, z), wet(x, z), trees(x, z, r) => [{ x, z, r }], blocks(x, z) => bool,
//     say(plan) => { why, line }, done(plan), onShut, options: [{ key, of: [[value, label] ...] }] })
// plan: { pts: [[x, z] ...] in the world, trees: [the trunk's thickness at each corner, or 0], door: { i, t }, and the options }
import { simple, tidy, wallAt, inside } from './plan.js';

const WIDE = 24, // metres from one side of the sheet to the other
  SNAP = 0.95,
  $ = (tag, o = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), o);
    e.append(...kids);
    return e;
  };
const CSS = `.sketch{position:fixed;inset:0;z-index:30;overflow:auto;background:#1b1916;color:#e9e2d3;font:16px/1.45 Georgia,serif;display:flex;flex-flow:column;align-items:center;gap:10px;padding:calc(12px + env(safe-area-inset-top)) 14px calc(14px + env(safe-area-inset-bottom));box-sizing:border-box}.sketch[hidden]{display:none}.sketch .top{display:flex;width:100%;max-width:640px;align-items:center;justify-content:space-between}.sketch h2{font-size:20px;font-weight:normal;margin:0}.sketch canvas{position:static;height:auto;width:min(100%,640px,calc(100dvh - 250px));min-width:240px;aspect-ratio:1;touch-action:none;border-radius:6px;cursor:crosshair;flex:none}.sketch .say{width:100%;max-width:640px;min-height:3em}.sketch .say b{font-weight:normal;color:#e8a07a}.sketch .row{display:flex;flex-wrap:wrap;gap:8px;width:100%;max-width:640px}.sketch button{min-height:44px;margin:0}.sketch button[aria-pressed=true]{outline:2px solid #d8b77a}.sketch button:disabled{opacity:.4}@media(orientation:landscape) and (max-height:560px){.sketch{display:grid;grid-template-columns:auto minmax(220px,1fr);grid-template-rows:auto 1fr auto auto;justify-content:center;align-items:start;column-gap:18px}.sketch canvas{grid-row:1/5;width:calc(100dvh - 28px)}.sketch .top,.sketch .say,.sketch .row{grid-column:2;max-width:380px}}`;

export class Sketch {
  constructor(o) {
    Object.assign(this, o);
    if (!document.getElementById('sketch-style'))
      document.head.append($('style', { id: 'sketch-style', textContent: CSS }));
    this.el = $('section', { className: 'sketch', hidden: true });
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', o.title);
    this.paper = $('canvas');
    this.line = $('div', { className: 'say' });
    this.line.setAttribute('aria-live', 'polite');
    this.go = $('button', { textContent: o.go ?? 'Peg it out', onclick: () => this.done(this.plan()) });
    this.again = $('button', { className: 'quiet', textContent: 'Start again', onclick: () => this.clear() });
    this.chosen = {};
    const kinds = $('div', { className: 'row' });
    for (const { key, of } of o.options ?? []) {
      this.chosen[key] = of[0][0];
      const bs = of.map(([v, label]) =>
        $('button', {
          className: 'quiet',
          textContent: label,
          onclick: () => {
            this.chosen[key] = v;
            bs.forEach((b, i) => b.setAttribute('aria-pressed', of[i][0] === v));
            this.show();
          },
        }),
      );
      bs.forEach((b, i) => b.setAttribute('aria-pressed', !i));
      kinds.append(...bs);
    }
    this.el.append(
      $(
        'div',
        { className: 'top' },
        $('h2', { textContent: o.title }),
        $('button', { className: 'quiet', textContent: 'Close', onclick: o.onShut }),
      ),
      this.paper,
      this.line,
      kinds,
      $('div', { className: 'row' }, this.go, this.again),
    );
    document.body.append(this.el);
    addEventListener(
      'keydown',
      e => {
        if (this.el.hidden || e.code !== 'Escape') return;
        e.stopImmediatePropagation();
        o.onShut();
      },
      true,
    );
    for (const n of ['touchstart', 'wheel'])
      this.el.addEventListener(n, e => e.stopPropagation(), { passive: true });
    this.el.addEventListener('pointerdown', e => e.stopPropagation());
    const c = this.paper;
    c.onpointerdown = e => {
      if (this.hold) return;
      c.setPointerCapture(e.pointerId);
      this.#down(this.#at(e), e.pointerId);
    };
    c.onpointermove = e => {
      if (this.hold?.id === e.pointerId)
        for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e])
          this.#move(this.#at(q));
    };
    c.onpointerup = c.onpointercancel = e => {
      if (this.hold?.id !== e.pointerId) return;
      const up = e.type === 'pointerup';
      this.#up(up);
    };
    addEventListener('resize', () => !this.el.hidden && this.#size());
  }
  start() {
    const m = this.me();
    this.o = { x: m.x, z: m.z, c: Math.cos(m.yaw), s: Math.sin(m.yaw) };
    this.wood = this.trees(m.x, m.z, WIDE * 0.75);
    this.pts = [];
    this.door = null;
    this.hold = null;
    this.#size();
  }
  stop() {
    this.hold = null;
  }
  clear() {
    this.pts = [];
    this.door = null;
    this.show();
  }
  // The world and the sheet: straight ahead is up.
  world([u, v]) {
    const { x, z, c, s } = this.o;
    return [x + u * c + v * s, z - u * s + v * c];
  }
  sheet([x, z]) {
    const { c, s } = this.o,
      a = x - this.o.x,
      b = z - this.o.z;
    return [((a * c - b * s) / WIDE + 0.5) * this.n, ((a * s + b * c) / WIDE + 0.5) * this.n];
  }
  #at(e) {
    const r = this.paper.getBoundingClientRect();
    return this.world([
      ((e.clientX - r.left) / r.width - 0.5) * WIDE,
      ((e.clientY - r.top) / r.height - 0.5) * WIDE,
    ]);
  }
  get thumb() {
    return (24 / (this.paper.getBoundingClientRect().width || 300)) * WIDE; // metres that a finger covers
  }
  #tree(p) {
    let best = null,
      d = Math.max(SNAP, this.thumb * 0.6);
    for (const t of this.wood) {
      const e = Math.hypot(t.x - p[0], t.z - p[1]);
      if (e < d && !this.pts.some(q => q !== this.hold?.p && Math.hypot(q[0] - t.x, q[1] - t.z) < 0.05))
        [best, d] = [t, e];
    }
    return best;
  }
  snap(p) {
    const t = this.#tree(p);
    return t ? [t.x, t.z] : p;
  }
  #down(p, id) {
    const near = this.pts
      .map((q, i) => ({ i, d: Math.hypot(q[0] - p[0], q[1] - p[1]) }))
      .sort((a, b) => a.d - b.d)[0];
    this.hold =
      near && near.d < this.thumb ? { id, i: near.i, p: this.pts[near.i], from: p } : { id, stroke: [p] };
  }
  #move(p) {
    const h = this.hold;
    if (h.stroke) {
      const l = h.stroke.at(-1);
      if (Math.hypot(l[0] - p[0], l[1] - p[1]) > 0.15 && h.stroke.length < 900) h.stroke.push(p);
    } else if (h.moved || Math.hypot(p[0] - h.from[0], p[1] - h.from[1]) > 0.3) {
      h.moved = true;
      h.p = this.pts[h.i] = this.snap(p);
    }
    this.show();
  }
  #up(kept) {
    const h = this.hold;
    this.hold = null;
    if (h.stroke && kept) {
      const long = h.stroke.reduce(
        (s, p, i, l) => s + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0),
        0,
      );
      if (long > 5) {
        const got = simple(h.stroke);
        this.pts = [];
        for (const p of got) this.pts.push(this.snap(p));
        this.door = null;
      } else if (long < 1.2) this.#tap(h.stroke[0]);
    }
    if (this.pts.length > 2) {
      // a corner pulled onto the next one is gone
      const d = this.door && this.#doorAt();
      this.pts = tidy(this.pts, 0.5, 0.02);
      if (d) this.door = d;
    }
    this.show();
  }
  #tap(p) {
    const { pts } = this,
      w = pts.length > 2 && wallAt(pts, ...p);
    if (w && w.d < this.thumb * 0.8) return (this.door = p);
    const q = this.snap(p);
    if (pts.length < 3) pts.push(q);
    else if (pts.length < 12) pts.splice(w.i + 1, 0, q);
  }
  #doorAt() {
    const w = wallAt(this.pts, ...this.door),
      a = this.pts[w.i],
      b = this.pts[(w.i + 1) % this.pts.length],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [a[0] + ((b[0] - a[0]) * w.t) / L, a[1] + ((b[1] - a[1]) * w.t) / L];
  }
  // What has been drawn. The door is where it was put, or else in the wall nearest to whoever draws.
  plan() {
    const pts = tidy(this.pts, 0.02, 0.001),
      trees = pts.map(p => this.wood.find(t => Math.hypot(t.x - p[0], t.z - p[1]) < 0.02)?.r ?? 0);
    let door = null;
    if (pts.length > 2) {
      const w = wallAt(pts, ...(this.door ?? [this.o.x, this.o.z]));
      door = { i: w.i, t: w.t, put: !!this.door };
    }
    return { pts, trees, door, ...this.chosen };
  }
  #size() {
    const n =
      Math.round(
        Math.min(1100, this.paper.getBoundingClientRect().width * Math.min(2, devicePixelRatio || 1)),
      ) || 600;
    this.n = this.paper.width = this.paper.height = n;
    this.#lay();
    this.show();
  }
  // The ground as it lies, once: lighter where it is higher, a line for every half metre.
  #lay() {
    const { n } = this,
      M = 97,
      hs = [],
      land = (this.land = document.createElement('canvas'));
    land.width = land.height = n;
    const g = land.getContext('2d');
    let lo = 1e9,
      hi = -1e9;
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const [x, z] = this.world([(i / (M - 1) - 0.5) * WIDE, (j / (M - 1) - 0.5) * WIDE]),
          h = this.ground(x, z);
        hs.push([h, this.wet(x, z), this.blocks(x, z)]);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
    const s = n / (M - 1);
    for (let j = 0; j < M - 1; j++)
      for (let i = 0; i < M - 1; i++) {
        const [h, wet, no] = hs[j * M + i],
          k = (h - lo) / Math.max(2, hi - lo);
        g.fillStyle = wet ? '#2f4c58' : no ? '#4a3b30' : `rgb(${58 + 46 * k},${66 + 44 * k},${44 + 30 * k})`;
        g.fillRect(i * s, j * s, s + 1, s + 1);
      }
    // lines of one height
    g.strokeStyle = 'rgba(240,230,200,.28)';
    g.lineWidth = n / 600;
    g.beginPath();
    for (let j = 0; j < M - 1; j++)
      for (let i = 0; i < M - 1; i++) {
        const c = [hs[j * M + i][0], hs[j * M + i + 1][0], hs[(j + 1) * M + i + 1][0], hs[(j + 1) * M + i][0]],
          at = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; // prettier-ignore
        for (let v = Math.ceil(Math.min(...c) * 2) / 2; v < Math.max(...c); v += 0.5) {
          const l = [];
          for (let k = 0; k < 4; k++) {
            const a = c[k],
              b = c[(k + 1) % 4];
            if (a > v === b > v) continue;
            const t = (v - a) / (b - a);
            l.push([0, 1].map(q => (at[k][q] + (at[(k + 1) % 4][q] - at[k][q]) * t) * s));
          }
          if (l.length > 1) {
            g.moveTo(...l[0]);
            g.lineTo(...l[1]);
          }
        }
      }
    g.stroke();
    const px = n / WIDE;
    for (const t of this.wood) {
      const [x, y] = this.sheet([t.x, t.z]);
      g.fillStyle = 'rgba(24,42,18,.5)';
      g.beginPath();
      g.arc(x, y, px * (0.7 + t.r), 0, 7);
      g.fill();
      g.fillStyle = '#7a5a3a';
      g.beginPath();
      g.arc(x, y, Math.max(px * t.r, n / 130), 0, 7);
      g.fill();
    }
    // whoever is drawing
    g.fillStyle = '#e9e2d3';
    g.beginPath();
    g.moveTo(n / 2, n / 2 - n / 45);
    g.lineTo(n / 2 + n / 70, n / 2 + n / 80);
    g.lineTo(n / 2 - n / 70, n / 2 + n / 80);
    g.fill();
  }
  show() {
    const g = this.paper.getContext('2d'),
      { n, pts, hold } = this,
      px = n / WIDE;
    g.drawImage(this.land, 0, 0);
    // five metres, to go by
    g.strokeStyle = g.fillStyle = 'rgba(233,226,211,.75)';
    g.lineWidth = n / 300;
    g.font = `${n / 28}px Georgia,serif`;
    g.textAlign = 'left';
    g.beginPath();
    g.moveTo(n * 0.04, n * 0.965);
    g.lineTo(n * 0.04 + 5 * px, n * 0.965);
    g.stroke();
    g.fillText('5 m', n * 0.04, n * 0.95);
    if (hold?.stroke?.length > 1) {
      g.strokeStyle = '#f0d79a';
      g.lineWidth = n / 110;
      g.lineJoin = g.lineCap = 'round';
      g.beginPath();
      hold.stroke.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...this.sheet(p)));
      g.stroke();
    }
    const plan = this.plan(),
      told = this.say(plan),
      drawing = hold?.stroke && hold.stroke.length > 6;
    if (pts.length && !drawing) {
      const s = pts.map(p => this.sheet(p));
      g.beginPath();
      s.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p));
      if (pts.length > 2) g.closePath();
      g.fillStyle = told.why ? 'rgba(200,90,60,.30)' : 'rgba(240,215,154,.26)';
      if (pts.length > 2) g.fill();
      g.strokeStyle = told.why ? '#e07a55' : '#f0d79a';
      g.lineWidth = n / 90;
      g.lineJoin = 'round';
      g.stroke();
      if (pts.length > 2) this.#marks(g, plan, px);
      pts.forEach((p, i) => {
        const tree = this.wood.some(t => Math.hypot(t.x - p[0], t.z - p[1]) < 0.02);
        g.beginPath();
        g.arc(...s[i], n / (tree ? 42 : 58), 0, 7);
        g.fillStyle = tree ? '#8fbf62' : '#f7ecd0';
        g.fill();
        g.lineWidth = n / 300;
        g.strokeStyle = '#1b1916';
        g.stroke();
      });
    }
    this.go.disabled = !!told.why;
    this.line.replaceChildren(told.why ? $('b', { textContent: told.why }) : told.line);
  }
  #marks(g, plan, px) {
    const { pts, door } = plan;
    g.font = `${this.n / 30}px Georgia,serif`;
    g.textAlign = 'center';
    g.fillStyle = '#f7ecd0';
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        nx = (b[1] - a[1]) / L,
        nz = -(b[0] - a[0]) / L,
        out = inside(pts, m[0] + nx * 0.05, m[1] + nz * 0.05) ? -1 : 1,
        [x, y] = this.sheet([m[0] + nx * out * 0.95, m[1] + nz * out * 0.95]);
      if (L > 1.4) g.fillText(L.toFixed(1), x, y + this.n / 90);
      if (door?.i !== i) return;
      const w = [0.6, -0.6].map(k =>
        this.sheet([a[0] + ((b[0] - a[0]) * (door.t + k)) / L, a[1] + ((b[1] - a[1]) * (door.t + k)) / L]),
      );
      g.lineWidth = px * 0.42;
      g.strokeStyle = '#7d4f2a';
      g.beginPath();
      g.moveTo(...w[0]);
      g.lineTo(...w[1]);
      g.stroke();
    });
  }
}
