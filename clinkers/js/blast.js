// What a bang sounds like from somewhere else in the mountain. It comes along the ways, not through the rock: from the last bend one can see to,
// as far off as the way is long, and with every turn less of the crack is left, until there is only a thud. The low part hardly fades in a tunnel.
// How much is lost to the walls is Sabine's rule for ducts, 1.05 a^1.4 P/S decibels a metre, with what was measured on rock in mines for a
// (M. J. Howes, Noise control in underground mining: 0.05 at 63 Hz, 0.15 at 1000 Hz), for a way about 1.2 m across.
import { place, C } from './rock.js';

const loss = a => (1.05 * a ** 1.4 * 4) / 1.2, // decibels a metre
  LOW = loss(0.05),
  HIGH = loss(0.15),
  BEND = [0.7, 4], // decibels at a turn: low, high
  SIZE = 5, // metres within which it is as loud as it gets
  REACH = 90; // metres from the hole at which nothing is left of it out of doors

const down = db => 10 ** (-db / 20);

// How it comes from cell `from` to cell `to`: { metres, turns, at: where it seems to be, thud, crack }, each 0..1. Null when there is no way.
export function carried(rock, from, to) {
  from = rock.near(from, 4); // it may have gone off in the air
  const l = from >= 0 && rock.route(to, from);
  if (!l) return null;
  let metres = 0,
    turns = 0,
    seen = 0,
    first = l.length - 1;
  for (let i = 1; i < l.length; i++) {
    const a = place(l[i - 1]),
      b = place(l[i]);
    metres += C * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    if (i - seen > 2 && !rock.sight(l[i], l[seen])) {
      if (!turns++) first = i - 1;
      seen = i - 1;
    }
  }
  const wide = 1 / (1 + metres / SIZE / 3); // some of it goes off into every hall on the way
  return {
    metres,
    turns,
    at: l[first],
    thud: wide * down(LOW * metres + BEND[0] * turns),
    crack: wide * down(HIGH * metres + BEND[1] * turns),
  };
}
// The same out of doors, so many metres from a hole that it comes out of. `calm`: 1 on a still night, 0 in a gale or a wood in full leaf.
export function outside(way, metres, calm = 1) {
  const k = (Math.max(0, 1 - metres / REACH) * (0.35 + 0.65 * calm)) / (1 + metres / 8);
  return { ...way, thud: 0.6 * way.thud * k, crack: 0.25 * way.crack * k * down(metres * 0.1) };
}
// Through the rock, from the mountain next to this one: felt more than heard.
export const through = { metres: 60, turns: 9, thud: 0.04, crack: 0 };

// sound: base/sound.js; way: from the above; big: 1 is a potful; pan -1..1. A phone cannot play what is really in it, so there is a little above that.
export function bang(sound, { metres, thud, crack }, big = 1, pan = 0) {
  const c = sound.ctx;
  if (!c || thud * big < 0.01) return;
  const t = c.currentTime + 0.01 + metres / 340,
    far = Math.min(1, metres / 40),
    put = c.createStereoPanner(),
    wet = c.createGain();
  put.pan.value = pan * (0.3 + 0.7 * (1 - far));
  wet.gain.value = 0.25 + 0.5 * far;
  put.connect(sound.out);
  put.connect(wet).connect(sound.verb);
  const part = (v, up, len, make) => {
    if (v < 0.003) return;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + up);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    const s = make();
    s.to.connect(g).connect(put);
    s.from.start(t);
    s.from.stop(t + len + 0.05);
  };
  const noise = (type, hz, end, len) => () => {
    const from = c.createBufferSource(),
      to = c.createBiquadFilter();
    from.buffer = sound.noise;
    to.type = type;
    to.frequency.setValueAtTime(hz, t);
    to.frequency.exponentialRampToValueAtTime(end, t + len);
    return { from, to: from.connect(to) };
  };
  // the push of it
  part(0.9 * thud * big, 0.006 + 0.03 * far, 0.5 + 0.3 * far, () => {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(95, t);
    o.frequency.exponentialRampToValueAtTime(34, t + 0.35);
    return { from: o, to: o };
  });
  // what the ways make of it, rolling on
  part(1.5 * thud * big, 0.01 + 0.05 * far, 0.9 + 1.2 * far, noise('lowpass', 420 - 170 * far, 80, 1));
  // and the crack, for whoever is near
  part(1.3 * crack * big, 0.002, 0.22, noise('highpass', 700, 300, 0.2));
}
