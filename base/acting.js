// Whole-body movements from a few key poses (acts.js). A key says where the hips, hands and feet are at one moment and nothing else; this works out the rest,
// at any moment, as a pure sum of the time: everything goes on through its keys without stopping at them, a fall comes faster and faster and jolts, feet stay
// where they are planted or take a step, arms nobody mentions hang and trail, knees and elbows bend the way they can, and nothing goes into the ground.
//
//   pose(name, t, a, how)   the pose itself, in the form moves.js has them
//   Player                  one body going into such a movement, from one to the next and out again (used by Mover in moves.js)
//   Actor                   somebody who is moved over the ground by it: pushed, falling, lying there, being trodden on
//   Scene                   two at once, the hands of one really on the other
//   medleys                 wounded, cheering and so on, everybody in their own way: `mixes: { kind, sore, weak, ... }` or `act: 'cheers'`; see medley.js
//   pushed(...)             which movement it is when somebody is pushed from anywhere
// To ask for one: `plays: { name, t }` on somebody in the crowd's list (an Actor fills it in), or `act: 'rides'` for what goes round and round.
import { PART, JOINT, OFF, turned } from './moves.js';
import { ACTS, SCENES } from './acts.js';
import { Medley } from './medley.js';
import { MEDLEYS } from './medleys.js';
import { add, sub, dot, cross, mix, unit, bones } from './grips.js';
import { hash } from './random.js';
import { sprawl, turnOver } from './vary.js';

const { hypot, min, max, abs, sin, cos, exp, sqrt, atan2, PI } = Math,
  smooth = u => ((u = max(0, min(1, u))), u * u * (3 - 2 * u)),
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  SOLE = 0.085, // from the ankle down to the ground
  BALL = 0.13, // from the ankle forwards to the ball of the foot
  UP = [0, 1, 0],
  DOWN = [0, -1, 0],
  // [to the right, up, forwards] as a body has it, which faces -z
  own = v => [v[0], v[1], -v[2]];

// ---- turns, as [x, y, z, w]
const times = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] + a[1] * b[3] + a[2] * b[0] - a[0] * b[2],
    a[3] * b[2] + a[2] * b[3] + a[0] * b[1] - a[1] * b[0],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ],
  about = ([x, y, z], a) => ((a /= 2), [x * sin(a), y * sin(a), z * sin(a), cos(a)]),
  rot = (q, v) => {
    const t = cross(q, v).map(e => 2 * e),
      c = cross(q, t);
    return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]];
  },
  one = q => ((q = [...q]), q.map(v => v / (hypot(...q) || 1))),
  // the shortest turn from one direction to another
  from = (a, b) => {
    const w = 1 + dot(a, b);
    return w < 1e-5 ? [1, 0, 0, 0] : one([...cross(a, b), w]);
  },
  // bowed forwards, leaning to the right, turned to the right; degrees
  bent = ([bow, lean, turn]) => times(times(about(UP, (-turn * PI) / 180), about([0, 0, 1], (-lean * PI) / 180)), about([1, 0, 0], (-bow * PI) / 180)), // prettier-ignore
  // a bone that goes along `way`, its own right hand towards x
  bone = (way, x) => {
    const Y = unit(way.map(v => -v)),
      X = unit(add(x, Y, -dot(x, Y)));
    return turned(X, Y, cross(X, Y));
  };

export { times, rot, from, bent };

// ---- keys to tracks: one for each thing that is named, with how fast it goes through every key
const TURNS = { hips: 1, turn: 1, bend: 1, head: 1, shaft: 1, elbowL: 1, elbowR: 1, kneeL: 1, kneeR: 1 },
  LIMBS = ['handL', 'handR', 'footL', 'footR'],
  MADE = 12, // so many different people there are for a movement that is mixed anew for everybody (`own`)
  own1 = (name, who) =>
    who === undefined || !ACTS[name].own ? name : name + '~' + ((hash(who, 11, 5613) * MADE) | 0);
function track(list, loop, long) {
  if (loop && list.length > 1 && list.at(-1).t < list[0].t + long - 1e-3) list.push({ ...list[0], t: list[0].t + long }); // prettier-ignore
  const n = list.length,
    round = loop && n > 2;
  for (let i = 1; i < n; i++)
    if (list[i].turn && dot(list[i].v, list[i - 1].v) + list[i].v[3] * list[i - 1].v[3] < 0) list[i].v = list[i].v.map(v => -v); // prettier-ignore
  list.forEach((k, i) => {
    const a = i ? list[i - 1] : round ? { t: k.t - (list[n - 1].t - list[n - 2].t), v: list[n - 2].v } : null,
      b = i < n - 1 ? list[i + 1] : round ? { t: k.t + list[1].t - list[0].t, v: list[1].v } : null;
    // no faster than either side of it, and still at the top of whatever goes up and down again, so that nothing swings past its key
    k.in = k.out = k.v.map((v, c) => {
      if (!a || !b) return 0;
      const p = (v - a.v[c]) / (k.t - a.t),
        q = (b.v[c] - v) / (b.t - k.t);
      return p * q > 0 ? (2 * p * q) / (p + q) : 0;
    });
    if (k.drop && a) {
      k.in = k.v.map((v, c) => (1.9 * (v - a.v[c])) / (k.t - a.t));
      k.out = k.v.map(() => 0);
    }
  });
  return list;
}
const made = new Map();
// One that will not be asked for again, of those that are made up as things happen.
export function forget(name) {
  made.delete(name);
  delete ACTS[name];
}
function acted(name, who) {
  const id = own1(name, who);
  let A = made.get(id);
  if (A) return A;
  if (!ACTS[name]) throw new Error(`no movement is called ${name}`);
  const { loop } = ACTS[name],
    keys = id === name ? ACTS[name].keys : ACTS[name].own(+id.slice(name.length + 1)),
    long = keys.at(-1).t - (loop ? keys[0].t : 0);
  A = { ...ACTS[name], name, long, first: keys[0].t, lands: [], tracks: {} };
  for (const c in { ...TURNS, handL: 1, handR: 1, footL: 1, footR: 1 }) {
    const list = [];
    for (const k of keys) {
      let v = c === 'turn' ? k.up : k[c];
      if (v === undefined) continue;
      if (c === 'turn') {
        const Y = unit(own(k.up));
        v = one(k.front ? turned(cross(Y, unit(add(own(k.front), Y, -dot(own(k.front), Y)).map(e => -e))), Y, unit(add(own(k.front), Y, -dot(own(k.front), Y)).map(e => -e))) : from(UP, Y)); // prettier-ignore
      } else if (c === 'shaft') v = unit(own(v));
      else if (c === 'hips' || /^(elbow|knee)/.test(c)) v = own(v);
      else if (typeof v !== 'string' && LIMBS.includes(c)) v = own(v);
      list.push({ t: k.t, v, drop: k.drop && (c === 'hips' || c === 'turn'), turn: c === 'turn' });
    }
    if (!list.length) continue;
    if (TURNS[c]) A.tracks[c] = track(list, loop, long);
    else {
      if (loop && list.length > 1 && list.at(-1).t < list[0].t + long - 1e-3) list.push({ ...list[0], t: list[0].t + long }); // prettier-ignore
      // a hand goes on through its places; each stretch of them between two other things is a track of its own
      let run = [];
      const close = () => (run.length && track(run, false, 0), (run = []));
      for (const k of list) typeof k.v === 'string' ? close() : run.push(k);
      close();
      A.tracks[c] = list;
    }
  }
  for (const k of keys) if (k.drop) A.lands.push(k.t);
  made.set(id, A);
  return A;
}
// Where in a list of keys t is: [the one before, the one after, how far between].
function between(list, t) {
  let i = 0;
  while (i < list.length - 1 && list[i + 1].t <= t) i++;
  const a = list[i],
    b = list[i + 1];
  return !b || t <= a.t ? [a, a, 0] : [a, b, (t - a.t) / (b.t - a.t)];
}
function flow(a, b, u) {
  if (a === b) return a.v;
  const h = b.t - a.t,
    u2 = u * u,
    u3 = u2 * u,
    p = 2 * u3 - 3 * u2 + 1,
    q = (u3 - 2 * u2 + u) * h,
    r = 3 * u2 - 2 * u3,
    s = (u3 - u2) * h;
  return a.v.map((v, c) => v * p + a.out[c] * q + b.v[c] * r + b.in[c] * s);
}
const at = (A, c, t, none) => {
  const list = A.tracks[c];
  if (!list) return none;
  if (A.loop && list.length > 1) t = list[0].t + ((((t - list[0].t) % A.long) + A.long) % A.long);
  return flow(...between(list, t));
};
const clockOf = (A, t) =>
  A.now ? t : A.loop ? A.first + (((t % A.long) + A.long) % A.long) : max(0, min(t, A.long + 1.5));

