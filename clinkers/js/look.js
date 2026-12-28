// How everything under the mountain is drawn: rock, the ones who live in it, and what they make. The light of every fire that stays where it is
// has been worked out beforehand for the whole warren (light.js) and is read from one small block of space; up to three lamps that move, or
// are close by, are added to it.
import { COMMON, FRAG } from 'base/glsl.js';
import { limbV } from 'base/glsl-flesh.js';

const GLOW = /* glsl */ `
precision highp sampler3D;
uniform sampler3D tGlow;uniform vec3 uGlowSize;uniform vec3 uDeepAmb,uLampP[3];uniform vec4 uDeepFog,uLampC[3];uniform vec4 uCut; // uCut: the mountain is open on this side of a plane, for looking in
uniform vec3 uHole;
vec3 glowAt(vec3 q){vec3 c=texture(tGlow,q/uGlowSize).rgb;return c*c*4.;}
vec3 lit(vec3 alb,vec3 q,vec3 n,vec3 V,float shine,vec3 spec,float open){
  gBlue=0.;float fl=1.+.05*sin(uTime*7.+q.x*.7)*sin(uTime*11.3+q.z*.9);
  vec3 a=glowAt(q+n*.55),b=glowAt(q+n*.12);
  vec3 c=alb*(uDeepAmb*(.7+.3*n.y)+(a*.85+b*.25)*fl)*open;
  vec3 r=reflect(-V,n);c+=spec*glowAt(q+r*.9)*fl*shine*open;
  for(int i=0;i<3;i++){vec3 l=uLampP[i]-vP;float r2=dot(l,l),R=uLampC[i].w,f=1./(1.+r2/(R*R));l/=sqrt(r2+1e-4);
    c+=alb*uLampC[i].rgb*f*(sat(dot(n,l))*.85+.07)*open+uLampC[i].rgb*spec*pow(sat(dot(n,normalize(l+V))),mix(12.,60.,shine))*f*shine*open*1.6;}
  return c;}
vec3 dim(vec3 c){return mix(uDeepFog.rgb,c,exp(-length(vP)*uDeepFog.w));}
void cutAway(vec3 q){if(dot(uCut.xyz,uCut.xyz)>0.&&dot(q,uCut.xyz)>uCut.w)discard;}
`;
// ------------------------------------------------------------------ rock
// aRock: how much iron, copper and murk is in it, how trodden it is; aOpen: how open to the air, how black with soot
export const rockV = /* glsl */ `
${COMMON}
attribute vec4 aRock;attribute vec2 aOpen;varying vec3 vP,vN,vQ;varying vec4 vR;varying vec2 vO;
void main(){vQ=position;vN=normal;vR=aRock;vO=aOpen;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const rockF = /* glsl */ `
${FRAG}
varying vec3 vP,vN,vQ;varying vec4 vR;varying vec2 vO;
${GLOW}
void main(){
  cutAway(vQ);
  vec3 g=normalize(vN),n=g,V=normalize(-vP);float d=length(vP),near=1.-smoothstep(4.,16.,d);
  vec3 w=pow(abs(g),vec3(4.));w/=w.x+w.y+w.z;
  vec4 a=texture2D(tN,vQ.zy*.21)*w.x+texture2D(tN,vQ.xz*.21)*w.y+texture2D(tN,vQ.xy*.21)*w.z;
  vec4 b=texture2D(tN,vQ.zy*.93)*w.x+texture2D(tN,vQ.xz*.93)*w.y+texture2D(tN,vQ.xy*.93)*w.z;
  vec4 e=texture2D(tN,vQ.zy*3.7)*w.x+texture2D(tN,vQ.xz*3.7)*w.y+texture2D(tN,vQ.xy*3.7)*w.z;
  vec3 alb=mix(vec3(.135,.125,.12),vec3(.27,.245,.22),a.x*.7+b.x*.3);
  float bed=sin(vQ.y*5.2+a.x*5.+vQ.x*.5);alb*=.84+.18*smoothstep(-.2,.6,bed);
  // the marks of picks: short strokes, slantwise
  vec2 s=abs(g.y)>.7?vQ.xz:abs(g.x)>abs(g.z)?vQ.zy:vQ.xy;s=mat2(.8,.6,-.6,.8)*s*vec2(9.,3.2);float k=hash12(floor(s)),pk=smoothstep(.45,.1,abs(fract(s.x)-.5))*smoothstep(.5,.2,abs(fract(s.y)-.5))*step(.45,k)*near;
  alb*=1.+.28*pk;
  float shine=.12+.3*b.y*b.y;vec3 spec=vec3(.35);
  float ore=max(vR.x,max(vR.y,vR.z));
  if(ore>.05){float v=smoothstep(.50,.62,b.x*.6+e.y*.4+(ore-.6)*.35)*smoothstep(.05,.4,ore);vec3 c=vR.x>=ore?vec3(.42,.20,.11):vR.y>=ore?vec3(.13,.40,.33):vec3(.035,.03,.06),h=vR.x>=ore?vec3(.7,.42,.3):vR.y>=ore?vec3(.95,.55,.3):vec3(.5,.45,1.1);
    alb=mix(alb,c,v*.9);shine=mix(shine,.75,v);spec=mix(spec,h,v);}
  float trod=vR.w*sat(g.y*1.5);
  alb=mix(alb,vec3(.17,.125,.09)*(.7+.6*b.x),trod*.8);alb=mix(alb,vec3(.03),vO.y*.85);
  vec3 t=normalize(cross(g,vec3(.13,.95,.28))),u=cross(g,t);
  n=normalize(g+(t*(b.z-.5)+u*(b.w-.5))*1.5+(t*(e.z-.5)+u*(e.w-.5))*1.1*near+t*pk*.35);
  vec3 c=lit(alb,vQ,n,V,shine,spec,mix(.35,1.,vO.x));
  gl_FragColor=vec4(film(dim(c)),1.);
}`;
// ------------------------------------------------------------------ the creatures, and things
// What a surface is made of, by number: 0 hide, 1 leather, 2 brass, 3 iron, 4 eye, 5 rag, 6 wood, 7 stone, 8 embers, 9 mushroom, 10 bone or tooth,
// 11 murk, 12 copper, 13 the inside of an ear or a mouth, 14 crystal
export const KIND = {
  hide: 0, leather: 1, brass: 2, iron: 3, eye: 4, rag: 5, wood: 6, stone: 7, ember: 8, cap: 9, bone: 10, murk: 11, copper: 12, flesh: 13, stone2: 14,
}; // prettier-ignore
const STUFF = /* glsl */ `
varying vec3 vP,vN,vL,vQ;varying vec4 vS;varying float vK; // vS: seed, how open to the air, how hot, how bright an eye shines or how pale a hide is
void stuff(float k,vec3 l,float seed,out vec3 alb,out float shine,out vec3 spec,out vec3 self){
  vec4 a=texture2D(tN,l.xy*2.3+l.z*vec2(1.3,.7)+seed),b=texture2D(tN,l.yz*7.1+l.x*vec2(2.1,3.7)),e=texture2D(tN,l.xy*21.+l.z*vec2(9.,13.));
  self=vec3(0.);spec=vec3(.4);shine=.15;
  if(k<.5){ // hide: slate, clay or ash by whose it is, paler below, cracked and polished like an old boot
    vec3 c=seed<.34?mix(vec3(.135,.15,.165),vec3(.23,.24,.245),a.x):seed<.67?mix(vec3(.20,.125,.095),vec3(.33,.225,.17),a.x):mix(vec3(.15,.15,.115),vec3(.28,.275,.21),a.x);
    float cr=smoothstep(.03,.0,abs(b.x-.5+.3*(a.y-.5)));alb=c*(.75+.5*e.x)*(1.-.55*cr);alb=mix(alb,vec3(.045,.04,.04),smoothstep(.52,.75,a.y)*.7);alb*=.62;alb=mix(alb,vec3(.40,.34,.27)*(.75+.3*a.x),vS.w*.85);shine=.10+.22*b.y*b.y;}
  else if(k<1.5){alb=vec3(.10,.058,.034)*(.6+.8*a.x)*(.8+.4*e.x);shine=.3;}
  else if(k<2.5){alb=vec3(.16,.105,.035)*(.6+.8*a.x);spec=vec3(1.,.72,.30);shine=.85;alb=mix(alb,vec3(.03,.10,.075),smoothstep(.6,.75,a.y)*.6);}
  else if(k<3.5){alb=vec3(.075)*(.6+.8*a.x);spec=vec3(.75,.78,.82);shine=.7;alb=mix(alb,vec3(.16,.075,.04),smoothstep(.62,.8,a.y)*.6);}
  else if(k<4.5){alb=vec3(.02);shine=1.;spec=vec3(1.);}
  else if(k<5.5){alb=mix(vec3(.16,.13,.10),vec3(.17,.06,.045),step(.5,fract(seed*7.)))*(.6+.8*a.x)*(.85+.3*sin(l.x*420.)*sin(l.y*420.));}
  else if(k<6.5){alb=vec3(.19,.12,.07)*(.6+.8*texture2D(tN,vec2(l.x*3.,l.y*.6+l.z*3.)).x);}
  else if(k<7.5){alb=vec3(.20,.185,.17)*(.6+.8*a.x);}
  else if(k<8.5){alb=vec3(.03);float g=smoothstep(.35,.75,a.x+.18*sin(uTime*1.7+l.x*9.));self=mix(vec3(.5,.05,.0),vec3(3.2,1.1,.2),g)*(.4+vS.z);}
  else if(k<9.5){alb=mix(vec3(.46,.38,.30),vec3(.34,.13,.09),smoothstep(-.01,.03,l.y))*(.6+.8*a.x);self=vec3(.004,.012,.010)*(.5+a.y);shine=.4;}
  else if(k<10.5){alb=vec3(.50,.44,.33)*(.6+.6*a.x);shine=.5;}
  else if(k<11.5){alb=vec3(.02,.018,.03);spec=mix(vec3(.45,.35,1.2),vec3(.2,1.,.9),a.x);shine=1.;}
  else if(k<12.5){alb=vec3(.19,.075,.04)*(.6+.8*a.x);spec=vec3(1.,.5,.28);shine=.85;alb=mix(alb,vec3(.06,.22,.17),smoothstep(.55,.7,a.y)*.7);}
  else if(k<13.5){alb=vec3(.30,.10,.085)*(.6+.8*a.x);shine=.5;}
  else {alb=vec3(.12,.16,.2);spec=vec3(.6,1.,1.1);shine=1.;self=vec3(.01,.03,.04);}
}`;
export const thingV = /* glsl */ `
${COMMON}
attribute vec2 aLook;attribute vec4 aWho; // how open, what it is made of | seed, how hot, how bright an eye, one stuff in place of what it was made as (0 none)
varying vec3 vP,vN,vL,vQ;varying vec4 vS;varying float vK;
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vL=position;
  #ifdef USE_INSTANCING
  p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
  #endif
  vK=aWho.w>0.&&aLook.y>2.5&&aLook.y<3.5?aWho.w:aLook.y;vS=vec4(aWho.x,aLook.x,aWho.y,aWho.z);vQ=p.xyz;vN=normalize(n);vec4 w=modelMatrix*p;vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const limbsV = limbV
  .replace('varying vec4 vS;', 'varying vec4 vS;varying vec3 vQ;varying float vK;')
  .replace('vec4 w=modelMatrix*vec4(p,1.);', 'vQ=p;vK=0.;vS.w=iU.w;vec4 w=modelMatrix*vec4(p,1.);')
  .replace('iU.w*.35*', '0.*'); // for these the fourth number is how pale the hide is
