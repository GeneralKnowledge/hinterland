// An open sea with a coast: swell that comes in from far out, turns towards the shore, stands up over the shallows and breaks, runs up the beach and
// back. For a map whose sea lies on one side. The tide is whatever `level` is set to. The ground under it is the stage's own.
//   new Ocean(stage, { drift(x, z): metres inland, less than 0 at sea, without the smallest bends; shelter(x, z): 1 where no swell comes;
//     east: no water is drawn beyond this x; coast(x, z): how far the nearest water is at least, for a sea that lies on every side (instead of east); slope: how steep the beaches are })
// It is drawn on a net of rings round the eye. How deep the water is, the graphics card takes from the ground; which way the land lies, from a small
// picture of `drift` that follows the eye. height(x, z, bed) says the same in JavaScript, for whatever floats.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, FRAG } from './glsl.js';
import { smooth } from './random.js';
import { veil, runs } from './skyline.js';

const { sin, cos, max, min, floor, exp, sqrt, PI, hypot, asin, tan } = Math,
  LONG = 44, // metres from one breaker to the next
  BEAT = 8.2, // seconds between them
  N = 128,
  ROUND = 176, // points of each ring of the net
  PIES = 16, // the net is drawn in so many slices, and only those in which there is any water to be seen
  WIDE = 90000,
  STEP = 13,
  // the swell out at sea: which way it runs, how long, its share of the height
  SWELL = [
    [0.97, 0.24, 96, 0.42],
    [0.99, -0.13, 61, 0.26],
    [0.86, 0.51, 37, 0.17],
    [0.93, -0.37, 23, 0.1],
  ].map(([x, z, l, a]) => ({ x, z, k: (2 * PI) / l, w: sqrt((9.81 * 2 * PI) / l), a })),
  f = v => (Number.isInteger(v) ? v + '.' : String(+v.toFixed(5)));
export const WAVES = /* glsl */ `
uniform sampler2D tCoast;uniform vec4 uCoast; // where the picture's corner is from the eye, 1 / how wide it is
uniform vec4 uSea; // how high the water stands, the height of the swell, the beat of the breakers, how far inland the edge of the water is
uniform float uEast;
vec4 coastAt(vec2 rel){vec2 u=(rel-uCoast.xy)*uCoast.z;vec2 e=abs(u-.5);float in1=1.-smoothstep(.44,.49,max(e.x,e.y));vec4 c=textureLod(tCoast,u,0.);return vec4(mix(-600.,c.x,in1),c.y*in1,in1,0.);}
// Past the last square of ground nobody knows how deep it is: deep.
float bedAt(vec2 rel){return max(abs(rel.x),abs(rel.y))>.25*exp2(uLod.y)*118.?uSea.x-28.:groundAt(rel,int(lodAt(rel)));}
float sized(float n,float z){float k=.62+.24*sin(n*2.1)+.20*sin(n*.77+1.);return k*(.62+.76*textureLod(tN,vec2(z/640.+n*.377,n*.131),0.).x);}
float slant(float z){return z*.0021+.16*sin(z*.0113)+.05*sin(z*.047+1.);}
// The breakers: x how high the water is raised, y where in the wave this is (0 on the crest, less before it), z how much of it is broken, w its height
vec4 breaker(float c,float z,float dep,float open){
  float g=uSea.z-c/${f(LONG)}+slant(z),n=floor(g+.5),q=g-n;
  float H=uSea.y*sized(mod(n,64.),z)*1.5*smoothstep(-330.,-130.,c)*open,most=max(dep,0.)*.78,h=min(H,most);
  float p=.5+.5*cos(6.2831853*(q<0.?-pow(-q*2.,.82)*.5:q)),s=mix(p*p,p*p*p*p,smoothstep(.2,.8,H/(most+.05)));
  return vec4(h*(s-.22),q,smoothstep(.72,1.25,H/(most+.02)),h);
}
// How far the last wave has run up the beach, as a height.
float swash(float z,float open){float g=uSea.z-uSea.w/${f(LONG)}+slant(z),n=floor(g),q=g-n;return (.06+uSea.y*.62*sized(mod(n,64.),z)*smoothstep(0.,.26,q)*(1.-smoothstep(.30,.97,q)))*mix(.12,1.,open);}
float swell(vec2 w,float open,out vec2 lean){float y=0.;lean=vec2(0.);${SWELL.map(s => `{vec2 k=vec2(${f(s.x * s.k)},${f(s.z * s.k)});float a=dot(k,w)-uTime*${f(s.w)},A=uSea.y*${f(s.a)}*open;y+=A*sin(a);lean+=k*A*cos(a);}`).join('')}return y;}
`;
const V = /* glsl */ `
${COMMON}${WAVES}
varying vec3 vP;varying vec4 vK;varying vec4 vC;varying vec2 vG;
void main(){
  vec2 rel=position.xz;float over=max(0.,uCam.x+rel.x-uEast);rel.x-=over;float d=length(position.xz);vec2 W=uCam.xz+rel;
  vec4 c=coastAt(rel);float open=1.-c.y,bed=bedAt(rel),dep=uSea.x-bed,near=1.-smoothstep(500.,1300.,d);
  vec4 b=breaker(c.x,W.y,dep,open);vec2 lean;float far=1.-smoothstep(900.,4000.,d),out1=smoothstep(-90.,-260.,c.x)*smoothstep(1.,7.,dep);
  float y=swell(W,mix(.05,1.,out1)*open*far,lean)+b.x*near+swash(W.y,open)*smoothstep(uSea.w-46.,uSea.w-4.,c.x)*c.z*near;
  vP=vec3(rel.x,uSea.x+y-uCam.y,rel.y);vK=b;vC=vec4(c.xyz,near);
  float e=${f(STEP)};vG=vec2(coastAt(rel+vec2(e,0.)).x-coastAt(rel-vec2(e,0.)).x,coastAt(rel+vec2(0.,e)).x-coastAt(rel-vec2(0.,e)).x);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const F = /* glsl */ `
