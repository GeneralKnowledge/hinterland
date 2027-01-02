// Hunting together by wearing out: the long part, before anybody is near enough to go in (that is pack.js). For wolves, for people, for whoever runs.
//
//   relay(pack, prey)      what each of a pack should do now: [{ x, z, v }], where to run and how fast it would like to. Each has a `breath` (breath.js).
//   course(o)              a whole chase known beforehand, for a hunt that is told and not lived through: the same every time for the same seed.
import { hash } from './random.js';
import { fresh, run, tired, RUNNERS } from './breath.js';

// One runs at it and the others lope along, and cut the corner wherever it turns. When the one in front is out of breath another takes its place, so
// that the prey has no rest and they do. prey: { x, z, yaw, v }. keep: { front }, what has to be remembered between two calls.
export function relay(pack, prey, keep = pack) {
  if (!pack.includes(keep.front) || keep.front.breath.wind < 0.12)
    keep.front = pack.reduce((a, w) => (w.breath.wind > a.breath.wind ? w : a));
  const s = Math.sin(prey.yaw),
    c = Math.cos(prey.yaw);
  return pack.map((w, i) => {
    const K = RUNNERS[w.breath.kind],
      d = Math.hypot(prey.x - w.x, prey.z - w.z),
      lead = w === keep.front,
      on = lead ? 0.3 : Math.min(5, d / 8), // where it will be by then
      side = lead ? 0 : (i % 2 ? 1 : -1) * Math.min(9, d * 0.25);
    return {
      x: prey.x - s * prey.v * on + c * side,
      z: prey.z - c * prey.v * on - s * side,
      v: lead && (K.sprints || d < 12) ? K.top : K.steady,
    };
  });
}

// from: { x, z } where the deer stands; hunters: [{ x, z }] where they set out; kind: who they are; way: the yaw it goes off in; warm, snow: as in breath.js;
// ok(x, z): whether one can run there. Comes back with { secs, end: { x, z }, spent, deer(t), runner(i, t) }, the last two giving { x, z, yaw, v, tired }.
// spent: whether they had it in the end. A chase that takes longer than `most` seconds is given up.
export function course({
  from,
  hunters,
  seed = 1,
  kind = 'person',
  way = 0,
  warm = 0.5,
  snow = 0,
  stout = 1,
  most = kind === 'wolf' ? 90 : 420,
  ok = () => true,
}) {
  const DT = 0.25,
    luck = q => hash(Math.floor(seed * 977) % 100003, q, 2203),
    deer = { x: from.x, z: from.z, yaw: way, v: 0, breath: fresh('deer', { stout }) },
    pack = hunters.map((h, i) => ({
      x: h.x,
      z: h.z,
      yaw: way,
      v: 0,
      breath: fresh(kind, { stout: 0.9 + 0.2 * luck(i) }),
    })),
    all = [deer, ...pack],
    film = all.map(() => []),
    keep = {},
    air = { warm, snow },
    // it turns now and then, and away from what it cannot cross
    go = (b, to, v) => {
      let a = to;
      for (let k = 0; k < 8 && !ok(b.x - Math.sin(a) * 7, b.z - Math.cos(a) * 7); k++)
        a = to + (k % 2 ? 1 : -1) * 0.4 * (1 + (k >> 1));
      const off = a - b.yaw - 6.2831853 * Math.round((a - b.yaw) / 6.2831853);
      b.yaw += off * 0.5;
      b.v += (run(b.breath, DT, v, air) - b.v) * 0.6;
      b.x -= Math.sin(b.yaw) * b.v * DT;
      b.z -= Math.cos(b.yaw) * b.v * DT;
    };
  let t = 0,
    flees = true,
    spent = false,
    runs = 0,
    seek = 0; // seconds until they have found the trail again: that is where most of these hunts are lost
  for (let n = 0; t <= most; t += DT, n++) {
    all.forEach((b, i) => film[i].push([b.x, b.z, b.yaw, b.v, tired(b.breath)]));
    const near = pack.reduce((a, w) =>
        Math.hypot(w.x - deer.x, w.z - deer.z) < Math.hypot(a.x - deer.x, a.z - deer.z) ? w : a,
      ),
      d = Math.hypot(near.x - deer.x, near.z - deer.z),
      worn = tired(deer.breath);
    if ((deer.breath.down && d < 5) || d < 1.6) {
      spent = true;
      break;
    }
    if (flees && d > 92 - 50 * worn) {
      flees = false;
      // now and then they do not find it at all, seldom one that is dragging its feet, or in snow
      if (kind === 'person' && luck(120 + runs) < 0.36 * (1 - worn) * (1 - snow)) break;
      seek = 3 + (kind === 'person' ? 34 : 16) * luck(60 + ++runs) ** 2 * (1 - 0.6 * worn) * (1 - 0.6 * snow);
    } else if (!flees && d < 30 - 18 * worn) flees = true;
    const turn = 0.9 * (luck(40 + Math.floor(t / 11)) - 0.5) + 0.5 * Math.sin(t / 17 + 6.28 * luck(39));
    go(
      deer,
      d < 45 ? Math.atan2(near.x - deer.x, near.z - deer.z) + turn : way + 2 * turn,
      flees ? RUNNERS.deer.top : 0,
    );
    const plan = relay(pack, deer, keep);
    if (!flees) seek -= DT;
    pack.forEach((w, i) =>
      go(w, Math.atan2(w.x - plan[i].x, w.z - plan[i].z), !flees && seek > 0 ? 1.4 : plan[i].v),
    );
  }
  const at = (l, s) => {
    const k = Math.max(0, Math.min(l.length - 1, s / DT)),
      i = Math.min(l.length - 1, Math.floor(k)),
      [a, b] = [l[i], l[Math.min(l.length - 1, i + 1)]],
      f = k - i,
      turn = b[2] - a[2];
    return {
      x: a[0] + (b[0] - a[0]) * f,
      z: a[1] + (b[1] - a[1]) * f,
      yaw: a[2] + turn * f,
      v: a[3] + (b[3] - a[3]) * f,
      tired: a[4],
    };
  };
  return {
    secs: (film[0].length - 1) * DT,
    end: { x: deer.x, z: deer.z },
    spent,
    deer: s => at(film[0], s),
    runner: (i, s) => at(film[i + 1], s),
  };
}
