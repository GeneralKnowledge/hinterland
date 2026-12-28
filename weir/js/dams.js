// What stands in the way of the water and can be put there or taken away: people's timber weirs and beavers' dams. No drawing in it.
// A dam is squares of the grid whose bed is raised. Water running hard over it carries the top off, bit by bit, so a flood can break one.
//
// How large people's may be is held to what was built in the Middle Ages with timber, brushwood and hands: across a brook, as high as a
// person's chest. Larger rivers were only ever dammed by rows of oak piles and a town's work of years, as at Toulouse (Bazacle, 400 m long,
// first named in 1177), and kept low. So here a strong river can't be shut: the logs are carried off before they hold.
export const LIMIT = {
  high: 1.5, // metres over the bed
  long: 26, // metres from bank to bank
  strong: 1.1, // square metres a second: a stream that carries logs away while they are being set
};
export const NOTCH = 0.2; // how much lower a dam is where it feeds a wheel
const BREAKS = { log: 0.4, stick: 0.42 }, // how much may run over one metre of it, cubic metres a second
  LEAK = { log: 0.05, stick: 0.03 };

export class Dams {
  constructor(flow) {
    this.flow = flow;
    this.at = new Map(); // square: { top, want, kind, dam }
    this.list = []; // { id, kind, row: [squares], crest, work: hours of one person, logs }
    this.changed = new Set();
    this.lost = 0;
    this.n = 0;
  }
  // The squares of a line across the valley from (x, z), square to the brook's fall, that lie lower than `crest`. bow: how far its middle is
  // pushed downstream. Rows run along x; squares that touch at a corner shut the water off as well.
  line(x, z, crest, bow = 0, long = LIMIT.long) {
    const f = this.flow,
      c0 = f.cell(x, z);
    if (c0 < 0) return null;
    const i0 = c0 % f.nx,
      j0 = (c0 - i0) / f.nx,
      row = [];
    let far = 0;
    for (const s of [-1, 1]) {
      let was = j0;
      for (let k = s < 0 ? 0 : 1; ; k++) {
        const i = i0 + s * k;
        if (i < 2 || i > f.nx - 3) return null;
        const j = j0 - Math.round(((k * f.size) / 7) ** 2 * bow),
          c = j * f.nx + i;
        for (let q = Math.min(j, was + 1); q < Math.max(j, was); q++) row.push(q * f.nx + i);
        was = j;
        if (f.ground[c] >= crest) break;
        row.push(c);
        if (k * f.size > long) return null;
      }
      far += Math.abs(s);
    }
    return row;
  }
  lay(kind, row, crest) {
    const d = { id: ++this.n, kind, row, crest, laid: 0 };
    this.list.push(d);
    for (const c of row) this.at.set(c, { top: this.at.get(c)?.top ?? 0, kind, dam: d });
    return d;
  }
  // A dam that is to be higher, and so longer.
  extend(d, row, crest) {
    d.crest = crest;
    for (const c of row)
      if (!this.at.has(c)) {
        this.at.set(c, { top: 0, kind: d.kind, dam: d });
        d.row.push(c);
      }
  }
  // How much of a square's height is there, in metres over the ground.
  raise(c, by) {
    const o = this.at.get(c),
      f = this.flow;
    if (!o) return;
    const was = o.top;
    o.top = Math.max(0, o.top + by);
    o.dam.laid += Math.max(0, o.top - was);
    f.bed[c] = f.ground[c] + o.top;
    // the water that stood there is pushed upstream
    const d = Math.min(f.h[c], Math.max(0, o.top - was));
    f.h[c] -= d;
    f.h[c - f.nx] += d;
    f.wet(c - f.nx);
    this.changed.add(c);
    this.#leaks();
  }
  short(c) {
    const o = this.at.get(c);
    return o.dam.crest - (o.firm ? NOTCH : 0) - this.flow.ground[c] - o.top;
  }
  #leaks() {
    const f = this.flow;
    f.seeps = f.seeps.filter(s => !s.dam);
    for (const [c, o] of this.at)
      if (o.top > 0.2) f.seeps.push({ a: c - f.nx, b: c + f.nx, k: LEAK[o.kind], dam: true });
  }
  // Water that runs too hard over the top takes it along; where some has gone more runs through, so a hole grows.
  wear(dt) {
    const f = this.flow;
    let moved = false;
    for (const [c, o] of this.at) {
      if (o.top <= 0 || o.firm) continue; // the notch over a wheel is planked
      const q = Math.max(Math.abs(f.qz[c]), Math.abs(f.qz[c + f.nx]), Math.abs(f.qx[c]), Math.abs(f.qx[c + 1]));
      o.run = q;
      const over = q - BREAKS[o.kind];
      if (over <= 0) continue;
      const by = Math.min(o.top, over * dt * 0.12);
      o.top -= by;
      this.lost += by;
      f.bed[c] = f.ground[c] + o.top;
      this.changed.add(c);
      moved = true;
    }
    if (moved) this.#leaks();
  }
  near(x, z, r) {
    let best = r,
      hit = null;
    for (const [c, o] of this.at) {
      if (o.top <= 0.05) continue;
      const [a, b] = this.flow.at(c),
        d = Math.hypot(a - x, b - z);
      if (d < best) {
        best = d;
        hit = o.dam;
      }
    }
    return hit;
  }
  // Pull out a piece of it, r metres to each side.
  breach(x, z, r = 1.6) {
    let n = 0;
    for (const [c, o] of this.at) {
      const [a, b] = this.flow.at(c);
      if (o.top > 0 && Math.hypot(a - x, b - z) < r) {
        this.raise(c, -o.top);
        n++;
      }
    }
    return n;
  }
  remove(d) {
    for (const c of d.row) if (this.at.get(c)?.dam === d) {
        this.raise(c, -9);
        this.at.delete(c);
      } // prettier-ignore
    this.list.splice(this.list.indexOf(d), 1);
    this.#leaks();
  }
  // What people can build at a place: { row, crest } or { no: why not }.
  plan(x, z, up = 0.45) {
    const f = this.flow;
    // the deepest square near here is the middle of the stream
    let mid = -1;
    for (let u = -5; u <= 5; u += 0.7) {
      const c = f.cell(x + u, z);
      if (c > 0 && f.h[c] > 0.03 && (mid < 0 || f.bed[c] < f.bed[mid])) mid = c;
    }
    if (mid < 0) return { no: 'There is no water here to hold back.' };
    const [mx, mz] = f.at(mid),
      strong = Math.max(Math.abs(f.qz[mid]), Math.abs(f.qx[mid]));
    if (strong > LIMIT.strong || Math.abs(f.qx[mid]) > 0.5 + Math.abs(f.qz[mid]))
      return {
        no: 'The stream is too strong here. It would carry off the logs before they held. Towns have shut such rivers with oak piles, in years of work.',
      };
    const crest = f.bed[mid] + f.h[mid] + up;
    if (crest - f.ground[mid] > LIMIT.high) return { no: 'It is as high as logs and hands can make it.' };
    const row = this.line(mx, mz, crest);
    if (!row) return { no: 'The ground is too wide and flat here. The water would only go round.' };
    return { row, crest, logs: Math.ceil(row.reduce((n, c) => n + Math.max(0, crest - f.ground[c]), 0) / 0.3) };
  }
}
