// What flies up from under hooves and paws: bits of earth and blades of grass from whoever runs, drops of water from every leg that comes down in it.
//   stage.hooves = new Clods(stage, (x, y, z) => ({ wet: height of the water there or undefined, bare: 0 grass to 1 none, col: [r, g, b] of the ground }))
//   every frame stage.hooves.update(dt); bodies.js tells it of each foot by itself. One draw call for all, none when nobody runs; the card moves the bits.
import * as THREE from './vendor/three.module.min.js';
import { FRAG } from './glsl.js';
import { Rings } from './splash.js';

const V = `attribute vec4 aAt,aWay,aCol;uniform vec3 uFrom;uniform float uNow;varying vec2 vQ;varying vec4 vC;varying float vA;
void main(){float t=max(uNow-aAt.w,0.),drop=step(1.5,aCol.w),blade=step(.5,aCol.w)*(1.-drop),fall=mix(4.9,2.6,blade);
vec3 p=aAt.xyz+uFrom+vec3(aWay.xy,aWay.z).xzy*vec3(t,0.,t)+vec3(0.,aWay.y*t-fall*t*t,0.);
float land=(aWay.y+.12)/fall;vA=(1.-smoothstep(land,land+.05+.25*(1.-drop),t));if(drop<.5&&t>land)p=aAt.xyz+uFrom+vec3(aWay.x*land,.01,aWay.z*land);
float a=aAt.w*37.+t*(6.+9.*fract(aAt.w*91.)),c=cos(a),s=sin(a);vec2 q=position.xy*aWay.w*mix(vec2(1.),vec2(.28,2.),blade);if(drop>.5){c=1.;s=0.;q.y*=1.+.3*abs(aWay.y-9.8*t);}
vQ=position.xy;vC=aCol;vec4 w=viewMatrix*vec4(p,1.);w.xy+=vec2(c*q.x-s*q.y,s*q.x+c*q.y);if(vA<=0.)w=vec4(0.,0.,9.,1.);gl_Position=projectionMatrix*w;}`,
  F = `${FRAG}
varying vec2 vQ;varying vec4 vC;varying float vA;
void main(){float r=length(vQ);float drop=step(1.5,vC.w),a=atan(vQ.y,vQ.x);if(r>mix(.78+.14*sin(a*3.+vC.r*90.)+.08*sin(a*5.),1.,drop))discard;vec3 l=mix(uAmbUp*.62+uLightCol*.045,uAmbUp*1.5+uLightCol*.32,drop);
gl_FragColor=vec4(film(vC.rgb*l*(1.+.25*vQ.y)),vA*mix(1.,.75*(1.-smoothstep(.25,1.,r)),drop));}`;
const { random, min, max, sin, cos, sqrt } = Math;
export class Clods {
  constructor(stage, ground, many = 260) {
    Object.assign(this, { stage, ground, many, next: 0, now: 0, last: -9, floor: 0 });
    const g = (this.g = new THREE.InstancedBufferGeometry()),
      A = () => new THREE.InstancedBufferAttribute(new Float32Array(many * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aAt', (this.at = A()));
    g.setAttribute('aWay', (this.way = A()));
    g.setAttribute('aCol', (this.col = A()));
    for (let i = 0; i < many; i++) this.at.setXYZW(i, 0, -999, 0, -99);
    this.from = { value: new THREE.Vector3() };
    this.time = { value: 0 };
    this.mesh = new THREE.Mesh(g, stage.mat(V, F, { uFrom: this.from, uNow: this.time }, { transparent: true, depthWrite: false, side: THREE.DoubleSide })); // prettier-ignore
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 9, visible: false });
    stage.scene.add(this.mesh);
    stage.before.push(() => this.from.value.set(-stage.eye.x, -stage.eye.y, -stage.eye.z));
    this.rings = new Rings(stage, 20);
  }
  // A foot at x, y, z of somebody so tall who goes at v metres a second that way (yaw). down: it has just come down; else it has just pushed off.
  step(x, y, z, { v, yaw, tall, down }) {
    const quick = v > 1.9 * sqrt(9.8 * tall * 0.55) * 0.75; // more than a trot
    if (down ? v < 0.25 : !quick) return;
    const { wet, bare = 0, col } = this.ground(x, y, z);
    if (wet === undefined ? down : !down) return;
    const ahead = [-sin(yaw), -cos(yaw)],
      n = wet === undefined ? 2 + random() * (1 + 3 * min(1.3, tall)) : 3 + min(9, v * 1.6) * min(1.2, 0.4 + tall);
    for (let i = 0; i < n; i++) {
      const a = random() * 6.283,
        blade = random() > bare + 0.35,
        k = wet === undefined ? 0.35 + 0.35 * tall : 0.25 + 0.12 * v,
        // earth is thrown back from under the foot, water goes out all round and a little along
        way = wet === undefined ? -0.12 * v : 0.22 * v;
      this.#bit(x, wet ?? y + 0.02, z, cos(a) * k + ahead[0] * way, (wet === undefined ? 0.9 + 0.12 * v : 0.7 + 0.22 * v) * (0.5 + 0.8 * random()) * sqrt(max(0.3, tall)), sin(a) * k + ahead[1] * way, // prettier-ignore
        wet !== undefined ? [0.006 + 0.012 * random() * min(1.4, 0.5 + tall), [0.85, 0.95, 1], 2] : blade ? [0.017 + 0.01 * random(), [0.08 + 0.05 * random(), 0.14, 0.035], 1] : [(0.005 + 0.013 * random() ** 2) * min(1.4, 0.55 + tall), col, 0]); // prettier-ignore
    }
    if (wet !== undefined) this.rings.add(x, wet, z, 0.25 + 0.35 * tall, min(0.9, 0.35 + 0.1 * v), 1.3);
  }
  #bit(x, y, z, vx, vy, vz, [size, col, kind]) {
    const i = (this.next = (this.next + 1) % this.many);
    this.at.setXYZW(i, x, y, z, this.now);
    this.way.setXYZW(i, vx, vy, vz, size);
    this.col.setXYZW(i, ...col, kind);
    this.last = this.now;
    this.fresh = true;
  }
  update(dt) {
    this.now += dt;
    this.time.value = this.now;
    this.mesh.visible = this.now - this.last < 2.5;
    if (this.fresh) for (const a of [this.at, this.way, this.col]) a.needsUpdate = true;
    this.fresh = false;
    this.rings.update(dt);
  }
}
