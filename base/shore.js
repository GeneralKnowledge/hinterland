// Where an animal can get at water from dry land: the nearest edge that is not too steep, and places side by side along it.
//   shore(x, z, r, { wet(x, z): how deep the water is there, less than 0 on dry land; h(x, z) }, n)
// gives up to n of { x, z, yaw: looking at the water, water: how high it stands }, the middle one first, or null if there is none within r.
export function shore(x, z, r, land, n = 1, apart = 1.6) {
  return find(x, z, r, land, n, apart, 0.75) ?? find(x, z, r, land, n, apart, 1.6); // where it is flat, if it is anywhere
}
function find(x, z, r, { wet, h }, n, apart, steep) {
  const { sin, cos, abs, max } = Math;
  if (wet(x, z) > 0) return null;
  // along (dx, dz) from (x, z), dry at a and wet at b
  const edge = (x, z, dx, dz, a, b) => {
    for (let i = 0; i < 7; i++) {
      const m = (a + b) / 2;
      if (wet(x + dx * m, z + dz * m) > 0) b = m;
      else a = m;
    }
    return a;
  };
  for (let d = 9; d <= r; d += 9)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.2832 + d,
        dx = sin(a),
        dz = cos(a);
      if (!(wet(x + dx * d, z + dz * d) > 0.05)) continue;
      const e = edge(x, z, dx, dz, d - 9, d),
        X = x + dx * e,
        Z = z + dz * e;
      if (abs(h(X, Z) - h(X - dx * 2.5, Z - dz * 2.5)) > steep) continue; // a bank to fall down
      // square to the edge: where is it wettest?
      let gx = 0,
        gz = 0;
      for (let k = 0; k < 12; k++) {
        const q = (k / 12) * 6.2832;
        if (wet(X + 1.5 * sin(q), Z + 1.5 * cos(q)) > 0) [gx, gz] = [gx + sin(q), gz + cos(q)];
      }
      const l = Math.hypot(gx, gz) || 1;
      if (gx || gz) [gx, gz] = [gx / l, gz / l];
      else [gx, gz] = [dx, dz];
      const list = [];
      for (let k = 0; list.length < n && k < n * 2 + 4; k++) {
        const s = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * apart,
          px = X + gz * s - gx * 5,
          pz = Z - gx * s - gz * 5;
        if (wet(px, pz) > 0 || !(wet(px + gx * 10, pz + gz * 10) > 0)) continue;
        const f = edge(px, pz, gx, gz, 0, 10) - 0.25;
        const qx = px + gx * (f + 1),
          qz = pz + gz * (f + 1);
        list.push({
          x: px + gx * f,
          z: pz + gz * f,
          yaw: Math.atan2(-gx, -gz),
          water: h(qx, qz) + max(0, wet(qx, qz)),
        });
      }
      if (list.length) return list;
    }
  return null;
}
