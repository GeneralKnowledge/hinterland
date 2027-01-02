// What living ground is drawn with: turf, forest floor and wet banks; leaves, blades and bark; water; mist and shafts of sun.
import { COMMON, FRAG, heat, AURORA } from './glsl.js';
import { BENT, COURSE } from './strips.js';
import { SNOW, SNOW_V } from './snow.js';
import { ICE } from './frost.js';

// The wind over a field: gusts travel, and everything that grows reads the same ones.
export const WIND = /* glsl */ `
uniform vec4 uBreeze; // which way, how strong, how far it has blown
float gustAt(vec2 w){return textureLod(tN,(w-uBreeze.xy*uBreeze.w)/128.,0.).x*.7+textureLod(tN,(w-uBreeze.xy*uBreeze.w*1.35)/32.,0.).y*.5;} // divisors that go into 512, where w begins again
float breath(){return .22+.78*uBreeze.z;} // on the stillest day something still stirs
float bow(float gust){return (gust-.57)*2.4+.28;} // how far a gust bends what stands in it: .57 is the middle of them
`;
// What the time of year does to leaves and grass (foliage.js). own: 0..1, whose turn it is; warm: how light the leaf is, birch and beech
// go yellow and copper where oak goes brown.
export const SEASON = /* glsl */ `
uniform vec4 uYear;
vec3 turned(vec3 alb,float own,float spot,float warm){
  if(uYear.w>0.)alb*=mix(vec3(1.),vec3(1.22,1.20,.80),uYear.w);if(uYear.x<=0.)return alb;
  float t=sat(uYear.x*2.-own*.75+(spot-.5)*.5),l=dot(alb,vec3(.42,.52,.06));t=t*t*(3.-2.*t);
  vec3 to=mix(vec3(1.55,.80,.26),mix(vec3(2.05,.92,.20),vec3(1.95,1.38,.20),smoothstep(.36,.40,warm)),smoothstep(.22,.31,warm));
  return mix(alb,l*to*(.92+.35*t),t);
}
// Whether a dot of a spray has already come down: each spray (old, own: see layerNow) thins out before its last leaves go.
bool shed(vec2 uv,float old,float own){if(uYear.y<=0.)return false;float k=sat((uYear.y-fract(old*7.31+own*3.7)+.4)/.4)*smoothstep(0.,.12,uYear.y);return texture2D(tN,uv*1.4+old*3.).y<.18+k*.52&&k>0.;}
vec3 paled(vec3 alb,float k){return mix(alb,dot(alb,vec3(.42,.52,.06))*vec3(1.62,1.20,.52),k);}`;
// Where grass gives way to trodden earth it does so in tongues and tufts, never along a line. b: how bare the ground is said to be. The blades ask the same.
export const FRAYED = /* glsl */ `
float frayed(float b,vec2 w,float d){
  if(b<=.004||b>=.30)return b;float k=smoothstep(.004,.05,b)*(1.-.7*smoothstep(.145,.16,b))*(1.-smoothstep(70.,170.,d));if(k<=0.)return b;
  return max(.0045,b+(textureLod(tN,w/4.,0.).x*.55+textureLod(tN,w+.4,0.).y*.45-.5)*.42*k);
}`;
// What colour a meadow is there: the ground wears it, and the grass on it, so that one grows out of the other.
export const MEAD = /* glsl */ `
vec3 meadow(vec4 n0,vec4 n1,vec4 n2,vec4 big){ // from blue green in the hollows to straw on the dry rises
  vec3 m=mix(vec3(.052,.092,.026),vec3(.125,.150,.042),smoothstep(.25,.8,n0.x*.6+n1.y*.4));
  return mix(m,vec3(.205,.190,.070),smoothstep(.62,.95,n1.x*.55+big.x*.5)*.55)*(.70+.60*n2.x);
}`;
// Light on a leaf: it is thin, so half of what falls on the far side comes through, greener.
export const LEAF = /* glsl */ `
vec3 leafLight(vec3 alb,vec3 n,vec3 V,float sun,float ao,float thin){
  vec3 L=uLight;float nl=dot(n,L),wrap=sat((nl+.35)/1.35),back=sat(-nl*.8+.25)*thin;
  float through=pow(sat(dot(-V,L)),5.)*thin;
  alb=mix(vec3(dot(alb,vec3(.3,.6,.1))),alb,.84);vec3 c=alb*uLightCol*sun*(wrap*.34+back*.07)+alb*alb*vec3(3.0,2.4,.6)*uLightCol*sun*(back*.14+through*.60);
  vec3 am=mix(uAmbSide*vec3(.80,1.,.62),uAmbUp,sat(n.y*.5+.5));
  return c+alb*(am*.52+uLightCol*vec3(.060,.080,.026)*max(uLight.y,.05))*ao+alb*flash(n)*ao;
}`;

