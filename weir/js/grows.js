// What grows in the valley: birch and willow by the water, which beavers like, oak and beech on the slopes.
import { KINDS as ANY, POLLARD, Grove } from 'base/trees.js';
import { Cover, blades, fronds, bush, FINE } from 'base/plants.js';
import { turfF } from 'base/glsl-green.js';
import { noise, hash } from 'base/random.js';
import { sample, out, mid } from './land.js';

const [oak, beech] = ANY;
export const KINDS = [
  { ...oak, name: 'oak', high: 19, trunk: 0.6, bare: 0.27, limbs: 10, reach: 0.48, tint: [0x15260c, 0x5f7c2e], bark: [0.62, 0.62, 0.62] },
  { ...beech, name: 'beech', high: 25, trunk: 0.46, bare: 0.42, limbs: 14, reach: 0.22, tint: [0x1d3410, 0x86983e], bark: [0.86, 0.95, 0.98] },
  { ...beech, name: 'birch', high: 14, trunk: 0.17, bare: 0.3, limbs: 13, reach: 0.19, spray: 2.2, sprays: 4, droop: 0.05, tint: [0x2a3f14, 0x9aa94a], bark: [3.2, 3.6, 3.7] },
  { ...POLLARD, bark: [0.8, 0.8, 0.76] },
];
// Ground that water stands in: black peat, wet to the shine, under cushions of moss, green, yellow and here and there red.
export const boggy = turfF
  .replace(
    'float gloss=0.;',
    `float gloss=0.;float bog=smoothstep(.006,.032,wet)*(1.-cover);
  if(bog>0.){float tuft=smoothstep(.40,.58,n3.x*.45+n2.y*.35+n1.x*.20);vec3 sph=mix(vec3(.050,.088,.014),vec3(.135,.150,.030),n2.x*.5+n3.y*.5);sph=mix(sph,vec3(.085,.030,.020),smoothstep(.56,.74,n3.y*.45+n2.y*.55)*.6);
    alb=mix(alb,mix(vec3(.034,.024,.014)*(.5+n3.y),sph,tuft),bog*.92);bump*=1.+.8*bog;gloss=bog*(1.-tuft)*1.3;}`,
  )
  .replace('wet+(g3.x-.4)*.3);', 'wet+(g3.x-.4)*.3)*smoothstep(.045,.12,wet);')
  .replace('gloss=k*.6;', 'gloss=max(gloss,k*.6);');
export function plant(x, z, a, b) {
  const y = sample(x, z),
    wood = out.hue;
  if (Math.abs(out.rock) > 0.06 || a > wood * (0.72 + 0.4 * noise(x / 37, z / 37, 63))) return null;
  const by = Math.abs(x - mid(z)),
    young = hash(Math.round(x * 7), Math.round(z * 7), 65);
  // beside the brook what beavers eat: thin birches, and here and there an old pollard
  const kind = by < 34 && z < 130 ? (b < 0.86 ? 2 : 0) : b < 0.45 ? 0 : b < 0.8 ? 1 : 2;
  return { kind, size: kind === 2 ? 0.45 + 0.6 * young : 0.6 + 0.5 * young, y: y - 0.25 };
}
export function growing(stage) {
  const g = o => new Cover(stage, o),
    light =
      'want=smoothstep(.70,.82,ny)*(1.-smoothstep(.07,.17,rock))*(1.-smoothstep(.15,.5,wet))*mix(1.,.2,smoothstep(.35,.8,wood));tall=(.6+.9*m.x)*mix(1.,.55,smoothstep(.3,.7,wood));tint=smoothstep(.35,.75,textureLod(tN,W/257.,0.).x*.7+m2.y*.35);';
  return {
    grass: g({ geometry: blades({ n: 9, w: 0.03, lean: 0.55, r: 0.42, joints: 2, seed: 0.31 }), cell: 4, per: 170, reach: [0, 0, 11, 17], size: [0.22, 0.6, 1, -0.05], grows: light }),
    mid: g({ geometry: blades({ n: 8, w: 0.075, lean: 0.5, r: 0.62, joints: 1, seed: 0.52 }), cell: 8, per: 170, reach: [10, 16, 36, 54], size: [0.3, 0.68, 1.25, -0.05], grows: light, tell: 0.3 }),
    // rushes in dark stiff bunches, and cotton grass with its white tufts, wherever the soil is soaked but not yet a stream
    rushes: g({
      geometry: blades({ n: 17, w: 0.022, lean: 0.2, r: 0.16, joints: 1, seed: 0.77, least: 0.6 }),
      cell: 4,
      per: 60,
      reach: [0, 0, 38, 52],
      size: [0.45, 1.0, 1, -0.05],
      grows: 'want=smoothstep(.010,.028,wet)*(1.-smoothstep(.07,.13,wet))*smoothstep(.34,.60,m2.x*.6+m.y*.4);tall=.7+.6*m2.y;tint=.05;',
    }),
    cotton: g({
      geometry: blades({ n: 6, w: 0.014, lean: 0.35, r: 0.4, joints: 2, seed: 0.23, head: 0.06 }),
      cell: 8,
      per: 60,
      reach: [0, 0, 34, 48],
      size: [0.25, 0.45, 1, -0.03],
      grows: 'want=smoothstep(.012,.030,wet)*(1.-smoothstep(.06,.10,wet))*smoothstep(.50,.62,m.x*.6+m2.y*.4)*(1.-wood);tint=.3;',
      petal: 'if(vU.x+vU.y<.01&&h>.9||h>1.05)alb=vec3(.74,.74,.70);else alb=mix(vec3(.05,.05,.015),vec3(.13,.13,.04),h);',
    }),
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
