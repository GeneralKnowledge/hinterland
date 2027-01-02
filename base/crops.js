// Corn in the fields of the nearest village: sown, green, ripe and cut as the year goes (season.js), thin after a blight or a drought.
// It also tells the ground (glsl-green.js) which fields are near, so that it shows furrows, stubble and what has gone to grass.
import * as THREE from './vendor/three.module.min.js';
import { Cover, blades } from './plants.js';
import { corn, season } from './season.js';
import { BENT, COURSE, courseOf, seedOf, within } from './strips.js';

const STRAIGHT = [0, 0, 0, 0];
export class Crops {
  // homes(): the villages, each { x, z, world, id, wild, fields: [{ x, z, c, s, w, d, used, strips }] }. The stage must have the greenery uniforms.
  // strips: a field that several families share, each with a strip so many metres wide and grass between them; the strips
  // are on different courses, so some are green while others are bare.
  constructor(stage, homes) {
    this.stage = stage;
    this.homes = homes;
    const F = (this.F = {
      uFieldA: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 1, 0)) },
      uFieldB: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
      uFieldC: { value: Array.from({ length: 4 }, () => new THREE.Vector2()) }, // how wide a strip is; the field's own number, or -1: nobody works it
      uFieldD: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, // how it is bent (strips.js)
      uStand: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, // for each course, and for a field left alone: how tall, how ripe, how thick
    });
    const ear = { n: 12, w: 0.022, lean: 0.24, r: 0.27, joints: 2, seed: 0.37, least: 0.8, ear: 0.17 },
      kind = {
        cell: 8,
        per: 230,
        size: [0.75, 1.0, 1.0, -0.03],
        tell: 0.4,
        uniforms: F,
        head: `uniform vec4 uFieldA[4],uFieldB[4],uFieldD[4],uStand[4];uniform vec2 uFieldC[4];float patch_;${COURSE}${BENT}`,
        grows:
          'want=0.;patch_=.5;float ripe=0.;for(int i=0;i<4;i++){vec4 A=uFieldA[i],B=uFieldB[i];if(B.x<=0.)continue;vec2 q=rel-A.xy;q=vec2(q.x*A.z-q.y*A.w,q.x*A.w+q.y*A.z);q=bent(q,B.xy,uFieldD[i]);if(abs(q.x)<B.x-.6&&abs(q.y)<B.y-.6&&(uFieldD[i].x==0.||B.x+B.y-abs(q.x)-abs(q.y)>7.)){float w=uFieldC[i].x,s=uFieldC[i].y,u=(q.x+B.x)/max(w,.01),n=0.;if(w>0.){if(abs(fract(u)-.5)*w>w*.5-.4)continue;n=floor(u);}patch_=fract(n*.37+.21*max(s,0.));vec4 S=s<0.?uStand[3]:uStand[int(courseOf(n,s)+.5)];want=B.w*S.z;tall=B.z*S.x*(.85+.3*patch_);ripe=S.y;if(fract(q.x/.95)>.68+.2*S.y)want=0.;}}tint=ripe*(1.+.5*patch_)+ripe*.5;',
        petal:
          'vec3 gr=mix(vec3(.030,.058,.014),vec3(.10,.165,.040),h),rp=mix(vec3(.17,.11,.035),vec3(.38,.255,.080),h);float rip=smoothstep(.95,1.5,vC.x+.2*h);alb=mix(gr,rp,rip);if(vU.z>.5)alb=mix(vec3(.125,.180,.050),vec3(.43,.265,.070),rip)*(.72+.45*vU.y);',
      };
    // Every ear with its grain close by; from there on they have four corners, for there are fifty thousand of them.
    this.cover = new Cover(stage, { ...kind, geometry: blades(ear), reach: [0, 0, 13, 20] });
    this.far = new Cover(stage, {
      ...kind,
      geometry: blades({ ...ear, n: 5, w: 0.05, ear: 0.2, joints: 1, plain: true }), // fewer and wider: as much corn, a third of the triangles
      reach: [12, 19, 60, 95],
    });
    // Only where there is a field with something standing on it: anywhere else the squares would be worked out for nothing. From further off,
    // shoots of a hand's breadth are a colour of the ground.
    const by = 8 * 0.71;
    const wants = least => (x, z) =>
      this.field?.fields.some(f => {
        if (!f.used) return false;
        const [u, v] = within(f, x - this.field.x - f.x, z - this.field.z - f.z);
        if (Math.abs(u) > f.w + by * 1.3 || Math.abs(v) > f.d + by * 1.3) return false;
        const stands = c => {
            const { x: tall, z: thick } = this.F.uStand.value[c];
            return thick > 0.01 && tall > least;
          },
          seed = seedOf(this.field, f);
        if (this.alone) return stands(3);
        if (!f.strips) return stands(courseOf(0, seed));
        const to = Math.floor((u + by * 1.3 + f.w) / f.strips);
        for (let n = Math.max(0, Math.floor((u - by * 1.3 + f.w) / f.strips)); n <= to; n++)
          if (stands(courseOf(n, seed))) return true;
        return false;
      });
    this.cover.wants = wants(0);
    this.far.wants = wants(0.17);
    stage.before.push(() => this.#rows());
  }
  update(day) {
    const { eye, U } = this.stage,
      now = [0, 1, 2].map(c => corn(day, c)),
      { k, f } = season(day);
    now.forEach((o, c) => {
      this.F.uStand.value[c].set(o.tall, o.ripe, o.thick, 0);
      U.uSoil?.value[c].set(
        Math.max(0, o.thick - o.straw) * (o.what === 'stubble' ? 0 : 1),
        Math.max(o.ripe * o.thick, o.straw),
        o.bare,
        o.weeds,
      );
    });
    this.F.uStand.value[3].set(0.8, k === 2 ? 1 : 0, 0.3, 0);
    U.uSoil?.value[3].set(0.1, 0, 0, 0.9);
    // fields too far off to be told apart: all of them together
    U.uTurf.value.w =
      k === 0 ? 0.25 + 0.5 * f : k === 1 ? (f < 0.4 ? 0.8 : 1.3) : k === 2 ? (f < 0.4 ? 1.3 : 0.2) : 0.2;
    const homes = this.homes();
    let field = null,
      fd = 1e9;
    for (const h of homes) {
      const e = Math.hypot(h.x - eye.x, h.z - eye.z);
      if (e < fd) {
        fd = e;
        field = h;
      }
    }
    this.field = field;
    if (!field) {
      this.cover.quiet = true;
      return;
    }
    const { s } = field.world,
      q = s.places[field.id];
    this.sown =
      field.wild < 0.6
        ? q.folk
          ? q.blight < 0.5
            ? 0.45
            : s.sky.rain < 0.6
              ? 0.6
              : 0.95
          : 1 - field.wild
        : 0;
    this.tall = q.folk && (q.blight < 0.5 || s.sky.rain < 0.6) ? 0.7 : 1;
    this.alone = !q.folk;
    this.cover.quiet = this.sown <= 0 || fd > 190;
  }
  #rows() {
    Object.assign(this.far, { amount: this.cover.amount, quiet: this.cover.quiet }); // others only set the one
    const { eye } = this.stage;
    const h = this.field;
    if (h)
      for (let i = 0; i < 4; i++) {
        const p = h.fields[i],
          A = this.F.uFieldA.value[i],
          B = this.F.uFieldB.value[i];
        if (!p?.used) {
          B.set(0, 0, 0, 0);
          continue;
        }
        A.set(h.x + p.x - eye.x, h.z + p.z - eye.z, p.c, p.s);
        this.F.uFieldD.value[i].fromArray(p.bow ?? STRAIGHT);
        B.set(p.w, p.d, this.tall, this.sown);
        this.F.uFieldC.value[i].set(p.strips ?? 0, this.alone ? -1 : seedOf(h, p));
      }
    this.#soil();
  }
  // The nearest fields of every land, for the ground. Every land has Crops of its own; the list is kept with the uniform they share.
  #soil() {
    const { eye, U } = this.stage;
    if (!U.uPlotA) return;
    const all = (U.uPlotA.of ??= new Map()),
      n = U.uPlotA.value.length;
    if (
      (this.wait = (this.wait ?? 0) - 1) < 0 ||
      Math.hypot(eye.x - this.from[0], eye.z - this.from[1]) > 20
    ) {
      this.wait = 40;
      this.from = [eye.x, eye.z];
      const l = [];
      for (const h of this.homes())
        for (const f of h.fields)
          if (f.used) l.push({ h, f, d: Math.hypot(h.x + f.x - eye.x, h.z + f.z - eye.z) });
      all.set(this, l.sort((a, b) => a.d - b.d).slice(0, n)); // prettier-ignore
      U.uPlotA.nearest = [...all.values()].flat().sort((a, b) => a.d - b.d).slice(0, n); // prettier-ignore
    }
    for (let i = 0; i < n; i++) {
      const o = U.uPlotA.nearest?.[i];
      if (!o) {
        U.uPlotB.value[i].set(0, 0, 0, 0);
        continue;
      }
      const { h, f } = o;
      U.uPlotA.value[i].set(h.x + f.x - eye.x, h.z + f.z - eye.z, f.c, f.s);
      U.uPlotC.value[i].fromArray(f.bow ?? STRAIGHT);
      U.uPlotB.value[i].set(f.w, f.d, f.strips ?? 0, h.world.s.places[h.id].folk ? seedOf(h, f) : -1);
    }
  }
}
