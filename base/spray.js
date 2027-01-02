// What flies off and stays lying: blood, splinters, clods of snow; and what hangs in the air: breath in the cold, snow that was thrown up. For scenes that are
// worked out beforehand (staged.js). Every drop is known from the beginning, when it leaves, where it comes down, and after that it is a fleck on the ground. So
// any moment can be asked for in any order, and it costs one draw call, and nothing at all when there is none.
//   const s = new Spray(stage, origin, drops);  s.show(t);  s.end()     drops: [{ t, p, v, size, lands: seconds in the air, stuff }]
//   const v = new Vapour(stage, origin, puffs); the same                puffs: [{ t, p, v, size: how large it grows, long: seconds, much: 0 to 1 }]; tone: its colour, left out: white
// origin: { x, y, z } of the world; p, v from there, in metres and metres a second, y up.
import * as THREE from './vendor/three.module.min.js';
import { FRAG } from './glsl.js';

export const STUFF = { blood: 0, wood: 1, snow: 2, chip: 3, earth: 4, oil: 5 };
const AWAY = 'gl_Position=vec4(0.,0.,2.,1.);',
  DROPS = `attribute vec4 aP,aV;attribute vec3 aE;uniform vec3 uFrom;uniform float uT;varying vec2 vQ;varying vec3 vP;flat varying vec3 vK;
void main(){float age=uT-aP.w;vQ=position.xy;vK=vec3(aE.y,aE.z,step(aE.x,age));if(age<0.){${AWAY}return;}
float a=min(age,aE.x),s=aV.w;vec3 v=aV.xyz-vec3(0.,9.81*a,0.),p=uFrom+aP.xyz+aV.xyz*a-vec3(0.,4.905*a*a,0.);
if(vK.z<.5){vec3 d=normalize(v),n=normalize(cross(d,p));p+=(d*position.y*(aE.y>3.5&&aE.y<4.5?1.25:1.+min(5.,length(v)*.7))+n*position.x)*s;}
else{vec2 h=v.xz;float l=length(h);h=l>.01?h/l:vec2(1.,0.);float k=aE.y<.5?1.+min(2.2,l*.45):1.,w=s*(aE.y<.5?1.7:1.)*(.7+.3*min(1.,(age-aE.x)*6.));vec2 q=(h*position.y*k+vec2(-h.y,h.x)*position.x)*w;p+=vec3(q.x,.012,q.y);}
vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  DROP = `${FRAG}
varying vec2 vQ;varying vec3 vP;flat varying vec3 vK;
void main(){float b=texture2D(tN,vQ*.23+vK.y*7.).x,r=(vK.x>2.5&&vK.x<3.5?max(abs(vQ.x)*2.3,abs(vQ.y)):length(vQ))+(b-.5)*(vK.z>.5?.7:.2);float a=1.-smoothstep(.72,.9,r);if(a<.02)discard;
vec3 alb=vK.x<.5?mix(vec3(.105,.0045,.003),vec3(.085,.003,.002),vK.z):vK.x<1.5?vec3(.30,.19,.10)*(.7+.6*vK.y):vK.x<2.5?vec3(.72,.80,.90):(vK.x<3.5?vec3(.21,.135,.058):vK.x<4.5?vec3(.085,.058,.034):vec3(.030,.019,.008))*(.75+.6*vK.y);
float s=softSand(vP.xz,vP.y+uCam.y);if(s>0.)s*=builtShadow(vP,vec3(0.,1.,0.));
gl_FragColor=vec4(film(air(alb*(uAmbUp*.95+uLightCol*s*max(uLight.y,.05)*.5),vP)),a);}`,
  PUFFS = `attribute vec4 aP,aV;attribute vec3 aE;uniform vec3 uFrom;uniform float uT;uniform vec2 uWind;varying vec2 vQ;varying vec3 vP;varying vec3 vK;
void main(){float age=uT-aP.w,u=age/aE.x;if(age<0.||u>=1.){${AWAY}return;}vQ=position.xy;float k=1.-exp(-age*3.5);
vec3 p=uFrom+aP.xyz+aV.xyz*k/3.5+vec3(uWind.x,0.,uWind.y)*.05*age+vec3(0.,.10*age*step(.5,aE.z),0.);vP=p;vK=vec3(aE.y*smoothstep(0.,.10,u)*(1.-u)*(1.-u),fract(aP.w*3.7+aP.x),age);
vec4 q=viewMatrix*vec4(p,1.);q.xy+=position.xy*aV.w*(.22+.78*sqrt(u));gl_Position=projectionMatrix*q;}`,
  PUFF = `${FRAG}
