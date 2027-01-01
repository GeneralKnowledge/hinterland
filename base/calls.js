// What farm animals sound like: recordings (calls-data.js, fetched when the first of them is heard), and until those are there, or where there is
// none, something made from a few sliding tones and some breath, as everything in sound.js is. Quiet on purpose: near is 0..1.
// voice(f): [[seconds, times f], ...] how the pitch goes; form: the hollow of the mouth, as filters [hertz, sharpness, how much].
const CALLS = {
  cuckoo: { parts: [[0, 0.28, [1, 1]], [0.46, 0.4, [0.8, 0.8]]], f: 660, form: [[680, 2, 1], [1350, 3, 0.2]], air: 0, v: 0.7, soft: true }, // prettier-ignore
  drum: { n: [12, 16], gap: 0.047, len: 0.022, f: 0, form: [[950, 7, 1], [1900, 8, 0.4]], air: 1, v: 1 },
  lark: { n: [9, 15], gap: 0.1, len: 0.085, f: 3100, bend: [1, 1.3, 0.85], form: [[3300, 1.5, 1]], air: 0, v: 0.16, soft: true }, // prettier-ignore
  hen: { n: [2, 5], gap: 0.19, len: 0.09, f: 430, bend: [1, 1.35, 0.8], form: [[900, 3, 1], [2100, 4, 0.5]], air: 0.15, v: 0.5 }, // prettier-ignore
  flap: { n: [4, 6], gap: 0.075, len: 0.06, f: 0, form: [[700, 0.8, 1]], air: 1, v: 0.7 },
  clapper: {
    n: [3, 5],
    gap: 0.13,
    len: 0.035,
    f: 0,
    form: [
      [1150, 5, 1],
      [2300, 6, 0.5],
    ],
    air: 1,
    v: 0.8,
  }, // two boards, to scare birds
  chick: { n: [2, 4], gap: 0.16, len: 0.07, f: 3300, bend: [1, 1.12, 0.8], form: [[3400, 2, 1]], air: 0, v: 0.22, soft: true }, // prettier-ignore
  crow: { parts: [[0, 0.16, [0.8, 1, 0.95]], [0.2, 0.14, [1, 1.12, 1]], [0.38, 0.34, [1.15, 1.42, 1.3]], [0.74, 0.75, [1.3, 1.36, 0.78]]], f: 620, form: [[1250, 3, 1], [2600, 3, 0.7]], air: 0.06, v: 0.6 }, // prettier-ignore
  cow: { n: [1, 1], gap: 0, len: 1.7, f: 118, bend: [0.86, 1.12, 0.98, 0.84], form: [[330, 4, 1], [760, 4, 0.45], [2300, 3, 0.06]], air: 0.05, v: 0.95 }, // prettier-ignore
  sheep: { n: [1, 2], gap: 0.95, len: 0.7, f: 235, bend: [0.95, 1.05, 0.9], shake: [8.5, 0.07, 0.5], form: [[640, 3, 1], [1500, 4, 0.6]], air: 0.06, v: 0.5 }, // prettier-ignore
  goat: { n: [1, 2], gap: 0.8, len: 0.6, f: 330, bend: [1, 1.1, 0.86], shake: [11, 0.08, 0.6], form: [[850, 3, 1], [1950, 4, 0.7]], air: 0.06, v: 0.45 }, // prettier-ignore
  dog: { n: [1, 1], gap: 0.3, len: 0.13, f: 260, bend: [0.8, 1.5, 0.7], form: [[620, 2.5, 1], [1400, 3, 0.7]], air: 0.35, v: 0.9 }, // prettier-ignore
  bark: { n: [1, 2], gap: 0.27, len: 0.14, f: 250, bend: [0.8, 1.55, 0.65], form: [[600, 2.5, 1], [1350, 3, 0.7]], air: 0.35, v: 1 }, // prettier-ignore
  cat: { n: [1, 1], gap: 0, len: 0.62, f: 520, bend: [0.9, 1.35, 1.2, 0.8], form: [[1100, 3, 1], [2400, 4, 0.5]], air: 0.04, v: 0.3 }, // prettier-ignore
  // two syllables from a window, before a bucket is emptied out of it
  below: { parts: [[0, 0.3, [0.9, 1.15, 1.05]], [0.34, 0.5, [1.35, 1.3, 0.9]]], f: 205, form: [[620, 4, 1], [1150, 5, 0.6], [2600, 5, 0.2]], air: 0.1, v: 0.5 }, // prettier-ignore
  // of the woods (beasts.js, wild.js, small.js)
  deer: {
    n: [1, 1],
    gap: 0,
    len: 0.2,
    f: 330,
    bend: [1.15, 1.3, 0.7],
    form: [
      [950, 2, 1],
      [2100, 2.5, 0.5],
    ],
    air: 0.7,
    v: 0.9,
  },
  stag: {
    n: [1, 3],
    gap: 1.7,
    len: 1.9,
    f: 96,
    bend: [0.8, 1.35, 1.5, 0.9],
    shake: [19, 0.05, 0.4],
    form: [
      [420, 2.5, 1],
      [1050, 3, 0.6],
    ],
    air: 0.35,
    v: 1.3,
  },
  buzz: {
    n: [1, 1],
    gap: 1,
    len: 1.1,
    f: 225,
    bend: [0.96, 1.04, 0.98, 1.03, 0.97],
    shake: [23, 0.03, 0.35],
    form: [
      [450, 2, 1],
      [900, 3, 0.4],
    ],
    air: 0.12,
    v: 0.5,
  },
  // in and out, like a pump that wants oil
  // high, shaking, and falling away; and a breath through a wide nose
  neigh: { n: [1, 1], gap: 0, len: 1.7, f: 720, bend: [0.9, 1.5, 1.45, 1.1, 0.75, 0.5], shake: [11, 0.14, 0.6], form: [[1150, 2.5, 1], [2500, 3, 0.7]], air: 0.22, v: 0.6 }, // prettier-ignore
  snort: { n: [1, 2], gap: 0.5, len: 0.36, f: 0, shake: [27, 0.1, 0.8], form: [[520, 1.2, 1], [1500, 1.5, 0.35]], air: 1, v: 0.55 }, // prettier-ignore
  donkey: {
    n: [4, 7],
    gap: 0.62,
    len: 0.5,
    f: 520,
    bend: [1.5, 1.55, 0.62, 0.5],
    shake: [31, 0.09, 0.5],
    form: [
      [900, 2.5, 1],
      [1900, 3, 0.6],
    ],
    air: 0.25,
    v: 0.5,
  },
  pig: {
    n: [2, 5],
    gap: 0.24,
    len: 0.15,
    f: 105,
    bend: [1, 1.25, 0.8],
    shake: [42, 0.2, 0.6],
    form: [
      [420, 2, 1],
      [1300, 2.5, 0.5],
    ],
    air: 0.45,
    v: 0.4,
  },
  quack: { n: [2, 6], gap: 0.2, len: 0.13, f: 300, bend: [1.1, 1, 0.75], form: [[1250, 3, 1], [2500, 3, 0.8]], air: 0.3, v: 0.34 }, // prettier-ignore
  goose: {
    n: [1, 4],
    gap: 0.34,
    len: 0.22,
    f: 390,
    bend: [0.75, 1.3, 1.15],
    form: [
      [1100, 3, 1],
      [2300, 3, 0.7],
    ],
    air: 0.15,
    v: 0.42,
  },
  hiss: {
    n: [1, 1],
    gap: 0,
    len: 0.9,
    f: 0,
    form: [
      [2500, 1.1, 1],
      [5200, 1.4, 0.6],
    ],
    air: 1,
    v: 0.3,
  }, // a gander's
  knock: {
    n: [1, 1],
    gap: 0,
    len: 0.05,
    f: 210,
    bend: [1.3, 0.8],
    form: [
      [420, 2, 1],
      [1500, 2, 0.5],
    ],
    air: 0.3,
    v: 0.8,
  }, // horn on horn
  thump: {
    n: [1, 2],
    gap: 0.5,
    len: 0.07,
    f: 62,
    bend: [1.2, 0.7],
    form: [[110, 1, 1]],
    air: 0.1,
    v: 1.2,
    soft: true,
  },
  // blackbirds (nests.js): chicks that want to be fed, and an old one that has seen you
  nestling: { n: [3, 6], gap: 0.12, len: 0.07, f: 3700, bend: [1.05, 1.2, 0.85], form: [[4300, 2, 1]], air: 0.25, v: 0.1 }, // prettier-ignore
  scold: { n: [4, 9], gap: 0.17, len: 0.05, f: 2300, bend: [1.25, 1.1, 0.8], form: [[2900, 2.5, 1], [5200, 3, 0.4]], air: 0.35, v: 0.24 }, // prettier-ignore
  gull: { n: [2, 6], gap: 0.42, len: 0.3, f: 760, bend: [0.8, 1.35, 1.25, 0.85], form: [[1500, 3, 1], [2900, 3, 0.7]], air: 0.22, v: 0.4 }, // prettier-ignore
  laugh: {
    n: [5, 9],
    gap: 0.2,
    len: 0.12,
    f: 690,
    bend: [1, 1.2, 0.8],
    form: [
      [1400, 3, 1],
      [2700, 3, 0.8],
    ],
    air: 0.35,
    v: 0.32,
  }, // a gull too
  magpie: { n: [5, 11], gap: 0.082, len: 0.05, f: 1050, bend: [1.15, 1, 0.7], form: [[1900, 2.5, 1], [3300, 3, 0.8]], air: 0.9, v: 0.42 }, // prettier-ignore
  fox: { n: [1, 3], gap: 1.5, len: 0.85, f: 640, bend: [0.8, 1.25, 1.1, 0.6], shake: [31, 0.1, 0.6], form: [[1300, 3, 1], [2700, 3, 0.8]], air: 0.4, v: 0.55 }, // prettier-ignore
  heron: { n: [1, 2], gap: 0.7, len: 0.32, f: 250, bend: [1.1, 1, 0.8], shake: [44, 0.22, 0.8], form: [[950, 3, 1], [2100, 3, 0.8]], air: 0.6, v: 0.45 }, // prettier-ignore
  whistle: {
    n: [1, 1],
    gap: 0,
    len: 0.34,
    f: 2350,
    bend: [0.86, 1.12, 1.04, 0.8],
    form: [
      [2500, 3, 1],
      [4800, 3, 0.25],
    ],
    air: 0.35,
    v: 0.32,
  }, // a wild goat that has seen somebody
  grouse: {
    n: [3, 6],
    gap: 0.3,
    len: 0.2,
    f: 900,
    bend: [0.9, 1.25, 1.05],
    shake: [26, 0.08, 0.6],
    form: [
      [1300, 3, 1],
      [2600, 3, 0.4],
    ],
    air: 0.12,
    v: 0.3,
  }, // sandgrouse, over and over while they fly
  // owlets that want to be fed, a hoarse drawn-out wheeze, and the hen
  owlet: { n: [1, 2], gap: 0.55, len: 0.3, f: 2500, bend: [0.8, 1.25, 1.3], form: [[2700, 3, 1], [4300, 3, 0.5]], air: 0.7, v: 0.14 }, // prettier-ignore
  kewick: { n: [2, 4], gap: 0.42, len: 0.2, f: 1050, bend: [0.75, 1.5, 0.9], form: [[1500, 3, 1], [2700, 3, 0.5]], air: 0.18, v: 0.4 }, // prettier-ignore
  // cranes on a journey trumpet, rolling and far to be heard
  crane: { n: [2, 3], gap: 0.34, len: 0.34, f: 720, bend: [0.86, 1.12, 0.94], form: [[1150, 4, 1], [2300, 4, 0.7]], air: 0.1, v: 0.55 }, // prettier-ignore
  chuck: { n: [4, 9], gap: 0.13, len: 0.05, f: 900, bend: [1.2, 1, 0.6], form: [[1700, 3, 1], [3600, 3, 0.8]], air: 0.5, v: 0.4 }, // prettier-ignore
  seal: { n: [1, 2], gap: 2.1, len: 1.9, f: 235, bend: [0.8, 1.2, 1.32, 1.1, 0.75], shake: [5.5, 0.03, 0.2], form: [[430, 3, 1], [900, 4, 0.5]], air: 0.12, v: 0.5 }, // prettier-ignore
  sealpup: { n: [1, 3], gap: 0.95, len: 0.6, f: 520, bend: [0.9, 1.2, 1.1, 0.85], form: [[900, 3, 1], [1700, 4, 0.5]], air: 0.12, v: 0.3 }, // prettier-ignore
  squeak: {
    n: [2, 5],
    gap: 0.06,
    len: 0.02,
    f: 5200,
    bend: [1.2, 0.9],
    form: [[5200, 2, 1]],
    air: 0,
    v: 0.06,
    soft: true,
  },
  huff: {
    n: [2, 3],
    gap: 0.42,
    len: 0.24,
    f: 58,
    bend: [1, 0.8],
    form: [
      [280, 1.2, 1],
      [900, 1.2, 0.5],
    ],
    air: 1.6,
    v: 1,
  },
  // two dogs that mean it (hinterland/js/pitbeasts.js), and one that has been bitten
  snarl: { n: [1, 2], gap: 0.5, len: 0.62, f: 92, bend: [0.8, 1.2, 1.35, 0.9], shake: [31, 0.12, 0.75], form: [[420, 2, 1], [1050, 2.5, 0.8], [2300, 3, 0.25]], air: 0.8, v: 0.9 }, // prettier-ignore
  yelp: { n: [1, 3], gap: 0.2, len: 0.12, f: 620, bend: [1, 1.5, 0.8], form: [[1100, 3, 1], [2300, 3, 0.6]], air: 0.12, v: 0.5 }, // prettier-ignore
  roar: { n: [1, 1], gap: 0, len: 1.5, f: 74, bend: [0.8, 1.25, 1.1, 0.7], shake: [27, 0.09, 0.7], form: [[330, 2, 1], [820, 2.5, 0.7], [1900, 3, 0.18]], air: 0.7, v: 1.5 }, // prettier-ignore
};
// Whose recording, how loud, and how much higher or lower.
const ALL = 0.7; // Everything together: quiet enough not to be noticed while playing.
const REAL = { hen: ['hen', 0.16, 1], crow: ['crow', 0.14, 1], cow: ['cow', 0.3, 0.85], sheep: ['sheep', 0.17, 1], goat: ['sheep', 0.15, 1.28], dog: ['dog', 0.2, 1], bark: ['dog', 0.27, 0.95], cat: ['cat', 0.12, 1] }; // prettier-ignore
const read = new WeakMap(); // for each Sound: null while they are fetched, then { hen: [buffers], ... }
async function fetchAll(sound) {
  read.set(sound, null);
  try {
    const c = sound.ctx,
      { VOICES } = await import('./calls-data.js'),
      all = {};
    for (const k in VOICES)
      all[k] = await Promise.all(VOICES[k].map(s => c.decodeAudioData(Uint8Array.from(atob(s), x => x.charCodeAt(0)).buffer))); // prettier-ignore
    read.set(sound, all);
  } catch (e) {
    console.warn('no voices for the animals', e);
  }
}
function real(sound, what, own, near, pan) {
  if (!read.has(sound)) fetchAll(sound);
  const [k, loud, rate] = REAL[what] ?? [],
    l = read.get(sound)?.[k];
  if (!l) return false;
  const c = sound.ctx,
    s = c.createBufferSource(),
    f = c.createBiquadFilter(),
    p = c.createStereoPanner(),
    g = c.createGain(),
    w = c.createGain();
  s.buffer = l[Math.floor((k === 'dog' || k === 'cow' ? own : Math.random()) * l.length) % l.length]; // a dog has one bark
  s.playbackRate.value = rate * (0.9 + 0.2 * own) * (0.98 + 0.04 * Math.random());
  f.type = 'lowpass';
  f.Q.value = 0.3;
  f.frequency.value = 1200 + 9000 * near; // the air takes the high part of it first
  p.pan.value = pan;
  g.gain.value = near * loud * ALL;
  w.gain.value = 0.1 + 0.3 * (1 - near);
  s.connect(f).connect(p).connect(g).connect(sound.out);
  if (sound.verb) g.connect(w).connect(sound.verb);
  s.onended = () => (g.disconnect(), w.disconnect());
  s.start();
  return true;
}
// sound: a Sound that has been started; own: 0..1, the voice of this one animal.
export function cry(sound, what, own, near, pan = 0) {
  const c = sound.ctx,
    K = CALLS[what];
  if (!c || !K || near < 0.02 || real(sound, what, own, near, pan)) return;
  const t0 = c.currentTime + 0.02,
    out = c.createGain(),
    p = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
  if (p.pan) p.pan.value = pan;
  out.gain.value = near * 0.16 * K.v * ALL;
  out.connect(p);
  p.connect(sound.out);
  if (sound.verb) {
    const w = c.createGain();
    w.gain.value = 0.25 + 0.35 * (1 - near); // further off there is more echo in it
    p.connect(w);
    w.connect(sound.verb);
  }
  const mouth = K.form.map(([f, q, g]) => {
      const b = c.createBiquadFilter(),
        a = c.createGain();
      b.type = 'bandpass';
      b.frequency.value = f * (0.9 + 0.2 * own);
      b.Q.value = q;
      a.gain.value = g * 2.2;
      b.connect(a);
      a.connect(out);
      return b;
    }),
    f0 = K.f * (0.86 + 0.28 * own),
    n = K.n ? K.n[0] + Math.floor(Math.random() * (K.n[1] - K.n[0] + 1)) : 0,
    parts = K.parts ?? Array.from({ length: n }, (_, i) => [i * K.gap * (0.85 + 0.3 * Math.random()), K.len * (0.85 + 0.3 * Math.random()), K.bend]); // prettier-ignore
  let end = t0;
  for (const [at, len, bend] of parts) {
    const t = t0 + at,
      g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + Math.min(0.08, len * 0.25));
    g.gain.setValueAtTime(1, t + len * 0.6);
    g.gain.linearRampToValueAtTime(0, t + len);
    for (const b of mouth) g.connect(b);
    end = Math.max(end, t + len + 0.05);
    if (f0) {
      const o = c.createOscillator();
      o.type = K.soft ? 'sine' : 'sawtooth';
      o.frequency.setValueAtTime(f0 * bend[0], t);
      bend.slice(1).forEach((k, i) => o.frequency.linearRampToValueAtTime(f0 * k, t + (len * (i + 1)) / (bend.length - 1))); // prettier-ignore
      if (K.shake) {
        const l = c.createOscillator(),
          a = c.createGain(),
          m = c.createGain();
        l.frequency.value = K.shake[0] * (0.9 + 0.2 * own);
        a.gain.value = f0 * K.shake[1];
        m.gain.value = K.shake[2] * 0.5;
        l.connect(a);
        a.connect(o.frequency);
        l.connect(m);
        const tr = c.createGain(); // the bleat comes and goes in it
        tr.gain.value = 1 - K.shake[2] * 0.5;
        m.connect(tr.gain);
        o.connect(tr);
        tr.connect(g);
        l.start(t);
        l.stop(t + len + 0.02);
      } else o.connect(g);
      o.start(t);
      o.stop(t + len + 0.02);
    }
    if (K.air && sound.noise) {
      const s = c.createBufferSource(),
        a = c.createGain();
      s.buffer = sound.noise;
      a.gain.value = K.air * 2;
      s.connect(a);
      a.connect(g);
      s.start(t, Math.random() * 5, len + 0.05);
    }
  }
  setTimeout(() => p.disconnect(), (end - c.currentTime) * 1000 + 300);
}
export const VOICES = Object.keys(CALLS);
