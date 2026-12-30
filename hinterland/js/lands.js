// Which land lies where. The four games' own country is laid on one map: the mountains and their valley in the north, a lake where the
// river comes out, forest to the west, the desert people live in to the south-east, and the old empty one to the north-east. Further off
// the map goes on for ever in lands of about 12.8 km, each one of the three that have no end; but not westwards, where the sea is (coast.js).
// This file comes before any of the four is loaded, because it tells them where they are.
import { where } from 'base/where.js';
import { isle } from './isle/kept.js';
import { hash, noise, smooth, lerp } from 'base/random.js';
import { shore, HAVEN, MEAN } from './coast.js';

export const ERG = 0,
  ASHLAR = 1,
  VERDURE = 2,
  WEALD = 3,
  NAMES = ['erg', 'ashlar', 'verdure', 'weald'];
// The island (js/isle/), if this page has opened it: then the land is its own, and the famous places stand where it has room for them.
const I = isle.famous ?? null;
export const AT = I?.at ?? { erg: [8960, -1536], ashlar: [0, 3200], weald: [-2560, 2560] };
// The squares the towns of the two cities' roads lie in, and the two villages whose people live in lives/.
export const HOME = I?.home ?? { shire: [-1, 1], realm: [0, 1] },
  BIRCHHOLT = `${HOME.shire}:2`,
  ASHCOTE = `${HOME.shire}:3`;
export const LAKE = { x: 92, z: 2150, r: 175 },
  RING = { x: 920, z: 2180, flat: 36, wide: 95, ...I?.ring }; // RING: where the storm circle stands, on ground made level for it
// Where the two great cities stand (city.js), a day's walk apart, one in the sand and one in the forest. y: the height their own ground is counted from; cities.js finds it.
export const CITIES = [
    { id: 'meridian', x: 1600, y: null, z: 3900, wide: 470, pit: true },
    { id: 'hartholm', x: -1800, y: null, z: 2700, wide: 445, pit: true },
  ],
  cityAt = (x, z, r = 0) => CITIES.find(c => Math.hypot(x - c.x, z - c.z) < 240 + r);
if (I) for (const c of CITIES) Object.assign(c, I.cities[c.id]);
const LAND = 12800,
  HALF = 330,
  STRAY = 250; // how wide a land is, half the width of a border, and how far a border strays from its line
const LINE = 3200; // the old desert and the lived-in one meet here, in the first land to the east
const step = (d, w) => smooth(-w, w, d),
  middle = z => 190 * Math.sin(z / 790 + 0.3) + 70 * Math.sin(z / 311 + 1);
function land(i, j) {
  // which one a land is
  if (i === 0 && j === 0) return ASHLAR;
  if (i === 0 && j === -1) return ERG;
  if (i === -1 && (j === 0 || j === -1)) return WEALD;
  const k = hash(i, j, 700);
  return k < 0.4 ? WEALD : k < 0.72 ? ASHLAR : ERG;
}
// Away from where the game begins the squares are pulled out of shape, by up to some four kilometres, so that from high up nobody sees
// squares. In the middle, where places and roads were put by hand, nothing is moved. bend() leaves in U and V where a place counts as being.
const bent = { U: 0, V: 0 };
export function bend(x, z) {
  const k = smooth(6500, 14500, Math.hypot(x - 3000, z - 1000));
  bent.U = x;
  bent.V = z;
  if (k > 0) {
    bent.U += k * (3600 * noise(x / 14000, z / 14000, 706) + 700 * noise(x / 4100, z / 4100, 707));
    bent.V += k * (3600 * noise(x / 14000, z / 14000, 708) + 700 * noise(x / 4100, z / 4100, 709));
  }
  return bent;
}
// How much of a place belongs to the old valley and its mountains.
export function valeAt(x, z, wide = 0) {
  if (!(Math.abs(x) < 4600 + wide && z < 3500 + wide && z > -7600 - wide)) return 0;
  const X = x + STRAY * noise(x / 900, z / 900, 701) + 0.3 * STRAY * noise(x / 210, z / 210, 702),
    Z = z + STRAY * noise(x / 900, z / 900, 703) + 0.3 * STRAY * noise(x / 210, z / 210, 704),
    s = smooth(900, 1700, Z),
    d = Math.abs(X - middle(z)) + 620 * noise(z / 2100, x > 0 ? 3 : 9, 705) * (1 - s);
  return (
    (1 - smooth(lerp(1900, 640, s) - wide * 0.3, lerp(3600, 1330, s) + wide, d)) *
    (1 - smooth(2470 - wide * 0.3, 3090 + wide, Z)) *
    smooth(-7200 - wide, -5400 + wide * 0.3, Z)
  );
}
// How much of each land there is at a place, adding up to 1. wide: borders this much wider, for what reaches further than the ground does.
function weigh(W, x, z, wide) {
  if (I) {
    isle.ground.kinds(W, x, z, wide);
    const k = valeAt(x, z, wide);
    if (k > 0) {
      for (let q = 0; q < 4; q++) W[q] *= 1 - k;
      W[VERDURE] += k;
    }
    return W;
  }
  W[0] = W[1] = W[2] = W[3] = 0;
  const w = HALF + wide,
    R = w + STRAY * 1.3,
    { U, V } = bend(x, z),
    i = Math.round(U / LAND),
    j = Math.round(V / LAND),
    nx = Math.abs(U - i * LAND) < R,
    nz = Math.abs(V - j * LAND) < R,
    line = U > -R && U < LAND + R && Math.abs(V - LINE) < R,
    v = Math.abs(x) < 4600 + wide && z < 3500 + wide && z > -7600 - wide;
  let X = U,
    Z = V;
  if (nx || nz || line || v) {
    X += STRAY * noise(x / 900, z / 900, 701) + 0.3 * STRAY * noise(x / 210, z / 210, 702);
    Z += STRAY * noise(x / 900, z / 900, 703) + 0.3 * STRAY * noise(x / 210, z / 210, 704);
  }
  const add = (a, b, k) => {
    if (k <= 0) return;
    const q = land(a, b);
    if (a === 0 && b === 0) {
      const s = step(Z - LINE, w);
      W[ERG] += k * (1 - s);
      W[ASHLAR] += k * s;
    } else W[q] += k;
  };
  const a = nx ? step(X - i * LAND, w) : U > i * LAND ? 1 : 0,
    b = nz ? step(Z - j * LAND, w) : V > j * LAND ? 1 : 0;
  add(i - 1, j - 1, (1 - a) * (1 - b));
  add(i, j - 1, a * (1 - b));
  add(i - 1, j, (1 - a) * b);
  add(i, j, a * b);
  if (v) {
    // the mountains
    const s = smooth(900, 1700, Z),
      d = Math.abs(X - middle(z)) + 620 * noise(z / 2100, x > 0 ? 3 : 9, 705) * (1 - s),
      k =
        (1 - smooth(lerp(1900, 640, s) - wide * 0.3, lerp(3600, 1330, s) + wide, d)) *
        (1 - smooth(2470 - wide * 0.3, 3090 + wide, Z)) *
        smooth(-7200 - wide, -5400 + wide * 0.3, Z);
    if (k > 0) {
      for (let q = 0; q < 4; q++) W[q] *= 1 - k;
      W[VERDURE] += k;
    }
  }
  return W;
}
const near = [0, 0, 0, 0],
  far = [0, 0, 0, 0];
