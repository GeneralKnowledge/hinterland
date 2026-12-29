// People who live off the land, where no road goes: what each of them has to fetch, make and carry on a day, and which way they go for it.
// Water from the nearest bank, sticks from the wood, what was in the snares, a hide to be scraped, a net to be mended, charcoal or skins down to the
// road to be sold. Every load comes from somewhere and is put down somewhere. What they do follows from the date alone, as in loners.js, which asks
// plan() for the day of each of them; paths.js asks trodden() for the ways they wear.
//   place in a day: { t: when they set off for it, p: [x, z], act: what they do there, carry: what they have in their hands on the way, yaw, seat, gear, in }
import { GEAR } from 'base/crowd.js';
import { hash, noise } from 'base/random.js';
import { sample, out, water } from './map.js';
import { place, rim } from './millpond.js';

const WALK = 1.25,
  FAR = 130, // as far as anybody goes for water
  D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  { cos, sin, max, min, floor, ceil } = Math;

// ------------------------------------------------------------------ the ways about a house
// A way over dry ground that is not too steep, bent a little as feet bend it, or null.
export function way(a, b, k = 0) {
  const d = D(a, b),
    n = max(1, ceil(d / 9)),
    [ux, uz] = [(b[0] - a[0]) / (d || 1), (b[1] - a[1]) / (d || 1)];
  for (const wide of [1, -1, 2.2, -2.2, 0]) {
    const l = [];
    let ok = true,
      was = sample(...a);
    for (let i = 0; i <= n && ok; i++) {
      const u = i / n,
        side = wide * sin(u * Math.PI) * min(7, d * 0.1) * (0.6 + 0.7 * noise(u * 2, k, 1981)),
        p = [a[0] + ux * d * u - uz * side, a[1] + uz * d * u + ux * side],
        y = sample(...p);
      if (i && (Math.abs(y - was) > (D(p, l.at(-1)) || 1) * 0.55 || (i < n && water(...p) > y - 0.05)))
        ok = false;
      was = y;
      l.push(p);
    }
    if (ok) return l;
  }
  return null;
}
const dry = p => (water(...p) < sample(...p) - 0.1 ? p : null);
// From the front of a house: [p, ...], ending on the bank where one can kneel and reach the water, or null if there is none near enough.
function toWater(e, from) {
  for (let r = 6; r < FAR; r += 5)
    for (let i = 0, n = 10 + floor(r / 5); i < n; i++) {
      const a = (i / n) * 6.283 + e.o.k,
        x = from[0] + cos(a) * r,
        z = from[1] + sin(a) * r;
      if (water(x, z) < sample(x, z) + 0.05) continue;
      // back towards the house until it is dry underfoot
      let q = 0;
      while (q < 5 && water(x - cos(a) * q, z - sin(a) * q) > sample(x - cos(a) * q, z - sin(a) * q) - 0.06)
        q += 0.25;
      const l = q < 5 && way(from, [x - cos(a) * (q + 0.25), z - sin(a) * (q + 0.25)], e.o.k);
      if (l) return { l, yaw: Math.atan2(-cos(a), -sin(a)) };
    }
  return null;
}
// Where one of them goes for sticks: three places in the wood, each at the end of a way. An early stretch is common to all of them.
function toWood(e, from) {
  const l = [],
    trees = p => (sample(...p), out.hue > 0.25);
  for (let i = 0; i < 36 && l.length < 3; i++) {
    const a = e.o.k + (i % 2 ? -1 : 1) * 0.5 * (i % 13),
      r = 34 + 30 * hash(e.o.k, i, 1982) + (i > 11 ? 35 : 0),
      end = [from[0] + cos(a) * r, from[1] + sin(a) * r],
      q = (trees(end) || i > 29) && way(from, end, e.o.k + i);
    if (q) l.push(q);
  }
  return l;
}
export function ground(e) {
  if (e.ground) return e.ground;
  const q = e.end ?? e.stack,
    front = e.to(q.door[0], q.door[1] - 1.6);
  return (e.ground = {
    front,
    water: e.o.kind === 'fish' ? null : toWater(e, front),
    wood: e.o.kind === 'mill' || e.o.kind === 'wheel' ? [] : toWood(e, front),
  });
}
// The ways that somebody in this house takes nearly every day: [[id, points, how bare]].
export function trodden(e) {
  const g = ground(e),
    q = e.end ?? e.stack,
    at = s => e.to(s[0], s[1]),
    l = [];
  if (g.water) l.push(['water', g.water.l, 0.85]);
  g.wood.forEach((w, i) => l.push(['wood' + i, w, i ? 0.32 : 0.55]));
  for (const k of ['chop', 'hide', 'net', 'rack', 'saw', 'rake', 'pot', 'bed', 'sacks', 'pole', 'wood'])
    if (q[k]) l.push([k, [g.front, at(q[k])], 0.6]);
  if (e.privy) l.push(['privy', e.privy.way, 0.7]);
  return l;
}

