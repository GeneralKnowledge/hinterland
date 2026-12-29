// What stands before the eye, drawn by hand: the picture of the game and how far away everything in it is go in, ink on paper comes out. It works on what is
// really there, so whoever sits there is who they are and the bridge has as many posts as it has. Quick enough to look through while one walks about.
//   const e = new Drawn(stage); e.open(); stage.draw(...); e.show({ hand })          before and after the game draws: the whole screen is the sheet
//   e.open(); stage.draw(...); const p = e.take({ a: 0.66 })      what is there, as a plate; e.sheet(p, { hand }) draws it on a canvas, by as many hands as one likes
//   take({ over })         and what a mesh of likeness.js has to say of a face
//   hand: { k: a number of its own, press, shake, hatch, wash, bare }          whose hand it is, see HAND; everything may be left out
// In order: `look` puts down, for each point, how light it is, how near, and how much changes there; `soft` does that with the eyes half shut; `plate` finds the lines; `ink` draws. A
// line is where the distance bends (1 / distance is flat over anything flat, so a wall has none and its corners do), and, more lightly, where the colour does.
// Where everything changes at once, in leaves and in grass, only what stands out from the rest of it is drawn, and the rest is left to the hatching.
import * as THREE from './vendor/three.module.min.js';

const V = `varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
  NOISE = /* glsl */ `
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`,
  // press: how dark the ink; shake: how far a line strays; hatch: how much shade; wash: thin brown under it; bare: how much of the sheet is left empty round about
  HAND = { k: 1, press: 1, shake: 1, hatch: 1, wash: 0.5, bare: 1, detail: 1, way: 0 };
// Those who draw go about it differently. way: 0 with a pen, 1 charcoal, 2 pen and water, 3 cut in wood, 4 a fine pen and the patience of somebody who has learnt it
export const WAYS = { pen: 0, coal: 1, wash: 2, wood: 3, fine: 4 };

// Whoever paints takes the light as it should be: neither night nor glare.
function lit(rgb) {
  const l = [];
  for (let i = 0; i < rgb.length; i += 404) l.push(rgb[i] * 0.3 + rgb[i + 1] * 0.59 + rgb[i + 2] * 0.11);
  l.sort((a, b) => a - b);
  const lo = 0.6 * l[(l.length * 0.02) | 0],
    hi = Math.max(lo + 50, l[(l.length * 0.985) | 0]),
    mid = Math.min(0.9, Math.max(0.1, (l[(l.length * 0.5) | 0] - lo) / (hi - lo))),
    bent = Math.min(1.1, Math.max(0.6, Math.log(0.4) / Math.log(mid))), // the middle goes where a painter would have it
    to = Uint8Array.from(
      { length: 256 },
      (_, v) => 250 * Math.min(1, Math.max(0, (v - lo) / (hi - lo))) ** bent,
    );
  // and has earths and a few dear pigments, not every colour there is
  const out = new Uint8Array(rgb.length);
  for (let i = 0; i < rgb.length; i += 4) {
    const [r, g, b] = [to[rgb[i]], to[rgb[i + 1]], to[rgb[i + 2]]],
      m = r * 0.32 + g * 0.55 + b * 0.13;
    out[i] = Math.min(255, m + (r - m) * 0.8 + 3);
    out[i + 1] = m + (g - m) * 0.8;
    out[i + 2] = Math.max(0, m + (b - m) * 0.78 - 3);
    out[i + 3] = 255;
  }
  return out;
}

export class Drawn {
  constructor(stage) {
    this.stage = stage;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.flat = new THREE.Camera();
    const u = value => ({ value }),
      U = (this.U = {
        tC: u(null),
        tZ: u(null),
        tL: u(null),
        tS: u(null),
        tB: u(null),
        uNF: u(new THREE.Vector2()),
        uPx: u(new THREE.Vector2()), // one point of what goes in
        uDir: u(new THREE.Vector2()),
        uCut: u(new THREE.Vector4(0, 0, 1, 1)), // which part of the picture: from x, y, how wide, how high
        uTone: u(new THREE.Vector2(0, 1)), // darkest and lightest
        uA: u(0.66), // how high the sheet is, for 1 across
        uBend: u(new THREE.Vector4()), // tan of half the view, across and up; how far the eye looks down, sin and cos
        uHand: u(new THREE.Vector4()), // press, shake, close, hatch
        uHand2: u(new THREE.Vector4()), // wash, bare, k, how wide the sheet is in points
        uKeep: u(new THREE.Vector2()), // only what is nearer than x and further than y; 0 for everything
        tP: u(null),
        uWay: u(0),
        uOld: u(0),
        uDetail: u(1), // how much of the small things: stones, boards, tiles
        uClose: u(1),
      }),
      mat = f => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: `precision highp float;varying vec2 vU;${f}`, uniforms: U, depthTest: false, depthWrite: false }); // prettier-ignore
    this.look = mat(/* glsl */ `uniform sampler2D tC,tZ;uniform vec2 uNF,uPx,uTone;
