// Dogs and cats with lives of their own, on top of what every kept animal does (farmyard.js). A dog goes out with whoever of its house is walking: runs on
// ahead, looks back, waits and goes on, or walks at their heel; noses about; goes after deer and comes back; one whose person is in the ground lies by the
// grave. A cat hunts by day, calls on another cat, gets underfoot, takes a ride on a passing cart, sits by the tavern door, and one here and there is fed
// at a second house. A yard says what there is by { walkers: [{ id, house, x, z }], game: [{ x, z }], graves: [{ x, z }], carts: [{ id, x, y, z, yaw }],
// tavern: [x, z] }; whatever it leaves out never happens.
import { own } from './herds.js';

const far = (a, x, z) => Math.hypot(a.x - x, a.z - z),
  R = (a, b) => a + (b - a) * Math.random(),
  nearest = (l, b, within) =>
    l?.reduce((n, o) => (far(b, o.x, o.z) < (n ? far(b, n.x, n.z) : within) ? o : n), null) ?? null;

// What a creature is like, always the same for the same one.
export const nature = id => ({
  heel: own(id, 61) < 0.35, // stays at their side
  mourns: own(id, 62) < 0.6,
  chaser: own(id, 63) < 0.7,
  two: own(id, 64) < 0.12, // a cat fed at two houses
  rider: own(id, 65) < 0.3,
});

// F: { go(b, dt, x, z, v, low), look(b, dt, a), say(what, b), door(y, house), h(x, z) }. Returns whether it has seen to the animal this time.
export function pets(F, dt, b, y, t) {
  if (b.kind !== 'dog' && b.kind !== 'cat') return false;
  b.nature ??= nature(b.o.id);
  const day = t > 0.03 && t < 0.62;
  return b.kind === 'dog' ? dog(F, dt, b, y, day) : cat(F, dt, b, y, day);
}

function sit(F, dt, b, low = 0) {
  F.go(b, dt, b.x, b.z, 0, low);
  b.lie += (0 - b.lie) * Math.min(1, dt * 4);
}
function lie(F, dt, b) {
  F.go(b, dt, b.x, b.z, 0, 0);
  if (b.v < 0.1) b.lie += (1 - b.lie) * Math.min(1, dt * 1.5);
}
const turnTo = (F, dt, b, o) => {
  b.yaw += Math.atan2(Math.sin(Math.atan2(b.x - o.x, b.z - o.z) - b.yaw), Math.cos(Math.atan2(b.x - o.x, b.z - o.z) - b.yaw)) * Math.min(1, dt * 3); // prettier-ignore
};

function dog(F, dt, b, y, day) {
  // a deer: off after it, barking, and soon back
  if (b.chase) {
    const c = b.chase;
    if ((c.t -= dt) < 0 || far(b, c.from[0], c.from[1]) > 45) {
      b.chase = null;
      b.sated = 40;
      return false;
    }
    if ((b.bark = (b.bark ?? 0) - dt) < 0) {
      b.bark = R(0.4, 0.9);
      F.say('bark', b);
    }
    F.go(b, dt, c.at.x, c.at.z, b.H.run, 0);
    return true;
  }
  b.sated = Math.max(0, (b.sated ?? 0) - dt);
  const master = y.walkers?.find(w => w.house === b.o.house && far(b, w.x, w.z) < 40);
  if (master) {
    const deer = b.nature.chaser && !b.sated && nearest(y.game, b, 24);
    if (deer) {
      b.chase = { at: deer, t: 6, from: [b.x, b.z] };
      return true;
    }
    return walkies(F, dt, b, master);
  }
  b.out = null;
  const grave = day && b.nature.mourns && nearest(y.graves, b, 160);
  if (grave) {
    // it lies there through the day; a passer-by is followed a few steps, and then it goes back
    if (far(b, grave.x, grave.z) > 1.2) F.go(b, dt, grave.x + 0.7, grave.z + 0.5, b.H.walk, 0.1);
    else lie(F, dt, b);
    return true;
  }
  return false;
}

