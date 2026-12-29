// Fish as one sees them from above the water. The water itself (glsl-green.js) hides whatever is in it, so they are drawn after it: each stands where it really
// is under there, a little higher as water makes it seem, but as deep in the picture as the water over it; so banks, reeds and boats still hide it, and
// the water dims it as it dims its own bed.
import { COMMON, FRAG } from './glsl.js';

export const fishV = /* glsl */ `
${COMMON}
uniform vec3 uFrom;uniform float uHorizon;uniform vec4 uShape[FISH];attribute float aFin;attribute vec4 aAt,aHow,aBody;attribute vec2 aLook; // where, how long | which way, up, over, bent | tail beat, how hard, the water over it, a number of its own | kind, how much of it is there
varying vec3 vP,vN,vO;varying vec4 vK;varying vec2 vW;
void main(){
  int kind=int(aLook.x+.5);vec4 S=uShape[kind];vec3 p=position,n=normal;float t=p.z+.5;
  p.x*=S.x;p.y*=S.y;n=normalize(vec3(n.x/S.x,n.y/S.y,n.z*2.));vO=vec3(position.xy,position.z);
  float w=aBody.y*(.02+.13*t*t),s=aBody.x-t*3.4,curve=aHow.w*.30;
  p.x+=w*sin(s)+curve*(t-.35)*(t-.35)*sign(t-.35);float lean=w*-3.4*cos(s)+w*2.*sin(s)*.5+curve*2.*abs(t-.35);n=normalize(vec3(n.x,n.y,n.z-n.x*lean));
  float cr=cos(aHow.z),sr=sin(aHow.z),cp=cos(aHow.y),sp=sin(aHow.y),cy=cos(aHow.x),sy=sin(aHow.x);
  #define TURN(v) v=vec3(cr*v.x-sr*v.y,sr*v.x+cr*v.y,v.z);v=vec3(v.x,cp*v.y-sp*v.z,sp*v.y+cp*v.z);v=vec3(cy*v.x+sy*v.z,v.y,-sy*v.x+cy*v.z);
  TURN(p) TURN(n)
  vec3 q=aAt.xyz+uFrom+p*aAt.w;float top=aBody.z+uFrom.y,wet=aBody.z<-1e4||uUnder.x>0.?0.:top-q.y; // for an eye that is under water itself they are simply where they are
 vN=n;vK=vec4(float(kind),aFin,aBody.w,aLook.y);
  if(wet>0.){q.y=top-wet*.76;top+=.0009*length(q.xz)+.012;vP=q;vec4 c=projectionMatrix*viewMatrix*vec4(q,1.);
    // as deep in the picture as the water where one looks through it
    vec3 on=q*(top<-.05?min(1.,top/min(q.y,-.05)):1.);vec4 e=projectionMatrix*viewMatrix*vec4(on*.997,1.);c.z=e.z/e.w*c.w;gl_Position=c;}
  else{vP=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}
  vW=vec2(max(wet,0.),wet>0.?1.:0.);
}`;
export const fishF = /* glsl */ `
${FRAG}
uniform vec4 uShape[FISH];uniform vec3 uBack[FISH],uSide[FISH],uFin[FISH];varying vec3 vP,vN,vO;varying vec4 vK;varying vec2 vW;
void main(){
  int k=int(vK.x+.5);vec4 S=uShape[k];vec3 V=-normalize(vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;
  float h=vO.y*2.,z=vO.z;vec3 alb=mix(uSide[k],uBack[k],smoothstep(.05,.62,h));alb=mix(alb,vec3(.55,.54,.47),smoothstep(-.25,-.8,h));
  if(S.z>.5&&S.z<1.5)alb*=1.-.62*smoothstep(.35,.75,sin(z*31.+1.))*smoothstep(-.75,-.2,h)*step(z,.33); // bars, as a perch has
  else if(S.z>1.5){vec2 g=vec2(z*17.,h*3.2+vK.z*7.),c=floor(g);g=fract(g)-.5;float r=hash12(c+vK.z*3.);alb=mix(alb,uBack[k]*.35,(1.-smoothstep(.13,.24,length(g+.3*(r-.5))))*step(.35,r)*smoothstep(-.3,.1,h));}
  if(vK.y>.5)alb=(S.z>.5&&S.z<1.5&&h>.3&&z<.3?mix(uBack[k],vec3(.30,.30,.17),.6):uFin[k])*(.86+.22*sin(z*70.+vO.y*40.)); // a perch is red below and at the tail only
  else{alb*=1.-.35*smoothstep(.014,.0,abs(z+.265+.10*h*h))*step(abs(h),.75); // the edge of the gill cover
    float e=length(vec2(z+.41,(h-.22)*S.y*.5));alb=mix(alb,vec3(.42,.33,.10),smoothstep(.027,.022,e));alb=mix(alb,vec3(.006),smoothstep(.016,.012,e));}
  float up=sat(n.y*.5+.5),nl=dot(n,uLight),sun=softSand(vP.xz,vP.y+uCam.y);
  vec3 light=uLightCol*sun*(sat(nl)*.34+.05)+mix(uAmbSide,uAmbUp,up)*.42;vec3 c=alb*light;
  // the sides are mirrors: they flash when they turn to the light
  vec3 r=reflect(-V,n);c+=S.w*(1.-vK.y)*smoothstep(.7,-.1,h)*(uAmbUp*.16*up+uLightCol*sun*(.05+1.1*pow(sat(dot(r,uLight)),9.)));
  float a=vK.w;
  if(vW.y>.5){float nv=max(V.y,.05),thick=vW.x/max(nv,.35);vec3 tr=exp(-thick*vec3(.62,.24,.32));
    vec3 deep=vec3(.012,.040,.034)*(uAmbUp*.7+uLightCol*sun*.22*max(uLight.y,.1));c=mix(deep,c,tr);
    a*=(1.-(.02+.98*pow(1.-nv,5.)))*mix(.96,.30,1.-exp(-thick*.42));}
  if(a<.02)discard;gl_FragColor=vec4(film(air(c,vP)),a);
}`;
