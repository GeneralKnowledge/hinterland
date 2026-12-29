// The whole film as a list of shots: the island (ages.js), the towns (town.js), the war (war.js). A shot is
//   { name, part, seconds, say: [[from, to, words]], begin(w), step(w, t, dt), draw(w, t) → { focus, ... } }     w: what main.js holds, { ages, town, war, lens, clock, size }
// A shot of the war may end a little sooner: when done(w, t) says so. fade: seconds in which it grows out of the shot before it.
import { curve } from 'megacity/js/film.js';
import { smooth, lerp } from 'base/random.js';
import { ARRIVES } from './ages.js';
import { FIELD } from './war.js';

const { sin, cos, hypot, min, max, PI } = Math;
export const millions = age => ((age /= 1e6) < 0.05 ? '' : age < 1 ? `${Math.round(age * 20) * 50},000 years`.replace(/^0,/, '') : `${age.toFixed(1)} million years`); // prettier-ignore

// ---- the towns. Rows of [second, year, x, y, z of the eye, x, y, z of what it looks at, opening, time of the day]
const over = (x, z, r, a, h, X = x, Z = z, y = 8) => [x + sin(a) * r, h, z + cos(a) * r, X, y, Z],
  O = [-345, -165],
  L = [345, 45];
const TOWNS = [
  {
    name: 'ashore',
    fade: 0.9,
    seconds: 8.5,
    keys: [
      [0, 0, ...ARRIVES.eye, ...ARRIVES.at, ARRIVES.fov, 0.13],
      [4.6, 4, ...over(...O, 290, 0.75, 150), 42, 0.14],
      [8.5, 19, ...over(...O, 170, 0.35, 74), 44, 0.15],
    ],
    say: [[2.6, 8, 'A few houses by a ford']],
  },
  {
    name: 'paths',
    seconds: 9,
    keys: [
      [0, 19, ...over(-330, -150, 120, 0.2, 46), 46, 0.16],
      [9, 76, ...over(-340, -160, 185, -0.85, 98), 46, 0.22],
    ],
    say: [[0.7, 7.8, 'Wherever people walk twice, there is a path. Where paths cross, somebody sells bread']],
  },
  {
    name: 'other',
    seconds: 8,
    keys: [
      [0, 62, ...over(330, 40, 190, 0.5, 84), 44, 0.27],
      [8, 122, ...over(345, 55, 285, 1.25, 150), 44, 0.31],
    ],
    say: [[0.7, 7, 'Half a morning’s walk down the river, others have had the same idea']],
  },
  {
    name: 'walls',
    seconds: 9.5,
    keys: [
      [0, 126, ...over(-215, -100, 118, 1.5, 40, -250, -110), 48, 0.12],
      [9.5, 151, ...over(-225, -100, 175, 0.75, 78, -290, -130), 48, 0.16],
    ],
    say: [
      [0.6, 4.4, 'Raiders come, and burn what has no wall'],
      [5, 9, 'So the walls go up'],
    ],
  },
  {
    name: 'road',
    seconds: 9.5,
    keys: [
      [0, 150, -250, 88, 215, -120, 10, -40, 50, 0.2],
      [9.5, 183, 230, 120, 330, 60, 10, 0, 50, 0.3],
    ],
    say: [[0.8, 8.4, 'Year after year the road between them fills, from both ends']],
  },
  {
    name: 'two',
    seconds: 10,
    keys: [
      [0, 183, 60, 520, 1010, 0, 0, 0, 44, 0.4],
      [6.5, 194, -110, 390, 930, 0, 0, 20, 44, 0.462],
      [10, 194, -150, 370, 900, 5, 0, 30, 43, 0.47],
    ],
    say: [
      [0.8, 4.8, 'Osterford and Langemouth. Fifteen hundred homes, and one river'],
      [5.6, 9.4, 'There is no longer enough of it for both'],
    ],
  },
].map(s => {
  const at = s.keys[0].slice(1).map((_, i) => curve(s.keys.map(k => k[0]), s.keys.map(k => k[i + 1]))); // prettier-ignore
  return {
    ...s,
    part: 'towns',
    draw(w, t) {
      const [year, x, y, z, X, Y, Z, fov, T] = at.map(f => f(min(t, s.seconds)));
      w.town.show(year);
      const k = 0.0011 * hypot(X - x, Y - y, Z - z),
        c = w.clock;
      w.town.look([x, y, z], [X + k * sin(c * 0.7), Y + k * sin(c * 0.53 + 1), Z + k * cos(c * 0.61)], fov);
      w.town.light(T, 1);
      return { focus: hypot(X - x, Y - y, Z - z), stop: 16, grade: T > 0.4 ? 'gold' : 'film', count: `Year ${Math.floor(year)}` }; // prettier-ignore
    },
  };
});