${FRAG}${WAVES}
varying vec3 vP;varying vec4 vK;varying vec4 vC;varying vec2 vG;
void main(){
  float d=length(vP);vec3 V=-vP/d;vec2 rel=vP.xz,w=uCamMod+rel,W=uCam.xz+rel;if(W.x>uEast-1.)discard;
  float y=vP.y+uCam.y,dep=y-bedAt(rel);if(dep<-.12||vC.x>92.)discard;
  float open=1.-vC.y,c0=vC.x,in1=vC.z*vC.w;
  // small waves the wind makes: three sizes going three ways
  vec4 A=texture2D(tN,w/4.+uTime*vec2(.055,.021)),B=texture2D(tN,w/16.+uTime*vec2(.040,-.017)),C=texture2D(tN,W/83.+uTime*vec2(.016,.006)),D=texture2D(tN,W/611.+uTime*vec2(.004,-.002));
  float n1=1.-smoothstep(12.,70.,d),n2=1.-smoothstep(60.,520.,d),n3=1.-smoothstep(400.,3600.,d),shal=smoothstep(0.,1.4,dep),rough=mix(.35,1.,sat(uSea.y*.7))*mix(.45,1.,open);
  vec2 bp=((A.zw-.5)*n1*.50+(B.zw-.5)*n2*.62+(C.zw-.5)*n3*.50+(D.zw-.5)*.22)*mix(.30,1.,shal)*rough;
  // the lie of the big ones
  vec2 lean;swell(W,smoothstep(-90.,-260.,c0)*smoothstep(1.,7.,dep)*open*(1.-smoothstep(900.,4000.,d)),lean);
  float DEP=uSea.x-(y-dep);vec4 b=breaker(c0,W.y,DEP,open);vec2 to=vG/max(length(vG),1e-3);
  if(in1>0.){float e=.7;lean+=to*(breaker(c0+e,W.y,DEP,open).x-breaker(c0-e,W.y,DEP,open).x)/(2.*e)*in1;}
  vec3 g=normalize(vec3(-lean.x,1.,-lean.y)),n=normalize(g+vec3(bp.x,0.,bp.y));
  if(uUnder.x>0.){ // from below: a window of sky, and past its edge the water sees itself
    vec3 v=-V,m=-normalize(g*vec3(1.6,1.,1.6)+vec3(bp.x,0.,bp.y)*1.2);if(dot(m,v)>-.02)m=normalize(m-v*(dot(m,v)+.02));vec3 t=refract(v,m,1.333),r=reflect(v,m);r.y=-abs(r.y);
    float k=dot(t,t)>.5?1.-(.03+.97*pow(1.-sat(dot(t,-m)),4.)):0.;vec3 c=waterCol(normalize(r*vec3(1.,.35,1.)))*1.15;
    if(k>0.){t=normalize(vec3(t.x,abs(t.y)+.02,t.z));c=mix(c,skyAt(t)*vec3(.62,.95,.98)+uLightCol*pow(sat(dot(t,uLight)),420.)*7.,k);}
    gl_FragColor=vec4(film(air(c,vP)),1.);return;
  }
  float nv=max(dot(n,V),.03),fr=.022+.978*pow(1.-nv,5.);fr=mix(fr,min(fr,.42),smoothstep(300.,3000.,d)*rough);vec3 r=reflect(-V,n);r.y=abs(r.y)+.015*(1.+rough);
  float s=softSand(rel,y);if(s>0.)s*=builtShadow(vP,g);
  // the water itself: grey green, browner where the breakers stir up the sand
  float stirred=in1*smoothstep(-190.,-20.,c0)*(1.-vC.y)*smoothstep(.2,1.4,uSea.y),thick=max(dep,0.)/max(nv,.28),t1=exp(-thick*mix(.42,.95,stirred));
  vec3 sun=uLightCol*s*max(uLight.y,.10);
  vec3 body=mix(vec3(.016,.062,.066),vec3(.090,.105,.074),.75*stirred)*(uAmbUp*.62+uAmbSide*.25+sun*.42);
  body+=vec3(.030,.175,.140)*uLightCol*s*.13*(1.-smoothstep(60.,260.,d))*sat(b.w*.9)*smoothstep(-.17,-.01,b.y)*(1.-smoothstep(.0,.10,b.y))*(.35+pow(sat(dot(-V,normalize(uLight+vec3(0.,.15,0.)))*.5+.5),2.))*in1; // light through the thin top of a wave
  vec3 sky=skyAt(normalize(r))+uLightCol*s*(pow(sat(dot(r,uLight)),mix(110.,700.,n1))*mix(.55,1.6,n1)+pow(sat(dot(r,uLight)),18.)*.035);
  // white water: the edge of the run up, lace left behind by a breaker, its front tumbling, spilling tops out at sea, and wherever it meets rock
  vec4 l1=texture2D(tN,w/16.+bp*.05+to*(-uTime*.02)),l2=texture2D(tN,w/4.+bp*.09+.3),l3=texture2D(tN,W/170.+to*uTime*.006);
  float lace=sat(1.-abs(l1.x-.5)*3.6)*.46+sat(1.-abs(l2.y-.5)*3.2)*.34+l2.x*.20;lace=mix(lace,.40+.55*(l3.x*.6+C.x*.4),smoothstep(90.,420.,d));
  float H=uSea.y*open,fo=smoothstep(.15,.0,dep)*.95*mix(.4,1.,open);
  fo=max(fo,smoothstep(.15+.62*H,.04,DEP)*.68*sat(H*1.6)*in1);
  float zone=smoothstep(H*3.4+.4,H*.9,DEP)*smoothstep(-.4,.2,DEP)*in1,q=b.y<0.?b.y+1.:b.y; // how long ago a crest went by
  fo=max(fo,zone*(.24+.52*exp(-q*3.4))*sat(H*1.7));
  float face=smoothstep(-.19,-.05,b.y)*(1.-smoothstep(.015,.10,b.y));fo=max(fo,b.z*face*1.10*smoothstep(.10,.45,b.w)*in1);
  float top=smoothstep(.62,.95,texture2D(tN,W/57.+uTime*vec2(.021,.004)).x*.62+C.y*.55)*smoothstep(.9,2.4,uSea.y)*open*n3;fo=max(fo,top*.62);
  fo=max(fo,(1.-vC.w)*smoothstep(1.4+H*2.6,.3,DEP)*sat(H*1.5)*(.45+.55*texture2D(tN,W/210.+vec2(uTime*.012,0.)).x)); // surf along a far shore
  float f1=smoothstep(1.-fo*.82,1.20-fo*.66,lace+.20*fo);
  vec3 white=vec3(.80,.83,.83)*(uAmbUp*.46+uAmbSide*.16+uLightCol*s*(.09+.27*sat(dot(normalize(g+vec3(0.,.5,0.)),uLight))));
  float al=1.-t1*(1.-fr);vec3 c=(body*(1.-t1)*(1.-fr)+sky*fr)/max(al,.02);
  c=mix(c,white,f1*.95);al=max(al,f1*.93)*smoothstep(-.03,.05,dep);
  gl_FragColor=vec4(film(air(c,vP)),al);
}`;

const FRUSTUM = new THREE.Frustum(),
  VP = new THREE.Matrix4(),
  AT = Array.from({ length: 8 }, () => new THREE.Vector3());
export class Ocean {
  constructor(stage, { drift, shelter = () => 0, coast, east = 1e6, slope = 0.042 }) {
    this.coast = coast ?? (x => x - east);
    this.round = !!coast;
    Object.assign(this, { stage, drift, shelter, slope, east, level: 0, swell: 0.7, clock: 0, turning: 0 });
    const data = new Uint16Array(N * N * 4),
      tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    this.tex = tex;
    this.next = new Uint16Array(N * N * 4);
    this.at = null; // the corner of the picture that is shown
    this.U = {
      tCoast: { value: tex },
      uCoast: { value: new THREE.Vector4(0, 0, 1 / (N * STEP), 0) },
      uSea: { value: new THREE.Vector4() },
      uEast: { value: east },
    };
    this.pies = [];
    const P = [],
      I = [],
      A = ROUND,
      R = [0.4];
    while (R.at(-1) < WIDE) R.push(R.at(-1) + max(0.75, R.at(-1) * 0.043));
    for (const r of R)
      for (let i = 0; i < A; i++) P.push(cos((i / A) * 2 * PI) * r, 0, sin((i / A) * 2 * PI) * r);
    // slice by slice, each from the eye outwards
    for (let k = 0; k < PIES; k++) {
      const from = I.length,
        [a0, a1] = [k, k + 1].map(k => (k / PIES) * 2 * PI);
      for (let j = 0; j < R.length - 1; j++)
        for (let i = (k * A) / PIES; i < ((k + 1) * A) / PIES; i++) {
          const a = j * A + i,
            b = j * A + ((i + 1) % A);
          I.push(a, b, a + A, b, b + A, a + A);
        }
      this.pies.push([from, I.length, { a0, a1, behind: false, hid: false }]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    this.mesh = veil(new THREE.Mesh(g, stage.mat(V, F, this.U, { transparent: true, depthWrite: true, side: THREE.DoubleSide })), stage); // prettier-ignore
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    stage.scene.add(this.mesh);
    stage.before.push(() => {
      if (!this.mesh.visible) return;
      this.#follow();
      this.#seen();
      const { uSea, uCoast } = this.U;
      uSea.value.set(this.level, this.swell, this.beat, this.rim);
      uCoast.value.x = this.at.x - stage.eye.x;
      uCoast.value.y = this.at.z - stage.eye.z;
    });
  }
  // Which slices can be in the picture at all: those before the eye that have sea in them, and not only behind mountains.
  #seen() {
    const { stage, pies } = this,
      { eye, cam, clip } = stage,
      { x, y, z } = this.from0 ?? { x: 1e9, y: 0, z: 0 },
      far = hypot(eye.x - x, eye.y - y, eye.z - z) > 25;
    // the land is looked over a little at a time; all of it at once where the eye has just been put
    if (far) this.from0 = { x: eye.x, y: eye.y, z: eye.z };
    for (let n = far ? PIES : 2; n > 0; n--) {
      const e = pies[(this.pie = ((this.pie ?? 0) + 1) % PIES)][2];
      e.behind = this.#shut(clip, eye, e);
    }
    if (!far && this.pie < 2) this.from0 = { x: eye.x, y: eye.y, z: eye.z };
    FRUSTUM.setFromProjectionMatrix(VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const lo = this.level - eye.y - 12,
      hi = this.level - eye.y + 12,
      long = (WIDE * 1.1) / cos(PI / PIES),
      // no water is seen nearer than where the lower edge of the picture meets it; without this every slice begins right below the eye, and is seen from it
      e = cam.matrixWorld.elements,
      down = asin(max(-1, min(1, e[9]))) + (cam.fov * PI) / 360,
      near = hi < 0 && down > 0 && down < 1.5 ? (-hi / tan(down)) * 0.9 : hi < 0 && down <= 0 ? -hi * 50 : 0,
      shore = max(near, this.coast(eye.x, eye.z) - 20); // and none on land
    for (const [, , e] of pies) {
      e.hid = e.behind;
      if (e.hid) continue;
      let n = 0;
      for (const v of [lo, hi]) {
        for (const a of [e.a0, e.a1]) for (const d of [shore, long]) AT[n++].set(cos(a) * d, v, sin(a) * d);
      }
      // the four sides of the picture; one of them has all of the slice behind it
      e.hid = [0, 1, 2, 3].some(i => AT.every(p => FRUSTUM.planes[i].distanceToPoint(p) < 0));
    }
    this.mesh.runs = runs(pies);
  }
  // Whether no water of a slice can be seen past the land: every line of sight in it goes either away from the sea, or into ground that is higher than the
  // eye before it comes to where the sea begins. (The sea is lower than the eye, so it is never seen over such ground.)
  #shut(clip, eye, { a0, a1 }) {
    const { east, round } = this,
      here = this.coast(eye.x, eye.z);
    if (here < 50) return false;
    const crest = max(3, this.level + 15 - eye.y), // where the eye is hardly above the sea, the highest wave is above the eye
      reach = clip.lv[clip.top - 1].s * 110;
    for (let a = a0; a <= a1 + 1e-6; a += (a1 - a0) / 36) {
      const c = cos(a),
        s = sin(a);
      if (!round && c > -1e-3) continue; // it goes inland, or along the coast
      const most = round ? reach : min(reach, (eye.x - east) / -c);
      let up = false;
      for (let d = 30; d < most && !up; d += max(12, d * 0.03)) {
        if (round && d > here && this.coast(eye.x + c * d, eye.z + s * d) <= 0) break;
        up = clip.h(eye.x + c * d, eye.z + s * d) - eye.y > crest + 0.012 * d;
      }
      if (!up) return false;
    }
    return true;
  }
  // How far inland the water's edge is on a beach, and the beat of the breakers.
  get rim() {
    return (this.level - (this.mean ?? this.level)) / this.slope;
  }
  get beat() {
    return (this.clock / BEAT) % 64;
  }
  // The picture of the coast, a few rows a frame, and shown when it is done; all at once where there is none yet.
  #rows(a, b) {
    const { from, next: d } = this,
      half = THREE.DataUtils.toHalfFloat;
    for (let j = a; j < b; j++)
      for (let i = 0; i < N; i++) {
        const x = from.x + (i + 0.5) * STEP,
          z = from.z + (j + 0.5) * STEP,
          k = (j * N + i) * 4;
        d[k] = half(max(-900, min(300, this.drift(x, z))));
        d[k + 1] = half(this.shelter(x, z));
      }
  }
  #follow() {
    const { eye } = this.stage,
      w = (N * STEP) / 2,
      off = this.at ? max(Math.abs(eye.x - this.at.x - w), Math.abs(eye.z - this.at.z - w)) : 1e9;
    if (!this.from && off > 140) {
      this.from = { x: floor((eye.x - w) / STEP) * STEP, z: floor((eye.z - w) / STEP) * STEP };
      this.row = 0;
    }
    if (!this.from) return;
    const n = off > 420 ? N : 5;
    this.#rows(this.row, min(N, this.row + n));
    this.row += n;
    if (this.row < N) return;
    this.tex.image.data.set(this.next);
    this.tex.needsUpdate = true;
    this.at = this.from;
    this.from = null;
  }
  update(dt) {
    this.clock += dt;
  }
  // As in the shader; without the small differences along a crest, which come from a picture there.
  height(x, z, bed) {
    const c = this.drift(x, z),
      open = 1 - this.shelter(x, z),
      dep = this.level - bed,
      t = this.stage.U.uTime.value,
      H = this.swell;
    let y = 0;
    const k = (0.05 + 0.95 * smooth(-90, -260, c) * smooth(1, 7, dep)) * open;
    for (const s of SWELL) y += H * s.a * k * sin((s.x * x + s.z * z) * s.k - t * s.w);
    const g = this.beat - c / LONG + slant(z),
      n = floor(g + 0.5),
      q = g - n,
      full = H * sized(n, z) * 1.5 * smooth(-330, -130, c) * open,
      most = max(dep, 0) * 0.78,
      p = 0.5 + 0.5 * cos(2 * PI * (q < 0 ? -((-q * 2) ** 0.82) * 0.5 : q)),
      sharp = smooth(0.2, 0.8, full / (most + 0.05));
    y += min(full, most) * (p * p * (1 - sharp) + p ** 4 * sharp - 0.22);
    return this.level + y + this.swash(z, open) * smooth(this.rim - 46, this.rim - 4, c);
  }
  swash(z, open = 1) {
    const g = this.beat - this.rim / LONG + slant(z),
      n = floor(g),
      q = g - n;
    return (0.06 + this.swell * 0.62 * sized(n, z) * smooth(0, 0.26, q) * (1 - smooth(0.3, 0.97, q))) * (0.12 + 0.88 * open); // prettier-ignore
  }
  // 0 to 1: how lately a wave broke on the shore at z, for its sound.
  crash(z) {
    const g = this.beat - (this.rim - 25) / LONG + slant(z);
    return exp(-4 * (g - floor(g))) * sized(floor(g), z);
  }
}
const slant = z => z * 0.0021 + 0.16 * sin(z * 0.0113) + 0.05 * sin(z * 0.047 + 1),
  sized = n => ((n = ((n % 64) + 64) % 64), 0.62 + 0.24 * sin(n * 2.1) + 0.2 * sin(n * 0.77 + 1));

// What the sea does to the ground at its edge, for a ground shader: call shored(...) before the light falls on it, and add `gleam` afterwards.
// uShore: how high the water is now with its waves, how high it has been in the last hour, the last high water, its mean height. uShoreX: only west of this.
// sandy: 1 where what is not rock is sand, 0 where it is turf.
export const SHORED = /* glsl */ `
uniform vec4 uShore;uniform float uShoreX;
float shored(vec2 rel,float y,float d,vec3 n,float sandy,inout vec3 alb,inout vec2 bump,inout float cover){
  if(uCam.x+rel.x>uShoreX||y>uShore.w+22.)return 0.;
  vec2 w=uCamMod+rel;vec4 a=texture2D(tN,w/8.),b=texture2D(tN,w/2.),c=texture2D(tN,w/64.),e=texture2D(tN,w*.7);float near=1.-smoothstep(25.,110.,d);
  float o=y-uShore.w,wet=1.-smoothstep(uShore.y-.02,uShore.y+.42,y+(a.x-.5)*.34+(c.y-.5)*.3);
  if(sandy>.5){
    float l=dot(alb,vec3(.3,.5,.2));alb=mix(alb,l*mix(vec3(1.24,1.06,.80),vec3(1.16,1.05,.90),c.x)*1.12,.86*(1.-cover*.8)*(1.-smoothstep(12.,21.,o))); // pale, for it is mostly shells and white stones
    float low=(1.-cover)*(1.-smoothstep(-.2,1.5,o));
    if(low>0.){float p=dot(w,vec2(3.9,.7))+a.y*5.+c.x*13.,r=smoothstep(.40,.58,c.z*.5+a.w*.5);bump=mix(bump*(1.-.6*low),vec2(cos(p)*.30,.05*cos(p))*(1.-smoothstep(12.,45.,d)),low*r);} // the ribs the ebb leaves
    bump*=mix(.42,.30,wet)+.58*max(cover,smoothstep(5.,12.,o)); // no wind combs it as it does a desert
  }
  // what the last high waters have left in a line: weed, sticks, shells
  float hi=uShore.z+(c.x-.5)*.30,t=y-hi,line=exp(-t*t*170.)+.55*exp(-(t-.45)*(t-.45)*150.)*smoothstep(.45,.6,c.y),bits=smoothstep(.66-.22*line,.72-.14*line,a.x*.20+b.x*.38+e.y*.42)*sat(line*1.6)*(1.-cover*.6);
  alb=mix(alb,mix(vec3(.035,.026,.013),vec3(.12,.085,.045),e.x),bits*mix(.55,.92,near));bump+=(e.zw-.5)*1.3*bits*near;
  // on rock: weed as far as half tide, then barnacles, then a black stripe that only the spray reaches, then yellow lichen
  if(cover>.25){float k=smoothstep(.25,.6,cover),q=o+(c.x-.5)*1.1+(a.x-.5)*.9,weed=(1.-smoothstep(-.35,.35,q))*smoothstep(.30,.52,a.y*.5+b.x*.35+n.y*.25),barn=smoothstep(-.4,.2,q)*(1.-smoothstep(1.1,1.7,q)),black=smoothstep(1.4,1.9,q)*(1.-smoothstep(2.9,4.2,q)),gold=smoothstep(3.2,4.5,q)*(1.-smoothstep(8.,14.,q))*smoothstep(.56,.68,a.w*.5+b.y*.5);
    alb=mix(alb,vec3(.27,.255,.225)*(.6+.8*e.x),barn*k*smoothstep(.36,.62,b.y*.6+e.x*.4)*.75);alb*=mix(1.,.34,black*k*.85);alb=mix(alb,vec3(.30,.205,.055)*(.6+.8*b.x),gold*k*.55);
    alb=mix(alb,mix(vec3(.030,.030,.009),vec3(.105,.088,.022),e.x*.6+b.y*.4),weed*k*.93);bump+=(e.zw-.5)*1.4*weed*k*near;cover=mix(cover,cover*.55,weed*k);}
  alb*=mix(vec3(1.),vec3(.47,.45,.44),wet*mix(.95,.7,cover));
  return wet*smoothstep(.55,.95,n.y)*(1.-.45*cover)*(1.-.5*bits);
}
vec3 gleam(vec3 c,float wet,float sh,vec3 n,vec3 V){
  if(wet<=0.)return c;vec3 m=normalize(mix(n,vec3(0.,1.,0.),.72)),r=reflect(-V,m);r.y=abs(r.y)+.01;float f=.025+.62*pow(1.-sat(dot(m,V)),4.);
  return mix(c,skyAt(normalize(r)),wet*f)+uLightCol*sh*wet*pow(sat(dot(normalize(r),uLight)),150.)*.8;
}`;