// Hips, back and head at a moment, with what landing and being trodden on does to them.
function trunk(A, t, bumps) {
  if (A.now) return settled(A.now, bumps);
  const hips = [...at(A, 'hips', t, JOINT[0])];
  let turn = one(at(A, 'turn', t, [0, 0, 0, 1])),
    bow = 0,
    nod = 0,
    roll = 0;
  for (const l of A.lands) {
    const age = t - l;
    if (age <= 0 || age > 1) continue;
    const s = exp(-8 * age) * sin(15 * age);
    hips[1] += 0.04 * abs(s);
    bow -= 9 * s;
    nod += 16 * s;
  }
  for (const { age, force, side } of bumps ?? []) {
    const s = force * exp(-6.5 * age) * sin(15 * age);
    hips[1] -= 0.015 * s;
    roll += 0.3 * side * s;
    bow += 20 * s;
    nod -= 26 * s;
  }
  if (A.shakes) hips[0] += A.shakes * (sin(t * 41) + sin(t * 67 + 1)) * 0.5;
  if (roll) turn = times(about(rot(turn, UP), roll), turn);
  // the chest comes a little after the hips, and the head after the chest
  const b = at(A, 'bend', A.exact ? t : t - 0.03, [0, 0, 0]),
    h = at(A, 'head', A.exact ? t : t - 0.07, [0, 0, 0]),
    breath = A.stays && A.name !== 'lies' ? 1.4 * sin(t * 3.4) : 0,
    chest = times(turn, bent([b[0] + bow + breath, b[1], b[2]]));
  return { hips, turn, chest, head: times(chest, bent([h[0] + nod, h[1], h[2]])) };
}
// The same for somebody who goes their own way through a medley (medley.js): it has already been worked out where everything is.
function settled(N, bumps) {
  const Y = unit(own(N.up)),
    f = own(N.front),
    Z = unit(add(f, Y, -dot(f, Y)).map(e => -e)),
    [r, h, on] = N.hips;
  let turn = turned(cross(Y, Z), Y, Z),
    [bow, lean, by] = N.bend,
    nod = N.head[0];
  for (const { age, force, side } of bumps ?? []) {
    const s = force * exp(-6.5 * age) * sin(15 * age);
    turn = times(about(rot(turn, UP), 0.3 * side * s), turn);
    bow += 20 * s;
    nod -= 26 * s;
  }
  const chest = times(turn, bent([bow, lean, by]));
  return { hips: [r, h, -on], turn, chest, head: times(chest, bent([nod, N.head[1], N.head[2]])) };
}
// Where a hand is that lies on oneself: on the belly, over the eyes, round the other arm. x: whose hand, -1 the left; all of the body but the arms is in a.
function self(what, x, N, T, a) {
  if (what === 'wound')
    what = { head: 'face', neck: 'neck', chest: 'ribs', belly: 'belly', arm: x === N.sore ? 'belly' : 'other', leg: 'leg' }[N.part] ?? 'belly'; // prettier-ignore
  const c = add(T.hips, rot(T.turn, OFF[PART.chest])),
    on = (v, q = T.chest, j = c) => add(j, rot(q, v)),
    n = on(OFF[PART.head]),
    leg = (side, low, v) => {
      const hip = add(T.hips, rot(T.turn, OFF[PART.thighL + side])),
        q = taken(a, PART.thighL + side);
      return low
        ? add(add(hip, rot(q, OFF[PART.shinL + side])), rot(taken(a, PART.shinL + side), v))
        : add(hip, rot(q, v));
    },
    me = x > 0 ? 1 : 0;
  switch (what) {
    case 'chest':
      return on([x * 0.05, 0.2, -0.16]);
    case 'ribs':
      return on([N.sore * 0.09, 0.14 - 0.03 * x, -0.16]);
    case 'neck':
      return on([x * 0.05, 0.03, -0.09], T.chest, n);
    case 'face':
      return on([N.sore * 0.05 + x * 0.02, 0.12, -0.14], T.head, n);
    case 'eyes':
      return on([x * 0.01, 0.16, -0.16], T.head, n);
    case 'hair':
      return on([x * 0.1, 0.24, 0.02], T.head, n);
    case 'hip':
      return on([x * 0.19, 0.03, -0.02], T.turn, T.hips);
    case 'thigh':
      return leg(me, 0, [0, -0.28, -0.1]);
    case 'knee':
      return leg(me, 1, [0, 0, -0.09]);
    case 'leg':
      return leg(N.sore > 0 ? 1 : 0, 0, [x * 0.05, -0.28 - 0.06 * x, -0.09]);
    case 'other': {
      // the other arm has been worked out before this one
      const i = PART.armL + 1 - me;
      return add(add(c, rot(T.chest, OFF[i])), rot(taken(a, i), [0, -0.2, -0.05]));
    }
  }
  return on([N.sore * 0.03 + x * 0.03, -0.05, -0.16]);
}
const shoulder = (T, side) =>
  add(add(T.hips, rot(T.turn, OFF[PART.chest])), rot(T.chest, OFF[PART.armL + side]));

// Which way an elbow or a knee goes when the hand or foot goes that way. It is known for one direction, where hands and feet mostly are, and turned along with
// the limb from there; so it flips over only straight opposite, and nobody reaches there. rest, joint: [to the outside, up, forwards].
const HAND = [unit([0.5, -0.3, 0.8]), unit([0.35, -1, -0.5])],
  FOOT = [unit([0, -0.7, 0.7]), unit([0.14, 0.7, 0.7])],
  hinges = (to, right, up, front, x, [rest, joint]) => {
    const here = v =>
      add(
        add(
          right.map(e => e * v[0] * x),
          up,
          v[1],
        ),
        front,
        v[2],
      );
    return rot(from(here(rest), unit(to)), here(joint));
  };
