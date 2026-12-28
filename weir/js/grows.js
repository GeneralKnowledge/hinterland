// What grows in the valley: birch and willow by the water, which beavers like, oak and beech on the slopes.
import { KINDS as ANY, POLLARD, Grove } from 'base/trees.js';
import { Cover, blades, fronds, bush, FINE } from 'base/plants.js';
import { noise, hash } from 'base/random.js';
import { sample, out, mid, GRID } from './land.js';

const [oak, beech] = ANY;
export const KINDS = [
  { ...oak, name: 'oak', high: 19, trunk: 0.6, bare: 0.27, limbs: 10, reach: 0.48, tint: [0x15260c, 0x5f7c2e], bark: [0.62, 0.62, 0.62] },
  { ...beech, name: 'beech', high: 25, trunk: 0.46, bare: 0.42, limbs: 14, reach: 0.22, tint: [0x1d3410, 0x86983e], bark: [0.86, 0.95, 0.98] },
  { ...beech, name: 'birch', high: 14, trunk: 0.17, bare: 0.3, limbs: 13, reach: 0.19, spray: 2.2, sprays: 4, droop: 0.05, tint: [0x2a3f14, 0x9aa94a], bark: [3.2, 3.6, 3.7] },
  { ...POLLARD, bark: [0.8, 0.8, 0.76] },
];
export function plant(x, z, a, b) {
  const y = sample(x, z),
    wood = out.hue;
  if (Math.abs(out.rock) > 0.06 || a > wood * (0.72 + 0.4 * noise(x / 37, z / 37, 63))) return null;
  const by = Math.abs(x - mid(z)),
    young = hash(Math.round(x * 7), Math.round(z * 7), 65);
  // beside the brook what beavers eat: thin birches, and here and there an old pollard
  const kind = by < 34 && z < GRID.z0 + 262 ? (b < 0.86 ? 2 : 0) : b < 0.45 ? 0 : b < 0.8 ? 1 : 2;
  return { kind, size: kind === 2 ? 0.45 + 0.6 * young : 0.6 + 0.5 * young, y: y - 0.25 };
}
export function growing(stage) {
  const g = o => new Cover(stage, o),
    light =
      'want=smoothstep(.70,.82,ny)*(1.-smoothstep(.07,.17,rock))*(1.-smoothstep(.15,.5,wet))*mix(1.,.2,smoothstep(.35,.8,wood));tall=(.6+.9*m.x)*mix(1.,.55,smoothstep(.3,.7,wood));tint=smoothstep(.35,.75,textureLod(tN,W/257.,0.).x*.7+m2.y*.35);';
  return {
    grass: g({ geometry: blades({ n: 9, w: 0.03, lean: 0.55, r: 0.42, joints: 2, seed: 0.31 }), cell: 4, per: 170, reach: [0, 0, 11, 17], size: [0.22, 0.6, 1, -0.05], grows: light }),
    mid: g({ geometry: blades({ n: 8, w: 0.075, lean: 0.5, r: 0.62, joints: 1, seed: 0.52 }), cell: 8, per: 170, reach: [10, 16, 36, 54], size: [0.3, 0.68, 1.25, -0.05], grows: light, tell: 0.3 }),
    flowers: g({
      geometry: blades({ n: 5, w: 0.018, lean: 0.4, r: 0.55, joints: 2, seed: 0.41, head: 0.075 }),
      cell: 8,
      per: 80,
      reach: [0, 0, 34, 48],
      size: [0.28, 0.55, 1, -0.03],
      grows: 'want=smoothstep(.76,.86,ny)*(1.-smoothstep(.02,.15,rock+wet))*smoothstep(.52,.66,m.y*.6+textureLod(tN,W/190.,0.).x*.45)*(1.-wood);tint=floor(fract(m.x*3.+r2.y*.35)*4.)/3.;',
      petal:
        'if(vU.x+vU.y<.01&&h>.9||h>1.05){alb=vC.x<.2?vec3(.75,.72,.62):vC.x<.5?vec3(.62,.42,.05):vC.x<.8?vec3(.22,.20,.62):vec3(.62,.10,.13);}else alb=mix(vec3(.03,.06,.012),vec3(.09,.16,.03),h);',
    }),
    ferns: g({
      geometry: fronds({ n: 8, w: 0.46, arch: 1 }),
      cell: 8,
      per: 34,
      reach: [0, 0, 44, 62],
      size: [0.5, 1.2, 1.15, -0.05],
      leaves: true,
      tell: 0.6,
      grows: 'want=smoothstep(.60,.72,ny)*(1.-smoothstep(.10,.2,rock))*(1.-smoothstep(.05,.3,wet))*smoothstep(.22,.50,wood)*smoothstep(.36,.60,m.y*.65+textureLod(tN,W/240.,0.).y*.4);tint=m2.x;',
    }),
    bushes: g({
      geometry: bush({ n: 20, layer: FINE, size: 0.62 }),
      cell: 16,
      per: 13,
      reach: [0, 0, 95, 135],
      size: [0.7, 1.7, 1.2, -0.1],
      leaves: true,
      tell: 0.85,
      grows: 'want=smoothstep(.55,.70,ny)*(1.-smoothstep(.10,.2,rock))*(1.-smoothstep(.04,.2,wet))*smoothstep(.04,.24,wood)*(1.-.8*smoothstep(.6,.95,wood))*.7;tint=m.x;',
    }),
  };
}
export const forest = (stage, far, stands) => new Grove(stage, { plant, stands, far, spacing: 6.2, kinds: KINDS });