// The leaves that lie under the trees: which trees stand where, told as two slopes about the eye. Only where a game says so (`litter` in greenery()).
export const KINDS_NEAR = /* glsl */ `
uniform vec4 uRain; // how much comes down here (niche.js), and how that changes going x and z
float rainAt(vec2 rel){return sat(uRain.x+dot(uRain.yz,rel*min(1.,300./max(length(rel),1.))));}
uniform vec3 uKindP,uKindQ;uniform vec4 uFloor; // how strong each is here, and how it changes going x and z | how much of all this there is; the time of year, 0..1 from spring
float beechAt(vec2 rel){return smoothstep(.0,.14,uKindP.x+dot(uKindP.yz,rel))*(1.-smoothstep(.22,.38,uKindQ.x+dot(uKindQ.yz,rel)));}
float firAt(vec2 rel){return smoothstep(.22,.38,uKindQ.x+dot(uKindQ.yz,rel));}
`;
const LITTER = /* glsl */ `
uniform sampler2DArray tF; // light, how red, and which way it tilts: oak, beech, needles
${KINDS_NEAR}
// Two sheets of the same leaves, one turned, so that the eye finds no pattern. The numbers go evenly into 512.
vec4 leavesAt(vec2 w,float layer,float pick){vec2 a=w/1.6,b=vec2(w.x*.5-w.y*.375,w.x*.375+w.y*.5)+.37;vec2 u=pick>.5?a:b,dx=pick>.5?dFdx(a):dFdx(b),dy=pick>.5?dFdy(a):dFdy(b);
  vec4 t=textureGrad(tF,vec3(u,layer),dx,dy);if(pick<=.5){vec2 q=t.zw-.5;t.zw=vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6)+.5;}return t;}
`;
// How high the roof over a place is (base/roofs.js), or far below everything. rel: from the eye.
const ROOF = /* glsl */ `
uniform highp sampler2D uRoof;uniform vec4 uRoofAt;
float roofOver(vec2 rel){vec2 q=(uCam.xz-uRoofAt.xy+rel)*uRoofAt.z;if(uRoofAt.w<1.||min(q.x,q.y)<0.||max(q.x,q.y)>=uRoofAt.w)return -1e6;return texelFetch(uRoof,ivec2(q),0).r;}
// The same as a share, 0 to 1, with a soft edge: how much of the ground there is bare.
float keptBare(vec2 rel){vec2 h=vec2(.5/max(uRoofAt.z,1.),0.),q=(uCam.xz-uRoofAt.xy+rel)*uRoofAt.z-.5,f=fract(q);rel-=h.xx;vec2 w=h.xy*2.;
  return mix(mix(step(-1e5,roofOver(rel)),step(-1e5,roofOver(rel+w)),f.x),mix(step(-1e5,roofOver(rel+w.yx)),step(-1e5,roofOver(rel+w.xx)),f.x),f.y);}
`;
export const turfF = /* glsl */ `
${FRAG}
${SNOW}
${SEASON}
#ifdef LITTER
${LITTER}
#endif
${ROOF}
${FRAYED}
${MEAD}
uniform vec4 uTurf; // plants drawn on top this far out; snow line; how wet everything is; how far the crops are: 0 bare, 1 green, above 1 ripe
// fields near enough to be told apart: [middle, turn], [half as wide, half as deep, how wide a strip, its number or -1]; for each course [green, straw, bare, weeds]
uniform vec4 uPlotA[12],uPlotB[12],uPlotC[12],uSoil[4]; // C: how it is bent
${COURSE}${BENT}
varying vec3 vP;
void main(){
  vec2 rel=vP.xz;float d=length(vP);vec3 V=-vP/d;vec4 a=clipTex(tA,rel);
  vec3 n=normalize(vec3(a.x,sqrt(max(.04,1.-a.x*a.x-a.y*a.y)),a.y));
  float wet=sat(-a.z),bare1=sat(a.z),wood=a.w,given=bare1,y=vP.y+uCam.y;vec2 w=uCamMod+rel,W=uCam.xz+rel;
  bare1=frayed(bare1,w,d);
  vec4 n0=texture2D(tN,w/256.),n1=texture2D(tN,astray(w/64.,n0,.3)),n2=texture2D(tN,astray(w/8.,n0,1.1)),n3=texture2D(tN,astray(w/2.,n1,1.1));vec4 big=texture2D(tN,W/1900.);
  n1=mix(n1,texture2D(tN,W/870.),smoothstep(250.,1300.,d));n2=mix(n2,texture2D(tN,W/210.+.2),smoothstep(90.,600.,d)); // nothing repeats in sight
  vec3 mead=meadow(n0,n1,n2,big);mead*=mix(1.,.62+.76*n3.y,1.-smoothstep(10.,60.,d))*(.72+.28*smoothstep(8.,34.,d)); // in the shade of its own blades, where those are drawn
  #ifdef LITTER
  if(uRain.x<.97)mead=mix(mead,paled(mead,1.)*vec3(1.12,1.,.85),.85*smoothstep(.95,.5,rainAt(rel))*(.6+.6*n1.x));
  #endif
  if(uYear.z>0.)mead=paled(mead,uYear.z*(.35+.6*n1.x));
  // forest floor: litter, moss and earth
  vec4 g4=texture(tM,vec3(astray(w/2.56,n1,.9),3.));
  vec3 litter=mix(vec3(.060,.040,.022),vec3(.125,.080,.038),g4.y)*(.6+.8*g4.x),moss=mix(vec3(.045,.085,.014),vec3(.095,.150,.024),n2.y*.6+n3.x*.4);
  float ms=smoothstep(.40,.62,n1.y*.55+n2.x*.45);vec3 woodland=mix(litter,moss,ms);
  vec2 lay=vec2(0.);
  #ifdef LITTER
  float shed=uFloor.x*smoothstep(.22,.62,wood+(n2.x-.5)*.45+(n3.x-.5)*.25)*(1.-smoothstep(120.,400.,d));
  if(shed>0.){
    vec2 at=rel*min(1.,150./max(d,1.));float be=beechAt(at),fi=firAt(at),j=(n1.x-.5)*.5+(n3.y-.5)*.5,damp=smoothstep(.001,.008,wet);
    float layer=fi+j>.5?2.:be+j>.5?1.:0.;vec4 t=leavesAt(w,layer,texture2D(tN,w/32.).x+(n3.x-.5)*.15);
    vec3 lo=layer>1.5?vec3(.030,.020,.013):vec3(.030,.019,.011),hi=layer>1.5?vec3(.092,.062,.038):layer>.5?mix(vec3(.128,.092,.055),vec3(.122,.068,.036),t.y):mix(vec3(.134,.108,.070),vec3(.094,.064,.037),t.y);
    float fresh=smoothstep(.52,.66,uFloor.y)*(1.-smoothstep(.85,1.,uFloor.y));hi*=1.+.35*fresh*vec3(1.,.6,.2);
    vec3 fall=mix(lo,hi,t.x*t.x*.75+t.x*.25)*(.42+.55*n1.y+.42*n0.y)*mix(1.,.68,damp);fall=mix(vec3(dot(fall,vec3(.35,.5,.15))),fall,.86);
    // moss where it is damp and where nothing has buried it: least under beech, whose leaves lie for years, and less once the new leaves are down
    float g=n1.y*.55+n2.x*.45+.10*damp+.05*fi-.07*be-.05*fresh,mo=smoothstep(.0,.10,g-.475-.12*t.x);
    // seedlings and thin moss come up between the leaves around it
    fall=mix(fall,vec3(.046,.066,.020)*(.5+t.x),.55*smoothstep(-.14,.04,g-.475)*(1.-.6*fresh));
    fall=mix(fall,mix(vec3(.026,.044,.011),vec3(.068,.098,.026),n2.y*.4+n3.x*.6)*(.72+.5*t.x),mo);
    woodland=mix(woodland,fall,shed);lay=(t.zw-.5)*1.5*(1.-mo)*shed*(1.-smoothstep(9.,34.,d));ms=mix(ms,mo,shed);
  }
  #endif
  // a far forest is drawn as its canopy: round crowns, lit on one side
  float crowns=smoothstep(uTurf.x*.72,uTurf.x,d);
  float shadeW=smoothstep(.18,.55,wood);
  vec3 alb=mix(mead,woodland,shadeW*(1.-crowns));
  vec2 bump=((n2.zw-.5)*.55+(n3.zw-.5)*.45*(1.-smoothstep(8.,40.,d)))*(1.-smoothstep(40.,220.,d))+(n1.zw-.5)*.30*(1.-smoothstep(300.,1500.,d))+lay*shadeW;
  if(crowns*wood>0.){
    vec4 c1=texture2D(tN,W/71.),c2=texture2D(tN,W/29.+.3);
    if(uLod.z>0.){vec2 q=mat2(.8,-.6,.6,.8)*W;float h=smoothstep(500.,1500.,d);vec4 e1=texture2D(tN,q/173.),e2=texture2D(tN,q.yx/613.);c1=mix(c1,mix(e1,e2,smoothstep(1500.,6000.,d)),h);c2=mix(c2,mix(e2,texture2D(tN,q/2300.),.5),h);} // from the air the same patch of leaves would be seen over and over
    float k=crowns*smoothstep(.10,.42,wood+(c2.x-.5)*.35);
    vec3 can=mix(vec3(.026,.058,.014),vec3(.075,.112,.026),c1.y*.5+c2.x*.5)*(.55+.8*c2.x);
    if(uYear.x>0.){float fir=0.;
      #ifdef LITTER
      fir=smoothstep(.22,.38,uKindQ.x+dot(uKindQ.yz,rel))*uFloor.x;
      #endif
      can=mix(can,mix(turned(can,c2.y,c1.x,.2+.25*c1.w),vec3(.085,.070,.056)*(.55+.8*c2.x),uYear.y*.85),1.-fir);}alb=mix(alb,can,k);bump=mix(bump,(c1.zw-.5)*1.5+(c2.zw-.5)*1.9*(1.-smoothstep(900.,3000.,d)),k);
  }
  // beside a way the grass is trodden thin and pale
  {float verge=smoothstep(.006,.10,given)*(1.-smoothstep(.27,.33,given));if(verge>0.)alb=mix(alb,mix(alb,mix(vec3(.120,.096,.050),vec3(.165,.150,.066),n3.y),.75)*(.75+.5*n3.x),verge*smoothstep(.30,.62,n2.y*.4+n3.x*.3+verge*.45)*(1.-shadeW*.5));}
  // soil shows where it is steep or worn
  float steep=smoothstep(.80,.66,n.y+(n2.x-.5)*.12);
  vec3 soil=mix(vec3(.085,.058,.034),vec3(.150,.105,.062),n2.y)*(.6+.8*g4.x);alb=mix(alb,soil,steep*.55);
  // earth that people keep bare: dug fields, which show their crop from far off, and trodden ways
  float dug=smoothstep(.05,.13,bare1)*(1.-smoothstep(.27,.36,bare1))*smoothstep(.72,.9,n.y);
  if(dug>0.){float path=smoothstep(.17,.21,bare1);vec3 e=mix(vec3(.095,.066,.040),vec3(.185,.140,.090),n2.x*.5+n3.x*.5)*(.65+.7*g4.x);
    vec3 crop=uTurf.w<1.?mix(vec3(.060,.110,.026),vec3(.115,.150,.040),n2.y):mix(vec3(.30,.225,.075),vec3(.42,.32,.12),n2.y);float far=smoothstep(12.,60.,d);vec3 field=mix(e,crop,min(uTurf.w,1.)*(.8*far+.15));
    for(int i=0;i<12;i++){vec4 A=uPlotA[i],B=uPlotB[i];if(B.x<=0.)break;vec2 q=rel-A.xy;q=vec2(q.x*A.z-q.y*A.w,q.x*A.w+q.y*A.z);q=bent(q,B.xy,uPlotC[i]);if(abs(q.x)>B.x+1.5||abs(q.y)>B.y+1.5)continue;
      vec4 S=B.w<0.?uSoil[3]:uSoil[int(courseOf(B.z>0.?floor((q.x+B.x)/B.z):0.,B.w)+.5)];
      float row=q.x*6.6139,near=1.-smoothstep(25.,70.,d),clod=n3.x*.6+g4.x*.4;
      vec3 gr=mix(vec3(.050,.095,.022),vec3(.105,.150,.038),n2.y),st=mix(vec3(.27,.205,.075),vec3(.40,.31,.125),n2.y);
      field=e*(1.-.22*S.z)*(1.+near*S.z*.34*sin(row+n2.x*2.));
      field=mix(field,gr,S.x*(.15+.75*far));field=mix(field,st*(.75+.5*clod),S.y*(.42+.48*far));field=mix(field,mead,S.w*smoothstep(.25,.6,n2.x*.5+n3.y*.35+S.w*.35));
      bump+=vec2(A.z,-A.w)*cos(row+n2.x*2.)*near*S.z*.55;break;}
    alb=mix(alb,mix(field,e*1.25,path),dug);shadeW*=1.-dug;}
  // trodden earth where a roof keeps the rain off
  if(d<20.){float in1=smoothstep(.3,.7,keptBare(rel)+(n3.x-.5)*.5);if(in1>0.){alb=mix(alb,mix(vec3(.084,.052,.027),vec3(.158,.105,.059),n2.x*.5+n3.x*.5)*(.65+.7*g4.x),in1);shadeW*=1.-in1;}}
  // what lies loose stands up from the ground: small stones and clods, dead leaves, and the grass in tufts with earth between them
  float leaf=0.;
  #ifdef LITTER
  leaf=shed*shadeW; // there the leaves have a relief of their own
  #endif
  if(d<50.&&leaf<1.){float by=(1.-leaf)*(1.-smoothstep(14.,50.,d)),bare2=max(dug,shadeW*(1.-ms*.75)*(1.-crowns));vec4 n5=texture2D(tN,astray(w*1.5,n2,1.));
    float tuft=(1.-max(dug,shadeW))*(1.-steep);bump+=((g4.zw-.5)*(2.3*bare2+.4*tuft)+(n5.zw-.5)*(.9-.4*bare2))*by;
    alb*=mix(1.,mix(.50+1.0*n5.x,.84+.32*g4.x,bare2),by);alb=mix(alb,soil*1.15,tuft*by*.55*smoothstep(.50,.30,n5.x*.6+n3.x*.4));}
  // living rock, seen from whichever side it faces, with green on its ledges
  float cover=max(smoothstep(.22,.55,bare1+(n2.x-.5)*.35),smoothstep(.70,.52,n.y+(n1.x-.5)*.16));vec3 nr=n;
  float snow=0.;
  if(uSnow.w>0.){snow=snowOn(rel,y-n.z*30.,n.y);if(snow>0.){ // less of it on trodden ways, under trees, and on the crowns of a far forest than between them
    float feet=smoothstep(.09,.17,bare1)*(1.-smoothstep(.33,.45,bare1))*smoothstep(.26,.44,n3.x*.6+bare1);snow*=1.-.92*feet;alb*=1.-.45*feet;snow*=1.-.30*shadeW*(1.-crowns);snow*=1.-.55*crowns*smoothstep(.10,.42,wood);}}
  else snow=smoothstep(uTurf.y,uTurf.y+260.,y+(n1.x-.5)*160.)*smoothstep(.52,.74,n.y);
  cover=max(cover,smoothstep(uTurf.y-150.,uTurf.y+110.,y+(n0.x-.5)*420.+(n1.y-.5)*160.-max(n.y-.72,0.)*300.)); // stones win slowly, last where it is flat
  if(cover>.003){
    vec3 dx=dFdx(vP),dy=dFdy(vP),wp=vec3(w.x,y,w.y),bl=pow(abs(n),vec3(3.));bl/=bl.x+bl.y+bl.z;
    vec4 X=textureGrad(tM,vec3(wp.zy/14.,2.),dx.zy/14.,dy.zy/14.),Z=textureGrad(tM,vec3(wp.xy/14.,2.),dx.xy/14.,dy.xy/14.),Y=textureGrad(tM,vec3(wp.xz/8.,3.),dx.xz/8.,dy.xz/8.);
    vec4 X2=textureGrad(tM,vec3(wp.zy/61.,2.),dx.zy/61.,dy.zy/61.),Z2=textureGrad(tM,vec3(wp.xy/61.,2.),dx.xy/61.,dy.xy/61.);
    float fa=smoothstep(500.,2600.,d);X=mix(X,vec4(.5),fa*.7);Z=mix(Z,vec4(.5),fa*.7);X2=mix(X2,texture2D(tN,vec2(W.y/900.,y/310.)).xyzw*vec4(1.,1.,1.,1.),fa);Z2=mix(Z2,texture2D(tN,vec2(W.x/900.,y/310.)),fa);
    float hh=X.x*bl.x+Z.x*bl.z+Y.x*bl.y,tt=X.y*bl.x+Z.y*bl.z+Y.y*bl.y,b2=(X2.y*bl.x+Z2.y*bl.z)/max(bl.x+bl.z,.05);
    vec3 stone=mix(vec3(.105,.098,.088),vec3(.335,.315,.275),tt)*(.45+.8*hh)*(.62+.7*b2);
    float streak=mix(texture2D(tN,vec2((W.x-W.y)/37.,y/210.)).x,texture2D(tN,vec2((W.x-W.y)/690.+n1.x*.12,y/1500.)).x,smoothstep(200.,1100.,d));stone*=.55+.70*streak;
    float ms2=smoothstep(.42,.72,n.y*.75+hh*.30+(n1.y-.5)*.55)*(1.-smoothstep(uTurf.y-300.,uTurf.y,y));stone=mix(stone,mix(moss,mead,.5)*1.1,ms2);
    alb=mix(alb,stone,cover);float k=1.5*(1.-smoothstep(160.,900.,d))*(1.-.75*ms2);
    nr=normalize(n+k*(vec3(0.,X.w-.5,X.z-.5)*bl.x+vec3(Z.z-.5,Z.w-.5,0.)*bl.z+vec3(Y.z-.5,0.,Y.w-.5)*bl.y)+1.1*(vec3(0.,X2.w-.5,X2.z-.5)*bl.x+vec3(Z2.z-.5,Z2.w-.5,0.)*bl.z)*(1.-smoothstep(1200.,5000.,d)));
  }
  if(snow>0.){vec2 sl;alb=mix(alb,snowSkin(rel,d,sl),snow);bump=mix(bump,sl,snow);}
  // banks: stones and dark mud
  float gloss=0.;
  if(wet>.01){vec4 g3=texture(tM,vec3(w/4.,3.));float k=smoothstep(.05,.45,wet+(g3.x-.4)*.3);
    vec3 peb=mix(vec3(.10,.095,.085),vec3(.30,.28,.24),g3.y)*(.35+.9*g3.x);alb=mix(alb,peb*mix(1.,.55,smoothstep(.3,.9,wet)),k);bump=mix(bump,(g3.zw-.5)*2.2*(1.-smoothstep(50.,170.,d)),k);gloss=k*.6;}
  gloss=max(gloss,uTurf.z*.5);alb*=1.-.30*uTurf.z;
  n=normalize(mix(normalize(n+vec3(bump.x,0.,bump.y)),nr,cover*(1.-snow*.7)));cover=max(cover,snow); // light on it is not green, as it is between blades of grass
  vec3 L=uLight;float nl=dot(n,L),sh=softSand(rel,y);if(sh>0.)sh*=builtShadow(vP,vec3(a.x,n.y,a.y));
  // under trees the sky is mostly leaves
  float roof=1.-.62*shadeW*(1.-crowns)*(1.-cover*.5);
  vec3 c=alb*uLightCol*sh*(sat(nl)*.30+sat((nl+.3)/1.3)*.06);
  float gz=pow(1.-max(dot(n,V),0.),4.)*sat(dot(-V,L)*.5+.5);c+=alb*vec3(1.5,1.4,.6)*uLightCol*sh*gz*.16*(1.-cover);
  vec3 am=mix(uAmbSide*mix(vec3(1.),vec3(.8,1.,.62),1.-cover),uAmbUp,sat(n.y*.5+.5*n.y*n.y));
  c+=alb*(am*.44*roof+uLightCol*mix(vec3(.045,.060,.020),vec3(.042,.046,.056),snow)*max(uLight.y,.05))*under(vP);c+=alb*flash(n);
  if(gloss>0.){vec3 h=normalize(L+V);c+=uLightCol*sh*pow(sat(dot(n,h)),50.)*gloss*.12;c+=skyAt(reflect(-V,n))*pow(1.-sat(dot(n,V)),4.)*gloss*.25;}
  gl_FragColor=vec4(film(air(c,vP)),1.);
}`;

