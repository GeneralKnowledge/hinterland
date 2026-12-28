// The ground as it is drawn: sand with the ruts of ways.js in it, turf and forest floor, and one breaking up into the other at a border.
import { sandV, FRAG } from 'base/glsl.js';
import { turfF } from 'base/glsl-green.js';
import { littered } from 'base/plants.js';
import { trodden } from 'base/ways.js';
const change = (s, ...p) => {
  for (const [a, b] of p) {
    if (!s.includes(a)) throw Error(`the ground shader has changed: ${a}`);
    s = s.replace(a, () => b);
  }
  return s;
};
// Streets: rings of worn stones about the middle of a city, no two laid quite alike. Sand, earth and grass fill the joints first, and lie over
// the stones where nobody sweeps. This says what the ground is made of there and which way it leans, before any light falls on it, and how much of it is stone.
const PAVED = /* glsl */ `
uniform vec2 uPave[2]; // the middles of the cities, as seen from the eye
float pave(vec2 rel,float d,inout vec3 alb,inout vec2 bump,inout float cover){
  float laid=0.;
  for(int i=0;i<2;i++){vec2 q=rel-uPave[i];float r=length(q);if(r>235.)continue;
    vec2 w=uCamMod+rel;vec4 b=texture2D(tN,w/4.),f=texture2D(tN,w*.75);float near=1.-smoothstep(22.,80.,d);
    q+=(b.zw-.5)*.30;r=length(q);float row=floor(r/.62),n=floor((row+.5)*4.6)+3.,a=(atan(q.y,q.x)/6.2831853+.5)*n+.5*mod(row,2.),h=hash12(vec2(row,floor(a))),h2=fract(h*57.3);
    vec2 uv=vec2(fract(a),fract(r/.62)),e=min(uv,1.-uv)*vec2(1.36,.62),k=1.-smoothstep(vec2(0.),vec2(.085+.05*h2),e);
    // how high the stone stands, with its corners worn off, and how high the dirt lies
    float gap=.012+.014*h2+d*.0012,edge=.05-length(max(.05-e,0.)),stands=smoothstep(gap*.4,gap+.03,edge),lies=smoothstep(.47,.70,texture2D(tN,w/16.).x*.6+b.y*.4)*1.5+.10+.25*(f.x-.5)-.18*(h-.5);
    float on=mix(smoothstep(.75,.30,lies),smoothstep(-.10,.10,stands-lies),near)*(1.-smoothstep(229.,235.,r));
    vec3 stone=mix(vec3(.225,.205,.180),vec3(.345,.310,.260),h)*mix(vec3(1.),vec3(.88,.96,1.08),h2*.6)*(.66+.68*f.x)*(.72+.56*b.x);if(i>0){stone*=.46;alb=mix(alb,vec3(.105,.082,.050)*(.6+.8*f.x),.30+.45*smoothstep(.35,.65,f.y));} // under a paler sky darker stones, and grass that is walked on
    vec2 lean=k*k*sign(uv-.5)*.95+(vec2(h2,fract(h*91.7))-.5)*.16,o=q/r;lean=(vec2(-o.y,o.x)*lean.x+o*lean.y+(f.zw-.5)*.75+(b.zw-.5)*.35)*near;
    alb=mix(alb*mix(1.,.62,near*(1.-stands)*(1.-smoothstep(.5,1.2,lies))),stone,on);bump=mix(bump,lean,on);cover*=1.-on;laid=on;}
  return laid;
}`,
  LEANS = '  n=normalize(mix(normalize(n+vec3(bump.x,0.,bump.y)),nr,',
  LIT = '  vec3 L=uLight;float nl=dot(n,L)',
  paved = [
    [LEANS, `  float laid=pave(rel,d,alb,bump,cover);\n${LEANS}`],
    [LIT, `  cover=max(cover,laid);\n${LIT}`],
  ];
const sand = change(
    trodden().f,
    ['void main(){', `${PAVED}\nvoid sandy(){`],
    ['hue=a.w', 'hue=sat(-a.w-1.)'],
    ...paved,
  ),
  turf = change(
    turfF,
    [FRAG, ''],
    ['varying vec3 vP;', ''],
    ['void main(){', 'void grassy(){'],
    ['wood=a.w', 'wood=sat(a.w)'],
    ...paved,
    // on the streets it lies in the joints and in heaps, since people walk there
    [
      'pave(rel,d,alb,bump,cover);',
      'pave(rel,d,alb,bump,cover);alb=mix(alb,WHITE,laid*snow*smoothstep(.42,.62,n2.x*.6+n3.y*.4)*.85);',
    ],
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
