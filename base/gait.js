// How a figure seen from behind answers the thumb: it turns before it goes, leans into a run, and the look swings slowly round after it.
import { smooth } from './random.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);
export const PACE = [
  {
    walk: 2.1,
    jog: 5.4,
    stride: v => Math.max(0.42, 0.48 + 0.162 * v + 0.26 * smooth(2.4, 4.6, v)),
    runAt: 1.55,
  },
  { walk: 3.6, jog: 7, stride: null, runAt: 1 },
]; // from behind, through its eyes
// st: { yaw, first }; one: the figure; body: the Walker. looked: seconds since the player last moved the look. Returns what to give body.step().
export function gait(dt, want, { st, one, body, looked = 9 }) {
  const P = PACE[+st.first],
    aim = one.aim,
    lame = one.lame ? 0.62 : 1; // a leg that has been hit
  // behind a raised shield, or with a bow drawn, nobody runs
  Object.assign(body, {
    walk: P.walk * (one.slow ? 0.65 : 1) * lame,
    jog: (one.slow ? P.walk : P.jog) * lame,
    stride: P.stride,
  });
  if (one.shove) {
    body.vx += one.shove[0];
    body.vz += one.shove[1];
    one.shove = null;
  }
  // Striking at somebody (fight.js): the body turns to them whatever the thumb says, and takes the step that is missing, unless it is pulled away.
  if (aim) {
    const push = Math.min(1, Math.hypot(want.x, want.z)),
      way = st.yaw + Math.atan2(-want.x, -want.z),
      away = push > 0.4 && Math.cos(way - aim.yaw) < -0.2;
    if (st.first) one.yaw = st.yaw;
    else one.yaw += Math.max(-14 * dt, Math.min(14 * dt, wrap(aim.yaw - one.yaw)));
    const go = aim.go > 0 && (!away || aim.sure),
      off = (go ? aim.yaw : way) - one.yaw,
      k = go ? 1 : push * 0.5;
    if (go) body.walk = aim.go;
    body.grip = 14;
    return { x: -Math.sin(off) * k, z: -Math.cos(off) * k, jog: false, yaw: one.yaw };
  }
  if (st.first) {
    body.grip = 9;
    one.yaw = st.yaw;
    return want;
  }
  const m = Math.min(1, Math.hypot(want.x, want.z)),
    v = Math.hypot(body.vx, body.vz);
  if (m < 0.01) {
    body.grip = 5;
    if (one.minds !== undefined && one.minds !== null)
      one.yaw += Math.max(-5 * dt, Math.min(5 * dt, wrap(one.minds - one.yaw) * (1 - Math.exp(-dt * 10)))); // somebody means harm: they are faced
    return { x: 0, z: 0, jog: false, yaw: one.yaw };
  }
  const to = st.yaw + Math.atan2(-want.x, -want.z),
    off = wrap(to - one.yaw),
    most = (v < 0.6 ? 6 : v < 3 ? 4.2 : 2.7) * dt;
  one.yaw += Math.max(-most, Math.min(most, off * (1 - Math.exp(-dt * 9))));
  body.grip = want.jog ? 2.4 : v > 3 ? 1.8 : 4.5;
  const round = wrap(one.yaw - st.yaw);
  if (looked > 1.4 && want.z < 0.3 && Math.abs(round) < 2.2) st.yaw += Math.sin(round) * 0.42 * m * dt;
  return { x: 0, z: -m * Math.max(0.12, Math.cos(off)), jog: want.jog, yaw: one.yaw };
}
