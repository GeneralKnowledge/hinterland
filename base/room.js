// No animal stands or lies inside another. Each is taken for a sausage lying along it, from its rump to its nose, and two
// that have got into one another are eased apart, a little for every picture. Bodies.draw asks, so it holds for every
// animal somebody sees, whoever moves it. Those that somebody holds, rides or drives are left where they are, and the
// other one gives way. Chases, leaps and fights are left alone: it is animals at rest and walking that must not merge.
const CROC = { rear: 1.9, front: 1.2, r: 0.25 };
// tall: how high its kind stands. Metres from its middle to where the sausage ends, and how thick it is.
const beast = tall => ({ rear: 0.42 * tall, front: 0.7 * tall, r: 0.2 * tall });

export function room(list, talls, far) {
  const l = [];
  for (const o of list) {
    if (o.on || o.riding || o.fall > 0 || o.climb || o.tip > 0.2 || o.hop > 0.05) continue;
    const tall = talls(o.kind),
      K = o.kind === 'crocodile' ? CROC : tall && beast(tall);
    if (!K || far(o)) continue;
    const s = o.size ?? 1,
      dx = -Math.sin(o.yaw),
      dz = -Math.cos(o.yaw);
    l.push({ o, dx, dz, rear: K.rear * s, front: K.front * s, r: K.r * s, reach: (K.front + K.rear) * s, fixed: !!(o.held || o.work || o.ridden) }); // prettier-ignore
  }
  for (let i = 0; i < l.length; i++)
    for (let j = i + 1; j < l.length; j++) {
      const a = l[i],
        b = l[j],
        far = a.reach + b.reach;
      if ((a.fixed && b.fixed) || Math.abs(a.o.x - b.o.x) > far || Math.abs(a.o.z - b.o.z) > far) continue;
      if (a.o.v > 2.5 || b.o.v > 2.5 || a.o.lunge > 0 || b.o.lunge > 0 || a.o.act?.touch || b.o.act?.touch) continue;
      if (Math.abs((a.o.y ?? 0) - (b.o.y ?? 0)) > (a.r + b.r) * 3) continue; // one on a ledge above the other
      let [x, z, d] = between(a, b);
      const over = a.r + b.r - d;
      if (over <= 0) continue;
      if (d < 0.01) {
        x = -a.dz; // right on top of one another: out to the side
        z = a.dx;
      } else {
        x /= d;
        z /= d;
      }
      const step = Math.min(over, 0.03 + over * 0.12),
        // the bigger gives way less
        A = a.fixed ? 0 : b.fixed ? 1 : b.r / (a.r + b.r);
      a.o.x -= x * step * A;
      a.o.z -= z * step * A;
      if (!b.fixed) {
        b.o.x += x * step * (1 - A);
        b.o.z += z * step * (1 - A);
      }
    }
}

// From the nearest point of a's line to the nearest point of b's, and how far that is.
export function between(a, b) {
  const ax = a.o.x - a.dx * a.rear,
    az = a.o.z - a.dz * a.rear,
    bx = b.o.x - b.dx * b.rear,
    bz = b.o.z - b.dz * b.rear,
    ux = a.dx * (a.rear + a.front),
    uz = a.dz * (a.rear + a.front),
    vx = b.dx * (b.rear + b.front),
    vz = b.dz * (b.rear + b.front),
    rx = ax - bx,
    rz = az - bz,
    uu = ux * ux + uz * uz,
    vv = vx * vx + vz * vz,
    uv = ux * vx + uz * vz,
    ur = ux * rx + uz * rz,
    vr = vx * rx + vz * rz,
    clip = n => Math.max(0, Math.min(1, n)),
    n = uu * vv - uv * uv;
  let s = n > 1e-6 ? clip((uv * vr - ur * vv) / n) : 0.5,
    t = (uv * s + vr) / vv;
  if (t < 0 || t > 1) {
    t = clip(t);
    s = clip((uv * t - ur) / uu);
  }
  const x = bx + vx * t - ax - ux * s,
    z = bz + vz * t - az - uz * s;
  return [x, z, Math.hypot(x, z)];
}
