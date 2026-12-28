// How animals keep together and take fright: a few rules for all of them, with numbers for each kind (TEMPER). No drawing in it, and no kind of
// animal by name. Used by beasts.js, birds.js and small.js.
//
// What is known of the real ones, and what became of it here:
//   Starlings mind the six or seven nearest, however far off those are (Ballerini and others 2008, arxiv.org/abs/0709.1916): so do all here (NEAR).
//   Hinds live in small lasting groups of mothers and daughters, about five to seven on Rum, with the calves; stags keep to themselves or to other
//   stags until the autumn, when one of them holds a group of hinds and roars. Small groups are more nervous than large ones. Whoever sees
//   something first barks, and then all look (wildlifeonline.me.uk, red deer).
//   Wolves mostly fail. They take the young, the old and the weak, four do better than fewer and more than that hardly better, and they hold back
//   from antlers and hooves (nps.gov/yell, limits to wolf hunting ability).
//   Rabbits live some five to a dozen to a warren, come out at dusk and stay out until morning (wildlifeonline.me.uk, European rabbit).
export const NEAR = 7;
export const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);
// room: how near one likes another to be, in metres; hold: from where on it would rather be nearer; sees: how far off a walker is noticed;
// flees: how near one may come; quick: seconds until a neighbour's fright is one's own.
export const TEMPER = {
  deer: { room: 2.1, hold: 9, sees: 46, flees: 15, quick: 0.5 },
  rabbit: { room: 0.7, hold: 12, sees: 26, flees: 13, quick: 0.25 },
  small: { room: 0.16, hold: 0.7, sees: 5, flees: 2.6, quick: 0.12 }, // small fish: minnows, roach
};

// What its nearest neighbours do to one of them: { x, z } where it is drawn to or pushed, in metres; { vx, vz } how they move; near: how far the
// nearest is. list: all of its company, itself too.
const L = [];
export function among(list, b, { room, hold }, most = NEAR) {
  L.length = 0;
  for (const o of list)
    if (o !== b && !o.fall) {
      const d = (o.x - b.x) ** 2 + (o.z - b.z) ** 2;
      let i = L.length;
      if (i === most && d >= L[i - 1].d) continue;
      if (i === most) i--;
      while (i > 0 && L[i - 1].d > d) {
        L[i] = L[i - 1];
        i--;
      }
      L[i] = { d, o };
    }
  const r = { x: 0, z: 0, vx: 0, vz: 0, n: L.length, near: L.length ? Math.sqrt(L[0].d) : 1e9 };
  if (!L.length) return r;
  let cx = 0,
    cz = 0;
  for (const { d, o } of L) {
    cx += o.x / L.length;
    cz += o.z / L.length;
    r.vx -= (Math.sin(o.yaw) * o.v) / L.length;
    r.vz -= (Math.cos(o.yaw) * o.v) / L.length;
    const q = Math.sqrt(d) || 0.01;
    if (q < room) {
      const w = (room - q) / q;
      r.x += (b.x - o.x) * w;
      r.z += (b.z - o.z) * w;
    }
  }
  const q = Math.hypot(cx - b.x, cz - b.z);
  if (q > hold) {
    const w = (q - hold) / q;
    r.x += (cx - b.x) * w;
    r.z += (cz - b.z) * w;
  }
  return r;
}
// Fright goes through a group. Each has `fear`: 0 at ease, 1 something is there, 2 away. how: 'speed' of whoever comes, metres a second.
// Returns whoever was the first to notice, just now, or null. A head that is down (low) sees less; few are more nervous than many.
export function fright(list, threats, { sees, flees, quick }, dt, keen = 1) {
  const nerves = keen * (0.85 + 0.45 / Math.sqrt(list.length));
  let first = null,
    worst = 0;
  for (const b of list) worst = Math.max(worst, b.fear ?? 0);
  for (const b of list) {
    b.fear ??= 0;
    let near = 1e9;
    for (const t of threats) {
      const d = Math.hypot(b.x - t.x, b.z - t.z) / (t.speed > 3 ? 1.35 : t.speed > 0.5 ? 1 : 0.45);
      if (d < near) {
        near = d;
        b.from = t;
      }
    }
    const was = b.fear;
    if (near < flees * nerves) b.fear = 2;
    else if (!b.fear && near < sees * nerves * (b.low > 0.6 ? 0.8 : 1) && Math.random() < dt * 2.5)
      b.fear = 1;
    // it takes a moment to go from one to the next
    if (b.fear < worst) {
      b.heard = (b.heard ?? quick * (0.3 + 1.4 * Math.random())) - dt;
      if (b.heard < 0) b.fear = worst;
    }
    if (b.fear > was) {
      b.heard = null;
      if (worst < b.fear && !first) first = b;
    }
    b.close = near;
  }
  return first;
}
export const calm = list => {
  for (const b of list) {
    b.fear = 0;
    b.heard = null;
  }
};
