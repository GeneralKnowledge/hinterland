// What the houses of a town hide from the eye. In a street one sees two rows of fronts, and behind them stands a whole city that nobody can see: it need not
// be drawn. This says of any number of things whether they lie wholly behind walls.
//
// All round the eye it keeps a skyline: how high up it is still shut in by walls, for each of N directions. Walls are taken from the nearest outwards, and
// a thing is held against those that stand wholly before it. A thing is only hidden if walls shut it off in every direction it can be seen in, and as high
// as it goes; so whatever is unsure is drawn. It knows nothing of where one looks: turning round needs no new skyline, only walking does.
//   const s = new Skyline(); s.look(eye, things, walls): each thing's `hid` is set, true or false
//   thing: { x, z, r: how far it reaches, top: how high, wall: what of it is solid, if anything }
//   s.hides(x, z, r, top): the same for anybody who comes and goes, such as people, as things were at the last look()
//   walls: what else is solid. wall() makes one out of a convex outline, solid from the ground up and `by` metres smaller all round
// veil() draws of a mesh only what is not hidden. Its shadows stay.
const N = 1024,
  TURN = Math.PI * 2,
  STEP = TURN / N,
  REACH = 260, // metres: walls further off than this hide too little to be worth the trouble
  RINGS = [6, 10, 16, 25, 40, 64, 100, 160], // metres: for hides() it is kept what the walls nearer than each of these shut off
  RUNS = 3, // in at most so many pieces is a mesh drawn,
  GAP = 4500, // and only cut where so many corners can be left out between two of them: one more piece costs as much as they do
  FROM = 1.2; // metres: whatever is closer to the eye than this hides nothing, for one may stand in it

// An outline, `by` metres smaller all round, so that what is hidden stays hidden for a few steps, and though the drawn house leans. null if nothing is left.
export function wall(out, top, by) {
  let p = out;
  const n = out.length;
  let area = 0;
  for (let i = 0; i < n; i++) area += out[i][0] * out[(i + 1) % n][1] - out[(i + 1) % n][0] * out[i][1];
  const way = area > 0 ? 1 : -1;
  for (let i = 0; i < n && p.length; i++) {
    const [ax, az] = out[i],
      [bx, bz] = out[(i + 1) % n],
      l = Math.hypot(bx - ax, bz - az);
    if (l < 1e-6) continue;
    const nx = (-(bz - az) / l) * way, // inwards
      nz = ((bx - ax) / l) * way,
      off = ([x, z]) => (x - ax) * nx + (z - az) * nz - by,
      q = [];
    for (let j = 0; j < p.length; j++) {
      const a = p[j],
        b = p[(j + 1) % p.length],
        u = off(a),
        v = off(b);
      if (u >= 0) q.push(a);
      if (u >= 0 !== v >= 0)
        q.push([a[0] + ((b[0] - a[0]) * u) / (u - v), a[1] + ((b[1] - a[1]) * u) / (u - v)]);
    }
    p = q;
  }
  if (p.length < 3) return null;
  const x = p.reduce((n, q) => n + q[0], 0) / p.length,
    z = p.reduce((n, q) => n + q[1], 0) / p.length;
  return { p: p.flat(), top: top - by, x, z, r: Math.max(...p.map(q => Math.hypot(q[0] - x, q[1] - z))) };
}
// Which pieces of a list are to be drawn, as [from, to], at most `most` of them, with more than `gap` corners between. parts: [[from, to, thing or null], ...] in order.
export function runs(parts, most = RUNS, gap = GAP) {
  const l = [];
  for (const [from, to, t] of parts) {
    if (t?.hid || to <= from) continue;
    if (l.length && from - l.at(-1)[1] <= gap) l.at(-1)[1] = to;
    else l.push([from, to]);
  }
  while (l.length > most) {
    let b = 1;
    for (let i = 2; i < l.length; i++) if (l[i][0] - l[i - 1][1] < l[b][0] - l[b - 1][1]) b = i;
    l[b - 1][1] = l[b][1];
    l.splice(b, 1);
  }
  return l;
}
// The mesh is drawn as mesh.runs says, but only for the eye: the sun sees all of it, or hidden houses would lose their shadows.
export function veil(mesh, stage) {
  const { geometry: g } = mesh;
  mesh.runs = null;
  mesh.onBeforeRender = (r, scene, cam) => {
    const l = mesh.runs;
    if (l && cam === stage.cam) g.setDrawRange(l.length ? l[0][0] : 0, l.length ? l[0][1] - l[0][0] : 0);
  };
  mesh.onAfterRender = (r, scene, cam, geo, mat, group) => {
    const l = mesh.runs;
    if (!l || cam !== stage.cam) return;
    for (let i = 1; i < l.length; i++) {
      g.setDrawRange(l[i][0], l[i][1] - l[i][0]);
      r.renderBufferDirect(cam, scene, g, mat, mesh, group);
    }
    g.setDrawRange(0, Infinity);
  };
  return mesh;
}

