// What stands before the eye, drawn by hand: the picture of the game and how far away everything in it is go in, ink on paper comes out. It works on what is
// really there, so whoever sits there is who they are and the bridge has as many posts as it has. Quick enough to look through while one walks about.
//   const e = new Drawn(stage); e.open(); stage.draw(...); e.show({ hand })          before and after the game draws: the whole screen is the sheet
//   e.open(); stage.draw(...); const p = e.take({ a: 0.66 })      what is there, as a plate; e.sheet(p, { hand }) draws it on a canvas, by as many hands as one likes
//   take({ over })         with a face from a picture: see likeness.js
//   hand: { k: a number of its own, press, shake, hatch, wash, bare }          whose hand it is, see HAND; everything may be left out
// In order: `look` puts down, for each point, how light it is, how near, and how much changes there; `soft` does that with the eyes half shut; `plate` finds the lines; `ink` draws. A
// line is where the distance bends (1 / distance is flat over anything flat, so a wall has none and its corners do), and, more lightly, where the colour does.
// Where everything changes at once, in leaves and in grass, only what stands out from the rest of it is drawn, and the rest is left to the hatching.
import * as THREE from './vendor/three.module.min.js';

const V = `varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
  NOISE = /* glsl */ `
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`,
  // press: how dark the ink; shake: how far a line strays; hatch: how much shade; wash: thin brown under it; bare: how much of the sheet is left empty round about
  HAND = { k: 1, press: 1, shake: 1, hatch: 1, wash: 0.5, bare: 1 };

export class Drawn {
  constructor(stage) {
    this.stage = stage;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.flat = new THREE.Camera();
    const u = value => ({ value }),
      U = (this.U = {
        tC: u(null),
        tZ: u(null),
        tL: u(null),
        tS: u(null),
        uNF: u(new THREE.Vector2()),
        uPx: u(new THREE.Vector2()), // one point of what goes in
        uDir: u(new THREE.Vector2()),
        uCut: u(new THREE.Vector4(0, 0, 1, 1)), // which part of the picture: from x, y, how wide, how high
        uTone: u(new THREE.Vector2(0, 1)), // darkest and lightest
        uA: u(0.66), // how high the sheet is, for 1 across
        uBend: u(new THREE.Vector4()), // tan of half the view, across and up; how far the eye looks down, sin and cos
        uHand: u(new THREE.Vector4()), // press, shake, close, hatch
        uHand2: u(new THREE.Vector4()), // wash, bare, k, how wide the sheet is in points
        uKeep: u(new THREE.Vector2()), // only what is nearer than x and further than y; 0 for everything
        tP: u(null),
        uClose: u(1),
      }),
      mat = f => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: `precision highp float;varying vec2 vU;${f}`, uniforms: U, depthTest: false, depthWrite: false }); // prettier-ignore
    this.look = mat(/* glsl */ `uniform sampler2D tC,tZ;uniform vec2 uNF,uPx,uTone;
float near(vec2 u){float z=textureLod(tZ,u,0.).x;return (uNF.y-z*(uNF.y-uNF.x))/(uNF.x*uNF.y);} // 1 / distance
void main(){
  // over four points each way: what is far off comes and goes in single ones
  vec3 c=vec3(0.);for(int i=0;i<4;i++)for(int j=0;j<4;j++)c+=textureLod(tC,vU+(vec2(float(i),float(j))-1.5)*uPx,0.).rgb;c*=.0625;
  float t=clamp((dot(c,vec3(.3,.59,.11))-uTone.x)/(uTone.y-uTone.x),0.,1.),w=near(vU),
    a=near(vU+vec2(uPx.x*2.,0.)),b=near(vU-vec2(uPx.x*2.,0.)),d=near(vU+vec2(0.,uPx.y*2.)),e=near(vU-vec2(0.,uPx.y*2.)),
    bend=max(abs(a+b-2.*w),abs(d+e-2.*w))/max(w,max(max(a,b),max(d,e)));
  gl_FragColor=vec4(t,(c.r-c.b)*.5+.5,smoothstep(.02,.3,bend),1.);}`);
    this.soft = mat(/* glsl */ `uniform sampler2D tL;uniform vec2 uDir;
