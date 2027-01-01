// What feet, hooves and wheels leave in snow and in mud. A game says every so often who is where; a mark is made at every step, where the ground
// takes one, and the oldest make room for new ones, so there are never more than the graphics card was told of at the start.
//   const m = new Marks(stage, soft)      soft(x, z): 'snow', 'mud' or null
//   m.go(id, x, z, 'foot' | 'hoof' | 'cart')    where somebody is now; m.print(x, z, yaw, side): one step of somebody whose feet are known exactly
//   m.update(dt, wear)     wear: how fast they go, 1 is about a quarter of an hour
import { Prints } from './prints.js';

const STRIDE = { foot: 0.72, hoof: 0.42, cart: 1 },
  APART = { foot: 0.1, hoof: 0.12, cart: 0.7 },
  // which kind it is, and 10 more in snow
  SHAPE = `float shape(vec2 p){float k=mod(floor(vB+.5),10.); // rounded, or a 10 that arrives as 9.9999 flickers between a foot and a hoof
  
  if(k<.5){float a=length((p-vec2(.04,.34))*vec2(1.5,1.2))-.60,b=length((p-vec2(-.02,-.56))*vec2(1.75,1.9))-.60,m=length((p-vec2(.06,-.12))*vec2(2.1,1.2))-.52;return smoothstep(.14,-.14,min(min(a,b),m));}
  vec2 q=vec2(abs(p.x)-.24,p.y);q.x+=.12*q.y;return smoothstep(.16,-.1,length(q*vec2(3.2,1.7))-.72);}`,
  RUT = `float shape(vec2 p){if(abs(p.y)>1.06)discard;return smoothstep(.95,.55,abs(p.x+.10*sin(p.y*3.14159)));}`,
  INK = 'vB>9.5?vec3(.24,.30,.42):vec3(.030,.022,.014)',
  LIT = 'vB>9.5?film(uLightCol*vec3(.40,.42,.46)):film(uAmbUp*.5+uLightCol*.10)';
export class Marks {
  constructor(stage, soft) {
    this.soft = soft;
    this.feet = new Prints(stage, 1500, { shape: SHAPE, size: [0.15, 0.24], ink: INK, lit: LIT, deep: 0.62 });
    this.ruts = new Prints(stage, 900, { shape: RUT, size: [0.075, 0.5], ink: INK, lit: LIT, deep: 0.6 });
    this.last = new Map();
    this.now = 0;
  }
  print(x, z, yaw, side, kind = 'foot') {
    const s = this.soft(x, z);
    if (!s) return false;
    (kind === 'cart' ? this.ruts : this.feet).add(x, z, yaw, side, (kind === 'hoof' ? 1 : 0) + (s === 'snow' ? 10 : 0)); // prettier-ignore
    return true;
  }
  go(id, x, z, kind = 'foot') {
    const o = this.last.get(id);
    if (!o) return void this.last.set(id, { x, z, side: 1, at: this.now });
    o.at = this.now;
    const dx = x - o.x,
      dz = z - o.z,
      d = Math.hypot(dx, dz),
      l = STRIDE[kind];
    if (d < l) return;
    const yaw = Math.atan2(dx, dz),
      a = APART[kind],
      n = d > 6 ? 0 : Math.floor(d / l); // further than that it was not on foot
    for (let i = 1; i <= n; i++) {
      const k = kind === 'cart' ? i - 0.5 : i,
        X = o.x + (dx / d) * l * k,
        Z = o.z + (dz / d) * l * k;
      for (const s of kind === 'cart' ? [-1, 1] : [(o.side = -o.side)])
        this.print(X + Math.cos(yaw) * a * s, Z - Math.sin(yaw) * a * s, yaw, s, kind);
    }
    o.x = n ? o.x + (dx / d) * l * n : x;
    o.z = n ? o.z + (dz / d) * l * n : z;
  }
  clear() {
    this.feet.n = this.ruts.n = 0;
    this.last.clear();
  }
  update(dt, wear) {
    this.now += dt;
    for (const p of [this.feet, this.ruts]) {
      p.mesh.visible = p.n > 0;
      if (p.n) p.update(dt, wear * 0.6);
    }
    if (this.last.size > 80) for (const [id, o] of this.last) if (this.now - o.at > 5) this.last.delete(id);
  }
}
