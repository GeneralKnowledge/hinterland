// What makes a picture look filmed: a depth of field that follows from the lens, blur from movement, a glow round what is bright, and the
// colours of film. The game draws into a picture of its own, and this develops it. For films and stills, where a frame may take as long as it
// likes; a game that is being played does not load it.
//
//   const lens = new Lens(stage); lens.on(true); then every frame lens.note() before anything moves,
// lens.set({ focus, stop, ... }) and lens.open() before stage.draw(), and lens.develop() after it.
import * as THREE from 'base/vendor/three.module.min.js';

const V = `varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
  // The game hands over finished colours. Light adds up properly only before they are finished, and lamps have to be brighter than paper.
  OPEN = /* glsl */ `
vec3 open3(vec3 c){c=pow(c,vec3(2.2));float m=max(c.r,max(c.g,c.b));return c*(1.+3.5*smoothstep(.72,1.,m)*m);}
vec3 shut3(vec3 c){float m=max(c.r,max(c.g,c.b));c*=m>.62?(.62+.38*(1.-exp(-(m-.62)/.75)))/m:1.;return pow(max(c,0.),vec3(1./2.2));}`,
  DEPTH = /* glsl */ `
uniform sampler2D tZ;uniform vec2 uNF; // near and far
float far(vec2 u){float z=textureLod(tZ,u,0.).x;return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
uniform vec4 uLens; // focus in m, how large a far point is blurred in shares of the picture's height, the most there may be, unused
float coc(float d){return clamp(uLens.y*(d-uLens.x)/d,-uLens.z,uLens.z);}`;

// Which size of blur a lens gives: fov is the height of the view in degrees, on a strip of film 18 mm high.
export const blurOf = (fov, stop, focus) => {
  const F = 0.009 / Math.tan((fov * Math.PI) / 360);
  return (F * F) / (stop * Math.max(0.05, focus - F)) / 0.018 / 2;
};
// How a film is developed. warm: gold in the lights, blue in the shadows; sat: how colourful; hard: contrast; lift: how far black is from black.
export const GRADES = {
  plain: { warm: 0, sat: 1, hard: 0, lift: 0, glow: 0.05, grain: 0.012, edge: 0.12 },
  film: { warm: 0.5, sat: 0.9, hard: 0.45, lift: 0.012, glow: 0.1, grain: 0.022, edge: 0.3 },
  gold: { warm: 1, sat: 0.95, hard: 0.4, lift: 0.016, glow: 0.15, grain: 0.022, edge: 0.32 },
  cold: { warm: -0.6, sat: 0.72, hard: 0.5, lift: 0.014, glow: 0.09, grain: 0.026, edge: 0.34 },
  night: { warm: 0.25, sat: 0.95, hard: 0.25, lift: 0.006, glow: 0.2, grain: 0.028, edge: 0.3 },
};
const MOVERS = 8;
// How many times each point looks round for what is blurred, how far to look, and along a movement.
export const RAYS = { film: [72, 12, 14], live: [22, 6, 6] };

export class Lens {
  constructor(stage, { rays: [many, few, along] = RAYS.film } = {}) {
    this.stage = stage;
    this.now = { focus: 10, stop: 2.8, shutter: 0.5, grade: GRADES.film, bright: 1, fov: null };
    this.movers = []; // [{ id, x, y, z, tall }]: whoever goes their own way, so that they are sharp when the camera goes along with them
    this.was = null;
    this.last = new Map();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.flat = new THREE.Camera();
    const u = v => ({ value: v }),
      U = (this.U = {
        tC: u(null),
        tZ: u(null),
        tB: u(null),
        tG0: u(null),
        tG1: u(null),
        tG2: u(null),
        uNF: u(new THREE.Vector2(0.2, 26000)),
        uLens: u(new THREE.Vector4()),
        uPx: u(new THREE.Vector2()),
        uDir: u(new THREE.Vector2()),
        uBack: u(new THREE.Matrix4()),
        uThen: u(new THREE.Matrix4()),
        uTurn: u(new THREE.Matrix4()),
        uMove: u(0),
        uWho: u(Array.from({ length: MOVERS }, () => new THREE.Vector4(0, -1e6, 0, 0))),
        uWent: u(Array.from({ length: MOVERS }, () => new THREE.Vector3())),
        uGrade: u(new THREE.Vector4()),
        uGrade2: u(new THREE.Vector4()),
        uSeed: u(0),
      }),
      mat = f =>
        new THREE.ShaderMaterial({
          vertexShader: V,
          fragmentShader: f,
          uniforms: U,
          depthTest: false,
          depthWrite: false,
        });
    // Half the size, and with each point how large its blur is: behind the focus above 0, before it below.
    this.half = mat(`${OPEN}${DEPTH}
varying vec2 vU;uniform sampler2D tC;uniform vec2 uPx;
void main(){vec3 c=vec3(0.);float k=1e9;for(int i=0;i<4;i++){vec2 u=vU+(vec2(i&1,i>>1)-.5)*uPx;c+=open3(textureLod(tC,u,0.).rgb);k=min(k,far(u));}
  gl_FragColor=vec4(c*.25,coc(k));}`);
    // Every point gathers from round about whatever is blurred widely enough to reach it.
    this.blur = mat(`varying vec2 vU;uniform sampler2D tB;uniform vec2 uPx;uniform vec4 uLens;
void main(){vec4 m=textureLod(tB,vU,0.);float asp=uPx.x/uPx.y,most=uLens.z,px=uPx.y*2.;
  vec3 c=m.rgb;float w=1.,over=0.;
  float turn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853;
  // how far to look: as far as anything near by reaches
  float R=abs(m.a);for(int i=0;i<${few};i++){float a=float(i)*2.39996+turn,r=sqrt((float(i)+.5)/${few}.)*most;R=max(R,max(0.,-textureLod(tB,vU+vec2(cos(a)*asp,sin(a))*r,0.).a));}
  if(R<px*.5){gl_FragColor=vec4(m.rgb,0.);return;}
  for(int i=0;i<${many};i++){float a=float(i)*2.39996+turn,r=sqrt((float(i)+.5)/${many}.)*R;vec4 s=textureLod(tB,vU+vec2(cos(a)*asp,sin(a))*r,0.);
    float reach=s.a>m.a?min(abs(s.a),max(abs(m.a),0.)+px*.5):abs(s.a); // what lies behind does not spread over what is sharp in front of it
    float k=smoothstep(r-px,r+px*.5,reach);c+=s.rgb*k;w+=k;if(s.a<-px)over+=k;}
  gl_FragColor=vec4(c/w,max(smoothstep(px*.35,px*1.6,abs(m.a)),clamp(over/${many}.*3.,0.,1.)));}`);
    this.hot = mat(`varying vec2 vU;uniform sampler2D tB;uniform vec2 uPx;
void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=textureLod(tB,vU+(vec2(i&1,i>>1)-.5)*uPx*4.,0.).rgb;c*=.25;float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*(.12+.88*smoothstep(.45,1.4,m)),1.);}`);
    this.soft = mat(`varying vec2 vU;uniform sampler2D tC;uniform vec2 uDir;