// ------------------------------------------------------------------ a day, one thing after another
class Day {
  constructor(secs, at) {
    this.l = [{ t: -1, p: at, in: true }];
    this.at = at;
    this.t = 0;
    this.speed = WALK * secs; // metres in a day of walking
  }
  // Goes there and does something for so long, a share of the day. more.till: until then instead.
  go(p, stay = 0, { till, ...more } = {}) {
    this.l.push({ t: this.t, p, ...more });
    this.t += D(this.at, p) / this.speed + stay;
    if (till) this.t = max(this.t, till);
    this.at = p;
    return this;
  }
  along(l, more) {
    for (const p of l) this.go(p, 0, more);
    return this;
  }
  wait(t) {
    this.t = max(this.t, t);
    return this;
  }
  // Is there time for it before then?
  fits(l, till, stay = 0.02) {
    let d = 0;
    for (let i = 1; i < l.length; i++) d += D(l[i], l[i - 1]);
    return this.t + (2 * d) / this.speed + stay < till;
  }
}
const back = l => [...l].reverse();

export function plan(loners, e, i, date) {
  const { o } = e,
    { g } = loners,
    h = q => hash(o.k + i * 31, q + 10 * (date % 97), 1533),
    q = e.end ?? e.stack,
    spot = (s, dx = 0, dz = 0) => e.to(s[0] + dx, s[1] + dz),
    face = (p, s) => e.yawTo(p, s),
    door = spot(q.door),
    { front, water: W, wood } = ground(e),
    d = new Day(loners.secs, door),
    seat = q.seat && spot(q.seat),
    sit = (stay, act = 'sitting-idle', more = {}) =>
      d.go(seat, stay, { act, seat: 'bench', yaw: o.yaw, ...more });
  // Two buckets down to the water and back, and the full ones set down at the door.
  const fetch = () => {
    if (!W || !d.fits(W.l, 0.7)) return;
    d.along(W.l, { carry: 'buckets' });
    d.go(W.l.at(-1), 0.008, { act: 'fixing-kneeling', yaw: W.yaw });
    d.along(back(W.l), { carry: 'buckets' });
    d.go(door, 0.004, { carry: 'buckets', act: 'pick-up', yaw: o.yaw + Math.PI });
  };
  // Out for sticks: one is picked up here and one there, the bundle is tied, and home it goes on somebody's back.
  const sticks = (to, n = 0, where) => {
    const w = wood[(date + n) % (wood.length || 1)];
    if (!w || !d.fits(w, 0.66, 0.05)) return false;
    const end = w.at(-1);
    d.along(w);
    for (let k = 0; k < 4; k++) {
      const a = 6.283 * h(50 + k + 5 * n),
        r = 2.5 + 3.5 * h(60 + k + 5 * n);
      d.go(dry([end[0] + cos(a) * r, end[1] + sin(a) * r]) ?? end, 0.004 + 0.003 * h(70 + k), {
        act: 'pick-up',
        carry: k > 1 ? 'armful' : undefined,
        yaw: a + 2,
      });
    }
    d.go(end, 0.007, { act: 'bundle', carry: 'armful', yaw: h(80) * 6 });
    d.along(back(w), { carry: 'faggot' });
    d.go(to, 0.005, { carry: 'faggot', act: 'pick-up', yaw: where && face(to, where) });
    return true;
  };
  // What they have to spare goes down the path to the road, and somebody comes back a good while later with what it fetched.
  const market = (load, days, by) => {
    if (!o.trail || (date + o.k) % days || !d.fits(o.trail, 0.62, 0.16)) return false;
    d.along(o.trail, { carry: load });
    d.go(o.trail.at(-1), 0.02, { act: 'idle-talking', carry: load });
    d.l.push({ t: d.t, p: d.at, in: true }); // on along the road, and out of sight
    d.wait(max(d.t + 0.1, by));
    d.along(back(o.trail), { carry: 'basket' });
    d.go(door, 0.004, { carry: 'basket', act: 'interact', yaw: o.yaw + Math.PI });
    return true;
  };

  // Round to the back, first thing in the morning; behind a bush one is seen, if only from behind.
  const visit = () => {
    const { privy: v } = e;
    if (!v) return;
    d.along(v.way);
    if (v.sort === 'hut' || v.sort === 'wattle') {
      d.go([v.x, v.z]);
      d.l.push({ t: d.t, p: d.at, in: true });
      d.t += 0.004 + 0.004 * h(90);
    } else d.go([v.x, v.z], 0.004, { act: 'idle-listening', yaw: v.yaw + Math.PI });
    d.along(back(v.way));
  };
  if (o.kind !== 'wheel' && !(o.kind === 'fish' && !i)) (d.wait(0.006 + 0.024 * i), visit());

  if (o.kind === 'fish') {
    const end = e.to(q.x, q.z + 0.7),
      rack = spot(q.rack),
      net = spot(q.net),
      woods = spot(q.wood),
      T = loners.edge.hours(e, date),
      low = o.yaw,
      mend = (stay, till) => d.go(net, stay, { act: 'mend', seat: 'stool', yaw: face(net, q.netAt), till });
    if (!i) {
      d.wait(T[0] - D(door, end) / d.speed - 0.004);
      d.go(end, 0, { carry: 'basket' }).wait(T[0]);
      d.l.push({ t: T[0], p: end, boat: true });
      d.wait(T[5]);
      d.l.push({ t: T[5], p: end });
      d.t += 0.002;
      // the basket in the shallows, on the way up from the boat
      for (const s of g.traps?.round(e, date) ?? []) {
        d.l.push({ t: max(d.t, s.off), p: [s.x, s.z], act: 'fixing-kneeling' });
        d.t = max(d.t, s.till);
        d.at = [s.x, s.z];
      }
      d.go(rack, 0.022, { carry: 'catch', act: 'tie', yaw: face(rack, q.rackAt) });
      mend(0.03, 0.62);
      visit();
    } else {
      d.wait(0.03 + 0.02 * h(1));
      d.go(end, 0.02, { act: 'idle-foldarms', yaw: low });
      d.go(end, 0.006, { act: 'fixing-kneeling', carry: 'bucket', yaw: low });
      d.go(door, 0.02, { carry: 'bucket', act: 'sweep', yaw: low });
      if (!market('basket', 3, 0.4)) {
        mend(0.06);
        sticks(woods, 0, [q.wood[0], q.wood[1] + 1]);
        d.go(woods, 0.05, { act: 'split', yaw: low + Math.PI });
      }
      if (d.t < 0.36) sit(0.05, 'bread');
      mend(0.02, T[4] - 0.012);
      d.go(end, 0, { act: 'idle-listening', yaw: low }).wait(T[5] + 0.012);
      d.go(rack, 0.03, { carry: 'basket', act: 'tie', yaw: face(rack, q.rackAt) + 0.8 });
    }
    d.wait(0.655 + 0.01 * i);
    d.go(i ? spot(q.seat, 0.7) : seat, 0.03, { act: 'sup', seat: 'bench', yaw: low });
    d.go(i ? spot(q.seat, 0.7) : seat, 0, {
      act: i || h(9) < 0.5 ? 'sitting-idle' : 'whittle',
      seat: 'bench',
      yaw: low,
    }).wait(0.735 + 0.02 * h(4));
  } else if (o.kind === 'coal') {
    // One sees to the stack all day and half the night. They saw together, carry the lengths over, and rake out what has gone cold.
    const saw = e.to(q.saw[0] + 0.5 * i, q.saw[1] - 2.9 * i),
      rake = spot(q.rake),
      fire = { seat: 'stool', yaw: face(seat, q.fireAt) },
      mine = i ? spot(q.seat, 0, 1) : seat,
      look = (n, stay = 0.03) => {
        const p = spot(q.round[(n + date) % 4]);
        d.go(p, stay, { act: n % 2 ? 'fixing-kneeling' : 'idle-foldarms', yaw: face(p, q.stackAt) });
      },
      carry = n => {
        // lengths of wood from where they were sawn to where the stack is
        for (let k = 0; k < n; k++) {
          const p = spot(q.round[(k + date) % 4]);
          d.go(saw, 0.004, { act: 'pick-up', yaw: face(saw, q.sawAt) });
          d.go(p, 0.004, { carry: 'armful', act: 'pick-up', yaw: face(p, q.stackAt) });
        }
      };
    d.wait(0.02 + 0.03 * i + 0.01 * h(1));
    if (i) {
      fetch();
      d.go(mine, 0.02, { act: 'sup', ...fire });
    } else {
      d.go(mine, 0.03, { act: 'sup', ...fire });
      look(0);
    }
    d.wait(0.14 + 0.004 * i)
      .go(saw, 0, { act: 'saw', yaw: face(saw, q.sawAt) })
      .wait(0.24);
    if (i) carry(4);
    else look(1);
    if (i && market('sack', 3, 0.52)) {
      // gone until the afternoon
    } else {
      d.go(mine, 0.03, { act: 'bread', ...fire });
      if (i) sticks(saw, 0, q.sawAt);
      else d.go(rake, 0.06, { act: 'rake', yaw: face(rake, q.rakeAt) });
      d.wait(0.42).go(saw, 0.05, { act: 'saw', yaw: face(saw, q.sawAt) });
      if (!i) carry(3);
      else d.go(rake, 0.03, { act: 'rake', yaw: face(rake, q.rakeAt) });
    }
    look(2 + i, 0.03);
    d.wait(0.58 + 0.01 * i).go(mine, 0.03, { act: 'sup', ...fire });
    d.go(mine, 0, {
      act: i ? 'sitting-idle' : 'whittle',
      ...fire,
      yaw: face(mine, q.fireAt),
    });
    d.wait(0.7);
    if (!i) {
      look(3, 0.1); // somebody is always up
      look(0, 0.1);
      look(1, 0.2);
      return d.l;
    }
  } else if (o.kind === 'mill') {
    const sacks = spot(q.sacks),
      pole = spot(q.pole),
      turn = { act: 'interact', yaw: face(pole, [-1, q.pole[1] + 0.1]) },
      heave = n => {
        for (let k = 0; k < n; k++) {
          d.go(sacks, 0.005, { act: 'pick-up', yaw: face(sacks, [1.5, q.deep + 2.5]) });
          d.go(door, 0, { carry: 'sack' });
          d.l.push({ t: d.t, p: door, in: true });
          d.t += 0.012;
        }
      };
    d.wait(0.02 + 0.02 * h(1));
    fetch();
    d.go(pole, 0.03, turn);
    heave(4);
    d.wait(0.2 + 0.03 * h(2)).go(door, 0.03, { act: 'sweep', yaw: o.yaw + Math.PI });
    sit(0.05, 'bread');
    heave(3);
    d.wait(0.43).go(sacks, 0.05, { act: 'tie', yaw: face(sacks, [1.5, q.deep + 2.5]) });
    d.go(pole, 0.05, turn);
    d.wait(0.6);
  } else if (o.kind === 'wheel') {
    // One lifts the gate in the morning and shuts it at dusk, looks at it in between, and keeps the pond from silting up. The other has the
    // sacks, and the eels.
    const gate = spot(q.gate),
      sacks = spot(q.sacks),
      [T0, T1] = loners.gate(e, date),
      lift = { act: 'interact', yaw: face(gate, [q.gate[0], q.gate[1] + 4]) },
      pile = { yaw: face(sacks, [q.sacks[0], -q.deep]) },
      bank = place(o, 9, rim(o, 9)),
      over = place(o, 9, 0),
      look = Math.atan2(bank[0] - over[0], bank[1] - over[1]),
      go = D(door, gate) / d.speed,
      inside = stay => (d.go(door), d.l.push({ t: d.t, p: door, in: true }), (d.t += stay)),
      heave = n => {
        for (let k = 0; k < n; k++) {
          d.go(sacks, 0.005, { act: 'pick-up', ...pile });
          d.go(door, 0, { carry: 'sack' });
          d.l.push({ t: d.t, p: door, in: true });
          d.t += 0.012;
        }
      };
    if (!i) {
      d.wait(T0 - go).go(gate, 0.012, lift);
      d.go(door, 0.03, { act: 'sweep', yaw: o.yaw + Math.PI });
      inside(0.05);
      // what the brook brings down is dug out at the edge and carried away
      d.wait(0.18);
      for (let k = 0; k < 3; k++) {
        d.go(bank, 0.018, { act: 'shovel-dig', yaw: look });
        d.go(sacks, 0.004, { carry: 'hamper', act: 'pick-up', yaw: pile.yaw + 1.6 });
      }
      d.go(gate, 0.012, { act: 'idle-listening', yaw: lift.yaw });
      sit(0.05, 'bread');
      inside(0.04);
      d.go(sacks, 0.05, { act: 'tie', ...pile });
      sit(0.04, 'whittle');
      d.wait(T1 - go).go(gate, 0.012, lift);
    } else {
      d.wait(0.05 + 0.02 * h(3));
      heave(3);
      d.go(bank, 0.02, { carry: 'bucket', act: 'kneel', yaw: look });
      d.go(door, 0.004, { carry: 'catch', act: 'interact', yaw: o.yaw + Math.PI });
      inside(0.06);
      sit(0.05, 'bread');
      heave(4);
      d.go(sacks, 0.06, { act: 'tie', ...pile });
      d.go(door, 0.02, { act: 'sweep', yaw: o.yaw + Math.PI });
      sit(0.05, 'whittle');
      d.wait(0.58 + 0.02 * h(4))
        .go(bank, 0, { act: 'sit-ground-idle', yaw: look })
        .wait(0.7);
    }
  } else {
    const yard = spot(q.door, 0, -4.5),
      chop = spot(q.chop),
      hide = spot(q.hide),
      spear = { gear: GEAR.spear };
    d.wait(0.012 + 0.02 * h(1));
    d.go(yard, 0.008, { act: 'idle-subtle', ...spear });
    // first to the snares, every morning, and then home with what was in them
    const line = g.traps?.round(e, date) ?? [];
    for (const s of line) {
      d.l.push({ t: max(s.off, d.t), p: [s.x + 0.5, s.z], act: 'fixing-kneeling', ...spear });
      d.t = max(d.t, s.till);
      d.at = [s.x + 0.5, s.z];
    }
    if (line.length) d.go(hide, 0.006, { carry: 'catch', act: 'tie', yaw: face(hide, q.hideAt) });
    fetch();
    const sold = market('hamper', 5, 0.42),
      round = sold || h(2) < 0.12 ? null : loners.round(e, date, yard);
    if (round) {
      d.go(yard, 0, spear);
      for (const [n, p] of round.entries()) {
        const k = h(20 + n);
        // half way round is where the bread in the bag is eaten
        if (n === 6) {
          d.go(p, 0.02, { ...spear, act: 'munch', yaw: k * 60 });
          continue;
        }
        d.go(p, k < 0.5 ? 0.007 + 0.012 * k : 0, {
          ...spear,
          act: k < 0.3 ? 'kneel' : k < 0.5 ? 'idle-listening' : undefined,
          yaw: k < 0.5 ? k * 60 : undefined,
        });
      }
      d.go(hide, 0.006, { gear: GEAR.pack, act: 'tie', yaw: face(hide, q.hideAt) });
    } else if (!sold) sit(0.04, 'bread');
    d.go(hide, 0.05, { act: 'scrape', yaw: face(hide, q.hideAt) });
    if (sticks(chop, 0, q.chopAt) || d.t < 0.6)
      d.go(chop, 0.045, { act: 'split', yaw: face(chop, q.chopAt) });
    if (d.t < 0.6) {
      d.go(chop, 0.003, { act: 'pick-up', yaw: face(chop, q.chopAt) });
      d.go(door, 0.004, { carry: 'armful', act: 'pick-up', yaw: o.yaw + Math.PI });
    }
    if (d.t < 0.56) sit(0.03);
    if (d.t < 0.6) d.go(hide, 0.03, { act: 'scrape', yaw: face(hide, q.hideAt) });
    d.wait(0.6);
    sit(0, 'whittle');
    d.wait(0.75 + 0.02 * h(3));
  }
  d.go(door, 0, { in: true });
  return d.l;
}
// What somebody is at who is indoors, from the list of their day: something to eat before they go out and when they have come home, and then the fire and bed.
// k: which of the list; part: the time of day; since: when they came in
export function within(l, k, part, since, secs) {
  if (l[k + 1] && (l[k + 1].t - part) * secs < 4) return 'leave';
  if (!k) return l[1] && l[1].t - part < 0.024 ? 'table' : 'sleep';
  if (k < l.length - 1) return part > 0.22 && part < 0.38 ? 'table' : 'hearth';
  return part - since < 0.03 ? 'table' : part - since < 0.07 && part < 0.85 ? 'hearth' : 'sleep';
}
// Before the healer goes out in the morning: { l, t: when that is done }
export function morning(loners, e) {
  const { water: W } = ground(e),
    d = new Day(loners.secs, e.to(...e.stack.door));
  d.t = 0.012;
  if (!W || !d.fits(W.l, 0.12)) return { l: [], t: 0.03 };
  d.along(W.l, { carry: 'bucket' });
  d.go(W.l.at(-1), 0.006, { act: 'fixing-kneeling', yaw: W.yaw });
  d.along(back(W.l), { carry: 'bucket' });
  d.go(e.to(...e.stack.pot), 0.004, {
    carry: 'bucket',
    act: 'interact',
    yaw: e.yawTo(e.to(...e.stack.pot), e.stack.potAt),
  });
  return { l: d.l.slice(1), t: d.t + 0.002 };
}
