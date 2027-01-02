// What people make and wear, and the people themselves when there are many of them.
import { SNOW } from './snow.js';
import { COMMON, FRAG, SIGNS, RANK } from './glsl.js';
import { BENT, BOARD, TALL } from './rig.js';
import { EARTH } from './street-ground.js';
import { goreV, goreF } from './glsl-gore.js';
import { RUFFLE } from './ruffle.js';

// An open hand, the fingers up: below 0 inside it. p: about -1 to 1.
export const HAND = /* glsl */ `
float finger(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,v=b-a;return length(q-v*clamp(dot(q,v)/dot(v,v),0.,1.))-r;}
float handSign(vec2 p){float d=length((p-vec2(0.,-.24))*vec2(1.,.86))-.31;d=min(d,finger(p,vec2(-.20,-.10),vec2(-.36,.40),.070));d=min(d,finger(p,vec2(-.08,0.),vec2(-.13,.62),.075));d=min(d,finger(p,vec2(.06,0.),vec2(.10,.66),.075));d=min(d,finger(p,vec2(.19,-.06),vec2(.33,.50),.070));d=min(d,finger(p,vec2(.20,-.34),vec2(.58,.02),.080));return max(d,.085-length(p-vec2(0.,-.24)));}`;

// Lit by sun and sky, and after dark by the nearest fire.
const LIT = /* glsl */ `
uniform vec4 uFire; // where the nearest fire is, and how strong
uniform vec3 uBounce; // the colour and strength of sunlight coming back up off the ground
float gSky=1.; // after lit(): how much of the light there comes from the sky and not from the sun itself. 1 in the shade, and when there is no sun
#ifdef DEEP
// Underground there is no sky, only what glsl.js has for rooms: up to three lamps.
uniform vec3 uDeepAmb,uLampP[3];uniform vec4 uDeepFog,uLampC[3];
#define air(c,p) mix(uDeepFog.rgb,c,exp(-length(p)*uDeepFog.w))
vec3 lit(vec3 alb,vec3 n,vec3 face,vec3 p,float soft){
  vec3 c=alb*uDeepAmb*(.7+.3*n.y);
  for(int i=0;i<3;i++){if(uLampC[i].r<=0.)continue;vec3 q=uLampP[i]-p;float r2=dot(q,q),r=uLampC[i].w,k=dot(n,q/sqrt(r2+1e-4));
    vec3 f=uLampC[i].rgb;if(i>0){gBlue*=1.-.92*exp(-r2*.03);f=mix(f,dot(f,vec3(.4,.5,.1))*vec3(1.22,.97,.66),.5);} // as glsl-cavern.js: the eye soon takes a flame for white, nearly
    c+=alb*f*(.07+.93*sat(k)+soft*.10*sat(-k))/(1.+r2/(r*r));}
  return c;
}
#else
vec3 lit(vec3 alb,vec3 n,vec3 face,vec3 p,float soft){
  float sh=softSand(p.xz,p.y+uCam.y);if(sh>0.)sh*=builtShadow(p,face);float nl=dot(n,uLight);
  vec3 c=alb*uLightCol*sh*(sat(nl)*.33+soft*sat(-nl)*.05);c+=alb*mix(uAmbSide,uAmbUp,sat(n.y*.5+.5))*.40+alb*flash(n)+alb*uLightCol*max(uLight.y,0.)*uBounce*(1.-.45*n.y);
  float s0=dot(uLightCol,vec3(.33))*sh*sat(dot(face,uLight))*.33,a0=dot(uAmbSide+uAmbUp,vec3(.066));gSky=a0/(a0+s0+1e-6);
  vec3 q=uFire.xyz-p;float r2=dot(q,q);vec3 w=alb*vec3(1.,.42,.12)*uFire.w*(.25+.75*sat(dot(n,q/sqrt(r2+.01))))/(1.+r2*.16)*exp(-r2*.004);float a=dot(w,vec3(1.));gBlue*=1.-a/(a+dot(c,vec3(1.))+1e-6);
  float in0=indoors(p);if(in0>0.){c=mix(c+w,alb*uLightCol*sh*sat(nl)*.33+hallLight(alb,n,p),in0*uHallC.w);gBlue*=1.-in0;return c;}return c+w;
}
#endif`;
// A back that bends in one piece, as bowed() in bodies.js has it.
const BOWED = /* glsl */ `
#ifdef SPINE
attribute vec4 aBow;
void bowed(inout vec3 p,inout vec3 n){
  vec3 K=SPINE;bool fore=p.z<K.x;float l=max(max(K.x-p.z,p.z-K.y),0.),k=fore?aBow.x:aBow.y,side=fore?aBow.w:aBow.z,a=k*l,d=p.y-K.z;
  bool flat1=abs(a)<1e-3;float up=flat1?.5*k*l*l:(1.-cos(a))/k,on=flat1?l:sin(a)/k,f=fore?a:-a,q=(fore?-side:side)*l,c=cos(f),s=sin(f),C=cos(q),S=sin(q);
  vec3 v=vec3(p.x,d*c,d*s),m=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);v=vec3(v.x*C+v.z*S,v.y,v.z*C-v.x*S);n=vec3(m.x*C+m.z*S,m.y,m.z*C-m.x*S);
  p=v+vec3(.5*side*l*l,K.z+up,l==0.?p.z:fore?K.x-on:K.y+on);
}
#endif`;
export const bowedShade = /* glsl */ `${BOWED}
void main(){vec3 p=position,n=normal;bowed(p,n);gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.);}`;
// Things built by hand from Mason blocks. The stuff: 0 field stone, 1 daub, 2 timber, 3 thatch, 4 burnt wood, 5 a lit window or a fire, 6 straw, 7 iron, 8 earth, 9 stone dressed by the old builders, 10 and up cloth in the colours of a people.
export const homeV = /* glsl */ `
${COMMON}
uniform float uHorizon;attribute vec4 aFace,aMat;varying vec3 vP,vN,vL;varying vec4 vF;flat varying vec4 vM;
#ifdef COATS
varying vec4 vS;flat varying vec4 vC; // an animal: where its colours begin and its own shade, how much of it is pied, whose mark it wears (0: nobody's) and how broad it is, where its patches are
#ifndef BONES
attribute vec4 aCoat;
#endif
#endif
${BENT}
${BOWED}
void main(){
  vec3 lp=position,ln=normal;vL=lp;
  #ifdef BONES
  bent(lp,ln);
  #endif
  #ifdef SPINE
  bowed(lp,ln);
  #endif
  #ifdef USE_INSTANCING
  lp=(instanceMatrix*vec4(lp,1.)).xyz;ln=normalize(mat3(instanceMatrix)*ln);vL=position;
  #endif
  #ifdef FLAG
  float k=max(0.,-lp.y);lp.z+=k*k*.10*(uGust*1.4+.5*sin(uTime*1.7+k*1.4+aMat.z*9.)*(.3+uGust))+.05*k*sin(uTime*4.1-k*3.);lp.x+=k*.05*sin(uTime*1.1+aMat.z*20.);
  #endif
  vec4 wp=modelMatrix*vec4(lp,1.);vP=wp.xyz;vN=mat3(modelMatrix)*ln;vF=aFace;vM=aMat;
  #ifdef COATS
  vC=aCoat;float sl=floor(aMat.x-9.5);vS=vec4(sl==1.,sl==2.,sl==3.,sl>3.);
  #ifdef BONES
  vS=aTint;
  #endif
  #endif
  vec4 mv=viewMatrix*wp;gl_Position=projectionMatrix*mv;
  #ifndef COATS
  // stone and mud, then straw, wood, cloth, windows and iron
  float rank=aMat.x>9.5?.75:aMat.x>8.5?.12:aMat.x>7.5?.0:aMat.x>6.5?.9:aMat.x>5.5?.45:aMat.x>4.5?.82:aMat.x>3.5?.6:aMat.x>2.5?.38:aMat.x>1.5?.6:aMat.x>.5?.24:.12;rank+=.1*fract(aMat.z*7.31);${RANK}
  #endif
}`;
// Coloured glass at uv of a window: its colour, and in w how much of it is not lead. w: how much of the window one dot covers.
export const GLASS = /* glsl */ `
vec4 glassOf(vec2 uv,float sd,float w){
    vec2 q=uv/.86+vec2(.5,.13);vec2 i=floor(q),f=fract(q)-.5;float r=length(f),a=atan(f.y,f.x)/6.2831853+.5,h0=hash11(sd*91.),m=6.+2.*floor(h0*3.),ro=.46,ri=.17+.05*h0,k;float pe=abs(fract(a*m)-.5)/m*6.2831853*r;
    float zone=r<ri?0.:r<ro?1.+mod(floor(a*m),2.):3.+mod(i.x+i.y,2.);k=hash12(vec2(zone,floor(sd*37.))+(zone>2.5?vec2(0.):floor(i*.5)*3.)+sd*7.);
    float lead=min(min(abs(r-ri),abs(r-ro)),r>ri&&r<ro?(.5/m*6.2831853*r-pe):1.);vec2 dq=abs(fract(vec2(uv.x+uv.y,uv.x-uv.y)/.23)-.5)*.23;if(r>ro)lead=min(lead,.5*(.115-max(dq.x,dq.y))+.004);lead=min(lead,min(.5-abs(f.y),.5-abs(f.x))+.004);
    vec3 col=k<.24?vec3(.62,.035,.03):k<.48?vec3(.035,.10,.62):k<.62?vec3(.80,.47,.05):k<.76?vec3(.05,.36,.13):k<.88?vec3(.55,.62,.60):vec3(.34,.06,.42);col*=.55+.9*texture2D(tN,uv*2.3+sd).x*texture2D(tN,uv/1.7+sd*3.).x*2.;
    lead=mix(smoothstep(.006,.016+w*.35,lead),.72,smoothstep(.03,.12,w));
    return vec4(col,lead);}
`;
export const homeF = /* glsl */ `
${FRAG}
${SNOW}
${LIT}
${GLASS}
varying vec3 vP,vN,vL;varying vec4 vF;flat varying vec4 vM;uniform vec3 uFolk[FOLKS];uniform float uHome;uniform vec2 uEven; // for windows: how much of the day has gone since sunrise, how dark it is
#ifdef SPINE
#define PIED 1.25 // small blotches, as a seal has, that run out into the rest
#define MEETS .16
#else
#define PIED .42
#define MEETS .03
#endif
#ifdef COATS
varying vec4 vS;flat varying vec4 vC;uniform vec3 uMarks[16];
#endif
#ifdef CUT
// What is left out of a house while its door is open (within.js): a box round the doorway, and the room, whose upper part may narrow with the roof;
// or, for a house of several blocks, a box of its own for each (uCutE: x0, z0, x1, z1 from the middle; uCutF: how high).
uniform vec4 uCutA,uCutB,uCutC,uCutD,uCutE[6];uniform float uCutF[6];
bool cutAway(vec3 p){
  float c=cos(uCutA.w),s=sin(uCutA.w);vec3 q=p-uCutA.xyz;q=vec3(c*q.x-s*q.z,q.y,s*q.x+c*q.z);if(all(lessThan(abs(q),uCutB.xyz)))return true;
  if(uCutD.x==0.)return false;c=cos(uCutC.w);s=sin(uCutC.w);q=p-uCutC.xyz;q=vec3(c*q.x-s*q.z,q.y,s*q.x+c*q.z);
  if(uCutD.x<0.){if(q.y>-uCutD.z)for(int i=0;i<6;i++)if(q.y<uCutF[i]&&q.x>uCutE[i].x&&q.z>uCutE[i].y&&q.x<uCutE[i].z&&q.z<uCutE[i].w)return true;return false;}
  return abs(q.x)<uCutD.x&&abs(q.z)<uCutD.y&&q.y>-uCutD.z&&q.y<max(0.,uCutD.w*(1.-abs(q.z)/uCutD.y));
}
#endif
uniform float uBare; // how much mud has come off the walls
uniform vec3 uOld,uDaub; // the colour of the old stone here, and of the mud people build with
${SIGNS}
${HAND}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,v=b-a;return length(q-v*sat(dot(q,v)/dot(v,v)));}
// Chopped straw lying about, one stalk to a square at most, each its own way. size: of a square; w: how thick.
float straw(vec2 p,float size,float w){p/=size;vec2 i=floor(p),f=fract(p)-.5;float h=hash12(i);if(h>.46)return 0.;float a=h*41.,c=cos(a),s=sin(a);f=mat2(c,-s,s,c)*(f-.22*(vec2(fract(h*97.),fract(h*151.))-.5));f.y+=(fract(h*61.)-.5)*f.x*f.x*1.2;return smoothstep(w*1.6,w*.6,abs(f.y)*size)*smoothstep(.40,.34,abs(f.x)*(1.+fract(h*23.)));}
// What somebody with a nail, a coal or a wet hand has left on a wall. One in three squares has something. x: how much, y: which colour.
vec2 scrawl(vec2 uv,float sd){
  vec2 q=uv/1.15+sd*vec2(17.,3.);q.x+=.37*mod(floor(q.y),2.);vec2 i=floor(q),p=fract(q)-.5;float h=hash12(i+sd*71.),k=fract(h*37.7);if(h>.27)return vec2(0.);p-=(vec2(fract(h*211.),fract(h*173.))-.5)*.36;p*=1.15;
  float a=(fract(h*91.)-.5)*.7,c=cos(a),s=sin(a);p=mat2(c,-s,s,c)*p*(1.1+.9*fract(h*53.));float d=9.,w=.012;
  if(k<.24){float n=floor(fract(h*311.)*6.)+3.,x=p.x/.075+n*.5,j=clamp(floor(x),0.,n-1.);d=abs(x-j-.5)*.075+max(0.,abs(p.y)-.13)*2.;if(n>4.)d=min(d,seg(p,vec2(-.22,-.12),vec2(.18,.12)));} // somebody was counting
  else if(k<.44){d=min(abs(length(p-vec2(0.,.21))-.055),seg(p,vec2(0.,.15),vec2(0.,-.06)));d=min(d,min(seg(p,vec2(0.,-.06),vec2(-.08,-.25)),seg(p,vec2(0.,-.06),vec2(.08,-.25))));d=min(d,seg(p,vec2(0.,.09),vec2(.13,.09+.14*sign(fract(h*7.)-.5))));d=min(d,seg(p,vec2(0.,.09),vec2(-.12,.0)));if(fract(h*19.)>.6)d=min(d,seg(p,vec2(.13,-.1),vec2(.13,.3)));}
  else if(k<.56){float r=length(p),t=atan(p.y,p.x)/6.2831853;d=abs(fract(r/.075-t)-.5)*.075+max(0.,r-.26);}
  else if(k<.70){d=length(p*vec2(1.,.85))-.085;for(int f=0;f<5;f++){float t=1.05+float(f)*.30-.25;if(f==0)t=.35;d=min(d,seg(p,vec2(cos(t),sin(t))*.08,vec2(cos(t),sin(t))*(f==0?.17:.23))-.018);}w=.006;return vec2((1.-smoothstep(w,w+.015,d))*smoothstep(.2,.55,texture2D(tN,uv*1.3).x),k*9.);}
  else if(k<.86)d=sign1(p*1.25,fract(h*777.))+.004;
  else{d=min(seg(p,vec2(-.2,-.2),vec2(.2,.2)),seg(p,vec2(-.2,.2),vec2(.2,-.2)));w=.02;}
  return vec2((1.-smoothstep(w,w+.012,d))*smoothstep(.22,.5,texture2D(tN,uv*2.3+sd).x),fract(h*131.)*3.);
}
float signOf(vec2 p,float k){ // what each people paints on its cloth
  if(k<.5){float w=.07*sin(p.x*9.);return min(min(abs(p.y-.35+w),abs(p.y+w)),abs(p.y+.35+w))-.055;}
  if(k<1.5){float r=abs(length(p)-.42)-.07;return max(min(r,max(abs(p.x)-.06,abs(p.y)-.75)),-max(abs(p.x)-.14,abs(p.y-.42)-.10));}
  if(k<2.5){vec2 q=vec2(abs(p.x)+.34,p.y);return max(length(q)-.66,.035-abs(p.x)*1.);}
  if(k<3.5)return abs(abs(p.x)+abs(p.y)-.5)-.06;
  if(k<4.5){float a=atan(p.y,p.x);return max(length(p)-.22-.30*step(.5,fract(a*1.2732)),.10-length(p));}
  if(k<5.5)return min(max(abs(p.x)-.07,abs(p.y)-.62),max(abs(p.y-.2)-.07,abs(p.x)-.36));
  if(k<6.5){vec2 q=abs(p);return min(max(max(q.x,q.y)-.44,.32-max(q.x,q.y)),length(p)-.12);}
  if(k<7.5)return min(abs(length(p-vec2(0.,.2))-.24),abs(length(p+vec2(0.,.2))-.24))-.05;
  if(k>8.5)return handSign(p*1.05);
  return min(min(length(p-vec2(0.,.34)),length(p-vec2(-.32,-.2))),length(p-vec2(.32,-.2)))-.13;
}
#ifndef COATS
// The figure in dear cloth and on a painted wall: a pomegranate in a net of leaves, over and over, every other row moved by half. d < 0: on it
float figure(vec2 p){p.x+=.5*mod(floor(p.y),2.);p=fract(p)-.5;p.x=abs(p.x);float w=.5*cos(p.y*3.1416),net=abs(p.x-w*.98)-.026,a=length(p*vec2(1.5,1.)-vec2(0.,-.02)),fruit=max(a-.20,.045-abs(a-.135)),leaf=max(length(p-vec2(.12,-.13))-.17,.13-length(p-vec2(.03,-.21))),stem=max(p.x-.014,abs(p.y+.29)-.10),tip=max(p.x*1.6+abs(p.y-.29)-.085,-9.);return min(min(net,fruit),min(leaf,min(stem,tip)));}
vec3 stencil(vec3 c,vec2 uv,float near,float n){float w=.012+fwidth(uv.x)*3.,k=1.-smoothstep(-w,w,figure(uv/vec2(.34,.46)));vec3 to=dot(c,vec3(.33))>.33?c*vec3(.70,.50,.42):mix(c,vec3(.62,.46,.20),.62);c=mix(c,to,k*(.45+.5*near)*smoothstep(.20,.42,n));return c;}
vec3 brocade(vec3 c,vec2 uv,vec3 V,vec3 n,float near,float g){float w=.012+fwidth(uv.x)*3.,k=(1.-smoothstep(-w,w,figure(uv/vec2(.30,.40))))*(.35+.65*near);float sh=pow(sat(dot(V,n)),2.);return mix(c*(.80+.35*sh),mix(c*1.7+.02,vec3(.60,.40,.13),.72)*(.62+.6*sh)*(.8+.4*g),k);}
#endif
#ifdef HEAPS
//#foot
${EARTH}
#endif
// How far a pattern that comes back every p metres has gone into dots too coarse for it, 0..1. By 1 it is only its own mean, for else its joints make black waves
// across a wall, the more the fewer dots a screen has (a telephone's). f: how wide a dot is there.
float melt(vec2 f,vec2 p){f/=p;return smoothstep(.25,.50,max(f.x,f.y));}
// A joint w wide, x away from its middle: never narrower than a dot, for else it breaks into dashes, but paler by as much
float seam(float x,float w,float f){return mix(1.,smoothstep(.0,w+f,x),w/(w+.6*f));}
// What takes its place: the same rows of pieces, drawn two, four, eight times as large, so that a row is never less than four dots high. A far roof still has its
// shingles and a far tower its courses, only fewer of them than there really are. Around 1, to be multiplied with the colour. p: a piece, f: how wide a dot is
float laid(vec2 uv,vec2 p,vec2 f,float sd){uv/=p;f/=p;float r=floor(uv.y),x=uv.x+.5*mod(r,2.)+.31*hash11(r+sd*13.),y=fract(uv.y),c=fract(x),k=1.-smoothstep(.22,.45,f.x);
  return (1.+(hash12(vec2(floor(x),r)+sd*29.)-.5)*.62*k)*(1.-.42*(1.-smoothstep(.0,.10+f.y,min(y,1.-y))))*(1.-.30*k*(1.-smoothstep(.0,.06+f.x,min(c,1.-c))))*1.20;}
float again(vec2 uv,vec2 p,vec2 f,float sd){float l=max(0.,log2(6.*f.y/p.y)),i=floor(l);p*=exp2(i);return mix(1.,mix(laid(uv,p,f,sd),laid(uv,p*2.,f,sd+i+1.),smoothstep(.15,.60,l-i)),1./(1.+.22*l));}
void main(){
  #ifdef CUT
  if(cutAway(vP))discard;
  #endif
  float d=length(vP),id=vM.x;vec3 V=-vP/d,g=normalize(vN),n=g;if(dot(n,V)<0.&&id>9.5)n=g=-n;vec2 uv=vF.xy,dot1=fwidth(uv);float sd=vM.z,near=1.-smoothstep(14.,80.,d);
  vec3 t=normalize(abs(g.y)>.9?vec3(1.,0.,0.):cross(vec3(0.,1.,0.),g)),b=cross(g,t);
  #ifndef COATS
  {vec3 p1=dFdx(vP),p2=dFdy(vP);vec2 u1=dFdx(uv),u2=dFdy(uv);float k=u1.x*u2.y-u2.x*u1.y;vec3 T=(p1*u2.y-p2*u1.y)*sign(k),B=(p2*u1.x-p1*u2.x)*sign(k);float l1=dot(T,T),l2=dot(B,B);if(l1>1e-14&&l2>1e-14){t=T*inversesqrt(l1);b=B*inversesqrt(l2);}} // across and up this very face, however it is turned
  #endif
  vec4 n1=texture2D(tN,uv/9.+sd*7.),n2=texture2D(tN,astray(uv/1.7+sd*3.,n1,.5)),n3=texture2D(tN,astray(uv*2.3+sd,n1,.8));vec3 alb;vec2 bump=vec2(0.);float glint=0.,soft=0.,odd=0.,foot=exp(-max(vL.y,0.)*1.6),in1=indoors(vP);foot*=1.-.8*in1; // the rain does not get in there
  float fine=1.-smoothstep(4.,11.,d),over=in1*(vP.y-uHallC.y+uHallH.y),smoke=in1*step(.01,uHallC.w)*smoothstep(.45,1.05,over/max(uHallH.y*2.,.1)+.5*(n1.y-.5)); // what only shows from near by; how high above the floor of the room; how much smoke has settled there
  if(id<.5&&vM.y<-.5){ // one whole stone, as the ice left it. Moss wants to stay damp: it is on flat tops where the rain lies, near the ground on every side, and higher up only on the side the midday sun (+z, see sky.js) never dries. Course -2: sand country, none at all; -3: in full sun, only round its foot; -4: a stone in a stream, bare where the water turns it over, with some on the shaded side if it is large
    vec4 m1=texture2D(tN,uv/2.9+sd*5.);float crack=smoothstep(.045,.0,abs(n1.x-.5))*smoothstep(.45,.6,n2.y);alb=mix(vec3(.085,.084,.078),vec3(.205,.198,.178),n2.x*.55+n3.x*.45)*(.75+.5*n1.y);alb*=1.-.5*crack;alb=mix(alb,vec3(.27,.28,.21),smoothstep(.66,.74,n2.w*.5+n3.y*.5)*.5);
    float ms=smoothstep(.42,.72,m1.x*.62+.40*max(g.y,0.)+.30*foot-.34*(1.-foot)*sat(g.z)+.26*sat(-g.z)*(1.-.6*abs(g.y))+.12*n3.x-.04);if(vM.y<-3.5)ms=smoothstep(.62,.86,m1.x*.62+.20*max(g.y,0.)-.34*g.z+.12*n3.x)*smoothstep(.12,.4,vL.y);else if(vM.y<-2.5)ms*=foot*smoothstep(.5,.0,g.y);else if(vM.y<-1.5){ms=0.;alb*=vec3(1.75,1.42,1.02);}ms*=1.-in1;alb=mix(alb,mix(vec3(.030,.052,.010),vec3(.085,.125,.022),n3.y),ms);bump=(n2.zw-.5)*.9*near+(n3.zw-.5)*.6*near;}
  else if(id<.5){ // whatever stones the field gave up, laid dry
    float r=floor(uv.y/.27+n2.x*.35);vec2 q=vec2(uv.x/.46+hash11(r+sd*31.)*7.+n2.y*.25,uv.y/.27+n2.x*.35);vec2 i=floor(q),f=fract(q);float h=hash12(i+sd*57.),e=min(min(f.x,1.-f.x)*1.7,min(f.y,1.-f.y)),far=melt(dot1,vec2(.46,.27));
    alb=mix(vec3(.13,.12,.10),vec3(.33,.30,.25),mix(h,sat(n2.y*2.4-.7),far))*(.7+.6*n3.x);alb*=mix(.35+.65*smoothstep(.0,.13,e),.87,far);if(far>0.)alb*=mix(1.,again(uv,vec2(.46,.27),dot1,sd),far);bump=((f-.5)*smoothstep(.34,.0,e)*2.1+(vec2(h,fract(h*37.))-.5)*.35+(n3.zw-.5)*.7)*near;
    if(in1>0.){float lime=in1*smoothstep(.17,.07,e+.16*(n3.x-.5))*smoothstep(.30,.44,n1.y+.35*(n2.x-.5));alb=mix(alb*mix(1.,.90,in1),uDaub*(.52+.40*n3.x),lime*.8);bump=mix(bump,(n3.zw-.5)*1.1*near,lime*.75);} // in a room the joints are filled, most of them
    alb=mix(alb,vec3(.075,.10,.035),smoothstep(.45,.75,n1.x+foot*.35)*.7*(1.-in1)*step(-5.5,vM.w));
    if(vM.y>4.5&&vM.y<5.5){ // slabs of two colours, laid cornerwise and rubbed smooth
      vec2 c=mat2(.7071,.7071,-.7071,.7071)*uv/.46,k=floor(c),z=min(fract(c),1.-fract(c));float o=mod(k.x+k.y,2.),j=smoothstep(.008,.030+.02*fwidth(c.x),min(z.x,z.y)),v=smoothstep(.06,.0,abs(n1.y+.25*(n2.x-.5)+.1*(hash12(k)-.5)-.5));
      alb=o>.5?mix(vec3(.40,.365,.30),vec3(.30,.26,.21),v):mix(vec3(.085,.060,.052),vec3(.17,.13,.11),v);alb*=(.86+.28*hash12(k+7.))*(.88+.24*n3.x)*mix(.45,1.,j);bump=(vec2(hash12(k),hash12(k+3.))-.5)*.16*near;}
  }else if(id<1.5){vec4 m1=texture2D(tN,mat2(.8,.6,-.6,.8)*uv/5.3+sd*11.);float gone1=uBare*smoothstep(.60,.63,m1.x*.62+n1.y*.38+.10*foot+(n2.x-.5)*.10);alb=uDaub*mix(.80,1.2,n1.x)*(.86+.22*n2.x)*mix(.86,1.1,m1.y);alb*=1.-.45*foot*smoothstep(.3,.7,n2.y+.2);alb*=1.-.16*smoothstep(.5,.75,texture2D(tN,vec2(uv.x/1.3+sd,uv.y/11.)).x);if(vM.y>1.5){float gr=step(9.5,vM.y),k=vM.y-2.-10.*gr,i=floor(k),on=mix(mix(1.,smoothstep(.02,-.02,uv.y-1.06-.05*(n1.y-.5)-.03*(n2.y-.5)),step(.25,fract(k)))*mix(.35,1.,smoothstep(.80,.55,n1.x*.55+n2.x*.45+.12*foot)),1.,gr);vec3 c=i<.5?vec3(.60,.565,.49):i<1.5?vec3(.50,.27,.20):i<2.5?vec3(.52,.36,.14):i<3.5?vec3(.24,.31,.37):i<4.5?vec3(.28,.34,.22):vec3(.31,.11,.075);alb=mix(alb,c*mix(.86,1.1,n2.x)*clamp(dot(alb,vec3(1.))/dot(uDaub,vec3(1.)),mix(.5,.86,gr),1.3),on*.9);
    #ifndef COATS
    if(gr>0.)alb=stencil(alb,uv,near,n2.x);
    #endif
    }else alb*=1.+.3*vM.y;bump=(n1.zw-.5)*.9+(n2.zw-.5)*1.1+(n3.zw-.5)*.7*near;
    // put on by hand: a little of it thicker, a little thinner, and fine cracks where it dried
    alb*=.90+.20*smoothstep(.35,.65,n2.y);alb*=1.-.42*near*smoothstep(.022,.0,abs(m1.y-.5))*smoothstep(.50,.62,n1.y+.2*(n2.x-.5));
    #ifndef COATS
    if(vM.y>19.){alb=vec3(.80);bump=vec2(0.);} // canvas, for a picture that is laid over it
    else if(vF.w>150.){float y=uv.y/.021+n2.x*.7;alb*=1.-.10*fine*smoothstep(.75,1.,fract(y));bump.y+=(fract(y)-.5)*.32*fine;alb*=mix(vec3(1.),mix(vec3(.80,.62,.48),vec3(1.05,.98,.9),smoothstep(.35,.65,n1.x+.4*(fract(sd*13.)-.5))),.75);glint=.25;
      if(vM.y>.5){alb=(vM.y<1.5?mix(vec3(.30,.125,.055),vec3(.40,.20,.10),n2.x):vM.y<2.5?vec3(.25,.17,.095):vec3(.20,.19,.175))*(.78+.35*n1.x)*(1.-.10*fine*smoothstep(.75,1.,fract(y)))*(.9+.2*fract(sd*17.));
        if(vM.y>1.5&&vM.y<2.5){float gl=smoothstep(-.012,.012,uv.y-.10-.07*n1.y-.05*smoothstep(.5,.7,texture2D(tN,vec2(uv.x*2.1,sd)).x));gl=max(gl,step(.3,fract(vM.y)));alb=mix(alb,mix(vec3(.085,.12,.022),vec3(.17,.19,.045),n2.y),gl);glint=mix(.05,1.2,gl);bump*=1.-.7*gl;}}} // red, glazed green from the shoulder up as far as it ran, or grey
      // thrown on a wheel, with the marks of the fingers going round
    else if(fine>0.){ // the strokes of whoever smoothed it, now one way and now another, and the chopped straw in it
      float w1=smoothstep(.46,.54,m1.x+.3*(n2.y-.5));mat2 M=mat2(.83,.56,-.56,.83);vec2 q=mix(M*uv,uv*M,w1);vec4 s1=texture2D(tN,q*vec2(.55,3.4)+sd*5.);bump+=(s1.zw-.5)*vec2(.25,.95)*fine;alb*=1.+(s1.x-.5)*.26*fine;
      float st=in1>0.?straw(uv+sd,.13,.0016+.0007*d)*fine*(vM.y>1.5?.35:1.-.5*vM.y):0.;alb=mix(alb,uDaub*vec3(1.22,1.02,.62),st*.55);bump+=vec2(st)*.12;}
    if(in1>0.)alb*=1.-.20*in1*smoothstep(.30,.0,abs(over-.95+.5*(n1.x-.5)))*smoothstep(.45,.65,n2.x*.6+m1.y*.4); // where hands and backs have rubbed it
    #endif
    if(gone1>0.){vec2 q=vec2(uv.x/.42+.5*mod(floor(uv.y/.15),2.),uv.y/.15),f=fract(q);float h=hash12(floor(q)+sd*9.),e=min(min(f.x,1.-f.x)*2.6,min(f.y,1.-f.y)),far=melt(dot1,vec2(.42,.15));alb=mix(alb,uDaub*mix(mix(.55,.95,h)*(.5+.5*smoothstep(.0,.16,e)),.66*again(uv,vec2(.42,.15),dot1,sd),far),gone1*mix(.55,1.,near));bump=mix(bump,(f-.5)*smoothstep(.2,.0,e)*.9*near,gone1);alb*=1.-.35*gone1*(1.-gone1)*4.*near;}} // the bricks under it
  else if(id<2.5||id>3.5&&id<4.5){bool along=vF.w>vF.z*2.;vec2 q=along?uv.yx:uv,q0=q;float row=floor(q.y/.21+sd),knot=0.,far=melt((along?dot1.yx:dot1).yy,vec2(.14));
    #ifndef COATS
    if(fine>0.){float x=q.x/.85+hash11(row+sd*17.)*9.,k=hash12(vec2(floor(x),row)+sd*31.);if(k>.55){vec2 a=vec2((fract(x)-.3-.4*fract(k*17.))*.85,(fract(q.y/.21+sd)-.3-.4*fract(k*29.))*.21);float r=length(a*vec2(.45,1.));knot=smoothstep(.021,.010,r)*fine;q.y+=.030*sign(a.y)*exp(-r*r*900.)*fine;}} // where a branch was, the grain goes round it
    #endif
    float gr=texture2D(tN,vec2(q.x*.12+sd*5.,q.y*2.4+sd*9.)).x,p=fract(q.y/.21+sd);alb=mix(vec3(.10,.070,.042),vec3(.25,.185,.115),gr*.7+n1.x*.4);float h=hash11(row+sd*43.),e=min(p,1.-p);bump=vec2((h-.5)*.12,(gr-.5)*1.25+(h-.5)*.30+(p-.5)*(.40+1.7*smoothstep(.22,.0,e)));float wf=1.-smoothstep(7.,26.,d); // each board lies a little askew, and has bent hollow or round as it dried
    #ifndef COATS
    if(wf>0.){
      vec4 f1=texture2D(tN,vec2(q.x*.55+sd*3.,q.y*9.+h));float crack=smoothstep(.63,.74,f1.y);
      vec4 f2=texture2D(tN,vec2(q.x*.21+sd*7.+h*3.,q.y*3.1+sd));float split=smoothstep(.045,.0,abs(f2.x-.5))*smoothstep(.50,.66,f2.y); // where it has dried and torn along the grain
      alb*=(1.+(.10+(f1.x-.5)*.85)*wf)*(1.-.40*crack*wf)*(1.-.55*split*wf)*(1.-.55*knot);bump+=vec2((f1.z-.5)*.10,(f1.w-.5)*1.0+crack*.15+(f2.w-.5)*1.2*split)*wf;
      if(vF.w<150.&&(vF.z>.6&&vF.w>.6||vF.w>2.6&&vF.z>.35)){ // a floor or a wall of boards: none is as long as the house, and each is nailed down at its ends
        float x=q.x/2.3+h*7.,l=(.5-abs(fract(x)-.5))*2.3,k=smoothstep(.0,.012,l);e=min(e,l/.21);bump.x+=(fract(x)>.5?1.:-1.)*smoothstep(.03,.0,l)*.8*fine;alb*=mix(.92,1.10,fract(h*31.+floor(x)*.37))*mix(1.,k,.6*fine);
        vec2 a=vec2(l-.055,(abs(p-.5)-.27)*.21);float na=smoothstep(.010,.006,length(a))*fine;alb=mix(alb,vec3(.045,.035,.030),na*.85);bump-=a*na*30.;}
      else if(min(vF.z*2.,vF.w)>.07){float x=q.x/.16+n2.x*1.2+h;bump.x+=sin(x*6.2831853)*.09*fine;alb*=1.-.05*fine*smoothstep(.6,1.,sin(x*6.2831853+1.6));} // squared with an adze, bite by bite: shallow dips that run into one another, for with sharp edges a plank looks shingled
    }
    if(in1>0.&&g.y>.9){float worn=smoothstep(.40,.66,n1.x*.7+n2.x*.3);alb*=mix(.80,1.16,worn);bump*=mix(1.,.72,worn);} // scrubbed and walked pale, but not in every corner
    #endif
    if(along)bump=bump.yx;
    if(id<3.&&g.y>.3&&g.y<.97&&vF.z>.6&&vF.w>1.2){ // a roof of split shingles, each row over the one below
      float y=uv.y/.34+n2.x*.12,r=floor(y),l=fract(y),x=uv.x/.19+hash11(r+sd*7.)*9.,c=fract(x);h=hash12(vec2(floor(x),r)+sd*19.);l=fract(y+.16*(h-.5));gr=texture2D(tN,vec2(uv.x*2.4+h,uv.y*.14+sd)).x;alb=mix(vec3(.10,.070,.042),vec3(.25,.185,.115),gr*.6+n1.x*.4);far=melt(dot1,vec2(.19,.34));alb*=mix((.45+.55*seam(min(c,1.-c),.09,dot1.x/.19))*(1.-.6*smoothstep(.80,1.,l)),.89*again(uv,vec2(.19,.34),dot1,sd),far);e=1.;bump=vec2((c-.5)*.45+(h-.5)*.25+(gr-.5)*.5,-.9*smoothstep(.12,.0,l));}
    alb*=mix(mix(.80,1.18,h)*(.50+.50*smoothstep(.0,.10,e)),(.82+.26*n2.x)*(e<1.?again(q0,vec2(2.3,.21),along?dot1.yx:dot1,sd):1.),far);bump*=1.-far;alb=mix(alb,vec3(dot(alb,vec3(.33)))*1.22,.36*(1.-max(vM.y,0.)));alb*=1.+.75*max(vM.y,0.);if(vM.y<0.)alb*=mix(vec3(1.),vec3(.40,.22,.14),-vM.y);bump*=near;if(id>3.)alb=vec3(.018,.016,.015)*(.6+1.2*gr);}
  else if(id<3.5){float s=texture2D(tN,vec2(uv.x*1.9+sd*3.,uv.y*.16+sd)).x,y=uv.y/.62+n2.x*.22,l=fract(y),x=uv.x/.36+.5*mod(floor(y),2.)+(n2.y-.5)*.7+sd*5.,c=fract(x),h=hash12(vec2(floor(x),floor(y))+sd*23.);alb=mix(vec3(.15,.115,.060),vec3(.40,.315,.165),s*.75+n1.x*.3);
    float far=melt(dot1,vec2(.36,.62));alb*=mix(mix(.86,1.12,h)*(1.-.22*smoothstep(.13,.0,min(c,1.-c)))*(1.-.58*smoothstep(.72,1.,l)*mix(.6,1.,near))*(.80+.20*smoothstep(.0,.12,l)),.89*again(uv,vec2(.36,.62),dot1,sd),far); // bundles in rows: each row lies over the one below and keeps the light off it
    alb=mix(alb,vec3(.09,.115,.035),smoothstep(.55,.85,n1.y+.15*n2.x)*.75*(1.-max(vM.y,0.))*(1.-in1));alb*=1.+.35*vM.y;bump=vec2((s-.5)*1.5+(c-.5)*.55,-.95*smoothstep(.16,.0,l)+(h-.5)*.2)*near*(1.-far);soft=.3;}
  else if(id<5.5&&vM.y>.5){ // coloured glass in lead. Seen from the dark side the day comes through it (course 2: this face looks into the building); from outside it is dull, until lamps burn behind it (course 1)
    vec4 gc=glassOf(uv,sd,fwidth(uv.x)+fwidth(uv.y));vec3 col=gc.rgb;float lead=gc.a;
    vec3 day=uAmbSide*1.25+uAmbUp*.35+uLightCol*(.10+.55*sat(-dot(g,uLight)));vec3 c;
    if(vM.y>1.5)c=col*day*lead*1.5+lit(vec3(.012),n,g,vP,0.);
    else{c=lit(vec3(.020,.023,.027)+col*.05*lead,normalize(n+t*(n2.z-.5)*.2+b*(n2.w-.5)*.2),g,vP,0.)+skyAt(reflect(-V,n))*.05*lead+col*vec3(1.,.62,.30)*lead*uHome*1.1/max(1.,uExp*.55);}
    gl_FragColor=vec4(film(air(c,vP)),1.);return;}
  else if(id<5.5&&vM.y<-.9){ // a window of a home (windowOf in stuff.js): small panes in lead for whoever can pay, for others horn or oiled cloth in a wooden lattice
    float hs=floor(sd*64.),w0=fract(sd*64.),h1=hash11(hs*1.7+3.),h2=hash11(hs*2.3+41.),h3=hash11(hs*5.1+w0*97.),rich=sat((-vM.y-1.)/.9),px=fwidth(uv.x)+fwidth(uv.y);bool horn=rich<.22+.3*h1;
    vec2 cell=horn?uv/vec2(.23,.27)+.5:vec2(uv.x+uv.y,uv.x-uv.y)/.21,f=fract(cell),e=(.5-abs(f-.5))*(horn?.23:.15);float bar=mix(1.-smoothstep(horn?.012:.005,(horn?.016:.008)+px*1.2,min(e.x,e.y)),horn?.2:.12,smoothstep(.04,.14,px)),hp=hash12(floor(cell)+sd*31.);
    vec3 m=normalize(n+t*((n2.z-.5)*.16+(hp-.5)*.09)+b*((n2.w-.5)*.16+(fract(hp*17.)-.5)*.09)),r=reflect(-V,m);r.y=abs(r.y);
    vec3 c=horn?lit(vec3(.15,.125,.080)*(.55+.55*n2.x+.35*hp),n,g,vP,.15):lit(vec3(.016,.019,.021),n,g,vP,0.)+skyAt(normalize(r))*(.07+.75*pow(1.-max(dot(m,V),.02),4.))*(1.-in1);
    // when: they light it when it gets too dark for them, and most are asleep soon after the bell; one in fourteen sits up; some are up before the sun
    float T=.685+.10*h1+.035*(h3-.5)+(h2>.93?.11:0.),up=.925+.065*h2,on=sat((uEven.y-.12-.45*h1)*9.)*(uEven.x<.3?1.:max(1.-smoothstep(T,T+.004,uEven.x),smoothstep(up,up+.004,uEven.x)))*step(h3,.60);
    // what: the fire of the hearth, low and restless, or a candle or two, paler and still. It stands somewhere in the room, and the window is not the same all over
    bool fire=fract(h3*7.3)<.42-.25*rich;vec2 q=vec2(uv.x/max(vF.z,.05)-1.1*(fract(h3*13.7)-.5),uv.y/max(vF.w,.05)*2.-(fire?.2:.7));float far=dot(q,q),gl=exp(-far*(horn?.7:1.1)),fl=fire?.82+.18*sin(uTime*6.1+sd*400.)*sin(uTime*3.7+sd*90.):.97+.03*sin(uTime*2.3+sd*300.);
    vec3 warm=fire?vec3(1.,.36,.085):vec3(1.,.60,.24);float much=(fire?.62:.34+.26*rich)*(.16+1.05*gl)*(horn?.75:1.)+(fire||horn?0.:.9*exp(-far*40.));
    c+=warm*much*fl*on*(.75+.5*n2.x)/max(1.,uExp*.55);
    c=mix(c,(uAmbUp*.55+uAmbSide*.6+uLightCol*(.03+.25*sat(-dot(g,uLight))))*(horn?vec3(.62,.50,.30)*(.8+.4*n2.x):vec3(.80,.86,.82)),in1);
    c=mix(c,lit(vec3(.035,.030,.026),n,g,vP,0.)*(1.-.6*in1),bar);gBlue*=1.-on*(1.-bar);gl_FragColor=vec4(film(air(c,vP)),1.);return;}
  else if(id<5.5){vec3 c=(vM.y>.3?vec3(1.,.07,.035):vec3(1.,.46,.13))*(.55+.45*n2.x)*uHome*(.9+.1*sin(uTime*7.+sd*40.))*.55/max(1.,uExp*.55)+lit(vM.y>.3?vec3(.16,.012,.01):vec3(.03),n,g,vP,0.);c+=in1*vec3(1.,.30,.045)*(.75+.5*n2.x)/uExp;gBlue=0.;gl_FragColor=vec4(film(air(c,vP)),1.);return;}
  else if(id<6.5){alb=mix(vec3(.24,.18,.08),vec3(.46,.36,.17),n2.x*.6+n3.x*.4);bump=(n3.zw-.5)*.9*near;soft=.3;
    #ifndef COATS
    if(fine>0.&&vM.y<.75){
      if(vM.y>.25){vec2 q=uv/.011;float o=mod(floor(q.x)+floor(q.y),2.);q=fract(q)-.5;alb=mix(vec3(.21,.165,.10),vec3(.31,.25,.16),n2.x)*mix(1.,(.72+.40*(o>.5?1.-abs(q.y)*1.4:1.-abs(q.x)*1.4)),fine*(1.-smoothstep(1.5,5.,d)));vec4 f1=texture2D(tN,uv*vec2(1.7,.8)+sd);bump+=(f1.zw-.5)*1.5*fine;} // sacking, and how it is stuffed
      else if(vF.w>150.&&vM.y>.1){vec4 f1=texture2D(tN,vec2(uv.x*14.,uv.y*.7)+sd);alb*=1.+(f1.x-.5)*1.3*fine;bump.x+=(f1.x-.5)*1.4*fine;} // a sheaf
      else if(vF.w>150.){float y=uv.y/.034,l=fract(y),x=fract(uv.x/.055+.5*mod(floor(y),2.)+l*.35);alb*=mix(1.,(.55+.45*smoothstep(.0,.28,min(l,1.-l)))*(1.-.30*smoothstep(.13,.06,abs(x-.5))),fine);bump.y+=(l-.5)*1.5*fine;bump.x+=(x-.5)*.35*fine;}} // rope of straw laid round and round, and sewn
    #endif
    if(vM.y>.5&&vM.y>.75){ // loose hay, forked up in heaps: stalks lying all ways but mostly down, dark where one looks in between them, bleached where the weather gets at it
      vec2 p=mat2(.94,.34,-.34,.94)*uv,q=mat2(.90,-.43,.43,.90)*uv;float s1=texture2D(tN,vec2(p.x*9.,p.y*.8)+sd).x,s2=texture2D(tN,vec2(q.x*8.,q.y*.7)+sd*3.).x,s3=texture2D(tN,vec2(uv.x*21.,uv.y*1.9)).x,s=mix(max(s1,s2),s3,.4),deep=smoothstep(.40,.68,s);
      alb=mix(vec3(.19,.135,.06),mix(vec3(.42,.325,.155),vec3(.37,.32,.20),smoothstep(.3,.8,n1.y+.25*g.y)),mix(.6,deep,near));alb*=(.70+.6*n2.x)*(1.-.35*foot);bump=vec2((s-.5)*2.6,(n2.w-.5)*1.6)*near;}}
  else if(id<7.5){float big=step(1.2,vF.z+vF.w*.3)*step(vF.w,150.),ru=smoothstep(.42,.66,n1.x*.6+n2.x*.4+.25*foot)*mix(.10+.45*smoothstep(.45,.65,n3.y),1.,big); // what is used stays bright, but for a spot here and there
    vec2 q=uv/vec2(1.3,1.05),f=fract(q);float e=min(min(f.x,1.-f.x)*1.3,min(f.y,1.-f.y)*1.05),rv=1.-smoothstep(.018,.03,length(vec2(fract(uv.x/.26)-.5,min(f.y,1.-f.y)*4.-.32)*.26));alb=mix(vec3(.20,.195,.19)*mix(.8,1.15,hash12(floor(q)+sd)*big+.5*(1.-big)),mix(vec3(.24,.115,.055),vec3(.13,.06,.035),n3.x),ru);alb*=1.-big*near*(.55*(1.-smoothstep(.0,.022,e))+.3*rv);alb*=1.-.3*smoothstep(.45,.8,texture2D(tN,vec2(uv.x*1.1+sd,uv.y/9.)).x);bump=(n2.zw-.5)*(.15+.5*ru)*near;glint=.7*(1.-ru);
    #ifndef COATS
    if(fine>0.){vec2 a=uv/.034+n2.xy;vec2 i=floor(a);float h=hash12(i+sd*31.);bump+=(vec2(h,fract(h*57.))-.5)*.30*(1.-big*.7)*fine;alb*=(1.+(fract(h*19.)-.5)*.16*fine)*mix(.62,1.,max(big,ru));} // every blow of the hammer
    if(vM.y>1.5){ // course 2: leaf of gold laid over wood or plaster, rubbed through here and there. It shows what stands round it, so it is bright on one side and dark on the other
      vec3 R=reflect(-V,normalize(n+t*(n3.z-.5)*.35+b*(n3.w-.5)*.35));float up=.5+.5*R.y,e=min(vF.z-abs(uv.x),min(uv.y,vF.w-uv.y));alb=mix(vec3(.30,.155,.030),vec3(.92,.62,.20),smoothstep(.15,.95,up*.75+.35*n3.x))*(.80+.3*n2.x);alb=mix(alb,vec3(.20,.055,.030),smoothstep(.66,.80,n2.y*.5+n3.y*.5)*.5);bump=(n3.zw-.5)*.5*near;glint=1.2;soft=.35;}
    #endif
    }
  else if(id>8.5&&id<9.5){ // squared, laid without mortar, and handled for a thousand years since
    float H=max(vM.y,.2),L=H*1.9,r=floor(uv.y/H),w=0.;vec2 i=vec2(0.),f=vec2(.5);if(vM.y>0.){float x=uv.x/L+.5*mod(r,2.)+.31*hash11(r+sd*13.);i=vec2(floor(x),r);f=vec2(fract(x),fract(uv.y/H));w=min(min(f.x,1.-f.x)*L,min(f.y,1.-f.y)*H);}else w=min(vF.z-abs(uv.x),min(uv.y,vF.w-uv.y));
    float h=hash12(i+sd*29.),far=vM.y>0.?melt(dot1,vec2(L,H)):0.;odd=mix(step(.80,fract(h*83.)),smoothstep(.45,.75,n2.x)*.5,far)*step(.01,vM.y);float lost=smoothstep(.60,.78,n1.y*.55+n2.y*.45);alb=uOld*mix(.72,1.15,mix(h,sat(n2.y*2.4-.7),far)*.5+n1.x*.5)*(.80+.4*n3.x);float big=step(80.,vF.z);alb*=mix(mix(.40,.60,big),1.,mix(seam(w,.016+.040*n2.x,max(dot1.x,dot1.y)),max(0.,1.-.05/H)*max(0.,1.-.05/L),far));if(far>0.)alb*=mix(1.,again(uv,vec2(L,H),dot1,sd),far);alb*=mix(1.,.80,lost);bump=((n2.zw-.5)*(.6+.8*lost)+(n3.zw-.5)*.5)*near;if(vM.y>0.)bump+=((f-.5)*smoothstep(.085,.01,w)*1.9+(vec2(h,fract(h*57.))-.5)*.30)*near*(1.-far);
    
    #ifndef COATS
    if(fine>0.){float a=(fract(h*41.)-.5)*1.6,c=cos(a),s=sin(a);vec2 q=mat2(c,-s,s,c)*uv;vec4 t1=texture2D(tN,q*vec2(9.,.9)+h*5.);float flat1=smoothstep(.85,.97,g.y)*in1; // the marks of the chisel, each stone its own way; under feet they are gone
      alb*=1.+(t1.x-.5)*.15*fine*(1.-flat1);bump+=((t1.z-.5)*vec2(c,-s)*.55*(1.-flat1))*fine;float chip=smoothstep(.045,.0,w-.055*smoothstep(.56,.74,n3.y))*step(.0,vM.y);alb*=1.-.30*chip*fine;
      if(flat1>0.){float worn=smoothstep(.42,.64,n1.x);bump+=(f-.5)*.35*flat1;alb*=mix(1.,mix(.80,1.22,worn),flat1);}}
    #endif
    float c=h>(vM.w<-.5?.94:.80)&&w>.0&&g.y<.7&&(vM.w>-.5||vM.w<-4.5)?carve(uv+.5*h,.9,sd):0.;alb*=1.-.45*c*(1.-lost);alb=mix(alb,alb*vec3(.62,.58,.55),foot*.6*smoothstep(.3,.7,n1.x));}
  else if(id<8.5&&vM.y<-.5){float hr=clamp(.5+.6*(texture2D(tN,vec2(vL.x*6.+sd*3.,vL.z*6.+vL.y*2.7)).x-.5)+.7*(n2.y-.5),0.,1.),ed=1.-smoothstep(.0,.09,min(vF.z-abs(uv.x),min(uv.y,vF.w-uv.y)));alb=mix(mix(vec3(.10,.065,.04),vec3(.24,.21,.18),step(.5,fract(sd*7.))),vec3(.05,.042,.038),step(.72,fract(sd*3.)))*(.5+.85*hr)*(1.+.25*ed);bump=vec2(hr-.5)*.8*near;soft=1.;} // the skin of a beast
  else if(id<8.5){ // earth: clods and small stones. A small heap of it has no corners, whatever it is built from
    float small=1.-smoothstep(1.3,2.4,max(vF.z*2.,vF.w));
    #ifdef SOFT
    small=0.;
    #endif
    vec2 e=uv/1.7+sd*3.;if(g.y>.9&&small<=0.){e=(uCamMod+vP.xz)/1.6;n2=texture2D(tN,e/5.);n3=texture2D(tN,e*4.);t=vec3(1.,0.,0.);b=vec3(0.,0.,1.);} // trodden ground is one with what lies beside it
    vec4 g4=texture(tM,vec3(e,3.));alb=mix(vec3(.085,.058,.034),vec3(.155,.108,.064),n2.x*.6+g4.y*.4)*(.45+.60*g4.x+.5*n3.x);
    bump=((n2.zw-.5)*.8+(g4.zw-.5)*1.7)*near;
    #ifndef SOFT
    #ifndef COATS
    if(vM.y>.5){vec4 c1=texture2D(tN,e*1.9+sd);float st=max(straw(uv+sd,.17,.0022+.0008*d),straw(uv.yx*1.3+sd,.11,.0018+.0008*d))*fine,dr=smoothstep(.40,.66,n2.x*.6+c1.x*.4);alb=mix(vec3(.030,.021,.012),vec3(.088,.062,.037),dr)*(.55+.55*c1.y+.45*n3.x);alb=mix(alb,vec3(.24,.18,.08),st*.7);bump=((n2.zw-.5)*1.5+(c1.zw-.5)*1.1+(n3.zw-.5)*.6)*near;glint=.22*(1.-dr)*(1.-st);} // street mud: clods run together, wet where it is thick, with trodden straw in it
    #endif
    #endif
    #ifndef COATS
    if(in1>0.&&g.y>.9&&small<=0.){ // the floor of a room: clay beaten flat, swept every day, cracked where it dried, with a stalk of straw here and there
      vec4 c1=texture2D(tN,e/2.3);float cr=smoothstep(.030,.0,abs(c1.x-.5))*smoothstep(.48,.60,n2.y),st=max(straw(e*1.6,.31,.003+.0008*d),straw(e.yx*1.6+.4,.17,.002+.0008*d)*step(.5,n2.y))*fine;
      vec3 clay=mix(vec3(.125,.090,.058),vec3(.205,.158,.108),n2.x*.6+c1.y*.4)*(.80+.25*n3.x+.15*g4.x);clay*=1.-.5*cr*near;clay=mix(clay,vec3(.36,.28,.13),st*.75);float even=in1*smoothstep(.25,.45,c1.w+.35*(n2.x-.5)+.1);alb=mix(alb,clay,even);bump=mix(bump,((n2.zw-.5)*.9+(n3.zw-.5)*.5+(g4.zw-.5)*.25)*near,even);}
    #endif
    #ifndef COATS
    bump+=vec2(uv.x/max(vF.z,.05),uv.y/max(vF.w,.05)*2.-1.)*.75*small;
    #endif
    }
  #ifdef COATS
  else{ // hide, wool and feathers
    // which of its colours: where one meets another, hair of both, not the edge of a triangle
    int slot=int(id-9.5),k=int(vC.x);vec4 sh=smoothstep(vec4(.26),vec4(.74),vS+(n3.y-.5)*.3*step(.01,vS)*step(vS,vec4(.99)))+vS*.02;float s0=1.-dot(vS,vec4(1.));s0=smoothstep(.26,.74,s0)+max(s0,0.)*.02+1e-4;
    float hh=floor(vC.y/16.),mk=floor(vC.y-hh*16.),pd=fract(vC.y);alb=uFolk[k];vec4 h1=texture2D(tN,uv*PIED+vC.w*vec2(7.3,3.1));if(pd>0.)alb=mix(alb,uFolk[k+1],smoothstep(.0,MEETS,(pd-.5)*.6-.6+h1.x*.8+h1.y*.4));
    alb=alb*s0+uFolk[k+1]*sh.x+uFolk[k+2]*sh.y+uFolk[k+3]*sh.z;if(vS.w>0.)alb+=uFolk[k+max(slot,4)]*sh.w;alb/=s0+dot(sh,vec4(1.));
    if(hh>0.){ // one of the four-legged: its markings, where they are on it as it stands, and then what every animal has of its own
      vec3 q=vL/(hh*.01);float r=(h1.z-.5)*.09,face=step(q.z,-.68)*step(.72,q.y),m=0.;vec3 to=vec3(.50,.46,.38),own=uFolk[k];bool wet=vM.y>.5&&vM.y<1.5;
      if(mk>.5){
        if(mk<3.5){if(mk!=2.)m=step(q.z,-.68)*step(.75,q.y)*smoothstep(.038,.02,abs(q.x)+r*.5);if(mk>1.5)m=max(m,smoothstep(.35,.29,q.y+r));}
        else if(mk<4.5){m=smoothstep(.45,.85,sin(q.z*36.+q.y*7.+r*40.))*step(.2,q.y)*.66;to=own*.28;}
        else if(mk<5.5){m=smoothstep(.545,.6,.5*texture2D(tN,uv*2.7+vC.w*vec2(3.7,9.2)).x+.5*texture2D(tN,mat2(.8,.6,-.6,.8)*uv*1.7+vC.w*vec2(5.1,2.3)).x);to=vec3(.022,.017,.013);}
        else if(mk<6.5){m=max(max(face,smoothstep(.36,.26,q.y+r)),max(smoothstep(.68,.76,q.z+r),step(1.22,q.y)*step(q.z,-.5)));to=own*.16;}
        else if(mk<7.5)m=smoothstep(.04,.0,abs(q.z+.06-.16*vC.w)-.11-.09*fract(vC.w*3.)+r*.5)*step(.3,q.y);
        else if(mk<8.5){m=smoothstep(.66,.76,q.y+r*2.)*smoothstep(.12,.0,abs(q.z-.08)-.36+r);to=own*.18;}
        else if(mk<9.5){m=max(max(step(q.z,-.8)*step(.6,q.y)*smoothstep(.72,.4,g.y+r),smoothstep(.36,.29,q.y+r)),step(q.z,-.36)*step(.4,q.y)*smoothstep(.93,.74,q.y+r)*smoothstep(.11,.07,abs(q.x)+r));to=vec3(.24,.115,.035);}
        else if(mk<10.5){m=smoothstep(.06,.2,q.z+r*2.)*smoothstep(.55,.68,q.y+r*2.);to=mix(to,vec3(.03,.02,.016),smoothstep(.57,.66,texture2D(tN,uv*3.1+vC.w*5.3).x));}
        else if(mk<11.5)m=smoothstep(-.55,-.45,q.z+r*2.)*smoothstep(.66,.56,q.z+r*2.);
        else if(mk>13.5){m=smoothstep(.0,.9,sin(q.z*165.+q.y*52.+h1.x*38.+n2.x*7.)+(n2.y-.5)*2.2+(h1.y-.5)*3.)*smoothstep(.1,.3,q.y)*.6;to=own*.2;}
        else if(mk>12.5){m=smoothstep(-.84,-.91,q.z+r);to=vec3(.022,.017,.013);}
        if(!wet)alb=mix(alb,to,m*(1.-sh.z));else if(mk>11.5&&mk<12.5)alb=vec3(.02,.015,.012);
      }
      if(!wet){alb=mix(alb,vec3(.09,.065,.04),smoothstep(.6,.05,q.y+r*4.)*.6*fract(vC.w*7.1));alb=min(alb*.95+.008,vec3(.55));} // mud and dust: nothing is pure white or black
    }
    if(vM.y<.5||vM.y>1.5){float n0=floor((fract(vC.x)-.05)/.9*256.);alb*=mix(.82,1.16,floor(n0/16.)/15.)*mix(vec3(.95,.995,1.07),vec3(1.06,1.,.91),mod(n0,16.)/15.);} // its own shade
    if(vC.z>=1.&&vM.y<2.5&&g.y>.1){float m=length(vec2(vL.x,vL.z-.33*vL.y))/(.17*vL.y);alb=mix(alb,uMarks[int(vC.z)-1]*1.25,(1.-smoothstep(.75,.95,m+.25*(n2.x-.5)))*.85);}
    alb*=.78+.26*n2.x+.2*n3.x;bump=(n3.zw-.5)*.5*near;soft=.6;
    if(vM.y>2.5){soft=0.;vec2 q=vF.xy; // what it carries (burden.js): 3 leather, 4 woven, 5 twisted or grown along its length
      if(vM.y<3.5){float e=vF.z,rub=smoothstep(.42,.70,n1.x*.5+n2.y*.5);alb*=mix(.80,1.22,rub)*(1.-.30*smoothstep(.56,.72,texture2D(tN,q*vec2(3.1,1.3)+vC.x).y))*mix(.55,1.,smoothstep(.001,.008,e));
        alb=mix(alb,vec3(.36,.29,.20),smoothstep(.0021,.0009,abs(e-.015))*step(.35,fract((q.x+q.y)*58.))*fine*.8);bump=(n3.zw-.5)*.35*near;bump+=(n2.zw-.5)*.5*near;glint=.45*(.5+rub);}
      else if(vM.y<4.5){vec2 w=q/.009;float o=mod(floor(w.x)+floor(w.y),2.);w=fract(w)-.5;alb*=mix(1.,.70+.50*(o>.5?1.-abs(w.y)*1.3:1.-abs(w.x)*1.3),fine*(1.-smoothstep(2.,6.,d)));alb*=.80+.36*n2.y;bump=(n2.zw-.5)*.9*near;}
      else{float w=fract(q.y*26.+q.x*16.)-.5,a=texture2D(tN,vec2(q.x*5.,q.y*.9)).x;bool rope=vS.z>.5;alb*=rope?1.-.5*fine*smoothstep(.2,.5,abs(w)):.62+.76*a;bump=rope?vec2(0.,w*.7*fine):vec2((a-.5)*1.3*near,0.);}}
    else if(vM.y>1.5){float tip=vF.z-90.;alb*=.72+.75*tip;soft=.6+1.4*tip;}else if(vM.y>.5)glint=1.;} // the ends of its hair are lighter; eyes and noses are wet
  #else
  else{int k=int(id-9.5);float kf=vM.w>0.?vM.w-1.:float(k);alb=uFolk[k];vec2 q=uv/vF.zw*vec2(1.,2.)-vec2(0.,1.);q.y*=vF.w/vF.z*.5;
    #ifdef FLAG
    q=vec2(vL.x/.5,(vL.y+1.15)/.5);
    #endif
    float s=vM.w>0.?signOf(q,kf):1.;alb=mix(alb,dot(alb,vec3(.33))<.085&&kf>.5&&kf<1.5?vec3(.40,.17,.06):dot(alb,vec3(.33))>.3?vec3(.10,.07,.06):vec3(.55,.50,.36),1.-smoothstep(-.02,.02,s));
    #ifndef COATS
    if(vM.y>.5&&vM.y<1.5)alb=brocade(alb,uv,V,n,near,n3.x);
    #endif
    alb*=.75+.5*n1.x;alb*=.94+.10*sin(uv.x*300.)*sin(uv.y*300.)*near;soft=1.;
    if(fine>0.){vec4 f1=texture2D(tN,vec2(uv.x*.9+sd*5.,uv.y*.30+sd));bump+=((f1.zw-.5)*vec2(1.5,.6)+(n2.zw-.5)*.5)*fine;alb*=(1.+(f1.x-.5)*.35*fine)*(.86+.24*n2.x); // how it falls, and where the sun has bleached it
      vec2 e=vec2(vF.z-abs(uv.x),min(uv.y,vF.w-uv.y));float m=min(e.x,e.y);if(min(vF.z,vF.w)>.12)alb*=1.-fine*(.25*smoothstep(.007,.0,abs(m-.022))+.3*smoothstep(.0045,.002,abs(m-.013))*step(.45,fract((e.x<e.y?uv.y:uv.x)/.017)));}} // a hem, sewn by hand
  #endif
  #ifdef SOFT
  if(in1>0.)discard; // not on the floor of the room that stands open there
  // soil.js: how much of it lies here, and how green it is. What there is little of lies in the hollows, in crumbs and tongues.
  float lies=vF.x*1.9-.95*sat(n2.x*.55+texture2D(tN,(uCamMod+vP.xz)/2.).x*.75-.15+.30*(n3.x-.5));lies=smoothstep(.0,.30,lies);if(lies<=.004)discard;
  if(vM.w>.5)alb=mix(vec3(.40,.29,.17),vec3(.52,.40,.25),n2.x)*(.75+.5*n3.x),bump*=.6;
  else alb=mix(alb,mix(vec3(.055,.085,.016),vec3(.125,.165,.035),n3.y),smoothstep(.42,.70,n2.y*.6+n3.x*.4+(vF.y-.5)*.5)*.85*step(.01,vF.y));
  bump*=lies;
  #endif
  #ifndef COATS
  if(id>9.5&&vM.y>2.5){alb=mix(vec3(.045,.085,.012),vec3(.15,.22,.035),fract(sd*7.)*.6+.4*n1.x)*(.65+.5*n3.x);if(vM.y>3.5)alb*=vec3(.62,.60,.7);soft=1.;} // course 3: something that grows there; 4: moss
  #endif
  // now and then a stone from somewhere else, so that what one builder began and another went on with is one wall
  if(vM.w<-.5&&(id<.5||id>8.5)){ // a great wall: its stone from one quarry or another, washed by the rain, and never the same for long
    vec3 q=vM.w>-1.5?vec3(1.38,1.26,1.02):vM.w>-2.5?vec3(1.34,1.16,.90):vM.w>-3.5?vec3(1.30,.74,.50):vM.w>-4.5?vec3(1.62,1.52,1.32):mix(vec3(.98,.93,.84),vec3(.80,.82,.84),fract(sd*7.3));if(vM.w<-5.5)q=vec3(1.75,1.36,.92);q=mix(q,vec3(1.30,1.16,.93)*(.86+.3*fract(sd*17.)),odd*.8);float a=texture2D(tN,vL.xz/61.+vec2(vL.y/37.,sd)).x,s=texture2D(tN,vec2(uv.x/1.7+sd*3.,uv.y/19.)).x,l=vF.z>80.?mix(1.,9.,smoothstep(.35,.7,n1.y)):max(vF.w-uv.y,0.);
    alb*=q*(.80+.42*a)*(1.-.42*smoothstep(.46,.78,s)*exp(-l*.22)*step(2.5,vF.w));}
  #ifndef WITHIN
  if(vM.w>0.&&id<9.5&&d<60.&&abs(g.y)<.6&&vL.y<2.6){vec2 k=scrawl(uv,sd);vec3 ink=k.y<1.?vec3(.025,.022,.02):k.y<2.?vec3(.30,.085,.035):vec3(.55,.53,.47);alb=mix(alb,ink,k.x*.8*(1.-smoothstep(30.,60.,d)));}
  #endif
  #ifndef COATS
  if(id<9.5&&abs(id-3.)>.5&&abs(id-6.)>.5&&abs(id-8.)>.5&&vF.z<80.){ // nothing made by hand has a sharp edge: worn round, and catching the light there
    vec2 e=vec2(vF.z-abs(uv.x),min(uv.y,vF.w-uv.y));float r=clamp(.17*min(vF.z*2.,vF.w),.006,.055)*(.6+.8*n2.x);e=1.-clamp(e/r,0.,1.);e*=e;bump+=e*vec2(sign(uv.x),sign(uv.y-.5*vF.w))*.85*near;alb*=1.+.22*max(e.x,e.y)*near;}
  if(id<9.5&&abs(g.y)<.35&&vF.w>1.5)alb*=1.-(.46*exp(-max(vF.w-uv.y,0.)*2.1)+.10*exp(-max(vF.z-abs(uv.x),0.)*2.6))*(1.-.7*in1); // a wall is darker under its eaves
  #endif
  #ifndef COATS
  #ifndef WITHIN
  #ifdef HEAPS
  if(d<90.&&uv.y<2.6&&abs(g.y)<.5&&in1<=0.&&(id<4.5||id>5.5&&id<9.5))heaped(vP.xz,vP.y+uCam.y-groundAt(vP.xz,int(lodAt(vP.xz))),d,g,vF.z,vF.w,alb,bump,n,foot);
  #endif
  if(uSnow.w>0.){ // what falls on roofs, walls and stones, and what the wind heaps against their feet, higher in one place than in the next
    float s=snowOn(vP.xz,vP.y+uCam.y,g.y)*(1.-in1),up=vP.y+uCam.y;vec2 sl;if(s>0.){alb=mix(alb,snowSkin(vP.xz+vP.y,d,sl)*1.35,s);bump=mix(bump,sl*.5,s);soft=mix(soft,0.,s);}
    if(d<150.&&abs(g.y)<.5&&in1<=0.){float h=up-groundAt(vP.xz,int(lodAt(vP.xz)));if(h<.7){vec2 w=uCamMod+vP.xz;
      float hi=.13+.26*smoothstep(.25,.75,texture2D(tN,w/16.).x)+.05*(texture2D(tN,w/4.).y-.5)+.025*(n3.x-.5);hi*=smoothstep(.12,.7,vF.z);float k=snowOn(vP.xz,up,1.)*smoothstep(.03,-.02,h-hi)*step(.03,hi);
      if(k>0.){alb=mix(alb,snowSkin(vP.xz+vP.y*vec2(.7,.5),d,sl)*mix(vec3(.86,.82,.77),vec3(.78,.74,.69),sat(h/hi)),k);bump=mix(bump,sl,k);n=normalize(mix(n,vec3(g.x*.55,1.,g.z*.55),k));foot*=1.-k;}}}}
  #endif
  #endif
  if(g.y<-.5&&in1<=0.&&id<9.5&&abs(id-5.)>.5)alb*=mix(1.,.55,smoothstep(-.5,-.9,g.y)); // the underside of what juts out: only light from the ground gets there
  if(in1>0.)alb*=1.-(id<2.5||id>8.5&&id<9.5||id>2.5&&id<3.5?.42:.0)*smoke;
  n=normalize(n+t*bump.x+b*bump.y);vec3 c=lit(alb,n,g,vP,soft)*(1.-.35*foot*step(id,4.));
  #ifndef COATS
  if(in1>0.){vec3 q=uHallD.xyz-vP;c*=corner(vP,g)*mix(1.,clamp(1.+.80*dot(n-g,normalize(q+vec3(0.,.8,0.))),.45,1.5),in1);} // light comes from the door, and little of it into the corners
  if(in1<1.){ // also in the shade there is a lighter side, or nothing would look round there: above, and along the face towards where the sun stands. The less sun, the more it is all there is to see a stone by
    vec3 o=vec3(g.z,0.,-g.x);float k=dot(o,uLight);o*=k/(abs(k)+.12);c*=clamp(1.+dot(n-g,mix(vec3(uLight.x*.45,.56,uLight.z*.45),o*1.4+vec3(0.,1.65,0.),gSky))*(1.-in1),.42,1.9);}
  #endif
#ifndef DEEP
  if(glint>0.){c+=uLightCol*pow(sat(dot(n,normalize(uLight+V))),22.)*glint*.10*softSand(vP.xz,vP.y+uCam.y)+skyAt(reflect(-V,n))*glint*.05;}
  #endif
  #ifdef COATS
  if(vM.y>.5&&vM.y<1.5)c+=uLightCol*pow(sat(dot(n,normalize(uLight+V))),160.)*.5*softSand(vP.xz,vP.y+uCam.y);else{float rim=pow(1.-sat(dot(n,V)),3.)*sat(-dot(V,uLight));if(rim>.01){float tall=smoothstep(.1,.6,vL.y);c+=(alb+.03*tall)*uLightCol*rim*mix(.35,.9,tall)*softSand(vP.xz,vP.y+uCam.y)*builtShadow(vP,g);}} // the sun behind it, in the hair along its edge, unless it stands in the shade; less of it on what is small and sits in the grass
  #endif
  #ifdef SOFT
  gl_FragColor=vec4(film(air(c,vP)),lies);
  #else
  gl_FragColor=vec4(film(air(c,vP)),1.);
  #endif
}`;

