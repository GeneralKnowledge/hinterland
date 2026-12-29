// What an army carries so that everybody knows whose it is: cloths on poles, with a device on them and something of gilt on top, and, after a victory, a post
// hung with what was taken from those who lost. Two draw calls for all of them; the cloth moves in the shader.
//   const s = new Standards(stage, most)     most: how many there can be, 40 if not said
//   s.show([{ x, y, z, yaw, kind: 0 a cloth on a cross bar | 1 a long flag from the side of the pole | 2 captured arms | 3 boards that somebody has painted and nailed to a pole, dye, band: [r, g, b], device: 0..3, id }])
//                       every frame: where whoever carries it stands, and which way they look
// The hands are found by `act: 'bears'` (drill.js), which has the pole where CARRY says.
import * as THREE from './vendor/three.module.min.js';
import { FRAG } from './glsl.js';
import { CARRY } from './drill.js';
import { hash } from './random.js';

const { PI, hypot } = Math,
  MOST = 40,
  TOP = [2.98, 3.1, 2.75], // how high the cloth hangs, or the arms
  WIDE = 0.74,
  LONG = 1.12,
  LIGHT = `vec3 lit(vec3 k,vec3 n,vec3 p,float thin){vec3 V=-normalize(p);float s=softSand(p.xz,p.y+uCam.y),a=dot(n,uLight),v=sign(dot(n,V))*sign(a);
return k*(uLightCol*s*(thin>.5?abs(a)*(v>0.?.34:.17):max(a,0.)*.34)+mix(uAmbSide,uAmbUp,thin>.5?abs(n.y):.5+.5*n.y)*.42);}`,
  // where a point of it is: the one who carries it, turned; the pole leans a little with every step
  PLACE = `attribute vec4 aAt,aLook;vec3 turned(vec3 p){float c=cos(aAt.w),s=sin(aAt.w);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
vec3 lean(vec3 p){float a=uTime*3.4+aLook.w*6.28;p.x+=(p.y-1.)*.016*sin(a);p.z+=(p.y-1.)*.02*sin(a*2.+1.);return p;}`,
  SOLID = [
    `uniform float uTime;attribute vec3 aDye;attribute float aKind;varying vec3 vP,vN,vC;${PLACE}
void main(){float on=step(abs(aKind-aLook.x),.5)+step(aKind,-.5);vP=turned(lean(position*on))+aAt.xyz;vN=turned(normal);vC=aDye;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    `${FRAG}varying vec3 vP,vN,vC;${LIGHT}void main(){vec3 n=normalize(vN),V=-normalize(vP);float g=step(vC.b*2.5,vC.r)*step(.4,vC.r);
gl_FragColor=vec4(film(air(lit(vC,n,vP,0.)+g*vC*uLightCol*pow(max(dot(reflect(-uLight,n),V),0.),18.)*.5,vP)),1.);}`,
  ],
  CLOTH = [
    `uniform float uTime,uGust;attribute vec3 aDye,aBand;varying vec3 vP,vN,vC,vB;varying vec2 vQ;varying float vD,vK;${PLACE}
void main(){vec2 q=position.xy;float side=step(.5,aLook.x)*step(aLook.x,1.5),flat_=step(2.5,aLook.x),t=uTime*(2.1+.8*uGust)+aLook.w*40.;vec3 p,n;
if(side<.5){float d=q.y*${LONG},b=sin(t-d*3.)+.5*sin(t*1.7-d*4.+q.x*5.);
p=vec3(q.x*${WIDE},${TOP[0]}-d*.985,-${CARRY[2].toFixed(2)}-.05+d*(.07+.05*b*(.6+uGust))+.03*sin(q.x*9.+t*.7)*q.y);
n=normalize(vec3(-.27*cos(q.x*9.+t*.7)*q.y,.12*cos(t-d*3.),-1.));}
else{float l=(q.x+.5)*1.7,h=.62*(1.-.45*(q.x+.5)),b=sin(t*1.5-l*4.2)+.4*sin(t*2.3-l*7.+q.y*2.);
p=vec3(0.,${TOP[1]}-.05-q.y*h-l*l*.13,-${CARRY[2].toFixed(2)}+.02+l*.93);p.x+=b*l*(.09+.07*uGust);
n=normalize(vec3(1.,.1*b,-.45*cos(t*1.5-l*4.2)*min(1.,l*2.)));}
if(flat_>.5){p=vec3(q.x*.62,2.62-q.y*.5+.03*sin(aLook.w*50.)*q.x,-${CARRY[2].toFixed(2)}-.035);n=vec3(0.,0.,-1.);}
p.x+=${CARRY[0].toFixed(2)};if(aLook.x>1.5&&flat_<.5)p=vec3(0.);
vQ=q;vC=aDye;vB=aBand;vD=aLook.y;vK=side+2.*flat_;vN=turned(n);vP=turned(lean(p))+aAt.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    `${FRAG}varying vec3 vP,vN,vC,vB;varying vec2 vQ;varying float vD,vK;${LIGHT}
float ring(vec2 p,float r,float w){return smoothstep(w+.012,w,abs(length(p)-r));}
float device(vec2 p){float a=0.;
if(vD<.5){a=max(ring(p,.2,.035),smoothstep(.06,.045,abs(p.x))*step(p.y,-.17)*step(-.42,p.y));}
else if(vD<1.5){float t=atan(p.y,p.x);a=max(smoothstep(.15,.135,length(p)),smoothstep(.02,.0,abs(fract(t/.7854)-.5)*.6-.3*(.33-length(p))/.2)*step(.17,length(p))*step(length(p),.33));}
else if(vD<2.5){vec2 q=vec2(abs(p.x),p.y);a=smoothstep(.05,.035,abs(q.y+q.x*.9-.12))+smoothstep(.05,.035,abs(q.y+q.x*.9+.12));a*=step(q.x,.3);}
else{vec2 q=abs(p);a=max(smoothstep(.055,.04,q.x)*step(q.y,.34),smoothstep(.055,.04,abs(p.y-.1))*step(q.x,.24));}
return clamp(a,0.,1.);}
void main(){vec2 q=vQ;if(vK>1.5){float e=fract(q.y*3.);vec3 k=mix(vC,vB,device(vec2(q.x*.92,.5-q.y)*1.5))*(.86+.1*sin(q.x*31.+floor(q.y*3.)*4.)+.06*sin(q.x*97.))*(.45+.55*smoothstep(0.,.05,min(e,1.-e)));
gl_FragColor=vec4(film(air(lit(k,normalize(vN),vP,0.),vP)),1.);return;}
if(vK<.5){float e=q.y-1.+.16*(1.-abs(fract(q.x*3.+.5)*2.-1.));if(e>0.)discard;}
else if(q.x>.5-.34*(1.-abs(q.y*2.-1.)))discard;
float edge=vK<.5?max(step(.42,abs(q.x)),max(step(q.y,.05),step(.77,q.y)*step(q.y,.82))):step(.4,abs(q.y-.5));
vec2 d=vK<.5?vec2(q.x*.8,.43-q.y)*1.12:vec2(.5-q.y,q.x+.25)*1.1;
vec3 k=mix(vC,vB,max(edge,device(vK<.5?d:vec2(d.y,d.x))))*(.9+.1*sin(q.x*300.)*sin(q.y*380.)*exp(-dot(vP,vP)*.03));
gl_FragColor=vec4(film(air(lit(k,normalize(vN),vP,1.),vP)),1.);}`,
  ];

const POLE = [0.17, 0.105, 0.055],
  GILT = [0.66, 0.4, 0.09],
  STEEL = [0.15, 0.155, 0.17],
  HIDE = [0.24, 0.1, 0.05];
function solid() {
  const P = [],
    N = [],
    C = [],
    K = [],
    add = (g, dye, kind) => {
      const q = g.index ? g.toNonIndexed() : g;
      P.push(...q.attributes.position.array);
      N.push(...q.attributes.normal.array);
      for (let i = 0; i < q.attributes.position.count; i++) (C.push(...dye), K.push(kind));
    },
    [x, , z] = CARRY,
    rod = (a, b, r, dye, kind, r1 = r) => {
      const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)),
        g = new THREE.CylinderGeometry(r1, r, d.length(), r > 0.05 ? 12 : 6);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); // prettier-ignore
      g.translate(...a.map((v, i) => (v + b[i]) / 2));
      add(g, dye, kind);
    },
    ball = (at, r, dye, kind, sx = 1, sy = 1, sz = 1) => {
      const g = new THREE.SphereGeometry(r, 9, 6);
      g.scale(sx, sy, sz);
      g.translate(...at);
      add(g, dye, kind);
    };
  // the bearer looks along -z
  rod([x, 0.42, -z], [x, 3.06, -z], 0.019, POLE, -1);
  // the cross bar, with a knob on either end, and a ring with a ball in it
  rod([x - WIDE / 2 - 0.05, TOP[0], -z - 0.03], [x + WIDE / 2 + 0.05, TOP[0], -z - 0.03], 0.014, POLE, 0); // prettier-ignore
  for (const s of [-1, 1]) ball([x + s * (WIDE / 2 + 0.06), TOP[0], -z - 0.03], 0.028, GILT, 0);
  const ring = new THREE.TorusGeometry(0.12, 0.02, 6, 16);
  ring.translate(x, 3.2, -z);
  add(ring, GILT, 0);
  ball([x, 3.2, -z], 0.04, GILT, 0);
  // boards on a pole cut off lower down are two battens behind them
  for (const s of [-1, 1]) rod([x + s * 0.2, 2.1, -z - 0.012], [x + s * 0.2, 2.64, -z - 0.012], 0.014, POLE, 3);
  // the flag has a point
  rod([x, 3.05, -z], [x, 3.34, -z], 0.03, GILT, 1, 0.002);
  // captured arms: a helmet on top, a shirt of plates on a cross piece, two shields, and spears tied across
  const y = TOP[2];
  rod([x, y + 0.17, -z], [x, y + 0.3, -z], 0.118, STEEL, 2, 0.112);
  rod([x, y + 0.3, -z], [x, y + 0.5, -z], 0.118, STEEL, 2, 0.004);
  rod([x - 0.42, y, -z], [x + 0.42, y, -z], 0.022, POLE, 2);
  const shirt = new THREE.CylinderGeometry(0.21, 0.15, 0.34, 12);
  shirt.scale(1, 1, 0.68);
  shirt.translate(x, y - 0.15, -z);
  add(shirt, STEEL, 2);
  const hem = new THREE.CylinderGeometry(0.15, 0.24, 0.2, 12);
  hem.scale(1, 1, 0.75);
  hem.translate(x, y - 0.42, -z);
  add(hem, HIDE, 2);
  for (const s of [-1, 1]) {
    ball([x + s * 0.2, y + 0.01, -z], 0.09, STEEL, 2, 1.2, 0.6, 1);
    const g = new THREE.CylinderGeometry(0.25, 0.25, 0.03, 14);
    g.rotateX(PI / 2);
    g.rotateY(-s * 0.5);
    g.translate(x + s * 0.33, y - 0.42, -z - 0.12);
    add(g, HIDE, 2);
    ball([x + s * 0.345, y - 0.42, -z - 0.14], 0.06, STEEL, 2);
    rod([x - s * 0.42, y - 0.78, -z + 0.05], [x + s * 0.46, y + 0.52, -z + 0.05], 0.013, POLE, 2);
    rod([x + s * 0.46, y + 0.52, -z + 0.05], [x + s * 0.56, y + 0.68, -z + 0.05], 0.028, STEEL, 2, 0.003); // prettier-ignore
  }
  return { P, N, C, K };
}
const f32 = (a, n) => new THREE.Float32BufferAttribute(a, n);
export class Standards {
  constructor(stage, most = MOST) {
    this.stage = stage;
    this.most = most;
    this.list = [];
    const many = n => new THREE.InstancedBufferAttribute(new Float32Array(most * n), n).setUsage(THREE.DynamicDrawUsage), // prettier-ignore
      a = (this.a = { aAt: many(4), aLook: many(4), aDye: many(3), aBand: many(3) }),
      make = ([v, f], g, own, side) => {
        for (const k of own) g.setAttribute(k, a[k]);
        g.instanceCount = 0;
        const m = new THREE.Mesh(g, stage.mat(v, f, {}, { side }));
        m.frustumCulled = false;
        stage.scene.add(m);
        return m;
      },
      s = solid(),
      g = new THREE.InstancedBufferGeometry(),
      c = new THREE.InstancedBufferGeometry(),
      sheet = new THREE.PlaneGeometry(1, 1, 10, 10).translate(0, 0.5, 0);
    g.setAttribute('position', f32(s.P, 3));
    g.setAttribute('normal', f32(s.N, 3));
    g.setAttribute('aDye', f32(s.C, 3));
    g.setAttribute('aKind', f32(s.K, 1));
    c.setAttribute('position', sheet.attributes.position);
    c.setIndex(sheet.index);
    this.meshes = [
      make(SOLID, g, ['aAt', 'aLook'], THREE.FrontSide),
      make(CLOTH, c, ['aAt', 'aLook', 'aDye', 'aBand'], THREE.DoubleSide),
    ];
    this.before = () => this.#put();
    stage.before.push(this.before);
  }
  show(list) {
    this.list = list;
  }
  #put() {
    const { eye } = this.stage,
      { aAt, aLook, aDye, aBand } = this.a,
      l = this.list.filter(o => hypot(o.x - eye.x, o.z - eye.z) < 260).slice(0, this.most);
    l.forEach((o, i) => {
      const k = o.tall ?? 1;
      aAt.setXYZW(i, o.x - eye.x, o.y - eye.y + (k - 1), o.z - eye.z, o.yaw);
      aLook.setXYZW(i, o.kind ?? 0, o.device ?? 0, 0, hash(o.id ?? i, 1, 2271));
      aDye.setXYZ(i, ...o.dye);
      aBand.setXYZ(i, ...o.band);
    });
    for (const m of this.meshes) {
      m.geometry.instanceCount = l.length;
      m.visible = l.length > 0;
    }
    if (l.length) for (const k in this.a) this.a[k].needsUpdate = true;
  }
  clear() {
    const { stage } = this;
    stage.before.splice(stage.before.indexOf(this.before), 1);
    for (const m of this.meshes) {
      stage.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    this.meshes = [];
  }
}