export class Skyline {
  constructor() {
    this.up = new Float32Array(N); // for each direction, how steeply one must look up to see over the walls
    this.near = [];
    this.far = [];
    this.rings = RINGS.map(() => new Float32Array(N).fill(-1e9));
    this.eye = null;
  }
  look(eye, things, walls = []) {
    const { up, near, far } = this,
      { x: ex, y: ey, z: ez } = eye;
    up.fill(-1e9);
    near.length = far.length = 0;
    const stands = (w, of) => {
      const d = Math.hypot(w.x - ex, w.z - ez);
      if (d > REACH) return;
      w.most = d + w.r;
      w.of = of;
      near.push(w);
    };
    for (const t of things) {
      t.least = Math.hypot(t.x - ex, t.z - ez) - t.r;
      t.hid = false;
      if (t.wall) stands(t.wall, t);
      if (t.least > FROM) far.push(t);
    }
    for (const w of walls) stands(w, null);
    near.sort((a, b) => a.most - b.most);
    far.sort((a, b) => a.least - b.least);
    this.eye = { x: ex, y: ey, z: ez };
    let i = 0,
      ring = 0;
    const next = () => {
      const w = near[i++];
      while (ring < RINGS.length && w.most > RINGS[ring]) this.rings[ring++].set(up);
      // the wall of something hidden shuts off nothing that is not shut off already
      if (!w.of?.hid) this.#raise(w, ex, ey, ez);
    };
    for (const t of far) {
      while (i < near.length && near[i].most <= t.least) next();
      if (!i) continue;
      t.hid = this.#shut(up, t.x - ex, t.z - ez, t.r, t.top - ey);
    }
    while (i < near.length && ring < RINGS.length) next();
    while (ring < RINGS.length) this.rings[ring++].set(up);
    return things;
  }
  hides(x, z, r, top) {
    const { eye } = this;
    if (!eye) return false;
    const dx = x - eye.x,
      dz = z - eye.z,
      least = Math.hypot(dx, dz) - r;
    let i = RINGS.length - 1;
    while (i >= 0 && RINGS[i] > least) i--;
    return i >= 0 && this.#shut(this.rings[i], dx, dz, r, top - eye.y);
  }
  #shut(up, dx, dz, r, high) {
    const d = Math.hypot(dx, dz),
      steep = high > 0 ? high / (d - r) : high / (d + r),
      mid = Math.atan2(dz, dx),
      half = Math.asin(Math.min(1, r / d)),
      b = Math.floor((mid + half) / STEP);
    for (let k = Math.floor((mid - half) / STEP); k <= b; k++) if (up[k & (N - 1)] < steep) return false;
    return true;
  }
  // One wall more: it shuts off every direction that lies wholly within its outline.
  #raise({ p, top }, ex, ey, ez) {
    const n = p.length,
      { up } = this,
      first = Math.atan2(p[1] - ez, p[0] - ex);
    let lo = 0,
      hi = 0,
      at = 0,
      was = first;
    for (let i = 2; i < n; i += 2) {
      const a = Math.atan2(p[i + 1] - ez, p[i] - ex);
      let d = a - was;
      if (d > Math.PI) d -= TURN;
      else if (d < -Math.PI) d += TURN;
      at += d;
      was = a;
      if (at < lo) lo = at;
      if (at > hi) hi = at;
    }
    if (hi - lo >= Math.PI) return; // the eye is in it
    const a = Math.ceil((first + lo) / STEP),
      b = Math.floor((first + hi) / STEP),
      high = top - ey;
    let last = 0;
    for (let k = a; k <= b; k++) {
      // how far the wall is along this line
      const c = Math.cos(k * STEP),
        s = Math.sin(k * STEP);
      let r = 1e9;
      for (let i = 0; i < n; i += 2) {
        const j = (i + 2) % n,
          x = p[i] - ex,
          z = p[i + 1] - ez,
          u = p[j] - p[i],
          v = p[j + 1] - p[i + 1],
          q = c * v - s * u;
        if (Math.abs(q) < 1e-9) continue;
        const t = (x * s - z * c) / q;
        if (t < -1e-6 || t > 1 + 1e-6) continue;
        const d = (x * v - z * u) / q;
        if (d > 0 && d < r) r = d;
      }
      if (r < FROM || r > 1e8) {
        last = 0;
        continue;
      }
      if (last) {
        const e = high > 0 ? high / Math.max(r, last) : high / Math.min(r, last),
          m = (k - 1) & (N - 1);
        if (e > up[m]) up[m] = e;
      }
      last = r;
    }
  }
}
