// People's voices without words: somebody who makes a speech, somebody who wails, somebody who sobs. No recording and no language: a throat that hums at their own pitch, the hollows
// of a mouth that goes from one vowel to the next, and breath where there would be consonants. One hears what kind of thing is said, and never what.
//   utter(sound, { kind, own, she, near, pan, strong })      sound: a Sound that has been started (sound.js); gives how many seconds it lasts, 0 if nothing is heard
//     kind    'speaks' one sentence, with an end one can hear | 'wails' | 'sobs'
//     own     0..1, their own voice, always the same;  she: a woman, or a child;  near: 0..1, how loud it arrives;  pan: -1..1
//     strong  0..1, how much they raise their voice
//   plan(kind, own, she, strong, r)    the same as numbers, for tests: { long, notes: [{ t, d, f, g, v, w, loud, breath }] }, f to g: pitch, v to w: vowels. r(): chance, 0..1
const { min, max, floor } = Math,
  // the hollows of the mouth, in hertz, for a man: a as in father, e as in bed, i as in see, o as in door, u as in moon, and what comes out if one says nothing in particular
  MOUTH = { a: [730, 1090, 2440], e: [530, 1840, 2480], i: [290, 2250, 2960], o: [500, 830, 2410], u: [320, 850, 2240], x: [600, 1200, 2400] }, // prettier-ignore
  OPEN = [1, 0.5, 0.2];

export function plan(kind, own, she, strong = 0.5, r = Math.random) {
  const base = (she ? 185 + 50 * own : 92 + 42 * own) * (1 + 0.35 * strong),
    notes = [],
    pick = l => l[floor(r() * l.length) % l.length];
  let t = 0;
  if (kind === 'wails') {
    // up, held, and slowly down, with one breath after it
    const top = base * (she ? 2.1 : 2.4) * (0.9 + 0.25 * r()),
      long = 1.3 + 1.5 * r();
    notes.push({ t: 0, d: long * 0.3, f: top * 0.72, g: top, v: 'u', w: 'a', loud: 0.8 });
    notes.push({ t: long * 0.3, d: long * 0.7, f: top, g: top * 0.62, v: 'a', w: 'o', loud: 1, shake: 0.02 + 0.03 * r() }); // prettier-ignore
    t = long + 0.12;
    notes.push({ t, d: 0.4, f: base, g: base, v: 'x', w: 'x', loud: 0.35, breath: 1 });
    return { long: t + 0.4, notes };
  }
  if (kind === 'sobs') {
    const n = 3 + floor(3 * r());
    for (let i = 0; i < n; i++) {
      const d = 0.1 + 0.08 * r(),
        f = base * (1.7 - 0.12 * i) * (0.92 + 0.16 * r());
      notes.push({ t, d, f: f * 1.12, g: f * 0.84, v: 'x', w: 'u', loud: 0.75 - 0.08 * i, breath: 0.3 });
      t += d + 0.1 + 0.07 * r();
    }
    notes.push({ t: t + 0.08, d: 0.5, f: base, g: base, v: 'i', w: 'x', loud: 0.3, breath: 1 }); // and in again
    return { long: t + 0.6, notes };
  }
  // A sentence: a few words of one to three syllables, some of them meant, sinking towards its end, and the last word long.
  const words = 3 + floor(4 * r()),
    asks = r() < 0.12;
  for (let w = 0; w < words; w++) {
    const n = 1 + floor(r() * r() * 3.4),
      heavy = floor(r() * n),
      meant = r() < 0.35 || w === words - 1;
    for (let i = 0; i < n; i++) {
      const at = w / words,
        end = w === words - 1 && i === n - 1,
        hit = i === heavy,
        d = (hit ? 0.17 : 0.1) * (0.85 + 0.4 * r()) * (end ? 2.1 : 1) * (1 + 0.25 * strong),
        f = base * (1.2 - 0.3 * at) * (hit ? (meant ? 1.28 : 1.1) : 0.96) * (0.97 + 0.06 * r()),
        v = pick(hit ? ['a', 'o', 'e', 'i', 'a'] : ['x', 'e', 'x', 'u', 'i']);
      // what stands before the vowel: nothing, a stop, or a hiss
      const c = r();
      if (c > 0.62) notes.push({ t, d: 0.055, f, g: f, v: 'i', w: 'i', loud: 0.22, breath: 1 });
      t += c > 0.62 ? 0.05 : c > 0.3 ? 0.035 : 0.008;
      notes.push({ t, d, f, g: end ? f * (asks ? 1.4 : 0.72) : f * (hit ? 0.93 : 1), v, w: r() < 0.3 ? pick(['a', 'i', 'u', 'o']) : v, loud: (hit ? 1 : 0.68) * (1 - 0.2 * at) }); // prettier-ignore
      t += d;
    }
    t += w < words - 1 ? (r() < 0.22 ? 0.24 : 0.045) : 0;
  }
  return { long: t, notes };
}

