// What an animal does while nothing is wrong. Grazing, then a look round, a hind foot to the neck, a few steps on, down to chew the cud: each in an order,
// a pace and a length of its own, so that no herd falls into step and nobody stands there like a statue. How often each does what is all numbers (WAYS);
// where they belong, what frightens them and what they hunt is up to the files that use this: beasts.js, drinkers.js, ibex.js, rovers.js, farmyard.js, wild.js.
//
//   const h = habit(b, dt, { way: 'deer', mood: 'graze', mates, trunk })
// gives { v, yaw, low, lie, look, tip, bank, hop }: how fast it would go, which way, and how it holds itself. On b it leaves what it is at, for whoever
// draws it (bodies.js): doing, a name; did, the seconds since; long, how many it will take; side, -1 or 1; and at: { x, y, z } of whoever it nuzzles.
//
// What is behind the numbers: grazers eat in bouts of a few hours, a step to every handful of bites, and lift their heads now and then, the less the more
// they are; between the bouts they lie down and chew, for about as long. Whoever lifts its head makes its neighbours do so too. Red deer and roe eat most at
// dawn and dusk. Hens scratch, step back and look; they bathe in dust around noon. Cats and dogs stretch when they get up.
//   en.wikipedia.org/wiki/Crepuscular_animal, en.wikipedia.org/wiki/Ruminant, en.wikipedia.org/wiki/Dust_bathing, en.wikipedia.org/wiki/Personal_grooming
export const SOAKS = 0.6; // from here on rain is heavy
const { sin, cos, exp, min, max, abs, hypot, atan2 } = Math,
  random = () => Math.random(),
  R = (a, b) => a + (b - a) * random(),
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);

// How long each thing takes, in seconds.
export const TAKES = {
  graze: [9, 42],
  browse: [8, 30],
  look: [1.6, 6.5],
  listen: [1.2, 3.5],
  sniff: [2, 6],
  walk: [3, 11],
  chew: [18, 60],
  doze: [14, 50],
  sleep: [30, 90],
  scratch: [1.8, 5],
  lick: [3, 9],
  shake: [0.8, 1.4],
  stretch: [2.2, 3.6],
  yawn: [1.6, 2.4],
  paw: [1.4, 3.2],
  rub: [4, 11],
  roll: [3, 7],
  nuzzle: [2.5, 7],
  play: [3, 8],
  seek: [8, 16], // to its mother's side
  suckle: [14, 38],
  nurse: [16, 45], // she stands still for it
  sit: [6, 25],
  root: [6, 24],
  peck: [3, 13],
  rake: [2, 5],
  dust: [9, 30],
  preen: [4, 14],
  stand: [2, 7],
};
// For each way of life and mood: how likely each thing is. The first is what it is mostly at: after anything else it goes back to that, `again` times in one.
const small = { look: 5, listen: 2.5, walk: 2.2, sniff: 1, scratch: 1, lick: 1.3, shake: 0.7, nuzzle: 0.8 },
  lying = { look: 2.5, listen: 2, lick: 1.8, scratch: 0.4, shake: 0.3, doze: 2 };