let nx = NaN,
  nz = NaN,
  fx = NaN,
  fz = NaN;
export function shares(x, z) {
  if (x !== nx || z !== nz) {
    weigh(near, x, z, 0);
    nx = x;
    nz = z;
  }
  return near;
}
export function reach(x, z) {
  if (x !== fx || z !== fz) {
    weigh(far, x, z, 700);
    fx = x;
    fz = z;
  }
  return far;
} // the same, with borders some 2 km wide
export const most = (x, z) => {
  const w = shares(x, z);
  let b = 0;
  for (let i = 1; i < 4; i++) if (w[i] > w[b]) b = i;
  return b;
};

// How much rain comes down, against what the sun takes back: 1 in the forest, next to nothing in the sand, and everything between on the way there.
where.rain = (x, z) => {
  const w = reach(x, z);
  return Math.max(0.06, 1 - 1.3 * (w[ERG] + w[ASHLAR]));
};

where.at = AT;
where.more = {
  verdure: { end: LAKE.z - 120, open: [1250, 2050] },
  weald: {
    cult: (i, j, k) => (i === HOME.shire[0] + 1 && j === HOME.shire[1]) || k < 0.16,
    // the harbour town, in the shire that reaches the sea to the west of Hartholm
    haven: (i, j) =>
      Math.floor(HAVEN.x / 2560) === i && Math.floor(HAVEN.z / 2560) === j
        ? {
            x: HAVEN.x,
            z: HAVEN.z,
            y: MEAN + HAVEN.y,
            name: HAVEN.name,
            plots: HAVEN.homes,
            most: HAVEN.most,
            keep: HAVEN.keep,
            houses: HAVEN.houses,
            high: [2.3, 4.1], // narrow houses with a floor above: ground by the water is dear
            open: (x, z) => shore(x, z) < 130, // nobody fences off the quay
            height: x => MEAN + HAVEN.y + 0.06 * (x - HAVEN.x),
            people: { name: `the boat folk of ${HAVEN.name}`, dye: 6, first: HAVEN.first },
          }
        : null,
  },
};
where.wet = (x, z) => Math.max(0, shore(x, z) - (Math.abs(z - HAVEN.z) < 170 ? HAVEN.quay.wide + 12 : 90)); // cult: in which squares of the forest the people of the open hand have made one of the clearings
where.fits = (game, x, z, r) => {
  const g = NAMES.indexOf(game),
    ok = (a, b) =>
      shares(a, b)[g] > 0.97 && shore(a, b) > 120 && !(I && g === WEALD && isle.ground.height(a, b) > 0.4);
  return ok(x, z) && (!r || (ok(x + r, z) && ok(x - r, z) && ok(x, z + r) && ok(x, z - r)));
};
where.taken = (x, z, r) =>
  CITIES.some(c => Math.hypot(x - c.x, z - c.z) < c.wide + r + 30) ||
  Math.hypot(x - RING.x, z - RING.z) < RING.wide + r || // no lake there
  shore(x, z) < 130 + r;
// 1 well inside a land, 0 before its border begins. A border is 330 m either way, and at that distance the wide one still holds back a fifth.
where.inner = (game, x, z) => {
  const g = NAMES.indexOf(game);
  if (shares(x, z)[g] < 0.9999) return 0;
  return smooth(0.8, 0.93, reach(x, z)[g]) * smooth(120, 330, shore(x, z)); // and no brook gets as far as the dunes: it sinks away in the sand
};
