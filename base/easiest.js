// The easiest way from one place to others, for whoever has places and ways between them: roads between towns, streets between corners, passages in a cave, cells of open ground.
// One search for all of them, so that a new kind of way (a stair, a bridge over a street, a gate that is shut at night) is only a new answer to "where can one go from here".
//   easiest(from, ends, { to, size, least, limit })
//     ends(n, go, c, cost): calls go(next, what that piece costs, by what) for each place that can be reached from n, which was reached for c;
//       cost(o): the best there is for another so far, for whoever finds it dear to ask what a piece costs
//     to: a place, or a function that says whether this one will do. Left out: the ways to everywhere.
//     size: places are whole numbers below that. Faster than names.
//     least: how much better a way has to be before anybody changes their mind
//     limit: what costs more is not looked at
//   gives { at: the place it came to or null, cost(n), steps(n): [{ from, by, n }, ..] the way to there, or null }
// Heap: whatever is cheapest comes out first.
export class Heap {
  v = []; // what each costs, and what it is, apart, so that nothing has to be made for each
  k = [];
  get length() {
    return this.v.length;
  }
  push(c, o) {
    const { v, k } = this;
    let i = v.length;
    v.push(c);
    k.push(o);
    while (i) {
      const p = (i - 1) >> 1;
      if (v[p] <= c) break;
      v[i] = v[p];
      k[i] = k[p];
      i = p;
    }
    v[i] = c;
    k[i] = o;
  }
  // What it costs is in `cost` afterwards.
  pop() {
    const { v, k } = this,
      top = k[0],
      c = ((this.cost = v[0]), v.pop()),
      o = k.pop(),
      n = v.length;
    if (n) {
      let i = 0;
      for (;;) {
        let q = 2 * i + 1;
        if (q >= n) break;
        if (q + 1 < n && v[q + 1] < v[q]) q++;
        if (v[q] >= c) break;
        v[i] = v[q];
        k[i] = k[q];
        i = q;
      }
      v[i] = c;
      k[i] = o;
    }
    return top;
  }
}
const FAR = 1e18;
export function easiest(from, ends, { to, size, least = 0, limit = FAR } = {}) {
  const there = typeof to === 'function' ? to : to === undefined ? () => false : n => n === to,
    best = size ? new Float64Array(size).fill(FAR) : new Map(),
    back = size ? new Int32Array(size).fill(-1) : new Map(),
    by = new Map(),
    cost = size ? n => best[n] : n => best.get(n) ?? FAR,
    open = new Heap();
  let n = from,
    c = 0,
    at = null;
  const go = (o, more, what) => {
    const d = c + more;
    if (d >= cost(o) - least) return;
    if (size) ((best[o] = d), (back[o] = n));
    else (best.set(o, d), back.set(o, n));
    if (what !== undefined) by.set(o, what);
    open.push(d, o);
  };
  if (size) best[from] = 0;
  else best.set(from, 0);
  open.push(0, from);
  while (open.length) {
    n = open.pop();
    c = open.cost;
    if (c > cost(n)) continue; // a better way there has been found since
    if (c > limit) break;
    if (there(n)) {
      at = n;
      break;
    }
    ends(n, go, c, cost);
  }
  return {
    at,
    cost: n => (cost(n) < FAR ? cost(n) : null),
    // the place before this one, on the way from the beginning
    before: n => (n === from ? null : ((size ? back[n] : back.get(n)) ?? null)),
    steps(n) {
      if (cost(n) >= FAR) return null;
      const l = [];
      for (let k = n; k !== from;) {
        const p = size ? back[k] : back.get(k);
        l.push({ from: p, by: by.get(k), n: k });
        k = p;
      }
      return l.reverse();
    },
  };
}
