// Rings that spread on still water: round a float, a swimmer, or where somebody has just jumped in. One draw call, and none when the water is quiet.
//   const r = new Rings(stage); r.add(x, y, z, 1.5, 0.6); every frame r.update(dt)
import * as THREE from './vendor/three.module.min.js';
import { FRAG } from './glsl.js';
import { hash } from './random.js';

const V = `attribute vec4 aAt;attribute vec4 aHow;uniform vec3 uFrom;varying vec2 vQ;varying vec3 vP;varying float vK,vA;
void main(){vQ=position.xy;vA=aHow.x;vK=aHow.y;vP=aAt.xyz+uFrom+vec3(position.x,0.,position.y)*aAt.w;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const F = `${FRAG}
varying vec2 vQ;varying vec3 vP;varying float vK,vA;
void main(){float r=length(vQ);if(r>1.)discard;float R=.08+.86*vA,w=mix(.05,.10,vA),s=0.;
for(int i=0;i<3;i++){float q=(r-R*(1.-.27*float(i)))/w;s+=q*exp(-q*q)*(1.-.28*float(i));}
float d=length(vP),up=sat(-vP.y/d);vec3 n=normalize(vec3(vQ.x/max(r,.01)*s*1.3,1.,vQ.y/max(r,.01)*s*1.3)),c=skyAt(reflect(vP/d,n));
float a=abs(s)*vK*(1.-vA)*(1.-vA*.5)*(1.-smoothstep(.85,1.,r))*mix(1.,.6,up);gl_FragColor=vec4(film(air(c*(s>0.?1.25:.35),vP)),sat(a*1.5));}`;
export class Rings {
  constructor(stage, max = 24) {
    Object.assign(this, { stage, max, list: [] });
    const g = (this.g = new THREE.InstancedBufferGeometry()),
      A = n =>
        new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    g.setAttribute('aAt', (this.at = A(4)));
    g.setAttribute('aHow', (this.how = A(4)));
    this.from = { value: new THREE.Vector3() };
    this.mesh = new THREE.Mesh(
      g,
      stage.mat(
        V,
        F,
        { uFrom: this.from },
        { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 },
      ),
    ); // prettier-ignore
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 8, visible: false });
    stage.scene.add(this.mesh);
    stage.before.push(() => this.from.value.set(-stage.eye.x, -stage.eye.y, -stage.eye.z));
  }
  // r: how wide it gets, k: how strongly, long: for how many seconds
  add(x, y, z, r = 1.2, k = 0.6, long = 2.2) {
    if (this.stage.ripples?.drop(x, z, r * k * 1.2)) return; // real waves, where there are any
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ x, y, z, r, k, long, t: 0 });
  }
  update(dt) {
    for (const o of this.list) o.t += dt;
    this.list = this.list.filter(o => o.t < o.long);
    this.list.forEach((o, i) => {
      this.at.setXYZW(i, o.x, o.y + 0.012, o.z, o.r);
      this.how.setXYZW(i, 1 - (1 - o.t / o.long) ** 1.6, o.k, 0, 0);
    });
    this.g.instanceCount = this.list.length;
    this.mesh.visible = this.list.length > 0;
    this.at.needsUpdate = this.how.needsUpdate = true;
  }
}
// What flies up when somebody drops into the water: a crown of drops that falls back. s.at(x, y, z, 1); every frame s.update(dt).
const N = 90,
  DROP = `attribute vec4 aWay;uniform vec3 uAt;uniform float uAge,uBig;varying vec2 vQ;varying float vA;
void main(){float t=uAge-.05*aWay.w,g=max(t,0.);vec3 p=uAt+vec3(aWay.x*(.25+g*1.3),aWay.y*g-4.9*g*g,aWay.z*(.25+g*1.3))*vec3(uBig,1.,uBig);vQ=position.xy;
vA=step(0.,t)*smoothstep(-.12,.02,p.y-uAt.y)*(1.-smoothstep(.9,1.5,t));vec3 v=vec3(0.,aWay.y-9.8*g,0.);vec4 w=viewMatrix*vec4(p,1.);float s=mix(.016,.055,aWay.w*aWay.w)*(1.+g*.8);
w.xy+=position.xy*vec2(s,s*(1.+.35*abs(v.y)));gl_Position=projectionMatrix*w;}`,
  DROPF = `${FRAG}
