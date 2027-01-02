// What children draw, with a burnt stick on whatever there is: birch bark, the back of something. It is what they know and not what they see: a horse has its face
// to the front, whoever matters is the largest, and hands are rakes. The smallest go round and round; then people are a head with legs; then everybody gets a body.
//   scribble({ k, age, of, f })    → a drawing as pen.js has it. of: one of SCENES, k: this one sheet, age: of the child, in years
//   f: { kin: [{ tall, she, cut, beard, hat, gown, glasses, me: whoever draws }], beast: cow | horse | dog | cat | hen | sheep | goat, wind }    whom and what they know
import { hash } from './random.js';
import { Pen } from './pen.js';
import { CUT, BEARD } from './looks.js';

const { sin, cos, max, min, PI, floor } = Math,
  A = 0.74, // how high a sheet is for 1 across
  GROUND = 0.62;
class Child {
  constructor(k, age) {
    this.age = age;
    this.h = n => hash(k, n, 3051);
    this.n = 0;
    this.pen = new Pen(k, 6.5 - 0.42 * min(11, age));
    this.thick = 2.3 + 1.1 * this.h(1) + (age < 6 ? 0.7 : 0);
  }
  // another number each time
  get r() {
    return this.h(100 + this.n++);
  }
  off = e => e * (this.r - 0.5) * (1.5 - 0.09 * min(11, this.age));
  line(l, w = 1) {
    this.pen.line(l.map(([x, y]) => [x + this.off(0.012), y + this.off(0.012)]), w * this.thick); // prettier-ignore
  }
  // A ring that is not round and does not quite close, or goes on past where it began.
  ring(x, y, r, s = r, w = 1) {
    const from = 6.28 * this.r,
      over = 0.7 * (this.r - 0.35),
      [a, b] = [1 + this.off(0.24), 1 + this.off(0.24)];
    this.pen.round(x, y, r * a, w * this.thick, s * b, from, from + 2 * PI + over);
  }
  dot = (x, y) => this.pen.round(x, y, 0.0035, 1.5 * this.thick, 0.0035);
  // Round and round, until the stick breaks.
  whirl(x, y, r, s, turns, w = 0.8) {
    const l = [];
    for (let i = 0, n = floor(turns * 9); i <= n; i++) {
      const u = i / 9,
        e = 0.45 + 0.55 * this.h(300 + floor(i / 5) + this.n);
      l.push([x + r * e * cos(u * 6.28 + 0.4 * sin(u)), y + s * e * sin(u * 6.28)]);
    }
    this.n++;
    this.pen.curve(l, w * this.thick);
  }
  zigzag(x0, y0, x1, y1, n, e, w = 0.8) {
    this.line(Array.from({ length: n * 2 + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n / 2, y0 + ((y1 - y0) * i) / n / 2 + (i % 2 ? -e : 0)]), w); // prettier-ignore
  }
  face(x, y, r) {
    const e = 0.38 * r;
    for (const s of [-1, 1]) (this.age > 7 && r > 0.04 ? this.ring(x + s * e, y - 0.18 * r, 0.13 * r, 0.13 * r, 0.7) : this.dot(x + s * e, y - 0.18 * r)); // prettier-ignore
    if (this.age > 6 && this.r < 0.5) this.line([[x, y - 0.05 * r], [x + 0.1 * r, y + 0.18 * r], [x - 0.03 * r, y + 0.2 * r]], 0.6); // prettier-ignore
    const sad = this.r < 0.12 ? -1 : 1;
    this.pen.curve([[x - 0.45 * r, y + 0.36 * r], [x, y + (0.36 + 0.26 * sad) * r], [x + 0.45 * r, y + 0.34 * r]], 0.8 * this.thick); // prettier-ignore
  }
  hand(x, y, way, s) {
    const n = this.age < 6 ? 3 : this.r < 0.6 ? 5 : 3 + floor(5 * this.r);
    for (let i = 0; i < n; i++) {
      const a = way + (i / max(1, n - 1) - 0.5) * 1.9;
      this.line([[x, y], [x + s * cos(a), y + s * sin(a)]], 0.65); // prettier-ignore
    }
  }
  hair(p, x, y, r) {
    const long = (p.cut ?? CUT.short) !== CUT.short && p.cut !== CUT.bald;
    if (p.hat) {
      if (p.hat === 'straw') this.line([[x - 1.7 * r, y - 0.75 * r], [x + 1.7 * r, y - 0.7 * r]]); // prettier-ignore
      this.pen.curve([[x - 0.95 * r, y - 0.7 * r], [x - 0.4 * r, y - 1.7 * r], [x + 0.5 * r, y - 1.65 * r], [x + 0.95 * r, y - 0.7 * r]], this.thick); // prettier-ignore
    } else if (p.cut === CUT.bald)
      for (const s of [-1, 1])
        this.line(
          [
            [x + s * r, y - 0.2 * r],
            [x + s * 1.3 * r, y - 0.35 * r],
          ],
          0.7,
        );
    else if (long || p.she)
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) this.pen.curve([[x + s * 0.2 * r, y - r], [x + s * (1.05 + 0.18 * i) * r, y - 0.35 * r], [x + s * (1.05 + 0.2 * i) * r, y + (0.8 + 0.5 * this.r) * r]], 0.7 * this.thick); // prettier-ignore
    else
      for (let i = 0; i < 7; i++) {
        const a = -PI * (0.12 + (0.76 * i) / 6);
        this.line([[x + r * cos(a), y + r * sin(a)], [x + 1.4 * r * cos(a), y + 1.4 * r * sin(a)]], 0.7); // prettier-ignore
      }
    if ((p.beard ?? 0) >= BEARD.full) this.zigzag(x - 0.75 * r, y + 0.75 * r, x + 0.75 * r, y + 0.75 * r, 5, -0.8 * r, 0.7); // prettier-ignore
    if (p.glasses && this.age > 6) for (const s of [-1, 1]) this.ring(x + s * 0.4 * r, y - 0.18 * r, 0.3 * r, 0.3 * r, 0.6); // prettier-ignore
  }
  // Somebody. x, y: where they stand, H: how high; holds: a hand goes out to there
  person(p, x, y, H, { up = false } = {}) {
    if (this.age < 5.5) {
      // a head with legs
      const r = 0.27 * H,
        cy = y - H + r;
      this.ring(x, cy, r);
      this.face(x, cy, r);
      if (this.age > 4) this.hair(p, x, cy, r);
      for (const s of [-1, 1]) {
        this.line([[x + s * 0.45 * r, cy + 0.9 * r], [x + s * 0.5 * r, y], [x + s * 0.85 * r, y + 0.004]]); // prettier-ignore
        this.line([[x + s * r, cy + 0.2 * r], [x + s * 1.75 * r, cy + (up ? -0.5 : 0.4) * r]]); // prettier-ignore
        if (this.age > 4) this.hand(x + s * 1.75 * r, cy + (up ? -0.5 : 0.4) * r, s > 0 ? 0 : PI, 0.3 * r); // prettier-ignore
      }
      return;
    }
    const r = (0.2 - 0.007 * (this.age - 6)) * H,
      cy = y - H + r,
      neck = cy + r,
      hip = y - (0.33 + 0.02 * this.r) * H,
      wide = (0.1 + 0.012 * max(0, this.age - 7)) * H,
      sh = neck + 0.07 * H;
    this.ring(x, cy, r);
    this.face(x, cy, r);
    this.hair(p, x, cy, r);
    if (p.gown || p.she) {
      const lo = y - 0.13 * H;
      this.line([[x, neck], [x - 2.1 * wide, lo], [x + 2.1 * wide, lo], [x, neck]]); // prettier-ignore
      if (this.age > 7) for (let i = 1; i < 4; i++) this.dot(x, neck + (lo - neck) * (0.2 + 0.2 * i));
      for (const s of [-1, 1]) this.line([[x + s * wide, lo], [x + s * wide, y], [x + s * 1.8 * wide, y]]); // prettier-ignore
    } else {
      if (this.age < 8) this.line([[x, neck], [x, hip]]);
      else this.line([[x - wide, neck], [x + wide, neck], [x + wide, hip], [x - wide, hip], [x - wide, neck]]); // prettier-ignore
      const o = this.age < 8 ? 0 : 0.6 * wide;
      for (const s of [-1, 1]) this.line([[x + s * o, hip], [x + s * 0.09 * H, y], [x + s * 0.16 * H, y]]); // prettier-ignore
      if (this.age > 8)
        this.line(
          [
            [x - wide, hip - 0.06 * H],
            [x + wide, hip - 0.06 * H],
          ],
          0.8,
        );
    }
    for (const s of [-1, 1]) {
      const o = p.gown || p.she || this.age < 8 ? 0 : wide,
        [hx, hy] = [x + s * (o + 0.22 * H), sh + (up ? -0.16 : 0.05 + 0.08 * this.r) * H];
      this.line([[x + s * o, sh], [hx, hy]]); // prettier-ignore
      this.hand(hx, hy, s > 0 ? 0 : PI, 0.065 * H);
    }
  }
  sun(black = false) {
    const x = this.h(2) < 0.5 ? 0.08 : 0.92,
      y = 0.08,
      r = 0.075;
    this.ring(x, y, r);
    if (black) this.whirl(x, y, r * 0.9, r * 0.9, 5);
    else if (this.age > 6 && this.r < 0.4) this.face(x, y, r);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.28 + this.off(0.2);
      this.line([[x + 1.3 * r * cos(a), y + 1.3 * r * sin(a)], [x + 2 * r * cos(a), y + 2 * r * sin(a)]], 0.8); // prettier-ignore
    }
  }
  ground(y = GROUND) {
    this.line([[0.03, y], [0.35, y + this.off(0.02)], [0.7, y + this.off(0.02)], [0.97, y]]); // prettier-ignore
    if (this.age > 5) for (let i = 0; i < 4; i++) { const x = 0.06 + 0.9 * this.r; for (let j = -1; j < 2; j++) this.line([[x, y], [x + 0.012 * j, y - 0.028]], 0.6); } // prettier-ignore
  }
  tree(x, y, H) {
    for (const s of [-1, 1])
      this.line([
        [x + s * 0.016, y],
        [x + s * 0.013, y - 0.5 * H],
      ]);
    this.whirl(x, y - 0.72 * H, 0.28 * H, 0.3 * H, 3);
  }
  house(x, y, W) {
    const H = 0.62 * W,
      top = y - H - 0.55 * W;
    this.line([[x - W / 2, y], [x - W / 2, y - H], [x + W / 2, y - H], [x + W / 2, y], [x - W / 2, y]]); // prettier-ignore
    this.line([[x - 0.6 * W, y - H], [x, top], [x + 0.6 * W, y - H]]); // prettier-ignore
    if (this.age > 6) for (let i = 1; i < 6; i++) { const u = i / 6; this.line([[x + (u - 0.5) * W, y - H], [x + (u - 0.5) * 0.35 * W, y - H - 0.55 * W * (1 - 0.35 * Math.abs(2 * u - 1)) * 0.72]], 0.55); } // prettier-ignore
    this.line([[x - 0.09 * W, y], [x - 0.09 * W, y - 0.36 * W], [x + 0.1 * W, y - 0.36 * W], [x + 0.1 * W, y]]); // prettier-ignore
    this.dot(x + 0.06 * W, y - 0.17 * W);
    for (const s of [-1, 1]) {
      const [a, b, e] = [x + s * 0.3 * W, y - 0.4 * W, 0.075 * W];
      this.line([[a - e, b - e], [a + e, b - e], [a + e, b + e], [a - e, b + e], [a - e, b - e]], 0.8); // prettier-ignore
      if (this.age > 5) for (const l of [[[a - e, b], [a + e, b]], [[a, b - e], [a, b + e]]]) this.line(l, 0.6); // prettier-ignore
    }
    // smoke, which goes round and round
    const c = x + 0.28 * W,
      l = [];
    this.line([[c - 0.04 * W, y - H - 0.24 * W], [c - 0.04 * W, y - H - 0.52 * W], [c + 0.05 * W, y - H - 0.52 * W], [c + 0.05 * W, y - H - 0.2 * W]]); // prettier-ignore
    for (let i = 0; i < 26; i++) l.push([c + 0.012 * i * W + 0.05 * W * cos(i * 0.9), max(0.015, y - H - 0.58 * W - 0.016 * i * W + 0.05 * W * sin(i * 0.9))]); // prettier-ignore
    this.pen.curve(l, 0.8 * this.thick);
  }
  // A beast from the side, that looks at whoever draws it.
  beast(of, x, y, L, way = 1) {
    if (of === 'hen') {
      const r = 0.24 * L;
      this.ring(x, y - 1.6 * r, 1.25 * r, r);
      this.ring(x + way * 1.3 * r, y - 2.65 * r, 0.5 * r);
      this.dot(x + way * 1.4 * r, y - 2.75 * r);
      this.line([[x + way * 1.8 * r, y - 2.75 * r], [x + way * 2.3 * r, y - 2.55 * r], [x + way * 1.8 * r, y - 2.45 * r]], 0.8); // prettier-ignore
      this.zigzag(x + way * r, y - 3.1 * r, x + way * 1.6 * r, y - 3.1 * r, 3, 0.35 * r, 0.7);
      for (let i = 0; i < 4; i++) this.line([[x - way * 1.1 * r, y - 1.8 * r], [x - way * 2 * r, y - (2 + 0.5 * i) * r]], 0.8); // prettier-ignore
      for (const s of [-0.4, 0.4]) this.line([[x + s * r, y - 0.65 * r], [x + s * r, y], [x + (s + way * 0.45) * r, y]]); // prettier-ignore
      return;
    }
    const small = of === 'cat' || of === 'dog',
      B = 0.32 * L,
      high = (of === 'horse' ? 0.48 : small ? 0.3 : 0.34) * L,
      by = y - high - 0.16 * L,
      hr = 0.13 * L,
      [hx, hy] = of === 'horse' ? [x + way * 0.48 * L, by - 0.34 * L] : [x + way * 0.41 * L, by - 0.15 * L],
      // nobody counts them while the stick is moving
      legs = this.age < 7 && this.r < 0.45 ? 5 + floor(2 * this.r) : 4;
    if (of === 'sheep') this.whirl(x, by, B * 1.05, 0.21 * L, 4);
    this.ring(x, by, B, 0.17 * L);
    if (of === 'horse' || of === 'goat') for (const s of [0, 1]) this.line([[x + way * (0.22 + 0.07 * s) * L, by - (0.12 - 0.12 * s) * L], [hx - way * (0.07 - 0.08 * s) * L, hy + (0.05 + 0.05 * s) * L]]); // prettier-ignore
    this.ring(hx, hy, hr, hr * 0.95);
    this.face(hx, hy, hr);
    for (const s of [-1, 1]) {
      const a = hx + s * 0.6 * hr,
        b = hy - 0.8 * hr;
      if (of === 'cow' || of === 'goat') this.pen.curve([[a, b], [a + s * 0.6 * hr, b - 0.35 * hr], [a + s * 0.6 * hr, b - 1.05 * hr]], this.thick); // prettier-ignore
      else if (of === 'dog') this.pen.curve([[a, b], [a + s * 0.75 * hr, b + 0.2 * hr], [a + s * 0.6 * hr, b + 1.1 * hr]], this.thick); // prettier-ignore
      else this.line([[a - s * 0.25 * hr, b - 0.1 * hr], [a + s * 0.15 * hr, b - 0.9 * hr], [a + s * 0.35 * hr, b + 0.25 * hr]]); // prettier-ignore
      if (of === 'cat') for (const e of [-0.1, 0.12]) this.line([[hx + s * 0.4 * hr, hy + 0.2 * hr], [hx + s * 1.6 * hr, hy + (0.2 + e * 2) * hr]], 0.5); // prettier-ignore
    }
    if (of === 'horse')
      this.zigzag(x + way * 0.2 * L, by - 0.17 * L, hx - way * 0.1 * L, hy - 0.05 * L, 5, 0.06 * L, 0.7);
    for (let i = 0; i < legs; i++) {
      const u = (i / (legs - 1) - 0.5) * 1.55 * B;
      this.line([[x + u, by + 0.13 * L], [x + u + this.off(0.03), y], [x + u + way * 0.05 * L, y]]); // prettier-ignore
    }
    if (of === 'cow') { this.whirl(x - 0.3 * B, by - 0.02 * L, 0.07 * L, 0.05 * L, 3); this.whirl(x + 0.35 * B, by + 0.03 * L, 0.06 * L, 0.05 * L, 3); for (let i = 0; i < 3; i++) this.line([[x - way * (0.05 + 0.04 * i) * L, by + 0.17 * L], [x - way * (0.05 + 0.04 * i) * L, by + 0.23 * L]], 0.7); } // prettier-ignore
    const t = x - way * B;
    this.pen.curve([[t, by - 0.04 * L], [t - way * 0.12 * L, by - (small ? 0.2 : -0.02) * L], [t - way * 0.14 * L, by + (small ? -0.33 : 0.2) * L]], this.thick); // prettier-ignore
  }
  flames(x, y, W, H) {
    for (let j = 0; j < 3; j++) {
      const l = [];
      for (let i = 0; i <= 12; i++) l.push([x + (i / 12 - 0.5) * W * (1 - 0.2 * j), y - (i % 2 ? H * (0.55 + 0.45 * this.r) * (1 - 0.25 * j) : 0.1 * H * this.r)]); // prettier-ignore
      this.line(l);
    }
  }
}
const who = (f, i = 0) => f.kin?.[i] ?? { tall: 1, cut: CUT.short };
export const SCENES = {
  // round and round
  scrawl(c) {
    const n = 2 + floor(3 * c.r);
    for (let i = 0; i < n; i++) c.whirl(0.25 + 0.5 * c.r, 0.2 + 0.35 * c.r, 0.1 + 0.16 * c.r, 0.08 + 0.13 * c.r, 3 + 5 * c.r, 1); // prettier-ignore
    for (let i = 0; i < 5; i++) { const [x, y] = [0.1 + 0.8 * c.r, 0.1 + 0.5 * c.r]; c.line([[x, y], [x + 0.3 * (c.r - 0.5), y + 0.3 * (c.r - 0.5)]]); } // prettier-ignore
  },
  // everybody in a row
  kin(c, f) {
    const l = (f.kin ?? []).slice(0, 7),
      n = max(1, l.length);
    c.sun();
    c.ground();
    l.forEach((p, i) => {
      const matters = p.me ? 1.35 : 1;
      c.person(p, (i + 0.65) / (n + 0.3) + c.off(0.02), GROUND + c.off(0.02), min(0.47, 0.6 / n ** 0.35) * min(1.15, max(0.45, p.tall * matters)), { up: p.me }); // prettier-ignore
    });
  },
  // one of them, and as large as the sheet
  one(c, f) {
    c.person(who(f), 0.5 + c.off(0.1), 0.7, 0.62);
    if (c.age > 6) c.ground(0.7);
  },
  house(c, f) {
    const s = c.h(3) < 0.5 ? 1 : -1;
    c.sun();
    c.ground();
    c.house(0.5 - s * 0.12, GROUND, 0.36);
    c.person({ ...who(f), me: 1 }, 0.5 + s * 0.24, GROUND, 0.26, { up: true });
    if (c.age > 5) c.tree(0.5 + s * 0.4, GROUND, 0.32);
  },
  beast(c, f) {
    const way = c.h(3) < 0.5 ? 1 : -1;
    c.sun();
    c.ground();
    c.beast(f.beast ?? 'dog', 0.5 - way * 0.1, GROUND, f.beast === 'hen' ? 0.38 : 0.5, way);
    if (c.age > 4.5 && c.r < 0.6) c.person({ ...who(f), me: 1 }, 0.5 - way * 0.4, GROUND, 0.27);
  },
  // themselves, grown up, with a spear, and somebody under the horse
  knight(c, f) {
    const way = c.h(3) < 0.5 ? 1 : -1,
      x = 0.5 - way * 0.06;
    c.beast('horse', x, GROUND, 0.44, way);
    c.person({ ...who(f), hat: null, she: 0, gown: 0 }, x - way * 0.02, GROUND - 0.2, 0.36, { up: true });
    c.line([[x - way * 0.2, 0.2], [x + way * 0.45, 0.48]]);
    c.line([[x + way * 0.45, 0.48], [x + way * 0.41, 0.43]]);
    c.line([[x + way * 0.45, 0.48], [x + way * 0.39, 0.485]]);
    if (c.age > 6) {
      // down he goes
      const y = 0.69;
      c.ring(x + way * 0.42, y - 0.02, 0.028);
      c.line([[x + way * 0.39, y - 0.01], [x + way * 0.24, y]]);
      for (const s of [-1, 1]) c.line([[x + way * 0.24, y], [x + way * 0.17, y + s * 0.02]]);
      c.line([[x + way * 0.34, y], [x + way * 0.31, y - 0.06]]);
    }
  },
  span(c, f) {
    const l = u => Array.from({ length: 13 }, (_, i) => [0.05 + (0.9 * i) / 12, 0.45 - u - 0.14 * sin((i / 12) * PI)]); // prettier-ignore
    c.sun();
    c.line(l(0));
    c.line(l(0.05));
    c.person(who(f), 0.45, 0.27, 0.2, { up: true });
    for (let j = 0; j < 3; j++) c.pen.curve(Array.from({ length: 19 }, (_, i) => [0.04 + (0.92 * i) / 18, 0.55 + 0.055 * j + (i % 2 ? 0.012 : -0.012)]), 0.8 * c.thick); // prettier-ignore
    const [x, y] = [0.3 + 0.4 * c.r, 0.585];
    c.ring(x, y, 0.045, 0.02);
    c.line([[x + 0.045, y], [x + 0.08, y - 0.02], [x + 0.08, y + 0.02], [x + 0.045, y]]);
  },
  mill(c, f) {
    c.sun();
    c.ground();
    const [x, y] = [0.45, 0.27];
    c.line([[x - 0.12, GROUND], [x - 0.07, 0.24], [x + 0.07, 0.24], [x + 0.12, GROUND]]); // prettier-ignore
    if (f.wind === 0) c.ring(x + 0.17, 0.5, 0.11);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.5 + c.off(0.3),
        [cx, cy] = f.wind === 0 ? [x + 0.17, 0.5] : [x, y],
        R = f.wind === 0 ? 0.11 : 0.23,
        [u, v] = [R * cos(a), R * sin(a)];
      c.line([[cx, cy], [cx + u, cy + v]]);
      if (f.wind !== 0) c.line([[cx + u, cy + v], [cx + u - 0.25 * v, cy + v + 0.25 * u], [cx + 0.3 * u - 0.25 * v, cy + 0.3 * v + 0.25 * u], [cx + 0.3 * u, cy + 0.3 * v]], 0.8); // prettier-ignore
    }
    c.person(who(f), 0.82, GROUND, 0.24);
  },
  // the day it burned
  blaze(c, f) {
    c.ground();
    c.house(0.42, GROUND, 0.32);
    c.flames(0.42, 0.42, 0.42, 0.34);
    (f.kin ?? [{ tall: 1 }]).slice(0, 3).forEach((p, i) => c.person(p, 0.73 + 0.1 * i, GROUND, 0.22 * max(0.5, p.tall), { up: true })); // prettier-ignore
  },
  // the day it went dark
  sun(c, f) {
    c.sun(true);
    c.ground();
    (f.kin ?? [{ tall: 1 }]).slice(0, 4).forEach((p, i) => c.person(p, 0.24 + 0.17 * i, GROUND, 0.32 * max(0.5, p.tall), { up: i % 2 === 0 })); // prettier-ignore
  },
  // what came at night: all of it is teeth
  dark(c, f) {
    const [x, y, r] = [0.36, 0.33, 0.23];
    c.ring(x, y, r, r * 0.85);
    c.whirl(x, y - 0.12, r * 0.9, 0.07, 5);
    for (const s of [-1, 1]) {
      c.ring(x + s * 0.09, y - 0.04, 0.032);
      c.dot(x + s * 0.09, y - 0.04);
      c.line([[x + s * 0.12, y - 0.17], [x + s * 0.19, y - 0.29], [x + s * 0.21, y - 0.1]]);
      for (let i = 0; i < 2; i++) c.line([[x + s * (0.07 + 0.09 * i), y + 0.17], [x + s * (0.08 + 0.1 * i), 0.68]]);
    }
    c.zigzag(x - 0.15, y + 0.08, x + 0.15, y + 0.08, 7, -0.045);
    c.line([[x - 0.15, y + 0.07], [x + 0.15, y + 0.07]]);
    c.person(who(f), 0.82, 0.68, 0.17, { up: true });
  },
  snow(c, f) {
    c.ground();
    c.person(who(f), 0.4, GROUND, 0.36);
    for (let i = 0; i < 34; i++) c.dot(0.04 + 0.92 * c.r, 0.04 + 0.52 * c.r);
  },
}; // prettier-ignore
export function scribble({ k = 1, age = 7, of = 'kin', f = {} }) {
  const c = new Child(floor(k) % 999983, age);
  (SCENES[age < 3.6 ? 'scrawl' : of] ?? SCENES.kin)(c, f);
  // a small one goes over it once more
  if (age < 5 && age >= 3.6 && c.r < 0.4) c.whirl(0.2 + 0.6 * c.r, 0.3, 0.1, 0.08, 3);
  return c.pen.done(A);
}
