// Who goes where when a cart is on the road. w: { x, z, yaw } where the party is and which way it goes; out: how far beside the middle of the road
// it keeps; up(x, z): the ground. The cart itself is drawn by homes.js, and the donkey by farmyard.js in a game that has one (`update(…, team)`).
const at = (w, back, out, up) => {
  const fx = -Math.sin(w.yaw),
    fz = -Math.cos(w.yaw),
    x = w.x - fx * back - fz * out,
    z = w.z - fz * back + fx * out;
  return { x, z, y: up(x, z), yaw: w.yaw };
};
export const LEADS = 0.72, // how far beside the donkey its driver walks
  LONG = 1.7; // how much further back everybody else is
// Drawn by hand, or with a donkey between the shafts. camp: { x, z } where it stands for the night, the donkey untied and grazing.
export function cartAt(id, w, out, up, { donkey = false, camp = null } = {}) {
  const c = camp
    ? { x: camp.x, z: camp.z, y: up(camp.x, camp.z), yaw: w.yaw }
    : at(w, donkey ? 2.75 : 1.7, out, up);
  c.id = id;
  if (donkey)
    c.beast = camp
      ? { id, ...at({ ...c, yaw: w.yaw + 0.9 }, -2.6, 1.2, up), gear: null, rest: true }
      : { id, ...at(w, 1.1, out, up), gear: 'collar' };
  return c;
}
// Its driver steps aside from `o` by dx, dz and turns: so does the cart, and the donkey.
export function lead(rig, o, dx, dz, turn, up) {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  for (const q of [rig, rig.beast]) {
    if (!q) continue;
    const a = q.x - o.x,
      b = q.z - o.z;
    q.x = o.x + dx + a * c + b * s;
    q.z = o.z + dz - a * s + b * c;
    q.y = up(q.x, q.z);
    q.yaw += turn;
  }
}