// Many people at once, each posed by the graphics card. Bones: 0 body, 1 2 thighs, 3 4 shins, 5 6 upper arms, 7 8 forearms, 9 head,
// 10 a tool, 11 a spear, 12 a pack, 13 a basket, 14 a sword; 20 a helmet, 21 plates on chest and shoulders, 22 a hide, 24 a muzzle and ears, 25 antlers, 26 a beak. Forward is -z.
const HATTED = `// what one sees from far off of a hat or a wig (tailoring.js). rich: the last number of looks.js
vec3 hatted(vec3 c,float rich,vec3 two,float mine){float h=bits(rich,10.,4.);if(bits(rich,16.,2.)>.5)return vec3(.52,.505,.465);if(h<.5)return c;
  return h>5.5&&h<7.5||h>9.5?vec3(.026,.024,.024):h>1.5&&h<2.5?(mine<.4?vec3(.04,.035,.032):mine<.75?vec3(.115,.078,.046):vec3(.15,.145,.135)):h>3.5&&h<4.5?vec3(.13,.095,.065):two;}
`;
const BITS = `float bits(float v,float from,float n){return mod(floor(v/exp2(from)),exp2(n));}
`;
// Somebody's colours out of their tone: hues.js says what stands in front of its point. Below 1 nobody knows them, and the tone alone decides. skin.w: blue eyes.
const HUED = `void hued(float v,out vec4 skin,out vec3 hair){float c=floor(v)-1.,tone=fract(v);
  if(c<-.5){skin=vec4(mix(vec3(.36,.22,.14),vec3(.13,.075,.05),fract(tone*5.1)),step(.72,fract(tone*13.7)));hair=mix(vec3(.05,.035,.025),vec3(.20,.13,.07),fract(tone*9.1));return;}
  float dark=bits(c,4.,4.)/8.;skin=vec4(.47,.30,.212,bits(c,9.,1.));skin.rgb*=pow(vec3(.245,.22,.20),vec3(bits(c,0.,4.)/12.));
  hair=bits(c,8.,1.)>.5?mix(vec3(.30,.112,.04),vec3(.082,.022,.010),dark):dark<.5?mix(vec3(.37,.245,.11),vec3(.115,.067,.034),pow(dark*2.,.7)):mix(vec3(.115,.067,.034),vec3(.018,.014,.012),dark*2.-1.);}
`;
// PLAIN: the shape has no clothes of its own, so a gown is a long tunic and a hat a colour of hair; TABLE: and it is posed from a table (Throng).
const POSE = /* glsl */ `
${COMMON}
uniform vec3 uFrom;uniform float uHorizon;
attribute vec4 aSkin; // bone, stuff, across, along
#ifdef SITS
attribute vec4 aHow;
#else
attribute vec4 aAt,aHow,aDo,aWho; // where, how tall | heading, where in the step, how fast 0..1.6, stoop | working, sitting (with MOVES: how far the mouth is open, 0..1; below 0 how grim they look), what is carried, seed | people, tone (hues.js), hood, turn of the head
attribute vec4 aFit; // clothes.js: which pieces, first and second colour, how they are made
attribute vec4 aLook; // looks.js: hair and beard, finery, the second colour of a court, its pattern and metal
#endif
${BITS}varying vec3 vP,vN,vL;varying vec4 vF;flat varying vec4 vM;
void rot(inout vec3 p,inout vec3 n,vec2 at,float a){float c=cos(a),s=sin(a);p.yz-=at;p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z);p.yz+=at;n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);} // above 0 swings what hangs forward
#ifdef MOVES
#ifndef TABLE
attribute float aRow; // whose they are in tPose
#endif
#ifdef SITS
uniform float uGear;uniform vec4 uKit;
#define aAt vec4(0.,0.,0.,1.)
#define aDo vec4(0.,0.,uGear,.3)
#define aWho vec4(0.)
#define aFit uKit
#define aLook vec4(0.)
#endif
uniform highp sampler2D tPose;attribute vec3 aTwo; // the parts that carry this point, and how much the second does
void part(float b,int row,vec3 p,vec3 n,out vec3 P,out vec3 N){int c=int(b+.5)*2;vec4 q=texelFetch(tPose,ivec2(c,row),0);P=p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p)+texelFetch(tPose,ivec2(c+1,row),0).xyz;N=n+2.*cross(q.xyz,cross(q.xyz,n)+q.w*n);}
${goreV}
bool pose(out vec3 P,out vec3 N){
  float b=aSkin.x,wear=floor((aDo.z+1.)/16.),g=aDo.z-wear*16.,look=fract(aDo.w*57.31);if(b>9.5&&b<19.5&&abs(b-10.-g)>.5)return false;
  bool wild=aWho.z>4.5,cowl=aWho.z>.5&&aWho.z<1.5||aWho.z>3.5&&aWho.z<4.5;
  #ifdef TABLE
  float shut=0.;
  #else
  float shut=aHow.y; // hands closed round something: 1 the left, 2 the right
  #endif
  float she=bits(aFit.w,19.,2.);bool gown=mod(aFit.x,2.)>.5,skirt=b>49.5&&b<50.5||b>95.5&&b<96.5;
  if(aFit.x<-.5&&abs(b-23.)>.5&&abs(b-39.)>.5)return false; // pieces.js: nothing but the shield
  if(b>59.5&&b<79.5){ // finery.js
    if(bits(aLook.y,b-60.,1.)<.5)return false;
    if(b>62.5&&b<63.5&&aSkin.z>bits(aLook.w,8.,2.)+.5)return false; // so many badges
    float form=bits(aLook.x,10.,3.);if(b<60.5&&(aSkin.z>1.5&&aSkin.z<2.5&&mod(floor(form/2.),2.)<.5||aSkin.z>2.5&&form<3.5))return false; // no two crowns are alike
  }else if(b>49.5&&b<59.5){if(bits(aFit.x,b-50.,1.)<.5)return false;} // clothes.js
  else if(b>95.5){if(bits(aLook.w,20.,1.)<.5)return false;} // a dress
  else if(b>11.5&&b<12.5){float h=fract(aDo.w*83.1);if(floor(aSkin.z)!=(h<.34?1.:h<.6?2.:h<.78?3.:4.))return false;} // bags.js: what sort of thing is on the back
  else if(b>92.5){float bag=bits(aFit.x,15.,3.),m=floor(aSkin.z);if(b<93.5?(m<1.5?bag!=1.&&bag!=5.:m<2.5?bag!=2.:bag!=5.):m!=bag||g>1.5&&g<2.5)return false;}
  else if(b>83.5&&b<89.5){ // tailoring.js: the mark says for whom it is
    float m=floor(aSkin.z),hat=bits(aLook.w,10.,4.),suit=bits(aLook.w,14.,2.),wig=bits(aLook.w,16.,2.),robe=bits(aLook.w,18.,2.);
    if(b<85.5?m!=hat:b<86.5?suit<.5||m>suit:b<87.5?wig<.5||m>.5&&m!=wig:b<88.5?m>robe:m<1.5?suit<.5:m-1.>robe)return false;
  }else if(b>39.5){ // what somebody has one kind of
    if(she>.5&&!wild&&!cowl)look=she>1.5?.7:look<.8?look*.625:.9;
    bool known=aLook.x>0.&&!wild;float cut=bits(aLook.x,0.,3.),chin=bits(aLook.x,3.,3.),top=cowl||cut>1.5&&cut<2.5?41.:cut<1.5?40.:cut<3.5?42.:cut<4.5?80.:0.;
    if(b<42.5||b<80.5&&b>79.5){if(bits(aFit.x,5.,1.)>.5||bits(aLook.w,16.,2.)>.5||mod(wear,2.)>.5||(mod(floor(wear/16.),2.)+mod(floor(wear/64.),2.)+mod(floor(wear/256.),2.)+mod(floor(wear/1024.),2.)>.5)||abs(b-(known?top:wild?look<.62?41.:look<.88?40.:42.:cowl||look>.52&&look<.86?41.:look<.52?40.:42.))>.5)return false;} // no hair under a helmet or an animal's head
    else if(known&&(b<44.5||b>80.5)){if(aWho.z>1.5&&aWho.z<3.5||abs(b-(chin<.5?0.:chin<2.5?42.+chin:78.+chin))>.5)return false;}
    else if(b>80.5)return false;
    else if(b<44.5){float q=fract(aDo.w*131.7);if(aAt.w<.9||she>1.5||aWho.z>1.5&&aWho.z<3.5||!wild&&!cowl&&look>.52&&look<.86||abs(b-(wild?q<.25?43.:q<.85?44.:0.:q<.36?43.:q<.58?44.:0.))>.5)return false;}
    else if(b<46.5?(b>45.5)!=(g>-.5&&g<1.5||g>3.5||shut>1.5):(b>47.5)!=(mod(shut,2.)>.5||mod(floor(wear/8.),2.)>.5))return false;
  }else if(b>19.5&&mod(floor(wear/exp2(b-20.)),2.)<.5)return false;
  vec3 p=position,n=normal,q,m;
  #ifndef PLAIN
  if(b>8.5&&b<9.5&&p.y>1.53||b>39.5&&b<44.5||b>79.5&&b<83.5||b>86.5&&b<87.5||b>64.5&&b<65.5){ // nobody's face is quite like another's
    vec3 c=p-vec3(0.,1.655,-.012);float j=fract(aDo.w*17.3)-.5,w=fract(aDo.w*29.7)-.5,t=fract(aDo.w*41.9)-.5,s=smoothstep(.0,-.09,c.y);
    c.x*=1.+.08*w+s*(.22*j-.05);c.y*=1.+.09*t;c.z-=smoothstep(.088,.108,-c.z)*(.5+w)*.007;if(b>40.5&&b<41.5&&cowl)c=c*vec3(1.1,1.06,1.1)+vec3(0.,0.,.006);
    if(aDo.y>.01){ // calling or roaring: the jaw drops, the dark line between the lips opens with it, and the brows come down
      float Y=p.y-1.655,X=abs(p.x),lips=1.-smoothstep(.018,.03,X),front=smoothstep(-.02,-.07,c.z)*aDo.y,o=mix(smoothstep(-.056,-.115,Y),smoothstep(-.0569,-.0587,Y),lips)*front;c.y-=.036*o;c.z+=.012*o;c.x*=1.-.12*o;
      c.y-=front*smoothstep(.017,.027,Y)*(1.-smoothstep(.038,.055,Y))*(.012*(1.-smoothstep(.008,.045,X))-.003);}
    else if(aDo.y<-.01){ // set: the brows low and drawn together, the lips pressed
      float Y=p.y-1.655,X=abs(p.x),front=smoothstep(-.02,-.07,c.z)*-aDo.y,l=(1.-smoothstep(.006,.013,abs(Y+.0567)))*(1.-smoothstep(.022,.034,X));
      c.y-=front*(l*(Y+.0567)*.75+smoothstep(.014,.024,Y)*(1.-smoothstep(.038,.055,Y))*(.0085*(1.-smoothstep(.006,.05,X))));}
    p=c+vec3(0.,1.655,-.012);}
  if(b>61.5&&b<62.5&&p.z>.10&&(bits(aLook.y,8.,1.)>.5||bits(aFit.x,2.,1.)>.5))p.z=.10+(p.z-.10)*.12; // a sabre hangs straight under a cloak
  if(b>59.5&&b<60.5&&p.y>1.752)p.y=1.752+(p.y-1.752)*(aSkin.z>2.5?1.:.7+.75*mod(bits(aLook.x,10.,3.),2.)); // low points or high ones
  #endif
  if(aFit.w>0.&&b<.5&&aSkin.y<.5&&p.y<.95){float l=bits(aLook.w,14.,2.)>.5?.24:gown?.8:.62+.115*bits(aFit.w,4.,3.); // how long the tunic is; under a coat it is a waistcoat
    #ifdef PLAIN
    if(bits(aLook.w,14.,2.)>.5)l=.9;if(gown)l=2.1;
    #endif
    if(l<.5)p.xz*=1.-.30*smoothstep(.95,.60,p.y);p.y=.95-(.95-p.y)*l;}
  if(b<8.5&&aSkin.y<2.5)p+=n*aHow.w*(b<.5?.03:.014);else if(b>95.5)p+=n*aHow.w*.032;else if(b>59.5)p+=n*aHow.w*(b>92.5?.03:b<61.5||b>64.5&&b<65.5||b>66.5&&b<67.5||b>68.5&&b<85.5||b>86.5&&b<87.5||b>88.5?0.:.03);else if(b>49.5)p+=n*aHow.w*(b<53.5?.032:0.);else if(b>19.5&&b<39.5&&(b<22.5||b>30.5))p+=n*aHow.w*(b>37.5?.014:.03); // lean or stout
  #ifdef TABLE
  int row=int(aHow.y+.5);
  #else
  int row=int(aRow+.5);
  #endif
  if(gown&&skirt)p+=n*.022*bits(aFit.x,18.,3.)/7.; // over knees the cloth lies loose
  if(p.y<.97&&(b<.5||b>32.5&&b<33.5)){vec4 h=texelFetch(tPose,ivec2(0,row),0);p.y=.97-(.97-p.y)*mix(.42,1.,smoothstep(.2,.8,1.-2.*(h.x*h.x+h.z*h.z)));} // on all fours, or on one's back, a skirt rides up
  if(aTwo.x>8.5&&aTwo.x<9.5&&aTwo.z<=0.)p=vec3(0.,1.5,.01)+(p-vec3(0.,1.5,.01))*clamp(pow(aAt.w,-.7),.88,1.5); // heads differ less than people do: a child's is big for it, a tall one's small
  if(b>13.5&&b<14.5&&aLook.w>10485759.5){p.z=p.z<-.05?-.05+(p.z+.05)*1.28:p.z*1.55;if(p.z<-.05)p.y=.84+(p.y-.84)*1.25;} // a sworn brother's sword is a big one (livery.js)
  vec3 p0=p,n0=n;
  #ifdef GORE
  bool mash=texelFetch(tGore,ivec2(4,row),0).y>.5&&texelFetch(tGore,ivec2(3,row),0).w>.5&&(b<9.5||b>19.5);if(mash)mashed(row,aTwo.x,p0,p,n);
  #define SECOND(k) vec3 p3=p,n3=n;if(mash){p3=p0;n3=n0;mashed(row,k,p0,p3,n3);}
  #else
  #define SECOND(k) vec3 p3=p,n3=n;
  #endif
  #ifdef CLEFT
  int piece=int(fract(aRow)*10.+.5),cuts=int(texelFetch(tGore,ivec2(4,row),0).x+.5);vIn=vec3(0.);vWho=vec4(aAt.xyz+uFrom,aAt.w);vYaw=aHow.x;
  if(b<-.5){float g=texelFetch(tGore,ivec2(5,row),0).z;if(piece>0||g<.01)return false;vec3 o=vec3(.02,1.08,-.105);p=o+(p-o)*smoothstep(0.,1.,g*1.5-.5*aSkin.w);p.x+=.006*sin(uTime*1.7+p.y*9.)*(1.08-p.y)*3.;}
  for(int i=0;i<3;i++)if(i<cuts)vIn[i]=whether(row,i,b,aTwo.x,p);if(piece>0&&vIn[piece-1]<.5)return false;
  part(aTwo.x,row,p,n,q,m);opened(row,piece,p,ofArm(aTwo.x),q,m);if(aTwo.z>0.){vec3 q2,m2;SECOND(aTwo.y)part(aTwo.y,row,p3,n3,q2,m2);opened(row,piece,p,ofArm(aTwo.y),q2,m2);q=mix(q,q2,aTwo.z);m=mix(m,m2,aTwo.z);}
  #else
  part(aTwo.x,row,p,n,q,m);if(aTwo.z>0.){vec3 q2,m2;SECOND(aTwo.y)part(aTwo.y,row,p3,n3,q2,m2);q=mix(q,q2,aTwo.z);m=mix(m,m2,aTwo.z);}
  #endif
  #ifndef PLAIN
  if(p.y<.97&&(b>49.5&&b<51.5||skirt||b>87.5&&b<88.5||b<.5&&(gown||bits(aFit.x,1.,1.)>.5))){vec3 q2,m2;part(0.,row,p,n,q2,m2);q=mix(q2,q,mix(gown?.62:.8,1.,bits(aFit.x,18.,3.)/7.));} // a step does not take the whole of a gown or an apron with it
  float sat=gown&&skirt&&p.y<.97?bits(aFit.x,18.,3.)/7.*smoothstep(.97,.62,p.y)*(1.-smoothstep(0.,.075,abs(p.x)))*smoothstep(.05,-.05,p.z)*smoothstep(.36,.52,p.y):0.;
  if(sat>0.){vec3 l,r,m2;part(1.,row,p,n,l,m2);part(2.,row,p,n,r,m2);q=mix(q,.5*(l+r),sat);} // and between two knees it is stretched, not hung down
  #endif
  #ifdef GORE
  vL=mash?p0:p;
  #else
  vL=p;
  #endif
  q*=aAt.w;float y=aHow.x,cy=cos(y),sy=sin(y);P=vec3(cy*q.x+sy*q.z,q.y,-sy*q.x+cy*q.z)+aAt.xyz+uFrom;N=vec3(cy*m.x+sy*m.z,m.y,-sy*m.x+cy*m.z);return true;
}
#else
bool pose(out vec3 P,out vec3 N){
  vec3 p=position,n=normal;float b=aSkin.x,w=aHow.z,ph=aHow.y,W=min(aDo.x,1.),D=max(0.,aDo.x-1.),S=aDo.y,wear=floor((aDo.z+1.)/16.),g=aDo.z-wear*16.; // D: down on the ground
  if(b>9.5&&b<19.5&&abs(b-10.-g)>.5)return false;if(b>19.5){float bit=b-20.;if(mod(floor(wear/exp2(bit)),2.)<.5)return false;b=bit>.5&&bit<1.5?0.:9.;}W*=1.-D;
  float side=mod(b,2.)>.5?-1.:1.,s=sin(ph)*side,c=cos(ph)*side; // odd bones are on the left
  float beat=uTime*2.6+aDo.w*40.,up=.5+.5*sin(beat);up=up*up*(3.-2.*up);float idle=sin(uTime*1.3+aDo.w*30.)*(1.-min(w,1.));
  if(b>.5&&b<4.5){float th=.46*w*s+1.45*S-.10*W*side,kn=.10*w+.95*min(w,1.3)*max(0.,c)+1.50*S+.18*W;if(b>2.5)rot(p,n,vec2(.47,0.),-kn);rot(p,n,vec2(.92,0.),th);}
  else{
    if(b>4.5&&b<8.5||b>9.5&&b<11.5||b>13.5&&b<14.5){bool right=b>9.5||side>0.;float s1=b>9.5?sin(ph):s;float ua=-.42*w*s1+.05*idle,fa=.22+.45*w*max(0.,-s1)+.2*max(0.,w-1.);
      if(right&&g>.5&&g<1.5){ua=ua*.4+.09;fa=.9;}
      if(right&&g>3.5){ua=ua*.5+.2;fa=.75;}ua=mix(ua,mix(.55,2.35,up),right||g<3.5?W:W*.3);fa=mix(fa,mix(.25,.9,up),W);ua=mix(ua,.55+.1*idle,S);fa=mix(fa,1.1,S);
      if(b>6.5)rot(p,n,vec2(1.13,0.),fa);rot(p,n,vec2(1.40,0.),ua);if(W>0.&&g<3.5)p.x*=1.-.55*W*step(6.5,b)*step(abs(p.x),.4)*step(b,9.);}
    if(b>8.5&&b<9.5){float a=aWho.w,cc=cos(a),ss=sin(a);p.xz=vec2(cc*p.x+ss*p.z,-ss*p.x+cc*p.z);n.xz=vec2(cc*n.x+ss*n.z,-ss*n.x+cc*n.z);if(abs(aWho.z-1.)>.5&&aSkin.y>4.5&&aSkin.y<5.5)p=mix(p,vec3(0.,1.62,.01),.12);}
    float le=aHow.w+.05*w+.10*max(0.,w-1.)+W*mix(.62,.12,up)+.18*S;rot(p,n,vec2(.92,0.),-le);
  }
  if(aWho.z>3.5&&aWho.z<4.5){if(b<.5&&aSkin.y<.5&&position.y<.99){float k=(.99-position.y)/.43*(1.-S)*(1.-D);p.y-=.50*k;p.xz*=1.+.30*k;p.z+=.055*w*sin(ph)*k;}if(aSkin.y>4.5&&aSkin.y<5.5)p=(p-vec3(0.,1.62,.02))*vec3(1.22,1.13,1.24)+vec3(0.,1.62,-.012);} // a robe to the ground, and a deep hood
  p.y+=.022*w*abs(cos(ph))-.02*w-.50*S;if(D>0.){float a=1.45*D,c=cos(a),s=sin(a);p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z);p.y+=.12*D;n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);}p*=aAt.w;float q=aHow.x,cy=cos(q),sy=sin(q);P=vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z)+aAt.xyz+uFrom;N=vec3(cy*n.x+sy*n.z,n.y,-sy*n.x+cy*n.z);vL=p;return true;
}
#endif
`;
// The sign of each faith (rites.js TO, in that order), as sworn brothers have it on their shields and cloaks (livery.js). p: -1 to 1 up and across; below 0: on it.
const CREST = `float bar(vec2 p,vec2 a,vec2 b,float w){vec2 q=p-a,v=b-a;return length(q-v*clamp(dot(q,v)/dot(v,v),0.,1.))-w;}
float crest(vec2 p,float k){
  float r=length(p),a=atan(p.x,p.y);vec2 m=vec2(abs(p.x),p.y);
  if(k<.5)return max(r-.80,.64-length(p-vec2(.36,.16))); // moon
  if(k<1.5)return min(r-.40,max(.52-r,r-.52-.40*pow(abs(cos(a*4.)),5.))); // sun
  if(k<2.5){float w=.10*sin(p.x*7.);return max(min(min(abs(p.y-.48+w),abs(p.y+w)),abs(p.y+.48+w))-.11,abs(p.x)-.85);} // lake
  if(k<3.5)return max(abs(fract(r/.42-a/6.2832)-.5)*.42-.11,r-.85); // wind
  if(k<4.5)return min(min(min(length(m-vec2(0.,.52))-.34,length(m-vec2(.36,.12))-.30),max(m.x-.10,abs(p.y+.30)-.52)),bar(m,vec2(.06,-.72),vec2(.34,-.86),.07)); // tree
  if(k<5.5)return min(max(abs(m.x-.44)-.15,abs(p.y+.18)-.60),max(m.x-.78,abs(p.y-.60)-.15)); // stone
  if(k<6.5){float w=p.y+.25;vec2 q=vec2(p.x+.10*sin(p.y*5.),p.y);float o=max(length(vec2(q.x,min(w,0.)))-.52*(1.-smoothstep(-.1,1.12,w)),-9.);return max(o,.17*(1.-smoothstep(-.3,.45,w))-length(vec2(q.x,min(w+.25,0.)))-.02);} // fire
  if(k<7.5)return min(abs(r-.66)-.13,max(min(abs(p.x),abs(p.y))-.11,r-.66)); // earth
  if(k<8.5){float o=min(max(m.x*.9+max(-.1-p.y,0.)*.62-.52,max(p.y-.36,-p.y-.82)),max(abs(m.x-.38)+(p.y-.3)*.42-.21,max(.3-p.y,p.y-.86)));return max(o,-bar(m,vec2(.14,.02),vec2(.30,.12),.055));} // wolf
  if(k<9.5){float o=bar(m,vec2(.05,-.15),vec2(.30,.30),.075);o=min(o,bar(m,vec2(.30,.30),vec2(.62,.50),.07));o=min(o,bar(m,vec2(.62,.50),vec2(.60,.86),.06));o=min(o,bar(m,vec2(.30,.30),vec2(.24,.80),.06));o=min(o,bar(m,vec2(.62,.50),vec2(.88,.62),.055));return min(o,max(m.x*1.5+max(-.15-p.y,0.)*.55-.34,abs(p.y+.47)-.37));} // stag
  if(k<10.5){float o=length((p+vec2(0.,.30))*vec2(.82,1.05))-.42;o=min(o,length(m-vec2(.20,.48))-.17);return min(o,length(m-vec2(.58,.22))-.16);} // bear
  if(k<11.5){float o=length((p+vec2(0.,.05))*vec2(1.9,.9))-.34;o=min(o,length(p-vec2(.06,.40))-.17);o=min(o,bar(p,vec2(.12,.42),vec2(.36,.34),.05));o=min(o,max(abs(p.y-.12-.50*m.x+.55*m.x*m.x)-.24+.13*m.x-.05*step(.5,fract(m.x*5.))*step(p.y,.2),m.x-.94));return min(o,max(m.x-.20+.14*p.y,abs(p.y+.55)-.27));} // raven
  return max(min(length(p-vec2(0.,.18))-.58,max(m.x-.33,abs(p.y+.52)-.28)),-min(min(length(m-vec2(.25,.12))-.16,length(vec2(m.x*1.6,p.y+.17))-.10),max(abs(m.x-.11)-.035,abs(p.y+.64)-.16))); // the dead
}
`;
// What sworn brothers have on: mail under a coat of one cloth, and over it the cloak; the sign on the chest, on the back and on the shield. Says how much it shines.
const SWORN = `float sworn(inout vec3 alb,float id,vec3 folk,float d,vec2 uv,vec4 n1){
  float k=floor(sqrt(vRich.r)*255.+.5),part=vPart.x,near=1.-smoothstep(5.,16.,d),y=vL.y,x=vL.x,lum=dot(folk,vec3(.33)),e=.02+d*.0022;bool white=bits(vRich.w,21.,3.)>5.5;
  bool arm=part>4.5&&part<8.5,body=part<.5;
  vec3 cloth=(white?vec3(.66,.64,.585):vec3(.085,.062,.046))*(.86+.28*n1.x),ink=white?folk*(lum>.16?.16/lum:1.)*1.15:vec3(.56,.52,.43);
  if(part>38.5&&part<39.5){vec2 q=vec2(uv.x*2.-1.,(${((TALL.low - TALL.up) / 2 + 1.2).toFixed(3)}-uv.y)/${TALL.wide.toFixed(3)});if(id>5.5&&id<6.5&&abs(vL.y-${BOARD.at[1].toFixed(3)})<.07&&abs(q.y)<.2)q.x=(vL.y-${BOARD.at[1].toFixed(3)})/${TALL.wide.toFixed(3)};else if(id<3.5||id>4.5)return .5;float s=crest(q/.80,k);alb=mix(cloth*(.93+.10*n1.y),ink,1.-smoothstep(-e,e,s));alb*=1.-.45*smoothstep(.66,.80,n1.x);return 0.;}
  if(part>51.5&&part<52.5){if(id<10.5||id>11.5)return .8;alb=cloth;if(gl_FrontFacing){alb*=.7;return 0.;}float s=vL.z>.03?crest(vec2(x,y-1.02)/.24,k)*.24:crest(vec2(x+.17,y-1.27)/.065,k)*.065;alb=mix(alb,ink,1.-smoothstep(-.004-d*.0004,.004+d*.0004,s));return 0.;}
  bool mail=arm&&id<.5||part>53.5&&part<54.5||id>.5&&id<1.5&&part>.5&&part<4.5;
  #ifdef PLAIN
  if(body&&id<.5&&vL.z>.02&&y>.36){alb=mix(cloth,ink,1.-smoothstep(-.02,.02,crest(vec2(x,y-1.02)/.24,k)*.24));return 0.;}
  mail=mail||id>4.5&&id<5.5;
  #endif
  if(mail&&!arm&&part<4.5&&y>.5){alb=cloth*.6;return 0.;}
  if(mail){vec2 q=vec2(part>50.?atan(x,-vL.z)*.11:atan(vL.z,abs(x)-(arm?.225:.09))*.06,y)/.0115;q.x+=.5*mod(floor(q.y),2.);float o=abs(length(fract(q)-.5)-.33);alb=vec3(.125,.13,.14)*(.75+.5*n1.x)*mix(1.,.35+1.5*smoothstep(.17,.04,o),near);return .55;}
  if(body&&id<.5){alb=cloth;if(vL.z<0.)alb=mix(alb,ink,1.-smoothstep(-.003-d*.0005,.003+d*.0005,crest(vec2(x,y-1.235)/.115,k)*.115));
    alb=mix(alb,vec3(.10,.055,.03),step(abs(y-1.0),.019));alb*=1.-.4*near*step(y,.96)*step(vL.z,0.)*step(abs(x),.006);if(y>1.445)alb=vec3(.125,.13,.14)*(.75+.5*n1.x);}
  return 0.;
}
`;
export const crowdV =
  POSE +
  /* glsl */ `
#if defined(MOVES)&&!defined(PLAIN)
#define HOOD (aSkin.x>40.5&&aSkin.x<41.5?1.:0.) // that hair is a hood, for those who wear one
#else
#define HOOD 1.
#endif
#ifdef RUFFLED
flat varying vec4 vPull;flat varying vec2 vSteps;
// How one part is turned against another: half the sine of it, round each axis; x above 0 swings what hangs forward
vec3 against(vec4 a,int part,int row){vec4 b=texelFetch(tPose,ivec2(part*2,row),0);return (a.w*b.xyz-b.w*a.xyz-cross(a.xyz,b.xyz))*(dot(a,b)<0.?-1.:1.);}
void pulled(){
  float b=aSkin.x;int row=int(aRow+.5);bool limb=b>.5&&b<8.5;vPull=vec4(0.);vSteps=vec2(aHow.z+aDo.w*31.+(limb?mod(b,2.)*.5:.25),aDo.w);
  if(limb){int k=int(b+.5),up=k>6?k-2:k<3||k>4?k:k-2;vec4 u=texelFetch(tPose,ivec2(up*2,row),0);vPull=vec4(length(against(u,up+2,row)),length(against(texelFetch(tPose,ivec2(up>4?20:0,row),0),up,row)),0.,0.);}
  else if(b<9.5||b>49.5){vec4 h=texelFetch(tPose,ivec2(0,row),0),c=texelFetch(tPose,ivec2(20,row),0);vPull=vec4(against(h,1,row).x,against(h,2,row).x,length(against(c,5,row)),length(against(c,6,row)));}
}
#endif
flat varying vec4 vOne,vTwo,vRich,vFlesh;flat varying vec3 vLocks;flat varying vec2 vPart;${HUED}vec3 dyed(float v){vec3 c=vec3(floor(v/65536.),mod(floor(v/256.),256.),mod(v,256.))/255.;return c*c;}
void main(){vec3 P,N;if(!pose(P,N)){gl_Position=vec4(0.,0.,2.,1.);return;}
  #ifdef GORE
  vGore=texelFetch(tGore,ivec2(3,int(aRow+.5)),0).w>.5?aRow:-1.;
  #endif
  #ifdef RUFFLED
  if(dot(P,P)<1600.)pulled();else vPull=vec4(0.),vSteps=vec2(0.);
  #endif
  vP=P;vN=N;vOne=vec4(dyed(aFit.y),aFit.w);vTwo=vec4(dyed(aFit.z),aFit.x);vPart=vec2(aSkin.x,bits(aLook.x,6.,4.)/15.+(aLook.y>0.&&aLook.y<4.||mod(aLook.y,4.)>.5?2.:0.));vRich=vec4(dyed(aLook.z),aLook.w);vF=vec4(aSkin.zw,fract(aWho.y),aDo.w);hued(aWho.y,vFlesh,vLocks);float w=floor((aDo.z+1.)/16.);vM=vec4(aSkin.y,aWho.x,aWho.z,HOOD+2.*mod(floor(w/32.),8.)+16.*mod(floor(w/16384.),16.));gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`;
