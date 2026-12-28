// Where the sun and the moon stand at a time in days, and how much of the moon is lit. The sky draws by it (sky.js), and whoever keeps to the
// moon lives by it, also where there is no picture. The sun rises over +x and sets, exactly, over -x; two thirds of the day is light.
const TILT = 0.38;
export function heavens(time) {
  const f = time - Math.floor(time),
    a = f < 0.64 ? (f / 0.64) * Math.PI : Math.PI + ((f - 0.64) / 0.36) * Math.PI,
    b = a + Math.PI + 0.35 - (time * Math.PI) / 4, // later every night, and from full to new and back in eight days
    sun = [Math.cos(a), Math.sin(a) * Math.cos(TILT), Math.sin(a) * Math.sin(TILT)],
    moon = [Math.cos(b), Math.sin(b) * Math.cos(0.6), -Math.sin(b) * Math.sin(0.6)],
    dot = sun[0] * moon[0] + sun[1] * moon[1] + sun[2] * moon[2];
  return { sun, moon, bright: 0.06 + 0.94 * Math.pow(0.5 - 0.5 * dot, 1.5) };
}

// ---- when one of them goes dark. Nothing here is luck: which new moon covers the sun, and which full moon turns red, comes round again after ROUND moons,
// so whoever writes down the days can work out the next. A seed only says where in the round a world begins. In a round there is one eclipse of the sun
// that covers all of it and two that do not, and as many of the moon less one. The same everywhere: it takes no place.
export const MOON = 8, // days from one full moon to the next; it is full on day 0, and new on day 4
  ROUND = 23; // moons
const STEP = 9, // from one moon to the next, on a round of 23
  SUN = { 0: 1, 1: 0.55, 22: 0.55 }, // how much of it is covered
  RED = { 11: 1, 12: 0.5 },
  NOON = 0.4456, // when the new moon stands where the sun does (heavens)
  NIGHT = 0.8;
const mod = (a, n) => ((a % n) + n) % n,
  near = (d, full, end) => {
    const k = Math.min(1, Math.max(0, (end - Math.abs(d)) / (end - full)));
    return k * k * (3 - 2 * k);
  };
export function eclipses(seed) {
  const shift = Math.floor(((Math.imul(Math.floor(seed) + 1, 2654435761) >>> 0) / 2 ** 32) * ROUND);
  // What happens on a day: { of: 'sun' or 'moon', full: 0..1 }, or null.
  const on = day => {
    const m = mod(day, MOON);
    if (m && m !== MOON / 2) return null;
    const full = (m ? SUN : RED)[mod(STEP * Math.floor(day / MOON) + shift, ROUND)];
    return full ? { of: m ? 'sun' : 'moon', full } : null;
  };
  // How dark it is at a time in days: { sun, moon }, 0 to 1.
  const at = time => {
    const o = on(Math.floor(time)),
      f = mod(time, 1);
    return {
      sun: o?.of === 'sun' ? o.full * near(f - NOON, 0.012, 0.04) : 0,
      moon: o?.of === 'moon' ? o.full * near(f - NIGHT, 0.02, 0.055) : 0,
    };
  };
  return { on, at };
}