// Plants that the graphics card puts out by itself: tiles of ground round the eye, each with so many plants at places
// worked out from the tile and a number, standing at the height and in the density the ground says.
export const coverV = /* glsl */ `
${COMMON}
${SNOW_V}
${WIND}
${ROOF}
uniform float uHorizon,uCell,uTell;uniform int uPer;uniform vec4 uReach,uSize; // reach: gone before, full from, thinning from, gone | size: least, most, width, lift
uniform sampler2D tTile;uniform vec3 uGrazed[5];uniform sampler2D tTrod;uniform vec3 uTrod;
${FRAYED}
#ifdef TURFY
${MEAD}
uniform vec4 uYear;varying vec3 vG;
#endif
uniform float uAsk;attribute float aWhich; // which tile and which place in it; uAsk above 0: nothing is drawn, only asked which places have a plant (rooted.js)
attribute vec4 aBlade; // how much it bends, how light it is, which way out of the middle it leans, layer
varying vec3 vP,vN;varying vec4 vU;varying vec4 vC;varying float vSn;
uint mixi(uint h){h=(h^(h>>13u))*1274126177u;h=(h^(h>>15u))*2246822519u;return h^(h>>16u);}
vec4 rnd(ivec2 c,int k){uint h=uint(c.x)*374761393u^uint(c.y)*668265263u^uint(k)*1442695041u;uint a=mixi(h),b=mixi(h+977u);return vec4(a&65535u,a>>16u,b&65535u,b>>16u)/65535.;}
void main(){
  int q0=int(aWhich+.5),t=q0>>12,k=q0&4095;if(uAsk>0.){t=gl_InstanceID/uPer;k=gl_InstanceID-t*uPer;}
  EVERY
  vec4 T=texelFetch(tTile,ivec2(t,0),0);
  vec4 r=rnd(ivec2(T.zw),k);vec2 rel=T.xy+r.xy*uCell;float d=length(rel);
  vec4 r2=rnd(ivec2(T.zw)+77,k);
  float g=groundAt(rel,int(lodAt(rel)))-uCam.y;vec4 a=clipTex(tA,rel);float ny=sqrt(max(0.,1.-a.x*a.x-a.y*a.y));
  float wood=max(a.w,0.),wet=max(0.,-a.z),rock=max(0.,a.z);vec2 w=uCamMod+rel,W=uCam.xz+rel;float given=rock;rock=frayed(rock,w,d); // below 0 is sand, on a map that has both; given: how bare it is before its edge is frayed
  float want=1.,tint=.5,tall=1.;
  vec4 m=textureLod(tN,w/64.,0.),m2=textureLod(tN,w/16.,0.);
  GROWS
  want*=1.-sat(-a.w*1.6);
  if(uAsk>0.){int n=gl_InstanceID+int(uAsk)-1;gl_PointSize=1.;vP=vec3(r.xy,r2.w);vN=vec3(0.);vU=vC=vec4(0.);vSn=0.;
    gl_Position=r.w>want*1.15+.01?vec4(0.,0.,2.,1.):vec4((float(n%256)+.5)/128.-1.,(float(n/256)+.5)/32.-1.,0.,1.);return;}
  for(int i=0;i<5;i++)if(uGrazed[i].z>0.)tall*=mix(1.,.24+.3*step(.93,r2.w),1.-smoothstep(uGrazed[i].z*.8,uGrazed[i].z*1.05,length(W-uGrazed[i].xy)+(m2.y-.5)*4.)); // bitten off, but for a tuft here and there that nobody likes, and longer under the fence
  vSn=snowOn(rel,g+uCam.y,1.);tall*=1.-.62*vSn;
  float fade=smoothstep(uReach.x,uReach.y+.001,d)*(1.-smoothstep(uReach.z,uReach.w,d*(.86+.28*r2.w)));
  float s=mix(uSize.x,uSize.y,r.z*r.z*.6+r.z*.4)*tall*fade;
  if(r.w>want||s<.03||roofOver(rel)>-1e5){gl_Position=vec4(0.,0.,2.,1.);vP=vN=vec3(0.);vU=vC=vec4(0.);return;}
  float an=r2.x*6.2831853,c=cos(an),q=sin(an);vec3 p=position*vec3(uSize.z*s,s,uSize.z*s);p.xz=mat2(c,-q,q,c)*p.xz;
  vec3 nn=normal;nn.xz=mat2(c,-q,q,c)*nn.xz;
  // slope, wind, and whoever pushes through
  vec3 up=normalize(vec3(a.x,ny,a.y));p.xz+=up.xz*p.y*.5;p.y-=dot(position.xz*uSize.z*s,a.xy)*.0;
  float gu=gustAt(w),b=aBlade.x*s,air_=breath();
  // bent by the gust, swinging back and forth with what stands beside it, and each with a tremble of its own
  vec2 lean=uBreeze.xy*(bow(gu)+.16*sin(uTime*1.9-dot(W,uBreeze.xy)*.9+r2.y*1.5))*air_+vec2(sin(uTime*(2.1+r2.y)+r.x*40.),cos(uTime*(1.7+r2.z)+r.y*40.))*.09*air_;
  #ifdef STIFF
  lean*=.6;
  #endif
  float laid=0.;vec2 off=rel-uMan.xz;float dm=length(off);if(uMan.w>0.&&dm<1.1)lean+=off/max(dm,.05)*1.5*(1.-smoothstep(.15,1.1,dm))*step(abs(g-uMan.y),1.5);
  // what was walked through lies, and the heads of the blades point the way the walker went
  if(uTrod.z>0.&&max(abs(rel.x),abs(rel.y))<uTrod.y){vec4 q=textureLod(tTrod,W*uTrod.x,0.);if(q.z>.01){float f=q.z*(.86+.14*r2.y);
    #ifdef STIFF
    f*=1.-smoothstep(.9,1.6,s);
    #else
    f=smoothstep(0.,.8,f);
    #endif
    laid=f;float y=max(p.y,0.);p.y-=y*.88*f;p.xz+=(q.xy-.502)*2.*y*.95*f;lean*=1.-f;}}
  p.xz+=lean*b;p.y-=dot(lean,lean)*b*.35;
  #ifdef TURFY
  {vec4 n0=textureLod(tN,w/256.,0.),n1=textureLod(tN,astray(w/64.,n0,.3),0.);vG=meadow(n0,n1,textureLod(tN,astray(w/8.,n0,1.1),0.),textureLod(tN,W/1900.,0.));
    vG=mix(vG,dot(vG,vec3(.42,.52,.06))*vec3(1.62,1.20,.52),uYear.z*(.35+.6*n1.x));}
  #endif
  vP=vec3(rel.x,g+uSize.w*s,rel.y)+p;vN=normalize(mix(up,nn,uTell));vU=vec4(uv,aBlade.w,aBlade.y);vC=vec4(tint,wood,mix(1.,.5,smoothstep(.2,.6,wood))*(1.+.5*laid+(gu-.57)*air_),wet); // laid flat it shines, and where a gust runs through it
  vec4 mv=viewMatrix*vec4(vP,1.);gl_Position=projectionMatrix*mv;
}`;
// Blades and flowers have no picture on them; the sun is looked up once a corner, not once a dot.
const cheapSun = /* glsl */ `float s0=softSand(vP.xz,vP.y+uCam.y);if(s0>0.)s0*=builtShadow(vP,vec3(0.,1.,0.));vS=s0;`;
export const bladeV = coverV
  .replace('varying vec4 vC;', 'varying vec4 vC;varying float vS;')
  .replace(/\}$/, cheapSun + '}');
export const bladeF = /* glsl */ `
${FRAG}
${SEASON}
${LEAF}
varying vec3 vP,vN;varying vec4 vU,vC;varying float vS,vSn;
#ifdef TURFY
varying vec3 vG;
#endif
void main(){
  vec3 V=-normalize(vP),n=normalize(vN);float h=vU.w,low=.35;
  vec3 lo=mix(vec3(.022,.042,.012),vec3(.042,.055,.018),vC.x),hi=mix(vec3(.076,.132,.036),vec3(.205,.200,.080),vC.x);
  vec3 alb=mix(lo,hi,h);alb=mix(alb,mix(vec3(.05,.10,.03),vec3(.16,.21,.07),h),vC.w);
  alb=paled(alb,uYear.z*mix(.55+.4*vC.x,1.25,smoothstep(.02,.1,vC.w)));
  #ifdef TURFY
  // at its foot it is the colour of the ground it stands in, and only its upper half its own
  alb=mix(vG*.80,mix(vG*1.25,alb*1.05,.55),smoothstep(.05,.85,h));low=.62;
  #endif
  PETAL
  alb=mix(alb,vec3(.54,.58,.65),vSn*(.25+.6*h));
  gl_FragColor=vec4(film(air(leafLight(alb,n,V,vS,(low+(1.-low)*h)*vC.z,.9),vP)),1.);
}`;

