// How wounds and blood are drawn on people: put into the shaders of glsl-folk.js where GORE is defined, with what gore.js writes for each of them. CLEFT is the body
// that is cut part of the way through (partway.js): it is drawn once for each piece, and of each only what is on its side of the cuts. Where one looks into it past a
// cut, at the back of its skin, one sees the flesh in the plane of that cut instead.
export const goreV = /* glsl */ `
#ifdef GORE
uniform highp sampler2D tGore;flat varying float vGore; // whose row, or below 0 for somebody who is clean
// A bone that is broken where there is no joint (crushed.js): what is beyond the break of the bone that carries this point turns away, and it swells round it.
void mashed(int row,float host,vec3 p0,inout vec3 p,inout vec3 n){
  int m=int(texelFetch(tGore,ivec2(4,row),0).y+.5);for(int i=0;i<2;i++){if(i>=m)return;vec4 C=texelFetch(tGore,ivec2(36+i*3,row),0);
    vec4 A=texelFetch(tGore,ivec2(37+i*3,row),0),K=texelFetch(tGore,ivec2(38+i*3,row),0);if(p0.x*C.x<0.||C.y>.86&&abs(p0.x)<.165)continue;float y=p0.y-C.y,s=K.x*exp(-y*y/(y>0.?.003:.0075));
    p+=n*A.w*.42*s*(1.+.35*sin(p0.y*61.+p0.z*40.+C.y*90.));
    if(K.z>.5){vec3 u=vec3(cos(K.w),0.,sin(K.w));vec3 e=p0-C.xyz-u*A.w;p+=u*.022*exp(-dot(e,e)/.0002);}
    if(abs(host-C.w)<.5){float a=A.z*smoothstep(.022,-.022,y),c=cos(a);vec3 H=vec3(A.x,0.,A.y),v=p-C.xyz;p=C.xyz+v*c+cross(H,v)*sin(a)+H*dot(H,v)*(1.-c);n=n*c+cross(H,n)*sin(a)+H*dot(H,n)*(1.-c);}
  }}
#endif
#ifdef CLEFT
flat varying vec3 vIn;flat varying vec4 vWho;flat varying float vYaw; // for each cut: 0 it has nothing to do with this, 1 it goes through it, 2 all of this is beyond it
#define CUT(i,k) texelFetch(tGore,ivec2(21+(i)*5+k,row),0)
bool ofArm(float a){return a>4.5&&a<8.5||a>10.5&&a<12.5||a>14.5;}
vec3 spun(vec3 v,vec3 H,float a){float c=cos(a);return v*c+cross(H,v)*sin(a)+H*dot(H,v)*(1.-c);}
vec3 borne(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
float whether(int row,int i,float b,float two,vec3 p){
  vec4 A=CUT(i,0);float g=floor(A.w),s=fract(A.w)>.25?1.:-1.;bool arm=b>4.5&&b<8.5||b>44.5&&b<48.5||b>37.5&&b<38.5&&p.y>.8;if(b<-.5)return 0.;
  if(g<1.5)return arm?p.x*s>0.?2.:0.:b<.5||b>20.5&&b<22.5||b>30.5&&b<32.5||b>49.5&&b<60.||b>66.&&b<80.?1.:0.;
  if(g<3.5)return two>8.5&&two<9.5?g>2.5&&abs(b-9.)>.2?2.:1.:0.;
  if(g<4.5)return arm&&p.x*s>0.?1.:(s>0.?b>9.5&&b<19.5:abs(b-23.)<.2||abs(b-39.)<.2)?2.:0.;
  if(g<5.5)return (b>.5&&b<4.5||b>37.5&&b<38.5&&!arm)&&p.x*s>0.?1.:0.;
  return b>44.5&&b<48.5&&p.x*s>0.?1.:0.;
}
// Where the piece this belongs to has gone to. p: at rest; q, m: as the pose has it.
void opened(int row,int piece,vec3 p,bool arm,inout vec3 q,inout vec3 m){
  for(int k=0;k<3;k++){if(piece<1)return;int i=piece-1;vec4 A=CUT(i,0),N=CUT(i,1),I=CUT(i,2),h=CUT(i,3);
    if(!(arm&&A.w<2.)){float a=I.w*(N.w>0.&&vIn[i]<1.5?smoothstep(0.,N.w,-dot(I.xyz,p-A.xyz)):1.);vec3 H=borne(CUT(i,4),cross(N.xyz,I.xyz));q=h.xyz+spun(q-h.xyz,H,a);m=spun(m,H,a);}
    piece=int(h.w+.5);}
}
#endif`;
// The same for whoever is playing (traveller.js, fight.js): a: how much, q: where on the cloth or the blade.
export const splatF = /* glsl */ `
uniform vec4 uGore; // on the clothes, on what is in the hand, how wet, a number of its own
void splat(inout vec3 alb,vec2 q,float a,float cloth,inout float shine){
  if(a<.01)return;q+=uGore.w*vec2(3.1,7.7);float f=.40*texture2D(tN,q*.9).x+.30*texture2D(tN,vec2(q.x*15.,q.y*.9)).x+.30*texture2D(tN,q*4.3).x;
  float B=max(smoothstep(.66-.34*a,.70-.30*a,f),smoothstep(.60,.66,texture2D(tN,q*13.).x*.55+texture2D(tN,q*4.3).y*.45)*smoothstep(.0,.12,a))*min(1.,.55+a);
  vec3 c=mix(vec3(.030,.0085,.0045),vec3(.066,.0022,.0014),uGore.z);if(cloth>.5)c*=.8*(.65+.6*alb/(max(max(alb.r,alb.g),alb.b)+.02));alb=mix(alb,c,B*.9);shine*=1.-B*(.4+.5*(1.-uGore.z));
}`;
export const goreF = /* glsl */ `
#ifdef GORE
uniform highp sampler2D tGore;flat varying float vGore;
// How much blood there is on this part of them. b: which piece of the shape this is; p: where on somebody at rest.
float shed(int row,float b,vec3 p){
  vec4 c=texelFetch(tGore,ivec2(3,row),0);if(b>9.5&&b<19.5)return b<11.5&&b>10.5?c.x*smoothstep(1.2,2.1,p.y)*1.3:c.x*(.55+.6*smoothstep(-.1,-.8,p.z));if(b>22.5&&b<23.5||b>38.5&&b<39.5)return c.y;
  vec4 a=texelFetch(tGore,ivec2(0,row),0),l=texelFetch(tGore,ivec2(1,row),0),g=texelFetch(tGore,ivec2(2,row),0);float right=smoothstep(-.03,.03,p.x+.05*(texture2D(tN,p.xy*3.).x-.5));
  if(b>21.5&&b<22.5||b>51.5&&b<52.5||b>67.5&&b<68.5)return a.w*(p.z>0.?1.:.6)+.5*a.y*step(p.z,0.); // what hangs down one's back
  if(b>4.5&&b<8.5||b>44.5&&b<48.5||b>37.5&&b<38.5&&p.y>.7)return mix(mix(l.z,l.w,right),mix(l.x,l.y,right),smoothstep(1.06,1.2,p.y));
  float legs=mix(mix(g.z,g.w,right),mix(g.x,g.y,right),smoothstep(.40,.54,p.y));if(b>.5&&b<4.5)return legs;
  float t=mix(mix(legs,a.z,smoothstep(.86,1.02,p.y)),a.y,smoothstep(1.08,1.26,p.y));t=mix(t,a.x,smoothstep(1.47,1.55,p.y));return mix(t,mix(a.w,t*.5,step(1.5,p.y)),smoothstep(.0,.05,p.z)*mix(.55,1.,smoothstep(.7,1.,p.y)));}
// What is inside of them. q: round it and up it, as gore.js lays it out; k: which of it.
void flesh(float k,vec2 q,vec3 p,inout vec3 alb,inout vec3 n,inout float glint){
  vec4 a=texture2D(tN,p.zy*3.1+.3),b=texture2D(tN,p.zy*11.),c=texture2D(tN,p.zy*29.);
  if(k<-2.5){float v=texture2D(tN,vec2(q.y*7.,q.x*.7)).x;alb=mix(vec3(.30,.105,.085),vec3(.42,.21,.17),v);alb=mix(alb,vec3(.16,.012,.010),smoothstep(.52,.62,b.y)*.8+.3*smoothstep(.45,.6,a.x));n=normalize(n+(vec3(b.z,c.z,b.w)-.5)*.5);glint=.6;return;}
  float u=abs(q.x);vec3 meat=mix(vec3(.13,.007,.006),vec3(.26,.022,.016),texture2D(tN,vec2(p.z*2.,p.y*17.)).x);alb=meat;
  if(p.y>1.54){ // the head: the bone round it, and what it keeps
    float e=u+(a.x-.5)*.10;vec3 br=mix(vec3(.30,.13,.11),vec3(.17,.035,.03),smoothstep(.42,.52,b.x*.6+c.x*.4));if(p.y>1.635)alb=br;alb=mix(alb,vec3(.46,.38,.27),smoothstep(.80,.84,e)*(1.-smoothstep(.91,.94,e))*step(1.6,p.y));}
  else{
    float lung=(1.-smoothstep(.45,.6,u+.2*(a.x-.5)))*smoothstep(1.12,1.2,p.y)*(1.-smoothstep(1.36,1.42,p.y));alb=mix(alb,mix(vec3(.16,.035,.032),vec3(.075,.006,.006),smoothstep(.45,.6,b.x)),lung);
    float r=fract(p.y/.047+.35*q.x*sign(q.x)),d=length(vec2((u-.76)*1.15,(r-.5)*.40)),rib=(1.-smoothstep(.105,.13,d))*step(1.1,p.y)*step(p.y,1.4);vec3 bone=mix(vec3(.40,.31,.21),vec3(.24,.075,.045),smoothstep(.07,.0,d));
    d=length(vec2((p.z+.035),p.y-1.432));float cl=1.-smoothstep(.0135,.016,d);bone=mix(bone,mix(vec3(.30,.07,.045),vec3(.55,.46,.33),smoothstep(.005,.009,d)),cl);alb=mix(alb,bone,max(rib,cl)*(.75+.5*c.x)*.9);
    alb=mix(alb,vec3(.42,.27,.10),smoothstep(.885,.91,u+.05*(b.x-.5))*(1.-smoothstep(.95,.975,u)));}
  alb=mix(alb,vec3(.09,.003,.002),smoothstep(.47,.62,a.y*.6+b.z*.4)*.75);n=normalize(n+(vec3(b.z,b.w,c.z)-.5)*1.3);glint=.55;
}
#ifdef CLEFT
flat varying vec3 vIn;flat varying vec4 vWho;flat varying float vYaw;uniform mat4 projectionMatrix;
#define CUT(i,k) texelFetch(tGore,ivec2(21+(i)*5+k,row),0)
vec3 spun(vec3 v,vec3 H,float a){float c=cos(a);return v*c+cross(H,v)*sin(a)+H*dot(H,v)*(1.-c);}
vec3 borne(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec4 back(vec4 q){return vec4(-q.xyz,q.w);}
// How far out of the middle a place in the plane of a cut is, 1 at the skin. g: which kind of cut.
float out1(float g,float s,vec3 p){
  if(g<1.5)return length(vec2(p.x/.172,p.z/.118))*mix(1.,1.25,smoothstep(1.40,1.47,p.y));if(g<2.5)return length((p-vec3(0.,1.65,-.008))/vec3(.080,.128,.104));if(g<3.5)return length(p.xz-vec2(0.,.004))/.058;
  if(g<4.5){float x=p.y>1.13?.222-.032*(p.y-1.13)/.27:.222+.008*(1.13-p.y)/.29;return length(p.xz-vec2(x*s,0.))/(p.y>1.13?.052:mix(.034,.046,smoothstep(.88,1.02,p.y)));}
  if(g<5.5)return length(p.xz-vec2(.09*s,0.))/(p.y>.47?.07+.045*clamp((p.y-.47)/.4,0.,1.):.045+.022*clamp((p.y-.1)/.3,0.,1.));return abs(p.x-.23*s)/.016;}
// What a limb is made of, cut across at p.
void meat(float g,float s,vec3 p,vec3 N,float e,inout vec3 alb,inout vec3 n,inout float glint){
  vec4 a=texture2D(tN,p.xz*7.+p.y*3.),b=texture2D(tN,p.xz*23.+p.y*9.),c=texture2D(tN,p.xz*61.);vec2 q=p.xz-(g<3.5?vec2(0.,.004):g<4.5?vec2((p.y>1.13?.222-.032*(p.y-1.13)/.27:.226)*s,0.):g<5.5?vec2(.09*s,0.):vec2(.23*s,p.z));
  // bundles of it, each with its own pale skin
  float bundle=abs(fract(a.x*3.2+b.x*.35)-.5)*2.;alb=mix(vec3(.105,.005,.0045),vec3(.27,.024,.017),b.x*.55+a.y*.45);alb=mix(alb,vec3(.30,.10,.075),smoothstep(.86,.97,bundle)*.6);alb*=.75+.5*c.x;
  float lim=e+.05*(b.x-.5);alb=mix(alb,vec3(.44,.29,.115)*(.8+.4*c.x),smoothstep(.84,.88,lim)*(1.-smoothstep(.95,.98,lim))*(g<5.5?1.:0.));alb=mix(alb,vec3(.06,.004,.003),smoothstep(1.0,1.04,lim));
  float d=1.,r=.012;
  if(g<3.5){d=length((q-vec2(0.,.017))*vec2(.8,1.));r=.0165;float w=length(q-vec2(0.,-.026)),t=length(q-vec2(0.,-.010));alb=mix(alb,vec3(.42,.34,.27),(1.-smoothstep(.011,.0125,w)));alb=mix(alb,vec3(.03,.002,.002),1.-smoothstep(.0072,.0085,w));alb=mix(alb,vec3(.10,.012,.01),1.-smoothstep(.0045,.006,t));
    float v=min(length(q-vec2(.027,-.006)),length(q-vec2(-.027,-.006)));alb=mix(alb,vec3(.40,.17,.13),1.-smoothstep(.0058,.0068,v));alb=mix(alb,vec3(.12,.0,.0),1.-smoothstep(.0035,.0045,v));}
  else if(g<4.5){if(p.y>1.13){d=length(q);r=.0125;}else{d=min(length(q-vec2(-.004*s,.016)),length(q-vec2(.004*s,-.014)));r=.0085;}}
  else if(g<5.5){if(p.y>.47){d=length(q-vec2(0.,.004));r=.0165;}else{float f=length(q-vec2(.024*s,.012));d=min(length(q-vec2(-.006*s,-.016)),f+.009);r=.0165;}}
  else{float f=min(abs(p.z-.0105),min(abs(p.z+.0105),abs(abs(p.z)-.0315)));d=length(vec2(p.x-.23*s,0.))+.002;r=.0062;}
  d+=.0022*(c.x-.5);vec3 bone=mix(vec3(.17,.03,.02)*(.7+.6*c.x),vec3(.58,.49,.35),smoothstep(r*.42,r*.60,d));alb=mix(alb,bone*(.8+.35*b.y),1.-smoothstep(r-.0008,r+.0008,d));
  alb=mix(alb,vec3(.085,.0025,.002),smoothstep(.50,.64,a.z*.6+b.z*.4)*.8);n=normalize(N+(vec3(b.z,b.w,c.z)-.5)*.75*step(r,d)+(vec3(c.x,c.y,c.z)-.5)*.3);glint=.5;
}
// Which side of the cuts this is on; how near it is to one that goes through it.
bool here(int row,int piece,int cuts,vec3 p,out float near){int mine=0;near=9.;
  for(int i=0;i<3;i++){if(i>=cuts)break;if(vIn[i]<.5)continue;if(vIn[i]>1.5){mine=i+1;continue;}vec4 A=CUT(i,0),N=CUT(i,1),I=CUT(i,2);vec3 d=p-A.xyz;float s=dot(d,N.xyz),k=dot(d,I.xyz);if(s>0.&&(N.w<=0.||k<0.)&&(A.w>=2.||p.y<1.5))mine=i+1;else if(A.w<2.&&p.y>=1.5)continue;near=min(near,length(vec2(s,max(0.,k-(N.w<=0.?.05:0.)))));}
  return mine==piece;}
vec3 home(vec3 v){float c=cos(vYaw),s=sin(vYaw);return vec3(c*v.x-s*v.z,v.y,s*v.x+c*v.z)/vWho.w;}
// What one looks at past a cut instead of the back of the skin: where, in at; what it is made of. b: which piece of the shape was behind it.
bool gapes(int row,int piece,int cuts,vec3 seen,out vec3 at,out vec3 alb,out vec3 n,out float glint){
  vec3 r0=home(-vWho.xyz),r1=home(seen-vWho.xyz);float best=-1.;int which=0,k=piece;vec4 undo[3];
  // as it was before the pieces moved
  for(int j=0;j<3;j++){if(k<1)break;vec4 N=CUT(k-1,1),I=CUT(k-1,2),h=CUT(k-1,3);vec3 H=borne(CUT(k-1,4),cross(N.xyz,I.xyz));r0=h.xyz+spun(r0-h.xyz,H,-I.w);r1=h.xyz+spun(r1-h.xyz,H,-I.w);k=int(h.w+.5);}
  vec3 where=vec3(0.),face=vec3(0.);float out0=0.,kind=0.,side=1.;
  for(int i=0;i<3;i++){if(i>=cuts)break;vec4 h=CUT(i,3);bool own=i+1==piece;if(!own&&int(h.w+.5)!=piece)continue;vec4 A=CUT(i,0),N=CUT(i,1),I=CUT(i,2),q=back(CUT(i,4));
    vec3 a=borne(q,r0-h.xyz),c=borne(q,r1-h.xyz);float d0=dot(a,N.xyz),d1=dot(c,N.xyz);if(own?d0>0.||d1<0.:d0<0.||d1>0.)continue;float t=d0/(d0-d1);vec3 p=A.xyz+mix(a,c,t);float g=floor(A.w),s=fract(A.w)>.25?1.:-1.;
    if(N.w>0.&&dot(p-A.xyz,I.xyz)>.0)continue;float e=out1(g,s,p);if(e>(g<1.5?1.12:g<5.5&&vIn[i]>.5?1.6:1.05)||g>5.5&&p.y<.795||g<1.5&&p.y>1.485||t<best)continue;best=t;where=p;out0=e;which=i;kind=g;side=s;face=own?-N.xyz:N.xyz;}
  if(best<0.)return false;
  at=seen*best;n=face;alb=vec3(.2,.01,.01);glint=.5;
  if(kind<1.5)flesh(1.,vec2(clamp(where.z/(.118*sqrt(max(.05,1.-where.x*where.x/.0296))),-1.,1.),0.),where,alb,n,glint);
  else if(kind<2.5)flesh(3.,vec2(clamp(out0,0.,1.),0.),where,alb,n,glint);else meat(kind,side,where,face,out0,alb,n,glint);
  if(dot(n,face)<.15)n=normalize(n+face*(.3-dot(n,face)));
  n=borne(CUT(which,4),n);k=piece;for(int j=0;j<3;j++){if(k<1)break;vec4 N=CUT(k-1,1),I=CUT(k-1,2),h=CUT(k-1,3);n=spun(n,borne(CUT(k-1,4),cross(N.xyz,I.xyz)),I.w);k=int(h.w+.5);}
  float c=cos(vYaw),s=sin(vYaw);n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);return true;
}
#endif
void bloody(float id,float b,vec3 p,inout vec3 alb,inout vec3 n,vec3 V,inout float glint){
  if(id>18.5){flesh(b,vF.xy,p,alb,n,glint);return;}
  int row=int(vGore+.5);vec4 h=texelFetch(tGore,ivec2(3,row),0);float wet=h.z,sd=fract(h.w);bool iron=id>5.5&&id<6.5||id>14.5&&id<15.5,held=b>9.5&&b<19.5;
  float a=shed(row,b,p);vec2 q=held?vec2(p.z+p.y*.5,p.x*1.+p.y)*2.:abs(p.x)>.19?vec2(atan(p.z,abs(p.x)-.225)*.055,p.y):vec2(atan(p.x,-p.z)*.16,p.y);q+=sd*vec2(3.1,7.7);
  vec3 fresh=vec3(.066,.0022,.0014),old=vec3(.030,.0085,.0045);float B=0.;
  if(a>.01){
    vec4 m1=texture2D(tN,q*.9),m2=texture2D(tN,q*4.3),m3=texture2D(tN,q*13.);
    float run=held?texture2D(tN,vec2(q.x*1.1,q.y*9.)).x:texture2D(tN,vec2(q.x*15.,q.y*.9)).x; // it runs down, or along the blade
    float f=.40*m1.x+.30*run+.30*m2.x,spat=smoothstep(.60,.66,m3.x*.55+m2.y*.45)*smoothstep(.0,.12,a);
    B=max(smoothstep(.66-.34*a,.70-.30*a,f),spat*step(a,.9));B*=min(1.,.55+a);}
  #ifndef PLAIN
  vec4 k5=texelFetch(tGore,ivec2(5,row),0);int cuts=int(k5.w+.5);float open=0.;
  if(!held&&(b<22.5||b>23.5)&&(b<38.5||b>39.5))for(int i=0;i<5;i++){
    if(i>=cuts)break;vec4 A=texelFetch(tGore,ivec2(6+i*3,row),0),N=texelFetch(tGore,ivec2(7+i*3,row),0),I=texelFetch(tGore,ivec2(8+i*3,row),0);vec3 d=p-A.xyz;
    
    #ifdef CLEFT
    if(N.w<0.)continue; // that one is open
    #endif
    N.w=abs(N.w);bool arm=b>4.5&&b<8.5||b>44.5&&b<48.5;if(abs(d.x)>.34||I.w<2.99&&arm!=(abs(A.x)>.185&&A.y>.75)||d.x*A.x<-.2||arm&&p.x*A.x<0.)continue;
    if(I.w>6.99){ // fire has been there: raw and black while it is new, and the cloth with it; later skin that has drawn together
      bool there=abs(A.x)>.185&&A.y>.75,leg=!there&&A.y<.9,hd=A.y>1.5;if(iron||arm!=there||leg&&(p.x*A.x<0.||p.y>.95)||hd&&p.y<1.46||!hd&&p.y>1.52)continue;
      vec3 t1=texture2D(tN,p.xy*3.1+p.z*2.3+sd).xyz,t2=texture2D(tN,p.xy*11.+p.z*8.).xyz,t3=texture2D(tN,(p.xy+p.zz)*37.).xyz;
      float e=length(vec2(length(d.xz)/N.w,d.y/A.w))+.9*(t1.x-.5)+.35*(t2.x-.5),M=1.-smoothstep(.72,.86,e);bool skin=id>1.5&&id<2.5;if(M<.01&&e>1.1)continue;
      if(I.w>7.99){ // healed: pale, pink and shining, in ropes; hair does not come back
        if(!skin&&!(hd&&p.y>1.6))continue;float rope=smoothstep(.38,.62,t2.y*.6+t1.y*.4);vec3 s=mix(vec3(.335,.125,.095),vec3(.43,.225,.17),rope);s=mix(s,vec3(.20,.06,.05),smoothstep(.56,.66,t2.z)*.6);
        alb=mix(alb,s*(.75+.5*dot(alb,vec3(.5))+.2*t3.x),M*.85);n=normalize(n+(vec3(t2.y,t2.z,t1.y)-.5)*.8*M);glint=max(glint,.32*M);continue;}
      float deepest=1.-smoothstep(.15,.62,e+.5*(t2.y-.5)),crack=1.-smoothstep(.0,.055,abs(t2.x-.5)+.25*abs(t3.x-.5));
      vec3 raw=mix(vec3(.21,.022,.016),vec3(.36,.085,.055),t2.z);raw=mix(raw,vec3(.42,.27,.17),smoothstep(.60,.68,t3.y*.5+t2.x*.5)*.7);raw=mix(raw,mix(vec3(.012,.009,.008),vec3(.17,.012,.008),crack),deepest*.93); // raw, skin that hangs loose, and charred where it was worst
      if(skin||hd&&p.y>1.5){alb=mix(alb,alb*vec3(1.1,.55,.5),(1.-smoothstep(.8,1.15,e))*.7);alb=mix(alb,raw,M);open=max(open,M);glint=mix(glint,.45*(1.-deepest)+.1,M);n=normalize(n+(t2-.5)*.9*M);}
      else{alb=mix(alb,alb*vec3(.30,.22,.16),1.-smoothstep(.78,1.18,e));alb=mix(alb,vec3(.010,.009,.008),M);float hole=(1.-smoothstep(.30,.36,e+.5*(t2.z-.5)));alb=mix(alb,raw,hole);glint*=1.-M;open=max(open,M);} // the cloth has burned away over it
      continue;}
    if(I.w>4.99){ // long healed: a pale line, or an eye that is not there any more
      if(!(id>1.5&&id<2.5||I.w>5.99&&b<9.5)||iron||dot(d,I.xyz)>.05)continue;vec3 T=cross(N.xyz,I.xyz);float nz=texture2D(tN,p.xy*6.).x-.5,s=dot(d,N.xyz)+.006*nz,l=dot(d,T);
      if(I.w<5.99){float x=1.-l*l/(A.w*A.w),e=x>0.?abs(s)/(N.w*(.35+.65*sqrt(x))):9.;alb=mix(alb,alb*.62,(1.-smoothstep(1.2,2.6,e))*.6);alb=mix(alb,alb*1.35+vec3(.05,.025,.02),1.-smoothstep(.6,1.2,e));}
      else{float e=length(vec2(l/A.w,s/N.w));alb=mix(alb,vec3(.24,.115,.085),(1.-smoothstep(.55,1.2,e))*.88);alb=mix(alb,vec3(.06,.024,.02),(1.-smoothstep(.0008,.002,abs(s+.001+4.*l*l)))*(1.-smoothstep(A.w*.45,A.w*.6,abs(l))));}
      continue;}
    if(I.w>3.99){ // bound up: linen wound round it, over the sleeve, and what comes through
      if(arm!=(abs(A.x)>.185)||abs(A.x)>.05&&(p.x*A.x<0.||!arm&&(b<.5||b>4.5)))continue;
      float r=fract(I.w),fold=texture2D(tN,p.xy*5.+p.z*4.).x-.5,s=d.y+.10*(abs(A.x)>.05?p.z:p.x*.35)+.010*fold,q1=fract(s/.024+.5),cov=1.-smoothstep(N.w-.003,N.w,abs(s)+.006*fold);
      if(cov>0.){vec3 li=vec3(.29,.245,.17)*(.72+.38*smoothstep(.0,.25,q1)+.35*fold);float so=length(vec3(d.x,s*1.3,d.z)-dot(d,I.xyz)*I.xyz),ro=smoothstep(.015+.05*r,.003+.03*r,so+.03*fold)*step(dot(d,I.xyz),.03);
        li=mix(li,mix(vec3(.20,.10,.05),vec3(.105,.012,.008),smoothstep(.35,.8,ro)),ro*.92);alb=mix(alb,li,cov);open=max(open,cov);glint*=1.-.8*cov;}
      continue;}
    float kind=floor(I.w),ran=fract(I.w),deep=dot(d,I.xyz),j=texture2D(tN,p.xy*9.+p.z*7.).x-.5,j2=texture2D(tN,(p.xy+p.zz)*31.).x-.5;
    if(iron&&kind<2.5){vec3 T=cross(N.xyz,I.xyz);float l=dot(d,T);if(deep<.095)alb=mix(alb,alb*1.9+.03,(1.-smoothstep(.0012,.0028,abs(dot(d,N.xyz))))*(1.-smoothstep(A.w*.4,A.w*.5,abs(l)))*(kind<1.5?1.:0.));continue;} // iron is only scratched
    if(kind>2.5&&A.y<1.3&&abs(A.x)>.185&&!arm)continue; // the end of a forearm is not on the hip beside it
    if(kind>2.5){float e=(p.y-A.y)*N.x-.035+.03*j;if(length(d.xz)<.12&&e<.10&&e>-.11){open=max(open,1.-smoothstep(.0,.012,e));vec3 m=mix(vec3(.22,.014,.010),vec3(.09,.004,.003),smoothstep(-.1,.15,j2+j));float bn=1.-smoothstep(.016,.021,length(d.xz)+.01*j2);alb=mix(alb,mix(m,vec3(.55,.46,.32),bn),1.-smoothstep(.0,.012,e));B=max(B*(1.-open),(1.-smoothstep(.0,.10,e+.12*j))*(1.-open));}continue;}
    if(deep>.095)continue;
    vec3 T=cross(N.xyz,I.xyz);float s=dot(d,N.xyz)+.006*j+.003*j2,l=dot(d,T),w=N.w,e;
    if(kind<1.5){float x=1.-(l*l)/(A.w*A.w);e=x>0.?abs(s)/(w*sqrt(x)+1e-4):9.;}else e=length(d-I.xyz*deep)/w;
    // what runs out of it
    vec3 S=normalize(cross(vec3(0.,1.,0.),I.xyz)+1e-5);float x=dot(d,S),wide=(kind<1.5?A.w*abs(dot(T,S)):0.)+w,below=-d.y-(kind<1.5&&abs(dot(T,S))>.2?-x*T.y/dot(T,S):0.),fist=step(A.w,.036),st=texture2D(tN,vec2(x*mix(17.,47.,fist)+sd*5.,p.y*.8)).x; // fist: burst, not cut; that only runs in threads
    if(below>-.01&&abs(x)<wide+.012)B=max(B,smoothstep(.0,.05,ran*(.65*st+.12+3.*w)*1.5-below)*smoothstep(.40,.47,st+.25*(1.-abs(x)/(wide+.012))-.17*fist));
    B=max(B,1.-smoothstep(1.3,2.6+2.*st,e-j));
    float o=1.-smoothstep(.93,1.05,e);if(o>0.){ // it gapes: the skin, the pale fat under it, the meat, and dark further in
      vec3 m=mix(vec3(.035,.001,.001),vec3(.24,.016,.012),smoothstep(.10,.62,e+.5*j));m=mix(m,vec3(.24,.115,.055),smoothstep(.70,.76,e+.6*j2)*(1.-smoothstep(.84,.9,e+.4*j2))*step(.008,w));m=mix(m,vec3(.21,.05,.035),smoothstep(.9,.95,e));
      alb=mix(alb,m,o);open=max(open,o);n=normalize(n-N.xyz*sign(s)*smoothstep(1.,.55,e)*.6*o*(kind<1.5?1.:0.)+(vec3(j,j2,j)*.5)*o);if(dot(n,V)<0.)n=normalize(n-1.1*dot(n,V)*V);glint=mix(glint,.35*max(wet,.25),o);}
  }
  // broken inside: dark and tight, yellow round the edge; and where the bone has come through, that
  int broken=int(texelFetch(tGore,ivec2(4,row),0).y+.5);
  if(!held)for(int i=0;i<2;i++){if(i>=broken)break;vec4 C=texelFetch(tGore,ivec2(36+i*3,row),0),A=texelFetch(tGore,ivec2(37+i*3,row),0),K=texelFetch(tGore,ivec2(38+i*3,row),0);
    if(p.x*C.x<0.||C.y>.86&&abs(p.x)<.165)continue;vec3 d=p-C.xyz;float j=texture2D(tN,p.xy*5.+p.z*4.).x-.5,j2=texture2D(tN,p.xy*17.+p.z*13.).y-.5,l=abs(d.y)*(d.y>0.?1.25:.75)+.10*j+.03*j2;
    if(id>1.5&&id<2.5&&!iron){float k=K.x*(.35+.65*K.y);alb=mix(alb,vec3(.20,.135,.045),.6*k*(1.-smoothstep(.10,.17,l)));alb=mix(alb,mix(vec3(.115,.020,.030),vec3(.030,.012,.034),smoothstep(-.1,.15,j2+j)),.88*k*(1.-smoothstep(.03,.125,l)));glint=max(glint,.3*k*(1.-smoothstep(.0,.1,l)));}
    if(K.z>.5&&!iron){vec3 u=vec3(cos(K.w),0.,sin(K.w)),e=d-u*A.w,s=cross(vec3(0.,1.,0.),u);float a1=dot(e,s),b1=e.y+.35*a1;if(dot(d,u)>0.){float r=length(vec2(a1,b1*.62))+.010*j2+.006*j;
      alb=mix(alb,mix(vec3(.045,.002,.002),vec3(.21,.014,.011),smoothstep(-.12,.12,j2)),1.-smoothstep(.019,.023,r));float bn=1.-smoothstep(.0065,.0085,length(vec2(a1,b1*.45))+.004*j2);alb=mix(alb,vec3(.52,.44,.31),bn);
      B=max(B,(1.-smoothstep(.02,.06,r)));B*=smoothstep(.017,.022,r);glint=mix(glint,.35,1.-smoothstep(.02,.03,r));}}
  }
  B*=1.-open;
  #endif
  // cloth drinks it, iron and skin wear it
  vec3 c=mix(old,fresh,wet);bool cloth=!iron&&!held&&!(id>1.5&&id<2.5);if(cloth)c=c*(.65+.6*alb/(max(max(alb.r,alb.g),alb.b)+.02))*.8;
  float thick=cloth?.90:mix(.80,.95,wet);alb=mix(alb,c,B*thick);glint=mix(glint,cloth?.18*wet*wet:iron||held?1.2*wet+.1:.45*wet,B);
}
#endif`;