// A hand from one place to another, both as seen from the shoulder: round it, in front of the body, and never through it.
function swung(a, b, k, front) {
  const la = hypot(...a) || 1e-6,
    lb = hypot(...b) || 1e-6,
    away = (1 - dot(a, b) / la / lb) / 2,
    way = add(
      mix(
        a.map(v => v / la),
        b.map(v => v / lb),
        k,
      ),
      front,
      4 * k * (1 - k) * away * 0.8,
    );
  return unit(way).map(v => v * (la + (lb - la) * k));
}
// Two bones to a place, the joint between them on the side of `pole` as far as the ground lets it; if the ground is in the way it goes up on the side of `out`.
// soft: over how many metres the limb slows down before it is quite straight, so that it does not snap.
function limb(root, to, l1, l2, pole, low, out, soft) {
  const v = sub(to, root),
    far = hypot(...v) || 1e-6,
    full = l1 + l2 - 0.003,
    long = far > full - soft ? full - soft * exp((full - soft - far) / soft) : far,
    d = v.map(e => e / far);
  let p = unit(add(pole, d, -dot(pole, d)));
  if (low > -9) {
    const u = max(abs(l1 - l2) + 0.02, long),
      k = (l1 * l1 - l2 * l2 + u * u) / (2 * u),
      r = sqrt(max(0, l1 * l1 - k * k)),
      h = sqrt(max(1e-4, 1 - d[1] * d[1])),
      over = unit(add(UP, d, -d[1])),
      least = (low - root[1] - d[1] * k) / max(1e-4, r * h);
    if (least > -1) {
      let side = cross(d, over);
      if (dot(side, out) < 0) side = side.map(e => -e);
      let a = atan2(dot(p, side), dot(p, over));
      if (a < -PI / 2) a += 2 * PI;
      const most = least >= 1 ? 0 : Math.acos(least);
      a = max(-most, min(most, a));
      p = add(
        over.map(e => e * cos(a)),
        side,
        sin(a),
      );
    }
  }
  return bones(root, add(root, d, long), l1, l2, p);
}
const put = (a, part, q) => {
  const p = 3 + part * 4;
  a[p] = q[0];
  a[p + 1] = q[1];
  a[p + 2] = q[2];
  a[p + 3] = q[3];
};
const taken = (a, part) => {
  const p = 3 + part * 4;
  return [a[p], a[p + 1], a[p + 2], a[p + 3]];
};
// The pose of a movement t seconds in, into a. name: one of ACTS, or what a Medley says now. how: { mirror: the other way round; root: [right, forwards], the place that is given as theirs; bumps: Actor's;
// other(part): where that part of the other one is, as this body sees it; miss: gets how far each hand and foot is from where it should be }.
// For a movement of only the upper half a is the pose they are in, and is changed.
export function pose(name, t, a, how = {}) {
  const A = typeof name === 'string' ? acted(name, how.who) : { now: name, tracks: {}, lands: [] },
    top = A.only === 'up',
    { mirror, bumps, miss } = how,
    long = how.stretch ?? 1; // the steps of it are so much longer or shorter; only for what is `exact`
  if (mirror && top) turnOver(a);
  t = clockOf(A, t);
  let T;
  const low = A.aloft || top ? -99 : 0;
  if (top) {
    const b = bent(at(A, 'bend', t, [0, 0, 0]));
    T = {
      hips: [JOINT[0][0] + a[0], JOINT[0][1] + a[1], JOINT[0][2] + a[2]],
      turn: taken(a, PART.hips),
      chest: times(taken(a, PART.chest), b),
      head: times(taken(a, PART.head), bent(at(A, 'head', t - 0.05, [0, 0, 0]))),
    };
  } else T = trunk(A, t, bumps);
  const { hips } = T,
    further = hips[2] * (long - 1),
    root = top ? [a[0], a[1], a[2]] : [0, 0, 0];

  if (long !== 1) hips[2] += further;
  if (!top) {
    // ---- feet: planted, on their way to the next place, or going with the body
    const right = rot(T.turn, [1, 0, 0]),
      front = rot(T.turn, [0, 0, -1]),
      long1 = hypot(...OFF[PART.shinL]),
      long2 = hypot(...OFF[PART.footL]),
      flatFront = unit([front[0] + right[2] * 1e-3, 0, front[2] - 1e-3 - 0.4 * max(0, -front[1])]),
      feet = [0, 1].map(side => {
        const list = A.tracks[side ? 'footR' : 'footL'],
          x = side ? 1 : -1,
          hang = () =>
            add(add(hips, rot(T.turn, [x * 0.1, -0.84, 0.05])), front, 0.02).map((v, i) => (i === 1 ? max(low ? v : 0.05, v - SOLE) : v)); // prettier-ignore
        if (A.now) return own(A.now.feet[side]);
        if (!list) return hang();
        let u = t;
        if (A.loop && list.length > 1) u = list[0].t + ((((u - list[0].t) % A.long) + A.long) % A.long);
        const [p, q, k] = between(list, u),
          on = v => (long === 1 ? v : [v[0], v[1], v[2] * long]),
          P = p.v === 'free' ? hang() : on(p.v),
          Q = p === q ? P : q.v === 'free' ? hang() : on(q.v),
          far = hypot(Q[0] - P[0], Q[2] - P[2]),
          s = smooth(k),
          to = mix(P, Q, s);
        if (far > 0.04 && !A.aloft) to[1] += min(0.17, 0.05 + 0.16 * far) * 4 * s * (1 - s) * (hips[1] > 0.6 ? 1 : 0.3); // prettier-ignore
        return to;
      });
    for (const b of bumps ?? []) feet[b.side > 0 ? 1 : 0][1] += 0.07 * b.force * exp(-6 * b.age) * abs(sin(12 * b.age)); // prettier-ignore
    // nobody's leg gets longer: first the heel comes up, then the hips come down
    const ankle = (foot, heel) => add(add(foot, [0, SOLE * cos(heel) + BALL * sin(heel), 0]), flatFront, BALL * (1 - cos(heel)) + SOLE * sin(heel)), // prettier-ignore
      heels = [0, 0],
      stands = !low && hips[1] > 0.55,
      reach = long1 + long2 - 0.004,
      root = side => add(hips, rot(T.turn, OFF[PART.thighL + side]));
    if (stands)
      for (let n = 0; n < 3; n++)
        for (const side of [0, 1]) {
          const f = feet[side];
          if (A.exact && f[1] > 0.06) continue; // a foot in the air does not pull them down
          while (heels[side] < 0.95 && hypot(...sub(ankle(f, heels[side]), root(side))) > reach)
            heels[side] += 0.05;
          const e = ankle(f, heels[side]),
            r = root(side),
            flat = hypot(e[0] - r[0], e[2] - r[2]),
            h = sqrt(max(0, reach * reach - flat * flat));
          if (r[1] - e[1] > h && hips[1] > 0.5) hips[1] = max(0.5, hips[1] - (r[1] - e[1] - h));
        }
    // the middle of them stays on top of the ground
    if (!low) {
      const c = add(hips, rot(T.turn, OFF[PART.chest])),
        n = add(c, rot(T.chest, OFF[PART.head]));
      hips[1] += max(0, 0.12 - hips[1], 0.12 - c[1], 0.12 - n[1], 0.08 - shoulder(T, 0)[1], 0.08 - shoulder(T, 1)[1]); // prettier-ignore
    }
    for (const side of [0, 1]) {
      const x = side ? 1 : -1,
        r = root(side),
        to =
          stands || A.aloft
            ? ankle(feet[side], heels[side])
            : add(feet[side], UP, max(SOLE - feet[side][1], 0.03)),
        K = at(A, side ? 'kneeR' : 'kneeL', t), // which way the knee points, where it was recorded: ten times as long as it is out of the line
        pole = K ? add(hinges(sub(to, r), right, rot(T.turn, UP), front, x, FOOT).map(v => v * 0.2), rot(T.turn, K)) : hinges(sub(to, r), right, rot(T.turn, UP), front, x, FOOT), // prettier-ignore
        [knee, end] = limb(
          r,
          to,
          long1,
          long2,
          pole,
          low ? -99 : 0.065,
          add(front, right, 1.2 * x),
          stands ? 0.006 : 0.03,
        ),
        up = sub(knee, r),
        down = sub(end, knee),
        d = unit(down),
        // the knee is a hinge: both bones lie in one plane
        plane = cross(sub(end, r), sub(knee, add(r, sub(end, r), 0.5))),
        hinge = hypot(...plane) > 0.004 ? unit(plane) : right,
        axis = dot(hinge, right) < 0 ? hinge.map(v => -v) : hinge;
      put(a, PART.thighL + side, bone(up, axis));
      put(a, PART.shinL + side, bone(down, axis));
      // the foot: flat on the ground, up on its ball, or hanging from the leg with the toes out of the ground
      const flat = A.aloft ? 1 : smooth((-d[1] - 0.2) / 0.45) * smooth((0.1 + 0.3 * heels[side] - feet[side][1] + (stands ? 0.1 : 0)) / 0.1), // prettier-ignore
        toe = add(flatFront.map(v => v * cos(heels[side])), UP, -sin(heels[side])), // prettier-ignore
        loose = add(d.map(v => v * 0.75), cross(d, axis).map(v => -v), 0.65); // prettier-ignore
      let way = unit(mix(loose, toe, flat));
      if (!low && end[1] + way[1] * 0.2 < 0.035 && flat < 0.99) way = unit([way[0], max(way[1], (0.035 - end[1]) / 0.2), way[2]]); // prettier-ignore
      const X = unit(add(mix(axis, right, flat), way, -dot(mix(axis, right, flat), way)));
      put(a, PART.footL + side, turned(X, cross(way, X).map(v => -v), way.map(v => -v))); // prettier-ignore
      if (miss) {
        const f = feet[side];
        miss[side ? 'footR' : 'footL'] = hypot(...sub(end, to));
        (miss.foot ??= [])[side] = [...end];
        (miss.step ??= [])[side] = f[1] < 0.02 && stands ? [f[0], f[2]] : null;
      }
    }
    if (!low) {
      // the head may lie on the ground and not in it
      const n = add(add(hips, rot(T.turn, OFF[PART.chest])), rot(T.chest, OFF[PART.head])),
        d = rot(T.head, UP);
      if (n[1] + 0.14 * d[1] < 0.105) {
        const y = min(1, (0.105 - n[1]) / 0.14),
          l = hypot(d[0], d[2]) || 1,
          k = sqrt(1 - y * y) / l;
        T.head = times(from(d, [d[0] * k, y, d[2] * k]), T.head);
      }
    }
    a[0] = hips[0] - JOINT[0][0] - (how.root?.[0] ?? 0) * (mirror ? -1 : 1);
    a[1] = hips[1] - JOINT[0][1];
    a[2] = hips[2] - JOINT[0][2] + (how.root?.[1] ?? 0);
    put(a, PART.hips, T.turn);
  }
  put(a, PART.chest, T.chest);
  put(a, PART.head, T.head);

  // ---- hands
  const before = top || A.now ? null : trunk(A, max(0, t - 0.1), null),
    a1 = hypot(...OFF[PART.foreL]),
    a2 = hypot(...OFF[PART.handL]);
  for (const side of A.now?.sore > 0 ? [1, 0] : [0, 1]) {
    const list = A.tracks[side ? 'handR' : 'handL'];
    if (!list && top) continue;
    const x = side ? 1 : -1,
      S = shoulder(T, side),
      right = rot(T.chest, [1, 0, 0]),
      up = rot(T.chest, UP),
      front = rot(T.chest, [0, 0, -1]);
    let flat = 0, // how far the palm lies on something
      on = null;
    const place = (q, u) => {
      if (q.v === 'free') {
        // hanging down, pulled along by the body, and thrown outwards when it goes fast
        const v = before ? sub(S, shoulder(before, side)).map(e => e * 10) : [0, 0, 0],
          fast = min(1, hypot(...v) / 2.5);
        return add(S, unit([-v[0] * 0.3 + right[0] * x * (0.14 + 0.3 * fast) - up[0] * 0.5, -1 - v[1] * 0.3 - up[1] * 0.5 + right[1] * x * 0.14, -v[2] * 0.3 + right[2] * x * (0.14 + 0.3 * fast) - up[2] * 0.5 - 0.1]), 0.51); // prettier-ignore
      }
      if (typeof q.v === 'string') {
        const w = how.other?.(q.v.slice(6)) ?? null;
        if (!w) return add(add(S, front, 0.42), up, -0.12);
        const o = mirror ? [-w[0], w[1], w[2]] : w;
        on = unit(sub(o, S));
        if (miss) (miss.touch ??= []).push(max(0, hypot(...sub(o, S)) - a1 - a2 - 0.07));
        return add(o, on, -0.07);
      }
      return u ?? q.v;
    };
    let to;
    if (A.now) {
      const h = A.now.hands[side],
        be = v => {
          if (typeof v !== 'string') return own([v[0], v[1], v[2] + A.now.at]);
          const p = self(v, x, A.now, T, a);
          return add(p, unit(sub(p, S)), -0.06);
        };
      to = h.far >= 1 ? be(h.to) : be(h.from);
      if (h.far > 0 && h.far < 1) to = add(S, swung(sub(to, S), sub(be(h.to), S), h.far, front));
      // round the chest and not through it
      const c = add(hips, rot(T.turn, OFF[PART.chest])),
        way = sub(to, add(c, up, 0.15)),
        near = 0.15 - dot(way, front),
        aside = abs(dot(way, right)),
        along = abs(dot(way, up));
      if (near > 0 && near < 0.4 && aside < 0.17 && along < 0.24) to = add(to, front, near * smooth((0.4 - near) / 0.12) * smooth((0.17 - aside) / 0.05) * smooth((0.24 - along) / 0.06)); // prettier-ignore
    } else if (!list) to = place({ v: 'free' });
    else {
      let u = t;
      if (A.loop && list.length > 1) u = list[0].t + ((((u - list[0].t) % A.long) + A.long) % A.long);
      const [p, q, k] = between(list, u);
      if (typeof p.v !== 'string' && typeof q.v !== 'string') to = add(flow(p, q, k), root);
      else {
        const P = place(p),
          onP = on;
        on = null;
        const Q = p === q ? P : place(q),
          s = p === q ? 0 : smooth(k);
        to = mix(typeof p.v === 'string' ? P : add(P, root), typeof q.v === 'string' ? Q : add(Q, root), s); // prettier-ignore
        flat = (onP ? 1 - s : 0) + (on ? s : 0);
        on = onP ?? on;
      }
    }
    if (long !== 1) to = add(to, [0, 0, further]);
    if (!low) to[1] = max(0.045, to[1]);
    const R = at(A, side ? 'elbowR' : 'elbowL', t),
      E = A.now?.elbows?.[side], // which way the elbow points, where whoever moves them says so: [right, up, forwards] of the chest
      pole = R ? add(hinges(sub(to, S), right, up, front, x, HAND).map(v => v * 0.2), rot(T.chest, R)) : E ? add(add(right.map(v => v * E[0]), up, E[1]), front, E[2]) : A.now?.narrow ? add(add(front, up, -0.5), right, -0.15 * x) : hinges(sub(to, S), right, up, front, x, HAND), // prettier-ignore
      [elbow, wrist] = limb(
        S,
        to,
        a1,
        a2,
        pole,
        low ? -99 : 0.05,
        add(
          add(
            right.map(v => v * x),
            up,
            -0.5,
          ),
          front,
          0.3,
        ),
        0.03,
      ),
      hinge = cross(sub(elbow, S), sub(wrist, elbow)),
      axis = hypot(...hinge) > 0.006 ? unit(hinge) : right,
      X = dot(axis, right) < 0 ? axis.map(v => -v) : axis,
      fa = unit(sub(wrist, elbow));
    if (!low && wrist[1] < 0.045) wrist[1] = 0.045;
    put(a, PART.armL + side, bone(sub(elbow, S), X));
    put(a, PART.foreL + side, bone(sub(wrist, elbow), X));
    let hand = bone(fa, X);
    const floor = low ? 0 : smooth((0.12 - wrist[1]) / 0.06);
    if (floor > 0) hand = blend(hand, bone(unit([fa[0] + 0.2 * up[0], 0.02, fa[2] + 0.2 * up[2] - 1e-3]), [0, x, 0]), floor); // prettier-ignore
    if (flat > 0 && on) hand = blend(hand, bone(unit(add(UP, on, 0.25)), on.map(v => -v * x)), flat); // prettier-ignore
    put(a, PART.handL + side, hand);
    if (miss) {
      miss[side ? 'handR' : 'handL'] = hypot(...sub(wrist, to));
      (miss.wrist ??= [])[side] = wrist;
    }
  }
  if (mirror) turnOver(a);
  return a;
}
// ---- two bodies that touch: the part a movement strikes or wards with is really brought to a place, at the moment it should be there
// Where a pose has that part. by: 'fist', 'edge' (of the hand), 'arm' (the forearm), 'elbow', 'knee', 'shin', 'foot' or 'head'; side: 0 left, 1 right.
const TIP = { fist: 1.36, edge: 1.3, arm: 0.6, shin: 0.86, foot: 1.12 };
function chain(a, by, side) {
  const leg = /knee|shin|foot/.test(by),
    hip = add(JOINT[0], a),
    turn = taken(a, PART.hips),
    chest = add(hip, rot(turn, OFF[PART.chest])),
    first = (leg ? PART.thighL : PART.armL) + side,
    second = (leg ? PART.shinL : PART.foreL) + side,
    third = (leg ? PART.footL : PART.handL) + side,
    root = leg ? add(hip, rot(turn, OFF[first])) : add(chest, rot(taken(a, PART.chest), OFF[first])),
    joint = add(root, rot(taken(a, first), OFF[second])),
    end = add(joint, rot(taken(a, second), OFF[third]));
  return { first, second, root, joint, end };
}
export function tipOf(a, by, side) {
  if (by === 'head') {
    const c = add(add(JOINT[0], a), rot(taken(a, PART.hips), OFF[PART.chest]));
    return add(add(c, rot(taken(a, PART.chest), OFF[PART.head])), rot(taken(a, PART.head), [0, 0.12, 0]));
  }
  const { joint, end } = chain(a, by, side);
  return TIP[by] ? mix(joint, end, TIP[by]) : joint;
}
// Brings it to `to`, [right, up, backwards] as the body itself has it, by k of the way: first the hips give a little, over feet that stay where they are, then
// the limb does the rest. Returns how many metres are left: 0 is touching. An elbow or knee keeps the fold it has.
export function reach(a, by, side, to, k = 1) {
  const now = tipOf(a, by, side),
    goal = mix(now, to, k),
    ankles = [0, 1].map(s => ({ ...chain(a, 'foot', s) })),
    leg = /knee|shin|foot/.test(by),
    whole = by === 'head', // there is nothing between it and the hips that could give
    C = whole ? { root: now, joint: now, end: now } : chain(a, by, side),
    l1 = hypot(...sub(C.joint, C.root)),
    l2 = hypot(...sub(C.end, C.joint)),
    long = TIP[by] ? l1 + l2 * TIP[by] - 0.012 : l1,
    v = sub(goal, C.root),
    d = hypot(...v) || 1e-6,
    // too far for the limb: the hips go after it. Too near for an elbow or a knee: they keep back
    miss = whole ? d : TIP[by] ? max(0, d - long) : d - l1,
    move = v.map((e, i) => clampTo((e / d) * miss, i === 1 ? 0.2 : whole ? 0.42 : 0.3));
  if (abs(miss) > 0.002) {
    move[1] = min(move[1], 0.03);
    for (let i = 0; i < 3; i++) a[i] += move[i];
    // the legs that stand on the ground go on standing where they were
    for (const s of [0, 1]) {
      if (leg && s === side) continue;
      const L = ankles[s],
        n = chain(a, 'foot', s),
        a1 = hypot(...sub(L.joint, L.root)),
        a2 = hypot(...sub(L.end, L.joint)),
        w = sub(L.end, n.root),
        f = hypot(...w),
        e = f > a1 + a2 - 0.003 ? add(n.root, w, (a1 + a2 - 0.003) / f) : L.end,
        [knee, end] = bones(n.root, e, a1, a2, bulge(L));
      turnTo(a, L.first, sub(n.joint, n.root), sub(knee, n.root));
      const low = chain(a, 'foot', s);
      turnTo(a, L.second, sub(low.end, low.joint), sub(end, low.joint));
    }
  }
  if (whole) return hypot(...sub(tipOf(a, by, side), goal));
  const N = chain(a, by, side);
  if (TIP[by]) {
    const t = l2 * TIP[by],
      w = sub(goal, N.root),
      f = hypot(...w) || 1e-6,
      lim = max(abs(l1 - t) + 0.01, min(l1 + t - 0.004, f)),
      [joint, tip] = bones(N.root, add(N.root, w, lim / f), l1, t, bulge(N));
    turnTo(a, N.first, sub(N.joint, N.root), sub(joint, N.root));
    const M = chain(a, by, side);
    turnTo(a, N.second, sub(M.end, M.joint), sub(tip, joint));
  } else {
    // the whole limb as it is folded, turned about its root
    const q = from(unit(sub(N.joint, N.root)), unit(sub(goal, N.root)));
    for (const part of [N.first, N.second]) put(a, part, times(q, taken(a, part)));
  }
  return hypot(...sub(tipOf(a, by, side), goal));
}
const clampTo = (v, m) => max(-m, min(m, v)),
  // where the joint of a limb stands out to, or if it is straight, in front
  bulge = ({ root, joint, end }) => {
    const v = sub(end, root),
      p = add(sub(joint, root), v, -dot(sub(joint, root), v) / (dot(v, v) || 1));
    return hypot(...p) > 0.004 ? p : [0, 0.2, -1];
  },
  turnTo = (a, part, was, to) => put(a, part, times(from(unit(was), unit(to)), taken(a, part)));