export const crowdF = /* glsl */ `
${FRAG}
${LIT}
${HAND}
varying vec3 vP,vN,vL;varying vec4 vF;flat varying vec4 vM;uniform vec3 uFolk[FOLKS];
flat varying vec4 vOne,vTwo,vRich,vFlesh;flat varying vec3 vLocks;flat varying vec2 vPart; // vFlesh: skin, and blue eyes; vLocks: hair
${BITS}${HATTED}
vec3 metal(){float m=bits(vRich.w,3.,2.);return m<.5?vec3(.62,.39,.075):m<1.5?vec3(.47,.47,.49):vec3(.42,.21,.085);}
// What is woven or sewn into the cloth of those who can pay for it: 1 where there is thread. q: round the body and up it, in metres.
float woven(vec2 q,float k){
  vec2 c=q/.105;c.x+=.5*mod(floor(c.y),2.);vec2 f=fract(c)-.5;float r=length(f),a=atan(f.y,f.x);
  if(k<1.5){vec2 d=abs(fract(q/.075+vec2(0.,0.))-.5);float e=d.x+d.y;return max(step(abs(e-.5),.045),step(e,.13));}
  if(k<2.5)return max(step(r,.13),step(.2,r)*step(r,.2+.17*step(.45,fract(a*1.9099))));
  if(k<3.5){vec2 g=vec2(abs(f.x),f.y+.1);float s=length(vec2(f.x,(f.y-.08)*.62))-.12;s=min(s,length(vec2(g.x-.17,(g.y)*.8-g.x*.5+.08))-.085);return step(min(s,max(abs(f.x)-.022,abs(f.y+.15)-.2)),0.);}
  if(k<4.5){vec2 g=vec2(q.x,q.y)/.06;g.x+=.5*mod(floor(g.y),2.);vec2 h=vec2(fract(g.x)-.5,fract(g.y));return step(abs(length(vec2(h.x,h.y-1.))-.62),.075);}
  if(k<5.5)return step(abs(fract(q.y/.062+.16*sin(q.x*62.))-.5),.11);
  if(k<6.5)return step(abs(fract(q.x/.05)-.5),.15);
  return step(r,.30*(.45+.55*pow(abs(cos(a*2.5)),1.6)));
}

#ifdef PLAIN
#define NEARBY 0.
#else
#define NEARBY 1.-smoothstep(12.,34.,d)
#endif
// Cloth somebody has spun, dyed, cut and mended themselves. near: how much of the small work can still be seen.
vec3 clothes(vec3 alb,float id,vec3 folk,vec3 skin,float hood,float near,vec4 n1,vec4 n2){
  float how=vOne.w,kit=vTwo.w,me=vF.w,y=vL.y,x=vL.x,worn=bits(how,0.,4.)/15.,hem=bits(how,13.,2.),mine=fract(me*7.13),a=atan(x,-vL.z);
  folk=mix(vec3(dot(folk,vec3(.33))),folk,.78)*.92;
  vec3 one=mix(vOne.rgb,folk,bits(how,17.,2.)*.24),two=bits(kit,13.,1.)>.5?folk*1.05:vTwo.rgb;
  bool gown=mod(kit,2.)>.5,arm=vPart.x>4.5&&vPart.x<8.5,trunk=vPart.x<.5||vPart.x>49.5&&vPart.x<50.5,suit=bits(vRich.w,14.,2.)>.5;
  if(suit&&id<.5&&vPart.x<.5){ // a waistcoat with its buttons, and the shirt above it
    #ifdef PLAIN
    return vL.z<0.&&y>1.&&abs(x)<.055?(y>1.36?vec3(.45,.42,.36):two):one;
    #endif
    float v=abs(x)-(y-1.335)*.55,o=length(vec2(x,(fract(y*19.)-.5)/19.));alb=two*(1.+near*.10*(step(.5,fract(x*60.+y*60.))-.5));alb*=1.-.5*near*step(abs(x-.014),.0025);
    if(y<1.345)alb=mix(alb,bits(how,0.,4.)>7.?vec3(.16,.11,.07):metal(),near*step(o,.0085));
    alb*=1.-.45*near*(1.-smoothstep(.002,.008,abs(v-.004)));if(v<0.&&vL.z<0.)alb=vec3(.47,.44,.38);return alb*(1.+worn*.5*(n1.y-.5));}
  if(suit&&id>.5&&id<1.5)return one*.85;
  if(id<.5){
    vec2 q=arm?vec2(atan(vL.z,abs(x)-.225)*.055,y):vec2(a*.17,y);float s=bits(how,7.,2.),bare=0.;alb=one;
    if(s>.5&&s<1.5)alb=mix(one,two,mix(.15,.5*smoothstep(.62,.70,fract(q.x*(12.+16.*mine)+.03*n1.x)),near));
    else if(s>1.5&&s<2.5){vec2 k=smoothstep(.46,.54,fract(q*(9.+9.*mine)));alb=mix(one,two,mix(.28,.28*(k.x+k.y),near));}
    else if(s>2.5)alb=mix(one,two,mix(.22,.44*smoothstep(.3,.7,texture2D(tN,q*vec2(17.,60.)+me).x),near));
    if(suit)alb=s>.5&&s<1.5?mix(one,one*1.7+.012,near*.7*step(.88,fract(q.x*38.))):s>1.5&&s<2.5?mix(one,one*1.35,mix(.2,.25*(step(.88,fract(q.x*24.))+step(.88,fract(q.y*24.))),near)):one; // a stripe no wider than a thread
    float mo=bits(vRich.w,0.,3.),th=bits(vRich.w,5.,3.)/7.;
    if(mo>.5){float w=mix(.22,woven(q+me*.05,mo),near);alb=mix(alb,th>.45?metal()*.85:vRich.rgb,w*(.3+.45*th));}
    s=bits(how,11.,2.);
    if(arm){if(s>.5&&s<1.5)alb=mix(alb,two,step(y,1.17+.01*n1.x));else if(s>2.5&&x*(me-.5)>0.)alb=mix(two,one,.25);else if(s>1.5&&s<2.5){bare=step(y,1.115);alb=mix(alb*mix(1.,.6,step(y,1.13)),skin,bare);}}
    float e=arm?.922:gown?.11:.95-.39*(.62+.115*bits(how,4.,3.)),k=y-e;
    if((arm?bare<.5&&s<1.5:trunk&&y<.93&&(vPart.x>49.5)==gown)){
      if(hem>.5&&hem<1.5)alb=mix(alb,two,step(k,arm?.022:.04));
      else if(hem>2.5){float w=arm?.03:.06,z=abs(fract(q.x*(arm?60.:26.))-.5);alb=mix(alb,mix(two,vec3(.42,.34,.17),near*step(abs(abs(k/w-.5)-z*.7),.12)),step(k,w));}
      else if(hem>1.5)alb*=mix(1.,.45,step(k,.05*n2.x+.05*n1.y));
      if(th>.25){float w=arm?.045:.075;alb=mix(alb,mix(vRich.rgb,metal(),max(step(abs(k-w),.006),step(abs(k-.006),.006))),step(k,w+.006));}}
    if(trunk){
      if(vL.z<0.&&y>1.06&&near>0.){ // how it is shut
        s=bits(how,9.,2.);float ax=abs(x);
        if(s<.5)alb*=1.-.6*near*step(ax,.0035)*step(1.33,y);
        else if(s<1.5){alb*=1.-.55*near*step(ax,.012)*step(1.30,y);alb=mix(alb,vec3(.40,.33,.22),near*step(1.30,y)*step(abs(ax-.024*abs(fract(y*17.)*2.-1.)),.0035));}
        else if(s<2.5){alb*=1.-.5*near*step(abs(x-.012),.003);alb=mix(alb,mix(vec3(.45,.40,.30),vec3(.12,.075,.04),step(.5,mine)),near*step(length(vec2(x,(fract(y*13.)-.5)/13.)),.0095));}
        else{float g=x*(mine>.5?1.:-1.)-(y-1.2)*.42;alb=mix(alb,two,step(abs(g),.011));alb*=1.-.4*near*step(abs(g-.013),.003);}
      }
      alb=mix(alb,two,step(.5,hem)*step(1.462,y));
      float n=near>0.?bits(how,15.,2.):0.;for(int i=0;i<3;i++){ // mended with what there was
        if(float(i)>=n)break;vec4 h=fract(me*vec4(37.7,91.3,53.9,17.1)+float(i)*vec4(.37,.61,.83,.29));vec2 c=vec2((h.x-.5)*.95,mix(gown?.3:.66,1.36,h.y)),r=vec2(.026,.030)+.026*h.zw,v=q-c;float t=(h.z-.5)*.6;v=vec2(v.x+t*v.y,v.y-t*v.x);v+=(n1.xy-.5)*.012;float o=max(abs(v.x)-r.x,abs(v.y)-r.y);
        if(o<.006){vec3 p=h.w<.4?two:h.w<.7?vec3(.20,.155,.10):mix(one,vec3(.33,.29,.22),.55);alb=mix(alb,p*(.85+.3*n2.y),step(o,0.));alb=mix(alb,vec3(.42,.36,.25),near*step(abs(o+.005),.002)*step(.45,fract((v.x+v.y)*48.)));alb*=1.-.35*near*step(0.,o);}}
      alb*=1.-.3*near*step(abs(abs(a)-1.57+.03*(n1.x-.5)),.016); // the seams down the sides
    }else if(arm&&near>0.&&bits(how,15.,2.)>1.5&&bare<.5&&x*(mine-.5)>0.){float o=length(vec2(q.x-.03,(y-1.11)*.8))-.042;alb=mix(alb,mix(two,vec3(.17,.12,.08),.5),step(o,0.));alb=mix(alb,vec3(.42,.36,.25),near*step(abs(o+.005),.0018)*step(.45,fract(y*55.+q.x*30.)));}
    if(bare<.5){alb=mix(alb,vec3(dot(alb,vec3(.33)))*1.1,.22*worn);alb*=1.+worn*.7*(n1.y-.5);}
    if(bits(kit,14.,1.)>.5&&(arm||y>.955+.012*n1.x)){alb=skin*(.9+.25*n1.x); // stripped to the waist
      if(!arm&&vL.z<0.)alb*=1.-.24*smoothstep(.014,.0,abs(x))*step(1.03,y)-.24*smoothstep(.016,.0,abs(y-1.27+2.*x*x))-.12*smoothstep(.010,.0,abs(fract(y*11.)-.5)*.09)*step(y,1.2)*step(abs(x),.06);
      else if(!arm)alb*=1.-.25*smoothstep(.016,.0,abs(x))-.14*smoothstep(.02,.0,abs(abs(x)-.075-.06*(y-1.2)))*step(1.2,y);}
    #ifdef PLAIN
    if(bits(kit,2.,1.)>.5)alb=mix(alb,two,step(.02,vL.z)*step(.36,y)); // a cloak
    #endif
  }else if(id<1.5){alb=mix(alb,two*.55,.3+.4*mine);
    #ifdef PLAIN
    if(bits(kit,2.,1.)>.5)alb=mix(alb,two,step(.02,vL.z)*step(.36,y));
    #endif
  }
  else if(id>2.5&&id<3.5){
    if(vPart.x<.5&&bits(vRich.w,14.,6.)>.5)alb=suit?two*.8:one*.8;else if(vPart.x<.5){alb*=.7+1.3*mine;if(bits(kit,11.,1.)>.5)alb=vec3(.30,.235,.135)*(.55+.6*step(.4,fract(a*22.+y*60.)));}
    else if(vPart.x<4.5){alb*=.75+1.1*fract(me*23.7);if(bits(kit,12.,1.)>.5&&y>.11)alb=mix(vec3(.27,.23,.17),two,.35)*(.55+.55*smoothstep(.0,.22,fract(y*15.+a*.16)));}
  }else if(id>4.5&&id<5.5){if(hood>.5)alb=two*.85;
    #ifdef PLAIN
    if(bits(kit,6.,1.)>.5)alb=vec3(.40,.31,.15);else if(bits(kit,4.,1.)>.5)alb=vec3(.31,.28,.21);else if(bits(kit,5.,1.)>.5||bits(kit,7.,1.)>.5)alb=two;
    alb=hatted(alb,vRich.w,two,mine);
    if(vPart.y>1.5&&y>1.70)alb=metal();
    #endif
  }
  else if(id>10.5&&id<11.5&&vPart.x>95.5){alb=two;float ax=abs(x);
    if(vPart.x>96.5){if(vL.z<0.){ // laced up the front over a strip of linen, and a seam to each side
        alb=mix(alb,vec3(.50,.46,.37),step(ax,.022+.03*smoothstep(1.02,1.36,y)));float w=.022+.03*smoothstep(1.02,1.36,y);alb*=1.-.45*near*step(abs(ax-w),.004);
        alb=mix(alb,one*.6,near*step(ax,w)*step(abs(ax-w*abs(fract(y*19.)*2.-1.)),.0042));alb*=1.-.25*near*step(abs(ax-.10-.05*(y-1.)),.003);}
      alb=mix(alb,metal(),step(abs(y-1.362),.007));}
    else{float w=step(.5,fract(a*9.));alb*=.9+.1*w;alb=mix(alb,metal(),step(abs(y-.13),.008)+step(abs(y-.165),.003));}}
  else if(id>10.5&&id<11.5){alb=two*(vPart.x>51.5&&vPart.x<52.5?.82:1.);float k=vPart.x<52.5?y-.36:vPart.x<53.5?y-1.235:vPart.x<55.5?y-1.36:9.;if(hem>.5&&hem<1.5||hem>2.5)alb=mix(alb,one,step(k,.035)+step(abs(k-.055),.006));if(vPart.x>52.5&&vPart.x<55.5&&mine>.7)alb=mix(alb,one,.7*near*step(length(fract(vec2(a*2.6,y*24.))-.5),.2));alb*=1.+worn*.6*(n1.y-.5);}
  else if(id>11.5&&id<12.5)alb=mix(vec3(.33,.245,.11)*(.6+.55*fract(length(vL.xz)*70.+y*40.))*(.8+.4*n2.x),two,step(abs(y-1.768),.012));
  else if(id>12.5&&id<13.5)alb=vec3(.33,.295,.225)*mix(1.,.72,worn);
  else if(id>13.5&&id<14.5){alb=bits(kit,10.,1.)>.5?mix(vec3(.15,.085,.045),vec3(.24,.145,.075),mine):mix(vec3(.31,.27,.20),two,.55*step(.55,mine));alb*=1.-(.25+.45*worn)*smoothstep(.45,.75,n1.x*.6+n1.y*.4+.1*smoothstep(1.2,.6,y));}
  return alb;
}
${CREST}${SWORN}${goreF}
#ifdef RUFFLED
flat varying vec4 vPull;flat varying vec2 vSteps; // ruffle.js: what pulls at the cloth; how many steps they have taken, their own number
${RUFFLE}
// n: which way it faces; comes back turned as the folds turn it, and how much light gets in there. bare: 1 where there is skin and no cloth
float ruffled(float id,float b,float bare,inout vec3 n){
  vec3 px=dFdx(vP),py=dFdy(vP);float much=ruffleSeen(px,py)*(1.-bare);vec2 h=vec2(0.);
  if(b>53.5&&b<85.5||b>8.5&&b<49.5||b>86.5&&b<87.5||b>88.5&&b<95.5||b>97.5||!(id<1.5||id>10.5&&id<11.5||id>12.5&&id<14.5||id>16.5&&id<17.5))much=0.;
  if(much>0.)h=ruffleAt(vL,b,vSteps.x,vPull,vSteps.y);
  return ruffleTurns(n,h,px,py,much);
}
#endif
void main(){
  #ifdef CLEFT
  gl_FragDepth=gl_FragCoord.z;int row0=int(vGore+.5),piece=int(fract(max(vGore,0.))*10.+.5),cuts=vGore<-.5?0:int(texelFetch(tGore,ivec2(4,row0),0).x+.5);float near=9.;
  if(cuts>0&&vPart.x>-.5){if(!here(row0,piece,cuts,vL,near))discard;
    if(!gl_FrontFacing){vec3 at,al,m;float gl;if(gapes(row0,piece,cuts,vP,at,al,m,gl)){
      vec3 c=lit(al,m,m,at,0.),V=-normalize(at);
      #ifndef DEEP
      vec3 h=normalize(uLight+V);c+=uLightCol*pow(sat(dot(m,h)),40.)*gl*.045*softSand(at.xz,at.y+uCam.y)+min(skyAt(reflect(-V,m)),vec3(1.5))*gl*.02;
      #endif
      vec4 w=projectionMatrix*viewMatrix*vec4(at,1.);gl_FragDepth=clamp(w.z/w.w*.5+.5,0.,1.);gl_FragColor=vec4(film(air(c,at)),1.);return;}}}
  #endif
  float d=length(vP),id=vM.x,tone=vF.z;vec3 V=-vP/d,n=normalize(vN);if(dot(n,V)<0.)n=-n;vec4 n1=texture2D(tN,vF.xy*1.4+vF.w*7.),n2=texture2D(tN,vF.xy*6.+vF.w);
  vec3 folk=uFolk[int(vM.y+.5)],alb=id<.5?mix(folk,vec3(.30,.25,.18),.15+.35*fract(tone*7.3)):id<1.5?mix(vec3(.12,.095,.07),vec3(.26,.21,.15),fract(tone*3.7)):id<2.5?vFlesh.rgb:id<3.5?vec3(.085,.058,.042):id<4.5?mix(vec3(.22,.165,.10),vec3(.30,.24,.15),n1.x):vM.z>.5&&vM.z<4.5&&mod(vM.w,2.)>.5?folk*.8:mix(vLocks,vec3(.235,.228,.215),fract(vPart.y*.5)*2.);
  if(id>6.5&&id<9.5)alb=id<7.5?vec3(.42,.39,.34):id<8.5?mix(vec3(.05,.032,.02),vec3(.09,.12,.13),vFlesh.w):mix(vFlesh.rgb,vec3(.21,.06,.05),.5);
  if(id>7.5&&id<8.5&&vL.y<1.63)alb=vec3(.022,.009,.008); // inside the mouth
  float kind=vM.z,glint=0.;
  if(id>10.5&&id<11.5)alb=vOne.w>0.?vTwo.rgb:folk*.8;if(id>11.5&&id<13.5)alb=vec3(.33,.27,.17)*(.8+.4*n2.x);
  if(id>14.5){ // finery.js: metal, white fur, the court's own cloth, stones
    if(id<15.5)alb=metal();
    else if(id<16.5){vec2 q=vec2(atan(vL.x,vL.z)*4.6,vL.y*13.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-.5;alb=vec3(.60,.57,.50)*(.8+.35*n2.x);alb=mix(alb,vec3(.03),step(abs(f.x)*1.6+abs(f.y)*.5,.13)*step(f.y,.24));}
    else if(id<17.5)alb=vRich.rgb*(.86+.28*n1.x);
    else if(id>22.5)alb=mix(vec3(.155,.092,.05),vec3(.075,.046,.028),fract(tone*9.1))*(.55+.9*n1.x)*(.9+.2*n2.y); // tanned hide (bags.js)
    else if(id>21.5){ // withies going in and out of the upright ones
      vec2 q=vec2(atan(vL.x,vL.z-.24)*4.5,vL.y*46.);float r=floor(q.y),f=abs(sin((q.x+.5*mod(r,2.))*3.1416)),g=sin(fract(q.y)*3.1416);alb=mix(vec3(.25,.165,.08),vec3(.34,.25,.13),fract(r*.618+tone*7.))*mix(.62,.30+.45*f+.35*g,NEARBY);}
    else if(id>20.5){ // horsehair: rolls of it above each other, every hair of them going round
      float r=vL.y*34.+.9*sin(atan(vL.x,vL.z)*5.)+n1.x*.8,c=abs(fract(r)-.5)*2.;alb=vec3(.60,.585,.54)*(1.-.48*smoothstep(.45,1.,c)*(NEARBY)-.16*step(.5,fract(atan(vL.x,vL.z)*26.+r*.7))*(NEARBY));}
    else if(id>19.5)alb=hatted(vec3(.026,.024,.024),vRich.w,vTwo.rgb,fract(vF.w*7.13));
    else if(id>18.5)alb=vec3(.30,.07,.015);
    else alb=mix(vec3(.45,.02,.03),vec3(.03,.10,.42),step(.5,fract(tone*17.3+bits(vRich.w,0.,3.)*.31)));}if(id>5.5&&id<6.5)alb=vec3(.16,.155,.15);if((vPart.x>38.5&&vPart.x<39.5||vPart.x>22.5&&vPart.x<23.5)&&id>3.5&&id<4.5)alb=mix(alb,folk*(.75+.5*n1.x),.8);
  if(id>9.5&&id<10.5){float stag=mod(floor(vM.w/2.),2.),crow=mod(floor(vM.w/4.),2.),dark=mod(floor(vM.w/8.),2.),clump=texture2D(tN,vec2(vL.x*1.7+vL.z*1.3,vL.y*1.1)+tone*3.).x,hair=mix(texture2D(tN,vec2((vL.x+vL.z)*13.,vL.y*3.4)+tone).x,texture2D(tN,vec2((vL.x-vL.z)*31.,vL.y*8.)+tone).y,.45);hair=clamp(.5+(hair-.5)*.75+(clump-.5)*.8,0.,1.); // an animal's hide: lighter towards the edge, hair lying downwards
    alb=mix(vec3(.105,.10,.095),vec3(.27,.255,.235),fract(tone*4.3)*.6+.4*hair);alb=mix(alb,vec3(.21,.125,.06)*(.7+.6*hair),stag);alb=mix(alb,vec3(.07,.045,.03)*(.7+.7*hair),dark);alb=mix(alb,vec3(.014,.015,.02)*(.6+hair),crow);alb*=.35+.7*hair;}
  if(kind>4.5){ // somebody who has lived outside: bare arms or no shirt at all, a jerkin of skins, and paint, each in their own way
    vec3 skin=vFlesh.rgb;float me=vF.w,way=fract(me*77.7),kit=mod(floor(vM.w/16.),2.);bool flesh=id>1.5&&id<2.5,arm=id<.5&&(abs(vL.x)>(vL.y<1.03?.2:.158)&&vL.y<1.47&&vL.y>.7||kit>.5&&vL.y>.985);
    if(id<.5){vec3 cloth=way<.2?vec3(.27,.25,.21):way<.4?vec3(.09,.065,.05):way<.55?vec3(.24,.12,.06):way<.7?vec3(.16,.15,.10):vec3(.19,.135,.085);alb=arm?skin:cloth*(.7+.5*n1.x);if(arm&&kit>.5&&abs(vL.x)<.158&&vL.z<0.)alb*=1.-.22*smoothstep(.012,.0,abs(vL.x))*step(1.05,vL.y)-.2*smoothstep(.014,.0,abs(vL.y-1.27+.5*vL.x*vL.x*4.));}
    if(kind>5.5&&(arm||flesh&&vL.y>.7)){vec3 ink=kind<6.5?vec3(.50,.49,.47):kind<7.5?vec3(.42,.25,.12):kind<8.5?vec3(.30,.03,.02):vec3(.05,.12,.30);float s,f=fract(me*191.3);
      if(vL.y>1.52)s=vL.z>.03?0.:f<.3?smoothstep(.30,.42,n1.y+.25*step(abs(vL.y-1.675),.02)):f<.5?smoothstep(.012,.007,abs(abs(vL.x)-.033))*step(vL.y,1.68):f<.7?step(vL.x,.004*sin(vL.y*90.)):f<.85?step(vL.y,1.635+.006*sin(vL.x*70.)):smoothstep(.016,.011,abs(vL.y-1.69));
      else if(abs(vL.x)<.158)s=way<.3?smoothstep(.009,.005,abs(abs(vL.x*.6+vL.y-1.24-.02*n1.x)-.03))+smoothstep(.009,.005,abs(vL.x*.6+vL.y-1.24-.02*n1.x)):way<.5?smoothstep(.011,.006,abs(abs(vL.x)-.05-.25*max(0.,vL.y-1.25)))*step(1.08,vL.y):way<.68?step(vL.x*sign(me-.5),0.)*smoothstep(.2,.5,n1.y+.25):way<.85?smoothstep(.055,.045,length(vec2(vL.x,vL.y-1.25)))-smoothstep(.04,.03,length(vec2(vL.x,vL.y-1.25))):0.;
      else s=way<.3?smoothstep(.44,.52,fract(vL.y*9.+n1.x*.8)):way<.5?smoothstep(.30,.38,abs(fract((atan(vL.z,abs(vL.x)-.21)*(abs(vL.x)>.158?1.:0.)+(abs(vL.x)>.158?0.:vL.x*22.))*.8)-.5)):way<.68?step(vL.x*sign(me-.5),0.)*smoothstep(.2,.5,n1.y+.25):way<.85?smoothstep(.36,.28,length(fract(vec2(vL.x*14.+vL.z*14.,vL.y*13.))-.5)):0.;
      alb=mix(alb,ink*(.8+.4*n2.x),s*.85);}
    if(mod(floor(vM.w/128.),2.)>.5&&(flesh||arm)){float k=fract(me*53.)-.5,a=vL.y>1.5?abs(vL.x-.03*sign(k)+(vL.y-1.66)*.5)/.0045:abs(vL.x*.8+(vL.y-1.25)*sign(k))/.008;if(vL.z<0.&&(vL.y>1.5&&abs(vL.y-1.655)<.055||vL.y<1.42&&abs(vL.x)<.12))alb=mix(alb,skin*vec3(1.5,1.15,1.1)+vec3(.05,.02,.02),1.-smoothstep(.6,1.4,a));}
  }
  if(vOne.w>0.&&kind<4.5&&(kind<1.5||id>10.5))alb=clothes(alb,id,folk,vFlesh.rgb,step(.5,kind)*mod(vM.w,2.),NEARBY,n1,n2);
  float band=bits(vRich.w,21.,3.); // a strip of cloth by which others know whom they belong to (banded in clothes.js)
  if(band>.5&&band<4.5&&kind<4.5&&id<4.5){bool arm=vPart.x>4.5&&vPart.x<8.5;float e=.004*(n1.x-.5),y=vL.y+e,on=band<1.5?(arm?step(1.185,y)*step(y,1.275):0.):band<2.5?(arm?step(.885,y)*step(y,.985):0.):band<3.5?step(1.690+.10*max(0.,-vL.z),y)*(vPart.x>8.5||id>1.5?1.:0.):step(1.425,y)*step(y,1.535)+(vL.z<0.&&abs(vL.x)<.115?step(1.30+1.05*abs(vL.x),y)*step(y,1.45):0.);
    alb=mix(alb,vRich.rgb*(.56+.34*n1.x)*(.86+.14*sin(y*240.+vL.x*60.)),min(on,1.));}
  if(kind<1.5&&band>4.5)glint=sworn(alb,id,folk,d,vF.xy,n1);
  float torn=mod(floor(vM.w/32.),4.); // three claws have gone across the face, or the chest
  if(torn>.5&&vL.z<.02&&id<2.5){float up=step(1.5,vL.y),on=up>.5?mod(torn,2.):step(1.5,torn);vec2 q=up>.5?vec2(vL.x,vL.y-1.655)/.075:vec2(vL.x,vL.y-1.24)/.17;float c=dot(q,vec2(.78,.62)),l=dot(q,vec2(-.62,.78)),i=clamp(floor(c/.42+.5),-1.,1.),w=.115*(1.-smoothstep(.55,1.05,abs(l+.12*i)))*(.8+.5*n2.y),g=abs(c-i*.42+.05*l*l),cut=on*(1.-smoothstep(w*.6,w,g))*step(.01,w),run=on*(1.-smoothstep(.02,.10,g))*step(l,.2)*smoothstep(.45,.6,n1.x+.2);
    alb=mix(alb,vec3(.20,.008,.006),max(cut,.6*run*step(abs(l),1.1)));alb=mix(alb,vec3(.05,.002,.002),cut*(1.-smoothstep(w*.12,w*.35,g)));}
  if(kind>1.5&&kind<2.5){ // a machine: worn plate, joints of dark iron, a light behind the face
    if(id<.5&&vL.y>.95||id>.5&&id<3.5){alb=mix(vec3(.20,.195,.185),vec3(.26,.13,.065),smoothstep(.35,.75,n1.x+.25*fract(tone*5.)));alb*=.45+.55*smoothstep(.0,.08,abs(fract(vF.y*6.)-.5));glint=.6;}
    if(id>1.5&&id<2.5&&vL.y>1.3){if(vL.z<-.055&&abs(vL.x)<.06&&abs(vL.y-1.665)<.018){gl_FragColor=vec4(film(air(vec3(1.,.55,.15)*.8,vP)),1.);return;}}}
  if(kind>3.5&&kind<4.5&&(id<1.5||id>2.5&&id<3.5&&vL.y>.6||id>4.5&&id<5.5)){alb=folk*(.88+.24*fract(tone*7.3));if(id<.5&&abs(vL.x)<.155&&vL.y>1.&&vL.y<1.45){float s=handSign(vec2(vL.x,vL.y-1.235)/.155);alb=mix(alb,vec3(.55,.50,.36),1.-smoothstep(-.04,.04,s));}} // everybody in the one colour, with the open hand on it
  if(kind>2.5&&kind<3.5){alb=id<.5?mix(vec3(.42,.38,.31),folk,.25):id>1.5&&id<2.5&&vL.y>1.3?vec3(.36,.24,.08):alb;if(id>1.5&&id<2.5)glint=1.;} // the old ones, in pale robes, with faces of gilded metal
  if(id>5.5&&id<6.5)glint=.8;if(id>14.5&&id<15.5||id>17.5&&id<19.5)glint=1.3;if(id>19.5&&id<20.5&&bits(vRich.w,10.,4.)==7.)glint=.35;alb*=(.72+.56*n1.x)*(.88+.24*n2.x);float hem=smoothstep(.6,0.,vL.y);alb=mix(alb,vec3(.13,.10,.065),hem*.45*step(id,3.5));
  #ifdef RUFFLED
  {float arm=step(4.5,vPart.x)*step(vPart.x,8.5),kit=vOne.w>0.?vTwo.w:0.,how=max(vOne.w,0.); // none where the skin shows
  alb*=ruffled(id,vPart.x,kind>1.5&&(kind<3.5||kind>4.5)?1.:id<.5?max(bits(kit,14.,1.)*max(arm,step(.955,vL.y)),arm*step(vL.y,1.115)*(vOne.w>0.&&bits(how,11.,2.)==2.?1.:0.)):0.,n);}
  #endif
  #ifdef GORE
  if(vGore>-.5)bloody(id,vPart.x,vL,alb,n,V,glint);
  #ifdef CLEFT
  if(near<.06){float w=1.-smoothstep(.0,.012+.045*n2.x*n1.x,near);alb=mix(alb,vec3(.075,.0025,.002),w*.93);glint=mix(glint,.35,w);} // its edge has soaked itself full
  #endif
  #endif
  vec3 c=lit(alb,n,normalize(vN),vP,step(id,.5)+step(9.5,id));
  #ifndef DEEP
  if(glint>0.){vec3 h=normalize(uLight+V);c+=uLightCol*pow(sat(dot(n,h)),26.)*glint*.16*softSand(vP.xz,vP.y+uCam.y)+skyAt(reflect(-V,n))*glint*.07;}
  #endif
  if(id>18.5&&id<19.5)c+=vec3(.62,.13,.012)*(.12+1.1*n2.x*n1.y)*(.85+.3*fract(kind*.37+tone*9.));
  c*=.72+.28*smoothstep(0.,.9,vL.y);gl_FragColor=vec4(film(air(c,vP)),1.);
}`;
export const crowdShadeV =
  POSE +
  `void main(){vec3 P,N;if(!pose(P,N)){gl_Position=vec4(0.,0.,2.,1.);return;}gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`;