// Out with its person: m is where they are now.
function walkies(F, dt, b, m) {
  const w = (b.out ??= { x: m.x, z: m.z, dx: 0, dz: 0, do: 'with', t: 0 }),
    went = Math.hypot(m.x - w.x, m.z - w.z);
  if (went > 0.3) Object.assign(w, { dx: (m.x - w.x) / went, dz: (m.z - w.z) / went, x: m.x, z: m.z, still: 0 }); // prettier-ignore
  else w.still = (w.still ?? 0) + dt;
  const d = far(b, m.x, m.z),
    pace = d > 9 ? b.H.run * 0.8 : d > 3 ? 2.6 : 1.5;
  if (b.nature.heel) {
    const to = { x: m.x + w.dz * 0.7, z: m.z - w.dx * 0.7 };
    if (far(b, to.x, to.z) > 0.5) F.go(b, dt, to.x, to.z, pace, 0);
    else sit(F, dt, b);
    return true;
  }
  w.t -= dt;
  if (w.do === 'ahead') {
    const to = { x: m.x + w.dx * w.reach, z: m.z + w.dz * w.reach };
    F.go(b, dt, to.x, to.z, b.H.run * 0.55, 0);
    if (far(b, to.x, to.z) < 1 || w.t < 0) Object.assign(w, { do: 'wait', t: 12 });
  } else if (w.do === 'wait') {
    // looks back, and goes on when they are nearly up with it
    sit(F, dt, b);
    turnTo(F, dt, b, m);
    if (d < 3 || w.t < 0) Object.assign(w, { do: 'with', t: R(1, 5) });
  } else if (w.do === 'sniff') {
    sit(F, dt, b, 0.55);
    if (w.t < 0 || d > 11) w.do = 'with';
  } else {
    const to = { x: m.x + w.dx * 1.5 + w.dz * 0.8, z: m.z + w.dz * 1.5 - w.dx * 0.8 };
    if (far(b, to.x, to.z) > 0.6) F.go(b, dt, to.x, to.z, pace, 0);
    else sit(F, dt, b);
    if (w.t < 0 && d < 5) {
      const r = Math.random();
      if (r < 0.55 && w.still < 1) Object.assign(w, { do: 'ahead', t: 7, reach: R(6, 14) });
      else if (r < 0.85) Object.assign(w, { do: 'sniff', t: R(1.5, 4) });
      else w.t = 2;
    }
  }
  return true;
}

function cat(F, dt, b, y, day) {
  const l = b.life;
  if (l?.do === 'ride') {
    const c = y.carts?.find(c => c.id === l.cart);
    l.t -= dt;
    if (!c || l.t < 0) {
      b.life = null;
      b.riding = false;
      if (c) [b.x, b.z] = [c.x + 1.2, c.z];
      b.y = F.h(b.x, b.z);
      return false;
    }
    // up on the load, looking about
    Object.assign(b, { x: c.x + Math.sin(c.yaw) * 1.7, z: c.z + Math.cos(c.yaw) * 1.7, y: (c.y ?? F.h(c.x, c.z)) + 0.85, yaw: c.yaw, v: 0, riding: true }); // prettier-ignore
    F.look(b, dt, Math.sin(l.t));
    return true;
  }
  if (!day) return (b.life = null), false;
  if (!l || (l.t -= dt) < 0) b.life = choose(F, b, y);
  const n = b.life;
  if (n.do === 'idle') return false;
  if (n.do === 'hunt') {
    // creeping, stock still, and the pounce
    if (n.pounce > 0) {
      n.pounce -= dt;
      F.go(b, dt, n.x, n.z, 3.2, 0.2);
      b.hop = Math.max(0, Math.sin((n.pounce / 0.5) * Math.PI)) * 0.25;
    } else if (far(b, n.x, n.z) > 1.6) F.go(b, dt, n.x, n.z, 0.45, 0.45);
    else {
      sit(F, dt, b, 0.5);
      if ((n.still = (n.still ?? R(1, 3)) - dt) < 0) Object.assign(n, { pounce: 0.5, still: R(2, 5), x: n.x + R(-2, 2), z: n.z + R(-2, 2) }); // prettier-ignore
    }
    return true;
  }
  if (n.do === 'cart') {
    const c = y.carts?.find(c => c.id === n.cart);
    if (!c || far(b, c.x, c.z) > 20) return (b.life = null), false;
    if (far(b, c.x, c.z) < 2.4) b.life = { do: 'ride', cart: c.id, t: R(25, 60) };
    else F.go(b, dt, c.x, c.z, b.H.run, 0);
    return true;
  }
  if (n.do === 'under') {
    const w = y.walkers?.find(w => w.id === n.who);
    if (!w || far(b, w.x, w.z) > 15) return (b.life = null), false;
    // round their ankles
    const a = n.t * 2.2;
    F.go(b, dt, w.x + Math.sin(a) * 0.55, w.z + Math.cos(a) * 0.55, 1.8, 0);
    return true;
  }
  // somewhere to be: go there, and settle
  if (far(b, n.x, n.z) > 0.5) F.go(b, dt, n.x, n.z, b.H.walk, 0);
  else if (n.lie) lie(F, dt, b);
  else sit(F, dt, b);
  return true;
}

// What it does next.
function choose(F, b, y) {
  const r = Math.random(),
    cart = b.nature.rider && nearest(y.carts, b, 14),
    walker = nearest(y.walkers, b, 8),
    home = F.door(y, b.o.house);
  if (cart && r < 0.6) return { do: 'cart', cart: cart.id, t: 8 };
  if (walker && r < 0.15) return { do: 'under', who: walker.id, t: R(4, 9) };
  if (r < 0.45) {
    const at = y.store ? [y.x + y.store.x, y.z + y.store.z] : home;
    return { do: 'hunt', x: at[0] + R(-5, 5), z: at[1] + R(-5, 5), t: R(15, 40) };
  }
  if (b.nature.two && r < 0.65) {
    // the other house, where there is a saucer too
    const at = F.door(y, b.o.house + 2);
    return { do: 'there', x: at[0] + 0.6, z: at[1], t: R(30, 70) };
  }
  if (y.tavern && r < 0.72) return { do: 'there', x: y.tavern[0] + R(-1, 1), z: y.tavern[1], lie: true, t: R(30, 80) }; // prettier-ignore
  return { do: 'idle', t: R(10, 30) };
}