float near(vec2 u){float z=textureLod(tZ,u,0.).x;return (uNF.y-z*(uNF.y-uNF.x))/(uNF.x*uNF.y);} // 1 / distance
void main(){
  // over four points each way: what is far off comes and goes in single ones
  vec3 c=vec3(0.);for(int i=0;i<4;i++)for(int j=0;j<4;j++)c+=textureLod(tC,vU+(vec2(float(i),float(j))-1.5)*uPx,0.).rgb;c*=.0625;
  float t=clamp((dot(c,vec3(.3,.59,.11))-uTone.x)/(uTone.y-uTone.x),0.,1.),w=near(vU),
    a=near(vU+vec2(uPx.x*2.,0.)),b=near(vU-vec2(uPx.x*2.,0.)),d=near(vU+vec2(0.,uPx.y*2.)),e=near(vU-vec2(0.,uPx.y*2.)),
    bend=max(abs(a+b-2.*w),abs(d+e-2.*w))/max(w,max(max(a,b),max(d,e)));
  gl_FragColor=vec4(t,(c.r-c.b)*.5+.5,smoothstep(.02,.3,bend),1.);}`);
    this.soft = mat(/* glsl */ `uniform sampler2D tL;uniform vec2 uDir;
void main(){vec4 c=vec4(0.);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/13.);c+=textureLod(tL,vU+uDir*float(i),0.)*k;w+=k;}gl_FragColor=c/w;}`);
    // The plate: everything a hand needs to know, and nothing of how it draws. Red: how light; green: how much of a line runs there; blue: how far away, 0 at the
    // lens and 1 for the sky; alpha: 1 where it is ground. A plate can be kept, and drawn by many hands.
    this.plate =
      mat(/* glsl */ `uniform sampler2D tZ,tL,tS,tB;uniform vec2 uNF,uPx,uKeep;uniform vec4 uCut,uBend;uniform float uA,uClose;
float near(vec2 u){float z=textureLod(tZ,u,0.).x;return (uNF.y-z*(uNF.y-uNF.x))/(uNF.x*uNF.y);}
vec2 lines(vec2 u,float r){
  vec2 x=vec2(r*uCut.z,0.),y=vec2(0.,r*uCut.w/uA);
  float w=near(u),a=near(u+x),b=near(u-x),c=near(u+y),d=near(u-y),e=near(u+x+y),f=near(u-x-y),g=near(u+x-y),h=near(u-x+y),
    top=max(max(max(a,b),max(c,d)),w),
    bend=max(max(abs(a+b-2.*w),abs(c+d-2.*w)),.8*max(abs(e+f-2.*w),abs(g+h-2.*w)))/top;
  vec4 s=textureLod(tS,u,0.);
  float full=1.-smoothstep(.40,.62,s.b),v=smoothstep(.035+.34*s.b,.10+.62*s.b,bend)*full; // full: where there is nothing but edges, one draws none
  vec3 A=textureLod(tL,u+x*1.3,0.).rgb,B=textureLod(tL,u-x*1.3,0.).rgb,C=textureLod(tL,u+y*1.3,0.).rgb,D=textureLod(tL,u-y*1.3,0.).rgb;
  float t=max(length(vec2(A.x-B.x,C.x-D.x)),1.5*length(vec2(A.y-B.y,C.y-D.y)))*uClose/(.16+.84*min(s.x,textureLod(tB,u,0.).x)); // in the shade the eye makes out as much, of less
  float hint=max(.44*smoothstep(.17,.46,t),.52*smoothstep(.006,.022,bend)*smoothstep(.30,.12,s.b)); // stones, boards, tiles: only hinted at, see ink
  t=smoothstep(.24+.42*s.b,.56+.6*s.b,t)*full;
  return vec2(max(max(v,.7*t),hint),top);
}
void main(){
  vec2 u=uCut.xy+vU*uCut.zw;vec2 l=vec2(0.);
  // a line is smoother than the picture it was seen in
  for(int i=0;i<4;i++)l+=lines(u+(vec2(float(i&1),float(i>>1))-.5)*.0011*vec2(uCut.z,uCut.w/uA),.00125);
  l*=.25;
  float w=near(u),dist=1./w,sky=smoothstep(.6,.9,dist/uNF.y*4.),far=clamp(log2(1.+dist)/14.7,0.,1.);
  // how what stands there lies: along the ground 1 / distance grows as evenly downwards as the ground is far below the eye
  vec2 q=(u*2.-1.)*uBend.xy;float down=q.y*uBend.w+uBend.z,wy=(near(u+vec2(0.,uPx.y*3.))-near(u-vec2(0.,uPx.y*3.)))/(uPx.y*6.),
    need=w*2.*uBend.y*uBend.w/min(down,-1e-3),flat_=down<-.004?smoothstep(.55,.2,abs(wy-need)/abs(need)):0.;
  float on=1.,line=smoothstep(.06,.70,l.x);
  if(uKeep.x>0.){on=smoothstep(uKeep.x*1.03,uKeep.x,dist);line*=smoothstep(uKeep.x*1.03,uKeep.x,1./l.y);}
  vec4 S=textureLod(tS,u,0.);float tone=mix(textureLod(tL,u,0.).x,S.x,mix(.6,1.,smoothstep(.22,.5,S.b)));
  // the eye gets used to the shade: what is dark all over is drawn as if it were lighter, and what is darker still in it stands out
  float all=textureLod(tB,u,0.).x;tone=clamp(tone*mix(1.,.66/max(all,.12),.62*smoothstep(.62,.25,all)),0.,1.);
  gl_FragColor=vec4(mix(1.,tone,on),line,on<.5?1.:max(sky,far*.96),flat_*on);}`);
    // One hand puts it on paper.
    this.ink =
      mat(/* glsl */ `uniform sampler2D tP;uniform vec4 uHand,uHand2;uniform float uA,uDetail;${NOISE}
