// Fighting with the body alone: punches, elbows, knees, kicks and blocks, each in as many versions as there are people. blows-data.js holds the key poses,
// cut out of recordings by tools/blows.mjs; this mixes them, adds what a blow does to whoever gets it, and says who fights how.
//
//   ACTS.elbow, ACTS.sidekick ...      every one is a movement like those in acts.js, so `plays: { name, t }`, an Actor or a Player can do it. All of them
//                                      strike with the right; `mirror` for the left. `hits` is when it lands, `by` what with.
//   plays.meets = t => [x, y, z]       and it really touches that place, in the body's own space, at that moment (reach() in acting.js)
//   course(name)                       where head, chest, hips and feet are on the way, for sums without a pose (boxing.js)
//   STYLES                             ways to fight: what somebody throws, how they ward, how they stand
import { TIMES, FIELDS, BLOWS, GUARDS, STILL, KEYS } from './blows-data.js';
import { hash } from './random.js';

const W = FIELDS.length * 3,
  N = TIMES.length * W,
  AT = Object.fromEntries(FIELDS.map((f, i) => [f, i * 3])),
  BEFORE = -TIMES[0];
let data;
const all = () => {
  if (data) return data;
  const s = atob(KEYS),
    b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return (data = new Int16Array(b.buffer));
};
// The keys of somebody's own: most of one version, some of another. who: any whole number.
function mixed({ n, at }, who, count, time) {
  const d = all(),
    h = i => hash(who, i, 5611),
    i = Math.floor(h(1) * n),
    j = (i + 1 + Math.floor(h(2) * (n - 1))) % n,
    k = n > 1 ? 0.45 * h(3) : 0,
    large = 0.94 + 0.12 * h(4);
  return Array.from({ length: count }, (_, t) => {
    const key = { t: time(t) },
      a = (at + i) * N + t * W,
      b = (at + j) * N + t * W;
    for (const f of FIELDS) {
      const by = f === 'bend' || f === 'head' ? 0.01 : 1 / 8000,
        o = AT[f];
      key[f] = [0, 1, 2].map(c => (d[a + o + c] * (1 - k) + d[b + o + c] * k) * by);
      // turned a little more or less into it
      if (f === 'bend') key[f] = key[f].map(v => v * large);
      // and with the hands and a lifted foot a little elsewhere
      if (/^hand/.test(f))
        key[f] = key[f].map((v, c) => v + 0.05 * (h(5 + c + (f === 'handL' ? 3 : 0)) - 0.5));
      if (/^foot/.test(f)) key[f][1] *= large;
      // a foot that is down in both is down
      if (/^foot/.test(f) && Math.min(d[a + o + 1], d[b + o + 1]) === 0 && key[f][1] < 0.03) key[f][1] = 0;
    }
    return key;
  });
}
const act = (B, more, count, time) => {
  let first;
  const own = who => mixed(B, who, count, time);
  return { exact: true, own, get keys() { return (first ??= own(0)); }, ...more }; // prettier-ignore
};
const STRIKES = Object.fromEntries(
  Object.entries(BLOWS).map(([name, B]) => [
    name,
    act(B, { in: 0.12, out: 0.25, hits: BEFORE, by: B.by, ...(B.air && { aloft: true }) }, TIMES.length, i => TIMES[i] + BEFORE), // prettier-ignore
  ]),
);
const STANDS = Object.fromEntries(
  Object.entries(GUARDS).map(([name, G]) => [
    name,
    act(G, { loop: true, in: 0.3, out: 0.4 }, STILL + 1, i => i * 0.26),
  ]),
);
for (const [name, S] of Object.entries(STANDS)) {
  const { own } = S;
  STANDS[name].own = who => { const k = own(who); k[STILL] = { ...k[0], t: STILL * 0.26 }; return k; }; // prettier-ignore
}

// ---- what it does to whoever gets it, from where they stand on guard with the left foot in front; from their right unless `mirror` says otherwise
const AT0 = { footL: [-0.12, 0, 0.2], footR: [0.13, 0, -0.22] },
  UP = [0, 1, 0],
  ready = {
    hips: [0, 0.88, 0],
    up: UP,
    bend: [10, 0, 18],
    head: [6, 0, -14],
    handL: [-0.1, 1.42, 0.34],
    handR: [0.12, 1.38, 0.22],
  };
