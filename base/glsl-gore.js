// How wounds and blood are drawn on people: put into the shaders of glsl-folk.js where GORE is defined, with what gore.js writes for each of them. CLEFT is the body
// that comes apart (gore.js, cleft).
export const goreV = /* glsl */ `
#ifdef GORE
uniform highp sampler2D tGore;flat varying float vGore; // whose row, or below 0 for somebody who is clean
#endif
#ifdef CLEFT
attribute float aFlap;
void hinge(inout vec3 p,inout vec3 n,vec2 at,float a){float c=cos(a),s=sin(a);p.xy-=at;p.xy=vec2(c*p.x-s*p.y,s*p.x+c*p.y)+at;n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y);}
bool ofArm(float a){return a>4.5&&a<8.5||a>10.5&&a<12.5||a>14.5;}
// Whether this piece of the inside is to be seen at all, and where the seams have let it go.
bool parted(int row,inout vec3 p,inout vec3 n){
  vec4 a=texelFetch(tGore,ivec2(4,row),0),b=texelFetch(tGore,ivec2(5,row),0);float f=aFlap;bool in0=aSkin.y>18.5;
  if(in0){if(aSkin.x<-2.5){if(b.z<.01)return false;}else if(f>2.5){if(b.x<.004)return false;}else if((f>.5?f<1.5:aSkin.x>-1.5)?a.x<.5:a.x>-.5)return false;}
  if(f>.5&&f<2.5&&a.x*(1.5-f)>0.)hinge(p,n,vec2(a.x*(.075+.07*(a.z-1.1)),a.z),-a.x*a.y*smoothstep(a.z,a.z+.10,p.y));
  else if(f>2.5&&f<4.5&&b.x>0.)hinge(p,n,vec2(.012,b.y),(f>3.5?1.:-1.)*b.x*smoothstep(b.y,b.y+.07,p.y));
  else if(f>4.5){vec3 o=vec3(.02,1.08,-.105);float g=smoothstep(0.,1.,b.z*1.5-.5*aSkin.w);p=o+(p-o)*g;p.x+=.006*sin(uTime*1.7+p.y*9.)*(1.08-p.y)*3.;}
  return true;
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
    bool arm=b>4.5&&b<8.5||b>44.5&&b<48.5;if(abs(d.x)>.34||I.w<2.99&&arm!=(abs(A.x)>.185&&A.y>.75)||d.x*A.x<-.2||arm&&p.x*A.x<0.)continue;
    if(I.w>3.99){ // bound up: linen wound round it, over the sleeve, and what comes through
      if(arm!=(abs(A.x)>.185)||abs(A.x)>.05&&(p.x*A.x<0.||!arm&&(b<.5||b>4.5)))continue;
      float r=fract(I.w),fold=texture2D(tN,p.xy*5.+p.z*4.).x-.5,s=d.y+.10*(abs(A.x)>.05?p.z:p.x*.35)+.010*fold,q1=fract(s/.024+.5),cov=1.-smoothstep(N.w-.003,N.w,abs(s)+.006*fold);
      if(cov>0.){vec3 li=vec3(.29,.245,.17)*(.72+.38*smoothstep(.0,.25,q1)+.35*fold);float so=length(vec3(d.x,s*1.3,d.z)-dot(d,I.xyz)*I.xyz),ro=smoothstep(.015+.05*r,.003+.03*r,so+.03*fold)*step(dot(d,I.xyz),.03);
        li=mix(li,mix(vec3(.20,.10,.05),vec3(.105,.012,.008),smoothstep(.35,.8,ro)),ro*.92);alb=mix(alb,li,cov);open=max(open,cov);glint*=1.-.8*cov;}
      continue;}
    float kind=floor(I.w),ran=fract(I.w),deep=dot(d,I.xyz),j=texture2D(tN,p.xy*9.+p.z*7.).x-.5,j2=texture2D(tN,(p.xy+p.zz)*31.).x-.5;
    if(kind>2.5){float e=(p.y-A.y)*N.x-.035+.03*j;if(length(d.xz)<.12&&e<.10&&e>-.11){open=max(open,1.-smoothstep(.0,.012,e));vec3 m=mix(vec3(.22,.014,.010),vec3(.09,.004,.003),smoothstep(-.1,.15,j2+j));float bn=1.-smoothstep(.016,.021,length(d.xz)+.01*j2);alb=mix(alb,mix(m,vec3(.55,.46,.32),bn),1.-smoothstep(.0,.012,e));B=max(B*(1.-open),(1.-smoothstep(.0,.10,e+.12*j))*(1.-open));}continue;}
    if(deep>.095)continue;
    vec3 T=cross(N.xyz,I.xyz);float s=dot(d,N.xyz)+.006*j+.003*j2,l=dot(d,T),w=N.w,e;
    if(kind<1.5){float x=1.-(l*l)/(A.w*A.w);e=x>0.?abs(s)/(w*sqrt(x)+1e-4):9.;}else e=length(d-I.xyz*deep)/w;
    // what runs out of it
    vec3 S=normalize(cross(vec3(0.,1.,0.),I.xyz)+1e-5);float x=dot(d,S),wide=(kind<1.5?A.w*abs(dot(T,S)):0.)+w,below=-d.y-(kind<1.5&&abs(dot(T,S))>.2?-x*T.y/dot(T,S):0.),st=texture2D(tN,vec2(x*17.+sd*5.,p.y*.8)).x;
    if(below>-.01&&abs(x)<wide+.012)B=max(B,smoothstep(.0,.05,ran*(.65*st+.12+3.*w)*1.5-below)*smoothstep(.40,.47,st+.25*(1.-abs(x)/(wide+.012))));
    B=max(B,1.-smoothstep(1.3,2.6+2.*st,e-j));
    float o=1.-smoothstep(.93,1.05,e);if(o>0.){ // it gapes: the skin, the pale fat under it, the meat, and dark further in
      vec3 m=mix(vec3(.035,.001,.001),vec3(.24,.016,.012),smoothstep(.10,.62,e+.5*j));m=mix(m,vec3(.24,.115,.055),smoothstep(.70,.76,e+.6*j2)*(1.-smoothstep(.84,.9,e+.4*j2))*step(.008,w));m=mix(m,vec3(.21,.05,.035),smoothstep(.9,.95,e));
      alb=mix(alb,m,o);open=max(open,o);n=normalize(n-N.xyz*sign(s)*smoothstep(1.,.55,e)*.6*o*(kind<1.5?1.:0.)+(vec3(j,j2,j)*.5)*o);if(dot(n,V)<0.)n=normalize(n-1.1*dot(n,V)*V);glint=mix(glint,.35*max(wet,.25),o);}
  }
  B*=1.-open;
  #endif
  // cloth drinks it, iron and skin wear it
  vec3 c=mix(old,fresh,wet);bool cloth=!iron&&!held&&!(id>1.5&&id<2.5);if(cloth)c=c*(.65+.6*alb/(max(max(alb.r,alb.g),alb.b)+.02))*.8;
  float thick=cloth?.90:mix(.80,.95,wet);alb=mix(alb,c,B*thick);glint=mix(glint,cloth?.18*wet*wet:iron||held?1.2*wet+.1:.45*wet,B);
}
#endif`;