vec4 at(vec2 p){return textureLod(tP,vec2(p.x,1.-p.y/uA),0.);}
float K;
// Strokes side by side, one way; they begin and end where a hand would lift. dark: 0 to 1
float strokes(vec2 p,float way,float gap,float dark,float n){
  vec2 c=vec2(cos(way),sin(way));float s=dot(p,c),v=dot(p,vec2(-c.y,c.x));
  v+=gap*.55*(n1(vec2(s*9.,v*4.+n))-.5)+gap*.35*(n1(vec2(s*31.,floor(v/gap)*3.7+n))-.5);
  float i=floor(v/gap),f=abs(fract(v/gap)-.5)*gap,run=s*(5.+3.*h1(vec2(i,n)))+7.*h1(vec2(i,n+3.)),
    lift=smoothstep(.0,.10,fract(run))*smoothstep(1.,.86,fract(run)),there=step(h1(vec2(i,floor(run)+n)),.35+dark*1.1),
    thick=(.00042+.00062*dark)*(.55+.45*lift);
  return there*lift*smoothstep(thick+K,thick-K*.4,f)*(.55+.45*dark);
}
void main(){
  vec2 p=vec2(vU.x,(1.-vU.y)*uA);float k=uHand2.z,press=uHand.x,shake=uHand.y;K=.75/uHand2.w;
  float grain=n1(p*vec2(420.,390.)+k)*.5+n1(p*vec2(130.,900.))*.3+n1(p*31.)*.6;
  vec3 paper=vec3(.937,.886,.765)*(1.-.045*(grain-.7))-.03*smoothstep(.55,.95,n1(p*5.+k));
  // the drawing stops before the sheet does, and not all round at once
  vec2 e=min(p,vec2(1.,uA)-p);float rag=.5*n1(p*7.+k*3.)+.5*n1(p*vec2(40.,18.)+k),
    edge=min(e.x,e.y)+.09*(rag-.62)*uHand2.y,all=smoothstep(.0,.035,edge-.018*uHand2.y),
    mid=1.-smoothstep(.12,.72,length((p-vec2(.5,uA*.5))*vec2(1.,1.15))); // one looks harder in the middle
  // twice, and never quite in the same place
  vec2 w1=vec2(n1(p*11.+k),n1(p*11.+k+40.))-.5,w2=vec2(n1(p*46.+k+9.),n1(p*46.+k+70.))-.5,w3=vec2(n1(p*7.+k+90.),n1(p*7.+k+130.))-.5;
  vec4 A=at(p+shake*(.0042*w1+.0016*w2)),B=at(p+shake*(.0095*w3+.0022*w2.yx+.0012)),C=at(p+shake*.004*w1);
  float far1=smoothstep(.25,.65,A.z),thin=mix(1.,.5,far1),
    here=smoothstep(.42,.62,n1(p*5.5+k*1.7)+.25*n1(p*19.+k)-.05)*uDetail,
    ink=mix(A.y*1.5*here,A.y,smoothstep(.22,.62,A.y))*thin*(.72+.5*n1(p*23.+k))*(.72+.28*mid),
    again=B.y*.42*thin*smoothstep(.34,.62,n1(p*4.+k+17.));
  ink=max(ink,again);
  float sky=smoothstep(.965,.99,C.z),haze=mix(1.,.45,smoothstep(.40,.72,C.z)),
    d=(1.-C.x+.16*(rag-.5))*haze*(1.-sky)*uHand.w*mix(1.,.80-.22*smoothstep(uA*.62,uA*.95,p.y),C.w),way=mix(-.86,-.08,step(.5,C.w)),h=0.;
  h=max(h,strokes(p,way,.0068,smoothstep(.40,.95,d),k)*smoothstep(.40,.52,d));
  h=max(h,strokes(p,way+.30,.0060,smoothstep(.58,1.,d),k+5.)*smoothstep(.58,.68,d));
  h=max(h,strokes(p,way-.75,.0062,smoothstep(.74,1.,d),k+11.)*smoothstep(.74,.82,d));
  // a cloud or two, in long light strokes
  h=max(h,sky*strokes(p,-.10,.0085,.12,k+21.)*smoothstep(.40,.60,1.-C.x)*.6);
  h*=.80*mix(.75,1.,mid);
  float brown=uHand2.x*(.10*smoothstep(.36,.42,d+.05*(rag-.5))+.13*smoothstep(.62,.67,d+.05*(rag-.5)))*all;
  vec3 c=mix(paper,vec3(.45,.32,.19),brown);
  float blot=clamp(max(ink,h)*press*all*(.90+.2*grain),0.,1.);
  gl_FragColor=vec4(mix(c,vec3(.165,.115,.075),blot*.93),1.);}`);
    // Other ways of putting the same plate on paper: way 1 charcoal, smudged with a thumb; 2 a thin pen and brown water in three strengths; 3 cut in wood and printed;
    // 4 a fine pen: lines close together that bend with whatever they lie on, crossed once, twice, three times, the darker it is.
    this.other =
      mat(/* glsl */ `uniform sampler2D tP;uniform vec4 uHand,uHand2;uniform float uA,uDetail,uWay;${NOISE}