// left: seconds until it lands. It is only there around that moment; before and after it goes the way it was recorded.
export const touching = left => (left > 0 ? smooth(1 - left / 0.2) : smooth(1 + (left + 0.05) / 0.16));
function meet(a, A, mirror, to, left) {
  const k = to ? touching(left) : 0;
  if (k > 0.01) reach(a, A.by, mirror ? 0 : 1, to, k);
}
// The whole of a pose turned about the upright line through where they are.
export function spun(a, by) {
  const q = about(UP, by),
    [x, , z] = rot(q, [a[0], 0, a[2]]);
  a[0] = x;
  a[2] = z;
  for (let i = 0; i < 15; i++) put(a, i, times(q, taken(a, i)));
  return a;
}
// Over from one pose to another by k; parts: only those, and then the hips stay where they are.
export function over(a, b, k, parts) {
  if (!parts) for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * k;
  for (const i of parts ?? Array.from({ length: 15 }, (_, j) => j))
    put(a, i, blend(taken(a, i), taken(b, i), k));
  return a;
}
const blend = (a, b, k) => {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -k : k;
  return one(a.map((v, i) => v * (1 - k) + b[i] * s));
};
// Arms and legs that are on their way from one pose to another go over the ground, and not through it.
function above(a) {
  const hips = add(JOINT[0], a),
    chest = add(hips, rot(taken(a, PART.hips), OFF[PART.chest]));
  for (const [first, second, third, low] of [
    [PART.armL, PART.foreL, PART.handL, 0.04],
    [PART.thighL, PART.shinL, PART.footL, 0.06],
  ])
    // prettier-ignore
    for (const side of [0, 1]) {
      let at = first === PART.armL ? add(chest, rot(taken(a, PART.chest), OFF[first + side])) : add(hips, rot(taken(a, PART.hips), OFF[first + side])); // prettier-ignore
      for (const [part, end] of [[first, second], [second, third]]) {
        const q = taken(a, part + side),
          bone = rot(q, OFF[end + side]),
          long = hypot(...bone),
          up = min(0.98, (low - at[1]) / long);
        let way = bone.map(v => v / long);
        if (way[1] < up) {
          const l = hypot(way[0], way[2]) || 1,
            k = sqrt(1 - up * up) / l,
            to = [way[0] * k, up, way[2] * k];
          put(a, part + side, times(from(way, to), q));
          way = to;
        }
        at = add(at, way, long);
      }
    }
}
// Which way a spear in the right hand points, if the movement says so.
const shaft = (name, t) => {
  const A = acted(name);
  return A.tracks.shaft && at(A, 'shaft', clockOf(A, t));
};
// For those far off, who are posed from a table (Moves.table): what such a movement is there.
export const rows = (...names) =>
  names.map(name => ({ name, long: acted(name).long, level: 0, pose: (M, t, out, o) => pose(name, t, ACTS[name].only ? M.sample('walk-formal', 0, M.a) : M.a) })); // prettier-ignore
