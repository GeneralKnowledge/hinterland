// What grows where: oak on the heavy ground, beech where it is light, pine and birch on sand, alder and willow by the water, holm oak towards the dry lands.
import {
  KINDS as ANY,
  OAK,
  BEECH,
  SPRUCE,
  BIRCH,
  PINE,
  ALDER,
  HOLM,
  POLLARD,
  COPPICE,
  Grove,
} from 'base/trees.js';
import { among } from 'base/niche.js';
import { where as map } from 'base/where.js';
import { Cover, blades, fronds, bush, shrub, leaves, twigs, trefoils, FINE, BROAD } from 'base/plants.js';
import { KINDS_NEAR } from 'base/glsl-green.js';
import { noise, hash, smooth, lerp } from 'base/random.js';
import { sample, out, elder, eldest, road, field, OLD } from './land.js';
import { brook, mere, fen, meresNear, fensNear, copse, copsesNear, shiresNear } from './shire.js';

export const KINDS = [
  OAK,
  BEECH,
  SPRUCE,
  BIRCH,
  { ...POLLARD, bark: [0.8, 0.8, 0.76] },
  { ...COPPICE, bark: [0.95, 0.82, 0.7] },
  PINE,
  ALDER,
  { ...ANY[3] }, // willow
  HOLM,
];
const WILD = ['oak', 'beech', 'fir', 'birch', 'pine', 'alder', 'willow', 'holm oak'],
  BY = Object.fromEntries(KINDS.map((k, i) => [k.name, i]));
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
// What the ground is like here, as base/niche.js asks for it. y: how high it is. The map this forest lies on may say how much rain comes down (where.rain).
export function site(x, z, y, bd = brook(x, z).d) {
  const [p, q] = patch(x, z),
    rain = map.rain?.(x, z) ?? 1,
    m = mere(x, z),
    shore = m.m ? m.e - m.m.r : 1e9,
    f = fen(x, z),
    bog = f.f ? f.e - f.f.r : 1e9;
  return {
    rain,
    wet: Math.max(0.85 * smooth(17, 4, bd), 0.8 * smooth(24, 6, shore), 0.9 * smooth(26, 2, bog)),
    rich: lerp(Math.max(-0.1, Math.min(1, 0.36 - 2.4 * p)), -1, smooth(0.12, 0.3, q)), // clay, light soil, and sand where only a few things grow
    warm: 10 - 0.0085 * y + 6.5 * (1 - rain),
  };
}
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
    clump = 0.72 + 0.4 * noise(x / 37, z / 37, 63);
  if (a > wood * clump * 0.96 + (wood > 0.03 && wood < 0.5 ? 0.02 : 0)) return null;
  const t = among(WILD, site(x, z, y, bd), x, z, b);
  if (!t) return null;
  let kind = BY[t.name];
  if (t.name === 'pine' && a > wood * clump * 0.74) return null; // a pine wood is an open one, or nothing would come up in it
  // Birch is first wherever light has got in, and gives way to the others later. It does not like it as dry as holm oak does.
  if (wood < 0.72 && (b * 7.3) % 1 < 0.42 && ['oak', 'beech', 'pine'].includes(t.name)) kind = BY.birch;
  const young = hash(Math.round(x * 7), Math.round(z * 7), 65);
  const size =
    kind === BY.birch ? 0.6 + 0.6 * young : young < 0.16 ? 0.34 + young : 0.72 + 0.5 * young ** 1.3;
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
// Which trees stand round about, for everything the graphics card strews under them. how: how much of it, 0..1; year: 0..1 from spring.
export function underfoot({ uKindP, uKindQ, uFloor }, x, z, year, how = 1) {
  const e = 24,
    a = patch(x, z),
    b = patch(x + e, z),
    c = patch(x, z + e);
  uKindP.value.set(a[0], (b[0] - a[0]) / e, (c[0] - a[0]) / e);
  uKindQ.value.set(a[1], (b[1] - a[1]) / e, (c[1] - a[1]) / e);
  uFloor.value.set(how, year, 0, 0);
}
// `be`, `fi`: how much beech and fir there is; `damp`: near water. Under beech hardly anything grows, for want of light and for the leaves that lie there for years.
const DAMP =
  'float be=beechAt(rel),fi=firAt(rel),damp=smoothstep(.001,.008,wet),deep=smoothstep(.5,.85,wood);';
