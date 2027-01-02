// Bees by the hundred, moved where they are drawn: each is told once where it belongs and what it does there, and the clock does the rest.
// What a bee does (aWay.w): 0 to and fro between its nest and the fields; 1 to look round before the way in; 2 hang in a swarm; 3 what the swarm hangs on;
// 4 fly round in a swarm that is on its way; 5 whatever the game says, at the place it says.
import { COMMON, FRAG } from './glsl.js';
import { LEAF } from './glsl-green.js';

export const beeV = /* glsl */ `
${COMMON}
uniform vec3 uFrom;uniform float uWarm;attribute vec4 aCol,aAt,aWay; // part, stripe | where, a number of its own | which way, how long, how lively, what it does
varying vec3 vP,vN,vC;varying vec2 vS;
float own(float k){return fract(sin(aAt.w*417.3+k*91.7)*43758.5453);}
void main(){
  vec3 at=aAt.xyz,p=position,n=normal;int does=int(aWay.w+.5);float yaw=aWay.x,up=0.,size=aWay.y,h=own(1.),t=uTime;bool out_=false;
  vec3 fwd=vec3(-sin(yaw),0.,-cos(yaw));
  if(does==0){
    float T=5.+5.*own(2.),u=fract(t/T+aAt.w*13.);bool home=own(3.)>.5;float s=home?1.-u:u,d=17.*s*s,a=yaw+(h-.5)*1.3;
    at+=vec3(-sin(a),0.,-cos(a))*d;at.y+=3.2*s*s*(.5+own(4.))+.05*sin(t*7.+h*40.);
    float w=.32*smoothstep(0.,.25,s)*(home?1.6-s:.7);at+=vec3(sin(t*3.1+h*60.),.6*sin(t*4.3+h*31.),cos(t*2.7+h*47.))*w;
    yaw=home?a+3.1416:a;out_=own(5.)>uWarm*aWay.z;
  }else if(does==1){
    float r=.22+.75*h,k=t*(1.5+1.3*own(2.))*(own(3.)>.5?1.:-1.)+h*50.;vec3 side=vec3(fwd.z,0.,-fwd.x);
    at+=fwd*(.35+r*.8+.3*sin(k*.7))+side*sin(k)*r+vec3(0.,.3*sin(k*1.7+h*9.)+.1,0.);yaw+=3.1416+.5*sin(k*.9);out_=own(5.)>uWarm*aWay.z;
  }else if(does==2||does==3){
    float th=6.2832*h+.08*sin(t*.35+h*30.),q=does==3?.5:own(2.),y=(q*2.-1.)*.98,r=sqrt(max(0.,1.-y*y))*(y>0.?1.:1.);
    vec3 o=vec3(cos(th)*r*.62,y,sin(th)*r*.62)*aWay.z*(1.+.02*sin(t*.9+aAt.w));
    if(does==2){at+=o;yaw=-th+1.5708;up=1.35+.5*sin(t*.7+h*70.);}else up=1.5708;
  }else if(does==4){
    float k=t*(1.1+.9*h)+h*70.,r=aWay.z*(.25+.75*own(2.));at+=vec3(sin(k)*r,.45*r*sin(k*.83+h*20.),cos(k*1.13+h*8.)*r);yaw=-k-1.57;
  }
  vec3 rel=at+uFrom;float far_=length(rel);if(does!=3)size*=clamp(far_*.0034/size,1.,2.8)*(1.-smoothstep(42.,56.,far_));if(out_)size=0.;
  if(does==3&&aCol.x>.5)size=0.;
  if(does==3)p.xy*=1.5;
  if(aCol.x>.5){float b=does==2?-.25:.35+.9*sin(t*90.+h*40.);p=vec3(aCol.y*abs(p.x)*cos(b),p.y+abs(p.x)*sin(b),p.z);n=normalize(vec3(-aCol.y*sin(b),cos(b),0.));if(does==2)p.z+=abs(p.x)*.8;}
  float cp=cos(up),sp=sin(up),c=cos(yaw),s=sin(yaw);
  #define TURN(v) v=vec3(v.x,cp*v.y-sp*v.z,sp*v.y+cp*v.z);v=vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);
  TURN(p) TURN(n)
  vP=rel+p*size;vN=n;float stripe=aCol.z;
  vC=aCol.x>.5?vec3(.42,.42,.40):does==3?vec3(.055,.036,.014):mix(vec3(.24,.13,.025),vec3(.024,.020,.014),stripe);
  if(aCol.w>.5&&does!=3)vC=vec3(.17,.12,.045);
  if(aWay.y>.045&&aCol.x<.5&&does==5)vC=aCol.w>.5?vec3(.40,.27,.03):p.z*0.+position.z>.33?vec3(.55,.52,.45):vec3(.018,.016,.016);
  vS=vec2(softSand(vP.xz,vP.y+uCam.y),aCol.x);if(vS.x>0.)vS.x*=builtShadow(vP,vec3(0.,1.,0.));
  gl_Position=size>0.?projectionMatrix*viewMatrix*vec4(vP,1.):vec4(0.,0.,2.,1.);
}`;
export const beeF = /* glsl */ `
${FRAG}
${LEAF}
varying vec3 vP,vN,vC;varying vec2 vS;
void main(){vec3 n=normalize(vN),V=-normalize(vP);if(dot(n,V)<0.)n=-n;gl_FragColor=vec4(film(air(leafLight(vC,n,V,vS.x,1.,vS.y*.8),vP)),1.);}`;