void main(){vec4 c=vec4(0.);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/13.);c+=textureLod(tL,vU+uDir*float(i),0.)*k;w+=k;}gl_FragColor=c/w;}`);
    // The plate: everything a hand needs to know, and nothing of how it draws. Red: how light; green: how much of a line runs there; blue: how far away, 0 at the
    // lens and 1 for the sky; alpha: 1 where it is ground. A plate can be kept, and drawn by many hands.
    this.plate =
      mat(/* glsl */ `uniform sampler2D tZ,tL,tS;uniform vec2 uNF,uPx,uKeep;uniform vec4 uCut,uBend;uniform float uA,uClose;
float near(vec2 u){float z=textureLod(tZ,u,0.).x;return (uNF.y-z*(uNF.y-uNF.x))/(uNF.x*uNF.y);}
vec2 lines(vec2 u,float r){
  vec2 x=vec2(r*uCut.z,0.),y=vec2(0.,r*uCut.w/uA);
  float w=near(u),a=near(u+x),b=near(u-x),c=near(u+y),d=near(u-y),e=near(u+x+y),f=near(u-x-y),g=near(u+x-y),h=near(u-x+y),
    top=max(max(max(a,b),max(c,d)),w),
    bend=max(max(abs(a+b-2.*w),abs(c+d-2.*w)),.8*max(abs(e+f-2.*w),abs(g+h-2.*w)))/top;
  vec4 s=textureLod(tS,u,0.);
  float full=1.-smoothstep(.40,.62,s.b),v=smoothstep(.035+.34*s.b,.10+.62*s.b,bend)*full; // full: where there is nothing but edges, one draws none
  vec3 A=textureLod(tL,u+x*1.3,0.).rgb,B=textureLod(tL,u-x*1.3,0.).rgb,C=textureLod(tL,u+y*1.3,0.).rgb,D=textureLod(tL,u-y*1.3,0.).rgb;
  float t=max(length(vec2(A.x-B.x,C.x-D.x)),1.5*length(vec2(A.y-B.y,C.y-D.y)))*uClose/(.30+.70*s.x); // in the shade the eye makes out as much, of less
  t=smoothstep(.22+.6*s.b,.52+.8*s.b,t)*full;
  return vec2(max(v,.7*t),top);
}
void main(){
  vec2 u=uCut.xy+vU*uCut.zw;vec2 l=vec2(0.);
  // a line is smoother than the picture it was seen in
  for(int i=0;i<4;i++)l+=lines(u+(vec2(float(i&1),float(i>>1))-.5)*.0011*vec2(uCut.z,uCut.w/uA),.00125);
  l*=.25;
  float w=near(u),dist=1./w,sky=smoothstep(.6,.9,dist/uNF.y*4.),far=clamp(log2(1.+dist)/14.7,0.,1.);
  // how what stands there lies: along the ground 1 / distance grows as evenly downwards as the ground is far below the eye
  vec2 q=(u*2.-1.)*uBend.xy;float down=q.y*uBend.w+uBend.z,wy=(near(u+vec2(0.,uPx.y*3.))-near(u-vec2(0.,uPx.y*3.)))/(uPx.y*6.),
    need=w*2.*uBend.y*uBend.w/min(down,-1e-3),flat_=down<-.004?smoothstep(.55,.2,abs(wy-need)/abs(need)):0.;
  float on=1.,line=smoothstep(.10,.70,l.x);
  if(uKeep.x>0.){on=smoothstep(uKeep.x*1.03,uKeep.x,dist);line*=smoothstep(uKeep.x*1.03,uKeep.x,1./l.y);}
  vec4 S=textureLod(tS,u,0.);float tone=mix(textureLod(tL,u,0.).x,S.x,mix(.6,1.,smoothstep(.22,.5,S.b)));
  gl_FragColor=vec4(mix(1.,tone,on),line,on<.5?1.:max(sky,far*.96),flat_*on);}`);
    // One hand puts it on paper.
    this.ink = mat(/* glsl */ `uniform sampler2D tP;uniform vec4 uHand,uHand2;uniform float uA;${NOISE}