void main(){vec3 c=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);c+=textureLod(tC,vU+uDir*float(i),0.).rgb*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`);
    this.finish = mat(`${OPEN}${DEPTH}
varying vec2 vU;uniform sampler2D tC,tB,tG0,tG1,tG2;uniform vec2 uPx;uniform mat4 uBack,uThen,uTurn;uniform float uMove,uSeed;
uniform vec4 uWho[${MOVERS}];uniform vec3 uWent[${MOVERS}];uniform vec4 uGrade,uGrade2;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float lum(vec3 c){return dot(c,vec3(.25,.65,.1));}
// steps in slanting edges are smoothed over
vec3 plain(vec2 u){vec3 m=textureLod(tC,u,0.).rgb;float a=lum(textureLod(tC,u+vec2(-.5,-.5)*uPx,0.).rgb),b=lum(textureLod(tC,u+vec2(.5,-.5)*uPx,0.).rgb),c=lum(textureLod(tC,u+vec2(-.5,.5)*uPx,0.).rgb),d=lum(textureLod(tC,u+vec2(.5,.5)*uPx,0.).rgb);
  float lo=min(min(a,b),min(c,d)),hi=max(max(a,b),max(c,d));if(hi-lo<max(.04,hi*.1))return open3(m);
  vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));g=clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.008)),-6.,6.)*uPx;
  return open3(.5*(textureLod(tC,u+g*-.1667,0.).rgb+textureLod(tC,u+g*.1667,0.).rgb));}
