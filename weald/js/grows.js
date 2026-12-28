// What grows where: oak on the heavy ground, beech where it is dry, fir up the hills, birch wherever there has been light.
import { KINDS as ANY, POLLARD, COPPICE, Grove } from 'base/trees.js';
import { Cover, blades, fronds, bush, FINE, BROAD } from 'base/plants.js';
import { noise, hash, smooth } from 'base/random.js';
import { sample, out, elder, eldest, road, field, OLD } from './land.js';
import { brook, meresNear, fensNear, copse, copsesNear, shiresNear } from './shire.js';

const [oak, beech, fir] = ANY;
export const KINDS = [
  {
    ...oak,
    name: 'oak',
    high: 21,
    trunk: 0.66,
    bare: 0.27,
    limbs: 10,
    reach: 0.48,
    tint: [0x15260c, 0x5f7c2e],
    bark: [0.62, 0.62, 0.62],
  },
  {
    ...beech,
    name: 'beech',
    high: 31,
    trunk: 0.5,
    bare: 0.46,
    limbs: 14,
    reach: 0.22,
    tint: [0x1d3410, 0x86983e],
    bark: [0.86, 0.95, 0.98],
  },
  { ...fir, high: 32, bare: 0.2, bark: [0.66, 0.56, 0.5] },
  {
    ...beech,
    name: 'birch',
    high: 17,
    trunk: 0.19,
    bare: 0.34,
    limbs: 13,
    reach: 0.19,
    spray: 2.2,
    sprays: 4,
    droop: 0.05,
    tint: [0x2a3f14, 0x9aa94a],
    bark: [3.2, 3.6, 3.7],
  },
  { ...POLLARD, bark: [0.8, 0.8, 0.76] },
  { ...COPPICE, bark: [0.95, 0.82, 0.7] },
];
const POLL = 4,
  STOOL = 5;
