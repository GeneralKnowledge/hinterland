// Claws on rock, somewhere in the dark: n quick ticks, each its own. loud 0..1, pan -1..1, gap: seconds between them. sound: base/sound.js.
export function scuttle(sound, loud, pan = 0, n = 6, gap = 0.075) {
  const c = sound.ctx;
  if (!c || loud < 0.02) return;
  let t = c.currentTime + 0.01;
  for (let i = 0; i < n; i++) {
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      p = c.createStereoPanner(),
      v = loud * (0.35 + 0.65 * Math.random()) * (1 - (0.5 * i) / n);
    s.buffer = sound.noise;
    f.type = 'bandpass';
    f.Q.value = 3.5;
    f.frequency.value = 1500 + 1700 * Math.random();
    p.pan.value = pan;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.7 * v, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0006, t + 0.035);
    s.connect(f).connect(g).connect(p);
    p.connect(sound.out);
    p.connect(sound.verb);
    s.start(t, Math.random() * 5);
    s.stop(t + 0.05);
    t += gap * (0.7 + 0.8 * Math.random());
  }
}