vec4 at(vec2 p){return textureLod(tP,vec2(p.x,1.-p.y/uA),0.);}
float v0(vec2 p,vec2 c){return dot(p,vec2(-c.y,c.x));}
vec4 soft(vec2 p,float r){vec4 c=at(p)*2.;for(int i=0;i<8;i++){float a=float(i)*.785;c+=at(p+r*vec2(cos(a),sin(a)))+.6*at(p+1.9*r*vec2(sin(a+.4),cos(a+.4)));}return c/14.8;}
// One way of such lines. They fade out where the light begins, and thicken into the dark.
float engraved(vec2 p,float way,float gap,float form,float dark,float n){
  vec2 c=vec2(cos(way),sin(way));float s=dot(p,c),v=dot(p,vec2(-c.y,c.x))+.026*form+gap*.5*(n1(vec2(s*7.,v0(p,c)*5.+n))-.5),i=floor(v/gap),f=abs(fract(v/gap)-.5)*gap,
    d=dark*(.86+.28*n1(vec2(s*26.,i*1.7+n))),thick=gap*(.045+.23*d),K=.62/uHand2.w;
  return smoothstep(.04,.16,d)*smoothstep(thick+K,thick-K,f)*(.50+.45*d);}
void main(){
  vec2 p=vec2(vU.x,(1.-vU.y)*uA);float k=uHand2.z,press=uHand.x,shake=uHand.y;
  float grain=n1(p*vec2(420.,390.)+k)*.5+n1(p*vec2(130.,900.))*.3+n1(p*31.)*.6,tooth=.6*n1(p*780.+k)+.4*n1(p*vec2(330.,410.));
  vec3 paper=vec3(.937,.886,.765)*(1.-.045*(grain-.7))-.03*smoothstep(.55,.95,n1(p*5.+k));
  vec2 e=min(p,vec2(1.,uA)-p);float rag=.5*n1(p*7.+k*3.)+.5*n1(p*vec2(40.,18.)+k),all=smoothstep(0.,.045,min(e.x,e.y)+.08*(rag-.62)*uHand2.y-.016*uHand2.y);
  vec2 w1=vec2(n1(p*11.+k),n1(p*11.+k+40.))-.5,w2=vec2(n1(p*46.+k+9.),n1(p*46.+k+70.))-.5;
  vec2 q=p+shake*(.0042*w1+.0016*w2);vec4 A=at(q),S=soft(p+shake*.004*w1,.0055);
  float sky=smoothstep(.965,.99,A.z),haze=mix(1.,.4,smoothstep(.40,.72,A.z)),here=smoothstep(.42,.62,n1(p*5.5+k*1.7)+.25*n1(p*19.+k)-.05)*uDetail,
    line=mix(A.y*1.5*here,A.y,smoothstep(.22,.62,A.y))*mix(1.,.55,smoothstep(.25,.65,A.z)),d=(1.-S.x)*haze*(1.-sky)*uHand.w;
  vec3 c=paper;
  if(uWay<1.5){
    // charcoal: the grain of the paper stays white where one does not press; the thumb goes over the shade
    float thick=max(line,.8*max(at(q+vec2(.0012,.0006)).y,at(q-vec2(.0010,.0012)).y)),
      shade=smoothstep(.22,1.05,d+.10*(rag-.5))*(.62+.35*n1(p*vec2(9.,26.)+k)),
      rub=.42*shade,dust=smoothstep(1.02-shade*1.05,1.12-shade*.62,tooth),coal=max(rub+.55*dust*shade,thick*smoothstep(.12,.55,tooth+thick*.55));
    c=mix(paper,vec3(.115,.105,.10),clamp(coal*press*all,0.,.94));
  }else if(uWay<2.5){
    // water: flat within, darker where it dried
    float t=(1.-soft(p,.014).x)*haze*(1.-sky)*uHand.w+.05*(n1(p*8.+k)-.5)+.035*(n1(p*37.+k)-.5),wet=0.;
    for(int i=0;i<3;i++){float at0=.40+.17*float(i),in0=smoothstep(at0,at0+.018,t);wet+=in0*(.15+.07*float(i))+.07*in0*smoothstep(at0+.07,at0+.012,t);}
    vec3 tint=mix(vec3(.47,.33,.20),vec3(.30,.29,.30),.35+.4*n1(p*2.3+k));
    c=mix(paper,paper*tint*1.35,clamp(wet*uHand2.x*1.7*(.85+.3*grain)*all,0.,.86));
    c=mix(c,vec3(.17,.12,.085),clamp(line*.82*press*(.6+.5*n1(p*23.+k))*all,0.,.93));
  }else if(uWay>3.5){
    float form=soft(p,.016).x,t=clamp((1.-soft(p,.0035).x)*haze*(1.-sky)*uHand.w+.05*(rag-.5),0.,1.),h=0.,lean=.10*(fract(k*.61)-.5);
    h=max(h,engraved(p,-.92+lean,.0050,form,smoothstep(.10,.85,t),k));
    h=max(h,engraved(p,-.30+lean,.0054,form,smoothstep(.36,1.,t),k+3.));
    h=max(h,engraved(p,.62+lean,.0052,form,smoothstep(.58,1.05,t),k+7.));
    h=max(h,engraved(p,1.45+lean,.0050,form,smoothstep(.76,1.1,t),k+13.));
    // the outline swells and thins, and is gone over where something lies in the shade
    float o=smoothstep(.42-.16*t,1.02,A.y)*(.60+.45*n1(p*17.+k)+.35*t),twice=.4*smoothstep(.6,1.,at(q+vec2(.0016,.0011)).y)*smoothstep(.4,.8,t);
    c=mix(paper+.012,vec3(.135,.095,.065),clamp(max(max(o,twice),h)*press*all,0.,.95));
  }else{
    // wood: the knife leaves ridges; they run with the slope of the light, and are as thick as it is dark
    float form=soft(p,.012).x,tilt=.19+.2*(fract(k*.37)-.5),v=p.y*cos(tilt)-p.x*sin(tilt)+.012*form+.0024*(n1(p*vec2(13.,22.)+k)-.5),gap=mix(.0082,.0066,step(.5,A.w)),
      f=abs(fract(v/gap)-.5)*2.,dark=clamp(d*1.02-.10,0.,1.),K=1.5/(uHand2.w*gap),width=smoothstep(.12,1.05,dark)*(1.+.25*(n1(p*vec2(70.,40.))-.5)),ridge=smoothstep(f-K,f+K,width*.9)*step(.10,width);
    float cut=smoothstep(.16,.36,max(line,.9*max(at(q+vec2(.0014,.0)).y,at(q+vec2(0.,.0014)).y))),ink=max(ridge,cut)*step(.06,n1(p*150.+k)+.25*n1(p*33.));
    vec2 rim=abs(p-vec2(.5,uA*.5))-vec2(.5,uA*.5)+.028+.0015*(n1(p*30.+k)-.5);float o=max(rim.x,rim.y),frame=smoothstep(.0011,.0,abs(o+.002)-.0016);
    ink=max(ink*smoothstep(.001,-.001,o+.004),frame);
    c=mix(paper,vec3(.10,.085,.075),clamp(ink*press*(.84+.16*tooth),0.,.95));
  }
  gl_FragColor=vec4(c,1.);}`);
    // Paint. tC: the colours; first one lays down patches, each as even as it can be found (the calmest of eight quarters round a point), then the brush goes over them.
    this.patch = mat(/* glsl */ `uniform sampler2D tC;uniform vec2 uDir;uniform float uA,uClose;${NOISE}
