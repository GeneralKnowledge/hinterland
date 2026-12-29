// What grows on the bed of still water and sways in it: pondweed, a stem with a leaf on this side and that, and long ribbons that all bend one way.
// new Waterweed(stage, many); set([{ kind: 0 pondweed | 1 ribbons, x, y, z, high, yaw, seed }]) when there are others to be seen, nearest first.
// Seen from above through the water, and from under it.
import * as THREE from 'base/vendor/three.module.min.js';
import { COMMON, FRAG } from './glsl.js';
import { hash } from './random.js';

const V = /* glsl */ `${COMMON}
uniform vec3 uFrom;uniform float uKind;attribute vec2 aUp;attribute vec4 aAt;attribute vec3 aHow; // where, how high | which way, a number of its own, how far from the eye it is gone
varying vec3 vP,vN;varying vec2 vK;
void main(){
  float h=aUp.x*aAt.w,c=cos(aHow.x),s=sin(aHow.x);vec3 p=position,n=normal;p.xz=mat2(c,-s,s,c)*p.xz;n.xz=mat2(c,-s,s,c)*n.xz;
  // slower and wider the higher up, and never two quite together
  float t=uTime*.55+aAt.x*.31+aAt.z*.23+aHow.y*1.7;vec2 sway=vec2(sin(t-h*.9)+.4*sin(t*2.1-h*1.7),.7*cos(t*.83-h*.8))*.055*h*h/(1.+.5*h)+vec2(sin(aHow.y*37.+aUp.y*2.4),cos(aHow.y*37.+aUp.y*2.4))*h*h*mix(.05,.12,uKind)*(.5+.7*fract(aUp.y*.62+aHow.y*7.))*aUp.x;
  vP=aAt.xyz+uFrom+p+vec3(sway.x,h-.10*dot(sway,sway),sway.y);vN=n;vK=vec2(aUp.x,fract(aHow.y+aUp.y*.38));
  float d=length(vP);gl_Position=d>aHow.z?vec4(0.,0.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const F = /* glsl */ `${FRAG}
varying vec3 vP,vN;varying vec2 vK;uniform float uKind;
void main(){
  vec3 V=-normalize(vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;
  vec3 alb=mix(mix(vec3(.045,.050,.014),vec3(.120,.165,.038),vK.x),mix(vec3(.030,.055,.016),vec3(.095,.165,.040),vK.x),uKind)*(.7+.6*vK.y);
  float s=softSand(vP.xz,vP.y+uCam.y),nl=dot(n,uLight);
  // thin: light comes through from the other side
  vec3 c=alb*(uLightCol*s*(sat(nl)*.30+sat(-nl)*.24+.06)+mix(uAmbSide,uAmbUp,sat(n.y*.5+.5))*.44);
  gl_FragColor=vec4(film(air(c,vP)),1.);
}`;
// Everything at its place across, and aUp says how far up the plant that is, and which stem or ribbon of it: a tall one is not a small one stretched.
function made(kind) {
  const P = [],
    N = [],
    U = [],
    I = [];
  let part = 0;
  const v = (x, y, z, n, u) => (P.push(x, y, z), N.push(...n), U.push(u, part), P.length / 3 - 1),
    h = (i, q) => hash(i, kind, 3500 + q);
  const strip = (x, z, a, w, from, to, k, bend = 0) => {
    // a ribbon standing up, w wide, turned by a
    const n = [Math.sin(a), 0.2, Math.cos(a)],
      [c, s] = [Math.cos(a), -Math.sin(a)];
    let was = null;
    for (let i = 0; i <= k; i++) {
      const u = i / k,
        q = w * (1 - 0.75 * u * u),
        o = bend * u * u,
        r = [v(x - c * q + n[0] * o, 0, z - s * q + n[2] * o, n, from + (to - from) * u), v(x + c * q + n[0] * o, 0, z + s * q + n[2] * o, n, from + (to - from) * u)]; // prettier-ignore
      if (was) I.push(was[0], was[1], r[0], was[1], r[1], r[0]);
      was = r;
    }
  };
  if (kind === 1)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      part = i;
      strip(0.05 * Math.sin(a), 0.05 * Math.cos(a), a + h(i, 0), 0.008 + 0.005 * h(i, 1), 0, 0.5 + 0.5 * h(i, 2), 8, 0.12 * h(i, 3)); // prettier-ignore
    }
  else
    for (let j = 0; j < 3; j++) {
      part = j;
      const a = j * 2.1,
        [x, z] = [0.07 * Math.sin(a), 0.07 * Math.cos(a)],
        top = 1 - 0.22 * j;
      strip(x, z, a, 0.004, 0, top, 4);
      // broad leaves that clasp the stem, few low down where it is dark, one on top of the other near the light
      for (let i = 0; i < 12; i++) {
        const u = top * (0.14 + 0.86 * ((i + 1) / 12) ** 0.72),
          b = i * 2.5 + a,
          l = 0.075 + 0.05 * h(i + j * 20, 4) - 0.02 * (i === 11),
          w = l * 0.27,
          d = [Math.sin(b), Math.cos(b)],
          n = [-0.5 * d[0], 0.85, -0.5 * d[1]],
          at = (k, e, y) => v(x + d[0] * l * k - d[1] * w * e, y, z + d[1] * l * k + d[0] * w * e, n, u),
          q = [at(0, 0, 0), at(0.3, 1, 0.032), at(0.3, -1, 0.032), at(0.68, 0.8, 0.04), at(0.68, -0.8, 0.04), at(1, 0, 0.018)]; // prettier-ignore
        I.push(q[0], q[1], q[2], q[1], q[3], q[2], q[2], q[3], q[4], q[3], q[5], q[4]);
      }
    }
  const g = new THREE.InstancedBufferGeometry(),
    f = (l, n) => new THREE.BufferAttribute(new Float32Array(l), n);
  g.setAttribute('position', f(P, 3));
  g.setAttribute('normal', f(N, 3));
  g.setAttribute('aUp', f(U, 2));
  g.setIndex(I);
  return g;
}

export class Waterweed {
  constructor(stage, many = 300) {
    this.from = { value: new THREE.Vector3() };
    this.many = many;
    this.kinds = [0, 1].map(k => {
      const g = made(k),
        at = new THREE.InstancedBufferAttribute(new Float32Array(many * 4), 4),
        how = new THREE.InstancedBufferAttribute(new Float32Array(many * 3), 3),
        mesh = new THREE.Mesh(g, stage.mat(V, F, { uFrom: this.from, uKind: { value: k } }, { side: THREE.DoubleSide })); // prettier-ignore
      g.setAttribute('aAt', at);
      g.setAttribute('aHow', how);
      g.instanceCount = 0;
      mesh.frustumCulled = mesh.visible = false;
      stage.scene.add(mesh);
      return { g, at, how, mesh };
    });
    stage.before.push(() => this.from.value.set(-stage.eye.x, -stage.eye.y, -stage.eye.z));
  }
  set(list, far = 28) {
    for (const [k, o] of this.kinds.entries()) {
      const l = list.filter(p => p.kind === k).slice(0, this.many);
      l.forEach((p, i) => {
        o.at.setXYZW(i, p.x, p.y, p.z, p.high);
        o.how.setXYZ(i, p.yaw, p.seed, far);
      });
      o.at.needsUpdate = o.how.needsUpdate = true;
      o.g.instanceCount = l.length;
      o.mesh.visible = l.length > 0;
    }
  }
}