export function utter(sound, { kind = 'speaks', own = 0.5, she = false, near = 1, pan = 0, strong = 0.5 }) {
  const c = sound?.ctx;
  if (!c || near < 0.015) return 0;
  const { long, notes } = plan(kind, own, she, strong),
    t0 = c.currentTime + 0.03,
    end = t0 + long + 0.15,
    size = she ? 1.16 : 1,
    throat = c.createOscillator(),
    air = c.createBufferSource(),
    hums = c.createGain(),
    blows = c.createGain(),
    far = c.createBiquadFilter(),
    out = c.createGain(),
    side = c.createStereoPanner?.() ?? c.createGain(),
    shake = c.createOscillator(),
    much = c.createGain();
  throat.type = 'sawtooth';
  air.buffer = sound.noise;
  air.loop = true;
  hums.gain.value = blows.gain.value = 0;
  far.type = 'lowpass';
  far.frequency.value = 1100 + 6500 * min(1, near * 1.6); // the air takes the high part of it first
  if (side.pan) side.pan.value = pan;
  out.gain.value = near * (kind === 'speaks' ? 0.3 + 0.25 * strong : kind === 'wails' ? 0.2 : 0.17);
  shake.frequency.value = 5.2 + own;
  much.gain.value = 0;
  shake.connect(much).connect(throat.detune);
  throat.connect(hums);
  air.connect(blows);
  const mouth = OPEN.map((g, i) => {
    const f = c.createBiquadFilter(),
      v = c.createGain();
    f.type = 'bandpass';
    f.Q.value = [6, 9, 10][i];
    v.gain.value = g * 1.6;
    hums.connect(f);
    blows.connect(f);
    f.connect(v).connect(far);
    return f.frequency;
  });
  far.connect(out).connect(side).connect(sound.out);
  if (sound.verb) {
    // among houses one hears it twice
    const w = c.createGain();
    w.gain.value = 0.12 + 0.35 * (1 - near);
    side.connect(w).connect(sound.verb);
    throat.onended = () => (w.disconnect(), side.disconnect());
  } else throat.onended = () => side.disconnect();
  for (const n of notes) {
    const a = t0 + n.t,
      b = a + n.d,
      B = n.breath ?? 0.04,
      soft = min(0.05, n.d * 0.3);
    throat.frequency.setValueAtTime(n.f, a);
    throat.frequency.linearRampToValueAtTime(n.g, b);
    much.gain.setValueAtTime(1200 * (n.shake ?? 0.006), a);
    for (const [g, k] of [[hums.gain, max(0, 1 - B) * n.loud], [blows.gain, B * n.loud * 2.4]]) {
      g.setValueAtTime(0.0001, a);
      g.linearRampToValueAtTime(k, a + soft);
      g.setValueAtTime(k, b - soft);
      g.linearRampToValueAtTime(0.0001, b);
    } // prettier-ignore
    mouth.forEach((f, i) => {
      f.setTargetAtTime(MOUTH[n.v][i] * size, a, 0.018);
      f.setTargetAtTime(MOUTH[n.w][i] * size, a + n.d * 0.45, n.d * 0.3);
    });
  }
  for (const o of [throat, shake]) (o.start(t0), o.stop(end));
  air.start(t0, Math.random() * 3);
  air.stop(end);
  return long;
}
