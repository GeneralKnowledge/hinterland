// Light that falls through coloured windows: on the floor in the colours of the glass, and in the dust of the air on its way there. Nothing is lit that the
// sun (or the moon) does not reach: the panes cast no shadow, so what the shadow maps say about a place inside is what comes through the window. This only
// gives it its colours, and lets it be seen. Cheap: some flat sheets along the light, and the outline of each window laid on the floor.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, FRAG } from './glsl.js';
import { GLASS } from './glsl-folk.js';

const PATH = `uniform vec3 uAt;uniform vec2 uTurn;uniform float uFloor;attribute vec2 aOut;varying float vW; // aOut: which way the window looks; light along a wall does not come in at it
float face(){return smoothstep(.0,.4,dot(vec2(aOut.x*uTurn.x+aOut.y*uTurn.y,-aOut.x*uTurn.y+aOut.y*uTurn.x),uLight.xz));}
vec3 world(vec3 p){return uAt+vec3(p.x*uTurn.x+p.z*uTurn.y,p.y,-p.x*uTurn.y+p.z*uTurn.x)-uCam;}
float down(vec3 w){return max(w.y+uCam.y-uFloor,0.)/max(uLight.y,.06);}`;
// Nothing of it outside the walls: a thin sheet in the open air has no dust to show in, and shadow maps are too coarse to keep it in at a door.
const IN = `uniform vec3 uAt;uniform vec2 uTurn;uniform vec4 uBox;
bool out_(vec3 p){vec2 q=p.xz+uCam.xz-uAt.xz;q=abs(vec2(q.x*uTurn.x-q.y*uTurn.y,q.x*uTurn.y+q.y*uTurn.x)-uBox.xy);return q.x>uBox.z||q.y>uBox.w;}`;
const POOLV = `${COMMON}
${PATH}
attribute vec3 aUV;varying vec3 vP;varying vec3 vG;
void main(){vec3 w=world(position);float l=down(w);vW=face();vP=w-uLight*l;vP.y+=.012;vG=aUV;gl_Position=l<60.&&vW>0.?projectionMatrix*viewMatrix*vec4(vP,1.):vec4(0.,0.,2.,1.);}`;
const POOLF = `${FRAG}
${GLASS}
${IN}
varying vec3 vP;varying vec3 vG;varying float vW;
void main(){if(out_(vP))discard;float sh=vW*softSand(vP.xz,vP.y+uCam.y);if(sh<.01)discard;vec4 g=glassOf(vG.xy,vG.z,.02);
  gl_FragColor=vec4(mix(vec3(.5),pow(g.rgb*1.9+.05,vec3(1./2.2))*(.45+.55*g.a),sh),1.);}`;
const BEAMV = `${COMMON}
${PATH}
attribute vec3 aUV;attribute vec4 aSide;varying vec3 vP,vG,vN;varying vec2 vK;
void main(){vec3 w=world(position),s=normalize(vec3(aSide.x*uTurn.x+aSide.z*uTurn.y,aSide.y,-aSide.x*uTurn.y+aSide.z*uTurn.x));float l=min(down(w),46.);
  vP=w-uLight*l*aSide.w;vN=normalize(cross(s,uLight));vG=aUV;vK=vec2(aSide.w,l);vW=face();gl_Position=vW<=0.?vec4(0.,0.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const BEAMF = `${FRAG}
