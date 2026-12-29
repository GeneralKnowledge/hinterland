// A street decked out for somebody who comes through it: cloths hung down the houses, strings of small flags from one side to the other, and petals that
// are thrown on whoever goes by and lie about afterwards. Two draw calls, all of the movement in the shaders; nothing is reckoned here while it goes on.
//   const f = new Festoon(stage)
//   f.hang({ at: [x, y, z], cloths, strings, petals })
//     cloths: [{ x, y, z: the middle of its upper edge, yaw: which way it faces, wide, long, dye: [r, g, b], band: [r, g, b] }]
//     strings: [{ a: [x, y, z], b: [x, y, z], dyes: [[r, g, b], ...] }]
//     petals: [{ x, y, z: where from, down: how high the ground is there, s: how far along the way }]
//   f.goes(head, tail, pace)        how far along that way the first and the last are, as in makeway.js; petals are thrown where they are
//   f.show(on)
import * as THREE from './vendor/three.module.min.js';
import { FRAG } from './glsl.js';
import { hash } from './random.js';

const { sin, cos, hypot, floor, max } = Math,
  EACH = 18, // petals from one place
  ROUND = 16, // seconds until one is thrown again
  LIGHT = `vec3 lit(vec3 k,vec3 n,vec3 p){vec3 V=-normalize(p);float s=softSand(p.xz,p.y+uCam.y),a=dot(n,uLight),v=sign(dot(n,V))*sign(a);
return k*(uLightCol*s*abs(a)*(v>0.?.34:.17)+mix(uAmbSide,uAmbUp,abs(n.y))*.42);}`, // the sun comes through it a little
  CLOTH = [
    `uniform vec3 uAt;uniform float uTime,uGust;attribute vec4 aCloth;attribute vec3 aDye,aBand;varying vec3 vP,vN,vC,vB;varying vec2 vQ;
void main(){vec3 n=vec3(aCloth.x,0.,aCloth.y),p=position;float d=aCloth.z,a=uTime*(1.1+.5*uGust)+dot(p.xz,vec2(.71,.37))*1.3;
float w=d*(.05+.10*uGust),b=sin(a-d*2.3)+.5*sin(a*1.7-d*3.7+p.x*.9);p+=n*(b*.5+.55)*w;
vN=normalize(n+vec3(0.,1.,0.)*cos(a-d*2.3)*(.10+.3*uGust)*min(1.,d)+vec3(n.z,0.,-n.x)*.18*sin(p.x*5.+p.z*5.));
vC=aDye;vB=aBand;vQ=vec2(aCloth.w,d);vP=p+uAt;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    `${FRAG}varying vec3 vP,vN,vC,vB;varying vec2 vQ;${LIGHT}
void main(){vec3 k=mix(vC,vB,max(smoothstep(.42,.43,abs(vQ.x)),smoothstep(.22,.23,vQ.y)*(1.-smoothstep(.40,.41,vQ.y))))*(.88+.12*sin(vQ.x*420.)*sin(vQ.y*380.)*exp(-dot(vP,vP)*.02));gl_FragColor=vec4(film(air(lit(k,normalize(vN),vP),vP)),1.);}`,
  ],
  PETAL = [
    `uniform vec3 uAt,uGoes;uniform float uTime;attribute vec4 aSeed;attribute vec2 aWay;varying vec3 vP,vN,vC;
vec3 dye(float h){return h<.45?vec3(.72,.10,.13):h<.75?vec3(.85,.80,.70):h<.92?vec3(.86,.50,.10):vec3(.62,.25,.40);}
void main(){float t=uTime+aSeed.x*${ROUND}.,round=floor(t/${ROUND}.),age=t-round*${ROUND}.;
float head=uGoes.x-uGoes.z*age,tail=uGoes.y-uGoes.z*age;
float on=step(aWay.x,head+7.)*step(tail-2.,aWay.x)*(1.-smoothstep(${ROUND}.-2.,${ROUND}.,age));
vec2 h=fract(aSeed.yz*vec2(round*.618+1.,round*.755+1.));
vec3 p=position;float high=p.y-aWay.y,v=.75+.5*aSeed.w,fall=age<.5?age*age*v:(age-.25)*v,low=step(high,fall);
p.y=max(aWay.y+.025,p.y+1.1*age*exp(-age*1.6)-fall);
float f=min(age,high/v+.3);p.xz+=(h-.5)*2.*(1.1*(1.-exp(-f*2.2))+.28*f)+vec2(sin(f*3.1+aSeed.y*40.),cos(f*2.7+aSeed.z*40.))*.16*(1.-low);
float a=aSeed.w*6.28+f*(3.+4.*aSeed.y),b=low>.5?1.5:sin(f*4.+aSeed.z*30.)*1.2;
vec2 q=uv*.03*on*(.8+.5*aSeed.w);vec3 X=vec3(cos(a),0.,sin(a)),Y=vec3(-sin(a)*sin(b),cos(b),cos(a)*sin(b));
vN=normalize(cross(X,Y));vC=dye(aSeed.w)*(low>.5?.8:1.);vP=p+X*q.x+Y*q.y+uAt;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    `${FRAG}varying vec3 vP,vN,vC;${LIGHT}void main(){gl_FragColor=vec4(film(air(lit(vC,normalize(vN),vP),vP)),1.);}`,
  ];
const f32 = (a, n) => new THREE.Float32BufferAttribute(a, n);
export class Festoon {
  constructor(stage) {
    this.stage = stage;
    this.on = true;
    this.at = [0, 0, 0];
    this.u = { uAt: { value: new THREE.Vector3() }, uGoes: { value: new THREE.Vector3(-1e6, -1e6, 1) } };
    this.meshes = [];
    stage.before.push(() => {
      const [x, y, z] = this.at,
        { eye } = stage;
      this.u.uAt.value.set(x - eye.x, y - eye.y, z - eye.z);
    });
  }
  goes(head, tail, pace = 1.12) {
    this.u.uGoes.value.set(head, tail, pace);
  }
  show(on) {
    this.on = on;
    for (const m of this.meshes) m.visible = on;
  }
  #put(g, [v, f], order) {
    const m = new THREE.Mesh(g, this.stage.mat(v, f, this.u, { side: THREE.DoubleSide }));
    Object.assign(m, { frustumCulled: false, renderOrder: order, visible: this.on });
    this.stage.scene.add(m);
    this.meshes.push(m);
  }
  clear() {
    for (const m of this.meshes) {
      this.stage.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    this.meshes = [];
  }
  hang({ at, cloths = [], strings = [], petals = [] }) {
    this.clear();
    this.at = at;
    const P = [],
      C = [],
      D = [],
      B = [],
      I = [],
      put = (x, y, z, nx, nz, d, q, dye, band = dye) => {
        P.push(x - at[0], y - at[1], z - at[2]);
        C.push(nx, nz, d, q);
        D.push(...dye);
        B.push(...band);
        return P.length / 3 - 1;
      };
    for (const c of cloths) {
      const [nx, nz] = [sin(c.yaw), cos(c.yaw)],
        [tx, tz] = [nz, -nx],
        rows = 9,
        cols = 8,
        from = P.length / 3;
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const q = i / cols - 0.5,
            // it ends in two tails
            d = (j / rows) * (c.long - 0.32 * (1 - Math.abs(q) * 2));
          put(c.x + tx * q * c.wide, c.y - d, c.z + tz * q * c.wide, nx, nz, d, q, c.dye, c.band);
        }
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const k = from + j * (cols + 1) + i;
          I.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
        }
    }
    for (const { a, b, dyes } of strings) {
      const l = hypot(b[0] - a[0], b[2] - a[2]),
        n = max(2, floor(l / 0.42)),
        [tx, tz] = [(b[0] - a[0]) / l, (b[2] - a[2]) / l],
        on = u => [
          a[0] + (b[0] - a[0]) * u,
          a[1] + (b[1] - a[1]) * u - 0.32 * l * u * (1 - u),
          a[2] + (b[2] - a[2]) * u,
        ],
        cord = [0.09, 0.075, 0.055];
      for (let i = 0; i < n; i++) {
        const p = on(i / n),
          q = on((i + 1) / n),
          k = put(p[0], p[1], p[2], -tz, tx, 0, 0, cord);
        put(q[0], q[1], q[2], -tz, tx, 0, 0, cord);
        put(q[0], q[1] - 0.018, q[2], -tz, tx, 0, 0, cord);
        put(p[0], p[1] - 0.018, p[2], -tz, tx, 0, 0, cord);
        I.push(k, k + 1, k + 2, k, k + 2, k + 3);
        const dye = dyes[i % dyes.length],
          m = on((i + 0.5) / n),
          long = 0.3 + 0.07 * hash(i, l, 2251),
          j = put(m[0] - tx * 0.13, m[1], m[2] - tz * 0.13, -tz, tx, 0, 0, dye);
        put(m[0] + tx * 0.13, m[1], m[2] + tz * 0.13, -tz, tx, 0, 0.4, dye);
        put(m[0], m[1] - long, m[2], -tz, tx, 0.9, 0.2, dye);
        I.push(j, j + 1, j + 2);
      }
    }
    if (I.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', f32(P, 3));
      g.setAttribute('aCloth', f32(C, 4));
      g.setAttribute('aDye', f32(D, 3));
      g.setAttribute('aBand', f32(B, 3));
      g.setIndex(I);
      this.#put(g, CLOTH, 0);
    }
    if (!petals.length) return;
    const p = [],
      s = [],
      w = [],
      q = [],
      k = [];
    petals.forEach((o, i) => {
      for (let j = 0; j < EACH; j++) {
        const h = n => hash(i * EACH + j, n, 2253),
          from = p.length / 3;
        // a hand or two at a time
        const when = hash(i * 3 + (j % 3), 7, 2253) + 0.03 * h(1);
        for (const c of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          // prettier-ignore
          p.push(o.x - at[0] + 0.3 * (h(5) - 0.5), o.y - at[1], o.z - at[2] + 0.3 * (h(6) - 0.5));
          s.push(when, h(2), h(3), h(4));
          w.push(o.s, o.down - at[1]);
          q.push(...c);
        }
        k.push(from, from + 1, from + 2, from, from + 2, from + 3);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', f32(p, 3));
    g.setAttribute('aSeed', f32(s, 4));
    g.setAttribute('aWay', f32(w, 2));
    g.setAttribute('uv', f32(q, 2));
    g.setIndex(k);
    this.#put(g, PETAL, 0);
  }
}