export const longOf = name => acted(name).long;

// Somebody who walks lifts their feet over what lies there, by k (0 to 1): only the foot that is on its way forwards.
export function highstep(a, k) {
  const h = add(JOINT[0], a),
    l1 = hypot(...OFF[PART.shinL]),
    l2 = hypot(...OFF[PART.footL]);
  for (const side of [0, 1]) {
    const hip = add(h, rot(taken(a, PART.hips), OFF[PART.thighL + side])),
      knee = add(hip, rot(taken(a, PART.thighL + side), OFF[PART.shinL + side])),
      foot = add(knee, rot(taken(a, PART.shinL + side), OFF[PART.footL + side])),
      up = k * smooth((foot[1] - 0.1) / 0.08) * smooth((0.3 - foot[2]) / 0.35);
    if (up < 0.01) continue;
    const x = rot(taken(a, PART.thighL + side), [1, 0, 0]),
      [m, e] = bones(hip, add(foot, UP, 0.27 * up), l1, l2, [0, 0.2, -1]);
    put(a, PART.thighL + side, bone(sub(m, hip), x));
    put(a, PART.shinL + side, bone(sub(e, m), x));
  }
}

const MIXED = { in: 0.45, out: 0.4 },
  acts = name => ACTS[name] ?? MIXED,
  medley = p => ({ name: p.mixes.kind, n: p.mixes.behind ? 1 : 0, mix: p.mixes, turn: (p.flips ?? 0) * PI });
