// The years as a film, played live: nothing is recorded, the camera only flies while the city grows. It goes fast where little happens and slows down for
// what the town would remember. Which moments those are is looked up in what happened (past.tale), so another world gives another film.

const { min, max, hypot, log, exp, atan2, PI, sin, cos } = Math;

// A curve through points that never overshoots them, with no jerk at any of them (Fritsch and Carlson).
export function curve(t, v) {
  const n = t.length,
    d = [],
    m = [];
  for (let i = 0; i < n - 1; i++) d.push((v[i + 1] - v[i]) / (t[i + 1] - t[i]));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) {
    const a = t[i] - t[i - 1],
      b = t[i + 1] - t[i];
    m.push(d[i - 1] * d[i] <= 0 ? 0 : (3 * (a + b)) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]));
  }
  m.push(d[n - 2]);
  return x => {
    let i = 0;
    while (i < n - 2 && x > t[i + 1]) i++;
    const h = t[i + 1] - t[i],
      s = min(1, max(0, (x - t[i]) / h)),
      q = s * s,
      c = q * s;
    return (2 * c - 3 * q + 1) * v[i] + (c - 2 * q + s) * h * m[i] + (3 * q - 2 * c) * v[i + 1] + (c - q) * h * m[i + 1]; // prettier-ignore
  };
}

// What is worth slowing down for, in order: [{ year, to, x, z, R, seconds, say }]
export function moments(past) {
  const { tale, places } = past,
    l = [],
    first = (kind, f = () => true) => tale.find(e => e.kind === kind && f(e)),
    at = (e, to, R, seconds, say = e?.text) => e && l.push({ kind: e.kind, year: e.year, to, x: e.at[0], z: e.at[1], R, seconds, say, town: e.town, e }); // prettier-ignore
  at(first('seat'), first('seat')?.year + 11, 105, 9);
  const c = first('church');
  at(
    c,
    c?.year + 7,
    78,
    8,
    'The first church. It takes seven years, and those who carry the stones are paid in soup',
  );
  const w = first('wall'),
    done = w && first('walled', e => e.town === w.town);
  if (done) (at(w, done.year, 135, 13, w.text), at(done, done.year + 2, 250, 5));
  at(first('pact'), first('pact')?.year + 2, 85, 7);
  const m =
    first('martyr', e => tale.some(q => q.kind === 'revenge' && q.year === e.year)) ?? first('martyr');
  if (m) {
    at(m, m.year, 70, 7);
    const r = first('revenge', e => e.year === m.year);
    at(r, r?.year + 6, 80, 7);
  }
  const met = first('met');
  if (met) l.push({ kind: 'met', year: met.year - 22, to: met.year + 1, x: met.at[0], z: met.at[1], R: 215, seconds: 11, say: 'House by house the road between the two towns fills up, from both ends', then: met.text, e: met }); // prettier-ignore
  const u = first('union');
  at(u && { ...u, at: [0, 0] }, u?.year + 2, 620, 6);
  const o = first('cathedral');
  at(
    o,
    o && min(past.years, o.year + 57),
    120,
    15,
    'One town wants one great church. Nobody who lays its first stone will see its roof',
  );
  // the best loved of those who ruled the one city: their funeral is shown in the streets (main.js)
  const dead = tale.filter(e => e.kind === 'king' && past.union !== null && e.year > past.union + 6 && e.town === past.ruler && !/driven out/.test(e.text)).sort((a, b) => past.kings[b.town][b.k].just - past.kings[a.town][a.k].just)[0]; // prettier-ignore
  at(dead, dead?.year + 1, 110, 4);
  const g = first('wall', e => e.town === 2 || /both/.test(e.text)),
    end = g && first('walled', e => e.year > g.year);
  if (end) (at({ ...g, at: [0, 40] }, end.year, 900, 11), at({ ...end, at: [0, 40] }, end.year + 2, 980, 4));
  // two at once: the later one waits until the camera is free
  return l.filter(e => places && e.year <= past.years).sort((a, b) => a.year - b.year || a.to - b.to);
}