export const thingF = /* glsl */ `
${FRAG}
${STUFF}
${GLOW}
void main(){
  cutAway(vQ);float d=length(vP);vec3 V=-vP/d,g=normalize(vN),n=g,alb,spec,self;float shine;
  float k=floor(vK+.5);stuff(k,vL,vS.x,alb,shine,spec,self);
  vec4 b=texture2D(tN,vL.xy*9.+vL.z*vec2(3.,5.));vec3 t=normalize(cross(g,vec3(.13,.95,.28))),u=cross(g,t);
  if(k<.5||k>4.5)n=normalize(g+(t*(b.z-.5)+u*(b.w-.5))*.7*(1.-smoothstep(3.,12.,d)));
  #ifdef LIMB
  self=vec3(0.);
  #else
  if(k>=8.&&k<9.)self*=1.;
  if(k<1.5||(k>1.5&&k<3.5)){float h=max(vS.z,0.);self+=h*h*vec3(3.,.75,.12)*(.6+.8*b.x);} // iron out of the fire
  #endif
  if(k>3.5&&k<4.5){ // an eye: black, a ring of brass, and it throws a light back the way it came
    vec3 l=normalize(vL);float r=length(l.xy),slit=length(l.xy*vec2(1.,2.6)),back=pow(sat(dot(g,V)),3.);vec3 L=vec3(0.);for(int i=0;i<3;i++){vec3 q=uLampP[i]-vP;float r2=dot(q,q);L+=uLampC[i].rgb*sat(dot(normalize(q),V))/(1.+r2*.05);}
    float front=step(0.,l.z);alb=mix(vec3(.16,.13,.09),mix(vec3(.50,.27,.035),vec3(.75,.52,.10),smoothstep(.3,.7,r)),front*smoothstep(.86,.80,r));alb=mix(alb,vec3(.004),front*smoothstep(.36,.30,slit));
    self=vS.w*back*front*(vec3(1.,.62,.18)*(.015+dot(glowAt(vQ+n*.5),vec3(.10)))*step(.33,slit)+vec3(.75,.95,.45)*L*.10);}
  vec3 c=lit(alb,vQ,n,V,shine,spec,.25+.75*vS.y)+self;
  gl_FragColor=vec4(film(dim(c)),1.);
}`;
export const waterF = /* glsl */ `
${FRAG}
varying vec3 vP,vN,vQ;
${GLOW}
void main(){cutAway(vQ);vec3 V=normalize(-vP);vec4 a=texture2D(tN,vQ.xz*.5+uTime*.013),b=texture2D(tN,vQ.xz*1.3-uTime*.02);
  vec3 n=normalize(vec3((a.z+b.z-1.)*.35,1.,(a.w+b.w-1.)*.35));float f=.04+.96*pow(1.-sat(dot(n,V)),4.);
  vec3 c=lit(vec3(.012,.02,.02),vQ,n,V,.9,vec3(1.),1.)+glowAt(vQ+reflect(-V,n)*1.2)*f*.7;gl_FragColor=vec4(film(dim(c)),1.);}`;

// The dark under somebody, laid flat on whatever they stand on.
export const blotV = /* glsl */ `
${COMMON}
varying vec2 vB;varying vec3 vQ;void main(){vB=position.xz;vec4 p=instanceMatrix*vec4(position,1.);vQ=p.xyz;gl_Position=projectionMatrix*viewMatrix*modelMatrix*p;gl_Position.z-=.0006*gl_Position.w;}`;
export const blotF = /* glsl */ `
precision highp float;varying vec2 vB;varying vec3 vQ;uniform vec4 uCut;void main(){if(dot(uCut.xyz,uCut.xyz)>0.&&dot(vQ,uCut.xyz)>uCut.w)discard;float a=1.-smoothstep(.15,1.,length(vB));gl_FragColor=vec4(0.,0.,0.,a*.72);}`;
