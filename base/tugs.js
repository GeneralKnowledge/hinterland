// Two who hang on one thing (grapple.js), as it looks: put on a pose of moves.js, a, written to out, o. T: o.tug, its places brought into the body's own space by
// own() of swing.js; w: how much of it; keep: see point() there. No clip and no pair of movements that belong together: each body only reaches for where the hand is, and leans.
const { min, max } = Math,
  clamp = (x, a, b) => max(a, min(b, x)),
  unit = v => {
    const l = Math.hypot(...v) || 1;
    return v.map(c => c / l);
  };
export function tugs(moves, a, T, w, out, o, PART, keep) {
  const TRUNK = [PART.chest, PART.armL, PART.armR, PART.foreL, PART.foreR, PART.handL, PART.handR, PART.head],
    back = clamp(T.lean ?? 0, -1, 1.2);
  // who heaves leans away from it with the hips low, who is dragged comes over their feet
  a[1] -= (0.05 + 0.05 * max(0, back)) * w;
  a[2] += (0.1 * max(0, back) - 0.05 * max(0, -back)) * w;
  moves.turn(a, TRUNK, (0.05 + 0.24 * max(0, back) - 0.3 * max(0, -back)) * w);
  moves.turn(a, [PART.head], (-0.05 - 0.2 * max(0, back) + 0.2 * max(0, -back)) * w);
  if (T.right) return void moves.reach(a, 1, T.at, [0.8, -0.55, 0.3], out, o, w, keep);
  if (T.holds) {
    moves.turn(a, TRUNK, 0.22 * w, 1);
    moves.turn(a, [PART.head], -0.2 * w, 1);
    moves.reach(a, 0, T.at, [-0.8, -0.55, 0.3], out, o, w, keep);
    if (T.both)
      moves.reach(a, 1, [T.at[0] + 0.05, T.at[1] - 0.03, T.at[2] - 0.13], [0.8, -0.6, 0.3], out, o, w, keep);
    return;
  }
  if (T.owns === 'shield') {
    const face = unit(T.way),
      along = unit(
        T.up.map((c, i) => c - face[i] * (T.up[0] * face[0] + T.up[1] * face[1] + T.up[2] * face[2])),
      );
    moves.turn(a, TRUNK, -0.2 * w, 1);
    moves.reach(a, 0, T.at.map((c, i) => c + along[i] * 0.11 - face[i] * 0.09), [-0.8, -0.7, 0.2], out, o, w, keep); // prettier-ignore
    moves.point(a, PART.foreL, along, face.map(v => -v), w, keep); // prettier-ignore
    return;
  }
  moves.reach(a, 1, T.at, [0.8, -0.7, 0.35], out, o, w, keep);
  moves.along(a, PART.handR, T.way, w);
  if (T.both) moves.reach(a, 0, T.at.map((c, i) => c + T.way[i] * 0.34), [-0.75, -0.7, 0.2], out, o, w, keep); // prettier-ignore
}