// Butterflies: where and how large | which way, how it holds itself, a number of its own, nose up | the colour inside | and at the edge.
// How it holds itself: 0 in the air, 1 wings shut over its back, 2 spread out in the sun, 3 pinned in a case. And a quarter more for one that is a male on one side and a female on the other.
export const wingV = /* glsl */ `
${COMMON}
attribute vec4 aCol,aAt,aHow,aTint,aEdge;varying vec3 vP,vN,vC;varying vec2 vS;
void main(){
  float up=aHow.y>2.5?.1:aHow.y>1.5?.12+.22*max(0.,sin(uTime*.9+aHow.z)):aHow.y>.5?1.45+.06*sin(uTime*1.3+aHow.z):.35+1.05*sin(uTime*(24.+8.*fract(aHow.z*.37))+aHow.z*9.);
  vec3 p=aCol.w>.5?position:vec3(aCol.y*aCol.x*cos(up),aCol.x*sin(up),position.z),n=aCol.w>.5?normal:normalize(vec3(-aCol.y*sin(up),cos(up),0.));
  float a=aHow.w,ca=cos(a),sa=sin(a),c=cos(aHow.x),s=sin(aHow.x);
  #define TURN(v) v=vec3(v.x,ca*v.y+sa*v.z,-sa*v.y+ca*v.z);v.xz=mat2(c,-s,s,c)*v.xz;
  TURN(p) TURN(n)
  float d=length(aAt.xyz);vP=aAt.xyz+p*aAt.w*clamp(d*.0044/aAt.w,1.,2.1);vN=n;
  float e=aCol.x+.12*aCol.z;vC=aCol.w>.5?vec3(.035,.026,.02):mix(aTint.rgb,aEdge.rgb,smoothstep(.62,.95,e));
  if(fract(aHow.y)>.1&&aCol.y<0.)vC=mix(vC,vec3(dot(vC,vec3(.3)))*vec3(.9,.72,.5),.85);
  // some wear an eye on each wing
  if(aTint.w>0.&&aCol.w<.5)vC=mix(vC,vec3(.02,.03,.09),smoothstep(.10,.0,abs(e-.70)-.03)*aTint.w);
  if(aHow.y>.5&&aHow.y<1.5)vC=mix(vC,vec3(dot(vC,vec3(.35)))*vec3(1.1,1.,.75),aEdge.w); // the under side
  vS=vec2(softSand(vP.xz,vP.y+uCam.y),1.);if(vS.x>0.)vS.x*=builtShadow(vP,vec3(0.,1.,0.));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
export const wingF = beeF;
