// What grows where. Meadow by the water, ferns under the trees, reeds with wet feet, forest up the sides until it gets too high.
import { HAY, Cover, blades, fronds, bush, FINE, BROAD, NEEDLE } from 'base/plants.js';
import { beds } from 'base/flowers.js';
import { Grove, KINDS as ANY, HIGH, OAK, BEECH, SPRUCE, BIRCH, ALDER as BY_WATER } from 'base/trees.js';
import { among } from 'base/niche.js';
import { where } from 'base/where.js';
import { noise, hash, smooth } from 'base/random.js';
import { sample, out, river, half, middle, floorWide } from './land.js';

const LOW = [OAK, BEECH, SPRUCE, BIRCH, BY_WATER, { ...ANY[3] }]; // the last is willow
export const KINDS = [...LOW, ...HIGH];
const [, , DWARF, ALDER] = HIGH.map((_, i) => LOW.length + i),
  BY = Object.fromEntries(KINDS.map((k, i) => [k.name, i])),
  FLOOR = ['oak', 'beech', 'fir', 'birch', 'alder', 'willow'],
  SLOPE = ['beech', 'fir', 'larch', 'stone pine'];
// How far up the mountains a place is, by what grows there: 0 to 1 leafy wood, to 2 dark firs, to 3 larch and pine up to the last trees, to 4 low
// scrub, to 5 mountain meadow, and above that stone and snow. sun: how much it leans to the south, where everything climbs higher.
const BELTS = [-60, 240, 470, 690, 830, 1020];
export function belt(x, z, y = sample(x, z), sun = 0) {
  const up = y + 0.006 * z + 45 * noise(x / 330, z / 330, 64) - 70 * Math.max(-1, Math.min(1, sun));
  for (let i = 1; i < BELTS.length; i++)
    if (up < BELTS[i]) return Math.max(0, i - 1 + (up - BELTS[i - 1]) / (BELTS[i] - BELTS[i - 1]));
  return 5 + (up - BELTS[5]) / 200;
}
// How warm it is that far up, over the year, for base/niche.js.
const WARM = [10, 7.9, 5.5, 2.6, 1.4, 0.2];
export const warmth = b1 => {
  const i = Math.min(4, Math.floor(b1));
  return WARM[i] + (WARM[i + 1] - WARM[i]) * Math.min(1, b1 - i);
};
export const HILLS = 300; // below that height nothing is asked about belts
// What stands on high ground: null where it is nothing. b1: its belt.
function high(x, z, a, b, y, b1, slope) {
  const { rock } = out,
    wood = Math.max(0, out.hue),
    clump = noise(x / 37, z / 37, 65),
    luck = hash(Math.round(x * 7), Math.round(z * 7), 63);
  // Alder has the gullies, where snow slides down and meltwater runs, and the banks of whatever water there is.
  if (b1 > 1.5 && b1 < 4.1) {
    const e = 17,
      hollow = (sample(x + e, z) + sample(x - e, z) + sample(x, z + e) + sample(x, z - e)) / 4 - y,
      damp =
        Math.max(smooth(1.6, 3.8, hollow), smooth(0.005, 0.03, -rock)) *
        smooth(1.5, 2, b1) *
        smooth(4.1, 3.6, b1);
    if (a < 0.85 * damp) return { kind: ALDER, size: 0.55 + 0.6 * luck };
  }
  if (rock < -0.04) return null;
  // The last trees stand further and further apart, smaller, and in the lee of each other.
  const thin = smooth(3.25, 2.4, b1);
  if (b1 < 3.25 && a < wood * (0.55 + 0.6 * clump) * 1.05 * thin) {
    const t = among(SLOPE, { rain: 1.1, wet: 0, rich: 0, warm: warmth(b1) }, x, z, b);
    if (t)
      return {
        kind: BY[t.name],
        size: (0.6 + 0.6 * luck ** 1.4) * (1 - 0.42 * smooth(2.2, 3.2, b1)),
      };
  }
  const low = smooth(2.45, 3.1, b1) * smooth(4.15, 3.4, b1) * smooth(-0.12, 0.3, clump);
  if (slope < 1.1 && a < 0.62 * low)
    return { kind: DWARF, size: (0.6 + 0.7 * luck) * (1 - 0.35 * smooth(3.2, 4.1, b1)) };
  return null;
}
// The rule for one tree. a, b: chance.
export function plant(x, z, a, b) {
  const y = sample(x, z),
    wood = out.hue,
    rock = out.rock;
  if (rock > 0.28 || (rock < -0.04 && y < HILLS)) return null;
  const clump = 0.55 + 0.6 * noise(x / 41, z / 41, 61);
  const lone = wood > 0.02 && a > 0.988;
  if (a > wood * clump * 0.96 && !lone && y < HILLS) return null;
  const e = 2.5,
    gx = (sample(x + e, z) - y) / e,
    gz = (sample(x, z + e) - y) / e,
    slope = Math.hypot(gx, gz);
  if (slope > 1.25) return null;
  if (y >= HILLS) {
    const b1 = belt(x, z, y, -gz);
    if (b1 >= 1.7) {
      sample(x, z); // the last word on this place, for `out`
      const t = high(x, z, a, b, y, b1, slope);
      if (t) t.y = y - 0.25 - 0.5 * slope * Math.min(1, t.kind < DWARF ? 1 : 0.5);
      return t;
    }
    if (rock < -0.04 || (a > wood * clump * 0.96 && !lone)) return null;
  }
  const rel = y + 0.006 * z,
    dr = Math.abs(x - river(z)) - half(z),
    d = Math.abs(x - middle(z)) - floorWide(z),
    rain = where.rain?.(x, z) ?? 1,
    t = among(
      FLOOR,
      {
        rain,
        wet: 0.85 * smooth(30, 5, dr),
        // clay on the valley's floor, light and stony up its sides
        rich: 0.5 - 0.7 * smooth(-10, 60, d) + 1.1 * noise(x / 150, z / 150, 62),
        warm: warmth(belt(x, z, y, -gz)) + 6.5 * (1 - rain),
      },
      x,
      z,
      b,
    );
  if (!t) return null;
  const kind = BY[t.name];
  const size =
    (lone ? 1.15 : 0.62 + 0.62 * hash(Math.round(x * 7), Math.round(z * 7), 63) ** 1.4) *
    (1 - 0.35 * smooth(420, 760, rel));
  return { kind, size, y: y - 0.25 - 0.5 * slope };
}
// The same height for a shader: up, in metres above the valley's floor, a little ragged so that no belt ends in a line.
const UP = 'float hi=g+uCam.y+.006*W.y+(m.x-.5)*70.;';
export function growing(stage) {
  // Whether there is any high ground close enough to have plants of its own on it. Down in the valley none of them costs anything.
  const above = h => (x, z) => {
    for (const [a, b] of [[0, 0], [90, 0], [-90, 0], [0, 90], [0, -90]]) if (sample(x + a, z + b) + 0.006 * z > h) return true; // prettier-ignore
    return false;
  };
  // Close by with petals, and from there on without: nobody can tell, and there are thousands of them.
  const flowers = {
    cell: 8,
    per: 70,
    size: [0.35, 0.85, 1, -0.03],
    grows:
      'want=smoothstep(.76,.86,ny)*(1.-smoothstep(.02,.15,rock+wet))*(1.-smoothstep(.12,.40,wood))*smoothstep(.50,.66,m.y*.6+textureLod(tN,W/330.,0.).x*.45);tint=floor(fract(m.x*3.+r2.y*.35)*4.)/3.;',
    petal:
      'if(vU.x+vU.y<.01&&h>.9||h>1.05){vec3 q=vC.x<.2?vec3(.75,.72,.62):vC.x<.5?vec3(.62,.42,.05):vC.x<.8?vec3(.30,.16,.52):vec3(.62,.10,.13);alb=q;}else alb=mix(vec3(.03,.06,.012),vec3(.09,.16,.03),h);',
  };
  const HEATH =
      UP +
      'want=smoothstep(.55,.72,ny)*(1.-smoothstep(.22,.45,rock))*(1.-smoothstep(.02,.1,wet))*smoothstep(540.,680.,hi)*(1.-smoothstep(810.,930.,hi))*smoothstep(.46,.56,m.z*.7+m2.x*.3);',
    alps = {
      ...flowers,
      cell: 8,
      per: 90,
      size: [0.07, 0.2, 1.5, -0.01],
      only: above(640),
      grows:
        UP +
        'want=smoothstep(.70,.82,ny)*(1.-smoothstep(.10,.30,rock))*(1.-smoothstep(.02,.1,wet))*smoothstep(700.,800.,hi)*(1.-smoothstep(1000.,1120.,hi))*smoothstep(.36,.52,m2.y);tint=floor(fract(m.z*3.+r2.y*.3)*4.)/3.;',
      petal:
        'if(vU.x+vU.y<.01&&h>.85){alb=vC.x<.2?vec3(.05,.10,.62):vC.x<.5?vec3(.66,.50,.05):vC.x<.8?vec3(.70,.68,.62):vec3(.58,.12,.34);}else alb=vec3(.045,.085,.02);',
    };
  const g = o => new Cover(stage, o),
    meadow =
      'want=smoothstep(.72,.84,ny)*(1.-smoothstep(.07,.17,rock))*(1.-smoothstep(.12,.45,wet))*mix(1.,.30,smoothstep(.25,.6,wood));tall=(.55+.95*m.x)*mix(1.,.62,smoothstep(.2,.6,wood));tint=smoothstep(.35,.75,textureLod(tN,W/257.,0.).x*.7+m2.y*.35);' +
      UP +
      'tall*=mix(1.,.36,smoothstep(640.,860.,hi));want*=1.-.92*smoothstep(960.,1140.,hi);tint=mix(tint,.75+.25*m2.x,.7*smoothstep(700.,900.,hi));' +
      HAY;
  const L = {
    grass: g({
      turfy: true,
      geometry: blades({ n: 10, w: 0.03, lean: 0.75, r: 0.46, joints: 2, seed: 0.31 }),
      cell: 4,
      per: 190,
      reach: [0, 0, 11, 17],
      size: [0.3, 0.78, 1, -0.05],
      grows: meadow,
    }),
    // Low and fine, between the tall ones, for whoever kneels: only a few steps far.
    sward: g({
      turfy: true,
      geometry: blades({ n: 16, w: 0.036, lean: 0.8, r: 0.8, joints: 1, seed: 0.77, least: 0.4 }),
      cell: 4,
      per: 210,
      reach: [0, 0, 3, 5],
      size: [0.12, 0.3, 1, -0.01],
      grows: meadow + 'tall=1.;tint=.15+.5*r2.w;',
      petal: 'alb=mix(vG*.85,vG*1.5,h*.8+vC.x*.2);',
    }),
    mid: g({
      turfy: true,
      geometry: blades({ n: 8, w: 0.075, lean: 0.5, r: 0.62, joints: 1, seed: 0.52 }),
      cell: 8,
      per: 190,
      reach: [10, 16, 36, 54],
      size: [0.38, 0.86, 1.25, -0.05],
      grows: meadow,
      tell: 0.3,
    }),
    wide: g({
      turfy: true,
      geometry: blades({ n: 7, w: 0.2, lean: 0.45, r: 0.95, joints: 1, seed: 0.77 }),
      cell: 16,
      per: 170,
      reach: [32, 52, 110, 165],
      size: [0.42, 0.95, 1.7, -0.06],
      grows: meadow,
      tell: 0.2,
    }),
    reeds: g({
      geometry: blades({ n: 9, w: 0.035, lean: 0.25, r: 0.4, joints: 2, seed: 0.13 }),
      cell: 8,
      per: 60,
      reach: [0, 0, 20, 28],
      size: [1.0, 2.1, 0.8, -0.2],
      grows:
        'want=smoothstep(.03,.12,wet)*(1.-smoothstep(.42,.62,wet))*smoothstep(.42,.56,m.y)*.95;tint=.35;',
    }),
    reedsFar: g({
      geometry: blades({ n: 9, w: 0.035, lean: 0.25, r: 0.4, joints: 1, seed: 0.13 }),
      cell: 8,
      per: 60,
      reach: [19, 27, 55, 80],
      size: [1.0, 2.1, 0.8, -0.2],
      grows:
        'want=smoothstep(.03,.12,wet)*(1.-smoothstep(.42,.62,wet))*smoothstep(.42,.56,m.y)*.95;tint=.35;',
    }),
    ...beds(g, {
      kinds: ['oxeye', 'buttercup', 'clover', 'knapweed', 'plantain', 'bent'],
      want: 'want=smoothstep(.76,.86,ny)*(1.-smoothstep(.02,.15,rock+wet))*(1.-smoothstep(.12,.40,wood))*smoothstep(.48,.62,m.y*.6+textureLod(tN,W/330.,0.).x*.45);',
    }),
    ferns: g({
      geometry: fronds({ n: 8, w: 0.46, arch: 1 }),
      cell: 8,
      per: 26,
      reach: [0, 0, 42, 60],
      size: [0.45, 1.05, 1.15, -0.05],
      leaves: true,
      tell: 0.6,
      grows:
        'want=smoothstep(.60,.72,ny)*(1.-smoothstep(.25,.5,rock))*(1.-smoothstep(.05,.2,wet))*smoothstep(.22,.50,wood)*smoothstep(.30,.52,m.y);tint=m2.x;',
    }),
    bushes: g({
      geometry: bush({ n: 20, layer: FINE, size: 0.62 }),
      cell: 16,
      per: 17,
      reach: [0, 0, 120, 165],
      size: [0.7, 2.0, 1.2, -0.1],
      leaves: true,
      tell: 0.85,
      grows:
        'want=smoothstep(.55,.70,ny)*(1.-smoothstep(.30,.55,rock))*(1.-smoothstep(.04,.2,wet))*smoothstep(.04,.24,wood)*(1.-.55*smoothstep(.5,.9,wood))*.85;tint=m.x;',
    }),
    broadleaf: g({
      geometry: bush({ n: 12, layer: BROAD, size: 0.72, seed: 0.7 }),
      cell: 16,
      per: 10,
      reach: [0, 0, 70, 100],
      size: [0.4, 1.1, 1.3, -0.05],
      leaves: true,
      tell: 0.8,
      grows:
        'want=smoothstep(.55,.70,ny)*(1.-smoothstep(.35,.6,rock))*smoothstep(.02,.15,wood+wet*.5)*(1.-smoothstep(.2,.4,wet));tint=m2.y;',
    }),
    // Heath: bilberry, and alpine roses where it lies deep under snow in winter. It goes red in autumn.
    heath: g({
      geometry: bush({ n: 17, layer: FINE, size: 0.44, seed: 0.23 }),
      cell: 16,
      per: 130,
      reach: [0, 0, 50, 72],
      size: [0.26, 0.6, 1.1, -0.1],
      leaves: true,
      tell: 0.75,
      sheds: true,
      only: above(520),
      grows: HEATH + 'tint=.15+.35*m2.y;',
    }),
    roses: g({
      ...flowers,
      geometry: blades({
        n: 12,
        w: 0.01,
        lean: 0.4,
        r: 0.5,
        joints: 1,
        seed: 0.61,
        head: 0.036,
      }),
      cell: 16,
      per: 130,
      reach: [0, 0, 26, 38],
      size: [0.26, 0.56, 1.3, 0.02],
      only: above(520),
      grows: HEATH + 'want*=smoothstep(.45,.6,m2.z);tint=m.x;',
      petal: 'alb=vU.x+vU.y<.01&&h>.85?vec3(.52,.055,.15):vec3(.03,.06,.012);',
    }),
    // Mountain pine between the larger ones that are trees (HIGH in base/trees.js), and juniper.
    scrub: g({
      geometry: bush({ n: 18, layer: NEEDLE, size: 0.62, seed: 0.37 }),
      cell: 16,
      per: 12,
      reach: [0, 0, 105, 150],
      size: [0.55, 1.4, 1.2, -0.12],
      leaves: true,
      tell: 0.8,
      only: above(600),
      grows:
        UP +
        'want=smoothstep(.55,.70,ny)*(1.-smoothstep(.25,.5,rock))*(1.-smoothstep(.02,.1,wet))*smoothstep(640.,720.,hi)*(1.-smoothstep(850.,940.,hi))*smoothstep(.40,.58,m.y);tint=.1+.2*m2.x;',
    }),
    // The turf itself: sedge and mat grass, short and close.
    turf: g({
      geometry: blades({ n: 14, w: 0.03, lean: 0.9, r: 0.42, joints: 1, seed: 0.47 }),
      cell: 8,
      per: 420,
      reach: [0, 0, 24, 36],
      size: [0.12, 0.3, 1.9, -0.02],
      only: above(640),
      tell: 0.35,
      grows:
        UP +
        'want=smoothstep(.66,.80,ny)*(1.-smoothstep(.10,.30,rock))*(1.-smoothstep(.02,.1,wet))*smoothstep(660.,780.,hi)*(1.-smoothstep(970.,1110.,hi))*(.45+.55*smoothstep(.3,.5,m2.x));tint=.35+.6*m2.z;',
    }),
    // Low flowers of the short turf: blue, yellow, white and pink, each in drifts of its own.
    alpine: g({
      ...alps,
      geometry: blades({ n: 7, w: 0.012, lean: 0.3, r: 0.5, joints: 1, seed: 0.83, head: 0.12 }),
      reach: [0, 0, 11, 16],
    }),
    alpineFar: g({
      ...alps,
      geometry: blades({ n: 7, w: 0.012, lean: 0.3, r: 0.5, joints: 1, seed: 0.83, head: 0.14, plain: true }),
      reach: [10, 15, 30, 44],
    }),
    // Cotton grass and kingcups on wet ground high up, by springs, streams and ponds, wherever the land has any.
    boggy: g({
      ...flowers,
      geometry: blades({
        n: 9,
        w: 0.014,
        lean: 0.35,
        r: 0.6,
        joints: 1,
        seed: 0.29,
        head: 0.09,
        plain: true,
      }),
      per: 110,
      reach: [0, 0, 34, 48],
      size: [0.22, 0.46, 1.3, -0.03],
      only: above(230),
      grows:
        UP +
        'want=smoothstep(200.,260.,hi)*smoothstep(.004,.02,wet)*(1.-smoothstep(.10,.17,wet))*smoothstep(.70,.82,ny);tint=step(.52,m2.y)*.9;',
      petal:
        'alb=vU.x+vU.y<.01&&h>.85?(vC.x>.5?vec3(.68,.66,.60):vec3(.66,.46,.03)):mix(vec3(.03,.06,.012),vec3(.09,.16,.03),h);',
    }),
  };
  return L;
}
export const forest = (stage, far) => new Grove(stage, { plant, far, kinds: KINDS });