const TAKEN = {
  // straight in the face: the head goes back, a step to catch it
  headsback: { in: 0.06, out: 0.3, keys: [
    { t: 0.02, ...ready, ...AT0 },
    { t: 0.11, hips: [0, 0.88, -0.05], up: [0, 0.98, -0.17], bend: [-6, 0, 24], head: [-30, 0, -8], handL: [-0.16, 1.3, 0.3], handR: [0.18, 1.26, 0.22], ...AT0 },
    { t: 0.32, hips: [0, 0.87, -0.2], up: [0, 0.98, -0.16], bend: [6, 0, 16], head: [-10, 0, -10], handL: [-0.22, 1.16, 0.2], handR: [0.24, 1.14, 0.06], footL: AT0.footL, footR: [0.14, 0, -0.5] },
    { t: 0.72, ...ready, hips: [0, 0.88, -0.27], handL: [-0.1, 1.42, 0.07], handR: [0.12, 1.38, -0.05], footL: [-0.12, 0, -0.07], footR: [0.13, 0, -0.5] } ] },
  // from the side: the head is turned round and the rest follows it
  headsaside: { in: 0.06, out: 0.3, keys: [
    { t: 0.02, ...ready, ...AT0 },
    { t: 0.11, hips: [-0.04, 0.88, 0], up: [-0.12, 0.99, 0], bend: [8, -8, 2], head: [4, -22, -58], handL: [-0.2, 1.34, 0.28], handR: [0.1, 1.3, 0.26], ...AT0 },
    { t: 0.34, hips: [-0.16, 0.84, 0.02], up: [-0.16, 0.98, 0.06], bend: [18, -10, -14], head: [12, -14, -34], handL: [-0.36, 1.12, 0.16], handR: [-0.02, 1.2, 0.26], footL: [-0.4, 0, 0.16], footR: AT0.footR },
    { t: 0.8, ...ready, hips: [-0.14, 0.88, 0], handL: [-0.24, 1.42, 0.34], handR: [-0.02, 1.38, 0.22], footL: [-0.3, 0, 0.18], footR: [0.03, 0, -0.2] } ] },
  // up from below: the chin goes up, the heels leave the ground
  headsup: { in: 0.06, out: 0.3, keys: [
    { t: 0.02, ...ready, ...AT0 },
    { t: 0.12, hips: [0, 0.94, -0.05], up: [0, 0.98, -0.16], bend: [-18, 0, 14], head: [-44, 0, -4], handL: [-0.26, 1.24, 0.24], handR: [0.28, 1.2, 0.18], ...AT0 },
    { t: 0.36, hips: [0.02, 0.86, -0.24], up: [0.02, 0.97, -0.2], bend: [2, 0, 10], head: [-20, 4, 0], handL: [-0.36, 1.1, 0.06], handR: [0.36, 1.06, -0.06], footL: AT0.footL, footR: [0.16, 0, -0.54] },
    { t: 0.85, ...ready, hips: [0, 0.88, -0.29], handL: [-0.1, 1.42, 0.05], handR: [0.12, 1.38, -0.07], footL: [-0.12, 0, -0.09], footR: [0.13, 0, -0.51] } ] },
  // in the body: folded over it, elbows drawn in
  doubles: { in: 0.06, out: 0.35, keys: [
    { t: 0.02, ...ready, ...AT0 },
    { t: 0.13, hips: [0, 0.84, -0.13], up: [0, 0.95, 0.24], bend: [30, 0, 8], head: [6, 0, -4], handL: [-0.1, 1.16, 0.28], handR: [0.1, 1.12, 0.26], ...AT0 },
    { t: 0.42, hips: [0, 0.78, -0.2], up: [0, 0.92, 0.32], bend: [36, 0, 4], head: [16, 0, 0], handL: [-0.06, 0.96, 0.2], handR: [0.07, 0.92, 0.2], footL: AT0.footL, footR: [0.14, 0, -0.46] },
    { t: 1.05, ...ready, hips: [0, 0.86, -0.2], bend: [16, 0, 16], handL: [-0.1, 1.34, 0.14], handR: [0.1, 1.2, 0.04], footL: [-0.12, 0, 0], footR: [0.13, 0, -0.44] } ] },
  // in the thigh or the shin: that leg goes from under them for a moment
  leggives: { in: 0.06, out: 0.3, keys: [
    { t: 0.02, ...ready, ...AT0 },
    { t: 0.13, hips: [0.02, 0.8, 0.02], up: [0.14, 0.98, 0.1], bend: [16, 8, 12], head: [14, 0, -6], handL: [-0.12, 1.32, 0.36], handR: [0.28, 1.08, 0.24], footL: [-0.02, 0.03, 0.14], footR: AT0.footR },
    { t: 0.42, hips: [0.08, 0.84, -0.06], up: [0.08, 0.99, 0.06], bend: [14, 4, 14], head: [10, 0, -10], handL: [-0.12, 1.36, 0.28], handR: [0.2, 1.24, 0.2], footL: [-0.02, 0, -0.02], footR: AT0.footR },
    { t: 0.8, ...ready, hips: [0, 0.88, -0.04], ...AT0 } ] },
  // a forehead in somebody's face: nobody has to learn that
  headbutt: { in: 0.1, out: 0.3, hits: 0.42, by: 'head', keys: [
    { t: 0.02, ...ready, ...AT0 },
    { t: 0.24, hips: [0, 0.88, -0.03], up: [0, 0.98, -0.14], bend: [-14, 0, 6], head: [-26, 0, -4], handL: [-0.2, 1.4, 0.42], handR: [0.2, 1.4, 0.42], ...AT0 },
    { t: 0.42, hips: [0, 0.85, 0.34], up: [0, 0.94, 0.3], bend: [18, 0, 0], head: [20, 0, 0], handL: [-0.18, 1.34, 0.5], handR: [0.18, 1.34, 0.5], footL: [-0.12, 0, 0.5], footR: AT0.footR },
    { t: 0.52, hips: [0, 0.86, 0.33], up: [0, 0.95, 0.26], bend: [14, 0, 2], head: [8, 0, 0], footL: [-0.12, 0, 0.5], footR: AT0.footR },
    { t: 0.95, ...ready, hips: [0, 0.88, 0.3], handL: [-0.1, 1.42, 0.64], handR: [0.12, 1.38, 0.52], footL: [-0.12, 0, 0.5], footR: [0.13, 0, 0.08] } ] },
}; // prettier-ignore
export const FIGHTING = { ...STRIKES, ...STANDS, ...TAKEN };
// What a blow does to somebody: which of these, by where it comes from.
export const taken = (blow, part) =>
  part === 'body' ? 'doubles' : part === 'leg' ? 'leggives' : /^(uppercut|elbowup)$/.test(blow) ? 'headsup' : /^(hook|elbow|elbowdown|spinelbow|roundkick|knifehand)$/.test(blow) ? 'headsaside' : 'headsback'; // prettier-ignore

