// The island as one sees it from the air while the ages go by. What there is to see comes from island.js; here it gets light, sea, smoke and fire.
// Everything in metres, 0 at the first level of the sea. A moment is one number, `when`: 0 is before the fire, 1 when the fires go out, 2 when the rain is done.
import * as THREE from 'base/vendor/three.module.min.js';
import { hash, smooth, lerp } from 'base/random.js';
import { N, SIZE } from './island.js';

const { min, max, floor, sin, cos, hypot, PI, round, sqrt, abs } = Math,
  WIDE = N * SIZE,
  RIVERS = matchMedia?.('(pointer:coarse)').matches ? 1024 : 2048,
  half = THREE.DataUtils.toHalfFloat,
  NOISE = /* glsl */ `
precision highp float;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
float fbm(vec2 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+17.3;a*=.5;}return s;}`,
  // One sky for the dome, the haze and the water.
  SKY = /* glsl */ `
uniform vec3 uSun;uniform float uDay,uAsh;
vec3 sky(vec3 d){float y=max(d.y,0.),s=max(dot(d,uSun),0.),low=smoothstep(.45,.0,abs(uSun.y))*smoothstep(-.32,-.02,uSun.y);
  vec3 day=mix(vec3(.50,.60,.70),vec3(.085,.20,.44),pow(y,.48)),night=mix(vec3(.016,.022,.036),vec3(.004,.007,.017),pow(y,.5));
  vec3 c=mix(night,day,uDay);c+=low*(vec3(.95,.34,.10)*exp(-y*7.)*(.16+.55*pow(s,5.))+vec3(.35,.16,.20)*exp(-y*3.)*.22);
  c+=uDay*vec3(1.,.82,.56)*(pow(s,9.)*.16+pow(s,220.)*.55);return mix(c,vec3(dot(c,vec3(.33)))*vec3(.80,.72,.66),uAsh*.75);}
vec3 air(vec3 c,vec3 d,float far){float k=1.-exp(-far/uAir);return mix(c,sky(normalize(vec3(d.x,max(d.y,.015),d.z))),k*.92);}
vec3 show(vec3 c){c*=uExp;c=c*(1.+c*.08)/(1.+c*.72);return pow(max(c,0.),vec3(1./2.2));}`,
  LAND = /* glsl */ `
uniform sampler2D tH;uniform float uSea,uTime;
vec4 tap(vec2 p){ // smooth in both ways, from four looks
  vec2 u=p/${SIZE.toFixed(1)}+${(N / 2).toFixed(1)}-.5,i=floor(u),f=u-i,g=1.-f;
  vec2 w0=g*g*g/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w2=(4.-6.*g*g+3.*g*g*g)/6.,w3=f*f*f/6.,a=w0+w1,b=w2+w3;
  vec2 A=(i-.5+w1/a)/${N.toFixed(1)}+.0,B=(i+1.5+w3/b)/${N.toFixed(1)};A+=0./${N.toFixed(1)};
  return (texture2D(tH,A)*a.x+texture2D(tH,vec2(B.x,A.y))*b.x)*a.y+(texture2D(tH,vec2(A.x,B.y))*a.x+texture2D(tH,B)*b.x)*b.y;}`;