// From an angle, a list of what the camera does when: rows of [second, year, x, z, distance, tilt, turn, hour of the day].
function flight(past, wide) {
  const K = [],
    M = moments(past),
    say = [];
  let t = 0,
    y = 0,
    turn = -0.35;
  const a = past.towns[0].first,
    key = (dt, year, x, z, dist, tilt, dturn, T) => {
      t += dt;
      y = max(y, min(past.years, year));
      turn += dturn;
      K.push([t, y, x, z, log(dist * wide), tilt, turn, T]);
    };
  key(0, 0, a[0], a[1], 150, -0.42, 0, 0.12);
  key(7, 22, a[0], a[1], 230, -0.5, 0.35, 0.16);
  say.push([
    0,
    6.5,
    `${past.towns[0].name} and ${past.towns[1].name}. Two towns on one river, half a morning’s walk apart`,
  ]);
  let last = { x: a[0], z: a[1] },
    i = 0;
  for (const e of M) {
    i++;
    const far = hypot(e.x - last.x, e.z - last.z),
      from = max(y, e.year),
      gap = from - y,
      fly = max(1.6, min(9, 1.4 + far / 210 + gap / 16));
    // up and over the town while the years go by
    if (gap > 14 || far > 260) key(fly * 0.55, y + gap * 0.6, (last.x + e.x) / 2, (last.z + e.z) / 2, max(380, min(980, 300 + gap * 7 + far * 0.4)), -0.72, 0.16, 0.2 + 0.05 * sin(i)); // prettier-ignore
    key(fly * 0.6, from, e.x, e.z, e.R * 1.12, -0.36 - 0.1 * (i % 3), 0.13, 0.15 + 0.17 * ((i * 0.618) % 1));
    const half = e.then ? e.seconds * 0.55 : e.seconds;
    say.push([t - 0.4, t + half - 0.4, `Year ${e.year}. ${e.say}.`, e]);
    if (e.then) say.push([t + half - 0.4, t + e.seconds + 1, `Year ${e.e.year}. ${e.then}.`, e]);
    const to = max(y, e.to);
    key(e.seconds, to, e.x, e.z, e.R * 0.94, -0.33 - 0.06 * (i % 3), 0.42 * (i % 2 ? 1 : -1), 0.15 + 0.17 * ((i * 0.618) % 1) + 0.03); // prettier-ignore
    last = e;
  }
  key(4.5, past.years - 3, 0, 0, 1050, -0.6, 0.2, 0.42);
  say.push([t - 1, t + 9, `Year ${past.years}. ${past.name ?? 'Two towns'}, ${(past.count.at(-1)[0] + past.count.at(-1)[1]).toLocaleString('en')} homes`]); // prettier-ignore
  key(9, past.years, 0, 0, 760, -0.4, 0.4, 0.475);
  return { keys: K, say, seconds: t };
}
// One place and all the years, without a cut.
const fixed = (past, seconds, f, wide) => {
  const K = [],
    n = 12;
  for (let i = 0; i <= n; i++) {
    const k = i / n,
      [x, z, dist, tilt, turn, T] = f(k);
    K.push([1.2 + k * seconds, past.years * k, x, z, log(dist * wide), tilt, turn, T]);
  }
  K.unshift([0, 0, ...K[0].slice(2)]);
  K.push([seconds + 5, past.years, ...K.at(-1).slice(2)]);
  return { keys: K, say: null, seconds: seconds + 5 };
};
export const ANGLES = {
  film: ['The film: it slows down for what matters', flight],
  round: ['Slowly round both towns', (p, w) => fixed(p, 64, k => [0, 10, 1000 - 180 * k, -0.62, -0.5 + 1.9 * k, 0.16 + 0.2 * k], w)], // prettier-ignore
  down: ['Straight down, as on a map', (p, w) => fixed(p, 55, () => [0, 10, 1220, -1.5, 0, 0.24], w)],
  hill: ['From the hill behind the castle', (p, w) => {
    const s = p.places.find(q => q.kind === 'seat' && q.town === 0) ?? { x: p.towns[0].first[0], z: p.towns[0].first[1] - 120 }, // prettier-ignore
      a = atan2(s.x - 40, s.z - 60);
    return fixed(p, 60, k => [s.x * 0.62, s.z * 0.35, 330 + 120 * k, -0.33, a + 0.25 * k, 0.13 + 0.32 * k], w);
  }], // prettier-ignore
  gate: ['At the first gate', (p, w) => {
    const r = [...p.rings].sort((a, b) => a.born - b.born)[0],
      g = r.gates[0];
    return fixed(p, 60, k => [g.x, g.z, 135 + 60 * k, -0.34, atan2(sin(g.out), cos(g.out)) + 0.5 - 0.7 * k, 0.12 + 0.3 * k], w); // prettier-ignore
  }], // prettier-ignore
  seam: ['Where the two towns meet', (p, w) => {
    const e = p.tale.find(e => e.kind === 'met') ?? { at: [0, 0] };
    return fixed(p, 60, k => [e.at[0], e.at[1], 300 - 90 * k, -0.4, 0.5 - 0.8 * k, 0.14 + 0.3 * k], w);
  }], // prettier-ignore
};
export class Film {
  constructor(past, angle, wide = 1) {
    Object.assign(this, ANGLES[angle][1](past, wide), { angle, t: 0, past });
    const ts = this.keys.map(k => k[0]);
    this.at = [1, 2, 3, 4, 5, 6, 7].map(i =>
      curve(
        ts,
        this.keys.map(k => k[i]),
      ),
    );
  }
  // Where the camera is and which year it is, after so many seconds.
  look(t) {
    const [year, ax, az, d, tilt, turn, T] = this.at.map(f => f(min(t, this.seconds)));
    return { year, ax, az, dist: exp(d), tilt, turn, T };
  }
  words(t) {
    return this.say?.findLast(([a, b]) => t >= a && t < b) ?? null;
  }
}