// Anything with leaves painted on it. The paint: r light and dark, g towards yellow, a the shape.
export const LEAVES = /* glsl */ `
uniform sampler2DArray tL;
// The shape keeps its size however far away it is, and its edge is one dot wide.
float cut(vec4 t,vec2 uv){vec2 dx=dFdx(uv*512.),dy=dFdy(uv*512.);float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))+1e-6));float a=t.a*(1.+lod*.22);return a;}
`;
export const frondF = /* glsl */ `
${FRAG}
${SEASON}
${LEAF}
${LEAVES}
varying vec3 vP,vN;varying vec4 vU,vC;varying float vSn;
void main(){
  vec4 t=texture(tL,vec3(vU.xy,max(vU.z,0.)));float d=length(vP);if(vU.z>-.5&&cut(t,vU.xy)<.45||d<3.&&hash12(gl_FragCoord.xy+3.)>smoothstep(1.3,3.,d))discard;
  #ifdef RAGGED
  if(vU.z>-.5&&vU.z<1.5&&length(vU.xy-.5)+(texture2D(tN,vU.xy*.45+vP.y*.02+vU.w*.7).x-.5)*.75+(t.g-.4)*.12>.36)discard; // a torn edge, or one sees that a bush is made of round pictures
  #endif
  vec3 V=-normalize(vP),n=normalize(vN);n=normalize(n+vec3(t.g-.5,0.,t.r-.5)*.5);
  float s=softSand(vP.xz,vP.y+uCam.y);if(s>0.)s*=builtShadow(vP,vec3(0.,1.,0.));
  vec3 alb=mix(vec3(.012,.030,.008),vec3(.080,.128,.036),t.r)*mix(vec3(.85,.95,1.1),vec3(1.45,1.1,.7),t.g*min(vC.x,1.))*(.7+.6*min(vC.x,1.));
  if(vC.x>1.)alb=mix(alb,dot(alb,vec3(.4,.5,.1))*vec3(2.3,1.12,.42),min(vC.x-1.,1.)); // above 1 it has withered
  PETAL
  #ifdef SHEDS
  if(vU.z>-.5){if(texture2D(tN,vU.xy*1.3+vP.y*.03+vC.x).y<uYear.y*.8)discard;alb=turned(alb,fract(vC.x*7.),t.g,.38);}
  #endif
  if(vU.z<-.5)alb=vec3(.070,.050,.034)*(.6+.8*vU.y);
  alb=mix(alb,vec3(.54,.58,.65),vSn*smoothstep(.35,.95,n.y+(t.r-.5)*.8)*.75);
  gl_FragColor=vec4(film(air(leafLight(alb,n,V,s,(.4+.6*vU.w)*vC.z,.8),vP)),1.);
}`;

// A spray that has lost its leaves shows its bare twigs instead. Needles, palm fronds and ivy stay.
const FALLEN = /* glsl */ `
uniform vec4 uYear;
float layerNow(vec4 leaf,float old,float own){return leaf.z<-.5||leaf.z>1.5&&leaf.z<4.5||leaf.z>6.5&&leaf.z<7.5||fract(old*7.31+own*3.7)>=uYear.y?leaf.z:6.;}`;
// Trees, bushes and climbers: bark and leaves in one mesh. aLeaf: picture x, y, which picture (below 0: bark), how much it sways.
const TREEHEAD = /* glsl */ `
${COMMON}
${WIND}
uniform float uHorizon;
#ifdef FOREST
uniform vec3 uFrom;attribute vec4 aAt,aHow; // where, how big | which way, colour, near edge, far edge of where this one is drawn
#endif
attribute vec4 aLeaf;attribute vec2 aTone; // how deep inside the crown, how old
varying vec3 vP,vN;varying vec4 vL;varying vec4 vT;
#ifdef CUT
uniform vec2 uOwn;varying vec3 vO; // its colour and size, for one that is drawn by itself and was one of the forest before
#endif
${FALLEN}
vec3 stand(out float tone){
  vec3 p=position,n=normal;tone=.5;float s=1.;
  #ifdef FOREST
  s=aAt.w;float c=cos(aHow.x),q=sin(aHow.x);p.xz=mat2(c,-q,q,c)*p.xz;n.xz=mat2(c,-q,q,c)*n.xz;vec3 at=aAt.xyz+uFrom;tone=aHow.y;p=p*s+at;vec2 w=uCamMod+at.xz;
  #else
  vec4 wp=modelMatrix*vec4(p,1.);p=wp.xyz;n=mat3(modelMatrix)*n;vec2 w=uCamMod+p.xz;
  #ifdef CUT
  vO=position;tone=uOwn.x;s=uOwn.y;w=uCamMod+modelMatrix[3].xz;
  #endif
  #endif
  float g=gustAt(w+position.y*.8),f=aLeaf.w;
  // (the numbers beside w go round whole times in 512 m) the whole tree swings slowly, each in its own time; its boughs rise and fall on it; its leaves tremble
  float e=breath(),own=tone*6.28+dot(w,vec2(.1472622,.0981748)),far=f*s*e;
  p.xz+=(uBreeze.xy*(bow(g)+.24*sin(uTime*1.25+own))+vec2(-uBreeze.y,uBreeze.x)*.13*sin(uTime*.83+own*1.7))*far*.9;
  p.y+=.16*far*sin(uTime*1.55+own+position.x*.55+position.z*.4);
  p+=vec3(sin(uTime*2.3+position.x*2.1+position.y),sin(uTime*3.1+position.z*2.7)*.6,cos(uTime*2.6+position.z*1.9))*.05*step(0.,aLeaf.z)*(.2+g*e)*s;
  vN=n;return p;
}`;
export const treeV = /* glsl */ `
${TREEHEAD}
${SNOW_V}varying float vSn;
void main(){
  float tone;vP=stand(tone);vL=aLeaf;vL.z=layerNow(aLeaf,aTone.y,tone);vT=vec4(aTone,tone,1.);vSn=snowOn(vP.xz,vP.y+uCam.y,1.);
  #ifdef FOREST
  vec3 at=aAt.xyz+uFrom;float d=length(at*vec3(1.,uLod.z,1.));vT.w=min(smoothstep(aHow.z,aHow.z+6.,d)+step(aHow.z,0.),1.-smoothstep(aHow.w-6.,aHow.w,d));
  if(vT.w<=0.){gl_Position=vec4(0.,0.,2.,1.);return;}
  #endif
  if(aLeaf.z<0.)vL.xy=vec2(aLeaf.x,position.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
export const treeF = /* glsl */ `
${FRAG}
${SEASON}
${LEAF}
${LEAVES}
varying vec3 vP,vN;varying vec4 vL;varying vec4 vT;varying float vSn;uniform vec3 uTintA,uTintB;
#ifdef BARK
uniform vec3 uBark; // for trees whose bark is not brown
#endif
#ifdef CUT
// Where somebody has begun to fell it (notch.js). uCut: which side, how far from the middle the cut ends, how high. uOpen: how fast it opens upwards and
// downwards, where the bark is. uWood: the middle of the trunk, how thick, how long ago. uFoot: below this there is nothing any more.
uniform vec4 uCut[3],uWood;uniform vec3 uOpen[3];uniform float uFoot;varying vec3 vO;
float gone(vec3 p){float g=-9.;for(int i=0;i<3;i++){vec4 c=uCut[i];float e=dot(p.xz-uWood.xy,c.xy),h=p.y-c.w;if(e<uOpen[i].z*1.3)g=max(g,e-c.z-(h>0.?h*uOpen[i].x:-h*uOpen[i].y));}return g;}
vec3 bareWood(vec3 p,vec3 k){ // rings round the middle, darker at the heart, a mark for every stroke; grey after a year in the rain
  float r=length(p.xz-uWood.xy),f=fwidth(r)*80.;vec3 c=mix(vec3(.34,.20,.105),vec3(.56,.41,.235),smoothstep(.45,.62,r/uWood.z+.12*(k.x-.5)));
  c*=(1.-.13*(1.-sat(f*.5))*sat(sin(r*330.+k.y*9.)*.5+.5))*(.72+.5*k.z);return mix(c,vec3(.215,.20,.18)*(.6+.7*k.y),uWood.w);}
