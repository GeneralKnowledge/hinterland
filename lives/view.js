// The village, the road, the gate and the street, painted small, with everybody going about their day. It decides nothing: it is given today's trips.
import { now } from '../record/form.js';
const GROUND = [
    ['#b98f4a', '#94713a'],
    ['#c9ccc4', '#a9aea8'],
    ['#87a35a', '#6c8948'],
    ['#9fae52', '#7f9340'],
  ], // autumn, winter, spring, summer
  FIELD = ['#d9b45f', '#dfe1da', '#7c9f4c', '#e0c04e'],
  ROOF = {
    farmer: '#8a5a33',
    baker: '#b5432e',
    miller: '#5d6f86',
    guard: '#49415c',
    hunter: '#58633a',
    fisher: '#3f7480',
  },
  COAT = ['#7a2f3b', '#2f5673', '#8b6b22', '#4d5b2f', '#6b3f73', '#a3532a', '#2d6a62'];

// The whole land from above: where people live, who is on the way today, and where the robbers are.
const PAPER = { '.': '#a9b36b', f: '#6f8b4d', w: '#5b93a8', r: '#7fb0bd' },
  DOT = { town: 5.5, city: 7, village: 3.6, hamlet: 2.6, lone: 1.3 };

export class View {
  constructor(canvas, picked, placed) {
    this.wide = false; // the whole land rather than the village and the street
    this.pan = null;
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.slots = new Map();
    this.t = 1;
    this.trips = new Map();
    let from = null;
    canvas.addEventListener('pointerdown', e => (from = { x: e.clientX, y: e.clientY, pan: this.pan, far: 0 }));
    canvas.addEventListener('pointermove', e => {
      if (!from || !this.wide) return;
      from.far = Math.max(from.far, Math.hypot(e.clientX - from.x, e.clientY - from.y));
      if (from.far < 8) return;
      this.pan = [from.pan[0] - (e.clientX - from.x) / this.px, from.pan[1] - (e.clientY - from.y) / this.px];
      this.draw();
    });
    canvas.addEventListener('click', e => {
      const box_ = canvas.getBoundingClientRect(),
        moved = from?.far > 8;
      from = null;
      if (!this.wide) return;
      if (moved) return;
      let best = null,
        near = 24;
      for (const p of this.L.land.places()) {
        const at = this.on(p.at),
          d = Math.hypot(at[0] - e.clientX + box_.left, at[1] - e.clientY + box_.top);
        if (d < near) [best, near] = [p.id, d];
      }
      if (best) placed(best);
    });
    for (const x of ['pointercancel', 'pointerleave']) canvas.addEventListener(x, () => (from = null));
    canvas.addEventListener('click', e => {
      if (this.wide) return;
      const box = canvas.getBoundingClientRect(),
        x = e.clientX - box.left,
        y = e.clientY - box.top;
      let best = null,
        near = 26;
      for (const h of this.L?.rest.homes ?? []) {
        const at = this.at(h),
          d = Math.hypot(at.x - x, at.y - 6 * this.u - y);
        if (d < near) [best, near] = [h, d];
      }
      if (best && this.L.b.members(best).length) picked(this.L.head(best));
    });
    new ResizeObserver(() => this.size()).observe(canvas);
  }
  size() {
    const { clientWidth: w, clientHeight: h } = this.c,
      k = Math.min(3, devicePixelRatio || 1);
    if (!w || !h) return;
    this.c.width = w * k;
    this.c.height = h * k;
    this.g.setTransform(k, 0, 0, k, 0, 0);
    [this.w, this.h] = [w, h];
    this.u = Math.min(w / 390, h / 270);
    this.draw();
  }
  begin(L) {
    this.L = L;
    this.pan = [...L.b.get(L.at.town).at];
    this.paper = null;
    this.slots.clear();
    this.trips.clear();
    this.draw();
  }
  // A place of its own for every household, kept while it lives there.
  slot(h) {
    const s = this.L.b.place(h);
    const had = this.slots.get(h);
    if (had?.s === s) return had.i;
    const used = new Set(
      [...this.slots].filter(([x, v]) => v.s === s && x !== h && this.L.b.is(x)).map(([, v]) => v.i),
    );
    let i = 0;
    while (used.has(i)) i++;
    this.slots.set(h, { s, i });
    return i;
  }
  at(h) {
    const { w, h: H, u } = this,
      i = this.slot(h);
    if (this.L.b.place(h) === this.L.at.village) {
      const a = i * 2.4 + 0.6,
        r = (18 + 13 * Math.sqrt(i)) * u;
      return { x: w * 0.2 + Math.cos(a) * r * 1.05, y: H * 0.55 + Math.sin(a) * r * 0.85 };
    }
    const row = i % 3;
    return { x: w * 0.57 + (Math.floor(i / 3) * 27 + row * 7) * u, y: H * (0.34 + row * 0.19) };
  }
  spot(to, who) {
    const { w, h: H, u } = this,
      j = +who.slice(1);
    if (to === 'gate') return { x: w * 0.475 + ((j % 5) - 2) * 3 * u, y: H * 0.52 + (j % 3) * 3 * u };
    if (to === 'field') return { x: w * (0.05 + ((j * 7) % 31) / 100), y: H * (0.84 + ((j * 3) % 9) / 100) };
    if (to === 'work') return { x: w * (0.6 + ((j * 7) % 34) / 100), y: H * (0.24 + ((j * 5) % 50) / 100) };
    return this.L.b.is(to) && this.L.b.place(to) ? this.at(to) : null;
  }
  // Today's trips, one for each person: a cart or a visit rather than work.
  walk(trips) {
    this.trips.clear();
    const worth = t => (t.cart ? 3 : t.to[0] === 'h' && t.to.length > 1 && t.to !== 'field' ? 2 : 1);
    for (const t of trips)
      if (!this.trips.has(t.who) || worth(t) > worth(this.trips.get(t.who))) this.trips.set(t.who, t);
    this.t = 0;
  }
  show(wide) {
    this.wide = wide;
    this.c.style.touchAction = wide ? 'none' : '';
    this.draw();
  }
  on([x, y]) {
    return [(x - this.pan[0]) * this.px + this.w / 2, (y - this.pan[1]) * this.px + this.h / 2];
  }
  land() {
    const { g, w, h: H, L } = this,
      { land, b } = L,
      map = b.w.rest.map,
      side = map ? map.n * map.cell : 16000,
      hold = (v, half) => (half * 2 >= side ? side / 2 : Math.min(side - half, Math.max(half, v)));
    this.px = Math.max(w, H) / Math.min(side, 16000);
    this.pan = [hold(this.pan[0], w / 2 / this.px), hold(this.pan[1], H / 2 / this.px)];
    g.fillStyle = PAPER['.'];
    g.fillRect(0, 0, w, H);
    if (map) {
      if (!this.paper) {
        this.paper = Object.assign(document.createElement('canvas'), { width: map.n, height: map.n });
        const q = this.paper.getContext('2d');
        for (let i = 0; i < map.look.length; i++) {
          q.fillStyle = PAPER[map.look[i]];
          q.fillRect(i % map.n, Math.floor(i / map.n), 1, 1);
        }
      }
      const [x, y] = this.on([0, 0]);
      g.drawImage(this.paper, x, y, side * this.px, side * this.px);
    }
    g.lineJoin = 'round';
    g.strokeStyle = '#ead9a688';
    g.lineWidth = 1.6;
    const lone = new Set(b.w.places.filter(p => p.kind === 'lone').map(p => p.id));
    for (const r of b.w.rest.roads) if (!lone.has(r.a) && !lone.has(r.b)) this.path(r.way);
    g.textAlign = 'center';
    g.lineWidth = 3;
    for (const p of b.w.places) {
      if (p.end !== null) continue;
      const [x, y] = this.on(p.at);
      if (x < -40 || y < -20 || x > w + 40 || y > H + 20) continue;
      const camp = p.kind === 'camp',
        own = p.id === L.at.town || p.id === L.at.village;
      g.fillStyle = camp ? '#a8281e' : (land.s.hungry[p.id] ?? 0) > 3 ? '#ffb39e' : '#fff';
      g.beginPath();
      if (camp) {
        g.moveTo(x, y - 6);
        g.lineTo(x + 5.5, y + 4);
        g.lineTo(x - 5.5, y + 4);
      } else g.arc(x, y, DOT[p.kind] ?? 3, 0, 7);
      g.fill();
      if (own) {
        g.strokeStyle = '#4a2433';
        g.stroke();
      }
      if (own || p.kind === 'town' || p.kind === 'city' || p.id === this.place) {
        g.font = `700 ${own ? 14 : 13}px Alegreya, serif`;
        g.strokeStyle = '#2a171daa';
        g.strokeText(p.name, x, y - 9);
        g.fillStyle = '#fff';
        g.fillText(p.name, x, y - 9);
      }
    }
    g.textAlign = 'left';
    for (const m of land.moves ?? []) {
      m.line ??= land.ways.line(m.by);
      const [x, y] = this.on(along(m.line, m.from + (m.to - m.from) * Math.min(1, this.t)));
      if (m.band) for (let i = 0; i < 4; i++) this.body(m.who, { x: x + i * 4 - 6, y: y + (i % 2) * 2 }, false, 0);
      else this.body(m.who, { x, y }, true, 0);
    }
  }
  path(l) {
    this.g.beginPath();
    for (const p of l) this.g.lineTo(...this.on(p));
    this.g.stroke();
  }
  draw(mark = this.mark) {
    if (this.w && this.L && this.wide) return this.land();
    const { g, w, h: H, u, L } = this;
    if (!w) return;
    const season = L ? Math.floor(((L.b.day - 1 + 96) % 96) / 24) : 3,
      [a, b] = GROUND[season],
      sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, b);
    sky.addColorStop(0.3, a);
    sky.addColorStop(1, a);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, H);
    // fields
    for (let i = 0; i < 7; i++) {
      g.fillStyle = i % 2 ? FIELD[season] : b;
      g.beginPath();
      const x = w * 0.01 + i * w * 0.06;
      g.moveTo(x, H * 0.82);
      g.lineTo(x + w * 0.055, H * 0.81);
      g.lineTo(x + w * 0.075, H);
      g.lineTo(x + w * 0.012, H);
      g.fill();
    }
    // the road and the street
    g.strokeStyle = season === 1 ? '#8f8676' : '#dcc593';
    g.lineCap = 'round';
    g.lineWidth = 9 * u;
    g.beginPath();
    g.moveTo(w * 0.2, H * 0.55);
    g.bezierCurveTo(w * 0.32, H * 0.64, w * 0.4, H * 0.52, w * 0.5, H * 0.525);
    g.lineTo(w * 1.02, H * 0.44);
    g.stroke();
    if (!L) return;
    // the wall, and the gate in it
    g.strokeStyle = '#5b4a42';
    g.lineWidth = 7 * u;
    g.beginPath();
    g.moveTo(w * 0.53, -5);
    g.lineTo(w * 0.495, H * 0.43);
    g.moveTo(w * 0.49, H * 0.62);
    g.lineTo(w * 0.5, H + 5);
    g.stroke();
    for (const y of [0.42, 0.63]) {
      g.fillStyle = '#3e322d';
      g.fillRect(w * 0.492 - 7 * u, H * y - 15 * u, 14 * u, 20 * u);
      g.fillStyle = '#7d685d';
      g.fillRect(w * 0.492 - 7 * u, H * y - 15 * u, 6 * u, 20 * u);
    }
    const homes = L.rest.homes.filter(x => L.b.members(x).length).map(x => [x, this.at(x)]).sort((x, y) => x[1].y - y[1].y); // prettier-ignore
    for (const [x, at] of homes) this.house(x, at, season, mark?.homes?.includes(x));
    g.font = `700 ${15 * u}px Alegreya, serif`;
    g.fillStyle = '#fff';
    g.shadowColor = '#000a';
    g.shadowBlur = 4;
    g.textAlign = 'center';
    g.fillText(L.b.get(L.at.village).name, w * 0.2, H * 0.27);
    g.fillText(L.b.get(L.at.town).name, w * 0.78, H * 0.22);
    g.shadowBlur = 0;
    g.textAlign = 'left';
    // people, on their way there and back
    const t = this.t;
    if (t < 1)
      for (const [p, trip] of this.trips) {
        const home = L.b.is(p) && L.home(p);
        if (!home) continue;
        const from = this.at(home),
          to = this.spot(trip.to, p);
        if (!to) continue;
        const late = ((+p.slice(1) * 13) % 20) / 100,
          s = Math.min(1, Math.max(0, (t - late) / 0.8)),
          k = s < 0.35 ? s / 0.35 : s > 0.65 ? (1 - s) / 0.35 : 1,
          // through the gate, if it is on the other side
          over = from.x < w * 0.49 !== to.x < w * 0.49 && trip.to !== 'gate',
          mid = { x: w * 0.492, y: H * 0.525 },
          pt = over ? (k < 0.5 ? mix(from, mid, k * 2) : mix(mid, to, k * 2 - 1)) : mix(from, to, k);
        if (k > 0.02) this.body(p, pt, trip.cart, Math.abs(Math.sin(s * 40)) * 1.4);
      }
    const g0 = L.holder('guard of the gate')[0];
    if (g0 && !(t < 1)) this.body(g0, { x: w * 0.475, y: H * 0.53 }, false, 0);
  }
  house(h, { x, y }, season, lit) {
    const { g, u, L } = this,
      n = L.b.members(h).length,
      s = (9 + Math.min(5, n * 0.8)) * u,
      trade = L.b.get(h).trade;
    g.fillStyle = '#0003';
    g.beginPath();
    g.ellipse(x + s * 0.25, y + s * 0.45, s * 1.1, s * 0.35, 0, 0, 7);
    g.fill();
    if (lit) {
      g.strokeStyle = '#fff';
      g.lineWidth = 2.5 * u;
      g.beginPath();
      g.ellipse(x, y + s * 0.1, s * 1.6, s * 1.25, 0, 0, 7);
      g.stroke();
    }
    g.fillStyle = '#e9d9bd';
    g.fillRect(x - s * 0.8, y - s * 0.35, s * 1.6, s * 0.85);
    g.fillStyle = '#0002';
    g.fillRect(x + s * 0.15, y - s * 0.35, s * 0.65, s * 0.85);
    g.fillStyle = '#4a3227';
    g.fillRect(x - s * 0.45, y - s * 0.02, s * 0.32, s * 0.52);
    g.fillStyle = season === 1 ? '#eef0ec' : (ROOF[trade] ?? '#7b5a48');
    g.beginPath();
    g.moveTo(x - s, y - s * 0.3);
    g.lineTo(x - s * 0.55, y - s * 1.1);
    g.lineTo(x + s * 0.55, y - s * 1.1);
    g.lineTo(x + s, y - s * 0.3);
    g.fill();
    if (trade === 'baker') {
      g.fillStyle = '#5b4a42';
      g.fillRect(x + s * 0.2, y - s * 1.5, s * 0.25, s * 0.6);
      g.fillStyle = '#fff8';
      for (const [i, r] of [[0, 0.18], [1, 0.26], [2, 0.34]]) { g.beginPath(); g.arc(x + s * (0.35 + i * 0.22), y - s * (1.75 + i * 0.4), s * r, 0, 7); g.fill(); } // prettier-ignore
    }
    if (trade === 'miller') {
      g.strokeStyle = '#f2ead9';
      g.lineWidth = 1.6 * u;
      const a = L.b.day * 0.7 + this.t * 5;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x, y - s * 1.1); g.lineTo(x + Math.cos(a + i * 1.57) * s * 1.1, y - s * 1.1 + Math.sin(a + i * 1.57) * s * 1.1); g.stroke(); } // prettier-ignore
    }
    if ((L.rest.hungry[h] ?? 0) > 1) {
      g.fillStyle = '#fff';
      g.font = `700 ${13 * u}px sans-serif`;
      g.fillText('!', x + s * 0.9, y - s * 0.9);
    }
  }
  body(p, { x, y }, cart, hop) {
    const { g, u, L } = this,
      k = (L.age(p) < 14 ? 0.7 : 1) * u;
    if (cart) {
      g.fillStyle = '#6b4a2c';
      g.fillRect(x + 4 * u, y - 5 * u, 10 * u, 5 * u);
      g.fillStyle = '#ead9a6';
      g.fillRect(x + 5 * u, y - 8 * u, 8 * u, 3.4 * u);
      g.fillStyle = '#2d2019';
      g.beginPath();
      g.arc(x + 9 * u, y, 2.4 * u, 0, 7);
      g.fill();
    }
    g.fillStyle = COAT[+p.slice(1) % COAT.length];
    g.beginPath();
    g.moveTo(x, y - 8 * k - hop);
    g.lineTo(x + 3.2 * k, y);
    g.lineTo(x - 3.2 * k, y);
    g.fill();
    g.fillStyle = '#e8bf9a';
    g.beginPath();
    g.arc(x, y - 8.6 * k - hop, 2.1 * k, 0, 7);
    g.fill();
  }
  // The households an event is about, to be ringed.
  about(e) {
    const { L } = this,
      l = e ? [e.by, e.to, ...e.who].filter(Boolean) : [];
    this.mark = {
      homes: l.map(x => (x[0] === 'h' ? x : x[0] === 'p' ? now(L.b.get(x).homes) : null)).filter(Boolean),
    };
    if (this.t >= 1) this.draw();
  }
}
const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
// Where one is after a part of the way.
function along(l, part) {
  const long = l.map((p, i) => (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0));
  let left = long.reduce((a, v) => a + v, 0) * part;
  for (let i = 1; i < l.length; i++) {
    if (left <= long[i]) return [0, 1].map(k => l[i - 1][k] + (l[i][k] - l[i - 1][k]) * (left / (long[i] || 1)));
    left -= long[i];
  }
  return l.at(-1);
}
