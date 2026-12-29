// The island as one sees it: its relief under a picture of the land, and over that whose ground it is and the roads. Units are kilometres.
import * as THREE from 'base/vendor/three.module.min.js';
const TALL = 2.1; // heights are drawn larger than they are, or mountains would look like ripples from up here

export class Island {
  constructor(isle, picture) {
    const { n, h, size, N } = isle,
      W = (this.wide = (n * size) / 1000);
    this.isle = isle;
    this.group = new THREE.Group();
    const at = new Float32Array(N * 3),
      uv = new Float32Array(N * 2),
      ix = new Uint32Array((n - 1) * (n - 1) * 6);
    for (let i = 0; i < N; i++) {
      const x = ((i % n) + 0.5) / n,
        z = (((i / n) | 0) + 0.5) / n;
      at.set([(x - 0.5) * W, this.high(i), (z - 0.5) * W], i * 3);
      uv.set([x, 1 - z], i * 2);
    }
    for (let j = 0, k = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        // the fold goes along the slope, so that ridges are not torn into teeth
        const f = Math.abs(h[a] - h[a + n + 1]) < Math.abs(h[a + 1] - h[a + n]);
        ix.set(f ? [a, a + n, a + n + 1, a, a + n + 1, a + 1] : [a, a + n, a + 1, a + 1, a + n, a + n + 1], k);
        k += 6;
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    const map = new THREE.Texture(picture);
    map.anisotropy = 8;
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.needsUpdate = true;
    this.paint = new Uint8Array(N * 4);
    this.tint = new THREE.DataTexture(this.paint, n, n);
    this.tint.magFilter = this.tint.minFilter = THREE.LinearFilter;
    this.sheet = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 });
    this.roads = new THREE.CanvasTexture(this.sheet);
    this.roads.anisotropy = 4;
    this.time = { value: 0 };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { map: { value: map }, tint: { value: this.tint }, roads: { value: this.roads }, time: this.time, n: { value: n } },
        vertexShader: `varying vec2 u; varying float y; varying float far;
          void main() { u = uv; y = position.y; vec4 p = modelViewMatrix * vec4(position, 1.); far = -p.z; gl_Position = projectionMatrix * p; }`,
        fragmentShader: `uniform sampler2D map, tint, roads; uniform float time, n; varying vec2 u; varying float y; varying float far;
          float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          float w(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
          void main() {
            vec3 c = texture2D(map, u).rgb;
            if (y <= .0005) { // light that moves on the sea
              float s = w(u * 420. + time * .35) * w(u * 310. - time * .28);
              c += .1 * smoothstep(.5, .9, s) * smoothstep(4., 30., far);
            }
            vec2 q = vec2(u.x, 1. - u.y), j = (vec2(w(q * n * .9), w(q * n * .9 + 40.)) - .5) * 1.7 / n;
            vec4 t = texture2D(tint, q + j);
            float l = dot(c, vec3(.3, .55, .15));
            c = mix(c, c * .58 + t.rgb * (.24 + .7 * l) + .05, smoothstep(0., .4, t.a) * .8);
            c = mix(c, t.rgb * (.55 + .8 * l), smoothstep(.5, .9, t.a) * .85);
            vec4 r = texture2D(roads, u);
            c = mix(c, vec3(.95, .87, .68), r.a * .85);
            gl_FragColor = vec4(c, 1.);
          }`,
      }),
    );
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(W * 14, W * 14), new THREE.MeshBasicMaterial({ color: 0x26617f }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.06;
    this.group.add(this.mesh, sea);
  }
  high(i) {
    return this.isle.cover[i] === 0 ? 0 : (Math.max(1, this.isle.h[i]) / 4000) * TALL;
  }
  spot(i) {
    const { n } = this.isle,
      W = this.wide;
    return [(((i % n) + 0.5) / n - 0.5) * W, (((i / n) | 0) + 0.5) / n * W - W / 2]; // prettier-ignore
  }
  cell(x, z) {
    const { n } = this.isle,
      a = Math.floor((x / this.wide + 0.5) * n),
      b = Math.floor((z / this.wide + 0.5) * n);
    return a < 0 || b < 0 || a >= n || b >= n ? -1 : b * n + a;
  }
  // Height between the squares, so that houses stand on the ground that is drawn.
  floor(x, z) {
    const { n } = this.isle,
      u = Math.max(0, Math.min(n - 1.001, (x / this.wide + 0.5) * n - 0.5)),
      v = Math.max(0, Math.min(n - 1.001, (z / this.wide + 0.5) * n - 0.5)),
      i = Math.floor(v) * n + Math.floor(u),
      a = u % 1,
      b = v % 1;
    return (this.high(i) * (1 - a) + this.high(i + 1) * a) * (1 - b) + (this.high(i + n) * (1 - a) + this.high(i + n + 1) * a) * b;
  }
  // region: which place a square belongs to; of(place): the number of its colour, 0 for none; colours: [r, g, b] by number.
  colour(region, of, colours) {
    const { n, N, dry } = this.isle,
      P = this.paint,
      m = (this.whose ??= new Int32Array(N));
    for (let i = 0; i < N; i++) m[i] = region[i] ? of[region[i]] : 0;
    for (let i = 0; i < N; i++) {
      const k = m[i],
        o = i * 4;
      if (!k) {
        // the colour next door, unseen, so that edges do not turn dark
        const q = m[i + 1] || m[i - 1] || m[i + n] || m[i - n];
        if (q) P.set(colours[q], o);
        P[o + 3] = 0;
        continue;
      }
      const c = colours[k];
      P[o] = c[0];
      P[o + 1] = c[1];
      P[o + 2] = c[2];
      // a border is where somebody else's ground begins, not where the sea does
      const else_ = j => dry[j] && m[j] !== k,
        edge = else_(i + 1) || else_(i - 1) || else_(i + n) || else_(i - n),
        next = !edge && (else_(i + 2) || else_(i - 2) || else_(i + 2 * n) || else_(i - 2 * n));
      P[o + 3] = edge ? 245 : next ? 170 : 105;
    }
    this.tint.needsUpdate = true;
  }
  ways(links, road) {
    const c = this.sheet.getContext('2d'),
      k = 1024 / this.isle.n,
      { n, cover } = this.isle;
    c.clearRect(0, 0, 1024, 1024);
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = '#fff';
    for (const lvl of [1, 2, 3]) {
      c.lineWidth = [0, 0.8, 1.5, 2.5][lvl];
      c.globalAlpha = [0, 0.28, 0.75, 1][lvl];
      c.beginPath();
      road.forEach((v, q) => {
        if (v !== lvl) return;
        let on = false;
        links[q].way.forEach(i => {
          if (cover[i] < 2) return void (on = false);
          const x = ((i % n) + 0.5) * k,
            y = (((i / n) | 0) + 0.5) * k;
          on ? c.lineTo(x, y) : c.moveTo(x, y);
          on = true;
        });
      });
      c.stroke();
    }
    this.roads.needsUpdate = true;
  }
}