// ---- on the way, without a pose: at t seconds of the ordinary version of a blow. Places are [right, up, forwards].
const courses = new Map();
export function course(name) {
  if (courses.has(name)) return courses.get(name);
  const { keys } = FIGHTING[name],
    rows = keys.map((k, i) => {
      k = { ...keys.slice(0, i).reduce((o, q) => ({ ...o, ...q }), {}), ...k }; // what a key says nothing about stays as it was
      const l = Math.hypot(...k.up),
        // the head is a little further on than the back alone would have it when they are bowed
        bow = Math.sin((k.bend[0] * Math.PI) / 180),
        lean = Math.sin((k.bend[1] * Math.PI) / 180),
        way = (far, side, on) => [k.hips[0] + (k.up[0] / l) * far + side, k.hips[1] + (k.up[1] / l) * far, k.hips[2] + (k.up[2] / l) * far + on]; // prettier-ignore
      return { t: k.t, hips: k.hips, body: way(0.24, 0, 0.08), head: way(0.67, 0.4 * lean, 0.4 * bow), feet: [k.footL, k.footR] }; // prettier-ignore
    });
  const at = (t, get) => {
    let i = 0;
    while (i < rows.length - 2 && rows[i + 1].t <= t) i++;
    const k = Math.max(0, Math.min(1, (t - rows[i].t) / (rows[i + 1].t - rows[i].t))),
      s = k * k * (3 - 2 * k),
      a = get(rows[i]),
      b = get(rows[i + 1]);
    return a.map((v, c) => v + (b[c] - v) * s);
  };
  const o = {
    long: rows.at(-1).t,
    hips: t => at(t, r => r.hips),
    head: t => at(t, r => r.head),
    body: t => at(t, r => r.body),
    foot: (t, side) => at(t, r => r.feet[side]),
  };
  courses.set(name, o);
  return o;
}