varying vec2 vQ;varying vec3 vP;varying vec3 vK;uniform vec3 uTone;
void main(){vec4 n=texture2D(tN,vQ*.16+vK.y+vec2(0.,-vK.z*.05)),m=texture2D(tN,vQ*.41+vK.y*3.);float r=length(vQ);float a=vK.x*(1.-smoothstep(.15,1.,r+(n.x-.5)*.9))*(.55+.9*m.y);if(a<.004)discard;
gl_FragColor=vec4(film(air(uTone*(uAmbUp*.9+uLightCol*.16),vP)),a);}`;

class Many {
  constructor(stage, origin, list, V, F, last, order, more = {}) {
    this.stage = stage;
    this.u = { ...more, uT: { value: -1e3 }, uFrom: { value: new THREE.Vector3() } };
    if (!list.length) return;
    const g = new THREE.InstancedBufferGeometry(),
      all = (n, f) => new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(f)), n);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aP', all(4, o => [...o.p, o.t])); // prettier-ignore
    g.setAttribute('aV', all(4, o => [...o.v, o.size])); // prettier-ignore
    g.setAttribute('aE', all(3, last)); // prettier-ignore
    g.instanceCount = list.length;
    this.mesh = new THREE.Mesh(g, stage.mat(V, F, this.u, { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); // prettier-ignore
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: order });
    stage.scene.add(this.mesh);
    this.goes = () => {
      const { x, y, z } = stage.eye;
      this.u.uFrom.value.set(origin.x - x, origin.y - y, origin.z - z);
    };
    stage.before.push(this.goes);
  }
  show(t) {
    this.u.uT.value = t;
  }
  end() {
    if (!this.mesh) return;
    const { before } = this.stage,
      i = before.indexOf(this.goes);
    if (i >= 0) before.splice(i, 1);
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh = null;
  }
}
export class Spray extends Many {
  constructor(stage, origin, drops) {
    super(stage, origin, drops, DROPS, DROP, (o, i) => [o.lands, o.stuff ?? 0, (i * 0.618) % 1], 7);
  }
}
export class Vapour extends Many {
  constructor(stage, origin, puffs, tone = [0.8, 0.86, 0.93]) {
    super(stage, origin, puffs, PUFFS, PUFF, o => [o.long, o.much, o.rises ? 1 : 0], 13, { uTone: { value: tone } }); // prettier-ignore
  }
}
// Drops out of a wound, a cut in wood, a heel in the snow, as staged.js wants them: n of them between t and t + long, from at(t) along way(t), so fast, strewn
// so wide (0 straight, 1 all round). beats: it comes in pulses, so many a second, each weaker than the last. The same list every time.
export function spurt({
  t,
  long = 0,
  n = 20,
  at,
  way,
  speed = 3,
  wide = 0.35,
  size = 0.008,
  stuff = 0,
  beats = 0,
  seed = 1,
}) {
  // prettier-ignore
  const r = k => {
      const v = Math.sin(k * 127.1 + seed * 311.7) * 43758.5453;
      return v - Math.floor(v);
    },
    l = [];
  for (let i = 0; i < n; i++) {
    let u = (i + r(i)) / n;
    if (beats) {
      // most of it leaves early in each beat
      const m = Math.max(1, Math.round(long * beats)),
        b = Math.min(m - 1, Math.floor(m * u ** 1.5));
      u = (b + 0.45 * r(i + 500) ** 2) / m;
    }
    const s = t + long * u,
      w = way(s),
      k = speed * (0.35 + 0.65 * r(i + 100)) * (1 - 0.65 * u * !!beats),
      a = r(i + 200) * 6.283,
      z = 2 * r(i + 300) - 1,
      c = Math.sqrt(1 - z * z),
      j = [c * Math.cos(a), z, c * Math.sin(a)];
    l.push({ t: s, at: at(s), v: w.map((q, e) => (q + j[e] * wide) * k), size: size * (0.35 + 1.1 * r(i + 400) ** 2), stuff }); // prettier-ignore
  }
  return l;
}