export const WAYS = {
  deer: {
    graze: { graze: 9, ...small, paw: 0.2, rub: 0.15 },
    rest: { chew: 9, ...lying, sleep: 0.4 },
    young: { graze: 3, ...small, play: 3, nuzzle: 2.5 },
  },
  stag: {
    graze: { graze: 8, ...small, rub: 1.6, paw: 0.6, nuzzle: 0.1 },
    rest: { chew: 9, ...lying, sleep: 0.4 },
  },
  goat: {
    graze: { graze: 9, ...small, scratch: 1.6, rub: 0.7, paw: 0.4 },
    rest: { chew: 9, ...lying, scratch: 0.8 },
    young: { graze: 2, ...small, play: 5, nuzzle: 2 },
  },
  gazelle: {
    graze: { graze: 8, ...small, look: 7, paw: 0.4 },
    browse: { browse: 9, look: 5, listen: 2, walk: 1.6, lick: 1, shake: 0.6, scratch: 0.8 },
    rest: { chew: 8, ...lying, look: 4 },
    young: { graze: 3, ...small, play: 3.5, nuzzle: 2 },
  },
  cow: {
    graze: { graze: 10, look: 2, listen: 1, walk: 1.8, lick: 1.6, rub: 0.5, shake: 0.7, nuzzle: 0.8 },
    rest: { chew: 10, look: 1.5, listen: 1, lick: 1.4, doze: 2, sleep: 0.5 },
  },
  donkey: {
    graze: { graze: 8, look: 2.5, listen: 2, walk: 1.8, shake: 1, nuzzle: 1.4, roll: 0.35, paw: 0.5, stand: 2 },
    rest: { doze: 8, look: 1.5, listen: 1.5, shake: 0.5, sleep: 1 },
  },
  pig: {
    graze: { root: 10, walk: 3, sniff: 3, look: 0.8, rub: 1, shake: 0.6, roll: 0.5 },
    rest: { sleep: 8, look: 0.5, doze: 4, scratch: 0.3 },
    young: { root: 5, walk: 4, sniff: 2, play: 4, nuzzle: 1 },
  },
  fowl: {
    graze: { peck: 9, rake: 5, walk: 4, look: 4, preen: 2, shake: 1, stand: 1.5, dust: 0.5 },
    rest: { stand: 4, doze: 6, preen: 3, look: 2 },
  },
  goose: {
    graze: { peck: 9, walk: 3, look: 4, preen: 3, shake: 1, stand: 2 },
    rest: { doze: 7, preen: 3, look: 2.5, stand: 2 },
  },
  dog: {
    graze: { sit: 4, doze: 5, sniff: 3, walk: 3, look: 2.5, scratch: 2, lick: 1.5, shake: 0.8, stretch: 1, yawn: 1, roll: 0.4 },
    rest: { sleep: 8, doze: 3, look: 0.7, lick: 0.8, yawn: 0.5 },
  },
  cat: {
    graze: { sit: 5, doze: 5, lick: 5, look: 3, walk: 2.5, stretch: 1.4, yawn: 1, sniff: 1, roll: 0.5, scratch: 0.6 },
    rest: { sleep: 7, lick: 2.5, look: 1, doze: 3 },
  },
  boar: {
    graze: { root: 11, sniff: 3, walk: 2.5, look: 1.2, listen: 1.5, rub: 0.9, shake: 0.7 },
    rest: { sleep: 9, doze: 4, look: 0.4, listen: 0.7, scratch: 0.3 },
    young: { root: 6, walk: 3, sniff: 2, play: 3.5, nuzzle: 1.2 },
  },
  bear: {
    graze: { root: 7, graze: 4, sniff: 4, walk: 3, look: 2.5, listen: 1, rub: 1.3, scratch: 1, sit: 1.6, shake: 0.6, yawn: 0.5 },
    rest: { sleep: 7, doze: 5, look: 0.7, lick: 1.2, yawn: 0.6, scratch: 0.5 },
    young: { root: 2, play: 6, sniff: 2, sit: 1.5, look: 2, nuzzle: 2, roll: 1.5, rub: 0.5 },
  },
  wolf: {
    graze: { stand: 3, sniff: 5, walk: 4, look: 4, listen: 3, sit: 2.5, scratch: 1.2, shake: 0.8, stretch: 0.8, yawn: 0.9, nuzzle: 1.5, play: 0.8 },
    rest: { doze: 7, sleep: 5, look: 1.5, lick: 1.4, listen: 1, yawn: 0.5 },
    young: { play: 8, sniff: 2.5, look: 1.5, nuzzle: 2.5, roll: 1.2, sit: 1.5, scratch: 0.8, walk: 1.5, shake: 0.5 },
  },
}; // prettier-ignore
// In heavy rain: under something, tail to the wind and head low, and now and then the water out of the coat. For every way of life that doesn't say otherwise.
const SHELTER = { stand: 9, shake: 2, look: 1.2, lick: 0.5, nuzzle: 0.4 },
  ways = (way, mood) => WAYS[way][mood] ?? (mood === 'shelter' ? SHELTER : null);
const LIES = new Set(['chew', 'doze', 'sleep', 'roll', 'dust']), // on the ground
  EATS = new Set(['graze', 'browse', 'root', 'peck']),
  FAMILY = new Set(['seek', 'suckle', 'nurse']), // a young one and its mother
  CALM = 8; // so near somebody's lifted head is catching

