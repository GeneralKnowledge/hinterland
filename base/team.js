// A handful who fight as one (sworn.js), where brawl.js lets everybody else fight for themselves. What they strike, and what stops a blow, is as real as with anybody: this only says
// where each of them wants to be, and whom they go for.
//   They come together first, shoulder to shoulder with their shields up, and walk at whoever it is as one line.
//   Once they have met, two of them go for the same one, rather than each for one of their own, and nobody runs after somebody who gives way.
//   Where one of them is down, the nearest stands over him.
//   const t = new Team(people); t.joins(f, mates)      f: an entry of people.fray; mates: whatever those have in common who stand together
const H = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const { min, max, atan2, abs } = Math,
  APART = 0.98, // metres from one to the next
  MEET = 3.1, // from here on they fight
  STRAY = 4.2, // and no further from the others than this
  GUARDS = 6,
  WALL = { shield: true, through: true, tall: true, side: 0, high: 0 }; // as in battlefield.js
export class Team {
  constructor(people) {
    this.people = people;
    this.lead = (f, o, foe) => this.#lead(f, o, foe);
  }
  joins(f, mates) {
    if (f.mates === mates) return;
    f.mates = mates;
    f.lead = this.lead;
  }
  // Those of them who stand, those who are down, and whoever is against them: [[id, f], ...]
  #sides(f, foe) {
    const up = [],
      down = [],
      foes = new Map(),
      { fray } = this.people;
    if (f.foe === 'you') foes.set('you', foe);
    for (const [id, g] of fray)
      if (g.mates === f.mates && H(g, f) < 30) {
        if (g.mode === 'down' || g.flat > 0) down.push([id, g]);
        else if (g.mode === 'fight') up.push([id, g]);
      }
    const ours = new Set(up.concat(down).map(u => u[0]));
    for (const [id, g] of fray)
      if (!ours.has(id) && g.mode === 'fight' && !(g.flat > 0) && ours.has(g.foe)) foes.set(id, g);
    for (const [, g] of up) {
      const q = g.foe === 'you' ? foe : fray.get(g.foe);
      if (q && !ours.has(g.foe) && q.mode !== 'down' && !(q.flat > 0) && (g.foe !== 'you' || f.foe === 'you'))
        foes.set(g.foe, q);
    }
    return { up, down, foes: [...foes] };
  }
  #lead(f, o, foe) {
    if (!foe || f.stun > 0 || f.lands > 0 || f.kneel) return null;
    const { up, down, foes } = this.#sides(f, foe);
    if (up.length < 2 || !foes.length) return null;
    const mid = l =>
        l.reduce((s, [, g]) => ({ x: s.x + g.x / l.length, z: s.z + g.z / l.length }), { x: 0, z: 0 }),
      C = mid(up),
      E = mid(foes),
      d = H(C, E) || 1,
      ux = (E.x - C.x) / d,
      uz = (E.z - C.z) / d,
      side = g => (g.x - C.x) * -uz + (g.z - C.z) * ux,
      goes = (x, z, v, at = E) => {
        f.ward = WALL;
        return { x, z, v: min(v, 0.2 + H(f, { x, z }) * 3), yaw: atan2(f.x - at.x, f.z - at.z) };
      },
      near = foes.reduce((b, q) => (H(f, q[1]) < H(f, b[1]) ? q : b));
    // somebody of theirs lies there, and nobody is with them yet
    for (const [, g] of down) {
      if (H(f, g) > GUARDS || up.some(([, u]) => u !== f && H(u, g) < H(f, g))) continue;
      const q = foes.reduce((b, q) => (H(g, q[1]) < H(g, b[1]) ? q : b)),
        l = H(g, q[1]) || 1;
      f.foe = q[0];
      if (H(f, q[1]) < MEET - 0.5) return null;
      return goes(g.x + ((q[1].x - g.x) / l) * 0.8, g.z + ((q[1].z - g.z) / l) * 0.8, 4, q[1]);
    }
    if (H(f, near[1]) < MEET) {
      // whoever a neighbour has before him already, if that one is within reach too
      let to = near,
        most = -1;
      for (const q of foes) {
        const r = H(f, q[1]);
        if (r > MEET) continue;
        const n = up.filter(([, u]) => u !== f && u.foe === q[0] && H(u, q[1]) < MEET).length,
          w = (n === 1 ? 1.2 : n ? 0.2 : 0.5) + (f.foe === q[0] ? 0.6 : 0) - 0.5 * r;
        if (w > most || most === -1) ((most = w), (to = q));
      }
      if (f.foe !== 'you') f.foe = to[0];
      return null;
    }
    const row = up.slice().sort((a, b) => side(a[1]) - side(b[1]) || a[0] - b[0]),
      place = ([, g]) => {
        const k = (row.findIndex(r => r[1] === g) - (row.length - 1) / 2) * APART;
        return { x: C.x - uz * k, z: C.z + ux * k };
      },
      P = place([0, f]),
      off = max(...up.map(u => H(u[1], place(u)))),
      met = up.some(([, g]) => foes.some(q => H(g, q[1]) < MEET));
    // some are at it already: to them, and no further
    if (met && H(f, C) < STRAY) {
      const q = foes.reduce((b, q) => (H(C, q[1]) < H(C, b[1]) ? q : b));
      if (abs(H(C, q[1])) < STRAY) return goes(q[1].x - ux * 1.5, q[1].z - uz * 1.5, 3.4, q[1]);
    }
    const on = met ? 0 : off < 0.7 ? 1.6 : off < 2 ? 0.5 : 0; // the further they are from being a line, the slower it goes
    return goes(P.x + ux * on, P.z + uz * on, off > 1.5 ? 4 : 1.9 + off);
  }
}