${GLASS}
${IN}
uniform float uDust,uPower;varying vec3 vP,vG,vN;varying vec2 vK;varying float vW;
void main(){if(out_(vP))discard;float d=length(vP);vec3 v=vP/max(d,1e-3);float face=abs(dot(normalize(vN),v));
  float a=vW*smoothstep(.05,.4,face)*smoothstep(.3,2.2,d)*smoothstep(0.,.02,vK.x)*(1.-.45*vK.x)*exp(-d*.02);if(a<.01)discard;
  float sh=softSand(vP.xz,vP.y+uCam.y);if(sh<.01)discard;vec4 g=glassOf(vG.xy,vG.z,.10);
  vec2 q=vec2(vP.x+vP.z,vP.y)/7.+uCamMod.x/7.;float m=texture2D(tN,q+uTime*vec2(.006,-.004)).x*.7+texture2D(tN,q*3.1-uTime*vec2(.009,.005)).y*.6;
  float to=.35+1.1*pow(sat(dot(v,uLight)*.5+.5),4.);
  vec3 c=(g.rgb*1.15+.035)*uLightCol*a*sh*to*(.35+m)*uPower*uExp;gl_FragColor=vec4(c/(1.+c),0.);}`;

export class Light {
  constructor(stage) {
    this.stage = stage;
    this.on = new Map();
  }
  // panes: what great() collected, in the frame of a building that stands at { x, y, z, yaw }; y is its floor.
  set(id, d, panes, hall) {
    this.drop(id);
    if (!panes.length) return;
    const { stage } = this,
      yaw = d.yaw ?? 0,
      u = {
        uAt: { value: new THREE.Vector3(d.x, d.y, d.z) },
        uTurn: { value: new THREE.Vector2(Math.cos(yaw), Math.sin(yaw)) },
        uBox: {
          value: hall
            ? new THREE.Vector4(hall.c[0], hall.c[2], hall.h[0], hall.h[2])
            : new THREE.Vector4(0, 0, 1e4, 1e4),
        },
        uFloor: { value: d.y + 0.02 },
        uPower: { value: 0.045 },
      },
      add = (g, m, order) => {
        const o = new THREE.Mesh(g, m);
        o.frustumCulled = false;
        o.renderOrder = order;
        stage.scene.add(o);
        return o;
      };
    const P = [],
      U = [],
      Q = [],
      W = [],
      S = [],
      O = [], // for the floor
      X = [], // for the air
      out = c => {
        const l = Math.hypot(c[1][0] - c[0][0], c[1][2] - c[0][2]) || 1;
        return [(c[1][2] - c[0][2]) / l, (c[0][0] - c[1][0]) / l];
      },
      put = (p, uv, l, [a, b, c, e]) => {
        for (const i of [a, b, c, a, c, e]) l.push([p[i], uv[i]]);
      },
      pools = [],
      // along a wall as laid() in blocks.js counts it, so that the light has the pattern of the glass it came through
      along = c => {
        const [a, b] = [c[0], c[1]],
          l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
          t = [(b[0] - a[0]) / l, (b[2] - a[2]) / l],
          [nx, nz] = [t[1], -t[0]],
          s = nx + 0.01 * nz < 0 ? -1 : 1;
        return p => [(p[0] * -nz + p[2] * nx) * s, p[1]];
      },
      windows = new Map();
    for (const { of, c, seed } of panes) {
      const uv = along(c),
        q = [c[0], c[1], c[5], c[4]];
      put(
        q,
        q.map(p => [...uv(p), seed]),
        pools,
        [0, 1, 2, 3],
      );
      for (let i = 0; i < 6; i++) O.push(...out(c)); // prettier-ignore
      (windows.get(of) ?? windows.set(of, { seed, uv, look: out(c), all: [] }).get(of)).all.push(q);
    }
    for (const [p, uv] of pools) (P.push(...p), U.push(...uv));
    // Sheets: rows across the window and columns up it, each drawn out along the light by the shader.
    const sheet = (a, b, uv, seed, look) => {
      const s = b.map((v, i) => v - a[i]),
        A = [...uv(a), seed],
        B = [...uv(b), seed];
      for (const [p, g, k] of [[a, A, 0], [b, B, 0], [b, B, 1], [a, A, 0], [b, B, 1], [a, A, 1]]) Q.push(...p), W.push(...g), S.push(...s, k), X.push(...look); // prettier-ignore
    };
    for (const { all, uv, seed, look } of windows.values()) {
      const lo = Math.min(...all.map(q => Math.min(q[0][1], q[1][1]))),
        hi = Math.max(...all.map(q => Math.max(q[2][1], q[3][1]))),
        rows = Math.max(3, Math.min(7, Math.round((hi - lo) / 1.1))),
        mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
      for (const q of all.filter((_, i) => i % 2 === 0))
        if (q[3][1] > q[0][1] + 0.1) sheet(q[0], q[3], uv, seed, look);
      for (let j = 0; j < rows; j++) {
        // from the left edge of the window at this height to its right
        const y = lo + ((j + 0.5) * (hi - lo)) / rows,
          on = [];
        for (const q of all) for (const [a, b] of [[q[0], q[1]], [q[3], q[2]]]) if ((a[1] - y) * (b[1] - y) < 0) on.push(mix(a, b, (y - a[1]) / (b[1] - a[1]))); // prettier-ignore
        if (on.length === 2) sheet(on[0], on[1], uv, seed, look);
        else {
          const a = all[0][0],
            b = all.at(-1)[1];
          sheet([a[0], y, a[2]], [b[0], y, b[2]], uv, seed, look);
        }
      }
    }
    const g = new THREE.BufferGeometry(),
      h = new THREE.BufferGeometry(),
      f = (l, n) => new THREE.BufferAttribute(new Float32Array(l), n);
    g.setAttribute('position', f(P, 3));
    g.setAttribute('aUV', f(U, 3));
    g.setAttribute('aOut', f(O, 2));
    h.setAttribute('aOut', f(X, 2));
    h.setAttribute('position', f(Q, 3));
    h.setAttribute('aUV', f(W, 3));
    h.setAttribute('aSide', f(S, 4));
    const o = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
    this.on.set(id, {
      d,
      hall,
      parts: [
        add(g, stage.mat(POOLV, POOLF, u, { ...o, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 3), // prettier-ignore
        add(h, stage.mat(BEAMV, BEAMF, u, { ...o, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor }), 12), // prettier-ignore
      ],
    });
  }
  drop(id) {
    for (const m of this.on.get(id)?.parts ?? []) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    }
    this.on.delete(id);
  }
  // It is dark in there, but for what comes in: the same rule as for the rooms of hall.js, which speaks first.
  #dim(eye, d, { c, h, mouth, lamps, dark }) {
    const { U } = this.stage,
      a = d.yaw ?? 0,
      s = Math.sin(a),
      k = Math.cos(a),
      to = ([x, y, z]) => [d.x + x * k + z * s, d.y + y, d.z - x * s + z * k],
      p = to(c),
      u = (eye.x - p[0]) * k - (eye.z - p[2]) * s,
      v = (eye.x - p[0]) * s + (eye.z - p[2]) * k;
    if (Math.abs(u) > h[0] + 14 || Math.abs(v) > h[2] + 14) return;
    const set = (q, w, n) => q.set(w[0] - eye.x, w[1] - eye.y, w[2] - eye.z, n);
    set(U.uHallC.value, p, dark);
    U.uHallH.value.set(...h, a);
    set(U.uHallD.value, to(mouth), 1 - this.stage.sky.night);
    U.uHallL.value.forEach((q, i) => (lamps[i] ? set(q, to(lamps[i]), lamps[i][3] * (0.92 + 0.08 * Math.sin(U.uTime.value * 7 + i * 2))) : q.set(0, 0, 0, 0))); // prettier-ignore
  }
  // Only for whoever is inside or at the door.
  update(eye, far = 60) {
    for (const { d, hall, parts } of this.on.values()) {
      if (hall) this.#dim(eye, d, hall);
      const near = Math.hypot(eye.x - d.x, eye.z - d.z) < far;
      for (const m of parts) m.visible = near;
    }
  }
}