const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); // prettier-ignore
  g.setIndex([0, 1, 2, 2, 1, 3]);
  return g;
};
export class Birth {
  constructor(renderer, island) {
    Object.assign(this, { renderer, island, eye: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 } });
    this.cam = new THREE.PerspectiveCamera(40, 1, 6, 130000);
    this.scene = new THREE.Scene();
    const D = new Uint16Array(N * N * 4),
      tex = (this.tH = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.HalfFloatType));
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    this.cv = [0, 1].map(() => {
      const c = document.createElement('canvas');
      c.width = c.height = RIVERS;
      const t = new THREE.CanvasTexture(c);
      t.flipY = false;
      t.generateMipmaps = true;
      t.anisotropy = 8;
      return { c, g: c.getContext('2d'), t, of: -1 };
    });
    this.h = new Float32Array(N * N);
    this.lit = new Float32Array(N * N);
    const u = v => ({ value: v }),
      U = (this.U = {
        tH: u(tex),
        tR0: u(this.cv[0].t),
        tR1: u(this.cv[1].t),
        uMixR: u(0),
        uSea: u(0),
        uTime: u(0),
        uSun: u(new THREE.Vector3(0.5, 0.4, 0.3)),
        uDay: u(1),
        uAsh: u(0),
        uAir: u(60000),
        uExp: u(1),
        uEye: u(new THREE.Vector3()),
        uOld: u(0),
        uFire: u(0),
        uVents: u(island.vents.map(v => new THREE.Vector4(v.x, 0, v.z, 0))),
        uCloud: u(0),
      }),
      mat = (vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: U, ...o }), // prettier-ignore
      head = `${NOISE}\nuniform float uAir,uExp,uOld;uniform vec3 uEye;varying vec3 vP;`,
      add = (g, m, order) => {
        const o = new THREE.Mesh(g, m);
        o.frustumCulled = false;
        o.renderOrder = order;
        this.scene.add(o);
        return o;
      };
    // ---- the land
    const M = 480,
      g = new THREE.PlaneGeometry(1, 1, M, M);
    g.rotateX(-PI / 2);
    // finer in the middle, where the towns will be looked for
    add(
      g,
      mat(
        `${head}${LAND}varying vec4 vD;
float rough(vec2 p,float h){float s=smoothstep(0.,260.,h-uSea);return s*((fbm(p/420.,4)-.47)*70.+(abs(vn(p/210.+9.)-.5)-.25)*34.);}
void main(){vec2 p=position.xz*${(WIDE * 0.9).toFixed(1)};vD=tap(p);float y=vD.x+rough(p,vD.x)*(.35+.65*smoothstep(0.,.6,uOld));vP=vec3(p.x,y,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP-uEye,1.);}`,
        `${head}${SKY}${LAND}varying vec4 vD;uniform sampler2D tR0,tR1;uniform float uMixR;uniform vec4 uVents[${island.vents.length}];
void main(){vec2 p=vP.xz;vec3 d=vP-uEye;float far=length(d);d/=far;
  if(vP.y<uSea-60.)discard;
  float e=max(75.,far*.004);vec4 T=vD;float hx=tap(p+vec2(e,0.)).x-tap(p-vec2(e,0.)).x,hz=tap(p+vec2(0.,e)).x-tap(p-vec2(0.,e)).x;
  vec2 gr=vec2(hx,hz)/(2.*e);float steep=length(gr),up=vP.y-uSea;
  // gullies and rubble finer than the squares: they run down the slope
  float near=1.-smoothstep(9000.,30000.,far);vec2 q=p/95.;float k=smoothstep(.05,.5,steep);
  float n0=fbm(q,4),nx=fbm(q+vec2(.35,0.),4)-n0,nz=fbm(q+vec2(0.,.35),4)-n0;float m0=fbm(p/520.,3),mx=fbm(p/520.+vec2(.2,0.),3)-m0,mz=fbm(p/520.+vec2(0.,.2),3)-m0;
  vec3 n=normalize(vec3(-gr.x*1.25,1.,-gr.y*1.25)-vec3(nx,0.,nz)*(1.1*near+.25)*(.35+k)-vec3(mx,0.,mz)*1.3*(.3+k));
  float green=T.y*smoothstep(.0,.35,T.y+(n0-.5)*.7),lava=T.z,shade=T.w;
  vec3 young=vec3(.034,.031,.031)*(.6+.9*n0),old=mix(vec3(.135,.092,.062),vec3(.19,.165,.135),smoothstep(.35,.7,m0))*(.6+.8*n0),rock=mix(young,old,smoothstep(.02,.35,uOld));
  float wood=smoothstep(.30,.62,green+(m0-.5)*.5-steep*.10);
  vec3 grass=mix(vec3(.115,.125,.034),vec3(.070,.105,.026),m0),trees=vec3(.020,.045,.013)*(.35+1.4*mix(.5,fbm(p/16.,3),smoothstep(5000.,1500.,far))+.9*(fbm(p/60.,3)-.4));
  vec3 alb=mix(rock,mix(grass,trees,wood),smoothstep(.12,.45,green));
  alb=mix(alb,vec3(.42,.35,.23)*(.8+.3*n0),smoothstep(3.6,1.2,up+(n0-.5)*2.5)*smoothstep(.18,.05,steep)*smoothstep(.1,.5,uOld));
  vec2 ru=p/${WIDE.toFixed(1)}+.5+(vec2(vn(p/260.),vn(p/260.+40.))-.5)*.0011;float r=mix(texture2D(tR0,ru).r,texture2D(tR1,ru).r,uMixR);r=smoothstep(.12,.55,r)*smoothstep(.0,2.,up);
  float sun=max(dot(n,uSun),0.)*shade*smoothstep(-.06,.10,uSun.y);
  vec3 low=mix(vec3(1.,.96,.88),vec3(1.,.50,.22),smoothstep(.42,.02,uSun.y))*3.1*(1.-.75*uAsh);
  vec3 amb=sky(vec3(0.,1.,0.))*1.5*(.62+.38*n.y)+sky(normalize(vec3(n.x,.2,n.z)))*.55;
  vec3 c=alb*(low*sun+amb*(.55+.45*shade));
  // water on the land takes the sky
  vec3 R=reflect(d,normalize(vec3(n.x*.05,1.,n.z*.05)));vec3 wet=mix(vec3(.012,.035,.040),sky(vec3(R.x,abs(R.y),R.z)),.30+.5*pow(1.-max(-d.y,0.),4.))+low*pow(max(dot(R,uSun),0.),60.)*.5;c=mix(c,wet,r*.93);
  // lava: a crust with the glow in its cracks
  if(lava>.01){float cr=fbm(p/130.+vec2(uTime*.05,0.),4),hot=smoothstep(.30,1.,lava*(.55+cr));c=mix(c,vec3(.02),smoothstep(.0,.3,lava)*.7);c+=vec3(3.6,.62,.055)*hot*hot*(.6+1.3*smoothstep(.45,.75,cr))*2.2+vec3(.9,.10,.01)*lava*.35;}
  // and what the fires throw on the slopes round them
  for(int i=0;i<${island.vents.length};i++){vec4 v=uVents[i];float o=length(vP-v.xyz);c+=alb*vec3(9.,2.6,.5)*v.w*1.6/(1.+pow(o/900.,2.));}
  c=air(c,d,far);gl_FragColor=vec4(show(c),1.);}`,
      ),
      1,
    );
    // ---- the sea
    const s = new THREE.CircleGeometry(120000, 96);
    s.rotateX(-PI / 2);
    this.water = add(
      s,
      mat(
        `${head}uniform float uSea;void main(){vP=vec3(position.x+uEye.x,uSea,position.z+uEye.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP-uEye,1.);}`,
        `${head}${SKY}${LAND}uniform vec4 uVents[${island.vents.length}];
void main(){vec2 p=vP.xz;vec3 d=vP-uEye;float far=length(d);d/=far;float t=uTime;
  bool on=all(lessThan(abs(p),vec2(${(WIDE * 0.44).toFixed(1)})));float bed=on?tap(p).x:-500.,deep=max(0.,uSea-bed);
  // swell, waves, and small ones; each fades where it would only flicker
  vec2 g=vec2(0.);float a=1.;vec2 q=p;
  g+=vec2(cos(p.x/61.+p.y/140.+t*.75+3.*vn(p/300.)),cos(p.y/75.-p.x/170.+t*.62+3.*vn(p/260.+7.)))*.034*smoothstep(16000.,1500.,far);
  for(int i=0;i<4;i++){float s=34./pow(2.3,float(i)),w=smoothstep(s*900.,s*90.,far);if(w<=0.)break;vec2 u=p/s+vec2(t*.22,t*.13)*pow(1.5,float(i));float c0=vn(u);g+=vec2(vn(u+vec2(.3,0.))-c0,vn(u+vec2(0.,.3))-c0)*.30*w;}
  g+=(vec2(vn(p/900.+t*.02),vn(p/900.+50.-t*.02))-.5)*.05;
  vec3 n=normalize(vec3(-g.x,1.,-g.y)),R=reflect(d,n);R.y=abs(R.y);float F=.02+.98*pow(1.-max(dot(-d,n),0.),5.);
  vec3 low=mix(vec3(1.,.95,.85),vec3(1.,.48,.20),smoothstep(.42,.02,uSun.y))*3.1*smoothstep(-.06,.10,uSun.y)*(1.-.8*uAsh);
  vec3 lit=sky(vec3(0.,1.,0.))+low*max(uSun.y,0.)*.35;
  vec3 body=mix(mix(vec3(.22,.20,.13),vec3(.03,.20,.19),smoothstep(0.,5.,deep)),vec3(.005,.026,.045),smoothstep(3.,60.,deep))*lit*1.25;
  vec3 c=mix(body,sky(R),F*(1.-smoothstep(12000.,60000.,far)*.35));
  float gl=pow(max(dot(R,uSun),0.),mix(420.,70.,smoothstep(500.,14000.,far)));c+=low*gl*mix(2.6,.55,smoothstep(500.,14000.,far));
  float wave=sin(deep*1.1-t*.9+4.*vn(p/70.)),foam=smoothstep(4.5,.2,deep+1.7*wave*vn(p/45.))*smoothstep(.30,.62,fbm(p/22.+t*.03,3)+.22)*float(on);
  c=mix(c,vec3(.72)*(lit+low*.18),clamp(foam,0.,1.)*.75*smoothstep(16000.,5000.,far));
  // where it is hot below: steam white, and the red of the fire on the waves
  for(int i=0;i<${island.vents.length};i++){vec4 v=uVents[i];vec2 o=p-v.xz;float l=length(o),w=v.w*smoothstep(1700.,250.,l+500.*(vn(p/120.+t*.4)-.5))*smoothstep(110.,10.,deep);c=mix(c,vec3(.48,.50,.47)*(lit+.15),w*.75);vec3 H=normalize(normalize(v.xyz+vec3(0.,350.,0.)-vP)-d);c+=vec3(9.,2.3,.35)*v.w*(pow(max(dot(H,n),0.),120.)*.8+.10/(1.+pow(l/900.,2.)));}
  c=air(c,d,far);gl_FragColor=vec4(show(c),1.);}`,
        { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 },
      ),
      2,
    );
    // ---- the sky
    const dome = new THREE.SphereGeometry(100000, 48, 32);
    add(
      dome,
      mat(
        `${head}void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
        `${head}${SKY}uniform float uTime,uCloud;void main(){vec3 d=normalize(vP),c=sky(d);
  float st=step(.9988,h2(floor(d.xz/(1.+d.y)*420.)))*h2(floor(d.xz/(1.+d.y)*420.)+3.);c+=st*.5*(1.-uDay)*smoothstep(.02,.3,d.y);
  c+=smoothstep(.99994,.99997,dot(d,uSun))*vec3(9.,7.,5.)*uDay;
  if(d.y>.01){vec2 u=d.xz/(d.y+.08);float w=smoothstep(.52,.80,fbm(u*1.1+uTime*vec2(.008,.003),5))*smoothstep(.01,.2,d.y)*uCloud;c=mix(c,mix(sky(vec3(d.x,.1,d.z)),vec3(1.05,1.,.95)*(uDay*.8+.03),.6),w*.55);}
  gl_FragColor=vec4(show(c),1.);}`,
        { side: THREE.BackSide, depthWrite: false },
      ),
      0,
    );
    // ---- clouds that rush by over the hills while the ages pass
    const cl = new THREE.PlaneGeometry(1, 1, 90, 90);
    cl.rotateX(-PI / 2);
    this.clouds = add(
      cl,
      mat(
        `${head}${LAND}varying vec2 vQ;void main(){vec2 p=position.xz*60000.;float h=tap(p*.98).x;vQ=p;vP=vec3(p.x,uSea+1250.+max(0.,h-700.)*.75,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP-uEye,1.);}`,
        `${head}${SKY}varying vec2 vQ;uniform float uCloud,uTime;
void main(){vec3 d=vP-uEye;float far=length(d);d/=far;vec2 q=vQ/5200.+vec2(uTime*.11,uTime*.03);float w=fbm(q+fbm(q*2.+uTime*.05,3)*.6,6),l=fbm(q+uSun.xz*.09+fbm((q+uSun.xz*.09)*2.+uTime*.05,3)*.6,4);
  float edge=smoothstep(29000.,15000.,length(vQ)),a=smoothstep(.57,.80,w)*edge*uCloud*smoothstep(300.,2500.,far)*smoothstep(.02,.16,abs(d.y));if(a<.004)discard;
  vec3 low=mix(vec3(1.,.96,.9),vec3(1.,.56,.30),smoothstep(.42,.02,uSun.y))*smoothstep(-.06,.10,uSun.y);
  vec3 c=sky(vec3(0.,1.,0.))*1.25+low*(.62+clamp((w-l)*2.4,-.35,.45));c=air(c,d,far);gl_FragColor=vec4(show(c),a*.86);}`,
        { transparent: true, depthWrite: false, side: THREE.DoubleSide },
      ),
      6,
    );
    // ---- ash and steam: many soft balls that rise from the vents, all of them known from the time alone
    const K = matchMedia?.('(pointer:coarse)').matches ? 90 : 170,
      pg = quad(),
      a = new Float32Array(K * island.vents.length * 4);
    for (let v = 0, i = 0; v < island.vents.length; v++)
      for (let k = 0; k < K; k++, i++) a.set([v, k / K, hash(k, v, 5), hash(k, v, 6)], i * 4);
    pg.setAttribute('aW', new THREE.InstancedBufferAttribute(a, 4));
    pg.instanceCount = K * island.vents.length;
    this.smoke = add(
      pg,
      mat(
        `${head}attribute vec4 aW;uniform vec4 uVents[${island.vents.length}];uniform float uTime,uSea;varying vec2 vQ;varying vec4 vS;
void main(){vec4 v=uVents[int(aW.x+.5)];float life=15.,t=uTime+aW.y*life+aW.z*.3,n=floor(t/life),u=fract(t/life),r=h2(vec2(aW.w*91.,n+aW.y*37.)),r2=h2(vec2(n*3.1+aW.y*71.,aW.z*13.));
  float on=v.w,up=1.-exp(-u*2.7),steam=step(.72,aW.z);float tall=mix(4300.,1300.,steam)*(.35+.65*on);
  float wide=(120.+900.*pow(u,1.25)*(.5+r))*(.5+.6*on);float a=r*6.283;vec3 o=v.xyz+vec3(cos(a)*wide*.45,up*tall*(.85+.3*r2),sin(a)*wide*.45);o.xz+=vec2(2700.,900.)*u*u*(.6+.8*r2);if(steam>.5)o.xz+=vec2(cos(a),sin(a))*700.*(.3+r);
  o.y=max(o.y,uSea+wide*.25);vP=o;vQ=position.xy;vS=vec4(u,steam,r2,on*smoothstep(0.,.04,u)*smoothstep(1.,.55,u));
  vec4 q=viewMatrix*vec4(o-uEye,1.);q.xy+=position.xy*wide*1.35*step(.02,on);gl_Position=projectionMatrix*q;}`,
        `${head}${SKY}varying vec2 vQ;varying vec4 vS;uniform float uTime;
void main(){float r=length(vQ);if(r>1.||vS.w<.01)discard;vec3 d=vP-uEye;float far=length(d);d/=far;float n=fbm(vQ*1.9+vS.z*40.+vec2(0.,-uTime*.10),4);
  float a=smoothstep(1.,.25,r+(n-.5)*1.15)*vS.w;if(a<.01)discard;float z=sqrt(max(0.,1.-r*r));
  vec3 right=normalize(cross(d,vec3(0.,1.,0.))),N=normalize(right*vQ.x+cross(right,d)*vQ.y-d*z+(n-.5)*.9);
  vec3 low=mix(vec3(1.,.95,.88),vec3(1.,.50,.24),smoothstep(.42,.02,uSun.y))*smoothstep(-.06,.10,uSun.y);
  vec3 alb=mix(vec3(.085,.078,.074)*(.5+n),vec3(.62,.62,.60),vS.y);vec3 c=alb*(low*2.2*(.18+.82*max(dot(N,uSun),0.))+sky(vec3(0.,1.,0.))*2.1*(.6+.4*N.y));
  float hot=pow(1.-vS.x,7.)*(1.-vS.y*.6);c+=vec3(4.6,.95,.10)*hot*(.25+1.6*smoothstep(.42,.72,n))*1.05+vec3(.75,.16,.03)*pow(1.-vS.x,3.)*max(-N.y+.35,0.)*.9;
  c=air(c,d,far);gl_FragColor=vec4(show(c),a*mix(.80,.42,vS.y));}`,
        { transparent: true, depthWrite: false },
      ),
      8,
    );
    // ---- what is thrown out: glowing stones on their way up and down
    const B = 260,
      bg = quad(),
      b = new Float32Array(B * 4);
    for (let k = 0; k < B; k++) b.set([k % island.vents.length, hash(k, 1, 7), hash(k, 2, 7), hash(k, 3, 7)], k * 4);
    bg.setAttribute('aW', new THREE.InstancedBufferAttribute(b, 4));
    bg.instanceCount = B;
    add(
      bg,
      mat(
        `${head}attribute vec4 aW;uniform vec4 uVents[${island.vents.length}];uniform float uTime,uSea;varying vec2 vQ;varying float vH;
void main(){vec4 v=uVents[int(aW.x+.5)];float life=3.4+2.*aW.y,t=uTime+aW.z*life*2.,n=floor(t/life),u=fract(t/life);float r=h2(vec2(aW.y*77.,n)),a=h2(vec2(aW.z*51.,n))*6.283,T=u*life;
  vec3 V=vec3(cos(a)*120.*r,330.+230.*aW.w,sin(a)*120.*r);vec3 o=v.xyz+V*T-vec3(0.,122.*T*T,0.);vec3 w=normalize(V-vec3(0.,244.*T,0.));vP=o;vQ=position.xy;vH=(1.-u*.75)*step(.05,v.w)*step(uSea,o.y);
  float far=length(o-uEye),s=max(9.,far*.00085)*(.6+aW.w);vec4 q=viewMatrix*vec4(o-uEye,1.),e=viewMatrix*vec4(w,0.);vec2 l=normalize(e.xy+1e-4);q.xy+=(l*position.y*2.6+vec2(-l.y,l.x)*position.x)*s*vH;gl_Position=projectionMatrix*q;}`,
        `${head}varying vec2 vQ;varying float vH;void main(){float a=smoothstep(1.,.2,length(vQ));gl_FragColor=vec4(vec3(1.,.42+.35*vH,.10+.25*vH*vH)*a*vH,1.);}`,
        { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
      ),
      9,
    );
  }
  // Which moment it is: heights, plants and fire between two that were kept.
  set(when, fire = null) {
    const { kept } = this.island,
      n = kept.findIndex(k => k.rain > 0),
      at = when <= 1 ? when * (n - 1) : n - 1 + (when - 1) * (kept.length - n),
      i = min(kept.length - 2, max(0, floor(at))),
      f = min(1, at - i),
      [a, b] = [kept[i], kept[i + 1]],
      { U } = this;
    this.age = lerp(a.age, b.age, f);
    if (this.at !== at) {
      this.at = at;
      const { h } = this;
      for (let k = 0; k < N * N; k++) h[k] = a.h[k] + (b.h[k] - a.h[k]) * f;
      this.now = { a, b, f };
      this.fresh = true;
      for (const [j, k] of [[i & 1, i], [(i + 1) & 1, i + 1]]) this.#rivers(this.cv[j], k); // prettier-ignore
      U.uMixR.value = i & 1 ? 1 - f : f;
      U.uSea.value = this.sea = lerp(a.sea, b.sea, f);
      U.uOld.value = lerp(a.rain, b.rain, f);
    }
    const t = min(1, when);
    this.island.vents.forEach((v, j) => {
      const on = smooth(v.from + 0.022, v.from + 0.06, t) * (1 - smooth(v.to - 0.06, v.to + 0.02, t)) * (1 - smooth(1, 1.05, when)), // prettier-ignore
        k = this.island.at(v.x, v.z);
      U.uVents.value[j].set(v.x, max(this.h[k], this.sea - 25) + 12, v.z, fire ? fire[j] * on : on);
    });
  }
  #rivers(o, k) {
    if (o.of === k) return;
    o.of = k;
    const { g } = o,
      { q, to, h, sea } = this.island.kept[k],
      S = RIVERS / N,
      px = i => ((i % N) + 0.5 + 0.7 * (hash(i, 1, 9) - 0.5)) * S,
      py = i => (((i / N) | 0) + 0.5 + 0.7 * (hash(i, 2, 9) - 0.5)) * S,
      sets = new Map();
    g.fillStyle = '#000';
    g.fillRect(0, 0, RIVERS, RIVERS);
    g.lineCap = 'round';
    g.strokeStyle = '#fff';
    if (this.island.kept[k].age > 0)
      for (let i = 0; i < N * N; i++) {
        if (q[i] < 0.035 || h[i] <= sea - 6 || to[i] < 0) continue;
        const b = round(Math.log2(q[i] / 0.035) * 2);
        (sets.get(b) ?? sets.set(b, []).get(b)).push(i);
      }
    for (const [b, l] of sets) {
      g.beginPath();
      for (const i of l) {
        const r = to[i],
          s = to[r];
        g.moveTo((px(i) + px(r)) / 2, (py(i) + py(r)) / 2);
        if (s >= 0) g.quadraticCurveTo(px(r), py(r), (px(r) + px(s)) / 2, (py(r) + py(s)) / 2);
        else g.lineTo(px(r), py(r));
      }
      // drawn wider than they are, or nobody would see them from so high up
      g.lineWidth = (0.045 + 0.16 * sqrt(0.035 * 2 ** (b / 2))) * S;
      g.globalAlpha = min(1, 0.35 + b * 0.09);
      g.stroke();
    }
    g.globalAlpha = 1;
    o.t.needsUpdate = true;
  }
  // The sun: how high, from which side; and what of the land lies in the shadow of the rest.
  light({ high, side, exposure = 1, ash = 0, air = 60000, cloud = 0 }) {
    const { U, h } = this,
      s = U.uSun.value.set(cos(high) * sin(side), sin(high), cos(high) * cos(side));
    U.uDay.value = smooth(-0.14, 0.2, s.y);
    U.uAsh.value = ash;
    U.uAir.value = air;
    U.uExp.value = exposure;
    U.uCloud.value = cloud;
    const key = round(high * 60) * 1000 + round(side * 60);
    if (!this.fresh && key === this.key) return;
    this.fresh = false;
    this.key = key;
    // towards the sun, square by square, whether anything stands in its way
    const { lit } = this,
      l = hypot(s.x, s.z) || 1,
      dx = s.x / l,
      dz = s.z / l,
      rise = (max(0.02, s.y) / l) * SIZE,
      D = this.tH.image.data,
      { a, b, f } = this.now;
    for (let j = 0, i = 0; j < N; j++)
      for (let k = 0; k < N; k++, i++) {
        let free = 1;
        const y = h[i];
        if (y > -60 && s.y > -0.05)
          for (let m = 1.4; m < 34; m *= 1.28) {
            const u = round(k + dx * m),
              v = round(j + dz * m);
            if (u < 0 || v < 0 || u >= N || v >= N) break;
            const over = (y + rise * m + 6 - h[v * N + u]) / (rise * 0.5 + 16);
            if (over < free && (free = over) <= 0) break;
          }
        lit[i] = max(0, free);
        D[i * 4] = half(y);
        D[i * 4 + 1] = half(a.green[i] + (b.green[i] - a.green[i]) * f);
        D[i * 4 + 2] = half(a.lava[i] + (b.lava[i] - a.lava[i]) * f);
        D[i * 4 + 3] = half(lit[i]);
      }
    this.tH.needsUpdate = true;
  }
  // From where to where one looks.
  look([x, y, z], [X, Y, Z], fov, roll = 0) {
    const { eye, cam } = this,
      dx = X - x,
      dy = Y - y,
      dz = Z - z;
    Object.assign(eye, { x, y, z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, hypot(dx, dz)), roll });
    cam.rotation.order = 'YXZ';
    cam.rotation.set(eye.pitch, eye.yaw, roll);
    if (cam.fov !== fov) cam.fov = fov;
  }
  draw(target, w, h, t) {
    const { renderer: r, cam, U, eye } = this;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    U.uTime.value = t;
    U.uEye.value.set(eye.x, eye.y, eye.z);
    r.setRenderTarget(target);
    r.setClearColor(0, 1);
    r.clear();
    r.render(this.scene, cam);
    r.setRenderTarget(null);
  }
}