// A few of the many ways through a medley, as rows for those far off: names are kind + a number from 0. Each goes there and back again.
export const some = (kind, n, how = {}, name = kind, long = 5) =>
  Array.from({ length: n }, (_, i) => {
    const m = new Medley(kind, i * 7 + 3, how.sores?.[i % how.sores.length]);
    return {
      name: name + i,
      long,
      level: 0,
      pose: (M, t) => {
        const a = pose(m.now(6 + 1.2 * (1 - cos((2 * PI * t) / long)), { ...how, round: t / long }), 0, M.a);
        return how.behind ? spun(a, PI) : a;
      },
    };
  });

// ---- one body, going into such a movement, from one to another, and out
const HALF = [10, 9, 5, 7, 11, 6, 8, 12]; // chest, head, left arm, right arm: what `only: 'up'` may touch
// what is done to somebody, or what they do with nothing in their hands that has to be somewhere
const FREE =
  /^(headsback|headsaside|headsup|doubles|leggives|headbutt|boots|staggers|stumbles|reels|falls|lies|curls|getsup|stepsback|bumped|sinks|spins|folds|sitsdown|buckles|gawks|kicks|stamps|knees|bars|shovesin|sinks|spins|folds|sitsdown|buckles|yawns|stretches|points|shadeseyes|wipesbrow|scratches|crosses|warmshands|whispers|issick|opensshutters|dresses|throwsdice|scrubs|makesbed|treads|blowsfire)/;
export class Player {
  constructor() {
    this.w = 0;
    this.t = 0;
  }
  // Broken off: nothing of it is left.
  stops() {
    this.now = this.kept = this.last = null;
    this.w = 0;
  }
  // Whether the whole body is taken up by it.
  get full() {
    return this.w > 0.3 && !!this.now && !acts(this.now.name).only;
  }
  // How far they are into something done with no ground under them: in a saddle, on a ladder.
  get aloft() {
    return this.now?.name && acts(this.now.name).aloft && !acts(this.now.name).only ? smooth(this.w) : 0;
  }
  // The same for somebody who comes to it from something else, and goes on to something else: from the pose they are in, and out again (boxing.js).
  #eases(moves, a, p, dt) {
    if (!this.now?.eases) {
      this.kept =
        this.now && this.last && this.w > 0.05 ? Float64Array.from(this.last) : Float64Array.from(a);
      this.age = 0;
    }
    this.age += dt;
    this.now = { name: null, eases: true, yaw: p.yaw ?? 0 };
    this.w = 1;
    const m = (this.m ??= new Float64Array(a.length));
    if (this.kept && this.age < 0.35) {
      m.set(this.kept);
      moves.mix(m, p.plays.made, smooth(this.age / 0.35));
      a.set(m);
    } else a.set(p.plays.made);
    (this.last ??= new Float64Array(a.length)).set(a);
  }
  bend(moves, a, p, dt, time, v = 0) {
    if (p.plays?.made) {
      // worked out beforehand: staging.js. Whatever they do next goes on from there
      if (p.plays.eases) return this.#eases(moves, a, p, dt);
      a.set(p.plays.made);
      (this.last ??= new Float64Array(a.length)).set(a);
      this.now = { name: null, yaw: p.yaw ?? 0 };
      this.w = 1;
      return;
    }
    const want =
        p.plays ??
        (p.act in ACTS
          ? { name: p.act, t: p.time } // time: how long they have been at it, where two have to keep together
          : p.mixes
            ? medley(p)
            : p.act in MEDLEYS && v < 0.3
              ? { name: p.act, mix: {} }
              : null),
      { now } = this;
    if (want && (!now || want.name !== now.name || want.n !== now.n || !!want.mirror !== !!now.mirror)) {
      // on from the pose they were in, which stays as it was in the world when they themselves are turned round
      this.kept = null;
      if (now?.name === null) {
        this.kept = Float64Array.from(this.last);
        spun(this.kept, now.yaw - (p.yaw ?? 0));
      } else if (now && this.w > 0.05 && this.last && !acts(want.name).only === !acts(now.name).only) {
        this.kept = Float64Array.from(this.last);
        const by = want.body === now.body ? (want.turn ?? 0) - (now.turn ?? 0) : want.mix && ACTS[now.name]?.ends ? (p.yaw ?? 0) - (this.yaw ?? 0) : 0; // prettier-ignore
        if (by) {
          spun(this.kept, -by);
        }
      } else this.w = p.mixes && (p.rides || p.sprawls) && this.yaw === undefined ? 1 : 0; // who is lying when they come into sight has not just lain down
      this.t = 0;
      this.age = 0;
    }
    if (want) this.now = want;
    this.yaw = p.yaw;
    if (!this.now) return;
    if (this.now.eases) {
      // out of it, into whatever else they do
      if ((this.w -= dt / 0.35) <= 0) return this.stops();
      (this.m ??= new Float64Array(a.length)).set(this.last);
      moves.mix(a, spun(this.m, this.now.yaw - (p.yaw ?? 0)), smooth(this.w));
      return;
    }
    if (this.now.name === null) return void (this.now = this.last = null); // nothing in particular: straight on
    const A = acts(this.now.name);
    this.age += dt;
    this.w = max(0, min(1, this.w + (want ? dt / (A.in ?? 0.25) : -dt / (A.out ?? 0.35))));
    if (this.w <= 0) return void (this.now = this.kept = this.last = null);
    const { mix: M } = this.now;
    // nothing moves any more
    if (M?.limp >= 1 && this.gone && this.w >= 1 && !this.kept && this.last && !M.bumps?.length)
      return void a.set(this.last);
    this.gone = M?.limp >= 1;
    this.t = this.now.t ?? (A.clock ? time : this.t + dt * (M?.limp ? 1 - M.limp : 1));
    const m = (this.m ??= new Float64Array(a.length)),
      w = smooth(this.w);
    if (A.only) m.set(a);
    if (M) {
      const key =
        this.now.name + (M.sore?.part ?? '') + (M.sore?.side ?? '') + !!M.sore?.cut + (p.lost?.length ?? 0);
      if (key !== this.key) {
        this.key = key;
        this.medley = new Medley(this.now.name, p.id ?? 0, p.lost ? { ...M.sore, lost: p.lost } : M.sore);
      }
      pose(this.medley.now(this.t, M), this.t, m, M);
      if (M.behind) spun(m, PI);
    } else {
      // whoever has a clock of their own goes round at their own pace; a drill is done together
      const own = A.loop && !A.clock && this.now.t === undefined;
      pose(this.now.name, own ? (this.t + 7 * hash(p.id ?? 0, 1, 5607)) * (0.88 + 0.24 * hash(p.id ?? 0, 2, 5607)) : this.t, m, A.own ? { ...this.now, who: this.now.body ?? p.id ?? 0 } : this.now); // prettier-ignore
      if (this.now.meets)
        meet(m, ACTS[this.now.name], this.now.mirror, this.now.meets(this.t), A.hits - this.t);
      // where two have hold of each other nothing may shift
      if (FREE.test(this.now.name) && !this.now.other) sprawl(moves, m, p.id ?? this.now.body ?? 0, this.now.body ?? 0, /^(curls|sinks|spins|folds|sitsdown|buckles)$/.test(this.now.name) ? 0.4 : 1); // prettier-ignore
    }
    // an elbow or a knee that has to change sides goes over, and does not snap
    const most = (M ? 9 : A.exact ? 45 : 20) * dt;
    let late = !!this.kept;
    if (this.last && !this.kept && !A.only)
      for (let i = 1; i < 15; i++) {
        if (i === PART.head || i === PART.chest) continue;
        const was = taken(this.last, i),
          q = taken(m, i),
          by = 2 * Math.acos(min(1, abs(was[0] * q[0] + was[1] * q[1] + was[2] * q[2] + was[3] * q[3])));
        if (by > most) late = !put(m, i, blend(was, q, most / by));
      }

    if (this.kept) {
      const k = smooth(this.age / (A.in ?? 0.25));
      if (k >= 1) this.kept = null;
      else {
        moves.mix((this.half ??= new Float64Array(a.length)).fill(0) && (this.half.set(this.kept), this.half), m, k); // prettier-ignore
        m.set(this.half);
      }
    }
    if (late && !A.aloft && !A.only && !this.kept) above(m);
    (this.last ??= new Float64Array(a.length)).set(m);
    if (A.only) {
      const only = (this.only ??= Array(15).fill(0));
      const L = acted(this.now.name).tracks,
        l = this.now.mirror ? 'handR' : 'handL',
        r = this.now.mirror ? 'handL' : 'handR';
      HALF.forEach((i, n) => (only[i] = n < 2 || L[n < 5 ? l : r] ? 1 : 0));
      moves.mix(a, m, w, only);
    } else moves.mix(a, m, w);
    const s = !M && shaft(this.now.name, this.t);
    this.shaft = s && mix(UP, s, w);
  }
}

