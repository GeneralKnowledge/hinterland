// What a siege sounds like from where one stands: which of sound.js's noises goes with what enginery.js and stormery.js say is happening, and how loud it still is there.
//   din(sound, ear)    gives (what, at, v) => …;  sound: as sound.js, or null;  ear(): { x, z, yaw } of whoever hears it
//   what: groans (an engine is let go), lets (its sling opens), lands (a stone, v metres a second), struck (somebody, by it), bursts (a pot of pitch), blow (the ram; v 0…1 how far
//     the gate has given), breaks (the gate), pours (oil), knocks (a ladder against the wall), crash (one on the ground)
const LATE = 340; // metres a second: what is far off is seen before it is heard
export function din(sound, ear) {
  const noises = {
    groans: [40, l => sound.grind(1.5, 0.5 * l)],
    lets: [45, (l, p) => (l > 0.3 && sound.whoosh(), sound.knock(l, p))],
    lands: [70, (l, p, v = 10) => sound.thud(l * Math.min(1.2, 0.25 + v / 22))],
    struck: [22, (l, p) => (sound.slap(l, p), sound.knock(0.6 * l, p))],
    bursts: [40, (l, p) => (sound.knock(0.7 * l, p), l > 0.3 && sound.whoosh())],
    blow: [60, (l, p, v = 0) => (sound.thud(l), sound.knock(l * (0.7 + 0.3 * v), p))],
    breaks: [90, (l, p) => (sound.thud(1.2 * l), sound.grind(1.6, l), sound.knock(l, p))],
    pours: [20, l => sound.grind(2.2, 0.35 * l)],
    knocks: [30, (l, p) => sound.knock(l, p)],
    crash: [35, (l, p) => (sound.knock(l, p), sound.thud(0.4 * l))],
  };
  return (what, at, v) => {
    const n = noises[what];
    if (!sound?.ctx || !n || !at) return;
    const e = ear(),
      dx = at.x - e.x,
      dz = at.z - e.z,
      d = Math.hypot(dx, dz),
      loud = 1 / (1 + (d / n[0]) ** 2);
    if (loud < 0.03) return;
    const pan = (0.7 * (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw))) / (d || 1);
    if (d < 25) n[1](loud, pan, v);
    else setTimeout(() => n[1](loud, pan, v), (d / LATE) * 1000);
  };
}
