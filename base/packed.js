// A house so full that nobody can fall over: hundreds of people of whom each does next to nothing. They stay where they are, so nothing about them is worked out
// again but how they hold themselves, and that is looked up: a few seconds each of some people of medley.js, gone through beforehand. Everybody has two of those, one
// for as long as nothing happens and one for when it does, at a pace and from a moment of their own, and is somewhere between the two. So one costs about a tenth of
// what somebody of crowd.js costs who has a will of their own, and is drawn with them, by them, in the same draw.
//
//   const ways = new Ways(moves);  ways.ready(ms)       makes them ahead, in spare time; whatever is still missing is made when it is wanted
//   p.packed = new Packed(ways, id, { calm: 'sways', loud: 'cheers', holds: { thing: 'mug', side: 1 } })      on somebody in the list of a Crowd made with { packed: true }
//   p.packed.up = 0 or 1                                whether it matters to them just now; they go from one to the other by themselves
import { Medley } from './medley.js';
import { pose } from './acting.js';
import { PARTS } from './moves.js';
import { hash } from './random.js';

const { floor, min, max, exp, sqrt, abs, acos, cos } = Math,
  W = 3 + 4 * (PARTS - 1), // where the hips are and how each part is turned, the grip being none of its own
  LONG = 8.5, // seconds until it begins again
  OVER = 1.5, // for so long the end goes over into the beginning
  RATE = 6, // poses a second
  ROWS = LONG * RATE,
  TURNS = 14, // radians a second, faster than which nobody's arm goes round
  WAYS = 12; // people whose movements there are, for each kind; the pace, the moment and the size are everybody's own
export const KINDS = ['sways', 'overrail', 'railroars', 'cheers', 'jeers'];

export class Ways {
  constructor(moves, kinds = KINDS) {
    this.moves = moves;
    this.kinds = kinds;
    this.made = new Map();
    this.next = 0;
  }
  // The nth way of doing it, as rows of poses.
  of(kind, n) {
    const k = kind + n,
      had = this.made.get(k);
    if (had) return had;
    const { moves } = this,
      M = new Medley(kind, n * 23 + 11),
      many = ROWS + OVER * RATE,
      all = [];
    for (let i = 0; i < many; i++) {
      const a = new Float64Array(W);
      for (let p = 6; p < W; p += 4) a[p] = 1;
      pose(M.now(i / RATE, {}), i / RATE, a, {});
      all.push(a);
    }
    const d = new Float32Array(ROWS * W);
    for (let i = 0; i < ROWS; i++) {
      const u = i / (OVER * RATE);
      // the beginning comes out of what would have come after the end
      if (u < 1) moves.mix(all[ROWS + i], all[i], u * u * (3 - 2 * u));
      d.set(u < 1 ? all[ROWS + i] : all[i], i * W);
    }
    this.made.set(k, d);
    return d;
  }
  // One more of them. Returns whether that was the last.
  step() {
    const { kinds } = this;
    if (this.next >= kinds.length * WAYS) return true;
    this.of(kinds[this.next % kinds.length], floor(this.next / kinds.length));
    return ++this.next >= kinds.length * WAYS;
  }
}

// Up to four rows at once, each with its weight.
const FROM = [null, null, null, null],
  AT = [0, 0, 0, 0],
  HOW = [0, 0, 0, 0],
  M = new Float64Array(W),
  put = (n, d, t, w) => {
    const f = (t / LONG - floor(t / LONG)) * ROWS,
      i = min(ROWS - 1, floor(f));
    FROM[n] = FROM[n + 1] = d;
    AT[n] = i * W;
    AT[n + 1] = ((i + 1) % ROWS) * W;
    HOW[n] = (1 - f + i) * w;
    HOW[n + 1] = (f - i) * w;
  };

export class Packed {
  constructor(ways, id, { calm = 'sways', loud = 'cheers', holds = null } = {}) {
    const h = i => hash(id, i, 4021);
    Object.assign(this, { ways, calm, loud, holds, up: 0, now: 0, waits: floor(h(1) * 3) });
    this.n = [floor(h(2) * WAYS), floor(h(3) * WAYS)];
    this.pace = [0.78 + 0.45 * h(4), 0.8 + 0.4 * h(5)];
    this.at = [h(6) * LONG, h(7) * LONG];
    this.way = new Int8Array(W); // which way round each part turns from the one to the other: settled while it cannot be seen
    this.quick = 1.6 + 3 * h(8); // how soon they are beside themselves
  }
  // Into out, from o on. t: the time.
  pose(out, o, t, dt) {
    const { up } = this,
      w = (this.now += (up - this.now) * (1 - exp(-dt * (up > this.now ? this.quick : 0.7))));
    const loud = w > 0.02 ? w : 0,
      n = loud ? 4 : 2;
    put(0, this.ways.of(this.calm, this.n[0]), this.at[0] + t * this.pace[0], 1 - loud);
    if (loud) put(2, this.ways.of(this.loud, this.n[1]), this.at[1] + t * this.pace[1], loud);
    for (let i = 0; i < 3; i++) {
      M[i] = 0;
      for (let j = 0; j < n; j++) M[i] += FROM[j][AT[j] + i] * HOW[j];
    }
    const D = FROM[0],
      { way } = this,
      L = this.last ?? new Float32Array(W),
      most = TURNS * max(dt, 0.004),
      least = cos(min(1.5, most / 2)),
      free = w < 0.02 || w > 0.98;
    for (let i = 3; i < W; i += 4) {
      const a = AT[0] + i;
      let x = 0, y = 0, z = 0, v = 0; // prettier-ignore
      for (let j = 0; j < n; j++) {
        const d = FROM[j],
          b = AT[j] + i,
          // the same turn can be written in two ways: whichever is nearer
          e = j & 2 ? AT[2] + i : a,
          E = j & 2 ? FROM[2] : D;
        let m = E[e] * d[b] + E[e + 1] * d[b + 1] + E[e + 2] * d[b + 2] + E[e + 3] * d[b + 3] < 0 ? -HOW[j] : HOW[j]; // prettier-ignore
        if (j === 2 && (free || !way[i])) way[i] = D[a] * d[b] + D[a + 1] * d[b + 1] + D[a + 2] * d[b + 2] + D[a + 3] * d[b + 3] < 0 ? -1 : 1; // prettier-ignore
        if (j > 1) m *= way[i];
        x += d[b] * m;
        y += d[b + 1] * m;
        z += d[b + 2] * m;
        v += d[b + 3] * m;
      }
      const l = 1 / (sqrt(x * x + y * y + z * z + v * v) || 1);
      let c = (x * L[i] + y * L[i + 1] + z * L[i + 2] + v * L[i + 3]) * l,
        u = c < 0 ? -l : l,
        k = 0;
      c = abs(c);
      // an elbow that has to change sides goes over, and does not snap
      if (c < least && this.last) k = max(0, 1 - most / (2 * acos(c)));
      L[i] = M[i] = x * u * (1 - k) + L[i] * k;
      L[i + 1] = M[i + 1] = y * u * (1 - k) + L[i + 1] * k;
      L[i + 2] = M[i + 2] = z * u * (1 - k) + L[i + 2] * k;
      L[i + 3] = M[i + 3] = v * u * (1 - k) + L[i + 3] * k;
    }
    this.last = L;
    this.ways.moves.write(M, out, o);
  }
}
