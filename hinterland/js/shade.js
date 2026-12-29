// The ground as it is drawn: sand with the ruts of ways.js in it, turf and forest floor, and one breaking up into the other at a border.
import { sandV, FRAG } from 'base/glsl.js';
import { turfF } from 'base/glsl-green.js';
import { littered } from 'base/plants.js';
import { trodden } from 'base/ways.js';
import { SHORED } from 'base/ocean.js';
import { STREET, LEANS, streets } from 'base/street-ground.js';
import { SIDE } from './paving.js';
const change = (s, ...p) => {
  for (const [a, b] of p) {
    if (!s.includes(a)) throw Error(`the ground shader has changed: ${a}`);
    s = s.replace(a, () => b);
  }
  return s;
};
// The streets of the cities, as their plan and their money made them (paving.js, base/street-ground.js). The first city lies in the dry land: there it is dust, no mud.
const PLAN = /* glsl */ `
uniform vec2 uPave[2]; // the middles of the cities, as seen from the eye
uniform sampler2D tPave;`;
// The same for whatever is built there: what lies against its foot.
export const FOOT = /* glsl */ `${PLAN}
vec4 underfoot(vec2 rel){
  for(int i=0;i<2;i++){vec2 q=rel-uPave[i];if(max(abs(q.x),abs(q.y))>350.)continue;
    vec4 m=texture2D(tPave,vec2(q.x/${SIDE}.+.5,(q.y/${SIDE}.+.5+float(i))*.5));if(m.x+m.y<.02)continue;
    return vec4(smoothstep(.34,.60,m.y+(texture2D(tN,(uCamMod+rel)/4.).y-.5)*.20),m.z,m.w*smoothstep(.36,.50,m.x),i>0?0.:1.);}
  return vec4(-1.);
}`;
const PAVED = /* glsl */ `${PLAN}
${STREET}
float pave(vec2 rel,float d,inout vec3 alb,inout vec2 bump,inout float cover,inout float pool){
  for(int i=0;i<2;i++){vec2 q=rel-uPave[i];if(max(abs(q.x),abs(q.y))>350.)continue;
    vec4 m=texture2D(tPave,vec2(q.x/${SIDE}.+.5,(q.y/${SIDE}.+.5+float(i))*.5));if(m.x+m.y<.02)continue;
    vec2 w=uCamMod+rel;float dry=i>0?0.:1.,bare=smoothstep(.34,.60,m.y+(texture2D(tN,w/4.).y-.5)*.20);
    return street(w,d,(m.x-.5)*8.,bare,m.z,m.w,dry,i>0?.52:1.,alb,bump,cover,pool);} // under a paler sky darker stones
  return 0.;
}`,
  ASKS = 'pave(rel,d,alb,bump,cover,pool)',
  LAST = '  gl_FragColor=vec4(film(air(c,vP)),1.);\n}',
  // and by the sea, after the streets
  shore = sandy => [
    [LEANS, `  float wetted=shored(rel,vP.y+uCam.y,d,n,${sandy}.,alb,bump,cover);\n${LEANS}`],
    [LAST, `  c=gleam(c,wetted,sh,n,V);\n${LAST}`],
  ];
const sand = change(
    trodden().f,
    ['void main(){', `${PAVED}${SHORED}\nvoid sandy(){`],
    ['hue=a.w', 'hue=sat(-a.w-1.)'],
    ...streets(ASKS),
    ...shore(1),
  ),
  turf = change(
    turfF,
    [FRAG, ''],
    ['varying vec3 vP;', ''],
    ['void main(){', 'void grassy(){'],
    ['wood=a.w', 'wood=sat(a.w)'],
    ...streets(ASKS, true),
    // on the streets it lies in the joints and in heaps, since people walk there
    [`${ASKS};`, `${ASKS};alb=mix(alb,WHITE,laid*snow*(1.-pool)*smoothstep(.42,.62,n2.x*.6+n3.y*.4)*.85);`],
    ...shore(0),
  );
export const ground = {
  v: sandV,
  f: littered(`${sand}${turf}
void main(){
  float dry=sat(-clipTex(tA,vP.xz).w);if(dry<.02){grassy();return;}if(dry>.98){sandy();return;}
  vec2 w=uCamMod+vP.xz;dry=smoothstep(.22,.78,dry+(texture2D(tN,w/8.).x-.5)*.5+(texture2D(tN,w/2.).y-.5)*.35);
  if(dry<=0.){grassy();return;}if(dry>=1.){sandy();return;}
  sandy();vec4 s=gl_FragColor;grassy();gl_FragColor=mix(gl_FragColor,s,dry);
}`),
};