// the same without the smoothing, where movement smooths it anyway
vec3 quick(vec2 u){vec4 s=textureLod(tB,u,0.);return s.a>.99?s.rgb:mix(open3(textureLod(tC,u,0.).rgb),s.rgb,s.a<.004?0.:s.a);}
vec3 seen(vec2 u){vec4 s=textureLod(tB,u,0.);return s.a<.004?plain(u):mix(plain(u),s.rgb,s.a);}
void main(){
  float d=far(vU);vec3 c;vec2 v=vec2(0.);
  if(uMove>0.){vec4 q=uBack*vec4(vU*2.-1.,.5,1.);vec3 p=q.xyz/q.w;p*=d/max(-p.z,1e-4);p=mat3(uTurn)*p;
    vec3 went=vec3(0.);for(int i=0;i<${MOVERS};i++){vec3 e=p-uWho[i].xyz;vec2 g=uWent[i].xz;float n=length(g);g=n>.002?g/n:vec2(1.,0.);float along=dot(e.xz,g),off=abs(e.x*g.y-e.z*g.x);if(uWho[i].w>0.&&along>-1.3&&along<.75&&off<(n>.002?.34:.9)&&e.y>-.1&&e.y<uWho[i].w+.4)went=uWent[i];}
    vec4 t=uThen*vec4(p-went,1.);if(t.w>.01){v=(vU-(t.xy/t.w*.5+.5))*uMove;float l=length(v*vec2(uPx.y/uPx.x,1.));v*=min(1.,.045/max(l,1e-6));if(l<uPx.y*.6)v=vec2(0.);}}
  if(v==vec2(0.))c=seen(vU);
  else{float j=h12(gl_FragCoord.xy+uSeed);c=vec3(0.);for(int i=0;i<${along};i++)c+=quick(clamp(vU+v*((float(i)+j)/${along}.-.5),.001,.999));c/=${along}.;}
  vec3 g=textureLod(tG0,vU,0.).rgb*.45+textureLod(tG1,vU,0.).rgb*.33+textureLod(tG2,vU,0.).rgb*vec3(.27,.21,.17);
  c+=g*uGrade2.x;
  vec2 e=(vU-.5)*vec2(uPx.y/uPx.x,1.);c*=1.-uGrade2.z*smoothstep(.25,1.35,length(e));
  c*=uGrade2.w;c=shut3(c);
  float l=lum(c);c=mix(vec3(l),c,uGrade.y);
  vec3 s=c*c*(3.-2.*c);c=mix(c,s,uGrade.z);
  l=lum(c);float w=uGrade.x;c*=mix(vec3(1.),mix(vec3(.90,1.,1.10),vec3(1.06,1.,.90),smoothstep(.12,.72,l)),w);
  c=c*(1.-uGrade.w)+uGrade.w*vec3(.9,1.,1.15);
  float n=h12(gl_FragCoord.xy*.5+uSeed)+h12(gl_FragCoord.yx*.5+uSeed*1.7)-1.;c+=n*uGrade2.y*(1.-.6*l);
  gl_FragColor=vec4(c,1.);}`);
  }
  on(yes) {
    const { stage } = this;
    this.active = yes;
    if (!yes) {
      stage.target = null;
      for (const t of this.all ?? []) t.dispose();
      this.all = null;
    }
  }
  // focus: in metres. stop: the f-number, lower is softer. shutter: which share of the time between two pictures it is open. grade: one of GRADES or one's own.
  // fov: the lens the shot was meant for, where the picture shows more than that (a telephone held upright); null, and it is the camera's own.
  set(o) {
    Object.assign(this.now, o);
    if (typeof this.now.grade === 'string') this.now.grade = GRADES[this.now.grade];
  }
  // Somewhere else altogether: nothing has moved from there to here.
  cut() {
    this.was = null;
    this.last.clear();
  }
  // Once a step, before anything moves: what the next picture is blurred against.
  note() {
    const { cam, eye } = this.stage,
      turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(eye.pitch, eye.yaw, eye.roll, 'YXZ'));
    this.was = {
      vp: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, turn.invert()),
      eye: { x: eye.x, y: eye.y, z: eye.z },
    };
    this.last = new Map(this.movers.map(m => [m.id, { x: m.x, y: m.y, z: m.z }]));
  }
  // Before the game draws.
  open() {
    const { stage } = this,
      r = stage.renderer;
    stage.fit();
    const s = r.getDrawingBufferSize(new THREE.Vector2());
    if (this.all && this.w === s.x && this.h === s.y) return;
    for (const t of this.all ?? []) t.dispose();
    this.w = s.x;
    this.h = s.y;
    const make = (k, type = THREE.HalfFloatType) =>
      new THREE.WebGLRenderTarget(Math.ceil(s.x / k), Math.ceil(s.y / k), {
        type,
        depthBuffer: k === 1,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });
    this.pic = make(1, THREE.UnsignedByteType); // water copies from it, which wants the ordinary kind
    this.pic.depthTexture = new THREE.DepthTexture(s.x, s.y, THREE.FloatType);
    this.pic.depthTexture.minFilter = this.pic.depthTexture.magFilter = THREE.NearestFilter;
    this.small = make(2);
    this.bokeh = make(2);
    this.glow = [4, 12, 32].map(k => [make(k), make(k)]);
    this.all = [this.pic, this.small, this.bokeh, ...this.glow.flat()];
    stage.target = this.pic;
  }
  #pass(mat, to) {
    const r = this.stage.renderer;
    this.quad.material = mat;
    r.setRenderTarget(to);
    r.render(this.quad, this.flat);
  }
  // After the game has drawn.
  develop() {
    const { stage, U, now, w, h } = this,
      { cam, eye, renderer: r } = stage,
      g = now.grade,
      tan = f => Math.tan((f * Math.PI) / 360),
      fov = now.fov ?? cam.fov;
    U.tC.value = this.pic.texture;
    U.tZ.value = this.pic.depthTexture;
    U.uNF.value.set(cam.near, cam.far);
    U.uPx.value.set(1 / w, 1 / h);
    U.uLens.value.set(now.focus, (blurOf(fov, now.stop, now.focus) * tan(fov)) / tan(cam.fov), 0.032, 0);
    U.uSeed.value = (U.uSeed.value * 1.37 + 17.13) % 911;
    // where everything stood at the last note()
    const { was } = this;
    U.uBack.value.copy(cam.projectionMatrixInverse);
    U.uTurn.value.copy(cam.matrixWorld);
    U.uMove.value = was ? now.shutter : 0;
    if (was)
      U.uThen.value
        .copy(was.vp)
        .multiply(
          new THREE.Matrix4().makeTranslation(eye.x - was.eye.x, eye.y - was.eye.y, eye.z - was.eye.z),
        );
    const near = [...this.movers]
      .sort((a, b) => Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z))
      .slice(0, MOVERS);
    for (let i = 0; i < MOVERS; i++) {
      const m = near[i],
        l = m && this.last.get(m.id);
      if (!l) U.uWho.value[i].set(0, -1e6, 0, 0);
      else {
        U.uWho.value[i].set(m.x - eye.x, m.y - eye.y, m.z - eye.z, m.tall ?? 1.8);
        U.uWent.value[i].set(m.x - l.x, m.y - l.y, m.z - l.z);
      }
    }
    this.#pass(this.half, this.small);
    U.tB.value = this.small.texture;
    this.#pass(this.blur, this.bokeh);
    this.#pass(this.hot, this.glow[0][0]);
    this.glow.forEach(([a, b], i) => {
      if (i) {
        U.tC.value = this.glow[i - 1][0].texture;
        U.uDir.value.set(0.4 / a.width, 0);
        this.#pass(this.soft, a);
      }
      for (const [from, to, x, y] of [
        [a, b, 1, 0],
        [b, a, 0, 1],
      ]) {
        U.tC.value = from.texture;
        U.uDir.value.set(x / a.width, y / a.height);
        this.#pass(this.soft, to);
      }
      U['tG' + i].value = a.texture;
    });
    U.tC.value = this.pic.texture;
    U.tB.value = this.bokeh.texture;
    U.uGrade.value.set(g.warm, g.sat, g.hard, g.lift);
    U.uGrade2.value.set(g.glow, g.grain, g.edge, now.bright);
    this.#pass(this.finish, null);
    r.setRenderTarget(null);
  }
}
