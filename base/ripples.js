// Water that is stirred: rings that spread, meet and die at the bank, the wake of whoever swims, the white behind a stone. It is worked out for one square of water
// before the eye, on the graphics card, as waves on a grid that the current carries along; water.js looks into it. All water of a stage shares it.
//   stage.ripples = new Ripples(stage)      from then on it is there, near water only, and costs nothing where all is still
//   ripples.drop(x, z, size)             something breaks the surface there
//   ripples.body(who, x, y, z, r, tall)  each frame: somebody is there, from y up to y + tall. Whether that is in water, and how fast the water goes by, the card finds out
//   ripples.rocks = (x, z, r) => [...]   { x, z, r }: what stands in running water
import * as THREE from './vendor/three.module.min.js';
import { COMMON } from './glsl.js';

const TOUCH = globalThis.matchMedia?.('(pointer: coarse)').matches,
  SIDE = TOUCH ? 28 : 40, // metres across
  DOTS = TOUCH ? 256 : 384,
  STEP = 1 / 60,
  MOST = 160,
  REST = 9, // seconds after which nothing is left of a ring
  { hypot, sin, cos, round, min, max, floor } = Math;

// What water needs to look into it, for every stage, stirred or not.
export function stirred(stage) {
  while (Object.hasOwn(stage, 'show')) stage = Object.getPrototypeOf(stage); // from a part to the whole
  if (stage.stirring) return stage.stirring;
  const none = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  none.needsUpdate = true;
  return (stage.stirring = { tex: { value: none }, how: { value: new THREE.Vector4(0, 0, 1, 0) }, rain: { value: 0 }, waters: new Set() }); // prettier-ignore
}

const FLAT = 'varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
  // Which way the water goes, how deep it is, how high it stands: the water itself seen from above.
  flowV = `${COMMON}
uniform vec3 uMid;attribute vec4 aFlow;varying vec3 vP;varying vec2 vV;
void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vV=aFlow.xy*aFlow.z;gl_Position=vec4((vP.xz-uMid.xy)*2./uMid.z,0.,1.);}`,
  flowF = `${COMMON}
varying vec3 vP;varying vec2 vV;
void main(){float dep=vP.y+uCam.y-groundAt(vP.xz,int(lodAt(vP.xz)));if(dep<-.05)discard;gl_FragColor=vec4(vV*smoothstep(-.02,.12,dep),dep,vP.y);}`,
  // x: how high the water is, y: how fast it rises, z: how white it is
  waveF = `precision highp float;varying vec2 vU;uniform sampler2D tWas,tFlow;uniform vec4 uStep;
// Between the dots without blurring them (Catmull and Rom, five looks): what the current carries along would soon be flat otherwise
vec4 keen(vec2 u){float n=float(DOTS);vec2 p=u*n,c=floor(p-.5)+.5,f=p-c,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),d=f*(.5+f*(2.-1.5*f)),e=f*f*(-.5+.5*f),m=b+d,q=(c+d/m)/n,l=(c-1.)/n,h=(c+2.)/n;
  vec4 r=texture2D(tWas,q)*m.x*m.y+texture2D(tWas,vec2(q.x,l.y))*m.x*a.y+texture2D(tWas,vec2(l.x,q.y))*a.x*m.y+texture2D(tWas,vec2(h.x,q.y))*e.x*m.y+texture2D(tWas,vec2(q.x,h.y))*m.x*e.y;
  return r/(m.x*m.y+m.x*a.y+a.x*m.y+e.x*m.y+m.x*e.y);}
void main(){vec4 f=texture2D(tFlow,vU);if(f.z<.004){gl_FragColor=vec4(0.);return;}
vec2 u=vU+uStep.xy-f.xy*uStep.z*uStep.w;float e=1./float(DOTS);vec4 a=dot(f.xy,f.xy)+dot(uStep.xy,uStep.xy)>1e-6?keen(u):texture2D(tWas,u);
float l=texture2D(tWas,u+vec2(e,0.)).x+texture2D(tWas,u-vec2(e,0.)).x+texture2D(tWas,u+vec2(0.,e)).x+texture2D(tWas,u-vec2(0.,e)).x-4.*a.x;
float c=.28+.62*smoothstep(.0,.5,f.z);vec2 rim=smoothstep(vec2(0.),vec2(.06),min(vU,1.-vU));
a.y+=l*c*c*uStep.w*uStep.z*uStep.z*float(DOTS*DOTS);a.y*=exp(-uStep.w*.75);a.x=(a.x+a.y*uStep.w)*exp(-uStep.w*.35)*mix(.9,1.,rim.x*rim.y);
float go=length(f.xy);if(go>.2){vec4 b=texture2D(tFlow,vU-f.xy/go*.35*uStep.z);if(b.z>.0)a.z+=smoothstep(.03,.14,b.w-f.w)*uStep.w*1.3;}
a.z*=exp(-uStep.w*(.42+.5*(1.-smoothstep(.0,1.2,go))));a.z=max(a.z,0.);gl_FragColor=clamp(a,-4.,4.);}`,
  bodyV = `precision highp float;attribute vec4 aAt,aGo;uniform sampler2D tFlow;uniform vec3 uMid;uniform float uDt;varying vec2 vQ,vD;varying vec3 vK;
void main(){vQ=position.xy;vec2 u=(aAt.xy-uMid.xy)/uMid.z+.5;vec4 f=textureLod(tFlow,u,0.);vec2 v=aGo.xy-f.xy;float s=min(length(v),5.);vD=v/max(s,.001);
bool in1=f.z>.02&&(aGo.z<0.||(aAt.z<f.w+.02&&aAt.z+aGo.z>f.w-.12));
vK=aGo.z<0.?vec3(0.,aGo.w,.0):vec3(8.*smoothstep(.04,.5,s)*s*aGo.w*uDt,0.,smoothstep(.55,1.9,s)*2.6*aGo.w*uDt);
gl_Position=in1?vec4(u*2.-1.+position.xy*aAt.w*2./uMid.z,0.,1.):vec4(2.,2.,2.,1.);}`,
  bodyF = `precision highp float;varying vec2 vQ,vD;varying vec3 vK;
void main(){float r=dot(vQ,vQ),g=exp(-4.5*r)*smoothstep(1.,.7,r),d=dot(vQ,vD);
gl_FragColor=vec4(-vK.y*.26*(1.-4.5*r)*g,vK.x*d*g*2.2,vK.z*exp(-3.*r)*smoothstep(.35,-.4,d)*smoothstep(1.,.6,r),0.);}`;

