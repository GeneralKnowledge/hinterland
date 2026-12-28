// Fish as one sees them from the bank: dark shapes under the surface that bend as they swim. One draw call.
import * as THREE from 'base/vendor/three.module.min.js';
import { FRAG } from 'base/glsl.js';

const V = `attribute vec4 aAt,aHow;uniform vec3 uFrom;varying vec2 vQ;varying vec3 vP;varying vec4 vH;
void main(){vQ=position.xy;vH=aHow;float c=cos(aHow.x),s=sin(aHow.x);vec2 q=vec2(position.x*.34,position.y)*aAt.w;vP=aAt.xyz+uFrom+vec3(c*q.x+s*q.y,0.,-s*q.x+c*q.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  F = `${FRAG}
varying vec2 vQ;varying vec3 vP;varying vec4 vH; // yaw, where in its stroke, how fast, how well it can be seen
void main(){float y=vQ.y,k=y*.5+.5; // 0 at the nose, 1 at the tail
float x=vQ.x-.42*k*k*sin(vH.y-k*3.4)*(.4+vH.z),w=.40*pow(max(k,0.),.45)*pow(max(1.-k*1.18,0.),.62)+step(.80,k)*(k-.80)*1.35;
float a=1.-smoothstep(w*.7,w+.06,abs(x));float d=length(vP),up=sat(-vP.y/d);
vec3 c=vec3(.030,.036,.022)*(uAmbUp*.5+uLightCol*.10);gl_FragColor=vec4(film(air(c,vP)),a*vH.w*smoothstep(.06,.42,up)*(1.-smoothstep(22.,40.,d)));}`;
export class Shoal {
  constructor(stage, max = 90) {
    Object.assign(this, { stage, max });
    const g = (this.g = new THREE.InstancedBufferGeometry()),
      A = () => new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    g.setAttribute('aAt', (this.at = A()));
    g.setAttribute('aHow', (this.how = A()));
    this.from = { value: new THREE.Vector3() };
    this.mesh = new THREE.Mesh(g, stage.mat(V, F, { uFrom: this.from }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); // prettier-ignore
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 8, visible: false });
    stage.scene.add(this.mesh);
    stage.before.push(() => this.from.value.set(-stage.eye.x, -stage.eye.y, -stage.eye.z));
  }
  // list: { x, z, yaw, v, size, seed }; level(x, z); the length is that of a trout or a small pike.
  draw(list, level, clock) {
    let n = 0;
    for (const o of list) {
      if (n >= this.max) break;
      const y = level(o.x, o.z);
      if (!Number.isFinite(y)) continue;
      o.beat = (o.beat ?? o.seed * 9) + (0.05 + o.v * 0.35);
      this.at.setXYZW(n, o.x, y + 0.008, o.z, 0.24 * o.size);
      this.how.setXYZW(n, o.yaw, o.beat, Math.min(1, o.v), 0.62 - 0.14 * Math.sin(clock * 0.4 + o.seed * 30));
      n++;
    }
    this.g.instanceCount = n;
    this.mesh.visible = n > 0;
    this.at.needsUpdate = this.how.needsUpdate = true;
  }
}
