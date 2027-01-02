// Full plate: a suit of steel over the whole of somebody, one piece for each part of the body that moves, so that nothing of it ever bends. Each is made
// around the joint it hangs from (JOINT in moves.js), as somebody stands at rest with -z ahead. staged.js puts them on: dress: { him: { suit: suit() } }.
import * as THREE from './vendor/three.module.min.js';
import { outfit, KIT } from './clothes.js';

const { sin, cos, PI, abs, max, hypot, round } = Math;
class Plates {
  // n: so many corners all the way round
  constructor(steel, n = 18) {
    this.steel = steel;
    this.n = n;
    this.P = [];
    this.S = [];
    this.C = [];
  }
  // Rings above each other from the bottom to the top: [y, half as wide, half as deep, middle x, middle z, how sharp the ridge in front is]. dark(a, y):
  // whether it is an opening there; a from 0 in front to PI behind. lie: the rings stand along -z instead of +y.
  shell(rows, { dark, lie, shade = 1, side = 1, rim } = {}) {
    const N = this.n,
      at = ([y, rx, rz, x = 0, z = 0, edge = 0], i) => {
        const a = (i / N) * 2 * PI,
          k = 1 + edge * max(0, cos(a)) ** 10;
        const p = [(x + rx * sin(a)) * side, y, z - rz * k * cos(a)];
        return lie ? [p[0], -p[2], -p[1]] : p;
      },
      grid = rows.map(r => Array.from({ length: N + 1 }, (_, i) => at(r, i))),
      sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
      normal = (j, i) => {
        const w = (i + N) % N,
          u = sub(grid[j][(w + 1) % N], grid[j][(w + N - 1) % N]),
          v = sub(grid[Math.min(j + 1, rows.length - 1)][w], grid[max(j - 1, 0)][w]),
          n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
          l = (hypot(...n) || 1) * -side * (lie ? 1 : 1);
        return n.map(q => q / l);
      };
    for (let j = 0; j < rows.length - 1; j++)
      for (let i = 0; i < N; i++) {
        const q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]],
          n = [normal(j, i), normal(j, i + 1), normal(j + 1, i + 1), normal(j + 1, i)],
          a = abs(((((i + 0.5) / N) * 2 * PI + PI) % (2 * PI)) - PI),
          y = (rows[j][0] + rows[j + 1][0]) / 2,
          hole = dark?.(a, y),
          edge = rim && (j === 0 || j === rows.length - 2) ? 1.45 : 1,
          c = hole ? [0.004, 0.004, 0.005] : this.steel.map(v => v * shade * edge);
        for (const k of side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
          this.P.push(...q[k]);
          this.S.push(...n[k]);
          this.C.push(...c);
        }
      }
    return this;
  }
  done() {
    const g = new THREE.BufferGeometry(),
      f = l => new THREE.Float32BufferAttribute(l, 3);
    g.setAttribute('position', f(this.P));
    g.setAttribute('normal', f(this.S));
    g.setAttribute('aCol', f(this.C));
    return g;
  }
}

