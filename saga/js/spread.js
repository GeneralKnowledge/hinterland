// The other settlements of the island, seen from high up at dusk: a light for every few households, and the roads between them. A year is a number.
import * as THREE from 'base/vendor/three.module.min.js';
import { hash } from 'base/random.js';
import DATA from '../worlds/spread.js';

const { sqrt, sin, cos, hypot, round, min } = Math;
export class Spread {
  constructor(birth) {
    const { island } = birth,
      P = [],
      A = [],
      put = (x, z, since, size, road) => (P.push(x, island.height(x, z) + 9, z), A.push(since, size, road, hash(P.length, 1, 77)));
    DATA.towns.forEach(([at, since, people], t) => {
      const [X, Z] = island.spot(at),
        most = t < 2 ? 130 : Math.max(8, round(Math.max(...people) / 4)); // the two of the film have grown larger than their neighbours
      for (let i = 0; i < most; i++) {
        const r = 52 * sqrt(i),
          a = i * 2.4 + t,
          need = (i / most) * Math.max(...people),
          k = people.findIndex(p => p >= need);
        put(X + r * cos(a), Z + r * sin(a), Math.max(since, k * 10 + 10 * hash(i, t, 78)), 1, 0);
      }
    });
    for (const [year, l] of DATA.roads) {
      const pts = l.map(i => island.spot(i));
      let n = 0;
      for (let i = 1; i < pts.length; i++)
        for (let k = 0; k < 3; k++) {
          const u = k / 3,
            [a, b] = [pts[i - 1], pts[i]];
          if (island.height(a[0], a[1]) < 9) continue; // along the shore they go by boat
          put(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, min(194, year - 10 + 9 * (n++ / (3 * pts.length))), 0.45, 1);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4));
    this.U = { uYear: { value: 0 }, uEye: birth.U.uEye, uPx: { value: 1 }, uTime: birth.U.uTime };
    this.dots = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.U,
        vertexShader: `attribute vec4 aA;uniform float uYear,uPx,uTime;uniform vec3 uEye;varying vec2 vA;
void main(){vec3 p=position-uEye;float on=smoothstep(aA.x-.5,aA.x+1.5,uYear),new1=on*exp(-max(0.,uYear-aA.x)*.18);vA=vec2(on*mix(.86+.14*sin(uTime*(3.+4.*aA.w)+aA.w*40.),.30,aA.z),aA.z);
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_PointSize=on*uPx*aA.y*(1.+.9*new1*(1.-aA.z))*clamp(74000./length(p),2.4,8.);}`,
        fragmentShader: `varying vec2 vA;void main(){float r=length(gl_PointCoord*2.-1.);float a=exp(-r*r*3.2)*(1.-smoothstep(.8,1.,r));gl_FragColor=vec4(mix(vec3(1.,.62,.24),vec3(.80,.55,.33),vA.y)*a*vA.x*1.2,1.);}`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.dots.frustumCulled = false;
    this.dots.renderOrder = 7;
    this.dots.visible = false;
    birth.scene.add(this.dots);
  }
  show(year, h) {
    this.dots.visible = year !== null;
    this.U.uYear.value = year ?? 0;
    this.U.uPx.value = h / 720;
  }
}