// Somebody sitting for their picture (pictures.js): seen from far away, turned a little further in each cell. What is kept of them is how much of each dot is
// cloth, hose, skin, hair; leather and wood, iron; and which way it faces, all three times how much of the dot they fill.
export const sitV =
  POSE +
  /* glsl */ `
attribute vec2 aSlot;uniform vec4 uBox;uniform vec2 uGrid;varying vec3 vFace;flat varying vec2 vWhat;
void main(){vec3 P,N;if(!pose(P,N)){gl_Position=vec4(0.,0.,2.,1.);return;}
  float c=cos(uBox.w),s=sin(uBox.w);vFace=vec3(N.x,N.y*c-N.z*s,N.y*s+N.z*c);vWhat=aSkin.xy;
  vec2 q=vec2(P.x/uBox.x*.5+.5,(P.y*c-P.z*s-uBox.y)/(uBox.z-uBox.y));gl_Position=vec4((aSlot+q)/uGrid*2.-1.,-(P.y*s+P.z*c)*.2,1.);}`;
export const sitF = /* glsl */ `
precision highp float;varying vec3 vFace;flat varying vec2 vWhat;uniform float uGear;layout(location=0) out vec4 oWhat;layout(location=1) out vec4 oFace;
void main(){vec3 n=normalize(vFace);if(n.z<0.)n=-n;float id=vWhat.y;bool board=mod(floor(floor((uGear+1.)/16.)/524288.),2.)>.5; // behind a painted shield nobody sees what hair there is
  oWhat=id<.5?vec4(1.,0.,0.,0.):id<1.5?vec4(0.,1.,0.,0.):id<2.5?vec4(0.,0.,1.,0.):(id>4.5&&id<5.5&&!board)||(board&&vWhat.x>38.5&&id>3.5&&id<4.5)?vec4(0.,0.,0.,1.):vec4(0.);
  float k=1.-dot(oWhat,vec4(1.)),iron=step(5.5,id)*step(id,6.5);oFace=vec4(k*(1.-iron),k*iron,n.xy*.5+.5);}`;