// ---- ways to fight, for boxing.js. sets: what is thrown together, and from what skill on; wild: what whoever cannot or will not think throws; wards: how a
// blow to the head from the front, one from the side, and one to the body or a leg is met, where it is not the way of a boxer; near: how far off they stay;
// stand: how they stand, as differences to a boxer: [lower, bowed, turned, feet further apart lengthways, sideways, hands lower].
export const STYLES = {
  // long steps, one hard thing at a time, and arms that strike what comes out of the way
  kicker: {
    sets: [
      [['lungepunch'], 0], [['frontkick'], 0], [['legkick'], 0.1], [['frontkick', 'lungepunch'], 0.35], [['sidekick'], 0.3], [['roundkick'], 0.4], [['knifehand'], 0.2],
      [['legkick', 'cross'], 0.3], [['jab', 'frontkick'], 0.25], [['knifehand', 'sidekick'], 0.55], [['legkick', 'roundkick'], 0.65], [['jab', 'lungepunch'], 0.2],
    ],
    wild: [['lungepunch'], ['lowkick'], ['frontkick']],
    wards: { straight: ['risingblock', 'midblock'], round: ['risingblock', 'highblock'], low: ['sweepblock', 'lowblock'] },
    near: 0.14,
    stand: [0.05, -6, 22, 0.14, 0.02, 0.14],
  },
  // tall and square, hands high, always coming closer; what they came for is done with elbows and knees
  elbows: {
    sets: [
      [['elbow'], 0], [['knee'], 0], [['jab', 'elbow'], 0.15], [['legkick'], 0.1], [['elbow', 'elbowup'], 0.4], [['cross', 'elbowdown'], 0.35], [['jab', 'cross', 'elbow'], 0.45],
      [['knee', 'elbowdown'], 0.5], [['legkick', 'cross', 'elbow'], 0.55], [['spinelbow'], 0.5], [['elbow', 'spinelbow'], 0.7], [['hook', 'elbowup'], 0.4], [['frontkick'], 0.3],
    ],
    wild: [['elbow'], ['knee'], ['elbow', 'elbow']],
    wards: { straight: ['midblock'], round: ['highblock'], low: ['lowblock'] },
    near: -0.1,
    stand: [-0.03, -5, -12, -0.08, 0.02, -0.04],
  },
  // with a stick in the right hand, which reaches further than anything else does
  sticks: {
    sets: [[['stick'], 0], [['stick', 'stick'], 0.25], [['poke'], 0.1], [['poke', 'stick'], 0.3], [['lowstick'], 0.1], [['lowstick', 'stick'], 0.4], [['jab', 'lowstick'], 0.5]], // prettier-ignore
    wild: [['stick'], ['stick', 'stick']],
    near: 0.2,
    stand: [0.02, 2, 6, 0.08, 0.02, 0.04],
  },
  // never learnt it from anybody
  brawler: {
    sets: [
      [['swing'], 0], [['headbutt'], 0], [['swing', 'swing'], 0], [['lowkick'], 0], [['knee'], 0.1], [['lowkick', 'swing'], 0.1], [['swing', 'headbutt'], 0.15], [['dig', 'swing'], 0.3],
      [['jab', 'swing'], 0.2], [['headbutt', 'knee'], 0.35], [['cross', 'elbow'], 0.5], [['uppercut'], 0.3],
    ],
    wild: [['swing'], ['swing', 'swing'], ['headbutt'], ['lowkick', 'swing']],
    near: -0.06,
    stand: [-0.02, 5, -14, -0.06, 0.05, 0.17],
  },
}; // prettier-ignore
