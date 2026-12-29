// The whole city as one sees it from the air or from the far end of a street: every house once, drawn in one go. Each keeps the four corners, the roof, the walls
// and the storeys it really has (past.js), so it stands exactly where the house itself stands when one comes near (near.js) and that one is drawn instead.
import * as THREE from 'base/vendor/three.module.min.js';
import { homeF } from 'base/glsl-folk.js';
import { COMMON } from 'base/glsl.js';
import { STONE, DAUB, WOOD, THATCH, BURNT, OLD, windowOf } from 'base/stuff.js';
import { storey } from 'hinterland/js/raise.js';
import { alive } from './past.js';

const { hypot, max, min, atan2, cos, sin } = Math,
  WALL = { wood: WOOD, daub: DAUB, stone: STONE },
  ROOF = {
    thatch: [THATCH, 0],
    shingle: [WOOD, 0.3],
    turf: [THATCH, -0.9],
    slab: [OLD, 0.4],
    flat: [WOOD, 0.3],
  },
  MOST = 20000;

// Where a corner of the shape lies: s, v across and along the house, how much of the wall's height and of the roof's; and metres outwards.
const shape = () => {
  const P = [],
    E = [],
    F = [],
    quad = (kind, c, out, more) => {
      // kind: 0 wall, 1 roof, 2 window; c: four of [s, v, wall, roof]
      for (const i of [0, 1, 2, 0, 2, 3]) {
        P.push(...c[i].slice(0, 3));
        E.push(...out[i], c[i][3]);
        F.push(kind, i, ...more);
      }
    },
    no = [0, 0];
  const S = [[0, 0], [1, 0], [1, 1], [0, 1]]; // prettier-ignore
  for (let i = 0; i < 4; i++) {
    const [a, b] = [S[i], S[(i + 1) % 4]];
    quad(0, [[...a, -1, 0], [...b, -1, 0], [...b, 1, 0], [...a, 1, 0]], [no, no, no, no], [i, 0]); // prettier-ignore
  }
  // the two ends under the roof, whose ridge goes from the middle of side 3 to the middle of side 1
  for (const [i, s] of [
    [1, 1],
    [3, 0],
  ]) {
    // prettier-ignore
    const [a, b] = s ? [[1, 0], [1, 1]] : [[0, 1], [0, 0]]; // prettier-ignore
    quad(
      0,
      [
        [...a, 1, 0],
        [...b, 1, 0],
        [s, 0.5, 1, 1],
        [s, 0.5, 1, 1],
      ],
      [no, no, no, no],
      [i, 1],
    );
  }
  const o = 0.4;
  quad(1, [[0, 0, 1, 0], [1, 0, 1, 0], [1, 0.5, 1, 1], [0, 0.5, 1, 1]], [[-o, -o], [o, -o], [o, 0], [-o, 0]], [0, 0]); // prettier-ignore
  quad(1, [[1, 1, 1, 0], [0, 1, 1, 0], [0, 0.5, 1, 1], [1, 0.5, 1, 1]], [[o, o], [-o, o], [-o, 0], [o, 0]], [2, 0]); // prettier-ignore
  for (let l = 0; l < 4; l++)
    for (const [i, u] of [[0, 0.27], [0, 0.73], [2, 0.27], [2, 0.73], [1, 0.5], [3, 0.5]]) // prettier-ignore
      quad(2, [[0, 0, 0, 0], [1, 0, 0, 0], [1, 1, 0, 0], [0, 1, 0, 0]], [no, no, no, no], [i + 8 * l, u]); // prettier-ignore
  const g = new THREE.InstancedBufferGeometry(),
    set = (n, d, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(d), k));
  set('position', P, 3);
  set('aE', E, 3);
  set('aF', F, 4);
  return g;
};
const PLACE = /* glsl */ `
attribute vec3 aE;attribute vec4 aF,aOne,aTwo,aAt,aHow,aWhat;
// aOne, aTwo: the corners; aAt: middle, how high the threshold lies; aHow: wall, roof, storeys, how much of it stands; aWhat: what walls and roof are made of
vec2 corner(float s,float v){return mix(mix(aOne.xy,aOne.zw,s),mix(aTwo.zw,aTwo.xy,s),v);}
vec2 c4(float i){return i<.5?aOne.xy:i<1.5?aOne.zw:i<2.5?aTwo.xy:aTwo.zw;}
vec3 lay(out vec3 n,out vec4 f){
  float H=aHow.x*aHow.w,R=aHow.y*aHow.w;f=vec4(0.);
  if(aF.x<.5){float i=mod(aF.z,8.);vec2 a=c4(i),b=c4(mod(i+1.,4.)),d=b-a;float L=max(length(d),.01);n=vec3(d.y,0.,-d.x)/L;vec2 p=corner(position.x,position.y);
    float y=position.z<0.?-1.6:H+aE.z*R;f=vec4(dot(p-a,d/L)-L*.5,y,L*.5,H);return vec3(p.x,y,p.y);}
  if(aF.x<1.5){float two=aF.z;vec2 u=normalize(corner(1.,.5)-corner(0.,.5)),w=normalize(corner(.5,1.)-corner(.5,0.));vec2 p=corner(position.x,position.y)+u*aE.x+w*aE.y;
    vec2 e=corner(.5,two)-corner(.5,.5);float run=max(length(e),.1);float y=H+aE.z*R-(aE.y==0.?0.:.4*R/run)+.05;vec2 o=e/run;n=normalize(vec3(o.x*R,run,o.y*R));
    float L=length(corner(1.,.5)-corner(0.,.5));f=vec4((position.x-.5)*(L+.8),aE.z*length(vec2(R,run)),(L+.8)*.5,length(vec2(R,run)));return vec3(p.x,y,p.y);}
  float i=mod(aF.z,8.),l=floor(aF.z/8.);vec2 a=c4(i),b=c4(mod(i+1.,4.)),d=b-a;float L=length(d);d/=max(L,.01);n=vec3(d.y,0.,-d.x);float h=aHow.x/max(aHow.z,1.);
  if(l>aHow.z-.5||L<2.4||aHow.w<.97)return vec3(0.,-9999.,0.);float w=.42,t=min(.5,h*.2),x=(position.x-.5)*2.*w,y=l*h+h*.56+(position.y-.5)*2.*t;
  vec2 p=a+d*(aF.w*L+x)+n.xz*.05;f=vec4(x,(position.y)*2.*t,w,2.*t);return vec3(p.x,y,p.y);}`;
