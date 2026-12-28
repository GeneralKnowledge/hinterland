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
