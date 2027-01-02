import { sample, out, treads, today, clock } from '../hinterland/js/map.js';
import { sites } from '../hinterland/js/steading.js';
import { inns } from '../hinterland/js/crossings.js';
import { yards } from '../hinterland/js/schoolplots.js';
import { now } from '../hinterland/js/beavers/pond.js';
import { far } from '../base/lanes.js';
self.postMessage({ up: performance.now() });
self.onmessage = ({ data: m }) => {
  if (m.state) { const s = m.state; sites.push(...s.sites); inns.push(...s.inns); yards.push(...s.yards); Object.assign(now, s.now); today.day = s.day; if (s.treads) treads.load(s.treads); return self.postMessage({ id: m.id }); }
  const t0 = performance.now(), { s, z0, z1, x0, x1, T, skip } = m, w = x1 - x0, H = new Float32Array(w * (z1 - z0)), R = new Float32Array(2 * H.length);
  far.on = far.eye = s >= 32; let k = 0;
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++, k++) { if (skip && 2*x >= skip[0] && 2*x < skip[1] && 2*z >= skip[2] && 2*z < skip[3]) continue; H[k] = sample(x * s, z * s, T); R[2*k] = out.rock; R[2*k+1] = out.hue; }
  far.on = far.eye = false;
  self.postMessage({ id: m.id, H, R, ms: performance.now() - t0 }, [H.buffer, R.buffer]);
};