// steel: its colour; dark for what has been blackened in oil.
let made;
export function suit(steel = [0.105, 0.108, 0.118]) {
  if (made) return made;
  const p = n => new Plates(steel, n),
    // plates that lie over one another like the tiles of a roof
    lames = (o, y, down, n, r0, r1, more = {}) => {
      for (let i = 0; i < n; i++) {
        const at = k => [
            y - (down * k) / n,
            r0[0] + ((r1[0] - r0[0]) * k) / n,
            r0[1] + ((r1[1] - r0[1]) * k) / n,
          ],
          [a, b] = [at(i), at(i + 1.15)];
        o.shell([[b[0], b[1] + 0.006, b[2] + 0.006, 0, 0, 0.05], [a[0], a[1], a[2], 0, 0, 0.05]], { shade: i % 2 ? 0.92 : 1, ...more }); // prettier-ignore
      }
      return o;
    },
    each = f => [f(-1), f(1)],
    chest = lames(p(), 0.03, 0.12, 3, [0.17, 0.136], [0.194, 0.162])
      .shell(
        [
          [-0.03, 0.152, 0.118, 0, 0, 0.06],
          [0.06, 0.166, 0.132, 0, 0, 0.12],
          [0.17, 0.192, 0.155, 0, -0.008, 0.16],
          [0.27, 0.196, 0.15, 0, 0, 0.12],
          [0.345, 0.165, 0.12, 0, 0.004, 0.05],
          [0.385, 0.1, 0.09, 0, 0.01],
        ],
        { rim: true },
      ) // prettier-ignore
      .shell(
        [
          [0.36, 0.125, 0.112, 0, 0.004],
          [0.39, 0.102, 0.1, 0, 0.004],
          [0.44, 0.088, 0.09, 0, 0],
          [0.475, 0.094, 0.098, 0, -0.004],
        ],
        { rim: true },
      ), // the neck
    hips = lames(p(), 0.12, 0.3, 5, [0.166, 0.132], [0.232, 0.2]),
    slit = (a, y) => a < 1.0 && a > 0.1 && y > 0.166 && y < 0.182,
    breath = (a, y) => a > 0.1 && a < 0.8 && y > 0.075 && y < 0.135 && round(a / 0.131 - 0.5) % 2 === 1,
    head = p(48)
      .shell(
        [
          [0.0, 0.108, 0.115, 0, -0.008, 0.02],
          [0.05, 0.104, 0.118, 0, -0.012, 0.1],
          [0.075, 0.106, 0.122, 0, -0.014, 0.2],
          [0.095, 0.107, 0.125, 0, -0.015, 0.26],
          [0.115, 0.108, 0.126, 0, -0.014, 0.27],
          [0.135, 0.109, 0.126, 0, -0.012, 0.22],
          [0.166, 0.11, 0.125, 0, -0.008, 0.12],
          [0.182, 0.11, 0.124, 0, -0.006, 0.08],
          [0.225, 0.106, 0.12, 0, 0, 0.04],
          [0.27, 0.09, 0.104, 0, 0.004, 0.06],
          [0.305, 0.062, 0.074, 0, 0.008, 0.08],
          [0.33, 0.028, 0.034, 0, 0.012],
          [0.337, 0.002, 0.002, 0, 0.012],
        ],
        { dark: (a, y) => slit(a, y) || breath(a, y) },
      ) // prettier-ignore
      .shell(
        [
          [0.183, 0.114, 0.129, 0, -0.007, 0.1],
          [0.2, 0.113, 0.128, 0, -0.005, 0.08],
        ],
        { shade: 1.5 },
      ), // the brow over the slit
    arm = each(s =>
      lames(p(), -0.03, 0.12, 3, [0.09, 0.094], [0.074, 0.074], { side: s })
        .shell([[-0.045, 0.1, 0.104, 0.008], [0.0, 0.098, 0.106, 0.004], [0.045, 0.082, 0.092, -0.008], [0.075, 0.05, 0.06, -0.024], [0.088, 0.004, 0.004, -0.034]], { rim: true, side: s })
        .shell([[-0.275, 0.069, 0.072], [-0.2, 0.074, 0.077], [-0.1, 0.079, 0.082]], { rim: true, side: s }),
    ), // prettier-ignore
    fore = each(s =>
      p()
        .shell([[-0.075, 0.06, 0.06], [-0.045, 0.08, 0.082], [0.0, 0.088, 0.09], [0.045, 0.08, 0.082], [0.075, 0.062, 0.064]], { rim: true, side: s })
        .shell([[-0.05, 0.004, 0.05, 0.094], [0, 0.012, 0.075, 0.088], [0.05, 0.004, 0.05, 0.094]], { side: s, shade: 1.1 })
        .shell([[-0.215, 0.043, 0.045], [-0.12, 0.054, 0.057], [-0.045, 0.055, 0.058]], { rim: true, side: s }),
    ), // prettier-ignore
    hand = each(s =>
      p()
        .shell([[-0.02, 0.043, 0.046], [0.02, 0.048, 0.051], [0.09, 0.07, 0.072]], { rim: true, side: s })
        .shell([[-0.112, 0.02, 0.03, 0.004], [-0.105, 0.034, 0.047, 0.004], [-0.075, 0.041, 0.054, 0.005], [-0.035, 0.038, 0.052, 0.003], [0.0, 0.034, 0.042]], { side: s }),
    ), // prettier-ignore
    thigh = each(s => lames(p(), -0.03, 0.09, 2, [0.102, 0.112], [0.1, 0.11], { side: s }).shell([[-0.43, 0.07, 0.076, 0, 0, 0.04], [-0.3, 0.084, 0.092, 0, 0, 0.08], [-0.1, 0.097, 0.107, 0, 0, 0.05]], { rim: true, side: s })), // prettier-ignore
    shin = each(s =>
      p()
        .shell([[-0.08, 0.06, 0.066, 0, 0, 0.05], [-0.045, 0.074, 0.082, 0, 0, 0.12], [0, 0.078, 0.09, 0, -0.004, 0.16], [0.045, 0.076, 0.084, 0, 0, 0.12], [0.08, 0.066, 0.07, 0, 0, 0.05]], { rim: true, side: s })
        .shell([[-0.055, 0.004, 0.05, 0.088], [0, 0.012, 0.078, 0.082], [0.055, 0.004, 0.05, 0.088]], { side: s, shade: 1.1 })
        .shell([[-0.385, 0.052, 0.058, 0, 0.004, 0.05], [-0.28, 0.056, 0.064, 0, 0.008, 0.12], [-0.16, 0.07, 0.078, 0, 0.012, 0.12], [-0.06, 0.066, 0.072, 0, 0.002, 0.1]], { rim: true, side: s }),
    ), // prettier-ignore
    // the rings of a shoe stand along the foot: [how far ahead, half as wide, half as high, x, how high (down is +)]
    foot = each(s =>
      p()
        .shell([[-0.085, 0.004, 0.02, 0, 0.03], [-0.07, 0.042, 0.055, 0, 0.026], [0.0, 0.052, 0.07, 0, 0.018], [0.07, 0.056, 0.056, 0, 0.032]], { lie: true, side: s })
        .shell([[0.06, 0.058, 0.055, 0, 0.034], [0.115, 0.057, 0.043, 0, 0.044]], { lie: true, side: s, shade: 0.9 })
        .shell([[0.105, 0.059, 0.046, 0, 0.042], [0.16, 0.05, 0.034, 0, 0.052], [0.2, 0.032, 0.024, 0, 0.06], [0.225, 0.004, 0.006, 0, 0.066]], { lie: true, side: s }),
    ), // prettier-ignore
    o = { chest, hips, head };
  for (const [n, l] of Object.entries({ arm, fore, hand, thigh, shin, foot })) [o[n + 'L'], o[n + 'R']] = l;
  return (made = Object.fromEntries(Object.entries(o).map(([n, b]) => [n, b.done()])));
}
// What somebody has on beneath the plate: dark, all of it.
export function under() {
  const o = outfit(11, { trade: 'hunter', sex: 0, rank: 0.3 }),
    dark = [0x23, 0x22, 0x27].reduce((s, v) => s * 256 + v, 0);
  return [KIT.leather, dark, dark, o.fit[3]];
}
