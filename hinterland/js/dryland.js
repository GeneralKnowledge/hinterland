// What grows between the last trees and the open sand, and in the sand itself: dry grass in tussocks first, then grey bushes further and further apart,
// and in the desert only where the little rain there is runs together: in hollows and at the foot of rocks. Nothing here is put anywhere by hand: how much
// rain comes down (where.rain) and the shape of the ground decide.
import { Cover, blades } from 'base/plants.js';
import { KINDS_NEAR } from 'base/glsl-green.js';
import { among } from 'base/niche.js';
import { hash, noise, smooth } from 'base/random.js';
import { where } from 'base/where.js';
import { waysNear } from 'ashlar/js/land.js';
import { shares, ERG, ASHLAR } from './lands.js';
import { alone } from './steppe.js';
import { sites, tidy } from './steading.js';
import { sample, out } from './map.js';

const HOW = 26; // how far round a place one looks to see whether it lies in a hollow
// How much of the rain that falls round about ends up here, 0 to 1. Leaves the place's own ground in `out`.
export function gathers(x, z) {
  const e = HOW,
    round = (sample(x + e, z) + sample(x - e, z) + sample(x, z + e) + sample(x, z - e)) / 4;
  return smooth(0.5, 2.6, round - sample(x, z));
}
const people = (x, z, r) =>
  !alone(x, z, r) || !!where.taken?.(x, z, r) || !!where.crossed?.(x, z, r) || tidy(x, z) ||
  sites.some(s => Math.hypot(s.x - x, s.z - z) < 90) || waysNear(x, z, r + 4).length > 0; // prettier-ignore
// A tamarisk, or null. a, b: chance.
export function thirsty(x, z, a, b) {
  const rain = where.rain(x, z);
  if (a > 0.34 || rain > 0.45 || noise(x / 260, z / 260, 780) < 0.02) return null; // they stand together, and most hollows have none
  if (shares(x, z)[ERG] > 0.02) return null; // dunes that wander bury everything
  const wet = 0.5 * gathers(x, z),
    y = out.h;
  if (out.rock > 0.1 || out.rock < -0.2) return null;
  const t = among(['tamarisk'], { rain, wet, rich: -1, warm: 16 }, x, z, b);
  if (!t || a > 0.34 * t.well || people(x, z, 5)) return null;
  return { y: y - 0.2, size: 0.45 + 0.75 * hash(Math.round(x * 7), Math.round(z * 7), 781) };
}

// Tiles of the small growth, each asked once.
const asked = new Map();
function lies(x, z) {
  const key = Math.round(x * 2) * 1048576 + Math.round(z * 2); // the middle of a tile lies on a whole or a half metre
  let v = asked.get(key);
  if (v === undefined) {
    if (asked.size > 6000) asked.clear();
    const rain = where.rain(x, z);
    v = 0;
    if (rain < 0.9 && shares(x, z)[ERG] < 0.5) {
      // Down to a third of the forest's rain it grows all over; below that it draws together into the hollows.
      const all = smooth(0.12, 0.4, rain);
      v = Math.max(all, 0.75 * smooth(0.25, 0.75, gathers(x, z) + 0.5 * noise(x / 70, z / 70, 782)));
      if (v > 0.05 && shares(x, z)[ASHLAR] > 0.1 && !alone(x, z, 0)) v = 0;
    }
    asked.set(key, v);
  }
  return v;
}
const wants = k => (x, z) => lies(x, z) > 0.1 + 0.8 * hash(x, z, k);

export function growing(stage) {
  // How much rain comes down here, and how that changes going x and z.
  const { uRain } = stage.U,
    RAIN = 'float rn=rainAt(rel);want=smoothstep(.70,.82,ny)*(1.-smoothstep(.10,.3,rock))*(1.-smoothstep(.02,.1,wet));',
    g = o => new Cover(stage, { head: KINDS_NEAR, sand: true, only: (x, z) => where.rain(x, z) < 0.97, ...o }),
    straw = 'alb=mix(vec3(.060,.052,.024),mix(vec3(.30,.245,.115),vec3(.19,.20,.085),vC.x),h);',
    grass = {
      cell: 8,
      size: [0.3, 0.85, 1, -0.04],
      wants: wants(783),
      grows: RAIN + 'want*=smoothstep(.93,.72,rn)*smoothstep(.30,.56,m2.x*.55+m.y*.45)*mix(.35,1.,smoothstep(.12,.4,rn));tint=smoothstep(.35,.8,rn)*.8+.3*m2.z;',
      petal: straw,
    },
    bushes = {
      cell: 16,
      per: 15,
      size: [0.35, 1.0, 1.0, -0.06],
      tell: 0.8,
      wants: wants(784),
      grows: RAIN + 'want*=smoothstep(.78,.5,rn)*smoothstep(.34,.52,m.x*.6+m2.y*.4)*mix(.45,.9,smoothstep(.05,.3,rn));tint=.3+.4*m2.x;',
      petal: 'alb=mix(vec3(.030,.033,.020),mix(vec3(.105,.118,.070),vec3(.150,.148,.098),vC.x),h);',
    }; // prettier-ignore
  const set = {
    tussocks: g({
      ...grass,
      geometry: blades({ n: 15, w: 0.02, lean: 0.85, r: 0.1, joints: 2, seed: 0.37 }),
      per: 60,
      reach: [0, 0, 18, 26],
    }),
    tussocksFar: g({
      ...grass,
      geometry: blades({ n: 5, w: 0.085, lean: 0.85, r: 0.12, joints: 1, seed: 0.37 }),
      per: 60,
      reach: [17, 25, 52, 74],
    }),
    // Wormwood, saltbush: grey, so that the sun does not burn them.
    greybush: g({
      ...bushes,
      geometry: blades({ n: 36, w: 0.065, lean: 1.15, r: 0.16, joints: 2, seed: 0.53 }),
      reach: [0, 0, 26, 36],
    }),
    greybushFar: g({
      ...bushes,
      geometry: blades({ n: 9, w: 0.26, lean: 1.15, r: 0.16, joints: 1, seed: 0.53 }),
      reach: [25, 35, 105, 140],
    }),
  }; // prettier-ignore
  return {
    set,
    // Where the eye is, and how much of it all is drawn, 0 to 1.
    share(k) {
      const { x, z } = stage.eye,
        e = 60,
        r = where.rain(x, z);
      uRain.value.set(r, (where.rain(x + e, z) - r) / e, (where.rain(x, z + e) - r) / e, 0);
      for (const n in set) set[n].amount = k;
    },
  };
}
