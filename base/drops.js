// Drops in the air: blood off a blade or out of a wound. One draw call, none when there are none. show(list): [{ x, y, z, vx, vy, vz, r }].
import * as THREE from './vendor/three.module.min.js';
import { FRAG } from './glsl.js';

const MOST = 240,
  V = `attribute vec4 aAt;attribute vec3 aWay;uniform vec3 uFrom;varying vec2 vQ;varying vec3 vP;
void main(){vQ=position.xy;vec3 c=aAt.xyz+uFrom,f=normalize(-c);float s=length(aWay);vec3 u=s>.05?aWay/s:vec3(0.,1.,0.),r=normalize(cross(u,f)+1e-5);
float w=max(aAt.w*.6,length(c)*.0006);vP=c+r*position.x*w+u*position.y*(w+min(s*.011,.07));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  F = `${FRAG}
varying vec2 vQ;varying vec3 vP;
void main(){float r=length(vQ);if(r>1.)discard;vec3 c=vec3(.085,.003,.0016)*(uAmbUp*.8+uLightCol*(.12+.2*max(uLight.y,0.)));c+=uLightCol*.05*smoothstep(.45,.1,length(vQ-vec2(.25,.35)));gl_FragColor=vec4(film(air(c,vP)),1.);}`;
export class Drops {
  constructor(stage) {
    const g = (this.g = new THREE.InstancedBufferGeometry()),
      A = n => new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n).setUsage(THREE.DynamicDrawUsage), // prettier-ignore
      from = { value: new THREE.Vector3() };
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aAt', (this.at = A(4)));
    g.setAttribute('aWay', (this.way = A(3)));
    this.mesh = new THREE.Mesh(g, stage.mat(V, F, { uFrom: from }, { side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
    stage.before.push(() => from.value.set(-stage.eye.x, -stage.eye.y, -stage.eye.z));
  }
  show(list) {
    const n = Math.min(MOST, list.length);
    this.mesh.visible = n > 0;
    this.g.instanceCount = n;
    if (!n) return;
    for (let i = 0; i < n; i++) {
      const d = list[i];
      this.at.setXYZW(i, d.x, d.y, d.z, d.r);
      this.way.setXYZ(i, d.vx, d.vy, d.vz);
    }
    this.at.needsUpdate = this.way.needsUpdate = true;
  }
}
