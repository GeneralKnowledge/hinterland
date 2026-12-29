// Ice on standing water: when it comes, how far down the land it reaches, and when it breaks. It comes with the cold of each snowfall (snow.js), stays longer than the
// snow does, and then goes to pieces: first cracks, then floes, the lowest ponds first. Follows from the day and the number of the world; nothing is saved.
//   frosts(date, seed)    { line, gone: 0..1 }: from `line` up standing water freezes; gone: whether it is just breaking up
//   frozen(s, x, z, y)    0..1: how much of a pond at that height is ice by the cold alone
//   thick(k, deep, hole)  the same where it is so deep, and so far (metres) from the edge of a hole: the shallows freeze first
//   ICE                   the same for a shader (water.js). iced(stage): what is shared by all water of a stage: uIce: line, gone, whether there is any; uHoles: x, z, r
import * as THREE from './vendor/three.module.min.js';
import { smooth, lerp } from './random.js';
import { YEAR } from './world.js';
import { falls, chill } from './snow.js';

const { floor, exp, min } = Math,
  NONE = 2000,
  HOLES = 5;
export const COMES = 1.6, // days it takes
  STAYS = 3, // longer than the snow
  BREAKS = 3;
export function frosts(date, seed = 0) {
  const year = floor(date / YEAR),
    day = date - year * YEAR,
    s = { line: NONE, gone: 0 };
  let going = 0,
    all = 0;
  for (const [l, now] of [
    [falls(year, seed), day],
    [falls(year - 1, seed), day + YEAR],
  ])
    for (const f of l) {
      const t = now - f.from,
        end = f.lasts + f.lies + STAYS;
      if (t < 0 || t > end + BREAKS) continue;
      const far = 1600 * (1 - smooth(0, 0.3, t) + smooth(end + BREAKS - 0.4, end + BREAKS, t)), // out of anybody's sight before it is gone
        line = f.line - 40 + 420 * (1 - smooth(0, COMES, t)) + 420 * smooth(end, end + BREAKS, t) + far,
        w = exp(-line / 25);
      s.line = min(s.line, line);
      going += w * smooth(end - 0.4, end, t);
      all += w;
    }
  if (all) s.gone = going / all;
  return s;
}
export const frozen = (s, x, z, y) =>
  s.line >= NONE ? 0 : smooth(s.line - 20, s.line + 110, y + chill(x, z));
export const thick = (k, deep, hole = 99) =>
  smooth(0.4, 0.6, 1.5 * k - 0.45 * min(1, 0.35 * deep) - 2 * (1 - smooth(-0.8, 0.6, hole)));

export function iced(stage) {
  while (Object.hasOwn(stage, 'show')) stage = Object.getPrototypeOf(stage); // from a part to the whole
  return (stage.ice ??= {
    how: { value: new THREE.Vector4(NONE, 0, 0, 0) },
    holes: { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) },
    set(s, holes) {
      this.how.value.set(s.line, s.gone, s.line < NONE ? 1 : 0, 0);
      this.holes.value.forEach((v, i) => (holes[i] ? v.set(holes[i].x, holes[i].z, holes[i].r, 1) : v.set(0, 0, 0, 0))); // prettier-ignore
    },
  });
}

// iceAt: x how much of it is ice, y how white, z how near an edge. W: where in the world, w: the same small enough to be exact, go: how fast the water runs.
export const ICE = /* glsl */ `
uniform vec4 uIce,uHoles[${HOLES}];uniform float uFreeze;
vec3 plates(vec2 p,float move){vec2 c=floor(p),f=p-c;float a=9.,b=9.,id=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);float h=hash12(c+g),k=hash12(c+g+31.7);
  float d=length(g+.5+.38*sin(vec2(h,k)*6.28+uTime*move*(.15+.2*h))-f);if(d<a){b=a;a=d;id=h;}else b=min(b,d);}return vec3(b-a,id,a);}
vec3 iceAt(vec2 W,vec2 w,float y,float dep,float go){
  float c=45.*sin(W.x/1730.+2.*sin(W.y/2900.))+45.*sin(W.y/1490.+1.7*sin(W.x/2350.+1.)),k=smoothstep(uIce.x-20.,uIce.x+110.,y+c);if(k<=0.)return vec3(0.);
  vec4 n=texture2D(tN,w/16.),m=texture2D(tN,w/2.7);float r=n.x*.6+m.y*.4-.5,hole=99.;
  for(int i=0;i<${HOLES};i++)if(uHoles[i].w>0.)hole=min(hole,length(W-uHoles[i].xy)-uHoles[i].z+r*2.4);
  float still=1.5*sat((go-.56)*3.),want=1.5*k-.45*min(1.,.35*dep)-still-2.*(1.-smoothstep(-.8,.6,hole));
  float grown=want+r*.3,ice=smoothstep(.47,.53,grown),rim=1.-smoothstep(.53,.62,grown);
  vec3 big=plates(w/9.+r*.12,0.);float line=(1.-smoothstep(.004,.022,big.x))*.55,white=smoothstep(.42,.66,n.y*.6+m.x*.4)*.75;
  if(uIce.y>0.){ // it goes to pieces: the gaps widen, and one floe after another is gone
    vec3 q=plates(w/2.6+r*.25,1.);float left=sat(1.5*k-.45*min(1.,.35*dep)-still),gap=.02+.55*(1.-left);
    float floe=smoothstep(gap,gap+.03,q.x)*step(q.y,left*1.5)*step(.01,left)*smoothstep(-.8,.6,hole);
    ice=mix(ice,floe,uIce.y);rim=mix(rim,1.-smoothstep(gap+.03,gap+.12,q.x),uIce.y);white=mix(white,.35+.5*q.y,uIce.y*.7);line*=1.-uIce.y;}
  return vec3(ice,max(white,line),rim*ice);}`;
