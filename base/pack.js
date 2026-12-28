// How a pack hunts. They spread out all round whoever they are after, get ahead of them when they run, circle, and one or two at a time go in, leap
// and are away again before anything can be done about it. Used for people who live like animals (people.js) and for whoever runs with the player.
//
//   const bites = hunt(pack, prey, dt, { ring, run, most, turn });
//
// pack: [{ x, z, yaw, ... }], moved in place. What it needs to remember is kept on each: `next` seconds until they go in, `rush`, `wind` while a leap is in the
// air, `away` while they spring back. prey: { x, z, vx, vz }. Comes back with those whose leap has just arrived.
const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  LEAP = 0.42; // seconds from the ground to the throat

export function hunt(
  pack,
  prey,
  dt,
  { ring = 4.4, run = 8.2, most = pack.length > 3 ? 2 : 1, chance = Math.random } = {},
) {
  const n = pack.length,
    bites = [];
  if (!n) return bites;
  const ax = prey.x + (prey.vx ?? 0) * 0.75,
    az = prey.z + (prey.vz ?? 0) * 0.75, // where the prey is about to be: that is what they close round
    by = pack.map(m => ({ m, a: Math.atan2(m.x - ax, m.z - az) })).sort((p, q) => p.a - q.a);
  // Evenly round it, each going to the place that is least out of the way, and the whole ring turning slowly.
  let s = 0,
    c = 0;
  by.forEach(({ a }, i) => {
    s += Math.sin(a - (i / n) * 6.2831853);
    c += Math.cos(a - (i / n) * 6.2831853);
  });
  const turn = Math.atan2(s, c) + 0.35;
  let going = pack.filter(m => m.rush).length;
  by.forEach(({ m }, i) => {
    const d = Math.hypot(prey.x - m.x, prey.z - m.z) || 1e-3,
      to = Math.atan2(m.x - prey.x, m.z - prey.z); // the yaw that looks at the prey
    m.next ??= 0.8 + 1.8 * chance();
    let tx, tz, v;
    if (m.wind > 0) {
      m.wind -= dt;
      [tx, tz] = [prey.x, prey.z];
      v = d > 1 ? 6.5 : 0;
      if (m.wind <= 0) {
        m.wind = 0;
        m.rush = false;
        m.away = 0.55;
        m.next = 2.4 + 2.6 * chance();
        if (d < 2.1) bites.push(m);
      }
    } else if (m.away > 0) {
      m.away -= dt;
      // back, and still running along with whoever runs
      const bx = ((m.x - prey.x) / d) * 4.5 + (prey.vx ?? 0),
        bz = ((m.z - prey.z) / d) * 4.5 + (prey.vz ?? 0);
      [tx, tz] = [m.x + bx, m.z + bz];
      v = Math.min(run, Math.hypot(bx, bz));
    } else if (m.rush) {
      [tx, tz] = [prey.x, prey.z];
      v = run;
      if (d < 2.9) m.wind = LEAP;
    } else {
      const a = turn + (i / n) * 6.2831853;
      tx = ax + Math.sin(a) * ring;
      tz = az + Math.cos(a) * ring;
      const off = Math.hypot(tx - m.x, tz - m.z);
      v = off > 2.2 ? run : Math.min(run, Math.max(1.7, Math.hypot(prey.vx ?? 0, prey.vz ?? 0) + 1.5 * off)); // prettier-ignore
      // somebody who runs is headed off first: only those in front of them turn and go in
      const flees = Math.hypot(prey.vx ?? 0, prey.vz ?? 0) > 3,
        ahead = (m.x - prey.x) * (prey.vx ?? 0) + (m.z - prey.z) * (prey.vz ?? 0) > 0;
      if (d < ring + 3 && (m.next -= dt) < 0 && going < most && (!flees || ahead)) {
        m.rush = true;
        going++;
      }
    }
    let dx = tx - m.x,
      dz = tz - m.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    for (const o of pack) {
      const ex = m.x - o.x,
        ez = m.z - o.z,
        e = Math.hypot(ex, ez);
      if (o !== m && e < 1.3 && e > 0.01) {
        dx += (ex / e) * 0.7;
        dz += (ez / e) * 0.7;
      }
    }
    const go = Math.min(v * dt, l);
    m.x += dx * go;
    m.z += dz * go;
    m.yaw = v > 3 && !m.away && !m.wind ? Math.atan2(-dx, -dz) : to;
    m.v = v;
  });
  return bites;
}
// Following somebody: loosely behind and to both sides, each at their own distance.
export function follow(pack, lead, dt, run = 8.6) {
  const v = Math.hypot(lead.vx ?? 0, lead.vz ?? 0),
    f = [-Math.sin(lead.yaw), -Math.cos(lead.yaw)];
  pack.forEach((m, i) => {
    const side = (i % 2 ? 1 : -1) * (1.7 + 1.1 * (i >> 1)),
      back = 1.2 + 1.3 * (i >> 1) + 0.4 * (i % 2),
      tx = lead.x - f[0] * back - f[1] * side,
      tz = lead.z - f[1] * back + f[0] * side,
      dx = tx - m.x,
      dz = tz - m.z,
      l = Math.hypot(dx, dz);
    m.rush = false;
    m.wind = m.away = 0;
    if (l < (m.v ? 0.4 : 1.4)) return void (m.v = 0);
    m.v = Math.min(run, Math.max(v * 0.9, l * 1.8, 1.2));
    const go = Math.min(m.v * dt, l);
    m.x += (dx / l) * go;
    m.z += (dz / l) * go;
    m.yaw += wrap(Math.atan2(-dx, -dz) - m.yaw) * Math.min(1, dt * 9);
  });
}
