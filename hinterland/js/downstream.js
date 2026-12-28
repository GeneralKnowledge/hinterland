// The middle of a brook, from beside it. brook() only takes one step towards it, and gives the same object each time.
import { brook } from 'weald/js/shire.js';

export function middle(x, z) {
  let b = brook(x, z);
  for (let i = 0; i < 4 && b.d < 1e9; i++) b = brook(b.x, b.z);
  return { ...b };
}
// Which way a brook runs at a place in it: first the line it takes, and then the lower end of that.
export function downstream(x, z) {
  const to = (a, r) => brook(x + Math.sin(a) * r, z + Math.cos(a) * r),
    slope = q => q.even ?? q.level; // even: without the steps, as a pool is level
  let yaw = 0,
    best = 1e9;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI,
      off = to(a, 4).d + to(a, -4).d;
    if (off < best) {
      best = off;
      yaw = a;
    }
  }
  return slope(to(yaw, 4)) > slope(to(yaw, -4)) ? yaw + Math.PI : yaw;
}