// What brings two of them so close that nobody has to step aside.
export const CLOSE = new Set([...FAMILY, 'nuzzle', 'play']);
const pick = w => {
  let sum = 0;
  for (const k in w) sum += w[k];
  let r = random() * sum;
  for (const k in w) if ((r -= w[k]) < 0) return k;
  return Object.keys(w)[0];
};
function next(b, w, o) {
  const main = Object.keys(w)[0],
    had = (b.had ??= []),
    all = { ...w };
  // back to what it is mostly at, more often than not; otherwise something it has not just done
  if (b.doing !== main && random() < 0.55) for (const k in all) if (k !== main) all[k] = 0;
  for (const k of had) if (k !== main) all[k] = 0;
  if (b.doing === main) all[main] *= 0.35;
  if (!o.mates?.length) all.nuzzle = all.play = 0;
  if (!o.trunk) all.rub = 0;
  if (b.lie > 0.5 && !o.up) for (const k of ['rub', 'paw', 'walk', 'shake', 'nuzzle', 'play']) all[k] = 0;
  let k = Object.values(all).some(v => v > 0) ? pick(all) : main;
  // whoever gets up stretches first, and shakes itself
  if (b.lay && !LIES.has(k) && o.mood !== 'rest')
    k = random() < 0.6 ? (w.stretch || w.lick ? 'stretch' : 'shake') : k;
  b.lay = LIES.has(k) || (o.mood === 'rest' && b.lie > 0.5);
  begin(b, k, o);
  had.push(k);
  if (had.length > 3) had.shift();
}
// Sets it to something at once.
export function begin(b, k, o = {}) {
  const [s, l] = TAKES[k] ?? [2, 6];
  b.doing = k;
  b.did = 0;
  b.long = o.long ?? (s + (l - s) * random() ** 1.6) * (b.tempo ??= R(0.75, 1.35)); // more short ones than long ones
  b.side = random() < 0.5 ? -1 : 1;
  b.aim = R(-1.1, 1.1);
  b.bent = b.yaw + R(-0.7, 0.7);
  b.pause = R(1, 6);
  b.pal = null;
  if (k === 'walk') b.bent = b.yaw + R(-1.5, 1.5);
  if (k === 'rub') b.pal = o.trunk;
  if (k === 'nuzzle' || k === 'play') b.pal = o.mates.filter(m => m !== b && !m.fall && !m.in).sort((p, q) => hypot(p.x - b.x, p.z - b.z) - hypot(q.x - b.x, q.z - b.z))[0]; // prettier-ignore
}
// Where a young one stands to drink: at her flank, with its head to her tail, so that its muzzle comes under her. tall: how high a grown one is at the shoulder.
export function flank(b, m, tall, side = b.side) {
  const T = tall * (m.size ?? 1),
    t = tall * (b.size ?? 1),
    along = -0.16 * T + 0.62 * t, // from her middle: her teats are far back, and its own neck is in front of it
    out = 0.2 * T + 0.29 * t;
  return {
    x: m.x - sin(m.yaw) * along + cos(m.yaw) * out * side,
    z: m.z - cos(m.yaw) * along - sin(m.yaw) * out * side,
    yaw: m.yaw + 3.1416 - 0.42 * side, // turned in a little
  };
}
const OUT = { v: 0, yaw: 0, low: 0, lie: 0, look: 0, tip: 0, bank: 0, hop: 0 };
// o: { way: of WAYS, mood: 'graze', 'rest', 'browse' or 'young'; mates: the others; trunk: { x, z } of a tree close by, or null; walk: how fast it goes, m/s;
//   mum: its mother, as long as it gets milk, and tall: how high a grown one is (flank), stoop: lower with the head, for long necks; home: { x, z, r }, which it turns back to when it strays; wet: 0..1, how hard it rains on them, for those who mind it; lee: which way they turn then; calm: 0..1, how safe it feels: less, and it looks up more }
export function habit(b, dt, o) {
  if (o.wet > SOAKS) o.mood = 'shelter';
  const w = ways(o.way, o.mood) ?? WAYS[o.way].graze,
    walk = o.walk ?? 0.7;
  if (b.mood_ !== o.mood) {
    // a new part of the day: each comes to it in its own time
    b.shift = (b.shift ?? (b.mood_ == null ? 0 : R(0.5, 22))) - dt;
    if (b.shift < 0 || !b.doing) {
      b.mood_ = o.mood;
      b.shift = undefined;
      b.did = 1e9;
    }
  }
  // (bent: somebody else has said what it does, busy(), and it has never yet done anything of its own)
  if (
    !b.doing ||
    b.bent === undefined ||
    (b.did += dt) > b.long ||
    (w[b.doing] === undefined && b.did > 3 && b.doing !== 'stretch' && !FAMILY.has(b.doing))
  )
    next(b, ways(o.way, b.mood_) ?? w, o);
  // when the rain is over each of them shakes itself, sooner or later
  if (o.wet > SOAKS) b.soaked = R(1, 14);
  else if (b.soaked && (b.soaked -= dt) < 0) {
    b.soaked = 0;
    if (!(b.lie > 0.5)) begin(b, 'shake', { ...o, long: R(1.2, 2.2) });
  }
  // It is hungry every few minutes (every few hours in life), and goes when she is on her feet and has nothing better to do.
  if (o.mum && !FAMILY.has(b.doing) && (b.empty = (b.empty ?? R(5, 150)) - dt) < 0) {
    const m = o.mum;
    if (
      hypot(m.x - b.x, m.z - b.z) > 25 ||
      (m.lie ?? 0) > 0.2 ||
      (m.v ?? 0) > 1.5 ||
      m.fall ||
      !m.doing ||
      FAMILY.has(m.doing)
    )
      b.empty = 4; // prettier-ignore
    else {
      begin(b, 'seek', o);
      const p = flank(b, m, o.tall ?? 1, 1),
        q = flank(b, m, o.tall ?? 1, -1);
      b.side = hypot(p.x - b.x, p.z - b.z) < hypot(q.x - b.x, q.z - b.z) ? 1 : -1;
      b.empty = R(110, 260);
    }
  }
  const t = b.did,
    k = b.doing,
    s = b.seed ?? 0.5,
    ends = min(1, t / 0.6, (b.long - t) / 0.6), // it comes to it, and leaves off
    r = Object.assign(OUT, { v: 0, yaw: b.yaw, low: 0.12, lie: 0, look: 0, tip: 0, bank: 0, hop: 0 });
  // the head of a neighbour goes up: so does this one's, or not
  if (EATS.has(k) && o.mates && (b.ear = (b.ear ?? R(0, 1)) - dt) < 0) {
    b.ear = 0.8;
    const m = o.mates.find(m => m !== b && m.doing === 'look' && m.did < 1 && hypot(m.x - b.x, m.z - b.z) < CALM); // prettier-ignore
    if (m && random() < 0.3) begin(b, 'look', o);
  }
  if (EATS.has(k)) {
    // a few bites where it stands, a step or two, a few bites
    if ((b.pause -= dt) < 0) {
      b.pause = b.steps ? R(2, 9) * (b.tempo ?? 1) : R(0.6, 2.1);
      b.steps = !b.steps;
      if (b.steps) b.bent += R(-0.5, 0.5);
    }
    r.v = b.steps ? walk * 0.42 : 0;
    r.yaw = b.bent;
    r.low = k === 'browse' ? 0.05 : 1;
    r.look = k === 'root' ? 0.45 * sin(t * (2 + s) + s * 9) * sin(t * 0.7 + s * 5) : 0.28 * sin(t * (0.55 + 0.3 * s) + s * 20) + 0.1 * sin(t * 1.7 + s * 7); // prettier-ignore
    if (k === 'browse') r.look *= 1.6;
  } else if (k === 'look' || k === 'listen') {
    r.low = k === 'look' ? 0 : 0.2;
    r.look = (t < b.long * 0.45 ? b.aim : -b.aim * 0.6 * b.side) * ends;
    if (LIES.has(b.had?.at(-2)) && b.lay) r.lie = 1;
  } else if (k === 'sniff') {
    r.low = 0.86 + 0.1 * sin(t * 5.3);
    r.look = 0.5 * sin(t * 1.4 + s * 9);
    r.v = t > 0.7 ? walk * 0.45 : 0;
    r.yaw = b.bent + 0.5 * sin(t * 0.8 + s * 9);
  } else if (k === 'walk') {
    r.v = walk * (0.85 + 0.3 * s) * min(1, t);
    r.yaw = b.bent + 0.2 * sin(t * 0.5 + s * 11);
    r.low = 0.38;
  } else if (k === 'scratch') {
    r.low = 0.42 * ends;
    r.look = 0.9 * b.side * ends;
    r.bank = 0.035 * sin(t * 38) * ends;
  } else if (k === 'lick' || k === 'preen') {
    r.low = (0.42 + 0.08 * sin(t * 4.5)) * ends;
    r.look = (k === 'preen' ? 1.5 : 1.15) * b.side * ends;
  } else if (k === 'shake') r.bank = 0.11 * sin(t * 36) * ends;
  else if (k === 'stretch') r.low = 0.62 * ends;
  else if (k === 'yawn') r.low = -0.12 * ends;
  else if (k === 'paw') r.low = 0.75;
  else if (k === 'rake') {
    // scratches with one foot and the other, steps back, looks
    const u = t % 1.7;
    r.low = u < 0.9 ? 0.35 : 1;
    r.v = u > 0.8 && u < 1 ? -0.25 : 0;
  } else if (k === 'rub' || k === 'nuzzle') {
    const p = b.pal,
      d = p ? hypot(p.x - b.x, p.z - b.z) : 9,
      reach = k === 'rub' ? 0.95 : 0.75 + 0.5 * (b.size ?? 1);
    if (!p || d > 9 || p.fall) b.did = 1e9;
    else {
      r.yaw = atan2(b.x - p.x, b.z - p.z);
      r.v = d > reach ? walk : 0;
      if (d > reach) b.did = min(b.did, 0.3); // it counts from when it is there
      if (d > reach && (b.tries = (b.tries ?? 0) + dt) > 9) b.did = 1e9;
      if (d <= reach) b.tries = 0;
      r.low = k === 'rub' ? 0.35 + 0.22 * sin(t * 3.1) : 0.3 + 0.12 * sin(t * 1.3);
      r.look = (k === 'rub' ? 0.35 : 0.2) * sin(t * 2.3 + s);
      b.at = p;
    }
  } else if (k === 'seek' || k === 'suckle') {
    const m = o.mum;
    if (!m || m.fall) b.did = 1e9;
    else {
      const p = flank(b, m, o.tall ?? 1),
        d = hypot(p.x - b.x, p.z - b.z),
        near = hypot(m.x - b.x, m.z - b.z) < 1.6 * (o.tall ?? 1) + 0.6;
      if (near && m.doing && m.doing !== 'nurse' && k === 'seek') {
        begin(m, 'nurse', { long: 60 });
        m.side = b.side;
      }
      if (k === 'seek') {
        const w = atan2(b.x - p.x, b.z - p.z);
        r.v = min(walk * 2.6, 0.25 + 1.6 * d);
        r.yaw = d < 0.35 ? p.yaw : w;
        r.low = 0.1;
        if (d < 0.35) {
          r.v = d > 0.12 ? 0.2 : 0;
          if (abs(wrap(p.yaw - b.yaw)) < 0.3 && (m.v ?? 0) < 0.1) {
            const { side } = b;
            begin(b, 'suckle');
            b.side = side;
          }
        }
        if (b.did >= b.long - dt && m.doing === 'nurse') m.did = 1e9; // it did not get there
      } else {
        // it is under her now, and is drawn there gently, whatever the last step left over
        const e = 1 - exp(-3 * dt);
        b.x += (p.x - b.x) * e;
        b.z += (p.z - b.z) * e;
        r.yaw = p.yaw;
        r.low = max(-0.35, 1.3 * ((b.size ?? 1) / (m.size ?? 1) - 0.55)) + (o.stoop ?? 0); // a small one reaches up, a big one has to stoop
        b.at = m;
        if (m.doing !== 'nurse') b.did = 1e9;
        // she is the one who ends it, by walking on
        else if (b.did >= b.long - dt) {
          begin(m, 'walk', { long: R(2, 4) });
          m.bent = m.yaw + R(-0.3, 0.3);
        }
      }
    }
  } else if (k === 'nurse') {
    // she stands, and now and then turns her head back to it and licks it
    const u = 0.5 + 0.5 * sin(t * 0.45 + s * 20);
    r.look = 1.15 * b.side * min(1, max(0, u * 1.8 - 0.4)) * ends;
    r.low = 0.05 + 0.3 * max(0, u - 0.4) * ends;
  } else if (k === 'play') {
    // after one another, round and back, with leaps
    const p = b.pal,
      d = p ? hypot(p.x - b.x, p.z - b.z) : 99;
    if (d > 14) b.did = 1e9;
    else {
      r.yaw = atan2(b.x - p.x, b.z - p.z) + (d < 2.2 ? 2 * b.side : 0.6 * sin(t * 2.2 + s * 9));
      r.v = walk * (2.1 + 0.9 * sin(t * 1.9 + s * 5));
      r.low = 0.1;
      r.hop = 0.24 * (b.size ?? 1) * max(0, sin(t * 6.5 + s * 9)) * max(0, sin(t * 1.1 + s * 3));
    }
  } else if (LIES.has(k)) {
    r.lie = 1;
    r.low = k === 'chew' ? 0.08 + 0.05 * sin(t * 0.23 + s * 9) : k === 'doze' ? 0.42 + 0.12 * sin(t * 0.31 + s * 5) : 0.8; // prettier-ignore
    r.look = (k === 'sleep' ? 0.8 * b.side : 0.4 * sin(t * 0.17 + s * 12)) * ends;
    if (k === 'roll' || k === 'dust')
      r.bank = 0.5 * sin(t * (k === 'dust' ? 7 : 3.4)) * ends * (k === 'dust' ? 0.35 : 1);
  } else if (k === 'sit') {
    r.low = 0.05;
    r.look = b.aim * sin(t * 0.4 + s * 4);
    if (!o.sits) r.tip = 0.5 * ends;
    else r.lie = 1;
  } else {
    r.look = 0.35 * sin(t * 0.33 + s * 14); // stands
    if (o.mood === 'shelter') {
      r.low = 0.32 + 0.06 * s;
      r.look *= 0.4;
      if (o.lee !== undefined) r.yaw = o.lee + 0.7 * (s - 0.5);
    }
  }
  if (b.lay && o.mood === 'rest' && k !== 'stretch') r.lie = 1; // it looks round without getting up
  if (
    o.home &&
    !FAMILY.has(k) &&
    (r.v > 0 || (!r.lie && hypot(b.x - o.home.x, b.z - o.home.z) > o.home.r * 1.5 + 3))
  ) {
    // too far from where it belongs: whatever it does, it does it on the way back
    const dx = b.x - o.home.x,
      dz = b.z - o.home.z,
      over = hypot(dx, dz) - o.home.r;
    if (over > max(3, o.home.r * 0.5)) {
      r.yaw = b.bent = atan2(dx, dz);
      r.v = max(r.v, walk * (over > 12 ? 2 : 1.2));
    } else if (over > 0) {
      const back = atan2(dx, dz);
      r.yaw = r.yaw + wrap(back - r.yaw) * min(1, over / 3);
      b.bent = b.bent + wrap(back - b.bent) * min(1, dt);
    }
  }
  return r;
}
// Which part of the day it is for a herd of grazers: 'graze' or 'rest'. part: the hour, 0 at sunrise; time: seconds that only go up; salt: which herd. They change
// over every few minutes, are mostly up at dawn and dusk (`dusk`: 0..1 how much so), and lie down around noon and in the deep of the night.
export function bout(part, time, salt, dusk = 1) {
  const n = Math.floor(time / 170 + salt * 7.3),
    f = part - Math.floor(part),
    up = max(exp(-(((f + (f > 0.8 ? -1 : 0)) / 0.09) ** 2)), exp(-(((f - 0.6) / 0.11) ** 2))),
    share = 0.42 + dusk * 0.5 * up - 0.12 * exp(-(((f - 0.32) / 0.1) ** 2)),
    h = sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return h - Math.floor(h) < share + 0.12 ? 'graze' : 'rest';
}
// The nearest trunk within reach of somebody that would like to rub itself, looked up now and then.
export function post(b, dt, trunks) {
  if ((b.seeks = (b.seeks ?? 3 * random()) - dt) < 0) {
    b.seeks = 4 + 3 * random();
    let far = 5;
    b.tree_ = null;
    for (const t of trunks(b.x, b.z, 5))
      if (hypot(t.x - b.x, t.z - b.z) < far) [far, b.tree_] = [hypot(t.x - b.x, t.z - b.z), t];
  }
  return b.tree_;
}
// It is at something that a file decides itself: drinking, eating, fishing. Only the name and the clock of it are kept here.
export function busy(b, k, dt, long = 20) {
  if (b.doing === k) b.did += dt;
  else Object.assign(b, { doing: k, did: 0, long, side: random() < 0.5 ? -1 : 1, near: null });
  return b.did;
}
// It has been frightened, or called away: next time it begins afresh.
export const drop = b => {
  if (b.doing) b.doing = b.at = b.mood_ = null;
};
