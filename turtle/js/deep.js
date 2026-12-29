// What there is under the sea besides turtles and seals: kelp, fish, shafts of light, and specks that show the water moving.
// None of it touches anyone. Kelp hides a turtle from a seal, but that is worked out in shared/beach.js.
import { Below } from 'base/below.js';
import { rng, lerp } from 'base/random.js';
import { Clay, Herd } from './clay.js';
import { KELP, SIDE, ground, thingsAt, away } from './shared/beach.js';

function kelp() {
  // ten tall, leaves up a rope, thickest at the top where the light is
  const c = new Clay(),
    r = rng(0.417);
  c.tube(
    [
      [0, -0.4, 0, 0.09, 0.09],
      [0.1, 3, 0, 0.07, 0.07],
      [0, 7, 0.1, 0.06, 0.06],
      [0, 10, 0, 0.02, 0.02],
    ],
    4,
    8,
    [0.16, 0.13, 0.03, 0],
    [0, 0, 0, 0],
    1,
  );
  for (let i = 0; i < 17; i++) {
    const y = 0.8 + 9 * (i / 16) ** 0.8,
      a = i * 2.4,
      l = lerp(1.5, 2.5, r()),
      g = 0.8 + 0.5 * r();
    c.sheet(
      2,
      5,
      (u, v) => {
        const w = (u - 0.5) * 0.62 * Math.sin(Math.min(1, v * 1.15 + 0.1) * 2.9),
          o = l * v;
        return [
          Math.sin(a) * o + Math.cos(a) * w,
          y + 1.1 * v - 0.55 * v * v + 0.09 * Math.sin(v * 13 + i),
          Math.cos(a) * o - Math.sin(a) * w,
        ];
      },
      [0.21 * g, 0.19 * g, 0.035, 0],
      [1, 0, 0, 0],
      2,
    );
  }
  return c;
}
function fish() {
  const c = new Clay();
  c.tube(
    [
      [0, 0, -0.5, 0.01, 0.01],
      [0, 0, -0.38, 0.07, 0.13],
      [0, 0, -0.05, 0.1, 0.21],
      [0, 0, 0.32, 0.03, 0.06],
      [0, 0, 0.36, 0.01, 0.05],
    ],
    6,
    6,
    (u, v, p) => (p[1] > 0.05 ? [0.1, 0.22, 0.3, 0.5] : [0.66, 0.7, 0.72, 0.4]),
    [0, 0, 0, 0],
    1,
  );
  c.sheet(
    2,
    2,
    (u, v) => [0, (u - 0.5) * (0.08 + 0.42 * v), 0.33 + 0.24 * v - 0.1 * v * (1 - Math.abs(u - 0.5) * 2)],
    [0.35, 0.42, 0.45, 0.6],
    [1, 0, 0, 0],
    2,
  );
  for (const s of [-1, 1])
    c.ball([s * 0.062, 0.03, -0.37], [0.012, 0.024, 0.024], 5, [0.01, 0.01, 0.01, 0], [0, 0, 0, 0], 3);
  return c;
}
function star() {
  const c = new Clay();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.2832;
    c.tube(
      [
        [0, 0.12, 0, 0.2, 0.14],
        [Math.sin(a) * 0.5, 0.1, Math.cos(a) * 0.5, 0.16, 0.12],
        [Math.sin(a) * 1.05, 0.05, Math.cos(a) * 1.05, 0.02, 0.02],
      ],
      6,
      4,
      (u, v) => [0.72 - 0.2 * v, 0.24, 0.07, 0],
      [0, 0, 0, 0],
      1,
    );
  }
  return c;
}

