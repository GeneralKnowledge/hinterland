// How a hand holds something. A thing says where its handles are (held.js), and the thing is put where it has to be; the arm, the wrist and the fingers
// follow from that, so a new tool is a few numbers and never a new movement. Pure sums, for any figure: the traveller, a Doer, one of a crowd.
//
// A handle, where it is now: { at, way, r, either, flat }
//   at: the middle of what the fingers close round; way: which way it runs, towards the thumb; r: how thick it is (its radius, metres)
//   either: the thumb may as well be at the other end, whichever is easier on the wrist
//   flat: nothing to close round; the palm lies on it, and way is which way the surface faces
const { hypot, min, max, sqrt, asin, sin, cos } = Math;
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  unit = a => {
    const l = hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
// What is left of a when none of it may go along the unit line n.
const across = (a, n) => add(a, n, -dot(a, n));

// How much of the way to a fist the hand is, round something r thick.
export const curl = r => (r < 0 ? 0 : max(0.35, min(1, 1.12 - 9 * r)));

// Two bones from a towards c, the middle joint on the side of `pole`. Gives back that joint, and where the end gets to.
export function bones(a, c, l1, l2, pole) {
  const v = sub(c, a),
    long = hypot(...v) || 1e-6,
    d = max(Math.abs(l1 - l2) + 0.02, min((l1 + l2) * 0.998, long)),
    u = [v[0] / long, v[1] / long, v[2] / long],
    k = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    p = unit(across(pole, u));
  return [add(add(a, u, k), p, sqrt(max(0, l1 * l1 - k * k))), add(a, u, d)];
}

// The arm that holds g. sh: the shoulder; side: 1 right, -1 left; upper, fore: how long the two bones are; palm: from the wrist to the middle of a fist;
// right, up, ahead: the body's own; was: what this gave the last time, so that the thumb does not change ends half-way.
// Gives back { e, w: elbow and wrist, f: where the fingers go, back: where the back of the hand looks, way: towards the thumb, miss: how far off it still is,
// off: the same as a direction: a thing moved by that much is in the hand }.
const SKEW = 0.55; // a handle may lie aslant in the hand, as far as this
export function arm(sh, side, g, { upper, fore, palm, right, up, ahead }, was) {
  const pole = g.pole ?? add(add(add([0, 0, 0], up, -1), right, 0.5 * side), ahead, -0.35),
    solve = way => {
      let fa = unit(sub(g.at, sh)),
        o;
      for (let i = 0; i < 4; i++) {
        let f, back, thumb;
        if (g.flat) {
          f = unit(across(fa, way));
          back = way;
          thumb = cross(back, f).map(v => v * side);
        } else {
          const c = dot(fa, way),
            a = max(-SKEW, min(SKEW, asin(max(-1, min(1, c)))));
          f = unit(across(fa, way));
          f = add(
            f.map(v => v * cos(a)),
            way,
            sin(a),
          );
          thumb = unit(across(way, f));
          back = cross(f, thumb).map(v => v * side);
        }
        const want = add(add(g.at, f, -palm), back, g.flat ? 0.016 : max(0.004, g.r - 0.004)),
          [e, w] = bones(sh, want, upper, fore, pole);
        fa = unit(sub(w, e));
        o = {
          e,
          w,
          f,
          back,
          way: thumb,
          miss: hypot(...sub(want, w)),
          off: sub(w, want),
          bent: 1 - dot(f, fa),
        };
      }
      return o;
    };
  const a = solve(unit(g.way));
  if (!g.either) return a;
  // The back of a hand looks outwards or up, never into the body. Changing ends takes a good reason.
  const b = solve(unit(g.way).map(v => -v)),
    ease = q =>
      dot(q.back, right) * side +
      0.7 * dot(q.back, up) -
      1.2 * q.bent +
      (was ? dot(q.way, was.way) * 1.5 : 0);
  return ease(a) >= ease(b) ? a : b;
}

// A thing in its place: at is where its 0 is, X, Y, Z where its axes go. p: a point of it, or with 0 a direction.
export const spot = (T, p, k = 1) => [
  T.X[0] * p[0] + T.Y[0] * p[1] + T.Z[0] * p[2] + T.at[0] * k,
  T.X[1] * p[0] + T.Y[1] * p[1] + T.Z[1] * p[2] + T.at[1] * k,
  T.X[2] * p[0] + T.Y[2] * p[1] + T.Z[2] * p[2] + T.at[2] * k,
];
// The axes of something whose +y goes along `way` and whose -z looks as nearly as it can along `face`.
export function turned(way, face) {
  const Y = unit(way);
  let z = across(
    face.map(v => -v),
    Y,
  );
  if (hypot(...z) < 1e-3) z = across(Math.abs(Y[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], Y);
  const Z = unit(z);
  return { X: cross(Y, Z), Y, Z };
}
// One of its handles as arm() wants it. slide: how far along itself the hand has moved from the usual place.
export function handle(T, h, slide = 0) {
  const way = h.way ?? [0, 1, 0];
  return {
    at: spot(T, add(h.at, way, slide)),
    way: spot(T, way, 0),
    r: h.r ?? 0.015,
    either: h.either ?? !h.flat,
    flat: h.flat,
  };
}
// How far along a handle a hand has to slide to be nearest to p, within what it allows.
export function nearest(T, h, p) {
  if (!h.free) return 0;
  const way = spot(T, h.way ?? [0, 1, 0], 0);
  return max(h.free[0], min(h.free[1], dot(sub(p, spot(T, h.at)), way)));
}

// The left hand on what takes both. at: the right fist; way: which way the thing points; spans: how far along from there the left may be, in stretches
// [from, to] with the point ahead; r: how thick it is there; p: where the left fist is by itself; sh, body: as arm() wants them; was: what this gave the last
// time; on: how much the hand is on it now. Gives back what arm() does, and `span` and `slide`: it goes where it is by itself if that can be reached, or else
// nearer to the shoulder, and only changes from one stretch to another while it is off.
export function second(at, way, spans, r, p, sh, body, was, on = 0) {
  const along = q => dot(sub(q, at), way),
    t = along(p),
    s = along(sh);
  let best = null;
  spans.forEach(([a, b], span) => {
    if (on > 0.1 && spans[was?.span] && span !== was.span) return;
    const fit = q => max(a, min(b, q)),
      solve = slide => ({
        ...arm(sh, -1, { at: add(at, way, slide), way, r, either: true }, body, was),
        slide,
        span,
      });
    let g = solve(fit(t));
    for (let k = 0.34; g.miss > 0.005 && k < 1.01; k += 0.22) {
      const h = solve(fit(t) + (fit(s) - fit(t)) * k);
      if (h.miss < g.miss) g = h;
    }
    g.cost = g.miss * 12 + 0.3 * Math.abs(g.slide - t);
    if (!best || g.cost < best.cost) best = g;
  });
  return best;
}