const patch = (x, z) => [noise(x / 620, z / 620, 61), noise(x / 540, z / 540, 62)];
export const deepness = (x, z) => {
  const [p, q] = patch(x, z);
  return smooth(0.02, 0.3, p) * smooth(0.3, 0, q);
}; // beech lets nothing grow under it
export const oaks = (x, z) => {
  const [p, q] = patch(x, z);
  return p < -0.12 && q < 0.1;
};
// Whether anybody lives near enough to have cut the trees here for years.
const about = new Map();
function lived(x, z) {
  const i = Math.floor(x / 64),
    j = Math.floor(z / 64),
    key = i + ',' + j;
  let v = about.get(key);
  if (v === undefined) {
    if (about.size > 5000) about.clear();
    const X = (i + 0.5) * 64,
      Z = (j + 0.5) * 64;
    v = shiresNear(X, Z, 420).some(o => o.places.some(p => p.folk && Math.hypot(p.x - X, p.z - Z) < 420));
    about.set(key, v);
  }
  return v;
}
// Pollards: cut above the reach of cattle, again and again, for poles and fodder. They stand along lanes, round fields and on wood banks.
export function pollard(x, z, b) {
  const size = 0.82 + 0.4 * b,
    r = road(x, z);
  if (r < 3) return 0;
  if (r < 7.4) return b < 0.62 && noise(x / 70, z / 70, 66) > -0.22 && lived(x, z) ? size : 0;
  const f = field(x, z);
  return f > 1.6 && f < 6.2 && b < 0.42 ? size : 0;
}
// In a worked wood: poles from old stools, all of one age in each part, and a few oaks left to grow tall over them.
function worked(x, z, y, a, b) {
  const { c, e, part, open } = copse(x, z);
  if (!c || e > c.r + 5) return undefined;
  if (open > 0.05 || e > c.r + 1.6) return null;
  if (e > c.r - 1.6) return b < 0.5 ? { kind: POLL, size: 0.8 + 0.5 * b, y: y - 0.2 } : null;
  if (a < 0.07) return { kind: 0, size: 0.8 + 0.3 * b, y: y - 0.28 };
  return part && a < 0.9 ? { kind: STOOL, size: [0, 0.55, 1][part] * (0.86 + 0.28 * b), y: y - 0.1 } : null;
}
export function plant(x, z, a, b) {
  const old = elder(x, z);
  if (old && old.d < 17 && stands(old)) return null;
  const y = sample(x, z),
    wood = out.hue;
  if (out.rock > 0.05 || out.rock < -0.3) return null;
  const w = worked(x, z, y, a, b);
  if (w !== undefined) return w;
  const cut = out.rock > -0.05 && pollard(x, z, b);
  if (cut) return { kind: POLL, size: cut, y: y - 0.2 };
  const bd = brook(x, z).d,
    [p, q] = patch(x, z),
    clump = 0.72 + 0.4 * noise(x / 37, z / 37, 63);
  if (a > wood * clump * 0.96 + (wood > 0.03 && wood < 0.5 ? 0.02 : 0)) return null;
  let kind = q > 0.22 + 0.2 * b ? 2 : p > 0.05 + 0.25 * (b - 0.5) ? 1 : 0;
  if ((wood < 0.72 && b < 0.75) || b > 0.93) kind = 3;
  if (bd < 12) kind = b < 0.55 ? 3 : 0;
  const young = hash(Math.round(x * 7), Math.round(z * 7), 65);
  const size = kind === 3 ? 0.6 + 0.6 * young : young < 0.16 ? 0.34 + young : 0.72 + 0.5 * young ** 1.3;
  return { kind, size, y: y - 0.28 };
}
// The old ones: oaks that were old when the giants' road was dug. Each keeps a ring of ground to itself.
const stands = o => {
  sample(o.x, o.z);
  return out.hue > 0.6 && Math.abs(out.rock) < 0.02;
};
export function elders(x, z, size) {
  const l = [],
    o = OLD;
  for (let i = Math.floor(x / o); i <= Math.floor((x + size) / o); i++)
    for (let j = Math.floor(z / o); j <= Math.floor((z + size) / o); j++) {
      const e = eldest(i, j);
      if (e && e.x >= x && e.x < x + size && e.z >= z && e.z < z + size && stands(e))
        l.push({ x: e.x, z: e.z, y: sample(e.x, e.z) - 0.5, s: 1.7 + 0.5 * hash(i, j, 64), kind: 0 });
    }
  return l;
}
// Whether a square of 8 m, by its middle, lies in the part of a worked wood that was cut last.
const cutOver = (x, z) => {
  const { c, e, part } = copse(x, z);
  return !!c && e < c.r - 2 && part === 0;
};
export function growing(stage) {
  const g = o => new Cover(stage, o),
    light =
      'want=smoothstep(.70,.82,ny)*(1.-smoothstep(.07,.17,rock))*(1.-smoothstep(.15,.5,wet))*mix(1.,.16,smoothstep(.35,.8,wood));tall=(.6+.9*m.x)*mix(1.,.55,smoothstep(.3,.7,wood));tint=smoothstep(.35,.75,textureLod(tN,W/257.,0.).x*.7+m2.y*.35);';
  return {
    grass: g({
      geometry: blades({ n: 9, w: 0.03, lean: 0.55, r: 0.42, joints: 2, seed: 0.31 }),
      cell: 4,
      per: 170,
      reach: [0, 0, 11, 17],
      size: [0.3, 0.78, 1, -0.05],
      grows: light,
    }),
    mid: g({
      geometry: blades({ n: 8, w: 0.075, lean: 0.5, r: 0.62, joints: 1, seed: 0.52 }),
      cell: 8,
      per: 170,
      reach: [10, 16, 36, 54],
      size: [0.38, 0.86, 1.25, -0.05],
      grows: light,
      tell: 0.3,
    }),
    reeds: g({
      geometry: blades({ n: 9, w: 0.035, lean: 0.25, r: 0.4, joints: 2, seed: 0.13 }),
      cell: 8,
      per: 170,
      reach: [0, 0, 60, 88],
      size: [1.1, 2.6, 0.8, -0.2],
      only: (x, z) => fensNear(x, z, 95).length + meresNear(x, z, 95).length > 0,
      grows:
        'want=smoothstep(.03,.12,wet)*(1.-smoothstep(.42,.62,wet))*smoothstep(.36,.50,m.y*.45+textureLod(tN,W/60.,0.).x*.55)*.95;tint=.35;',
    }), // with their feet wet, in stands with open water between them
    flowers: g({
      geometry: blades({ n: 5, w: 0.018, lean: 0.4, r: 0.55, joints: 2, seed: 0.41, head: 0.075 }),
      cell: 8,
      per: 80,
      reach: [0, 0, 34, 48],
      size: [0.28, 0.6, 1, -0.03],
      grows:
        'want=smoothstep(.76,.86,ny)*(1.-smoothstep(.02,.15,rock+wet))*smoothstep(.52,.66,m.y*.6+textureLod(tN,W/190.,0.).x*.45)*mix(1.,.8,wood);tint=wood>.6?.62:floor(fract(m.x*3.+r2.y*.35)*4.)/3.;',
      petal:
        'if(vU.x+vU.y<.01&&h>.9||h>1.05){alb=vC.x<.2?vec3(.75,.72,.62):vC.x<.5?vec3(.62,.42,.05):vC.x<.8?vec3(.22,.20,.62):vec3(.62,.10,.13);}else alb=mix(vec3(.03,.06,.012),vec3(.09,.16,.03),h);',
    }), // under the trees they are all blue
    // where a wood has just been cut the light wakes what was waiting: windflowers and primroses first, then blue all over
    spring: g({
      geometry: blades({ n: 6, w: 0.02, lean: 0.4, r: 0.6, joints: 1, seed: 0.47, head: 0.095 }),
      cell: 8,
      per: 120,
      reach: [0, 0, 34, 48],
      size: [0.42, 0.78, 1, -0.02],
      only: (x, z) => copsesNear(x, z, 55).length > 0,
      wants: cutOver,
      grows:
        'want=smoothstep(.70,.82,ny)*(1.-smoothstep(.02,.15,rock+wet))*smoothstep(.30,.52,m.y*.6+textureLod(tN,W/70.,0.).x*.45);tint=smoothstep(.40,.58,textureLod(tN,W/44.,0.).y*.8+m2.x*.2);',
      petal:
        'if(vU.x+vU.y<.01&&h>.9||h>1.05){alb=vC.x>.5?vec3(.17,.19,.62):vC.x>.2?vec3(.74,.68,.24):vec3(.76,.76,.72);}else alb=mix(vec3(.03,.06,.012),vec3(.09,.17,.03),h);',
    }),
    ferns: g({
      geometry: fronds({ n: 8, w: 0.46, arch: 1 }),
      cell: 8,
      per: 34,
      reach: [0, 0, 44, 62],
      size: [0.5, 1.2, 1.15, -0.05],
      leaves: true,
      tell: 0.6,
      grows:
        'want=smoothstep(.60,.72,ny)*(1.-smoothstep(.10,.2,rock))*(1.-smoothstep(.05,.3,wet))*smoothstep(.22,.50,wood)*smoothstep(.36,.60,m.y*.65+textureLod(tN,W/240.,0.).y*.4);tint=m2.x;',
    }),
    bushes: g({
      geometry: bush({ n: 20, layer: FINE, size: 0.62 }),
      cell: 16,
      per: 13,
      reach: [0, 0, 95, 135],
      size: [0.7, 2.1, 1.2, -0.1],
      leaves: true,
      tell: 0.85,
      grows:
        'want=smoothstep(.55,.70,ny)*(1.-smoothstep(.10,.2,rock))*(1.-smoothstep(.04,.2,wet))*smoothstep(.04,.24,wood)*(1.-.8*smoothstep(.6,.95,wood))*.9;tint=m.x;',
    }),
    broadleaf: g({
      geometry: bush({ n: 12, layer: BROAD, size: 0.72, seed: 0.7 }),
      cell: 16,
      per: 13,
      reach: [0, 0, 70, 100],
      size: [0.4, 1.3, 1.3, -0.05],
      leaves: true,
      tell: 0.8,
      grows:
        'want=smoothstep(.55,.70,ny)*(1.-smoothstep(.10,.2,rock))*smoothstep(.1,.3,wood)*smoothstep(.38,.62,m.x*.5+textureLod(tN,W/310.,0.).z*.5)*(1.-smoothstep(.2,.4,wet));tint=m2.y;',
    }),
  };
}
export const forest = (stage, far) =>
  new Grove(stage, { plant, also: elders, far, spacing: 7.4, kinds: KINDS });