export class Deep {
  constructor(stage, small) {
    this.stage = stage;
    const r = rng(0.913),
      sway =
        'float hh=p.y*at.w,sg=hh*hh*.010;vec2 sv=vec2(sin(uTime*.62+at.x*.11+at.z*.07)+.4*sin(uTime*1.35+at.z*.4+hh*.35),.7*sin(uTime*.5+at.z*.09+hh*.2));if(aPart.x>.5){p.y+=.16*sin(uTime*1.9+p.y*1.7+at.x)*length(p.xz);}p.xz+=sv*sg/at.w;p.y-=.03*sg*dot(sv,sv);';
    const n = small ? 13 : 22,
      K = (this.kelp = new Herd(stage, {
        clay: kelp(),
        max: n * KELP.length,
        still: true,
        shadow: false,
        bend: sway,
        skin: 'thin=2.4;wet=.35;vec4 nn=texture2D(tN,vW.xy*vec2(.8,1.6)+vL.xz*.1);alb*=.6+.8*nn.x;',
      }));
    for (const k of KELP)
      for (let i = 0; i < n; i++) {
        const a = i * 2.39996,
          d = k.r * Math.sqrt((i + 0.4) / n) * (0.85 + 0.3 * r()),
          x = k.x + Math.cos(a) * d,
          z = k.z + Math.sin(a) * d,
          y = ground(x, z);
        if (thingsAt(x, z).some(q => away(q, x, z) < 0.4) || Math.abs(z) > SIDE - 6) continue;
        K.add(x, y, z, Math.max(0.25, (-y - 0.3 - 0.35 * r() * -y) / 10.4), r() * 6.28);
      }
    K.done();
    // shoals: each fish knows its shoal's middle and its own place in it, and the graphics card swims it
    const S = [
        [52, 6, 16, -3],
        [74, 58, 20, -5],
        [88, -70, 22, -5],
        [104, 12, 24, -6],
        [122, 118, 22, -7],
        [134, -108, 24, -7],
        [150, 46, 26, -8],
        [166, -12, 28, -8],
      ],
      m = small ? 26 : 44,
      F = (this.fish = new Herd(stage, {
        clay: fish(),
        max: m * S.length,
        still: true,
        shadow: false,
        bend: 'float R=aHow.x,ag=uTime*aHow.y+aHow.z;vec3 o=vec3(cos(ag)*R,1.6*sin(uTime*.23+aHow.z),sin(ag)*R);at.xyz+=o+aDo.xyz*(1.+.35*sin(uTime*.5+aHow.z))+.35*vec3(sin(uTime*1.3+aDo.w*9.),sin(uTime*1.1+aDo.w*5.),cos(uTime*1.2+aDo.w*7.));at.y=min(at.y,-.7);vec3 fe=at.xyz+uFrom;at.xyz+=normalize(fe+vec3(0.,.01,0.))*5.*exp(-dot(fe,fe)*.03);float wg=sin(uTime*(9.+4.*aDo.w)+aDo.w*40.);p.x+=wg*.16*max(0.,p.z+.25);ry(p,(aHow.y>0.?3.1416:0.)-ag+.12*wg);ry(n,(aHow.y>0.?3.1416:0.)-ag);p*=at.w;at.w=1.;',
        skin: 'wet=1.7;alb*=.8+.4*step(.5,fract(vL.z*7.))*step(0.,vL.y);',
      }));
    S.forEach(([x, z, R, y], j) => {
      for (let i = 0; i < m; i++) {
        const g = () => (r() + r() + r() - 1.5) * 2,
          way = j % 2 ? 1 : -1;
        F.add(
          x,
          y,
          z,
          0.55 + 0.35 * r() + (j % 3 === 2 ? 0.5 : 0),
          R * 0.55,
          way * (0.16 + 0.02 * (j % 3)),
          j * 1.7,
          0,
          [g() * 3.2, g() * 1.1, g() * 2.4, r()],
          j % 3 === 1 ? [1.7, 1.1, 0.35, 0] : [1, 1, 1, 0],
        );
      }
    });
    F.done();
    const T = (this.stars = new Herd(stage, {
      clay: star(),
      max: 60,
      still: true,
      shadow: false,
      skin: 'alb*=.7+.6*texture2D(tN,vL.xz*1.5).x;wet=.2;',
    }));
    for (let i = 0; i < 60; i++) {
      const x = 24 + 150 * r(),
        z = (r() - 0.5) * 2 * (SIDE - 14);
      T.add(x, ground(x, z), z, 0.6 + 0.9 * r(), r() * 6.28);
    }
    T.done();
    this.below = new Below(stage, { small });
  }
  // Called once a frame, after the eye is set.
  update() {
    const on = this.stage.U.uUnder.value.x > 0;
    this.below.show(on);
    this.fish.mesh.visible = this.stars.mesh.visible = this.kelp.mesh.visible = on;
  }
}