// And the pictures as they are seen. aCell: which one, how much of it there is, and how much one sees of their back; aBox: how large it is, and how much taller it is to be drawn.
export const pictureV = /* glsl */ `
${COMMON}
uniform vec3 uFrom;uniform float uHorizon,uPx;uniform vec4 uCells;uniform vec3 uFolk[FOLKS];attribute vec4 aAt,aDo,aWho,aFit,aLook,aCell,aBox;
varying vec2 vU;varying vec4 vP;flat varying vec3 vCloth,vHose,vSkin,vHair,vDark,vR,vT;flat varying vec2 vHow;
${BITS}${HATTED}${HUED}vec3 dyed(float v){vec3 c=vec3(floor(v/65536.),mod(floor(v/256.),256.),mod(v,256.))/255.;return c*c;}
void main(){
  vec3 at=aAt.xyz+uFrom;float s=aAt.w,d=length(at);vec3 f=-normalize(at+vec3(0.,.9*s,0.));vR=normalize(vec3(f.z,0.,-f.x)+vec3(1e-5,0.,0.));vT=cross(f,vR);
  vec3 p=at+(vR*position.x*aBox.x+vT*mix(aBox.y,aBox.z,position.y)*aBox.w+f*.25)*s;vP=vec4(p,(p.y-at.y)/s);
  vU=(aCell.xy+vec2(position.x*.5+.5,position.y))/uCells.xy;vHow=vec2(clamp(log2(uCells.w/((aBox.z-aBox.y)*s)*d/uPx),0.,3.),aCell.z);
  // the colours that crowdF gives them, as they are when nobody can see the pattern any more
  vec4 flesh;vec3 locks;hued(aWho.y,flesh,locks);float tone=fract(aWho.y),kind=aWho.z,me=aDo.w,mine=fract(me*7.13),wear=floor((aDo.z+1.)/16.);vec3 folk=uFolk[int(aWho.x+.5)];
  vCloth=mix(folk,vec3(.30,.25,.18),.15+.35*fract(tone*7.3));vHose=mix(vec3(.12,.095,.07),vec3(.26,.21,.15),fract(tone*3.7));vSkin=flesh.rgb;
  vHair=kind>.5&&kind<4.5?folk*.8:mix(locks,vec3(.235,.228,.215),bits(aLook.x,6.,4.)/15.);vDark=aDo.z>.5?vec3(.20,.155,.10):vec3(.085,.058,.042);
  if(aFit.w>0.&&kind<1.5){
    float how=aFit.w,kit=aFit.x,worn=bits(how,0.,4.)/15.,w=bits(how,7.,2.);vec3 own=mix(vec3(dot(folk,vec3(.33))),folk,.78)*.92,one=mix(dyed(aFit.y),own,bits(how,17.,2.)*.24),two=bits(kit,13.,1.)>.5?own*1.05:dyed(aFit.z);
    vCloth=mix(one,two,w<.5?0.:w<1.5?.15:w<2.5?.28:.22);vCloth=mix(vCloth,vec3(dot(vCloth,vec3(.33)))*1.1,.22*worn);vHose=mix(vHose,two*.55,.3+.4*mine);if(aDo.z<.5)vDark*=.75+1.1*fract(me*23.7);
    if(bits(kit,2.,1.)>.5){float k=.12+.8*smoothstep(-.25,.6,aCell.w);vCloth=mix(vCloth,two,k);vHose=mix(vHose,two,k*.7);} // a cloak
    if(kind>.5)vHair=two*.85;if(bits(kit,6.,1.)>.5)vHair=vec3(.40,.31,.15);else if(bits(kit,4.,1.)>.5)vHair=vec3(.31,.28,.21);else if(bits(kit,5.,1.)>.5||bits(kit,7.,1.)>.5)vHair=two;
    vHair=hatted(vHair,aLook.w,two,mine);if(bits(aLook.w,14.,2.)>.5)vHose=one*.85;
    if(mod(aLook.y,4.)>.5)vHair=vec3(.55,.37,.10); // a crown
    if(bits(aLook.y,8.,1.)>.5){vCloth=mix(vCloth,dyed(aLook.z),.12+.8*smoothstep(-.25,.6,aCell.w));}
    if(bits(aLook.w,21.,3.)>4.5){vec3 w=bits(aLook.w,21.,3.)>5.5?vec3(.60,.58,.53):vec3(.085,.062,.046);vCloth=w;vHose=mix(vec3(.11),w,.45);vHair=vec3(.15,.155,.16);}
  }else if(kind>4.5){float way=fract(me*77.7);vCloth=(way<.2?vec3(.27,.25,.21):way<.4?vec3(.09,.065,.05):way<.55?vec3(.24,.12,.06):way<.7?vec3(.16,.15,.10):vec3(.19,.135,.085))*.95;}
  else if(kind>3.5)vCloth=vHose=vHair=folk*(.88+.24*fract(tone*7.3));else if(kind>2.5)vCloth=mix(vec3(.42,.38,.31),folk,.25);
  if(mod(floor(wear/524288.),2.)>.5)vHair=mix(vec3(.26,.20,.125),folk,.8);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const pictureF = /* glsl */ `
