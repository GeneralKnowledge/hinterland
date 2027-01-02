// What an injury leaves behind, for as long as it lasts, and what that does to every movement. A person carries
//   frail: { legL, legR, armL, armR, belly, back, head, fever }   each 0, whole, to 1, of no use: a twisted ankle is legL 0.15, a broken leg 0.9
//   lost: [{ what: 'arm' | 'leg' | 'eye' | 'scar', side: -1 left | 1 right }]
// and moves.js does the rest: they limp on that side by so much, an arm goes only so high (with a shield or a sword in it too), a free hand holds the belly.
// Those who make the rules ask here how much is left: goes, lifts, quick, strong.
const NONE = {};
// The numbers of somebody, by which everything here goes.
export const frail = p => p.frail ?? NONE;
export const lacks = (p, what, side) =>
  !!p.lost?.some(l => l.what === what && (side === undefined || l.side === side));
const arm = (p, side) => (lacks(p, 'arm', side) ? 1 : (frail(p)[side < 0 ? 'armL' : 'armR'] ?? 0)),
  // a wooden one (aids.js) carries, and is stiff
  leg = (p, side) =>
    lacks(p, 'leg', side) ? (p.aids?.peg === side ? 0.3 : 1) : (frail(p)[side < 0 ? 'legL' : 'legR'] ?? 0);
// How high an arm still goes, 0 to 1: at 1 over the head, at 0.5 to the shoulder. side: -1 left, 1 right.
export const lifts = (p, side) => 1 - arm(p, side);
// How much is behind a blow, as a part of what it was.
export const strong = (p, side = 1) => {
  const f = frail(p);
  return Math.max(0.2, (1 - 0.55 * arm(p, side)) * (1 - 0.3 * Math.max(f.back ?? 0, f.belly ?? 0)) * (1 - 0.45 * (f.fever ?? 0))); // prettier-ignore
};
// How fast a blow with it still is, as a part of what it was.
export const quick = (p, side = 1) =>
  Math.max(0.25, 1 - 0.55 * arm(p, side) - 0.25 * Math.max(frail(p).belly ?? 0, frail(p).back ?? 0));
// How fast they still walk or run, as a part of what they did; under about 0.2 they no longer do, and crawl.
export function goes(p) {
  const a = leg(p, -1),
    b = leg(p, 1),
    f = frail(p);
  return Math.max(0, 1 - 0.75 * Math.max(a, b) - 0.6 * Math.min(a, b)) * (1 - 0.5 * (f.belly ?? 0)) * (1 - 0.35 * (f.back ?? 0)) * (1 - 0.4 * (f.fever ?? 0)); // prettier-ignore
}
// The same as dials of takes.js, added to what m has.
export function dials(p, m = {}) {
  const f = frail(p);
  if (f !== NONE || p.lost) {
    const d = leg(p, 1) - leg(p, -1),
      k = Math.abs(d);
    // a little of it is a short step on that side; more of it is a leg that is dragged after
    if (k > 0.03) m.limp = Math.sign(d) * Math.min(1, 0.25 + k);
    if (f.belly > 0.05) m.belly = Math.max(m.belly ?? 0, Math.min(1, 0.2 + f.belly));
    if (f.back > 0.05) m.old = Math.max(m.old ?? 0, 0.7 * f.back);
    // a fever: bent, unsure on their feet, hugging themselves
    if (f.fever > 0.12) ((m.old = Math.max(m.old ?? 0, 0.75 * f.fever)), (m.drunk = Math.max(m.drunk ?? 0, 0.5 * f.fever))); // prettier-ignore
    if (f.head > 0.1) m.drunk = Math.max(m.drunk ?? 0, 0.6 * f.head);
  }
  return m;
}
// The side they have to hop on because the other leg does not carry any more: -1, 1, or 0 for nobody of that kind.
export const hops = p => (leg(p, 1) > 0.92 ? -1 : leg(p, -1) > 0.92 ? 1 : 0);
// Arms that no longer go so high, in a pose as Moves.sample() leaves it. PART: moves.js.
export function hold(moves, a, p, PART) {
  for (const side of [-1, 1]) {
    const f = arm(p, side);
    if (f < 0.03) continue;
    const up = side < 0 ? PART.armL : PART.armR,
      o = 3 + up * 4,
      [x, y, z, w] = [a[o], a[o + 1], a[o + 2], a[o + 3]],
      // where the upper arm points, which at rest hangs down
      d = [-2 * (x * y - w * z), -(1 - 2 * (x * x + z * z)), -2 * (y * z + w * x)],
      high = Math.acos(Math.max(-1, Math.min(1, -d[1]))),
      most = 0.2 + 2.9 * (1 - f) ** 1.6;
    if (high < 0.3) continue;
    // all it does is a little lower, and it comes up more and more slowly and never gets over that
    const it = 0.3 + (high - 0.3) * (1 - 0.35 * f),
      to = it < most * 0.7 ? it : most * (0.7 + 0.3 * Math.tanh((it - most * 0.7) / (most * 0.3))),
      l = Math.hypot(d[0], d[2]) || 1,
      by = high - to;
    moves.spin(a, [up, up + 2, side < 0 ? PART.handL : PART.handR], [d[2] / l, 0, -d[0] / l], by);
  }
}