// ---- somebody whom it moves over the ground
const world = (yaw, r, f) => [cos(yaw) * r - sin(yaw) * f, -sin(yaw) * r - cos(yaw) * f],
  seen = (yaw, x, z) => [cos(yaw) * x - sin(yaw) * z, -sin(yaw) * x - cos(yaw) * z];
let serial = 0;
export class Actor {
  // One movement, and those after it: new Actor('fallsforward', { x, z, yaw, tall, mirror }, 'curls').
  constructor(name, { x, z, yaw, tall = 1, mirror = false }, ...then) {
    Object.assign(this, { x, z, yaw, tall, turn: 0, bumps: [], next: then, o: [x, z] });
    this.body = ++serial;
    this.pace = 0.9 + 0.2 * hash(this.body, 1, 5608); // nobody falls just as fast as another
    this.#go(name, mirror);
  }
  #go(name, mirror) {
    this.name = name;
    this.mirror = mirror;
    this.t = 0;
    this.n = ++serial;
    const [r, f] = this.#hips();
    const [x, z] = world(this.yaw, r, f);
    this.o = [this.x - x, this.z - z];
  }
  // where the middle of them is, from where it began: [to the right, forwards]
  #hips(t = this.t) {
    const A = acted(this.name),
      h = at(A, 'hips', clockOf(A, t), JOINT[0]);
    return [h[0] * this.tall * (this.mirror ? -1 : 1), -h[2] * this.tall];
  }
  get long() {
    return acted(this.name).long;
  }
  get lies() {
    return !!ACTS[this.name].ends;
  }
  // It has been done once; whoever fell is still lying there.
  get done() {
    return this.t >= this.long && !this.next.length;
  }
  // What comes after it, when it is through, or at once.
  then(...names) {
    this.next = names;
    return this;
  }
  now(name, mirror = this.mirror) {
    // whoever lies on: the way they lie now is the way they face
    if (this.lies) {
      const A = acted(this.name),
        up = rot(one(at(A, 'turn', clockOf(A, this.t), [0, 0, 0, 1])), UP);
      if (hypot(up[0], up[2]) > 0.6) {
        const [x, z] = world(this.yaw, up[0] * (this.mirror ? -1 : 1), -up[2]),
          to = atan2(-x, -z),
          by = wrap(to - this.yaw);
        this.yaw += by;
        this.turn += by;
      }
    }
    this.#go(name, mirror);
  }
  // Somebody treads on them, or kicks them in passing: x, z is where from; force: 1 is a whole man in boots.
  bump(x, z, force = 1) {
    const [r, f] = seen(this.yaw, this.x - x, this.z - z),
      l = hypot(r, f) || 1,
      [dx, dz] = [(this.x - x) / l, (this.z - z) / l];
    this.bumps.push({ age: 0, force: min(1.6, force), side: r * (this.mirror ? -1 : 1) >= 0 ? 1 : -1 });
    if (this.bumps.length > 4) this.bumps.shift();
    this.slide = [dx * 0.25 * force, dz * 0.25 * force];
  }
  // How high they lie at a place: a boot goes over that, or on to it.
  over(x, z) {
    if (!this.lies) return 0;
    const [r, f] = seen(this.yaw, x - this.x, z - this.z),
      A = acted(this.name),
      up = rot(one(at(A, 'turn', clockOf(A, this.t), [0, 0, 0, 1])), UP),
      l = hypot(up[0], up[2]) || 1,
      along = (r * up[0] * (this.mirror ? -1 : 1) - f * up[2]) / l / this.tall,
      aside = sqrt(max(0, r * r + f * f - (along * this.tall) ** 2));
    return along > -0.8 && along < 0.75 ? 0.22 * smooth((0.42 - aside) / 0.2) * (along < -0.1 ? 0.6 : 1) : 0;
  }
  update(dt) {
    this.t += dt * this.pace;
    for (const b of this.bumps) b.age += dt;
    while (this.bumps[0]?.age > 0.9) this.bumps.shift();
    if (this.next.length && this.t >= this.long) this.now(this.next.shift());
    if (this.slide) {
      this.o[0] += this.slide[0] * dt;
      this.o[1] += this.slide[1] * dt;
      this.slide = this.slide.map(v => v * exp(-dt * 9));
      if (hypot(...this.slide) < 0.003) this.slide = null;
    }
    const [x, z] = world(this.yaw, ...this.#hips());
    this.x = this.o[0] + x;
    this.z = this.o[1] + z;
    return this;
  }
  // What the crowd is told of them.
  get look() {
    const r = this.#hips();
    return {
      x: this.x,
      z: this.z,
      yaw: this.yaw,
      plays: { name: this.name, t: this.t, n: this.n, mirror: this.mirror, root: [r[0] / this.tall, r[1] / this.tall], turn: this.turn, body: this.body, bumps: this.bumps }, // prettier-ignore
    };
  }
}