varying vec2 vQ;varying float vA;uniform vec3 uTint;void main(){float a=1.-smoothstep(.25,1.,length(vQ));vec3 c=(uAmbUp*1.5+uLightCol*.32)*uTint;gl_FragColor=vec4(film(c),a*vA*.8);}`;
export class Splash {
  constructor(stage, tint = [1, 1, 1]) {
    const P = [],
      A = [],
      I = [];
    for (let i = 0; i < N; i++) {
      const [a, q, r, late] = [1, 2, 3, 4].map(k => hash(i, k, 1951)),
        out = 0.3 + 1.1 * r,
        way = [Math.cos(a * 6.283) * out, 1 + 3.4 * q * (1.4 - 0.7 * r), Math.sin(a * 6.283) * out, late];
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        P.push(x, y, 0);
        A.push(...way);
      }
      I.push(...[0, 1, 2, 0, 2, 3].map(k => k + i * 4));
    } // prettier-ignore
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aWay', new THREE.Float32BufferAttribute(A, 4));
    g.setIndex(I);
    this.u = {
      uAt: { value: new THREE.Vector3() },
      uAge: { value: 9 },
      uBig: { value: 1 },
      uTint: { value: new THREE.Vector3(...tint) },
    };
    this.p = [0, 0, 0];
    this.mesh = new THREE.Mesh(
      g,
      stage.mat(DROP, DROPF, this.u, { transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 11, visible: false });
    stage.scene.add(this.mesh);
    stage.before.push(() =>
      this.u.uAt.value.set(this.p[0] - stage.eye.x, this.p[1] - stage.eye.y, this.p[2] - stage.eye.z),
    );
  }
  at(x, y, z, big = 1) {
    this.p = [x, y, z];
    this.u.uAge.value = 0;
    this.u.uBig.value = big;
    this.mesh.visible = true;
  }
  update(dt) {
    if (this.mesh.visible && (this.u.uAge.value += dt) > 1.6) this.mesh.visible = false;
  }
}
// A bucketful on its way: a sheet of drops thrown from one place to another. f.at(from, to) gives the seconds until it is there; every frame f.update(dt).
const FLY = `attribute vec4 aWay;uniform vec3 uAt,uWay;uniform float uAge,uLong;varying vec2 vQ;varying float vA;
void main(){float t=uAge-.16*aWay.w,g=max(t,0.);vec3 v=uWay*(1.+.10*aWay.y)+aWay.xyz*vec3(.5,.4,.5),p=uAt+v*g-vec3(0.,4.9*g*g,0.);vQ=position.xy;
vA=step(0.,t)*(1.-smoothstep(uLong-.02,uLong+.05,t));v.y-=9.8*g;vec4 w=viewMatrix*vec4(p,1.);vec3 q=(viewMatrix*vec4(v,0.)).xyz;
vec2 d=normalize(q.xy+vec2(1e-4)),n=vec2(-d.y,d.x);float s=mix(.014,.05,aWay.w*aWay.w)*(1.+g*.5);w.xy+=n*position.x*s+d*position.y*s*(1.5+.35*length(q.xy));gl_Position=projectionMatrix*w;}`;
export class Flung {
  constructor(stage, tint = [1, 1, 1]) {
    const P = [],
      A = [],
      I = [];
    for (let i = 0; i < 150; i++) {
      const way = [1, 2, 3, 4].map(k => (k < 4 ? 2 * hash(i, k, 1953) - 1 : hash(i, k, 1953)));
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        P.push(x, y, 0);
        A.push(...way);
      }
      I.push(...[0, 1, 2, 0, 2, 3].map(k => k + i * 4));
    } // prettier-ignore
    const g = new THREE.BufferGeometry(),
      V = () => ({ value: new THREE.Vector3() });
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aWay', new THREE.Float32BufferAttribute(A, 4));
    g.setIndex(I);
    this.u = { uAt: V(), uWay: V(), uAge: { value: 9 }, uLong: { value: 1 }, uTint: { value: new THREE.Vector3(...tint) } }; // prettier-ignore
    this.p = [0, 0, 0];
    this.mesh = new THREE.Mesh(
      g,
      stage.mat(FLY, DROPF, this.u, { transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 11, visible: false });
    stage.scene.add(this.mesh);
    stage.before.push(() =>
      this.u.uAt.value.set(this.p[0] - stage.eye.x, this.p[1] - stage.eye.y, this.p[2] - stage.eye.z),
    );
  }
  at(from, to) {
    const up = 1.2, // it leaves a little upwards
      T = (up + Math.sqrt(up * up + 19.6 * Math.max(0.1, from[1] - to[1]))) / 9.8;
    this.p = from;
    this.u.uWay.value.set((to[0] - from[0]) / T, up, (to[2] - from[2]) / T);
    this.u.uAge.value = 0;
    this.u.uLong.value = T;
    this.mesh.visible = true;
    return T;
  }
  update(dt) {
    if (this.mesh.visible && (this.u.uAge.value += dt) > this.u.uLong.value + 0.3) this.mesh.visible = false;
  }
}