${FRAG}
${LIT}
uniform sampler2D tWhat,tFace;uniform float uHard;varying vec2 vU;varying vec4 vP;flat varying vec3 vCloth,vHose,vSkin,vHair,vDark,vR,vT;flat varying vec2 vHow;
void main(){
  vec4 a=textureLod(tWhat,vU,vHow.x),b=textureLod(tFace,vU,vHow.x);float all=a.x+a.y+a.z+a.w+b.x+b.y,much=min(1.,all*(1.+.06*vHow.x))*vHow.y;if(much<(uHard>0.?.5:.06))discard;
  vec3 p=vP.xyz,alb=(vCloth*a.x+vHose*a.y+vSkin*a.z+vHair*a.w+vDark*b.x+vec3(.16,.155,.15)*b.y)/all;vec2 q=clamp(b.zw/all*2.-1.,-1.,1.);vec3 n=normalize(vR*q.x+vT*q.y+cross(vR,vT)*sqrt(max(.02,1.-dot(q,q))));
  alb=mix(alb*.85,vec3(.13,.10,.065),smoothstep(.6,0.,vP.w)*.45);vec3 c=lit(alb,n,n,p,a.x/all) /* .85: belts, seams and folds, as they come out on average */*(.72+.28*smoothstep(0.,.9,vP.w));
  if(b.y>.02){vec3 V=-normalize(p);c+=b.y/all*(uLightCol*pow(sat(dot(n,normalize(uLight+V))),26.)*.13*softSand(p.xz,p.y+uCam.y)+skyAt(reflect(-V,n))*.056);}
  gl_FragColor=vec4(film(air(c,p)),uHard>0.?1.:much);
}`;
export const glowV = /* glsl */ `
${COMMON}
uniform vec3 uFrom;attribute vec4 aAt;attribute float aSeed;varying vec2 vQ;varying float vA;
void main(){vec3 c=aAt.xyz+uFrom,v=normalize(c),r=normalize(vec3(-v.z,0.,v.x));vQ=position.xy;vA=aSeed*(.9+.1*sin(uTime*8.+aAt.x));gl_Position=projectionMatrix*viewMatrix*vec4(c-v*.6+(r*position.x+vec3(0.,1.,0.)*position.y)*aAt.w,1.);}`;
export const glowF = `varying vec2 vQ;varying float vA;void main(){float r=dot(vQ,vQ);float a=max(0.,exp(-r*3.5)*.55+exp(-r*40.)-.018)*vA;gl_FragColor=vec4(vec3(1.,.50,.16)*a,0.);}`;
