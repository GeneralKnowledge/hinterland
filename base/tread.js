// Somebody lies on the ground where others stand, run and fight. Each step comes down on them or beside them, on a head, a back or a leg; as long as feet keep coming they
// do not get up, and with their face in the mud and somebody on their back they get no air. Most crawl out of it bruised. Some have not a wound on them and
// are dead. How it goes follows from how many there are, how fast, how heavy, how wet the ground is and how long it lasts.
// Used by battle.js and brawl.js. No drawing here.
const { hypot, max, min, sin, cos } = Math;

// How long somebody without air lasts, in seconds, and how long a foot on them keeps them from getting up.
const BREATH = 24,
  HOLDS = 0.75;
// Where on somebody a foot comes down, from the crown to the heel as a part of their length: which part of them, how much worse it is there.
const PLACES = [
  [0.17, 'head', 2.2],
  [0.4, 'chest', 1.15],
  [0.55, 'belly', 1.2],
  [1, 'leg', 0.7],
];
// q: who lies there, { x, z, yaw }; ahead: 1 when their head is behind them (they fell on their back), -1 when in front; prone: face down.
// feet: a list of whoever may tread on them, { x, z, vx, vz, side, heavy }; wet: 0 to 1, how deep the mud is.
// what(n, part, m): a step came down on them. trips(m): whoever stepped on them stumbles.
// Gives 'smothered' when that was the end of them.
export function tread(
  q,
  feet,
  dt,
  { ahead = 1, prone = false, wet = 0, side = q.side, r = Math.random, what, trips },
) {
  const X = ahead * sin(q.yaw),
    Z = ahead * cos(q.yaw);
  let on = 0;
  for (const m of feet) {
    if (m === q) continue;
    const x = m.x - q.x,
      z = m.z - q.z,
      l = x * X + z * Z; // from the heels, which are where they stood, to the head
    if (l < -0.2 || l > 1.95 || Math.abs(x * Z - z * X) > 0.42) continue;
    const v = hypot(m.vx ?? 0, m.vz ?? 0);
    // whoever has the time puts their feet beside them, their own people sooner than the others
    const care = max(0, (m.side === side ? 0.93 : 0.72) - 0.17 * v);
    on++;
    if (r() > dt * (0.5 + 1.15 * v) || r() < care) continue;
    const at = 1 - min(1, max(0, l / 1.75)),
      [, part, bad] = PLACES.find(p => at <= p[0]);
    q.press = HOLDS;
    q.trod = (q.trod ?? 0) + 1;
    // soft ground gives under them
    what?.(
      (0.012 + 0.014 * min(4, v)) * bad * (m.heavy ? 1.35 : 1) * (0.6 + 0.8 * r()) * (1 - 0.45 * wet),
      part,
      m,
    );
    if (v > 2 && r() < 0.1) trips?.(m);
  }
  if (q.press > 0) q.press -= dt;
  const shut = q.press > 0 ? (prone ? 0.35 + 1.3 * wet : 0.18 + 0.35 * wet) + 0.3 * max(0, on - 1) : 0;
  q.air = min(1, (q.air ?? 1) + (shut ? -shut / BREATH : 0.12) * dt);
  return q.air <= 0 ? 'smothered' : null;
}
