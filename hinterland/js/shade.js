// The ground as it is drawn: sand with the ruts of ways.js in it, turf and forest floor, and one breaking up into the other at a border.
import { sandV, FRAG } from 'base/glsl.js';
import { turfF } from 'base/glsl-green.js';
import { littered } from 'base/plants.js';
import { trodden } from 'base/ways.js';
import { SHORED } from 'base/ocean.js';
import { SNOW } from 'base/snow.js';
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
float walked=0.; // how far feet and wheels keep a street wet and brown under falling snow: all of the middle, and nothing of the edge
float pave(vec2 rel,float d,inout vec3 alb,inout vec2 bump,inout float cover,inout float pool){
  for(int i=0;i<2;i++){vec2 q=rel-uPave[i];if(max(abs(q.x),abs(q.y))>350.)continue;
    vec4 m=texture2D(tPave,vec2(q.x/${SIDE}.+.5,(q.y/${SIDE}.+.5+float(i))*.5));if(m.x+m.y<.02)continue;
    vec2 w=uCamMod+rel;float dry=i>0?0.:1.,bare=smoothstep(.34,.60,m.y+(texture2D(tN,w/4.).y-.5)*.20);
    walked=(1.-dry)*smoothstep(.10,.38,m.z)*smoothstep(.9,3.3,(m.x-.5)*8.+(texture2D(tN,w/3.).x-.5)*2.6);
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

// Sand and turf are two programs, laid one over the other where the land changes: both in one was more than an iPhone would take, and it drew no ground at all.
// How dry it is there, 0 to 1. What is wholly the other's is left out before anything else is worked out.
const DRY = /* glsl */ `
float dryness(){
  float dry=sat(-clipTex(tA,vP.xz).w);if(dry<.02)return 0.;if(dry>.98)return 1.;vec2 w=uCamMod+vP.xz;
  return smoothstep(.22,.78,dry+(texture2D(tN,w/8.).x-.5)*.5+(texture2D(tN,w/2.).y-.5)*.35);
}`,
  sand = by =>
    change(
      trodden().f,
      ['void main(){', `${PAVED}${by ? SHORED : ''}\nvoid sandy(){`],
      ['hue=a.w', 'hue=sat(-a.w-1.)'],
      ...streets(ASKS),
      ...(by
        ? [
            // a beach is levelled by the waves: no single stones stand out of it
            [
              '  float gr=max(',
              '  lies+=.6*step(uCam.x+rel.x,uShoreX)*(1.-smoothstep(10.,20.,vP.y+uCam.y-uShore.w));\n  float gr=max(',
            ],
            ...shore(1),
          ]
        : []),
    ),
  turf = by =>
    change(
      turfF,
      ['void main(){', `${PAVED}${by ? SHORED : ''}\nvoid grassy(){`],
      ['wood=a.w', 'wood=sat(a.w)'],
      ...streets(ASKS, true),
      // on the streets it lies along the edges; where people walk it is trodden into the mud, but for a patch here and there
      [
        `${ASKS};`,
        `${ASKS};alb*=1.-.35*laid*snow*walked;alb=mix(alb,WHITE,laid*snow*(1.-pool)*mix(smoothstep(.20,.42,n2.x*.6+n3.y*.4),.6*smoothstep(.52,.68,n2.x*.6+n3.y*.4),walked)*.9);`,
      ],
      ...(by ? shore(0) : []),
    ),
  both = (by, plain = '') => [
    { f: littered(`${plain}${turf(by)}${DRY}\nvoid main(){if(dryness()>=1.)discard;grassy();}`) },
    {
      f: `${plain}${sand(by)}${DRY}\nvoid main(){float dry=dryness();if(dry<=0.)discard;sandy();gl_FragColor.a=dry;}`,
      over: true,
    },
  ],
  // Next to nothing, for a machine that takes neither: the colours of the same ground, its light and its snow.
  few = /* glsl */ `#define PLAIN
${FRAG}
${SNOW}
uniform vec4 uTurf;uniform vec2 uPave[2];uniform sampler2D tPave;varying vec3 vP;
void main(){
  vec2 rel=vP.xz,w=uCamMod+rel;float d=length(vP),y=vP.y+uCam.y;vec3 V=-vP/d;vec4 a=clipTex(tA,rel),n1=texture2D(tN,w/64.),n2=texture2D(tN,w/8.),n3=texture2D(tN,w/2.);
  vec3 n=normalize(vec3(a.x,sqrt(max(.04,1.-a.x*a.x-a.y*a.y)),a.y));float dry=sat(-a.w),wood=sat(a.w),bare=sat(a.z);
  vec3 alb=mix(mix(vec3(.052,.092,.026),vec3(.165,.165,.055),n1.x*.6+n2.y*.4),mix(vec3(.075,.050,.027),vec3(.070,.110,.020),n1.y),smoothstep(.18,.55,wood))*(.6+.8*n3.x);
  alb=mix(alb,vec3(.59,.37,.20)*(.8+.4*n2.x),dry);alb=mix(alb,mix(vec3(.105,.098,.088),vec3(.335,.315,.275),n2.x)*(.6+.8*n3.y),max(smoothstep(.22,.55,bare),smoothstep(.70,.52,n.y)));
  for(int i=0;i<2;i++){vec2 q=rel-uPave[i];if(max(abs(q.x),abs(q.y))>350.)continue;vec4 m=texture2D(tPave,vec2(q.x/${SIDE}.+.5,(q.y/${SIDE}.+.5+float(i))*.5));
    vec3 e=(i>0?vec3(.120,.090,.060):vec3(.330,.255,.170))*(.55+.9*n3.x);alb=mix(alb,e,smoothstep(.34,.60,m.y));alb=mix(alb,(i>0?vec3(.150,.135,.115):vec3(.285,.255,.215))*(.6+.8*n3.y),smoothstep(.48,.53,m.x));}
  if(uSnow.w>0.)alb=mix(alb,WHITE*vec3(.62,.62,.62),snowOn(rel,y,n.y));
  n=normalize(n+vec3(n2.z-.5,0.,n2.w-.5)*.5*(1.-smoothstep(40.,220.,d)));float nl=dot(n,uLight),sh=softSand(rel,y);if(sh>0.)sh*=builtShadow(vP,vec3(a.x,n.y,a.y));
  vec3 c=alb*uLightCol*sh*sat(nl)*.33+alb*mix(uAmbSide,uAmbUp,sat(n.y*.5+.5*n.y*n.y))*.42*under(vP)+alb*flash(n);gl_FragColor=vec4(film(air(c,vP)),1.);
}`;
export const ground = { v: sandV, steps: [both(true), both(false, '#define PLAIN\n'), [{ f: few }]] };