export class Ripples {
  constructor(stage) {
    Object.assign(this, { stage, on: true, rocks: null, list: [], was: new WeakMap(), quiet: REST, debt: 0, look: 0, mid: null, twins: new Map(), stones: [] }); // prettier-ignore
    this.shared = stirred(stage);
    const { extensions } = stage.renderer;
    if (!extensions.has('EXT_color_buffer_float') && !extensions.has('EXT_color_buffer_half_float')) return;
    const target = n =>
      new THREE.WebGLRenderTarget(n, n, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
        generateMipmaps: false,
      });
    this.now = target(DOTS);
    this.old = target(DOTS);
    this.flow = target(DOTS / 2);
    this.u = {
      tWas: { value: null },
      tFlow: { value: this.flow.texture },
      uStep: { value: new THREE.Vector4(0, 0, 1 / SIDE, STEP) },
      uMid: { value: new THREE.Vector3(0, 0, SIDE) },
      uDt: { value: STEP },
    };
    const mat = (vertexShader, fragmentShader, o) =>
        new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.u, defines: { DOTS }, depthTest: false, depthWrite: false, ...o }), // prettier-ignore
      quad = () => new THREE.PlaneGeometry(2, 2),
      scene = m => {
        const s = new THREE.Scene();
        m.frustumCulled = false;
        s.add(m);
        return s;
      };
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.wave = scene(new THREE.Mesh(quad(), mat(FLAT, waveF)));
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const k of ['aAt', 'aGo'])
      g.setAttribute(k, (this[k] = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage))); // prettier-ignore
    this.bodies = scene(new THREE.Mesh(g, mat(bodyV, bodyF, { side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation }))); // prettier-ignore
    this.above = new THREE.Scene();
    this.lie = stage.mat(flowV, flowF, { uMid: this.u.uMid }, { side: THREE.DoubleSide, depthTest: false, depthWrite: false }); // prettier-ignore
    stage.before.push(() => this.step());
  }
  near(x, z, more = 0) {
    const m = this.mid;
    return !!m && Math.abs(x - m.x) < SIDE / 2 + more && Math.abs(z - m.z) < SIDE / 2 + more;
  }
  drop(x, z, size = 1) {
    if (!this.near(x, z)) return false;
    this.list.push([x, z, 0, max(0.22, min(1, size * 0.3)), 0, 0, -1, 0.55 * min(1.6, 0.4 + size * 0.5)]);
    this.quiet = 0;
    return true;
  }
  body(who, x, y, z, r, tall, k = 1) {
    if (!this.near(x, z)) return;
    const t = this.stage.U.uTime.value,
      a = this.was.get(who);
    let u = 0,
      v = 0;
    if (a && t > a.t && t - a.t < 0.3) {
      u = (x - a.x) / (t - a.t);
      v = (z - a.z) / (t - a.t);
      if (hypot(u, v) > 14) u = v = 0; // put somewhere else
    } else if (a && t === a.t) return;
    if (a) Object.assign(a, { x, z, t });
    else this.was.set(who, { x, z, t, beat: 6.28 * Math.random() });
    if (this.list.length < MOST)
      this.list.push([
        x,
        z,
        y,
        max(0.2, r),
        u,
        v,
        tall,
        k * (hypot(u, v) > 0.05 ? 1 + 0.9 * sin(t * 9 + (a?.beat ?? 0)) : 1),
      ]); // a leg pushes, and lets go
    if (hypot(u, v) > 0.05) this.quiet = 0;
  }
  // The square goes along with the eye, by whole dots, so that what is in it stays where it is.
  #move() {
    const { eye } = this.stage,
      d = SIDE / DOTS,
      x = eye.x - sin(eye.yaw) * SIDE * 0.3,
      z = eye.z - cos(eye.yaw) * SIDE * 0.3,
      m = this.mid,
      off = m ? hypot(x - m.x, z - m.z) : 1e9;
    if (off < SIDE * 0.09) return false;
    const to = { x: round(x / d) * d, z: round(z / d) * d };
    this.jump = off < SIDE ? { x: (this.jump?.x ?? 0) + (to.x - m.x) / SIDE, y: (this.jump?.y ?? 0) + (to.z - m.z) / SIDE } : null; // prettier-ignore
    if (!this.jump) this.wipe = true;
    this.mid = to;
    return true;
  }
  #waters() {
    const { stage, twins } = this,
      { eye } = stage,
      l = [];
    for (const e of this.shared.waters) {
      const { object: o, at } = e;
      if (!o.parent) {
        this.shared.waters.delete(e);
        twins.delete(e);
        continue;
      }
      const s = o.geometry.boundingSphere;
      if (!o.visible || hypot(at.x + s.center.x - this.mid.x, at.z + s.center.z - this.mid.z) > s.radius + SIDE * 0.72) continue; // prettier-ignore
      let t = twins.get(e);
      if (t?.geometry !== o.geometry) {
        twins.set(e, (t = new THREE.Mesh(o.geometry, this.lie)));
        t.frustumCulled = false;
      }
      t.position.set(at.x - eye.x, at.y - eye.y, at.z - eye.z);
      l.push(t);
    }
    return l;
  }
  step() {
    const { stage, shared, u } = this,
      { eye, renderer: r } = stage,
      t = stage.U.uTime.value,
      dt = t - (this.t ?? t);
    this.t = t;
    const list = this.list;
    this.list = [];
    if (!this.on || stage.deep) return void (shared.how.value.w = 0);
    const moved = this.#move();
    if (moved || (this.look -= dt) < 0 || dt < 0) {
      this.look = 0.7;
      this.wet = this.#waters();
      this.stones = this.wet.length && this.rocks ? this.rocks(this.mid.x, this.mid.z, SIDE * 0.6).slice(0, 60) : []; // prettier-ignore
      this.lay = true;
    }
    if (!this.wet.length) {
      this.wipe = true;
      return void (shared.how.value.w = 0);
    }
    this.quiet += max(0, dt);
    const busy = this.quiet < REST || this.stones.length > 0;
    shared.how.value.set(this.mid.x - eye.x, this.mid.z - eye.z, SIDE, busy ? 1 : 0);
    if (!busy) return void (this.wipe = true);
    const was = r.getRenderTarget(),
      auto = r.autoClear,
      clear = to => {
        r.setRenderTarget(to);
        r.setClearColor(0, 0);
        r.clear(true, false, false);
      },
      colour = r.getClearColor((this.c ??= new THREE.Color())),
      alpha = r.getClearAlpha();
    r.autoClear = false;
    if (this.wipe) {
      clear(this.now);
      this.wipe = false;
      this.jump = null;
    }
    u.uMid.value.set(this.mid.x - eye.x, this.mid.z - eye.z, SIDE);
    if (this.lay) {
      this.lay = false;
      this.base = eye.y;
      this.above.clear();
      this.above.add(...this.wet);
      clear(this.flow);
      r.render(this.above, this.cam);
    }
    this.debt = min(this.debt + max(0, dt), 2.5 * STEP);
    const n = max(this.jump ? 1 : 0, floor(this.debt / STEP + 0.01)),
      stones = this.stones.map((s, i) => [s.x, s.z, -1e5, max(0.25, s.r * 1.25), 0, 0, 2e5, 1]);
    for (let i = 0; i < n; i++) {
      this.debt = max(0, this.debt - STEP);
      u.uStep.value.set(this.jump?.x ?? 0, this.jump?.y ?? 0, 1 / SIDE, STEP);
      this.jump = null;
      [this.now, this.old] = [this.old, this.now];
      u.tWas.value = this.old.texture;
      r.setRenderTarget(this.now);
      r.render(this.wave, this.cam);
      // what falls in does so once, what moves pushes all the time
      const all = [...(i ? list.filter(q => q[6] >= 0) : list), ...stones].slice(0, MOST);
      all.forEach((q, k) => {
        this.aAt.setXYZW(k, q[0] - eye.x, q[1] - eye.z, q[2] - this.base, q[3]);
        this.aGo.setXYZW(k, q[4], q[5], q[6], q[7]);
      });
      this.g.instanceCount = all.length;
      this.aAt.needsUpdate = this.aGo.needsUpdate = true;
      if (all.length) r.render(this.bodies, this.cam);
    }
    // one that fell in between two steps waits for the next
    if (!n) this.list.push(...list.filter(q => q[6] < 0));
    shared.tex.value = this.now.texture;
    r.setClearColor(colour, alpha);
    r.autoClear = auto;
    r.setRenderTarget(was);
  }
}