#endif
void main(){
  float d=length(vP);if(vT.w<.999&&hash12(gl_FragCoord.xy)>vT.w)discard;
  vec3 V=-vP/d,n=normalize(vN);float s,y=vP.y+uCam.y;
  #ifdef CUT
  float torn=0.;
  if(vL.z<0.){
    if(vO.y<uFoot)discard;float cut=gone(vO);vec3 k=texture2D(tN,vec2(vO.x+vO.z,vO.y)*2.3).xyz;
    if(vL.z<-1.5){if(cut>.004)discard;
      vec3 b=normalize(cross(vec3(0.,1.,0.),n)+1e-4),t=cross(n,b),m=texture2D(tN,vec2(vL.x*.9,vT.y*3.5)).xyz;
      // where the axe went in, stroke beside stroke, none quite like the last
      vec2 q=vec2(vL.x*(1.3+1.1*m.z),vT.y*9.+.9*sin(vL.x*2.3+vT.y*4.)+.35*m.y);q.x+=hash12(floor(q.yy)+3.)*5.+.3*m.x;float h=hash12(floor(q)+7.),e=fract(q.y);n=normalize(n+b*((h-.5)*.55+(m.x-.5)*.6)+t*((e-.5)*.5+(m.z-.5)*.5));
      s=softSand(vP.xz,y);if(s>0.&&dot(vN,uLight)>-.1)s*=builtShadow(vP,normalize(vN));vec3 alb=bareWood(vO,m)*(.82+.24*h)*(.80+.20*smoothstep(0.,.25+.3*h,e));alb=mix(alb,vec3(.54,.58,.65),vSn*smoothstep(.25,.6,n.y));
      vec3 c=alb*uLightCol*s*sat(dot(n,uLight))*.34*(.4+.6*vT.x)+alb*(mix(uAmbSide*vec3(.8,1.,.65),uAmbUp,sat(n.y*.5+.5))*.40+uLightCol*.05*max(uLight.y,.05))*(.25+.75*vT.x)+alb*flash(n);
      gl_FragColor=vec4(film(air(c,vP)),1.);return;}
    if(cut>0.)discard;torn=smoothstep(-.05,-.022,cut+.05*(k.x-.5)); // the bark is torn off a little round it
  }
  #endif
  if(vL.z<0.){ // bark, and the moss that likes its foot and the side the midday sun (+z) never dries; it stays there whatever the hour
    vec4 k=texture(tM,vec3(vL.x*4.+.05*sin(vL.y*1.3),vL.y/11.,2.)),n2=texture2D(tN,vec2(vL.x*1.5,vL.y/9.));vec3 b=normalize(cross(vec3(0.,1.,0.),n)+1e-4);
    vec3 alb=mix(vec3(.052,.038,.026),vec3(.165,.128,.092),k.y*.6+k.x*.4)*(.6+.8*k.x);
    #ifdef BARK
    alb*=mix(vec3(1.),uBark,smoothstep(.2,.55,k.x*.5+k.y*.5+.25*n2.y));
    #endif
    float gy=y-groundAt(vP.xz,int(lodAt(vP.xz)));float ms=smoothstep(.46,.70,n2.x*.7+.32*exp(-gy*.35)+.20*n.y-.16*n.z);
    alb=mix(alb,mix(vec3(.018,.036,.008),vec3(.056,.084,.020),k.x),ms*.85);
    #ifdef CUT
    alb=mix(alb,bareWood(vO,k.xyz)*.8,torn);
    #endif
    n=normalize(n+b*(k.z-.5)*1.7+vec3(0.,k.w-.5,0.)*.4);alb=mix(alb,vec3(.54,.58,.65),vSn*smoothstep(.25,.6,n.y));
    s=softSand(vP.xz,y);if(s>0.&&dot(vN,uLight)>-.1)s*=builtShadow(vP,normalize(vN));
    vec3 am=mix(uAmbSide*vec3(.8,1.,.65),uAmbUp,sat(n.y*.5+.5));vec3 c=alb*uLightCol*s*sat(dot(n,uLight))*.34+alb*(am*.40+uLightCol*.05*max(uLight.y,.05))*(.35+.65*vT.x)+alb*flash(n);
    gl_FragColor=vec4(film(air(c,vP)),1.);return;
  }
  vec4 t=texture(tL,vL.xyz);if((vL.z==6.?t.a*1.2:cut(t,vL.xy))<.42||d<1.9&&hash12(gl_FragCoord.xy+3.)>smoothstep(1.2,1.9,d))discard;
  n=normalize(n+vec3(t.g-.5,t.r-.5,.5-t.g)*.7);
  s=softSand(vP.xz,y);if(s>0.)s*=builtShadow(vP+uLight*.35,n);
  vec3 alb=mix(uTintA,uTintB,sat(t.r*1.15-.18+.2*t.g*vT.z))*(.66+.62*vT.z);alb=mix(alb,alb*vec3(1.55,1.10,.55),smoothstep(.60,1.,t.g*.5+vT.y*.6)*.55);
  if(vL.z==6.)alb=mix(vec3(.050,.040,.032),vec3(.125,.105,.085),t.r);else if(vL.z<2.||vL.z==5.||vL.z==8.){if(shed(vL.xy,vT.y,vT.z))discard;alb=turned(alb,vT.z,vT.y*.6+t.g*.4,uTintB.g);}
  float sn=vSn*smoothstep(.05,.6,n.y+(t.r-.5)*.5)*.88;alb=mix(alb,vec3(.54,.58,.65),sn);
  gl_FragColor=vec4(film(air(leafLight(alb,n,V,s*(.35+.65*vT.x),.22+.78*vT.x*vT.x,.85*(1.-sn)),vP)),1.);
}`;
export const treeShadeV = /* glsl */ `
${TREEHEAD}
void main(){float tone;vec3 p=stand(tone);vL=aLeaf;vL.z=layerNow(aLeaf,aTone.y,tone);vP=p;vT=vec4(0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const treeShadeF = /* glsl */ `
precision highp float;precision highp sampler2DArray;
${LEAVES}
varying vec4 vL;void main(){if(vL.z>=0.&&texture(tL,vL.xyz).a<.42)discard;gl_FragColor=vec4(1.);}`;
// The same tree photographed from eight sides, for when it is far away: first its colours, then which way everything faces.
export const photoV = /* glsl */ `attribute vec4 aLeaf;attribute vec2 aTone;varying vec3 vN;varying vec4 vL;varying vec2 vT;${FALLEN}void main(){vL=aLeaf;vL.z=layerNow(aLeaf,aTone.y,.5);if(aLeaf.z<0.)vL.xy=vec2(aLeaf.x,position.y);vT=aTone;vN=mat3(viewMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
export const photoF = /* glsl */ `
precision highp float;precision highp sampler2DArray;uniform sampler2DArray tM;uniform int uWhat;uniform vec3 uTintA,uTintB,uBark;uniform sampler2D tN;
#define sat(x) clamp(x,0.,1.)
${SEASON}
${LEAVES}
varying vec3 vN;varying vec4 vL;varying vec2 vT;
void main(){
  vec3 alb;float ao=vT.x;vec3 n=normalize(vN);
  if(vL.z<0.){vec4 k=texture(tM,vec3(vL.x*4.+.05*sin(vL.y*1.3),vL.y/11.,2.));alb=mix(vec3(.052,.038,.026),vec3(.165,.128,.092),k.y)*uBark;}
  else{vec4 t=texture(tL,vL.xyz);if(t.a<.42)discard;alb=mix(uTintA,uTintB,sat1(max(0.,t.r*1.15-.10)));alb=mix(alb,alb*vec3(1.55,1.10,.55),smoothstep(.60,1.,t.g*.5+vT.y*.6)*.55);
    if(vL.z==6.)alb=mix(vec3(.050,.040,.032),vec3(.125,.105,.085),t.r);else if(vL.z<2.||vL.z==5.||vL.z==8.){if(shed(vL.xy,vT.y,.5))discard;alb=turned(alb,.5,vT.y*.6+t.g*.4,uTintB.g);}n=normalize(n+vec3(t.g-.5,t.r-.5,0.)*.6);}
  gl_FragColor=uWhat==0?vec4(sqrt(alb*2.),1.):vec4(n*.5+.5,ao*.9+.1);
}`.replace('sat1(', 'min(1.,');
export const farTreeV = /* glsl */ `
${COMMON}
${SNOW_V}
${WIND}
uniform vec3 uFrom;uniform float uHorizon;uniform vec4 uKinds[KINDS];uniform vec2 uGone; // for each kind: half width, height, foot | how near and how far they are drawn
#ifdef SHADE
uniform vec3 uToSun;
#endif
attribute vec4 aAt,aHow; // where, how big | which way, colour, kind
varying vec3 vP;varying vec2 vQ;varying vec3 vR;varying vec4 vT;varying float vS;
void main(){
  vec3 at=aAt.xyz+uFrom;float d=length(at*vec3(1.,uLod.z,1.));int kind=int(aHow.z);vec4 K=uKinds[kind];
  #ifdef SHADE
  vec3 to=uToSun;float show=1.;
  #else
  vec3 to=-at;float show=smoothstep(uGone.x,uGone.x+6.,d)*(1.-smoothstep(uGone.y*.86,uGone.y,d*(.92+.16*aHow.y)));
  #endif
  if(aAt.w<=0.||show<=0.){gl_Position=vec4(0.,0.,2.,1.);return;}
  vec2 f=normalize(to.xz);vR=vec3(f.y,0.,-f.x);float az=atan(f.x,f.y)-aHow.x,v=floor(fract(az/6.2831853)*8.+.5);v=mod(v,8.);
  vec2 q=position.xy;vQ=vec2((v+.5+q.x*.5)/8.,(float(kind)+q.y)/float(KINDS));
  vec3 up=vec3(0.,1.,0.);
  #ifndef SHADE
  if(uLod.z>0.){vec3 v=normalize(at);up=normalize(mix(up,normalize(up-v*v.y),smoothstep(.2,.7,-v.y)));} // seen from above it leans back, or there would be nothing to see
  #endif
  vP=at+(vR*q.x*K.x+up*(q.y*K.y+K.z))*aAt.w;vP.xz+=uBreeze.xy*bow(gustAt(uCamMod+at.xz))*breath()*q.y*q.y*.5*aAt.w;
  vT=vec4(aHow.y,show,q.y,0.);
  #ifndef SHADE
  vT.w=snowOn(at.xz,at.y+uCam.y,1.);float y=at.y+K.y*.6*aAt.w;vS=softSand(at.xz,y+uCam.y);if(vS>0.)vS*=mix(1.,builtShadow(at+vec3(0.,K.y*.85*aAt.w,0.),vec3(0.,1.,0.)),.8);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
export const farTreeF = /* glsl */ `
${FRAG}
${LEAF}
uniform sampler2D tPhoto,tFaces;varying vec3 vP;varying vec2 vQ;varying vec3 vR;varying vec4 vT;varying float vS;
void main(){
  vec4 a=texture2D(tPhoto,vQ);if(a.a<.42||vT.y<.999&&hash12(gl_FragCoord.xy)>vT.y)discard;
  #ifdef SHADE
  gl_FragColor=vec4(1.);
  #else
  vec4 k=texture2D(tFaces,vQ)/a.a;a.rgb/=a.a;vec3 q=(k.xyz-.5)*2.,f=vec3(-vR.z,0.,vR.x),n=normalize(vR*q.x+vec3(0.,q.y,0.)+f*q.z+vec3(0.,.001,0.));float ao=sat((k.a-.1)/.9);
  vec3 alb=a.rgb*a.rgb*.5*(.72+.56*vT.x);float sn=vT.w*smoothstep(-.1,.6,n.y)*.85;alb=mix(alb,vec3(.54,.58,.65),sn);float s=vS*mix(.55,1.,vT.z)*(.35+.65*ao);
  gl_FragColor=vec4(film(air(leafLight(alb,n,-normalize(vP),s,.25+.75*ao*ao,.8*(1.-sn)),vP)),1.);
  #endif
}`;

// Stands of trees, further off than those one by one (farwood.js). First their pictures, put together from those of single trees.
export const standV = /* glsl */ `
in vec4 aOne,aTwo;uniform vec2 uCells;out vec2 vQ;flat out float vTone;
void main(){vec2 q=position.xy;vQ=vec2((aTwo.y+.5+q.x*.5)/8.,(aOne.y+q.y)/uCells.y);vTone=aTwo.z;
  vec2 at=vec2((aOne.x+.5+.5*(aOne.z+q.x*aTwo.x))/uCells.x,(aOne.y+q.y*aOne.w/1.12)/uCells.y);gl_Position=vec4(at*2.-1.,.9-1.8*aTwo.w,1.);}`;
export const standF = /* glsl */ `
precision highp float;uniform sampler2D tPhoto,tFaces;in vec2 vQ;flat in float vTone;layout(location=0) out vec4 oPhoto;layout(location=1) out vec4 oFace;
void main(){vec4 a=texture(tPhoto,vQ),k=texture(tFaces,vQ);if(a.a<.42)discard;oPhoto=vec4(a.rgb/a.a*sqrt(.72+.56*vTone),1.);oFace=k/a.a;}`;
// Each stands on the ground as sandV draws it there. tStands: where, how big (0: none), kind, picture and colour in one number.
export const farWoodV = /* glsl */ `
${COMMON}
uniform highp sampler2D tStands;uniform vec3 uFrom;uniform vec4 uBegins;uniform float uTall[KINDS],uWide[RINGS],uEnds[RINGS];attribute vec2 aTile;
varying vec3 vP;varying vec2 vQ;varying vec3 vR;varying vec4 vT;varying float vS;
void main(){
  vec4 A=texelFetch(tStands,ivec2(int(position.z),int(aTile.x)),0);int ring=int(aTile.y);vec2 at=A.xy+uFrom.xz;float d=length(at),tone=fract(A.w);
  vec4 lie=clipTex(tA,at);if(dot(lie.xy,lie.xy)>.52)A.z=0.; // too steep to stand on
  float e=(uLod.z>0.?length(vec3(at.x,groundAt(at,int(lodAt(at)))-uCam.y,at.y)):d)*(.95+.1*tone),show=ring==0?smoothstep(uBegins.x,uBegins.y,e):smoothstep(uEnds[max(ring-1,0)]*.90,uEnds[max(ring-1,0)]*.97,d);show*=1.-smoothstep(uEnds[ring]*(ring==RINGS-1?.75:.93),uEnds[ring],d);
  if(A.z<=0.||show<=0.){gl_Position=vec4(0.,0.,2.,1.);return;}
  vec2 f=-at/d,q=position.xy;vR=vec3(f.y,0.,-f.x);
  vec2 g=at+vR.xz*q.x*uWide[ring]*.7;float c=max(abs(g.x),abs(g.y));int l=int(clamp(ceil(log2(c/23.5)),uLod.x,uLod.y));float s=.25*exp2(float(l)),h=groundAt(g,l),m=l==int(uLod.y)?0.:smoothstep(81.,94.,c/s);if(m>0.)h=mix(h,groundAt(g,min(l+1,int(uLod.y))),m); // either end on the ground under it
  int code=int(A.w),kind=code/LOOKS;float look=float(code-kind*LOOKS+ring*LOOKS);
  vec3 o=vec3(at.x,h-uCam.y-.6,at.y),up=vec3(0.,1.,0.),v=normalize(o);
  up=normalize(mix(up,normalize(up-v*v.y),smoothstep(.2,.7,-v.y)));
  vQ=vec2((look+.5+q.x*.5)/float(LOOKS*RINGS),(float(kind)+q.y)/float(KINDS));
  vP=o+vR*q.x*uWide[ring]+up*q.y*uTall[kind]*A.z;vT=vec4(tone*.6+.2,show,q.y,0.);vS=softSand(at,h+uTall[kind]*.6*A.z);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;

// Moving water. aFlow: which way it runs, how fast, how white it is.
export const waterV = /* glsl */ `
${COMMON}
uniform float uHorizon;attribute vec4 aFlow;varying vec3 vP;varying vec4 vF;varying vec2 vR;attribute vec2 aRun;
void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vF=aFlow;vR=aRun;float d=length(vP.xz);vP.y+=.0009*d;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
export const waterF = /* glsl */ `
${FRAG}
${AURORA}
${SNOW}
${ICE}
varying vec3 vP;varying vec4 vF;varying vec2 vR;uniform sampler2D tGlass;uniform vec4 uGlass; // the picture so far, which water gives back and lets through: its size in dots, how much of it, 1 / tan of half the view
uniform vec2 uTrees; // how high the woods stand round about, how much of the sky they take
uniform sampler2D tStir;uniform vec4 uStir;uniform float uDrops; // ripples.js: rings and wakes, the square they are in, whether there are any; how hard it rains
// White water: threads and lace that break up, never a sheet. p: metres along and across the current, k: how much of it is white
float lace(vec2 p,float k){vec4 a=texture2D(tN,p/vec2(5.2,1.3)),b=texture2D(tN,p/vec2(1.5,.40)+a.zw*.12+.37);
  float web=1.-abs(a.x+b.y-1.)*2.4,bub=b.x*.6+texture2D(tN,p/vec2(.42,.2)).y*.4;return smoothstep(1.02-k*.95,1.30-k*.62,web*.62+bub*.55);}
// Rings where drops fall: every little square has one now and then.
vec3 drops(vec2 w){vec3 o=vec3(0.);for(int i=0;i<2;i++){vec2 q=w*(1.9+1.3*float(i))+float(i)*7.3,c=floor(q);float h=hash12(c),t=uTime*(1.2+.5*h)+h*9.,n=floor(t);t-=n;
  if(hash12(c+n*1.7)>uDrops*.8)continue;vec2 r=q-c-.5-.3*(vec2(hash12(c+n+.3),hash12(c-n))-.5);float d=length(r),e=(d-.05-.32*t)*20.,k=exp(-e*e*.22)*(1.-t);o+=vec3(r/max(d,.01)*sin(e)*k,k*max(cos(e*1.3),0.)*sat(.25-r.y*2.5+.4));}return o;}
void main(){
  float d=length(vP);vec3 V=-vP/d;vec2 w=uCamMod+vP.xz,rel=vP.xz;float y=vP.y+uCam.y;
  int l=int(lodAt(rel));float dep=y-groundAt(rel,l);if(dep<-.4)discard;
  // two sheets of ripples carried along, swapping before they stretch
  vec2 v=vF.xy*vF.z;float go=abs(vF.z),t=uTime*.45,p0=fract(t),p1=fract(t+.5),k=abs(p0*2.-1.);
  vec4 a0=texture2D(tN,(w-v*p0*2.2)/7.+.13*floor(t)),a1=texture2D(tN,(w-v*p1*2.2)/7.+.13*floor(t+.5)+.5),b0=texture2D(tN,(w-v*p0*2.2)/1.9),b1=texture2D(tN,(w-v*p1*2.2)/1.9+.4);
  float riff=smoothstep(.30,.06,dep)*sat(go*1.3-.35);
  vec4 A=mix(a0,a1,k),B=mix(b0,b1,k);float near=1.-smoothstep(12.,90.,d),mid=1.-smoothstep(90.,600.,d),rough=.08+.30*sat(go*.45)+.30*riff+.5*vF.w;
  vec2 bp=((A.zw-.5)*mid*.9+(B.zw-.5)*near*.8)*rough;float white=0.;
  if(uStir.w>0.){vec2 q=(rel-uStir.xy)/uStir.z+.5,m=min(q,1.-q);float in1=smoothstep(0.,.10,min(m.x,m.y));if(in1>0.){float e=1./float(textureSize(tStir,0).x);
    vec4 s0=texture2D(tStir,q),s1=texture2D(tStir,q+vec2(e,0.)),s2=texture2D(tStir,q+vec2(0.,e));vec2 g=vec2(s1.x-s0.x,s2.x-s0.x)/(e*uStir.z)*6.;bp-=g/(1.+3.*length(g))*in1*mix(.35,1.,smoothstep(.02,.40,V.y)); // looked at along the water a small slope already turns the mirror far
    white=s0.z*in1;}}
  vec3 ice=vec3(0.);if(uIce.z*uFreeze>0.){ice=iceAt(uCam.xz+rel,w,y,dep,go);bp=mix(bp,(B.zw-.5)*.05*near,ice.x);white*=1.-ice.x;}
  float ring=0.;if(uDrops>0.&&d<26.){vec3 q=drops(w)*(1.-smoothstep(12.,26.,d));bp+=q.xy*.5;ring=q.z;}
  if(uUnder.x>0.){ // from below: a round window with all the sky and the trees in it, wobbling, and past its edge the water sees itself
    vec3 v=-V,m=-normalize(vec3(bp.x*1.3,1.,bp.y*1.3));if(dot(m,v)>-.02)m=normalize(m-v*(dot(m,v)+.02));vec3 q=refract(v,m,1.333),b=reflect(v,m);b.y=-abs(b.y);
    float open=dot(q,q)>.5?1.-(.03+.97*pow(1.-sat(dot(q,-m)),4.)):0.;vec3 c=waterCol(normalize(b*vec3(1.,.35,1.)))*1.15;
    if(open>0.){q=normalize(vec3(q.x,abs(q.y)+.02,q.z));float edge=uTrees.x*(.55+.9*textureLod(tN,normalize(q.xz+1e-5)*.9,0.).x);
      vec3 up=mix(vec3(.020,.036,.013)*(uAmbUp*1.6+uAmbSide+uLightCol*.16),skyAt(q)+uLightCol*(pow(sat(dot(q,uLight)),420.)*7.+pow(sat(dot(q,uLight)),24.)*.10),smoothstep(edge-.12,edge+.15,q.y));
      c=mix(c,up*mix(vec3(.62,.95,.98),vec3(.86,.95,.72),uPond),open);}
    c=mix(c,vec3(.10,.15,.15)*(uAmbUp*.6+uLightCol*.1),ice.x*.75);c+=skyAt(vec3(0.,1.,0.))*(ring*.2+white*.3);gl_FragColor=vec4(film(air(c,vP)),1.);return;}
  vec3 n=normalize(vec3(bp.x,1.,bp.y));
  float nv=max(dot(n,V),.02),fr=.02+.98*pow(1.-nv,5.);vec3 r=reflect(-V,n);r.y=abs(r.y);
  // what it mirrors: sky, or the woods and slopes along the banks
  float line=uTrees.x*(.55+.9*textureLod(tN,normalize(r.xz+1e-5)*.9+uCam.zx*vec2(.0006,.0004),0.).x);
  vec3 sky=skyAt(normalize(r));if(uAur>0.)sky+=aurora(normalize(vec3(r.x,max(r.y,.031),r.z)));vec3 woods=vec3(.020,.036,.013)*(uAmbUp*1.6+uAmbSide+uLightCol*.16);vec3 mir=mix(woods,sky*vec3(.86,.90,.86),smoothstep(line-.15,line+.17,r.y));
  float s=softSand(rel,y);if(s>0.)s*=builtShadow(vP,vec3(0.,1.,0.));
  // what is under it. Light bends down as it goes in, so even far off one looks at the bed and not along the water; a brook is clear, a pond holds more
  float thick=max(dep,0.)/sqrt(1.-(1.-nv*nv)*.565);vec3 dim=mix(vec3(1.35,.95,1.2),vec3(.44,.25,.36),sat(go*1.6-.25)),tr=exp(-thick*dim);
  float ca=pow(sat(1.-abs(A.x+B.y-1.)*2.6),4.)*near;
  vec3 body=vec3(.014,.032,.024)*(uAmbUp*.7+uLightCol*s*.22*(max(uLight.y,.1)+pow(sat(dot(-V,uLight)),4.)));
  float gl=0.;vec3 seen=vec3(0.),bed=vec3(0.);
  vec3 bent=normalize(vec3(r.x,r.y,r.z));
  if(uGlass.z>0.){
    // far things stand in the picture where the mirrored look would find them; what lies outside it is made up as above
    vec3 q=mat3(viewMatrix)*bent;if(q.z<-.05){vec2 e=q.xy/-q.z*uGlass.w*vec2(uGlass.y/uGlass.x,1.);e.x=clamp(e.x,-.995,.995);gl=uGlass.z*(1.-smoothstep(.80,.99,abs(e.y)))*smoothstep(.0,.03,r.y);seen=texture2D(tGlass,e*.5+.5).rgb;}
    // and what lies in the water, stones, weed and fish, is seen where it is, bent by the ripples
    vec2 at=gl_FragCoord.xy/vec2(textureSize(tGlass,0));at+=clamp((mat3(viewMatrix)*vec3(bp.x,0.,bp.y)).xy*min(dep,1.)*.22*uGlass.w/max(d,1.),-.03,.03);bed=texture2D(tGlass,at).rgb*(1.+.42*ca*s*sat(dep*3.));}
  vec3 c;float fo=0.;
  if(uGlass.z>0.)c=body*(1.-tr.g);
  else{vec4 g=texture(tM,vec3((w+V.xz/max(V.y,.2)*dep*.4)/4.,3.));bed=mix(vec3(.075,.070,.055),vec3(.22,.205,.165),g.y)*(.4+.8*g.x)*(uAmbUp*.40+uLightCol*s*(.17+.40*ca)*max(uLight.y,.1));c=mix(body,bed,tr);}
  c=mix(c,mir,fr*(1.-gl));
  float sg=sat(dot(r,uLight));c+=uLightCol*s*(pow(sg,mix(6000.,140.,sat(rough*1.4)))*3.2*mix(1.,.3,rough)+pow(sg,240.)*.05*(.3+1.4*B.y)); // the sun as itself, and round it what the ripples scatter
  c+=skyAt(vec3(0.,1.,0.))*ring*.30*(1.-ice.x); // the lit side of each ring
  // white where it drops, behind stones, and in threads where it runs thin and fast
  float want=sat(vF.w*.95+white+riff*.42+smoothstep(.10,.0,dep)*sat(go*.7-.15)*.4)*(1.-ice.x);
  if(want>.02&&d<160.){float o=vF.z*2.2;fo=mix(lace(vec2(vR.y-o*p0,vR.x),want),lace(vec2(vR.y-o*p1,vR.x)+4.7,want),k)*sat(want*2.2);}
  else fo=want*.5;
  vec3 fc=vec3(.62,.66,.66)*(uAmbUp*.46+uAmbSide*.15+uLightCol*s*.26*max(uLight.y,.18));
  // ice: clear and dark, then white with air and trodden snow, whitest at an edge
  if(ice.x>0.){float lie=snowOn(rel,y,1.)*.9,wh=sat(max(ice.y,ice.z*.8)*(1.-lie)+lie);vec3 lit=uAmbUp*.46+uAmbSide*.15+uLightCol*s*.26*max(uLight.y,.18);
    fc=mix(mix(vec3(.10,.17,.19),vec3(.50,.58,.63),wh),WHITE,lie)*lit;fo=max(fo*(1.-ice.x),ice.x*(.42+.58*wh)/.88);}
  if(uGlass.z>0.){vec3 o=film(air(c,vP))+bed*pow(tr,vec3(.55))*(1.-fr);o=mix(o,seen*.96,fr*gl);gl_FragColor=vec4(mix(o,film(air(fc,vP)),fo*.88),smoothstep(-.02,.06,dep+.05*fo));}
  else gl_FragColor=vec4(film(air(mix(c,fc,fo*.88),vP)),smoothstep(-.02,.10,dep+.05*fo));
}`;
export const fallF = /* glsl */ `
${FRAG}
varying vec3 vP;varying vec4 vF;varying vec2 vR; // across in metres, down in metres | how far down it is 0..1, how near the edge, seed
void main(){
  float d=length(vP);vec3 V=-vP/d;float run=vR.y-uTime*(5.+.0*vF.x),q=vF.x;
  float a=texture2D(tN,vec2(vR.x/9.+vF.z,vR.y/46.-uTime*.13)).x,b=texture2D(tN,vec2(vR.x/3.1,vR.y/17.-uTime*.42)).y,c1=texture2D(tN,vec2(vR.x/1.1,vR.y/9.-uTime*.95)).x;
  float veil=a*.50+b*.32+c1*.18,edge=smoothstep(0.,.32,vF.y+(b-.5)*.24);
  float dens=smoothstep(.62-.40*vF.w,.80-.18*vF.w,veil+.18*(1.-q))*edge;dens=mix(dens,sat(dens+.55*edge),smoothstep(.12,.0,q));
  float s=softSand(vP.xz,vP.y+uCam.y);if(s>0.)s*=builtShadow(vP,vec3(0.,1.,0.));float to=pow(sat(dot(-V,uLight)*.5+.5),3.);
  vec3 c=mix(vec3(.20,.30,.30),vec3(.72,.77,.78),smoothstep(.30,.75,veil+.15*q))*(uAmbUp*.42+uAmbSide*.22+uLightCol*s*(.10+.16*max(uLight.y,.1)+.22*to));
  gl_FragColor=vec4(film(air(c,vP)),dens*(.94-.25*q*(1.-vF.w)));
}`;
// Spray, banks of cloud against the hills, and mist lying on water: soft shapes that turn to the eye.
export const puffV = /* glsl */ `
${COMMON}
uniform vec3 uFrom;uniform float uHorizon;attribute vec4 aAt,aHow; // where, half width | half height, seed, how thick, how fast it climbs
varying vec2 vQ;varying vec3 vP;varying vec4 vH;varying float vS;
void main(){
  vec3 c=aAt.xyz+uFrom;float life=1.;if(aHow.w>0.){float a=fract(uTime*.09*(.7+.6*aHow.y)+aHow.y*7.);c.y+=aHow.w*a;life=sin(3.14159*a);}
  vec3 v=normalize(c),r=normalize(vec3(-v.z,0.,v.x)),u=vec3(0.,1.,0.);float g=aHow.w>0.?.6+.7*(1.-life*.5):1.;
  vQ=position.xy;vH=vec4(aHow.y,aHow.z*life,aAt.w,aHow.x);vP=c+(r*position.x*aAt.w+u*position.y*aHow.x)*g;vS=softSand(c.xz,c.y+uCam.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
export const puffF = /* glsl */ `
${FRAG}
varying vec2 vQ;varying vec3 vP;varying vec4 vH;varying float vS;uniform float uSoot;
void main(){
  float d=length(vP);vec2 q=vQ,s=vec2(vH.z,vH.w)/260.;vec2 dr=uTime*vec2(.0021,.0004);
  float n=texture2D(tN,q*s*1.1+vH.x*3.+dr).x*.60+texture2D(tN,q*s*3.7+vH.x*5.-dr*1.7).y*.28+texture2D(tN,q*s*10.+vH.x).x*.12;
  float e=1.-smoothstep(.15,1.,length(q)+(n-.5)*.9),a=e*smoothstep(.26,.70,n+.22*e)*vH.y;
  float gy=vP.y+uCam.y-groundAt(vP.xz,int(lodAt(vP.xz)));a*=smoothstep(0.,vH.w*.35,gy)*smoothstep(vH.z*.12,vH.z*.9,d);if(a<.004)discard;
  float up=texture2D(tN,(q+normalize(uLight.xz+1e-4)*.0+vec2(0.,.12))*s*1.1+vH.x*3.+dr).x,lit=sat(.62+(n-up)*2.4+.30*q.y),to=pow(sat(dot(vP/d,uLight)),6.);
  vec3 c=vec3(.86,.88,.90)*(uAmbUp*.46+uAmbSide*.24+uLightCol*vS*(.07+.17*lit+.30*to*(1.-a)))*(1.-uSoot*(.55+.35*n));
  gl_FragColor=vec4(film(air(c,vP)),a);
}`;
// Sun coming down through gaps in the leaves.
export const shaftV = /* glsl */ `
${COMMON}
uniform vec3 uFrom;uniform float uHorizon,uShaft;attribute vec4 aAt;attribute float aSeed;varying vec2 vQ;varying vec3 vP;varying float vA,vY;
void main(){
  vec3 b=aAt.xyz+uFrom,L=normalize(vec3(uLight.x,max(uLight.y,.22),uLight.z));float H=aAt.w,len=H/L.y,w=.35+1.1*fract(aSeed*7.3);
  vec3 m=b+L*len*.5,v=normalize(m),r=normalize(cross(L,v));vQ=vec2(position.x,position.y);vP=b+L*len*position.y+r*position.x*w*(1.+.5*(1.-position.y));vY=aSeed;
  float top=softSand(b.xz,b.y+H*1.25+uCam.y),d=length(b.xz),to=pow(sat(dot(v,L)*.5+.5),3.);
  vA=uShaft*top*(.25+1.6*to)*smoothstep(2.,9.,d)*(1.-smoothstep(55.,95.,d))*smoothstep(.35,.62,textureLod(tN,vec2(aSeed*9.,uTime*.013+aSeed),0.).x);
  gl_Position=vA>.002?projectionMatrix*viewMatrix*vec4(vP,1.):vec4(0.,0.,2.,1.);
}`;
export const shaftF = /* glsl */ `
${FRAG}
varying vec2 vQ;varying vec3 vP;varying float vA,vY;
void main(){float e=1.-vQ.x*vQ.x;e*=e;float n=texture2D(tN,vec2(vQ.x*.16+vY*5.,vY)).x,m=texture2D(tN,vec2(vP.x+vP.z,vP.y)/9.+uTime*.02).y;float a=vA*e*smoothstep(0.,.14,vQ.y)*smoothstep(1.,.45,vQ.y)*(.45+.8*n)*(.6+.7*m);
  vec3 c=uLightCol*vec3(.95,1.,.72)*a*.12*uExp;gl_FragColor=vec4(c/(1.+c),0.);}`;
// Small things in the air: seeds and pollen by day, lights over the grass at dusk.
export const moteV = /* glsl */ `
${COMMON}
attribute vec4 aR;uniform float uPx,uDusky;varying float vA;varying float vK;
void main(){vec3 p=aR.xyz*vec3(36.,1.,36.);float t=uTime*.25+aR.w*50.;p.xz+=vec2(sin(t+aR.x*9.),cos(t*.8+aR.z*9.))*1.6+uWind*uTime*.22*(.6+aR.w);p.xz=mod(p.xz-uCamMod,36.)-18.;
  float g=groundAt(p.xz,0);p.y=g+.25+aR.y*mix(5.,1.7,uDusky)+.35*sin(t*1.7)-uCam.y;float d=length(p),wood=max(0.,clipTex(tA,p.xz).w);
  float blink=pow(sat(.5+.5*sin(uTime*(1.1+aR.x)+aR.w*60.)),3.);vK=uDusky;vA=mix((.16+.55*pow(sat(dot(p/d,uLight)*.5+.5),6.))*softSand(p.xz,p.y+uCam.y)*(1.-uNight),blink*step(aR.w,.35),uDusky)*(1.-smoothstep(12.,18.,length(p.xz)))*smoothstep(.6,2.,d);
  gl_PointSize=uPx*clamp(mix(9.,26.,uDusky)/d,1.3,9.);gl_Position=vA>.01?projectionMatrix*viewMatrix*vec4(p,1.):vec4(0.,0.,2.,1.);}`;
export const moteF = `varying float vA,vK;void main(){float a=exp(-dot(gl_PointCoord-.5,gl_PointCoord-.5)*18.);gl_FragColor=vec4(mix(vec3(1.,.96,.80)*.6,vec3(.72,1.,.30),vK)*a*vA,0.);}`;
// Rain: streaks that fall past the eye.
export const rainV = /* glsl */ `
${COMMON}
${ROOF}
attribute vec4 aR;uniform float uRain;varying float vA;
void main(){const float B=22.;vec3 p=aR.xyz*B;p.y-=uTime*(9.+3.*aR.w);p.xz+=uWind*uTime*2.2;p=mod(p-vec3(uCamMod.x,uCam.y,uCamMod.y),B)-B*.5;
  float g=groundAt(p.xz,0)-uCam.y;vec3 f=normalize(vec3(uWind.x*.22,-1.,uWind.y*.22)),s=normalize(cross(f,normalize(p)));p+=f*position.y*.42+s*position.x*(.0035+.0007*length(p));
  vA=uRain*step(aR.w,uRain*1.2)*(1.-smoothstep(7.,11.,length(p.xz)))*smoothstep(.5,2.,length(p))*step(g,p.y)*step(roofOver(p.xz),p.y+uCam.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const rainF = `${FRAG}
varying float vA;void main(){gl_FragColor=vec4(film(uAmbUp*.55+uLightCol*.05),vA*.30);}`;
export const flakeV = /* glsl */ `
${COMMON}
${ROOF}
attribute vec4 aR;uniform float uRain;varying float vA;varying vec2 vQ;
void main(){const float B=20.;vec3 p=aR.xyz*B;p.y-=uTime*(.8+.6*aR.w);float a=uTime*(.7+aR.w)+aR.x*40.;p.xz+=uWind*uTime*.7+vec2(sin(a),cos(a*.8))*.28;p=mod(p-vec3(uCamMod.x,uCam.y,uCamMod.y),B)-B*.5;
  float g=groundAt(p.xz,0)-uCam.y,d=length(p);vec3 f=p/max(d,.01),s=normalize(cross(f,vec3(0.,1.,.001))),u=cross(s,f);vQ=position.xy;
  vA=uRain*step(aR.z,uRain*1.2)*(1.-smoothstep(7.,10.,length(p.xz)))*smoothstep(.4,1.4,d)*step(g,p.y)*step(roofOver(p.xz),p.y+uCam.y);
  p+=(s*position.x+u*position.y)*(.006+.007*aR.w+.0011*d);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const flakeF = `${FRAG}
varying float vA;varying vec2 vQ;void main(){float r=dot(vQ,vQ);if(r>1.)discard;gl_FragColor=vec4(film(uAmbUp*.75+uLightCol*.10),vA*.85*(1.-r*r));}`;
// Birds: a body and two wings that beat. aWing: how far out on a wing this point is, and which side.
export const birdV = /* glsl */ `
${COMMON}
uniform vec3 uFrom;uniform float uHorizon;attribute vec2 aWing;attribute vec4 aAt,aHow;attribute vec2 aFold; // where, size | which way, climb, lean, wing beat | folded, colour
varying vec3 vN,vP;varying vec2 vK;varying vec3 vC;
void main(){
  vec3 p=position,n=normal,vB=vec3(p.z,n.y,p.y);if(abs(aFold.y-3.)<.5&&p.z>.15&&aWing.x==0.&&abs(p.y-.01)<1e-4)p.z=.17+(p.z-.17)*2.9;bool loot=fract(aFold.y+.05)>.2;float look=floor(aFold.y+.05);if(loot&&p.z<-.28&&aWing.x==0.)p.xy=p.xy*3.4+vec2(0.,-.03);
  // a heron's wings are broad, its neck is drawn in and its legs trail; a vulture is all wing, with hardly a tail
  if(aFold.y>3.5&&aFold.y<5.5){bool her=aFold.y<4.5;if(aWing.x>0.)p.z*=her?1.45:1.8;else if(p.z<-.28)p.z-=her?.07:.0;else if(her&&p.z>.15&&abs(p.y-.01)<1e-4){p.x*=.3;p.z=.17+(p.z-.17)*2.;}else if(!her&&p.z>.3)p.z-=.07;}
  // a crane's wings are long and broad, neck and legs stretched out; a goose has only the neck; a swallow is all wingtip, swept back like a sickle
  if(aFold.y>9.5&&aFold.y<13.5){bool crane=aFold.y<10.5,small=aFold.y>11.5;if(aWing.x>0.)p.z=small?p.z*.62+.36*aWing.x*aWing.x-.04:p.z*(crane?1.35:1.12);else if(p.z<-.28)p.z-=crane?.25:small?-.05:.15;
    else if(p.z>.15&&abs(p.y-.01)<1e-4){if(crane)p.x*=.3;if(!crane&&!small)p.x*=1.3;p.z=.17+(p.z-.17)*(crane?1.9:small?1.7:.8);}}
  float k=aWing.x,b=sin(aHow.w)*(aFold.y>9.5&&aFold.y<11.5?.62:.95),b2=sin(aHow.w-.9)*.7;float open=1.-aFold.x;
  vec3 w=p;k*=.82;float m=min(k,.45),o=max(0.,k-.45);w.x=aWing.y*(.05+m*cos(b)*1.+o*cos(b+b2*.6));w.y+=m*sin(b)+o*sin(b+b2*.6);
  vec3 f=vec3(aWing.y*(.055-.02*k),.045-.05*k,p.z*.6+.10+k*.34);if(k>0.)p=mix(f,w,open);n=k>0.?normalize(vec3(-sin(b)*aWing.y,cos(b),0.)):n;
  // Sitting down it is another shape: rounder, breast up, the head drawn in above it with the bill level, on two legs.
  float sit=aFold.x;if(aWing.y>2.5){p*=sit;p.y+=.17*sit;n=vec3(0.,1.,0.);}
  else{vec3 q=p;q.xy*=k>0.?vec2(1.25,1.):vec2(1.4);float ca=cos(.42),sa=sin(.42);if(p.z<-.2&&k==0.){bool bill=p.z<-.28;q=bill?vec3(p.x*.9,p.y*.9+.128,-.285):vec3(p.x*1.35,p.y*1.25+.135,-.175);}else q=vec3(q.x,ca*q.y-sa*q.z,sa*q.y+ca*q.z);q.y+=.17;p=mix(p,q,sit);}
  float cr=cos(aHow.z),sr=sin(aHow.z),cp=cos(aHow.y),sp=sin(aHow.y),cy=cos(aHow.x),sy=sin(aHow.x);
  #define TURN(v) v=vec3(cr*v.x-sr*v.y,sr*v.x+cr*v.y,v.z);v=vec3(v.x,cp*v.y-sp*v.z,sp*v.y+cp*v.z);v=vec3(cy*v.x+sy*v.z,v.y,-sy*v.x+cy*v.z);
  TURN(p) TURN(n) vP=aAt.xyz+uFrom+p*aAt.w;vN=n;vK=vec2(look,k);if(loot)vB.x-=1.;vC=vB;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
export const birdF = /* glsl */ `
${FRAG}
varying vec3 vN,vP;varying vec2 vK;varying vec3 vC;
void main(){vec3 vB=vC;bool loot=vB.x<-.55;if(loot)vB.x+=1.;vec3 V=-normalize(vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;vec3 alb=vK.x>13.5?(vK.y>0.?mix(vec3(.27,.29,.33),vec3(.045,.047,.055),max(smoothstep(.62,.8,vK.y),smoothstep(.055,.075,vB.x)*(1.-smoothstep(.10,.12,vB.x)))):vB.x<-.285?vec3(.10,.09,.09):vB.x<-.2?vec3(.20,.22,.26):vB.x<-.1?mix(vec3(.05,.16,.11),vec3(.17,.09,.17),smoothstep(-.17,-.11,vB.x)):vB.x>.28?vec3(.05,.05,.06):vec3(.26,.28,.32)):vK.x>12.5?(vK.y>0.?mix(vec3(.36,.385,.42),vec3(.035),smoothstep(.70,.78,vK.y)):vB.x<-.27?vec3(.62,.40,.05):vB.x<-.1||vB.x>.19?vec3(.72,.72,.70):mix(vec3(.72,.72,.70),vec3(.36,.385,.42),step(.02,vB.z))):vK.x>11.5?(vK.y>0.||vB.y>.0?vec3(.018,.026,.062):vB.x<-.17?vec3(.20,.035,.015):vec3(.52,.46,.38)):vK.x>10.5?(vK.y>0.?mix(vec3(.27,.26,.245),vec3(.075,.062,.05),max(smoothstep(.4,.6,vK.y),smoothstep(.0,.06,vB.x))):vB.x<-.29?vec3(.46,.20,.06):vB.x>.12?vec3(.55,.54,.52):vec3(.22,.185,.15))
  :vK.x>9.5?(vK.y>0.?mix(vec3(.34,.35,.365),vec3(.03,.032,.038),max(smoothstep(.45,.6,vK.y),smoothstep(.05,.10,vB.x))):vB.x>.18||vB.x<-.24?vec3(.05,.05,.055):vec3(.33,.34,.355)):vK.x>8.5?mix(vec3(.012,.012,.016),vec3(.030,.022,.016),vK.y):vK.x<.5?mix(vec3(.62,.61,.57),vec3(.10,.10,.11),smoothstep(.62,.8,vK.y)):vK.x<1.5?mix(vec3(.030,.031,.038),vec3(.015),vK.y):vK.x<2.5?mix(vec3(.30,.10,.03),vec3(.03,.10,.16),vK.y):vK.x>7.5?(vK.y>0.?mix(vec3(.47,.30,.14),vec3(.08,.055,.04),smoothstep(.52,.66,vK.y)):vB.x<-.2?vec3(.50,.32,.12):vB.x>.17?vec3(.36,.24,.12):vB.x>-.02&&vB.y<.2?vec3(.07,.045,.03):vec3(.44,.31,.16)):vK.x>5.5?(vK.y>0.?mix(vec3(.20,.17,.13),vec3(.05,.045,.04),smoothstep(.55,.7,vK.y))+vec3(.0,.03,.22)*step(.03,vB.x)*step(.2,vK.y)*step(vK.y,.5):vB.x<-.28?vec3(.45,.36,.06):vB.x<-.17?(vK.x>6.5?vec3(.20,.14,.08):vec3(.015,.09,.045)):vK.x>6.5?vec3(.22,.155,.09):vB.x<-.08?vec3(.12,.05,.03):vB.x>.17?vec3(.05):vec3(.36,.35,.33)):vK.x>4.5?(vK.y>0.?mix(vec3(.20,.125,.065),vec3(.035,.027,.022),max(smoothstep(.5,.62,vK.y),smoothstep(.03,.07,vB.x))):vB.x<-.2?vec3(.55,.48,.38):vB.x>.18?vec3(.04,.03,.025):vec3(.19,.12,.065)):vK.x>3.5?(vK.y>0.?mix(vec3(.21,.24,.27),vec3(.035,.04,.05),smoothstep(.42,.56,vK.y)):vB.x>.18?vec3(.16,.13,.09):vB.x<-.29?vec3(.42,.30,.10):vec3(.36,.38,.40)):mix(vec3(.02,.026,.035),vec3(.66,.65,.61),vK.y>0.?max(smoothstep(.60,.66,vK.y)*(1.-smoothstep(.90,.96,vK.y)),1.-smoothstep(.10,.16,vK.y)):vB.y<.2?smoothstep(-.17,-.14,vB.x)*(1.-smoothstep(.07,.10,vB.x)):0.);
  if(loot&&vK.y==0.&&vB.x<-.27)alb=vec3(.46,.30,.13);float s=softSand(vP.xz,vP.y+uCam.y),nl=dot(n,uLight);vec3 c=alb*(uLightCol*s*(sat(nl)*.34+sat(-nl)*.10*vK.y)+mix(uAmbSide,uAmbUp,sat(n.y*.5+.5))*.40);gl_FragColor=vec4(film(air(c,vP)),1.);}`;

// Small still things on the forest floor, each put down once: fallen boughs, mushrooms, ant hills. aTint: colour, and how willingly it grows moss. aCol: a colour of its own, and how much of the other it takes instead.
export const smallV = /* glsl */ `
${COMMON}
uniform vec3 uFrom;uniform float uHorizon;uniform vec2 uGone;attribute vec4 aCol;attribute vec4 aAt,aHow,aTint; // where, how big | which way, how it leans to x and z, a number of its own
varying vec3 vP,vN,vO;varying vec4 vK;varying vec2 vS;
void main(){
  vec3 at=aAt.xyz+uFrom;float d=length(at),k=1.-smoothstep(uGone.x,uGone.y,d);if(k<=0.){gl_Position=vec4(0.,0.,2.,1.);return;}
  float c=cos(aHow.x),q=sin(aHow.x);mat2 R=mat2(c,-q,q,c);vec3 p=position,n=normal;
  #ifdef ANTS
  float far,turn;vec2 spot;
  if(aCol.x>2.){ // all on one winding way to the food, out on one side of it and home on the other
    float len=aTint.x;far=len*fract(aCol.y+uTime*aCol.z*.06/len);
    float a=far*1.9+aHow.w*40.,b=far*4.7+aHow.w*17.,k=smoothstep(0.,.8,far)*smoothstep(0.,.5,len-far),side=(.28*sin(a)+.12*sin(b))*k,lean=(.53*cos(a)+.56*cos(b))*k;
    turn=atan(lean)+(aCol.z<0.?3.1416:0.);spot=vec2(far,side+sign(aCol.z)*.018+.012*sin(aCol.y*90.+far*11.));
    p*=1.4;p.y+=.02*smoothstep(.7,1.,far); // bigger than those at home, and clear of the ground's unevenness
  }else{far=aCol.x*fract(aCol.y+uTime*aCol.z*.02);turn=aCol.w+.35*sin(far*3.+aCol.y*30.);spot=vec2(cos(turn),sin(turn))*far;}
  vec2 way=vec2(cos(turn),sin(turn));p.xz=mat2(way.x,way.y,-way.y,way.x)*p.xz+spot;p.y+=.60*exp(-dot(spot,spot)*3.4);
  #endif
  p*=aAt.w*k;p.xz=R*p.xz;n.xz=R*n.xz;p.y+=dot(p.xz,aHow.yz);n=normalize(n-vec3(aHow.y,0.,aHow.z)*n.y);
  vP=at+p;vN=n;vO=position*aAt.w;vK=aTint;
  #ifdef ANTS
  vK=vec4(.035,.014,.009,0.);
  #else
  vK.rgb=mix(aCol.rgb,vK.rgb*(.8+.4*aHow.w),aCol.a);
  #endif
  float s=softSand(vP.xz,vP.y+uCam.y);if(s>0.)s*=builtShadow(vP,n);vS=vec2(s,.45+.55*sat(position.y*aAt.w*9.));
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
export const smallF = /* glsl */ `
${FRAG}
uniform sampler2DArray tF;varying vec3 vP,vN,vO;varying vec4 vK;varying vec2 vS;
void main(){
  vec3 n=normalize(vN),V=-normalize(vP);if(dot(n,V)<0.)n=-n;vec3 alb=vK.rgb;
  if(vK.w>.1&&vK.w<.3){vec4 t=texture(tF,vec3(vO.xz*.8,2.));alb*=.35+1.5*t.x;n=normalize(n+vec3(t.z-.5,0.,t.w-.5)*1.1);} // heaped up from needles
  else if(vK.w>0.){vec4 t=texture2D(tN,vO.xz*.9+vO.y*.7);float g=smoothstep(.62,.80,n.y*.35+t.x*.75+vK.w*.12);alb*=.6+.8*texture2D(tN,vec2(vO.x+vO.y,vO.z*.25)*2.3).x;alb=mix(alb,mix(vec3(.022,.034,.009),vec3(.056,.074,.020),t.y),g);}
  float nl=dot(n,uLight);vec3 am=mix(uAmbSide*vec3(.8,1.,.65),uAmbUp,sat(n.y*.5+.5));
  vec3 c=alb*uLightCol*vS.x*(sat(nl)*.34+sat((nl+.4)/1.4)*.05)+alb*(am*.30+uLightCol*.05*max(uLight.y,.05))*vS.y+alb*flash(n);
  gl_FragColor=vec4(film(air(c,vP)),1.);
}`;