export class Model {
  constructor(stage, past, homes) {
    Object.assign(this, { stage, past, year: -1, hidden: new Set(), slow: 1.25 });
    const g = (this.g = shape());
    this.at = {};
    for (const n of ['aOne', 'aTwo', 'aAt', 'aHow', 'aWhat']) {
      const a = (this.at[n] = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4));
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
    }
    g.instanceCount = 0;
    this.from = { value: new THREE.Vector3() };
    this.mesh = new THREE.Mesh(
      g,
      stage.mat(
        `${COMMON}\nuniform vec3 uFrom;varying vec3 vP,vN,vL;varying vec4 vF;flat varying vec4 vM;${PLACE}
void main(){vec3 n;vec4 f;vec3 p=lay(n,f);vL=p;vP=p+aAt.xyz+uFrom;vN=n;vF=f;
  vM=aF.x<.5?vec4(aWhat.x,0.,aAt.w,0.):aF.x<1.5?vec4(aWhat.y,aWhat.z,fract(aAt.w*7.),0.):vec4(5.,-1.-.9*aWhat.w,(floor(aAt.w*64.)+.03+.94*fract(aF.z*.137+aF.w))/64.,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
        homeF,
        { ...homes.U, uFrom: this.from },
        { defines: { FOLKS: 16 }, side: THREE.DoubleSide },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    stage.scene.add(this.mesh);
    const s = (this.shade = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: `uniform vec3 uFrom;${PLACE}\nvoid main(){vec3 n;vec4 f;vec3 p=lay(n,f);gl_Position=projectionMatrix*viewMatrix*vec4(p+aAt.xyz+uFrom,1.);if(aF.x>1.5)gl_Position=vec4(0.,0.,2.,1.);}`,
        fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
        uniforms: { uFrom: this.from },
        side: THREE.DoubleSide,
      }),
    ));
    s.frustumCulled = false;
    stage.shade.add(s);
    stage.before.push(() => this.from.value.set(-stage.eye.x, -stage.eye.y, -stage.eye.z));
    // everything about a house that never changes
    this.list = past.houses.map(h => this.#one(h));
  }
  #one(h) {
    // the four corners that say most about its outline
    const { fx, fz, mid } = h,
      tx = -fz,
      tz = fx,
      pick = (a, b) => h.out.reduce((m, p) => ((p[0] * fx + p[1] * fz) * a + (p[0] * tx + p[1] * tz) * b > (m[0] * fx + m[1] * fz) * a + (m[0] * tx + m[1] * tz) * b ? p : m)); // prettier-ignore
    let c = [pick(1, -1), pick(1, 1), pick(-1, 1), pick(-1, -1)].map(p => [p[0] - mid[0], p[1] - mid[1]]);
    // the way round that makes the walls look outwards
    let s = 0;
    c.forEach((p, i) => (s += p[0] * c[(i + 1) % 4][1] - c[(i + 1) % 4][0] * p[1]));
    if (s < 0) c = [c[1], c[0], c[3], c[2]];
    // the ridge goes the longer way
    const long = (i, j) => hypot(c[i][0] - c[j][0], c[i][1] - c[j][1]);
    if (long(0, 1) + long(2, 3) < long(1, 2) + long(3, 0)) c = [c[1], c[2], c[3], c[0]];
    const across = (long(1, 2) + long(3, 0)) / 2,
      low = h.kind === 'shed',
      down = h.state === 'burnt' || h.state === 'ruin',
      wall = storey(h) * (1 + 0.94 * (h.floors - 1 + !!h.up)),
      [roof, course] = ROOF[h.up ? 'shingle' : h.roof];
    const f = max(...h.out.map(p => (p[0] - mid[0]) * fx + (p[1] - mid[1]) * fz)) + 0.6;
    return {
      h,
      c,
      y: this.past.y(mid[0] + fx * f, mid[1] + fz * f),
      wall: down ? min(1.4, wall * 0.5) : wall,
      rise: down ? 0.02 : h.roof === 'flat' && !h.up ? 0.05 : min(4.2, across * (h.hut || low ? 0.36 : h.roof === 'slab' ? 0.42 : 0.52)), // prettier-ignore
      what: [down && h.mat !== 'stone' ? BURNT : h.mat === 'stone' && (h.reused || h.means > 0.72) ? OLD : WALL[h.mat], down ? BURNT : roof, course, h.means], // prettier-ignore
    };
  }
  // Every house of that year. year may lie between two: whatever is new is still going up.
  set(year, force) {
    if (year === this.year && !force) return;
    this.year = year;
    const { aOne, aTwo, aAt, aHow, aWhat } = this.at,
      y = Math.floor(year);
    let n = 0;
    for (const o of this.list) {
      const { h, c } = o;
      if (!alive(h, y) || this.hidden.has(h) || n >= MOST) continue;
      // a new house goes up in a year or two; one that is only changed was there
      const up =
          h.since === h.born && h.state === 'stands'
            ? min(1, 0.25 + (0.75 * (year - h.born)) / this.slow)
            : 1,
        k = n * 4;
      aOne.array.set([c[0][0], c[0][1], c[1][0], c[1][1]], k);
      aTwo.array.set([c[2][0], c[2][1], c[3][0], c[3][1]], k);
      aAt.array.set([h.mid[0], o.y, h.mid[1], h.look], k);
      aHow.array.set(
        [o.wall, o.rise, h.state === 'stands' && h.kind === 'house' ? h.floors + !!h.up : 0, up],
        k,
      );
      aWhat.array.set(o.what, k);
      n++;
    }
    this.g.instanceCount = n;
    for (const a of Object.values(this.at)) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * 4);
      a.needsUpdate = true;
    }
    this.stage.dirty();
  }
}
