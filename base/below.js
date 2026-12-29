// The eye under water: shafts of light that hang from the surface, and specks that drift. Everything else follows by itself: glsl.js takes the light and the
// colour out of whatever is seen through water once `uUnder` is set, and water.js draws the surface as it is from below, a round window of sky.
//   new Below(stage, { small, pond }), and before each picture under(level, sees): how high the surface stands and how far one sees; under(null): out of it.
//   pond: 0 the sea, blue and clear; 1 a lake or a pond in a wood, green and brown, where light does not get far. wide: how big a piece of water the shafts fill, far: how
//   deep they go for their width, strong: how plain they are.
import * as THREE from 'base/vendor/three.module.min.js';
import { COMMON, FRAG } from './glsl.js';
import { rng } from './random.js';

const SHAFTV = /* glsl */ `${COMMON}attribute vec4 aAt;uniform float uWide,uFar;varying vec2 vQ;varying float vA;
void main(){ // a ribbon that hangs from the surface along the way the light falls, always turned to face the eye
  float W=uWide,S=46.*W;vec3 s=sunBent();vec2 c=mod(aAt.xy*S-uCam.xz+S*.5,S)-S*.5;float top=uUnder.y-uCam.y,L=(22.+8.*aAt.z)*W*uFar;vec3 a=vec3(c.x,top,c.y)-s*(1.-position.y)*L;vec3 r=normalize(cross(s,normalize(vec3(c.x,-3.*W,c.y))));
  float w=(.35+1.5*aAt.w*aAt.w)*(1.+.7*(1.-position.y))*W;vQ=vec2(position.x,position.y);float d=length(c)/W;vA=smoothstep(3.,9.,d)*(1.-smoothstep(15.,22.5,d))*(.35+.65*pow(sat(.5+.5*sin(uTime*(.35+.5*aAt.w)+aAt.z*40.)),2.));
  gl_Position=projectionMatrix*viewMatrix*vec4(a+r*position.x*w,1.);}`;
const SHAFTF = /* glsl */ `${FRAG}uniform float uStrong;varying vec2 vQ;varying float vA;void main(){float x=1.-vQ.x*vQ.x;gl_FragColor=vec4((uLightCol*mix(vec3(.30,.62,.60),vec3(.36,.56,.36),uPond)*max(uLight.y,.12)*.42+uAmbUp*.05)*uExp*x*x*vA*smoothstep(0.,.75,vQ.y)*(1.-smoothstep(.72,1.,vQ.y))*uUnder.w*uStrong,1.);}`;
const MOTEV = /* glsl */ `${COMMON}attribute vec4 aAt;varying float vA;uniform float uPx;
void main(){vec3 q=mod(aAt.xyz*18.+vec3(sin(uTime*.21+aAt.w*9.)*.8+uTime*.10,uTime*-.06+.3*sin(uTime*.4+aAt.x*20.),cos(uTime*.17+aAt.w*7.)*.8)-uCam+9.,18.)-9.;float d=length(q);vA=smoothstep(.5,1.6,d)*(1.-smoothstep(5.,9.,d))*step(q.y+uCam.y,uUnder.y-.1);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);gl_PointSize=max(1.,uPx*(1.4+3.2*aAt.w*aAt.w)*4.2/max(d,.6));}`;
const MOTEF = /* glsl */ `${FRAG}varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4((uAmbUp*.5+uLightCol*max(uLight.y,.1)*.5)*mix(vec3(.6,.95,.9),vec3(.80,.85,.45),uPond)*uExp*(1.-r*r)*vA*.30,1.);}`;

export class Below {
  constructor(stage, { small = false, pond = 0, wide = 1, far = 1, strong = 1 } = {}) {
    Object.assign(this, { stage, pond });
    const r = rng(0.913),
      at = (k, f) => new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: k * 4 }, f)), 4), // prettier-ignore
      add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
      g = new THREE.InstancedBufferGeometry(),
      P = [],
      I = [];
    for (let j = 0; j <= 4; j++) P.push(-1, j / 4, 0, 1, j / 4, 0);
    for (let j = 0; j < 4; j++) I.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 2, j * 2 + 1, j * 2 + 3);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    g.setAttribute('aAt', at(small ? 14 : 24, r));
    g.instanceCount = small ? 14 : 24;
    this.shafts = new THREE.Mesh(g, stage.mat(SHAFTV, SHAFTF, { uWide: { value: wide }, uFar: { value: far }, uStrong: { value: strong } }, { ...add, side: THREE.DoubleSide })); // prettier-ignore
    const d = new THREE.BufferGeometry(),
      N = small ? 260 : 520;
    d.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    d.setAttribute('aAt', new THREE.BufferAttribute(new Float32Array(Array.from({ length: N * 4 }, r)), 4));
    this.px = { value: 2 };
    this.motes = new THREE.Points(d, stage.mat(MOTEV, MOTEF, { uPx: this.px }, add));
    for (const q of [this.shafts, this.motes]) {
      q.frustumCulled = q.visible = false;
      q.renderOrder = 8;
      stage.scene.add(q);
    }
  }
  under(level, sees = 26, bright = 1) {
    const { U } = this.stage;
    U.uUnder.value.set(level === null ? 0 : 1, level ?? 0, sees, bright);
    U.uPond.value = this.pond;
    this.show(level !== null);
  }
  show(on) {
    this.shafts.visible = this.motes.visible = on;
    this.px.value = this.stage.size.px ?? 2;
  }
}