void main(){
  vec4 best=vec4(0.);float sum=0.;
  for(int s=0;s<8;s++){
    vec3 m=vec3(0.),v=vec3(0.);float n=0.,a0=float(s)*.7854;
    for(int i=0;i<5;i++)for(int j=-1;j<=1;j++){float a=a0+float(j)*.262,r=(float(i)+.6)*uClose;vec3 c=textureLod(tC,vU+uDir*r*vec2(cos(a),sin(a)),0.).rgb;m+=c;v+=c*c;n+=1.;}
    m/=n;v=abs(v/n-m*m);float w=1./(1.+pow(900.*(v.r+v.g+v.b),3.));best+=vec4(m,1.)*w;}
  gl_FragColor=vec4(best.rgb/best.w,1.);}`);
    this.brush =
      mat(/* glsl */ `uniform sampler2D tC,tS,tP;uniform vec2 uDir;uniform float uA,uOld;uniform vec4 uHand2;${NOISE}
vec3 at(vec2 u){return textureLod(tC,u,0.).rgb;}
float lum(vec2 u){return dot(textureLod(tS,u,0.).rgb,vec3(.3,.59,.11));}
// How the hairs of the brush lie: along whatever is painted, and where nothing changes in big loose strokes
float hairs(vec2 u,vec2 way,float k){float s=0.,n=0.;for(int i=-7;i<=7;i++){vec2 q=u+way*uDir*float(i)*1.6;s+=n1(q*vec2(1.,uA)*330.+k)+.5*n1(q*vec2(1.,uA)*150.+k);n+=1.5;}return s/n;}
void main(){
  vec2 p=vec2(vU.x,vU.y*uA),o=uDir*5.;float k=uHand2.z;
  vec2 g=vec2(lum(vU+vec2(o.x,0.))-lum(vU-vec2(o.x,0.)),lum(vU+vec2(0.,o.y))-lum(vU-vec2(0.,o.y)));
  float a=5.*n1(p*2.6+k)+1.4*n1(p*17.+k),edge=smoothstep(.015,.10,length(g));vec2 loose=vec2(cos(a),sin(a)),way=normalize(mix(loose,vec2(-g.y,g.x)/(length(g)+1e-4)*sign(dot(loose,vec2(-g.y,g.x))+1e-5),edge)+1e-4);
  float h=hairs(vU,way,k),hx=hairs(vU+vec2(uDir.x*1.5,0.),way,k),hy=hairs(vU+vec2(0.,uDir.y*1.5),way,k);
  vec3 c=at(vU+(h-.5)*way.yx*vec2(1.,-1.)*uDir*7.);
  float l=dot(c,vec3(.3,.59,.11)),thick=.35+.9*smoothstep(.15,.7,l); // light is laid on thickly, shade is thin
  c=mix(vec3(l),c,1.12);c*=1.+.20*(h-.5);c+=thick*.5*((hx-h)*.8+(hy-h));
  // canvas, varnish that has gone brown, dark corners, and cracks when it is old
  vec2 w=p*uHand2.w/3.2;float weave=sin(w.x*3.1416)*sin(w.y*3.1416);c*=1.+.035*weave;
  c=mix(c,c*c*(3.-2.*c),.35);
  vec3 brown=mix(vec3(1.02,.985,.92),vec3(.98,.86,.62),uOld);c*=brown;c+=vec3(.020,.012,.004)*(.4+uOld);
  vec2 q=vU-.5;c*=1.-.55*smoothstep(.28,.78,length(q*vec2(1.05,1.)));
  vec2 z=p*34.+k,i=floor(z),f=fract(z);float d1=9.,d2=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 n=vec2(float(x),float(y)),r=n+vec2(h1(i+n),h1(i+n+37.))-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}
  c*=1.-.30*smoothstep(.35,1.,uOld)*smoothstep(.055,.0,sqrt(d2)-sqrt(d1))*smoothstep(.35,.65,n1(p*6.+k));
  gl_FragColor=vec4(clamp(c,0.,1.),1.);}`);
  }
  // Before the game draws.
  open() {
    const { stage } = this,
      r = stage.renderer;
    stage.fit();
    const s = r.getDrawingBufferSize(new THREE.Vector2());
    if (!this.all || this.w !== s.x || this.h !== s.y) {
      this.close();
      this.w = s.x;
      this.h = s.y;
      const make = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.ceil(w), Math.ceil(h), { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }), // prettier-ignore
        k = Math.max(1, Math.min(s.x, s.y) / 700); // a hand sees no more than that, however sharp the screen is
      this.pic = make(s.x, s.y, { depthBuffer: true });
      this.pic.depthTexture = new THREE.DepthTexture(s.x, s.y, THREE.FloatType);
      this.pic.depthTexture.minFilter = this.pic.depthTexture.magFilter = THREE.NearestFilter;
      this.seen = make(s.x / k, s.y / k);
      this.half = [0, 1].map(() => make(s.x / k / 3, s.y / k / 3));
      this.broad = [0, 1].map(() => make(s.x / k / 11, s.y / k / 11));
      this.tiny = make(32, 32);
      this.all = [this.pic, this.seen, ...this.half, ...this.broad, this.tiny];
    }
    stage.target = this.pic;
  }
  close() {
    for (const t of this.all ?? []) (t.depthTexture?.dispose(), t.dispose());
    this.all = null;
    if (this.stage.target === this.pic) this.stage.target = null;
    this.made?.dispose();
    this.pic = this.made = null;
  }
  #pass(mat, to) {
    const r = this.stage.renderer;
    this.quad.material = mat;
    r.setRenderTarget(to);
    r.render(this.quad, this.flat);
  }
  // How dark and how light it is altogether, as an eye gets used to it. at once: for a picture by itself.
  #tone(once) {
    const { U } = this,
      r = this.stage.renderer,
      n = 32,
      px = (this.px ??= new Uint8Array(n * n * 4));
    if (!once && (this.wait = (this.wait ?? 0) - 1) > 0) return;
    this.wait = 12;
    U.uTone.value.set(0, 1);
    this.#pass(this.look, this.tiny);
    r.readRenderTargetPixels(this.tiny, 0, 0, n, n, px);
    const l = Array.from({ length: n * n }, (_, i) => px[i * 4] / 255).sort((a, b) => a - b),
      lo = l[(n * n * 0.03) | 0],
      hi = Math.max(lo + 0.14, l[(n * n * 0.93) | 0]),
      t = (this.lohi ??= [lo, hi]),
      k = once ? 1 : 0.35;
    t[0] += (lo - t[0]) * k;
    t[1] += (hi - t[1]) * k;
  }
  // From what the game has drawn to a plate. cut: [x, y, wide, high] of the picture, 0 to 1 from below. far: nothing beyond that; close: how much of the small things.
  #etch(cut, wide, high, { once, far = 0, close = 1 } = {}) {
    const { stage, U, w, h } = this,
      { cam, eye } = stage,
      t = Math.tan((cam.fov * Math.PI) / 360);
    if (this.made?.width !== wide || this.made.height !== high) {
      this.made?.dispose();
      this.made = new THREE.WebGLRenderTarget(wide, high, { depthBuffer: false });
    }
    U.tC.value = this.pic.texture;
    U.tZ.value = this.pic.depthTexture;
    U.uNF.value.set(cam.near, cam.far);
    U.uPx.value.set(1 / w, 1 / h);
    this.#tone(once);
    U.uTone.value.set(...this.lohi);
    this.#pass(this.look, this.seen);
    U.tL.value = this.seen.texture;
    U.uDir.value.set(1.1 / this.half[0].width, 0);
    this.#pass(this.soft, this.half[0]);
    U.tL.value = this.half[0].texture;
    U.uDir.value.set(0, 1.1 / this.half[0].height);
    this.#pass(this.soft, this.half[1]);
    U.tL.value = this.half[1].texture;
    U.uDir.value.set(1.1 / this.broad[0].width, 0);
    this.#pass(this.soft, this.broad[0]);
    U.tL.value = this.broad[0].texture;
    U.uDir.value.set(0, 1.1 / this.broad[0].height);
    this.#pass(this.soft, this.broad[1]);
    U.tB.value = this.broad[1].texture;
    U.tL.value = this.seen.texture;
    U.tS.value = this.half[1].texture;
    U.uCut.value.set(...cut);
    U.uA.value = high / wide;
    U.uBend.value.set(t * cam.aspect, t, Math.sin(eye.pitch), Math.cos(eye.pitch));
    U.uKeep.value.set(far, 0);
    U.uClose.value = close;
    this.#pass(this.plate, this.made);
    return this.made;
  }
  #hand(hand, texture, wide, high) {
    const { U } = this,
      o = { ...HAND, ...hand };
    U.tP.value = texture;
    U.uA.value = high / wide;
    U.uHand.value.set(o.press, o.shake, 0, o.hatch);
    U.uHand2.value.set(o.wash, o.bare, o.k % 97, wide);
    U.uDetail.value = o.detail;
    U.uWay.value = o.way;
    return o.way ? this.other : this.ink;
  }
  // On to the screen.
  show({ hand } = {}) {
    const { stage, w, h } = this,
      k = Math.min(1, 1100 / Math.max(w, h)),
      t = this.#etch([0, 0, 1, 1], Math.round(w * k), Math.round(h * k));
    this.#pass(this.#hand(hand, t.texture, w, h), null);
    stage.renderer.setRenderTarget(null);
    stage.target = null;
  }
  // What is before the eye, as a plate: { px: RGBA from below, wide, high }. mid: which part of the picture is its middle; tall: how much of its height is used at most.
  take({ wide = 960, a = 0.66, mid = [0.5, 0.5], tall = 1, far, close, over, colour } = {}) {
    const { stage, w, h } = this,
      r = stage.renderer,
      high = Math.round(wide * a),
      cw = Math.min(1, (h * tall) / a / w),
      ch = (cw * w * a) / h,
      cut = [Math.min(1 - cw, Math.max(0, mid[0] - cw / 2)), Math.min(1 - ch, Math.max(0, mid[1] - ch / 2)), cw, ch], // prettier-ignore
      t = this.#etch(cut, wide, high, { once: true, far, close }),
      px = new Uint8Array(wide * high * 4);
    r.readRenderTargetPixels(t, 0, 0, wide, high, px);
    const rgb = colour && this.#colours(cut, wide, high);
    for (const m of over ? [over].flat() : []) this.#over(m, { px, wide, high, rgb }, cut);
    r.setRenderTarget(null);
    stage.target = null;
    return { px, wide, high, rgb };
  }
  // What a mesh of likeness.js draws better than the plate has it: how much ink, and how far it counts.
  #over(mesh, { px, wide, high, rgb }, [x, y, cw, ch]) {
    const { stage, w, h } = this,
      { cam, renderer: r } = stage,
      to = new THREE.WebGLRenderTarget(w, h),
      got = new Uint8Array(w * h * 4),
      { uniforms: M } = mesh.material,
      was = r.getClearColor(new THREE.Color()),
      clear = r.getClearAlpha();
    M.tZ.value = this.pic.depthTexture;
    M.uNF.value.set(cam.near, cam.far);
    M.uSize.value.set(w, h);
    r.setRenderTarget(to);
    r.setClearColor(0, 0);
    r.clear();
    r.render(mesh, cam);
    r.readRenderTargetPixels(to, 0, 0, w, h, got);
    r.setClearColor(was, clear);
    to.dispose();
    for (let j = 0; j < high; j++)
      for (let i = 0; i < wide; i++) {
        const X = Math.min(w - 1.001, Math.max(0, (x + ((i + 0.5) / wide) * cw) * w - 0.5)),
          Y = Math.min(h - 1.001, Math.max(0, (y + ((j + 0.5) / high) * ch) * h - 0.5)),
          [a, b] = [Math.floor(X), Math.floor(Y)],
          at = n => {
            const v = (a, b) => got[(b * w + a) * 4 + n] * (n === 2 ? 1 : got[(b * w + a) * 4 + 2] / 255);
            return (v(a, b) * (a + 1 - X) + v(a + 1, b) * (X - a)) * (b + 1 - Y) + (v(a, b + 1) * (a + 1 - X) + v(a + 1, b + 1) * (X - a)) * (Y - b); // prettier-ignore
          },
          on = at(2) / 255,
          k = (j * wide + i) * 4;
        if (on < 0.01) continue;
        px[k + 1] = px[k + 1] * (1 - on) + at(1);
        px[k] *= 1 - 0.8 * (at(0) / 255);
        // in oil the same strokes are a darker red of the skin itself
        if (rgb) for (let n = 0; n < 3; n++) rgb[k + n] *= 1 - (at(1) / 255) * [0.62, 0.74, 0.78][n];
      }
  }
  #colours([x, y, cw, ch], wide, high) {
    const { U, stage } = this,
      to = new THREE.WebGLRenderTarget(wide, high, { depthBuffer: false }),
      rgb = new Uint8Array(wide * high * 4);
    this.copy ??= new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: `precision highp float;varying vec2 vU;uniform sampler2D tC;uniform vec4 uCut;uniform vec2 uPx;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=textureLod(tC,uCut.xy+vU*uCut.zw+(vec2(float(i&1),float(i>>1))-.5)*uPx,0.).rgb;gl_FragColor=vec4(c*.25,1.);}`, uniforms: U, depthTest: false, depthWrite: false }); // prettier-ignore
    U.tC.value = this.pic.texture;
    U.uCut.value.set(x, y, cw, ch);
    this.#pass(this.copy, to);
    stage.renderer.readRenderTargetPixels(to, 0, 0, wide, high, rgb);
    to.dispose();
    return rgb;
  }
  // A plate that was taken with its colours, in oil: a canvas. old: 0 fresh to 1 brown and cracked; k: whose brush; fine: 1, more for a coarser one
  paint({ rgb, wide: w, high: h }, { wide = 1100, k = 1, old = 0.3, fine = 1 } = {}) {
    const { U } = this,
      high = Math.round((wide * h) / w),
      make = () => new THREE.WebGLRenderTarget(wide, high, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), // prettier-ignore
      [a, b, c] = [make(), make(), make()],
      from = new THREE.DataTexture(lit(rgb), w, h);
    from.minFilter = from.magFilter = THREE.LinearFilter;
    from.needsUpdate = true;
    U.uA.value = high / wide;
    U.uDir.value.set(1 / wide, 1 / high);
    U.uOld.value = old;
    U.uHand2.value.set(0, 0, k % 97, wide);
    U.uClose.value = 1.15 * fine;
    U.tC.value = from;
    this.#pass(this.patch, a);
    U.uClose.value = 0.7 * fine;
    U.tC.value = a.texture;
    this.#pass(this.patch, b);
    U.tC.value = U.tS.value = b.texture;
    this.#pass(this.brush, c);
    const out = this.#canvas(c, wide, high);
    for (const t of [a, b, c, from]) t.dispose();
    return out;
  }
  #canvas(to, wide, high) {
    const r = this.stage.renderer,
      px = new Uint8Array(wide * high * 4),
      c = Object.assign(document.createElement('canvas'), { width: wide, height: high }),
      q = c.getContext('2d'),
      im = q.createImageData(wide, high);
    r.readRenderTargetPixels(to, 0, 0, wide, high, px);
    r.setRenderTarget(null);
    for (let y = 0; y < high; y++) im.data.set(px.subarray((high - 1 - y) * wide * 4, (high - y) * wide * 4), y * wide * 4); // prettier-ignore
    q.putImageData(im, 0, 0);
    return c;
  }
  // A plate as somebody draws it: a canvas so many points wide.
  sheet(plate, { wide = 1200, hand } = {}) {
    const r = this.stage.renderer,
      high = Math.round((wide * plate.high) / plate.wide),
      to = new THREE.WebGLRenderTarget(wide, high, { depthBuffer: false }),
      from = new THREE.DataTexture(plate.px, plate.wide, plate.high),
      was = r.getRenderTarget();
    from.minFilter = from.magFilter = THREE.LinearFilter;
    from.needsUpdate = true;
    this.#pass(this.#hand(hand, from, wide, high), to);
    const c = this.#canvas(to, wide, high);
    r.setRenderTarget(was);
    to.dispose();
    from.dispose();
    return c;
  }
}
