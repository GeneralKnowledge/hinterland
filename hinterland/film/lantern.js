// The house with the red lantern of an evening (js/street/bawdy.js), for stills: node hinterland/tools/film.mjs lantern look=1 raw=1. Found in the plan of
// the first evening on which it is open and somebody goes in, as in street.js.
import { shot, when } from './street.js';

const red = S => S.bawdy.house && S.bawdy.s.in.length > 0,
  calls = (w, p, S) => red(S) && !!w[5]?.calls && S.age(p) >= 20,
  before = (out, side) => S => S.front(S.bawdy.house, out, side),
  // the moment in which the first guest has stopped to talk
  talk = k => S => {
    if (!red(S)) return null;
    const [id] = S.bawdy.s.in[0],
      w = S.s.way[id].find(w => w[4] === 'idle-listening');
    return [id, w[1] + k / S.set.secs];
  };
export const shots = [
  ['house', S => (red(S) ? [null, 0.802] : null), { stand: before(0, 0), faces: 'red', cam: [{ at: [2.6, 1.9, 6.4], look: [0.2, 1.5, 0], fov: 50 }] }], // prettier-ignore
  ['call', when(calls, { stay: 20 }), { cam: [{ at: [1.0, 1.55, -2.6], look: [0, 1.1, 0], fov: 46 }] }], // prettier-ignore
  ['guest', talk(4), { cam: [{ at: [2.9, 1.6, -0.9], look: [0, 1.2, -0.6], fov: 48 }] }],
].map(([name, who, more]) => shot(name, who, more));
export const cut = { frames: shots.map(s => s.name) };