// What sort of ground a tile is, looked up once: no plant is asked for where it could not stand anyway. ok is given how thick the wood is, how much beech, how much fir.
const sorts = new Map();
const where = ok => (x, z) => {
  const key = x + ',' + z;
  let s = sorts.get(key);
  if (!s) {
    if (sorts.size > 9000) sorts.clear();
    const [p, q] = patch(x, z),
      fi = smooth(0.22, 0.38, q);
    sample(x, z);
    sorts.set(key, (s = [out.hue, smooth(0, 0.14, p) * (1 - fi), fi]));
  }
  return ok(...s);
};
const SHADY = where(wood => wood > 0.12); // leaves and twigs, with some room for the tile's far corners
// Whether a square of 8 m, by its middle, lies in the part of a worked wood that was cut last.
const cutOver = (x, z) => {
  const { c, e, part } = copse(x, z);
  return !!c && e < c.r - 2 && part === 0;
};
export function growing(stage) {
  // Grass and reeds can do with little rain, as long as they have water; everything else in here belongs to a forest.
  const g = o => new Cover(stage, { head: KINDS_NEAR, ...o, grows: DAMP + o.grows + (o.hardy ? '' : 'want*=smoothstep(.6,.88,rainAt(rel));') }), // prettier-ignore
    light =
      'want=smoothstep(.70,.82,ny)*(1.-smoothstep(.07,.17,rock))*(1.-smoothstep(.15,.5,wet))*mix(1.,.22,smoothstep(.35,.8,wood))*(1.-.7*be*deep)*(1.-.6*fi*deep);tall=(.6+.9*m.x)*mix(1.,.55,smoothstep(.3,.7,wood));tint=smoothstep(.35,.75,textureLod(tN,W/257.,0.).x*.7+m2.y*.35);tint=mix(tint,1.25,.85*smoothstep(.95,.5,rainAt(rel)));';
  // Close by with petals, and from there on without: nobody can tell, and there are thousands of them.
  const flowers = {
    cell: 8,
    per: 80,
    size: [0.28, 0.6, 1, -0.03],
    grows:
      'want=smoothstep(.76,.86,ny)*(1.-smoothstep(.02,.15,rock+wet))*smoothstep(.52,.66,m.y*.6+textureLod(tN,W/190.,0.).x*.45)*mix(1.,.8,wood);tint=wood>.6?.62:floor(fract(m.x*3.+r2.y*.35)*4.)/3.;',
    petal:
      'if(vU.x+vU.y<.01&&h>.9||h>1.05){alb=vC.x<.2?vec3(.75,.72,.62):vC.x<.5?vec3(.62,.42,.05):vC.x<.8?vec3(.22,.20,.62):vec3(.62,.10,.13);}else alb=mix(vec3(.03,.06,.012),vec3(.09,.16,.03),h);',
  };
  const spring = {
    cell: 8,
    per: 120,
    size: [0.42, 0.78, 1, -0.02],
    only: (x, z) => copsesNear(x, z, 55).length > 0,
    wants: cutOver,
    grows:
      'want=smoothstep(.70,.82,ny)*(1.-smoothstep(.02,.15,rock+wet))*smoothstep(.30,.52,m.y*.6+textureLod(tN,W/70.,0.).x*.45);tint=smoothstep(.40,.58,textureLod(tN,W/44.,0.).y*.8+m2.x*.2);',
    petal:
      'if(vU.x+vU.y<.01&&h>.9||h>1.05){alb=vC.x>.5?vec3(.17,.19,.62):vC.x>.2?vec3(.74,.68,.24):vec3(.76,.76,.72);}else alb=mix(vec3(.03,.06,.012),vec3(.09,.17,.03),h);',
  };
  return {
    grass: g({
      hardy: true,
      geometry: blades({ n: 9, w: 0.03, lean: 0.55, r: 0.42, joints: 2, seed: 0.31 }),
      cell: 4,
      per: 170,
      reach: [0, 0, 11, 17],
      size: [0.3, 0.78, 1, -0.05],
      grows: light,
    }),
    mid: g({
      hardy: true,
      geometry: blades({ n: 8, w: 0.075, lean: 0.5, r: 0.62, joints: 1, seed: 0.52 }),
      cell: 8,
      per: 170,
      reach: [10, 16, 36, 54],
      size: [0.38, 0.86, 1.25, -0.05],
      grows: light,
      tell: 0.3,
    }),
    reeds: g({
      hardy: true,
      geometry: blades({ n: 9, w: 0.035, lean: 0.25, r: 0.4, joints: 2, seed: 0.13 }),
      cell: 8,
      per: 170,
      reach: [0, 0, 20, 28],
      size: [1.1, 2.6, 0.8, -0.2],
      only: (x, z) => fensNear(x, z, 95).length + meresNear(x, z, 95).length > 0,
      grows:
        'want=smoothstep(.03,.12,wet)*(1.-smoothstep(.42,.62,wet))*smoothstep(.36,.50,m.y*.45+textureLod(tN,W/60.,0.).x*.55)*.95;tint=.35;',
    }), // with their feet wet, in stands with open water between them
    reedsFar: g({
      hardy: true,
      geometry: blades({ n: 9, w: 0.035, lean: 0.25, r: 0.4, joints: 1, seed: 0.13 }),
      cell: 8,
      per: 170,
      reach: [19, 27, 60, 88],
      size: [1.1, 2.6, 0.8, -0.2],
      only: (x, z) => fensNear(x, z, 95).length + meresNear(x, z, 95).length > 0,
      grows:
        'want=smoothstep(.03,.12,wet)*(1.-smoothstep(.42,.62,wet))*smoothstep(.36,.50,m.y*.45+textureLod(tN,W/60.,0.).x*.55)*.95;tint=.35;',
    }),
    flowers: g({
      ...flowers,
      geometry: blades({ n: 5, w: 0.018, lean: 0.4, r: 0.55, joints: 2, seed: 0.41, head: 0.075 }),
      reach: [0, 0, 11, 16],
    }),
    flowersFar: g({
      ...flowers,
      geometry: blades({
        n: 5,
        w: 0.018,
        lean: 0.4,
        r: 0.55,
        joints: 1,
        seed: 0.41,
        head: 0.075,
        plain: true,
      }),
      reach: [10, 15, 34, 48],
    }), // under the trees they are all blue
    // where a wood has just been cut the light wakes what was waiting: windflowers and primroses first, then blue all over
    spring: g({
      ...spring,
      geometry: blades({ n: 6, w: 0.02, lean: 0.4, r: 0.6, joints: 1, seed: 0.47, head: 0.095 }),
      reach: [0, 0, 11, 16],
    }),
    springFar: g({
      ...spring,
      geometry: blades({ n: 6, w: 0.02, lean: 0.4, r: 0.6, joints: 1, seed: 0.47, head: 0.095, plain: true }),
      reach: [10, 15, 34, 48],
    }),
    // The fern that stands alone, in shade and best near water.
    ferns: g({
      wants: where(wood => wood > 0.08),
      geometry: fronds({ n: 8, w: 0.46, arch: 1 }),
      cell: 8,
      per: 34,
      reach: [0, 0, 44, 62],
      size: [0.4, 1.05, 1.15, -0.05],
      leaves: true,
      tell: 0.6,
      grows:
        'want=smoothstep(.60,.72,ny)*(1.-smoothstep(.10,.2,rock))*(1.-smoothstep(.05,.3,wet))*smoothstep(.22,.50,wood)*max(.75*damp,.85*smoothstep(.46,.62,m.y*.65+textureLod(tN,W/240.,0.).y*.4))*(1.-.75*be*(1.-damp))*(1.-.5*fi);tint=m2.x*.7;',
    }),
    // Bracken: tall, in one great stand where some light comes through, never on wet ground; rust-red from autumn on.
    bracken: g({
      wants: where((wood, be, fi) => wood > 0.05 && be < 0.95 && fi < 0.98),
      geometry: fronds({ n: 4, w: 0.62, arch: 0.72, joints: 3, seed: 0.66 }),
      cell: 8,
      per: 34,
      reach: [0, 0, 44, 62],
      size: [0.6, 1.25, 0.95, -0.05],
      leaves: true,
      tell: 0.7,
      grows:
        'want=smoothstep(.62,.74,ny)*(1.-smoothstep(.05,.14,rock))*(1.-damp)*smoothstep(.16,.36,wood)*(1.-.75*smoothstep(.72,.95,wood))*smoothstep(.55,.63,textureLod(tN,W/330.+.4,0.).x*.75+m.x*.25)*(1.-be)*(1.-.7*fi);tint=mix(m2.y*.6,1.45+.5*r2.w,smoothstep(.50+.1*r2.z,.66,uFloor.y)*(1.-smoothstep(.97,1.,uFloor.y)));tall=.75+.5*smoothstep(.55,.75,m.x);',
    }),
    // Hazel: many stems from one root, above a head's height where there is light, seldom under closed oak, never under beech.
    bushes: g({
      ragged: true,
      sheds: true,
      wants: where((wood, be, fi) => be < 0.97 && fi < 0.97),
      geometry: shrub({ stems: 9, layer: BROAD, size: 0.42 }),
      cell: 16,
      per: 9,
      reach: [0, 0, 95, 135],
      size: [1.1, 3.1, 0.95, -0.1],
      leaves: true,
      tell: 0.8,
      grows:
        'want=smoothstep(.55,.70,ny)*(1.-smoothstep(.10,.2,rock))*(1.-smoothstep(.04,.2,wet))*smoothstep(.04,.24,wood)*(1.-.72*smoothstep(.6,.95,wood))*(1.-.95*be)*(1.-.9*fi)*smoothstep(.30,.5,m.x*.6+m2.x*.4);tint=.35+.6*m.x;',
    }),
    // Bramble: a low thicket wherever a gap lets the sun in.
    broadleaf: g({
      ragged: true,
      wants: where((wood, be) => be < 0.97),
      geometry: bush({ n: 32, layer: BROAD, size: 0.5, seed: 0.7 }),
      cell: 16,
      per: 22,
      reach: [0, 0, 60, 85],
      size: [0.45, 0.95, 1.9, -0.14],
      leaves: true,
      tell: 0.7,
      grows:
        'want=smoothstep(.55,.70,ny)*(1.-smoothstep(.10,.2,rock))*smoothstep(.06,.22,wood)*(1.-.85*smoothstep(.62,.9,wood))*smoothstep(.50,.60,m.x*.5+textureLod(tN,W/210.,0.).z*.5)*(1.-smoothstep(.1,.3,wet))*(1.-.9*be)*(1.-.6*fi);tint=m2.y*.8;',
    }),
    // Holly: dark, the one bush that stands the shade of oak and beech.
    holly: g({
      ragged: true,
      wants: where((wood, be, fi) => wood > 0.45 && fi < 0.97),
      geometry: bush({ n: 44, layer: BROAD, size: 0.5, seed: 0.23 }),
      cell: 16,
      per: 4,
      reach: [0, 0, 70, 100],
      size: [0.7, 2.6, 0.72, -0.1],
      leaves: true,
      tell: 0.9,
      grows:
        'want=smoothstep(.55,.70,ny)*(1.-smoothstep(.03,.1,rock+wet*8.))*smoothstep(.6,.8,wood)*(1.-fi)*smoothstep(.40,.60,textureLod(tN,W/150.+.7,0.).x)*.55;tint=0.;',
    }),
    // Heather, on sand wherever pines let the light in. For a few weeks at the end of summer it is purple.
    heather: g({
      wants: where((wood, be, fi) => fi > 0.05),
      geometry: blades({ n: 26, w: 0.04, lean: 0.6, r: 0.4, joints: 1, seed: 0.57 }),
      cell: 8,
      per: 150,
      reach: [0, 0, 34, 48],
      size: [0.22, 0.5, 1.3, -0.03],
      grows:
        'want=smoothstep(.1,.5,fi)*smoothstep(.70,.82,ny)*(1.-smoothstep(.03,.12,rock))*(1.-smoothstep(.02,.1,wet))*(1.-.3*smoothstep(.6,.95,wood))*smoothstep(.36,.50,m.x*.55+m2.y*.45);tint=.98*(m2.x*.6+r2.y*.4)+floor(8.*smoothstep(.36,.42,uFloor.y)*(1.-smoothstep(.54,.62,uFloor.y)));',
      petal:
        'float fl=floor(vC.x)/8.,own=fract(vC.x);alb=mix(vec3(.030,.030,.016),mix(vec3(.080,.092,.036),vec3(.105,.075,.040),own),h);if(h>.32)alb=mix(alb,mix(vec3(.20,.045,.17),vec3(.33,.09,.27),own),fl);',
    }),
    // Wood sorrel, over moss in the shade.
    sorrel: g({
      wants: SHADY,
      geometry: trefoils({ n: 10, r: 0.34 }),
      cell: 4,
      per: 18,
      reach: [0, 0, 8, 12],
      size: [0.8, 1.35, 1, 0],
      lies: true,
      grows:
        'want=smoothstep(.62,.74,ny)*(1.-smoothstep(.03,.1,rock))*smoothstep(.4,.7,wood)*smoothstep(.45,.57,textureLod(tN,w/64.,0.).y*.55+textureLod(tN,w/8.,0.).x*.45+.08*damp+.05*fi-.07*be)*.9;tint=.3;',
      petal: 'alb=mix(vec3(.035,.075,.016),vec3(.095,.165,.035),h);',
    }),
    // Loose leaves on top of the ones the ground is painted with.
    fallen: g({
      wants: where((wood, be, fi) => wood > 0.12 && fi < 0.9),
      geometry: leaves({ n: 12, r: 0.55 }),
      cell: 4,
      per: 24,
      reach: [0, 0, 7, 11],
      size: [0.8, 1.2, 1, 0],
      lies: true,
      grows:
        'want=smoothstep(.55,.70,ny)*smoothstep(.2,.6,wood)*(1.-smoothstep(.1,.25,wet))*(1.-.85*fi)*(.45+.4*be+.5*smoothstep(.52,.66,uFloor.y)*(1.-smoothstep(.85,1.,uFloor.y)));tint=be;',
      petal:
        'alb=mix(mix(vec3(.055,.038,.023),vec3(.150,.116,.074),vU.x),mix(vec3(.050,.025,.013),vec3(.136,.074,.038),vU.x),clamp(vC.x*.8+vU.y*.45-.15,0.,1.));',
    }),
    twigs: g({
      wants: SHADY,
      geometry: twigs({ n: 3 }),
      cell: 8,
      per: 12,
      reach: [0, 0, 15, 23],
      size: [0.6, 1.3, 1, 0],
      lies: true,
      grows: 'want=smoothstep(.55,.70,ny)*(1.-smoothstep(.1,.25,wet))*smoothstep(.25,.6,wood)*.75;tint=.5;',
      petal: 'alb=mix(vec3(.030,.022,.016),vec3(.090,.070,.052),vU.x);',
    }),
  };
}
export const forest = (stage, far) =>
  new Grove(stage, { plant, also: elders, far, spacing: 7.4, kinds: KINDS });