// ---- two at once
// Which movement it is when somebody who looks along yaw is pushed towards x, z, and how they must face for it to fit: { name, mirror, yaw }.
// hard: they fall; otherwise they keep on their feet. pulls: they are pulled over that way by an arm, and turn until it is to one side of them.
export function pushed(yaw, x, z, hard, pulls) {
  const [r, f] = seen(yaw, x, z),
    way = atan2(r, f), // 0 straight ahead, a quarter turn to their right
    to = pulls ? (PI / 2) * (Math.sign(way) || 1) : abs(way) < 0.9 ? 0 : abs(way) > 2.2 ? PI : (PI / 2) * Math.sign(way),
    name = pulls ? 'pulledover' : to === 0 ? (hard ? 'fallsforward' : 'stumbles') : to === PI ? (hard ? 'fallsback' : 'reels') : hard ? 'fallsaside' : 'staggers'; // prettier-ignore
  return { name, mirror: to < 0, yaw: yaw - wrap(way - to) };
}
const STANDS = { back: [0, 1.24, 0.11], chest: [0, 1.28, -0.12], head: [0, 1.6, 0], hips: [0, 0.95, 0], shoulderL: [-0.2, 1.38, 0], shoulderR: [0.2, 1.38, 0], handL: [-0.23, 0.85, 0], handR: [0.23, 0.85, 0] }; // prettier-ignore
const scratch = new Float64Array(63);
// For whoever moves two people without a Scene: the `other` of the first one's `plays`, which has their hand find the nearer shoulder of the second.
// Both are { x, z, y, yaw, tall }; plays: what the second is doing, or null while they stand.
export function hold(a, b, plays) {
  const ta = a.tall ?? 1,
    tb = b.tall ?? 1;
  return () => {
    let best = null,
      least = 9;
    for (const part of ['shoulderL', 'shoulderR']) {
      const v = partOf(plays, part),
        [x, z] = world(b.yaw, v[0] * tb, -v[2] * tb),
        [r, f] = seen(a.yaw, b.x + x - a.x, b.z + z - a.z),
        p = [r / ta, (v[1] * tb + (b.y ?? 0) - (a.y ?? 0)) / ta, -f / ta],
        d = hypot(p[0], p[1] - 1.35, p[2]);
      if (d < least) [best, least] = [p, d];
    }
    return least < 1.1 ? best : null;
  };
}
// Where a part of somebody is in a movement, in their own space.
function partOf(plays, part) {
  if (!plays) return STANDS[part] ?? STANDS.chest;
  const a = pose(plays.name, plays.t, scratch, plays),
    h = [JOINT[0][0] + a[0], JOINT[0][1] + a[1], JOINT[0][2] + a[2]],
    from = part === 'hips' ? PART.hips : part === 'head' ? PART.head : PART.chest,
    c = add(h, rot(taken(a, PART.hips), OFF[PART.chest])),
    rest = STANDS[part] ?? STANDS.chest;
  if (from === PART.hips) return h;
  if (from === PART.head) return add(add(c, rot(taken(a, PART.chest), OFF[PART.head])), rot(taken(a, PART.head), [0, 0.12, 0])); // prettier-ignore
  return add(c, rot(taken(a, PART.chest), sub(rest, JOINT[PART.chest])));
}
// One does something to another: new Scene('shove', soldier, victim, { then: ['curls'] }). Both are { x, z, yaw, tall }; the first may be on the move, and is
// read again every frame. Which way the other goes follows from where the first one pushes. After update(dt): `mine` is the first one's `plays`, `theirs` the
// other's `look` once it has reached them (null before), and `other` is their Actor.
export class Scene {
  constructor(kind, first, other, { then = [], hard, mirror } = {}) {
    const S = SCENES[kind];
    Object.assign(this, {
      S,
      first,
      who: other,
      after: then,
      t: 0,
      n: ++serial,
      hard: hard ?? S.hard,
      other: null,
    });
    const [r] = seen(first.yaw, other.x - first.x, other.z - first.z);
    this.mirror = mirror ?? (S.side ? r * S.side < 0 : false);
  }
  get hits() {
    return ACTS[this.S.first].hits;
  }
  // Where the other should be for it to look right, as the first one sees them: [to the right, forwards]. A hand's breadth or two either way does no harm.
  static near(kind) {
    return SCENES[kind].near;
  }
  get done() {
    return this.t >= acted(this.S.first).long;
  }
  update(dt) {
    this.t += dt;
    const { S, first: a, who } = this;
    if (!this.other && this.t >= this.hits - 0.03) {
      const [x, z] = world(a.yaw, S.way[0] * (this.mirror ? -1 : 1), S.way[1]),
        p = pushed(who.yaw, x, z, this.hard, S.pulls);
      this.other = new Actor(p.name, { x: who.x, z: who.z, yaw: p.yaw, tall: who.tall, mirror: p.mirror }, ...this.after); // prettier-ignore
    }
    this.other?.update(dt);
    return this;
  }
  get theirs() {
    return this.other?.look ?? null;
  }
  get mine() {
    if (this.done) return null;
    const { S, first: a, who } = this,
      b = this.other?.look ?? who,
      tb = who.tall ?? 1,
      ta = a.tall ?? 1;
    return {
      name: S.first,
      t: this.t,
      n: this.n,
      mirror: this.mirror,
      other: part => {
        const v = partOf(this.other && b.plays, part),
          [x, z] = world(b.yaw, v[0] * tb, -v[2] * tb),
          [r, f] = seen(a.yaw, b.x + x - a.x, b.z + z - a.z);
        return [r / ta, (v[1] * tb) / ta, -f / ta];
      },
    };
  }
}

// Down on a knee with a leg that does not carry them, each another way and never still (kneels in medleys.js). As long as they fight, only what the arms leave
// free goes with it: the legs, and the trunk and the head half; otherwise a hand is on the wound.
let BELOW, ARMS;
export class Knees {
  constructor(id) {
    const P = PART;
    BELOW ??= [P.hips, P.thighL, P.thighR, P.shinL, P.shinR, P.footL, P.footR];
    ARMS ??= [[P.armL, P.foreL, P.handL], [P.armR, P.foreR, P.handR]]; // prettier-ignore
    this.id = id;
    this.t = 9 * hash(id, 3, 5611);
    this.rest = 0;
    this.of = {};
  }
  // k: how far down they are, 0 to 1. how: { side: which leg hurts, weak }. busy: whether the arms have something to do; full: [left, right], hands with something in them.
  bend(moves, a, k, how, busy, full, dt) {
    const side = how?.side || this.side || 1;
    if (!this.medley || side !== this.side) {
      this.side = side;
      this.medley = new Medley('kneels', this.id, { part: 'leg', side });
    }
    this.t += dt;
    this.rest += ((busy ? 0 : 1) - this.rest) * (1 - Math.exp(-dt * (busy ? 14 : 2.5)));
    const m = (this.m ??= new Float64Array(a.length));
    pose(this.medley.now(this.t, { weak: how?.weak ?? 0 }), this.t, m, {});
    const w = this.weights ?? (this.weights = Array(a.length).fill(0));
    w.fill(0);
    for (const i of BELOW) w[i] = 1;
    w[PART.chest] = w[PART.head] = 0.35 + 0.5 * this.rest;
    ARMS.forEach((l, i) => l.forEach(q => (w[q] = full[i] ? 0 : this.rest)));
    return moves.mix(a, m, k, w);
  }
}
