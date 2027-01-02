// Rock underground, and the water that runs through it. Two lights only: the day, as much of it as was found to come in at the doors when the
// cavern was built (aSay.x), and what somebody carries. Everything else is black.
import { COMMON, FRAG } from './glsl.js';

export const cavernV = /* glsl */ `
${COMMON}
attribute vec4 aSay,aHue; // day, how near the door, how wet, how open | colour of the stuff, what it is: 0 rock, .5 lime, 1 as it is
varying vec3 vP,vN,vL;varying vec4 vS,vH;
void main(){vL=position;vS=aSay;vH=aHue;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const cavernF = /* glsl */ `
${FRAG}
uniform vec3 uDeepAmb,uLampP[3],uDay;uniform vec4 uDeepFog,uLampC[3];
varying vec3 vP,vN,vL;varying vec4 vS,vH;
// An eye that has nothing but a flame to see by soon takes it for white, nearly.
vec3 lamp(vec3 c){return mix(c,dot(c,vec3(.4,.5,.1))*vec3(1.22,.97,.66),.62);}
void main(){
  float d=length(vP),rock=1.-smoothstep(.1,.4,vH.w),lime=smoothstep(.1,.4,vH.w)*(1.-smoothstep(.6,.9,vH.w)),own=smoothstep(.6,.9,vH.w);
  vec3 V=-vP/d,g=normalize(vN),n=g,bl=pow(abs(g),vec3(3.));bl/=bl.x+bl.y+bl.z;
  vec4 X=texture(tM,vec3(vL.zy/6.,2.)),Z=texture(tM,vec3(vL.xy/6.,2.)),Y=texture(tM,vec3(vL.xz/6.,3.)),q=X*bl.x+Z*bl.z+Y*bl.y;
  vec4 a=texture(tM,vec3(vL.zy/1.7,1.)),b=texture(tM,vec3(vL.xy/1.7,1.)),c1=texture(tM,vec3(vL.xz/1.7,1.)),r=a*bl.x+b*bl.z+c1*bl.y;
  vec4 n1=texture2D(tN,vL.xz/9.+vL.y*vec2(.031,.047)),n2=texture2D(tN,(vL.xz+vL.y*vec2(.7,.4))/2.3);
  float seam=texture2D(tN,vL.xz/31.+vL.y*.02).z,bed=texture2D(tN,vec2(vL.y/7.3+n1.x*.05,.37)).x,near=1.-smoothstep(9.,24.,d);
  float st1=texture2D(tN,vec2(vL.y/2.9+n1.x*.10,.71)).y;
  vec3 alb=mix(vec3(.25,.24,.215),vec3(.46,.44,.395),n1.y*.6+st1*.4)*(.80+.24*q.x)*(.55+.80*bed)*(.62+.70*r.y);
  alb=mix(alb,alb*vec3(1.15,.86,.62),smoothstep(.56,.8,n1.y)*.6); // iron in it
  float up=smoothstep(.62,.9,g.y);
  vec3 mud=mix(vec3(.17,.125,.085),vec3(.33,.255,.175),n2.x*.7+n1.x*.3)*(.72+.5*r.x);
  alb=mix(alb,mud,up*rock*(.55+.45*smoothstep(.35,.6,n1.x)));
  // lime that dripping water has left: smooth, pale, in bands
  float band=.5+.5*sin(vL.y*23.+n2.x*5.);
  alb=mix(alb,mix(vec3(.50,.40,.28),vec3(.80,.73,.60),n2.y*.6+.4*band)*(.75+.35*n1.x),lime);
  alb=mix(alb,vH.rgb*(.62+.55*n2.x)*(.8+.35*r.x),own);
  // what grows as far in as the day reaches: moss, then only a green film
  float green1=vS.y*smoothstep(.02,.30,vS.x)*smoothstep(.34,.62,n2.x*.5+n1.x*.35+.15*g.y+.12)*(1.-own*.8);
  alb=mix(alb,mix(vec3(.040,.052,.018),vec3(.105,.120,.045),n2.y),green1*(.25+.5*vS.y)*(1.-.75*up));
  float wet=vS.z*(.45+.55*smoothstep(.3,.6,n1.z));alb*=1.-.42*wet*rock;
  vec3 rn=(vec3(0.,X.w-.5,X.z-.5)*bl.x+vec3(Z.z-.5,Z.w-.5,0.)*bl.z+vec3(Y.z-.5,0.,Y.w-.5)*bl.y)*.42+(vec3(0.,a.w-.5,a.z-.5)*bl.x+vec3(b.z-.5,b.w-.5,0.)*bl.z+vec3(c1.z-.5,0.,c1.w-.5)*bl.y)*1.5*near;
  n=normalize(g+rn*(1.-.72*lime)*(1.-.5*wet)*(1.-.4*up));
  float open=vS.w*vS.w;
  vec3 c=alb*(uDeepAmb*(.7+.3*n.y)*open+uDay*vS.x*vS.x*(.62+.38*dot(n,g)*(.7+.6*dot(n-g,vec3(.3,1.,.2)))))*under(vP);
  for(int i=1;i<3;i++){vec3 l=uLampP[i]-vP;float r2=dot(l,l),R=uLampC[i].w;l/=sqrt(r2+1e-4);if(uLampC[i].r<=0.)continue;
    float f=1./(1.+r2/(R*R)),k=dot(n,l);if(R>0.)f*=1.-smoothstep(1.7*R,3.2*R,sqrt(r2)); // a fire that burns in one place does not shine through the rock into the next
   gBlue*=1.-.92*exp(-r2*.03);
    c+=alb*lamp(uLampC[i].rgb)*f*(.90*sat(k*.9+.1)+.05)*mix(open,1.,.45);
    c+=uLampC[i].rgb*vec3(1.,.9,.75)*pow(sat(dot(n,normalize(l+V))),mix(18.,70.,wet))*f*(wet*.34+lime*.10)*open;}
  c=mix(uDeepFog.rgb,c,exp(-d*uDeepFog.w));gl_FragColor=vec4(film(c),1.);
}`;
// What is seen of the world from inside a door: only brightness, with a rough edge of hill in it.
export const dayV = /* glsl */ `
${COMMON}
attribute vec2 aAt;varying vec2 vQ;varying vec3 vP;void main(){vQ=aAt;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const dayF = /* glsl */ `
${FRAG}
uniform vec3 uDay;varying vec2 vQ;varying vec3 vP;
void main(){float e=vP.y/max(length(vP.xz),.5),far=texture2D(tN,vec2(vQ.x*.05+vP.x/length(vP)*.4,.21)).x,h=smoothstep(.0,.03,e-.10*(far-.35)),t=texture2D(tN,vQ*.35+vP.xz/length(vP)*.3).y;
  vec3 c=mix(vec3(.11,.135,.07)*(.6+.8*t),vec3(1.2,1.3,1.45)*(.85+.3*t),h);gl_FragColor=vec4(film(c*uDay*1.25),1.);}`;
export const poolV = /* glsl */ `
${COMMON}
attribute vec4 aRun;varying vec3 vP,vL;varying vec4 vR;void main(){vL=position;vR=aRun;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`; // which way it runs, how white, how much day
export const poolF = /* glsl */ `
${FRAG}
uniform vec3 uLampP[3],uDay;uniform vec4 uDeepFog,uLampC[3];varying vec3 vP,vL;varying vec4 vR;
void main(){
  float d=length(vP);vec3 V=-vP/d;vec2 f=vR.xy,p=vL.xz;float t=uTime;
  vec4 a=texture2D(tN,p/1.3-f*t*.42),b=texture2D(tN,p.yx/2.1+f.yx*t*.23+vec2(t*.013,0.));
  vec3 n=normalize(vec3((a.zw-.5)+(b.wz-.5),2.4).xzy*vec3(1.,1.,1.)*vec3(.35+length(f)*.5,1.,.35+length(f)*.5));
  float fr=.04+.96*pow(1.-sat(dot(n,V)),5.),white=vR.z*vR.z*smoothstep(.45,.8,a.x*.6+b.y*.6);
  vec3 c=vec3(.012,.022,.020)*uDay*vR.w+uDay*vR.w*vR.w*fr*.55;
  for(int i=1;i<3;i++){if(uLampC[i].r<=0.)continue;vec3 l=uLampP[i]-vP;float r2=dot(l,l),R=uLampC[i].w;l/=sqrt(r2+1e-4);float k=1./(1.+r2/(R*R));gBlue*=1.-.92*exp(-r2*.03);
    c+=uLampC[i].rgb*vec3(.8,1.05,1.6)*k*(vec3(.03,.045,.04)+a.x*b.y*.10+pow(sat(dot(n,normalize(l+V))),90.)*3.+white*.30+fr*.03);}
  c+=white*uDay*vR.w*.4;
  if(f.y>5.){ // falling
    float q=texture2D(tN,vec2(f.x*.55+vL.x*.1,vL.y*.09+t*.55)).x*.6+texture2D(tN,vec2(f.x*1.7,vL.y*.23+t*1.1)).y*.4,s=smoothstep(.22,.62,q);vec3 e=vec3(.004,.005,.006)*uDay;
    for(int i=1;i<3;i++){if(uLampC[i].r<=0.)continue;float r2=dot(uLampP[i]-vP,uLampP[i]-vP),R=uLampC[i].w;gBlue*=1.-.92*exp(-r2*.03);e+=uLampC[i].rgb*vec3(.8,1.05,1.7)*1.3/(1.+r2/(R*R));}
    gl_FragColor=vec4(film(mix(uDeepFog.rgb,e,exp(-d*uDeepFog.w))),s*.85);return;}
  float al=mix(.55+.4*fr,.9,white);gl_FragColor=vec4(film(mix(uDeepFog.rgb,c,exp(-d*uDeepFog.w))),al);
}`;