// ---- the war. Metres to the right of him, up, and ahead of him, whichever way he may turn
const DAWN = 0.075,
  rel = (o, [r, u, f], a = FIELD.yaw) => [o.x + cos(a) * r - sin(a) * f, o.y + u, o.z - sin(a) * r - cos(a) * f]; // prettier-ignore
const shaken = (p, c, k) => [p[0] + k * (sin(c * 7.1) + 0.6 * sin(c * 13.7)), p[1] + k * (sin(c * 8.3 + 1) + 0.6 * sin(c * 17.1)), p[2] + k * sin(c * 6.1 + 2)]; // prettier-ignore
// from, to: [eye, look, opening]. on: 'him' the camera goes with him, 'face' and turns with him; 'spot' it stays where he was when the shot began. shake: how much a hand holds it
const war = ({ name, seconds, from, to = from, on = 'him', shake = 0.01, rate = () => 1, T = DAWN, dull = 0.12, stop = 4, grade = 'film', begin, focus, ...more }) => ({ name, part: 'war', seconds, ...more, // prettier-ignore
  begin(w) {
    begin?.(w);
    w.spot = null;
    if (w.town.settled === null) {
      w.town.show(194);
      w.town.settle();
    }
  },
  step(w, t, dt) {
    w.war.update(dt * rate(t));
  },
  draw(w, t, dt = 0) {
    const him = w.war.at(dt),
      o = on !== 'spot' ? him : (w.spot ??= { x: him.x, y: him.y, z: him.z }),
      k = smooth(0, 1, t / seconds) * 0.6 + 0.4 * (t / seconds),
      mix = (a, b) => a.map((v, i) => lerp(v, b[i], k)),
      a = on === 'face' ? him.yaw : FIELD.yaw,
      eye = shaken(rel(o, mix(from[0], to[0]), a), w.clock, shake * 0.35),
      look = shaken(rel(o, mix(from[1], to[1]), a), w.clock + 9, shake);
    w.town.light(T, dt, dull);
    w.town.look(eye, look, lerp(from[2], to[2], k));
    const d = focus ? focus(w, eye) : hypot(eye[0] - look[0], eye[1] - look[1], eye[2] - look[2]);
    return { focus: max(0.5, d), stop, grade, count: '' };
  },
}); // prettier-ignore
const onHim = (w, eye) => hypot(eye[0] - w.war.eye.x, eye[1] - w.war.eye.y - 1.5, eye[2] - w.war.eye.z);
const WAR = [
  {
    // from over the hills down to one man
    ...war({ name: 'down', seconds: 8, from: [[0, 0, 0], [0, 0, 0], 40], begin: w => w.war.opens() }),
    fade: 0.8,
    draw(w, t, dt) {
      const him = w.war.at(dt),
        s = smooth(0, 1, t / 8),
        u = s * s * (3 - 2 * s),
        a = 0.5 + 1.0 * u,
        far = Math.exp(lerp(Math.log(620), Math.log(3.4), u)),
        high = lerp(260, 0, u) * (far / 620) ** 0.6,
        aim = rel(him, [0, 1.5, lerp(12, 0, smooth(0.35, 0.9, u))]),
        eye = [him.x + sin(a) * far, him.y + 1.75 + high, him.z + cos(a) * far * 0.55];
      w.town.light(DAWN, dt, 0.12);
      w.town.look(shaken(eye, w.clock, 0.004), aim, lerp(42, 36, u));
      return { focus: hypot(eye[0] - aim[0], eye[1] - aim[1], eye[2] - aim[2]), stop: lerp(14, 4, u), grade: 'film', count: 'Year 194' }; // prettier-ignore
    },
    say: [[1, 5.4, 'Both sides call up everybody who can hold a spear']],
  },
  war({ name: 'rank', seconds: 5, on: 'spot', from: [[-13, 1.72, 1.9], [-10, 1.45, 0], 40], to: [[-4.5, 1.7, 1.7], [-1.5, 1.5, 0], 40], stop: 2.8 }), // prettier-ignore
  war({ name: 'face', seconds: 6, from: [[0.45, 1.42, 1.85], [0, 1.27, 0], 32], to: [[0.25, 1.42, 1.3], [0, 1.3, 0], 30], stop: 2, shake: 0.004 }), // prettier-ignore
  war({ name: 'them', seconds: 4, from: [[1.0, 1.95, -3.2], [-1.5, 1.7, 40], 15], to: [[0.9, 1.95, -3.0], [-1.5, 1.7, 40], 13], stop: 5, focus: (w, e) => 60 }), // prettier-ignore
  war({ name: 'go', seconds: 4.5, from: [[2.6, 1.4, 3.6], [0, 1.15, 0], 44], to: [[2.2, 1.2, 4.4], [0, 1.2, 0], 46], shake: 0.045, begin: w => w.war.charge(), rate: t => 1, focus: onHim }), // prettier-ignore
  war({ name: 'behind', seconds: 3.6, from: [[0.9, 2.15, -2.9], [0, 1.4, 9], 52], to: [[0.8, 2.0, -2.5], [0, 1.4, 7], 54], shake: 0.06, stop: 9 }), // prettier-ignore
  war({ name: 'beside', seconds: 2.1, from: [[-3.4, 1.35, 1.6], [0, 1.2, 0.4], 46], to: [[-2.7, 1.3, 0.9], [0, 1.25, 0.8], 46], shake: 0.05, focus: onHim }), // prettier-ignore
  war({ name: 'crash', seconds: 4.4, from: [[4.6, 1.9, 1.9], [0, 1.1, 2.2], 52], to: [[3.6, 1.7, 0.9], [0, 1.15, 1.2], 50], shake: 0.05, rate: t => lerp(1, 0.42, smooth(0.5, 1, t) * smooth(3.6, 3, t)), stop: 7 }), // prettier-ignore
  war({ name: 'fight', seconds: 6.5, on: 'face', from: [[2.1, 2.0, -0.5], [0, 1.2, 0.7], 52], to: [[1.9, 1.75, 1.0], [0, 1.2, 0.5], 48], shake: 0.075, stop: 6, focus: onHim }), // prettier-ignore
  {
    ...war({ name: 'swing', seconds: 2.6, on: 'face', from: [[0.95, 1.7, 1.35], [0, 1.35, 0], 46], to: [[0.8, 1.62, 1.25], [0, 1.38, 0], 44], shake: 0.05, stop: 4, focus: onHim }), // prettier-ignore
    done(w, t) {
      if (t > 1.3) w.war.hero.next = min(w.war.hero.next, 0);
      return t > 1.3 && w.war.swings;
    },
  },
];
const GREY = { T: 0.17, dull: 0.8, grade: 'cold' };
const AFTER = [
  war({ name: 'alive', seconds: 9.5, on: 'face', from: [[0.7, 1.5, 1.7], [0, 1.32, 0], 38], to: [[1.0, 1.6, 2.5], [0, 1.25, 0], 40], shake: 0.012, stop: 2.8, begin: w => w.war.falls(), ...GREY }), // prettier-ignore
  war({ name: 'crawl', seconds: 7.5, on: 'spot', from: [[4.4, 0.55, 5.2], [0.8, 0.25, 0], 42], to: [[2.6, 0.5, 5.6], [-1.6, 0.25, 0], 42], stop: 3.5, ...GREY }), // prettier-ignore
  {
    ...war({ name: 'begs', seconds: 7.5, from: [[0, 0, 0], [0, 0, 0], 40], begin: w => w.war.mercy(), ...GREY }),
    draw(w, t, dt) {
      const { beggar: q, kill } = w.war,
        m = kill[0],
        y = w.war.up(q.x, q.z),
        a = Math.atan2(m.x - q.x, m.z - q.z),
        // with the sun behind it, low, over whoever lies there to whoever comes
        b = PI / 2 + 0.55 - 0.05 * t,
        eye = [q.x + sin(b) * 2.7, y + 0.8, q.z + cos(b) * 2.7];
      w.war.at(dt);
      w.town.light(GREY.T, dt, GREY.dull);
      w.town.look(shaken(eye, w.clock, 0.006), [q.x + 0.3 * sin(a), y + 0.62, q.z + 0.3 * cos(a)], 46);
      return { focus: 2.9, stop: 4, grade: 'cold', count: '' };
    },
  },
  {
    ...war({ name: 'limps', seconds: 6.5, from: [[0, 0, 0], [0, 0, 0], 40], begin: w => w.war.sets(), ...GREY }),
    draw(w, t, dt) {
      const o = w.war.limps[1],
        y = w.war.up(o.x, o.z),
        a = o.yaw + PI + 0.55,
        eye = [o.x + sin(a) * 3.3, y + 1.15, o.z + cos(a) * 3.3];
      w.war.at(dt);
      w.town.light(GREY.T, dt, GREY.dull);
      w.town.look(shaken(eye, w.clock, 0.01), [o.x, y + 0.95, o.z], 42);
      return { focus: 3.3, stop: 4, grade: 'cold', count: '' };
    },
  },
  {
    ...war({ name: 'field', seconds: 15, from: [[0.9, 1.9, -2.6], [0, 1.2, 1], 44], to: [[2, 26, -44], [0, 0, 14], 46], stop: 8, on: 'spot', shake: 0.01, ...GREY }), // prettier-ignore
    say: [[4.5, 13, 'Five million years to make this valley. One morning to do this to it']],
  },
];
export function film(ages, others) {
  const dusk = ages.shots.find(s => s.name === 'spread'),
    spread = {
      name: 'spread',
      part: 'towns',
      seconds: dusk.seconds,
      draw(w, t) {
        const { w: W, h: H } = w.size(),
          year = lerp(1, 190, smooth(0, 1, t / 9.5) * 0.5 + 0.5 * min(1, t / 9.5));
        others.show(year, H);
        ages.draw(dusk, t, w.clock, null, W, H);
        others.show(null, H);
        return { bare: true, count: `Year ${Math.floor(year)}` };
      },
      say: [[1, 5.2, 'By now they are not alone. New boats come, and sons who inherit nothing walk upriver'], [5.8, 10.2, 'Light by light, the island fills']],
    };
  const l = [
    ...ages.shots.filter(s => s.name !== 'spread').map(s => ({
      ...s,
      part: 'island',
      draw(w, t) {
        const { w: W, h: H } = w.size(),
          { age } = ages.draw(s, t, w.clock, null, W, H);
        return { bare: true, count: millions(age) };
      },
    })),
    ...TOWNS.slice(0, -1),
    spread,
    TOWNS.at(-1),
    ...WAR,
    ...AFTER.map(s => ({ ...s, part: 'after' })),
  ];
  let t = 0;
  for (const s of l) {
    s.from = t;
    t += s.seconds;
  }
  l.long = t;
  return l;
}
