// What animals do with themselves, as a few key poses over whatever fourlegs.js makes of them.
export const none = () => ({ x: 0, z: 0, chest: 0, rump: 0, roll: 0, wag: 0, arch: 0, hips: 0, front: 0, low: 0, neck: 0, nape: 0, head: 0, tilt: 0, look: 0, jaw: 0, ears: 0, back: 0, tail: 0, sweep: 0, feet: [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]] }); // prettier-ignore
const rest = { pose: none(), still: false, held: false };
export function doing() {
  return rest;
}