vec4 at(vec2 p){return textureLod(tP,vec2(p.x,1.-p.y/uA),0.);}
float K;
// Strokes side by side, one way; they begin and end where a hand would lift. dark: 0 to 1
float strokes(vec2 p,float way,float gap,float dark,float n){
  vec2 c=vec2(cos(way),sin(way));float s=dot(p,c),v=dot(p,vec2(-c.y,c.x));
  v+=gap*.55*(n1(vec2(s*9.,v*4.+n))-.5)+gap*.35*(n1(vec2(s*31.,floor(v/gap)*3.7+n))-.5);
  float i=floor(v/gap),f=abs(fract(v/gap)-.5)*gap,run=s*(5.+3.*h1(vec2(i,n)))+7.*h1(vec2(i,n+3.)),
    lift=smoothstep(.0,.10,fract(run))*smoothstep(1.,.86,fract(run)),there=step(h1(vec2(i,floor(run)+n)),.35+dark*1.1),
    thick=(.00042+.00062*dark)*(.55+.45*lift);
  return there*lift*smoothstep(thick+K,thick-K*.4,f)*(.55+.45*dark);
}
void main(){
  vec2 p=vec2(vU.x,(1.-vU.y)*uA);float k=uHand2.z,press=uHand.x,shake=uHand.y;K=.75/uHand2.w;
  float grain=n1(p*vec2(420.,390.)+k)*.5+n1(p*vec2(130.,900.))*.3+n1(p*31.)*.6;
  vec3 paper=vec3(.937,.886,.765)*(1.-.045*(grain-.7))-.03*smoothstep(.55,.95,n1(p*5.+k));
  // the drawing stops before the sheet does, and not all round at once
  vec2 e=min(p,vec2(1.,uA)-p);float rag=.5*n1(p*7.+k*3.)+.5*n1(p*vec2(40.,18.)+k),
    edge=min(e.x,e.y)+.09*(rag-.62)*uHand2.y,all=smoothstep(.0,.035,edge-.018*uHand2.y),
    mid=1.-smoothstep(.12,.72,length((p-vec2(.5,uA*.5))*vec2(1.,1.15))); // one looks harder in the middle
  // twice, and never quite in the same place
  vec2 w1=vec2(n1(p*11.+k),n1(p*11.+k+40.))-.5,w2=vec2(n1(p*46.+k+9.),n1(p*46.+k+70.))-.5,w3=vec2(n1(p*7.+k+90.),n1(p*7.+k+130.))-.5;
  vec4 A=at(p+shake*(.0042*w1+.0016*w2)),B=at(p+shake*(.0095*w3+.0022*w2.yx+.0012)),C=at(p+shake*.004*w1);
  float far1=smoothstep(.25,.65,A.z),thin=mix(1.,.5,far1),
    ink=A.y*thin*(.72+.5*n1(p*23.+k))*(.72+.28*mid),
    again=B.y*.42*thin*smoothstep(.34,.62,n1(p*4.+k+17.));
  ink=max(ink,again);
  float sky=smoothstep(.965,.99,C.z),haze=mix(1.,.45,smoothstep(.40,.72,C.z)),
    d=(1.-C.x+.16*(rag-.5))*haze*(1.-sky)*uHand.w*mix(1.,.80-.22*smoothstep(uA*.62,uA*.95,p.y),C.w),way=mix(-.86,-.08,step(.5,C.w)),h=0.;
  h=max(h,strokes(p,way,.0068,smoothstep(.40,.95,d),k)*smoothstep(.40,.52,d));
  h=max(h,strokes(p,way+.30,.0060,smoothstep(.58,1.,d),k+5.)*smoothstep(.58,.68,d));
  h=max(h,strokes(p,way-.75,.0062,smoothstep(.74,1.,d),k+11.)*smoothstep(.74,.82,d));
  // a cloud or two, in long light strokes
  h=max(h,sky*strokes(p,-.10,.0085,.12,k+21.)*smoothstep(.40,.60,1.-C.x)*.6);
  h*=.80*mix(.75,1.,mid);
  float brown=uHand2.x*(.10*smoothstep(.36,.42,d+.05*(rag-.5))+.13*smoothstep(.62,.67,d+.05*(rag-.5)))*all;
  vec3 c=mix(paper,vec3(.45,.32,.19),brown);
  float blot=clamp(max(ink,h)*press*all*(.90+.2*grain),0.,1.);
  gl_FragColor=vec4(mix(c,vec3(.165,.115,.075),blot*.93),1.);}`);
  }
  // Before the game draws.
  open() {
    const { stage } = this,
      r = stage.renderer;
    stage.fit();
    const s = r.getDrawingBufferSize(new THREE.Vector2());
    if (!this.all || this.w !== s.x || this.h !== s.y) {
      this.close();
      this.w = s.x;
      this.h = s.y;
      const make = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.ceil(w), Math.ceil(h), { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }), // prettier-ignore
        k = Math.max(1, Math.min(s.x, s.y) / 700); // a hand sees no more than that, however sharp the screen is
      this.pic = make(s.x, s.y, { depthBuffer: true });
      this.pic.depthTexture = new THREE.DepthTexture(s.x, s.y, THREE.FloatType);
      this.pic.depthTexture.minFilter = this.pic.depthTexture.magFilter = THREE.NearestFilter;
      this.seen = make(s.x / k, s.y / k);
      this.half = [0, 1].map(() => make(s.x / k / 3, s.y / k / 3));
      this.tiny = make(32, 32);
      this.all = [this.pic, this.seen, ...this.half, this.tiny];
    }
    stage.target = this.pic;
  }
  close() {
    for (const t of this.all ?? []) (t.depthTexture?.dispose(), t.dispose());
    this.all = null;
    if (this.stage.target === this.pic) this.stage.target = null;
    this.made?.dispose();
    this.pic = this.made = null;
  }
  #pass(mat, to) {
    const r = this.stage.renderer;
    this.quad.material = mat;
    r.setRenderTarget(to);
    r.render(this.quad, this.flat);
  }
  // How dark and how light it is altogether, as an eye gets used to it. at once: for a picture by itself.
  #tone(once) {
    const { U } = this,
      r = this.stage.renderer,
      n = 32,
      px = (this.px ??= new Uint8Array(n * n * 4));
    if (!once && (this.wait = (this.wait ?? 0) - 1) > 0) return;
    this.wait = 12;
    U.uTone.value.set(0, 1);
    this.#pass(this.look, this.tiny);
    r.readRenderTargetPixels(this.tiny, 0, 0, n, n, px);
    const l = Array.from({ length: n * n }, (_, i) => px[i * 4] / 255).sort((a, b) => a - b),
      lo = l[(n * n * 0.03) | 0],
      hi = Math.max(lo + 0.14, l[(n * n * 0.93) | 0]),
      t = (this.lohi ??= [lo, hi]),
      k = once ? 1 : 0.35;
    t[0] += (lo - t[0]) * k;
    t[1] += (hi - t[1]) * k;
  }
  // From what the game has drawn to a plate. cut: [x, y, wide, high] of the picture, 0 to 1 from below. far: nothing beyond that; close: how much of the small things.
  #etch(cut, wide, high, { once, far = 0, close = 1 } = {}) {
    const { stage, U, w, h } = this,
      { cam, eye } = stage,
      t = Math.tan((cam.fov * Math.PI) / 360);
    if (this.made?.width !== wide || this.made.height !== high) {
      this.made?.dispose();
      this.made = new THREE.WebGLRenderTarget(wide, high, { depthBuffer: false });
    }
    U.tC.value = this.pic.texture;
    U.tZ.value = this.pic.depthTexture;
    U.uNF.value.set(cam.near, cam.far);
    U.uPx.value.set(1 / w, 1 / h);
    this.#tone(once);
    U.uTone.value.set(...this.lohi);
    this.#pass(this.look, this.seen);
    U.tL.value = this.seen.texture;
    U.uDir.value.set(1.1 / this.half[0].width, 0);
    this.#pass(this.soft, this.half[0]);
    U.tL.value = this.half[0].texture;
    U.uDir.value.set(0, 1.1 / this.half[0].height);
    this.#pass(this.soft, this.half[1]);
    U.tL.value = this.seen.texture;
    U.tS.value = this.half[1].texture;
    U.uCut.value.set(...cut);
    U.uA.value = high / wide;
    U.uBend.value.set(t * cam.aspect, t, Math.sin(eye.pitch), Math.cos(eye.pitch));
    U.uKeep.value.set(far, 0);
    U.uClose.value = close;
    this.#pass(this.plate, this.made);
    return this.made;
  }
  #hand(hand, texture, wide, high) {
    const { U } = this,
      o = { ...HAND, ...hand };
    U.tP.value = texture;
    U.uA.value = high / wide;
    U.uHand.value.set(o.press, o.shake, 0, o.hatch);
    U.uHand2.value.set(o.wash, o.bare, o.k % 97, wide);
  }
  // On to the screen.
  show({ hand } = {}) {
    const { stage, w, h } = this,
      k = Math.min(1, 1100 / Math.max(w, h)),
      t = this.#etch([0, 0, 1, 1], Math.round(w * k), Math.round(h * k));
    this.#hand(hand, t.texture, w, h);
    this.#pass(this.ink, null);
    stage.renderer.setRenderTarget(null);
    stage.target = null;
  }
  // What is before the eye, as a plate: { px: RGBA from below, wide, high }. mid: which part of the picture is its middle; tall: how much of its height is used at most.
  take({ wide = 960, a = 0.66, mid = [0.5, 0.5], tall = 1, far, close, over } = {}) {
    const { stage, w, h } = this,
      r = stage.renderer,
      high = Math.round(wide * a),
      cw = Math.min(1, (h * tall) / a / w),
      ch = (cw * w * a) / h,
      cut = [Math.min(1 - cw, Math.max(0, mid[0] - cw / 2)), Math.min(1 - ch, Math.max(0, mid[1] - ch / 2)), cw, ch], // prettier-ignore
      t = this.#etch(cut, wide, high, { once: true, far, close }),
      px = new Uint8Array(wide * high * 4);
    r.readRenderTargetPixels(t, 0, 0, wide, high, px);
    if (over) this.#over(over, { px, wide, high }, cut);
    r.setRenderTarget(null);
    stage.target = null;
    return { px, wide, high };
  }
  // What a mesh of likeness.js knows better than the picture: how light, how much ink, and how far it counts.
  #over(mesh, { px, wide, high }, [x, y, cw, ch]) {
    const { stage, w, h } = this,
      { cam, renderer: r } = stage,
      to = new THREE.WebGLRenderTarget(w, h),
      got = new Uint8Array(w * h * 4),
      { uniforms: M } = mesh.material,
      was = r.getClearColor(new THREE.Color()),
      clear = r.getClearAlpha();
    M.tZ.value = this.pic.depthTexture;
    M.uNF.value.set(cam.near, cam.far);
    M.uSize.value.set(w, h);
    r.setRenderTarget(to);
    r.setClearColor(0, 0);
    r.clear();
    r.render(mesh, cam);
    r.readRenderTargetPixels(to, 0, 0, w, h, got);
    r.setClearColor(was, clear);
    to.dispose();
    for (let j = 0; j < high; j++)
      for (let i = 0; i < wide; i++) {
        const X = Math.min(w - 1.001, Math.max(0, (x + ((i + 0.5) / wide) * cw) * w - 0.5)),
          Y = Math.min(h - 1.001, Math.max(0, (y + ((j + 0.5) / high) * ch) * h - 0.5)),
          [a, b] = [Math.floor(X), Math.floor(Y)],
          at = n => {
            const v = (a, b) => got[(b * w + a) * 4 + n] * (n === 2 ? 1 : got[(b * w + a) * 4 + 2] / 255);
            return (v(a, b) * (a + 1 - X) + v(a + 1, b) * (X - a)) * (b + 1 - Y) + (v(a, b + 1) * (a + 1 - X) + v(a + 1, b + 1) * (X - a)) * (Y - b); // prettier-ignore
          },
          on = at(2) / 255,
          k = (j * wide + i) * 4;
        if (on < 0.01) continue;
        px[k] = Math.min(
          255,
          px[k] * (1 - on) + on * px[k] * Math.min(1.15, 0.05 + (1.9 * at(0)) / 255 / on),
        );
        px[k + 1] = px[k + 1] * (1 - on) + at(1);
      }
  }
  // A plate as somebody draws it: a canvas so many points wide.
  sheet(plate, { wide = 1200, hand } = {}) {
    const r = this.stage.renderer,
      high = Math.round((wide * plate.high) / plate.wide),
      to = new THREE.WebGLRenderTarget(wide, high, { depthBuffer: false }),
      from = new THREE.DataTexture(plate.px, plate.wide, plate.high),
      px = new Uint8Array(wide * high * 4),
      c = Object.assign(document.createElement('canvas'), { width: wide, height: high }),
      q = c.getContext('2d'),
      im = q.createImageData(wide, high),
      was = r.getRenderTarget();
    from.minFilter = from.magFilter = THREE.LinearFilter;
    from.needsUpdate = true;
    this.#hand(hand, from, wide, high);
    this.#pass(this.ink, to);
    r.readRenderTargetPixels(to, 0, 0, wide, high, px);
    r.setRenderTarget(was);
    to.dispose();
    from.dispose();
    for (let y = 0; y < high; y++) im.data.set(px.subarray((high - 1 - y) * wide * 4, (high - y) * wide * 4), y * wide * 4); // prettier-ignore
    q.putImageData(im, 0, 0);
    return c;
  }
}
