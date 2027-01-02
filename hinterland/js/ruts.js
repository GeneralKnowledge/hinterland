// The ruts of carts in the roads of the green lands: two of them, as far apart as wheels are, deep where the ground is soft or the road climbs, and gone where it is
// firm. After rain water stands in them. In the sand the ground itself is drawn with them (base/ways.js). Where only feet go (partings in base/partings.js) there are none.
import { Prints } from 'base/prints.js';
import { noise, smooth } from 'base/random.js';
import { waysNear } from 'weald/js/land.js';
import { linkWays, water } from './map.js';
import { shares, ERG, ASHLAR, WEALD } from './lands.js';
import { deck } from './bridges.js';

const FAR = 46,
  AGAIN = 6, // metres somebody goes before they are laid out anew
  APART = 0.72, // from the middle to a wheel
  PIECE = 0.9,
  // its edges have crumbled in, here more and there less
  SHAPE = `float shape(vec2 p){if(abs(p.y)>1.)discard;vec2 w=uCamMod+vP.xz;float a=texture2D(tN,w/1.7).x,b=texture2D(tN,w/.55).y;return smoothstep(.98,.20,abs(p.x+(a-.5)*.7)+(b-.5)*.55)*(.55+.9*a);}`;
// How deep they are so many metres along a road, 0 to 1.3, if it climbs by g there.
export const depth = (x, z, g) =>
  smooth(-0.16, 0.3, noise(x / 19, z / 19, 2120) + 0.45 * noise(x / 5, z / 5, 2121) + 2.2 * Math.min(0.2, g)) * (0.75 + 2.5 * Math.min(0.2, g)); // prettier-ignore
// The ruts near a place: [{ x, z, yaw, side, k }]. rows: pieces of road as waysNear() gives them.
export function rutted(rows, x, z, height, far = FAR) {
  const l = [];
  for (const [ax, az, bx, bz, , worn, along, feet] of rows) {
    if (feet || worn < 0.75) continue;
    const long = Math.hypot(bx - ax, bz - az),
      c = (bx - ax) / long,
      s = (bz - az) / long,
      n = Math.max(1, Math.round(long / PIECE));
    if (!long) continue;
    for (let i = 0; i < n; i++) {
      const m = ((i + 0.5) * long) / n,
        X = ax + c * m,
        Z = az + s * m;
      if (Math.hypot(X - x, Z - z) > far) continue;
      const u = along + m,
        k = depth(X, Z, Math.abs(height(X + c * 3, Z + s * 3) - height(X - c * 3, Z - s * 3)) / 6);
      if (k < 0.08) continue;
      const wander = 0.2 * Math.sin(u * 0.21) + 0.12 * Math.sin(u * 0.57 + 2),
        turn = 0.042 * Math.cos(u * 0.21) + 0.068 * Math.cos(u * 0.57 + 2);
      for (const side of [-1, 1]) {
        const off = wander + side * APART;
        l.push({ x: X - s * off, z: Z + c * off, yaw: Math.atan2(c - s * turn, s + c * turn), side, k: k * (1 + 0.25 * noise(u / 3, side * 7, 2122)) }); // prettier-ignore
      }
    }
  }
  return l;
}
export class Ruts {
  constructor(g) {
    this.g = g;
    this.prints = new Prints(g.stage, 1100, {
      shape: SHAPE,
      size: [0.125, PIECE / 2],
      ink: 'mix(vec3(.030,.021,.013),uAmbUp*.16,vB)',
      lit: 'film(uAmbUp*.45+uLightCol*.10)',
      deep: 0.54,
    });
    this.x = this.z = 1e9;
    this.wet = 0;
  }
  update(dt) {
    const { g, prints } = this,
      { eye, stage } = g,
      rain = g.air?.rain ?? 0;
    this.wet = Math.max(0, Math.min(1, this.wet + dt * (rain > 0.2 ? 0.02 * rain : -0.002)));
    const pool = Math.round(4 * this.wet) / 4;
    if (Math.hypot(eye.x - this.x, eye.z - this.z) > AGAIN || pool !== this.pool) {
      this.x = eye.x;
      this.z = eye.z;
      this.pool = pool;
      const w = shares(eye.x, eye.z),
        h = (x, z) => stage.clip.h(x, z);
      prints.show(
        w[ERG] + w[ASHLAR] > 0.9 ? [] : rutted([...(w[WEALD] > 0 ? waysNear(eye.x, eye.z, FAR) : []), ...linkWays(eye.x, eye.z, FAR)], eye.x, eye.z, h)
          .map(o => ({ ...o, y: h(o.x, o.z), kind: pool * 0.9 }))
          .filter(o => { const s = shares(o.x, o.z); return s[ERG] + s[ASHLAR] < 0.5 && water(o.x, o.z) < o.y && deck(o.x, o.z, o.y) < o.y + 0.03; }),
      ); // prettier-ignore
    }
    prints.mesh.visible = prints.n > 0 && !(g.snow?.here > 0.45); // under deep snow nothing is left of them but what wheels make anew
    prints.place();
  }
}
