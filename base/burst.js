// What flies off where a blow lands: bright sparks from iron, dust and threads from cloth. One draw call, and none at all when nothing was struck.
//   const b = new Burst(stage); b.at(x, y, z, dx, dz, hard); every frame b.update(dt)
import * as THREE from './vendor/three.module.min.js';
import { FRAG } from './glsl.js';
const N = 16,
  LONG = 0.42;
const V = `attribute vec4 aWay;uniform vec3 uAt,uPush;uniform float uAge,uHard;varying vec2 vQ;varying float vA;
void main(){float t=uAge*(.7+.6*aWay.w),k=(1.-exp(-t*7.))/7.;vec3 p=uAt+(aWay.xyz*mix(1.7,4.2,uHard)+uPush*mix(1.6,2.6,uHard))*k-vec3(0.,mix(1.2,4.9,uHard)*t*t,0.);
vQ=position.xy;vA=1.-smoothstep(.35,1.,t/${LONG});vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*mix(.035+.22*t,clamp(-v.z*.004,.005,.016),uHard)*(.6+.8*aWay.w);gl_Position=projectionMatrix*v;}`;
const F = `${FRAG}
uniform float uHard;varying vec2 vQ;varying float vA;
void main(){float a=1.-smoothstep(.2,1.,length(vQ));vec3 dust=vec3(.80,.70,.56)*mix(1.,.22,uNight);gl_FragColor=mix(vec4(dust,1.)*a*vA*.85,vec4(1.,.78,.38,.3)*a*vA*1.4,uHard);}`;
export class Burst {
  constructor(stage) {
    const P = [],
      W = [],
      I = [];
    for (let i = 0; i < N; i++) {
      const a = i * 2.4,
        y = ((i * 0.618) % 1) * 1.6 - 0.5,
        way = [Math.cos(a), y, Math.sin(a), (i * 0.755) % 1];
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        P.push(x, z, 0);
        W.push(...way);
      }
      I.push(...[0, 1, 2, 0, 2, 3].map(k => k + i * 4));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aWay', new THREE.Float32BufferAttribute(W, 4));
    g.setIndex(I);
    this.u = {
      uAt: { value: new THREE.Vector3(0, 0, -1) },
      uPush: { value: new THREE.Vector3() },
      uAge: { value: 9 },
      uHard: { value: 0 },
    };
    this.p = { x: 0, y: 0, z: 0 };
    this.mesh = new THREE.Mesh(
      g,
      stage.mat(V, F, this.u, { transparent: true, depthWrite: false, premultipliedAlpha: true }),
    );
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 12, visible: false });
    stage.scene.add(this.mesh);
    stage.before.push(() => {
      const { p } = this;
      this.u.uAt.value.set(p.x - stage.eye.x, p.y - stage.eye.y, p.z - stage.eye.z);
    });
  }
  // dx, dz: the way the blow went, one metre long. hard: iron was hit.
  at(x, y, z, dx, dz, hard) {
    this.p = { x, y, z };
    this.u.uPush.value.set(dx, 0.35, dz);
    this.u.uHard.value = hard ? 1 : 0;
    this.u.uAge.value = 0;
    this.mesh.visible = true;
  }
  update(dt) {
    if (!this.mesh.visible) return;
    this.u.uAge.value += dt;
    if (this.u.uAge.value > LONG * 1.5) this.mesh.visible = false;
  }
}
