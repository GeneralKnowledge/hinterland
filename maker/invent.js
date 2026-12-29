// Thinks up a thing for a need. There is no recipe for any object in here, only ways to carry, to close, to cover and to move something, each of
// which fits onto any other: rails to put things on (HOLDUPS), something on them that holds or is level or can be hung from, uprights, a roof. A maker
// tries a dozen combinations with what lies about, has each measured by the judge, puts right what fails, and keeps the one that suits them.
import { rng } from '../base/random.js';
import { MATTER, PLACES, FINDS } from './matter.js';
import { add, mix, sub, unit, cross, len, long } from './form.js';
import { Measured } from './judge.js';
import { ask, meets, tell, STUFF, WAYS } from './needs.js';

const { max, min, abs, PI, ceil, floor, round, sqrt } = Math,
  T = 0.022; // how thick boards are

// What one of the things lying about is: { what: 'door' }, or a piece on its own, { what: 'piece', form, size or L and R, of }.
export const kindOf = f => FINDS[f.what] ?? f;
// Collects pieces, and looks first whether something lying about will do.
class Bench {
  constructor(o, r) {
    Object.assign(this, { o, r, pieces: [], cost: 0, used: new Set() });
    this.place = PLACES[o.place];
    this.wood = this.place.wood[floor(r() ** 1.6 * this.place.wood.length)];
    this.light = this.place.wood.includes('pine') ? 'pine' : this.wood;
  }
  thick(job, v) {
    return v * (this.o.thick?.[job] ?? 1);
  }
  add(p) {
    this.pieces.push(p);
    return p;
  }
  // Something found that will do: test gives how well, 0 not at all.
  find(test) {
    let best = null,
      s = 0;
    for (const f of this.o.heap ?? []) {
      if (this.used.has(f)) continue;
      const k = test(kindOf(f), f) * (0.7 + 0.6 * this.r());
      if (k > s) {
        s = k;
        best = f;
      }
    }
    if (!best || this.r() > (this.o.thrift ?? 0.6) + 0.25) return null;
    this.used.add(best);
    this.cost += 0.3;
    return best;
  }
  pole(a, b, r, job, o = {}) {
    r = this.thick(job, r);
    const L = len(sub(b, a)),
      f = o.of ? null : this.find(k => k.form === 'pole' && k.L >= L * 0.98 && k.R >= r * 0.85 && k.R < r * 1.7 && k.L < L * 2 ? 1 / (1 + k.L - L) : 0); // prettier-ignore
    if (f) {
      const k = kindOf(f);
      return this.add({ form: 'pole', of: k.of, a, b, r: k.R, job, from: f, ...o });
    }
    this.cost += this.place.pole * (0.4 + L / 3) * (0.5 + r / 0.05);
    return this.add({ form: 'pole', of: r < 0.022 ? 'hazel' : this.wood, a, b, r, job, ...o });
  }
  cord(a, b, job = 'cord', o = {}) {
    this.cost += 0.2;
    return this.add({ form: 'cord', of: 'cord', a, b, r: 0.009, job, ...o });
  }
  stone(c, s, job, o = {}) {
    this.cost += this.place.stone * (0.25 + s[0] * s[1] * s[2] * 14);
    return this.add({ form: 'stone', of: 'stone', c, s, yaw: 0, job, ...o });
  }
  // Shuts a flat space. o: the corner it starts from, U: the way its boards run (from one support to the other), V: the way they follow on each other,
  // n: away from what they are fixed to. gap: how wide its gaps may be. over: by how much it may be too large. kinds: what may be used
  skin(
    o,
    U,
    V,
    n,
    job,
    { gap = 0, over = 0, kinds = ['board', 'pole', 'woven', 'hide', 'net'], air = false } = {},
  ) {
    const L = len(U),
      W = len(V),
      u = unit(U),
      v = unit(V),
      mid = add(add(o, U, 0.5), V, 0.5),
      f = this.find(k => {
        if (k.form === 'sheet')
          return (kinds.includes('hide') || (k.gap && kinds.includes('net'))) && !(job === 'floor') && (k.gap ?? 0) <= gap && k.size[0] >= L * 0.97 && k.size[1] >= W * 0.97 && k.size[0] < L * 2 ? 0.7 : 0; // prettier-ignore
        if (k.form !== 'panel' || k.gap > gap || (job === 'floor' && k.of === 'wicker')) return 0;
        const [a, b] = k.size,
          one = a >= L * 0.97 && b >= W * 0.95 ? 1 / (1 + (a - L) * 2 + (b - W) * 3) : 0,
          two = b >= L * 0.97 && a >= W * 0.95 ? 1 / (1 + (b - L) * 2 + (a - W) * 3) : 0;
        return max(one, two) * 1.6;
      });
    if (f) {
      const k = kindOf(f);
      if (k.form === 'sheet') return void this.sheet(o, U, V, n, job, { of: k.of, gap: k.gap, from: f });
      const [a, b] = k.size,
        along = a >= L * 0.97 && b >= W * 0.95 && (a - L <= b - W + 1 || b < L * 0.97),
        [l, w] = along ? [a, b] : [b, a],
        l2 = min(l, L + over * 2),
        w2 = min(w, W + over * 1.4), // what is too large for its place is sawn off
        c = add(mid, n, k.size[2] / 2),
        q = { form: 'panel', of: k.of, w: along ? w2 : l2, t: k.size[2], n, gap: k.gap, job, from: f, sawn: l2 < l - 0.02 || w2 < w - 0.02 }, // prettier-ignore
        d = along ? u : v,
        h = (along ? l2 : w2) / 2;
      return void this.add({ ...q, a: add(c, d, -h), b: add(c, d, h) });
    }
    const pr = this.place,
      area = L * W,
      price = { board: pr.board * 0.8 * area, pole: pr.pole * 1.6 * area, woven: pr.woven * area, hide: pr.hide * (0.3 + 0.4 * area), net: 2 * area, thatch: pr.thatch * area }, // prettier-ignore
      can = kinds.filter(
        k =>
          (k !== 'net' || gap >= 0.03) &&
          (k !== 'woven' || gap >= 0.01 || !air) &&
          (k !== 'pole' || gap >= 0.016),
      ),
      kind =
        can.sort((a, b) => price[a] * (0.5 + this.taste(a)) - price[b] * (0.5 + this.taste(b)))[0] ?? 'board';
    this.cost += price[kind] + 0.2;
    if (kind === 'hide' || kind === 'net')
      return void this.sheet(o, U, V, n, job, kind === 'net' ? { of: 'cord', gap: 0.03 } : { of: 'hide' });
    if (kind === 'woven')
      return void this.add({ form: 'panel', of: 'wicker', a: add(add(o, V, 0.5), n, 0.02), b: add(add(add(o, V, 0.5), U), n, 0.02), w: W, t: 0.035, n, gap: 0.009, job }); // prettier-ignore
    if (kind === 'thatch')
      return void this.add({ form: 'board', of: 'straw', a: add(add(o, V, 0.5), n, 0.05), b: add(add(add(o, V, 0.5), U), n, 0.05), w: W, t: 0.1, n, job }); // prettier-ignore
    const wide = kind === 'pole' ? 0.05 + 0.03 * this.r() : 0.13 + 0.1 * this.r(),
      g = gap < 0.01 ? 0 : gap * (0.45 + 0.4 * this.r()),
      N = max(1, round((W + g) / (wide + g))),
      w = (W - g * (N - 1)) / N;
    for (let i = 0; i < N; i++) {
      const at = add(o, v, i * (w + g) + w / 2),
        e = (this.r() - 0.3) * min(over, 0.07);
      if (kind === 'pole') {
        const r = min(w * 0.5, 0.045) * 1.08;
        this.add({ form: 'pole', of: r < 0.022 ? 'hazel' : this.wood, a: add(add(at, n, r), u, -e), b: add(add(add(at, U), n, r), u, e), r, job }); // prettier-ignore
      } else {
        const t = this.thick(job, T),
          old = this.o.heap && this.find(k => (k.single && k.size[0] >= L * 0.99 && k.size[1] >= w * 0.97 && k.size[1] < w * 1.6 && k.size[2] > t * 0.7 ? 1 : 0)); // prettier-ignore
        if (old) this.cost -= price.board / N;
        this.add({ form: 'board', of: old?.of ?? (job === 'floor' ? this.wood : this.light), from: old ?? undefined, a: add(add(at, n, t / 2), u, -e), b: add(add(add(at, U), n, t / 2), u, e), w, t, n, job }); // prettier-ignore
      }
    }
  }
  sheet(o, U, V, n, job, q) {
    const p = [o, add(o, U), add(add(o, U), V), add(o, V)].map(c => add(c, n, 0.006));
    this.add({ form: 'sheet', p, sag: abs(n[1]) > 0.5 ? 0.04 : 0, job, ...q });
  }
  drum(
    at,
    L,
    R,
    job,
    { of = this.wood, gap, tight, r = R, axis = [0, 1, 0], t = 0.02, form = 'drum', ...o } = {},
  ) {
    const f = form === 'drum' && of !== 'iron' && of !== 'straw' && !o.small && this.find(k => (k.form === 'drum' && k.L >= L * 0.85 && k.R >= R * 0.85 && k.R < R * 1.8 && k.L < L * 1.7 ? 1 : 0)); // prettier-ignore
    if (f) {
      const k = kindOf(f);
      return this.add({
        form,
        of: k.of,
        tight: true,
        a: at,
        b: add(at, axis, k.L),
        r: k.R,
        R: k.R,
        t: 0.022,
        job,
        from: f,
      });
    }
    this.cost += of === 'wicker' ? this.place.woven * 1.4 : of === 'clay' ? this.place.clay : of === 'straw' ? this.place.thatch : of === 'iron' ? 9 : this.place.drum; // prettier-ignore
    return this.add({ form, of, a: at, b: add(at, axis, L), r, R, t, gap, tight, job, ...o });
  }
  // How little somebody cares for a way of doing it: everybody has ways of their own, and neighbours share them.
  taste(k) {
    return (this.o.ways?.[k] ?? 0.5) + 0.35 * this.r();
  }
}
const pick = (r, L) => {
  // [[what, how likely], ...]
  let s = L.reduce((a, l) => a + l[1], 0) * r();
  for (const l of L) if ((s -= l[1]) <= 0) return l[0];
  return L.at(-1)[0];
};

// ------------------------------------------------------------------ what it stands on, hangs from or goes along on
// Each is given the place: two rails along x at z = ±g.z, their upper side at g.y, g.W by g.D the size of what comes on them; it draws whatever holds
// those rails up. `rails` may be made longer. Gives { posts: from how far down the four uprights go, back: true if z > 0 is a wall }.
const HOLDUPS = {
  ground: { y: [0, 0.14], say: 'on the ground', make: () => ({}) },
  dug: {
    y: [0.1, 3],
    say: 'on four posts dug in',
    uses: true,
    make: () => ({ posts: -0.42 }),
  },
  posts: {
    y: [0.08, 1.9],
    say: 'on four posts',
    uses: true,
    make(b, g) {
      // two crossed braces at each end, or one, keep it from folding up
      if (g.y > 0.3)
        for (const s of [-1, 1]) {
          const x = s * (g.W / 2 + g.rp * 2 + 0.012),
            z = g.D / 2 + g.rp;
          b.pole([x, 0.06, -z], [x, g.y * 0.92, z], 0.018, 'brace');
        }
      return { posts: 0 };
    },
  },
  legs: {
    y: [0.2, 1.5],
    say: 'on splayed legs',
    make(b, g) {
      const s = (g.o.splay ?? 0.16) * (0.4 + g.y),
        r = 0.028,
        z = g.D / 2 + b.thick('leg', r) * 0.9,
        three = g.o.three;
      for (const [x, e] of three
        ? [
            [-1, -1],
            [1, -1],
            [0, 1],
          ]
        : [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ])
        // prettier-ignore
        b.pole([x * (g.W / 2 + s), 0, e * (z + s)], [x * (g.W / 2 - 0.05), g.y - 0.005, e * z], r, 'leg');
      return {};
    },
  },
  crossed: {
    y: [0.35, 1.4],
    say: 'on crossed poles',
    make(b, g) {
      const r = 0.03,
        yc = g.y * 0.5,
        Z = g.z + g.rr + r * 1.1,
        k = (g.y - g.rr - yc) / Z;
      for (const x of [-1, 1])
        for (const s of [-1, 1]) {
          const X = x * (g.W / 2 - 0.08) + s * r * 0.95;
          b.pole([X, 0, (s * -yc) / k], [X, g.y + 0.06, (s * (g.y + 0.06 - yc)) / k], r, 'leg');
        }
      b.pole([-g.W / 2, yc - 0.045, 0], [g.W / 2, yc - 0.045, 0], 0.02, 'brace');
      return {};
    },
  },
  piles: {
    y: [0.12, 0.75],
    say: 'on piled stones',
    make(b, g) {
      const h = g.y - 2 * g.rr * 0.9,
        n = max(1, round(h / 0.15));
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          for (let i = 0; i < n; i++) {
            const last = i === n - 1 && n > 1,
              w = last ? 0.36 : 0.3 - 0.02 * i;
            b.stone([x * (g.W / 2 - 0.1) + 0.02 * (b.r() - 0.5), (h * (i + 0.5)) / n, z * g.z], [w, h / n + 0.006, w * 0.85], 'foot', { yaw: b.r() * 0.7 - 0.35 }); // prettier-ignore
          }
      return {};
    },
  },
  stump: {
    y: [0.25, 0.85],
    say: 'on a tree stump',
    fits: g => g.D < 0.75,
    make(b, g) {
      const r = min(0.3, max(0.17, g.z + 0.03));
      b.cost += 0.5;
      b.add({
        form: 'pole',
        of: 'oak',
        a: [0, -0.3, 0],
        b: [0, g.y - 2 * g.rr * 0.9, 0],
        r,
        job: 'stump',
        stout: true,
        grown: true,
      });
      return {};
    },
  },
  mast: {
    y: [0.7, 2.6],
    say: 'on one post',
    make(b, g) {
      const r = 0.075,
        y = g.y - g.rr * 1.85;
      b.pole([0, -0.7, 0], [0, y, 0], r, 'mast', { stout: true });
      for (const s of [-1, 1]) {
        b.pole(
          [s * r * 1.2, y - 0.045, -g.D / 2 - 0.03],
          [s * r * 1.2, y - 0.045, g.D / 2 + 0.03],
          0.03,
          'arm',
        );
        for (const z of [-1, 1])
          b.pole(
            [s * r * 0.7, max(0.1, g.y - 0.3 - g.W * 0.55), z * r * 0.6],
            [s * (g.W / 2 - 0.08), y + 0.01, z * g.z],
            0.022,
            'strut',
          );
      }
      return {};
    },
  },
  wall: {
    y: [0.4, 2.3],
    say: 'out from the wall of the house',
    back: true,
    make(b, g) {
      const y = g.y - g.rr * 1.8 - 0.024;
      for (const x of [-1, 1]) {
        const X = x * (g.W / 2 - 0.12);
        b.pole([X, y, g.D / 2 + 0.03], [X, y, -g.D / 2 - 0.02], 0.026, 'arm');
        b.pole(
          [X, max(0.05, y - g.D * 0.95), g.D / 2 + 0.03],
          [X, y - 0.03, -g.D / 2 + 0.08],
          0.024,
          'strut',
        );
      }
      return {};
    },
  },
  hung: {
    y: [0.5, 1.9],
    say: 'hung from a bough',
    over: 2.75,
    fits: g => g.top < 2.4 && !g.roof,
    make(b, g) {
      for (const x of [-1, 1])
        for (const z of [-1, 1]) b.cord([x * (g.W / 2 + 0.05), g.y - g.rr, z * g.z], [x * min(1.7, g.W / 2 + 0.06), 2.73, z * 0.05], 'cord', { r: 0.011 }); // prettier-ignore
      return {};
    },
  },
  // ---- those that go somewhere
  barrow: {
    moves: 'push',
    y: [0.3, 0.42],
    say: 'on a wheel, with two handles',
    make(b, g) {
      const f = b.find(k => (k.form === 'wheel' && k.R < 0.35 ? 1 : 0)),
        R = f ? kindOf(f).R : 0.24,
        x = -g.W / 2 - R - 0.05,
        Y = g.y - g.rr;
      g.rails = [x - 0.08, g.W / 2 + 0.1];
      b.add({ form: 'wheel', of: 'oak', c: [x, R, 0], axis: [0, 0, 1], R, t: 0.05, job: 'wheel', from: f });
      b.pole([x, R, -g.z - 0.03], [x, R, g.z + 0.03], 0.02, 'axle');
      if (abs(R - Y) > g.rr) for (const z of [-1, 1]) b.pole([x, min(R, Y) - 0.02, z * (g.z - g.rr - 0.014)], [x, max(R, Y) + 0.02, z * (g.z - g.rr - 0.014)], 0.018, 'strut'); // prettier-ignore
      for (const z of [-1, 1]) {
        b.pole(
          [g.W / 2 - 0.3, Y - 0.02, z * (g.z + g.rr + 0.016)],
          [g.W / 2 + 0.75, Y + 0.3, z * (g.z + g.rr + 0.05)],
          0.02,
          'handle',
        );
        b.pole(
          [g.W / 2 - 0.02, 0, z * (g.z - g.rr - 0.02)],
          [g.W / 2 - 0.02, Y + 0.02, z * (g.z - g.rr - 0.02)],
          0.022,
          'leg',
        );
      }
      if (!f) b.cost += 4;
      return {};
    },
  },
  cart: {
    moves: 'push',
    y: [0.4, 0.62],
    say: 'between two wheels',
    make(b, g) {
      const f = b.find(k => (k.form === 'wheel' && k.R > 0.35 ? 1 : 0)),
        R = f ? kindOf(f).R : 0.36,
        f2 = f && b.find(k => (k.form === 'wheel' && abs(k.R - R) < 0.02 ? 1 : 0)),
        Y = g.y - g.rr,
        z = g.D / 2 + g.rp * 2 + 0.06;
      for (const s of [-1, 1])
        b.add({
          form: 'wheel',
          of: 'oak',
          c: [0, R, s * z],
          axis: [0, 0, 1],
          R,
          t: 0.055,
          job: 'wheel',
          from: s < 0 ? f : f2,
        });
      b.pole([0, R, -z - 0.05], [0, R, z + 0.05], 0.03, 'axle');
      if (abs(R - Y) > g.rr + 0.03) for (const s of [-1, 1]) b.pole([0.045, min(R, Y) - 0.03, s * g.z], [0.045, max(R, Y) + 0.01, s * g.z], 0.024, 'strut'); // prettier-ignore
      g.rails = [-g.W / 2 - 0.05, g.W / 2 + 0.05];
      for (const s of [-1, 1]) b.pole([-g.W / 2 + 0.05, Y, s * (g.z + g.rr + 0.022)], [g.W / 2 + 0.9, Y + 0.12, s * (g.z + g.rr + 0.022)], 0.026, 'handle'); // prettier-ignore
      b.pole([g.W / 2 + 0.7, Y + 0.07, -g.z - 0.12], [g.W / 2 + 0.7, Y + 0.07, g.z + 0.12], 0.018, 'brace');
      for (const x of [-1, 1])
        b.pole([x * (g.W / 2 - 0.03), 0, 0], [x * (g.W / 2 - 0.03), Y + 0.02, 0], 0.022, 'prop');
      for (const x of [-1, 1])
        b.pole(
          [x * (g.W / 2 - 0.03) - 0.04, Y - 0.02, -g.z],
          [x * (g.W / 2 - 0.03) - 0.04, Y - 0.02, g.z],
          0.02,
          'brace',
        );
      if (!f) b.cost += 6;
      if (!f2) b.cost += 6;
      return {};
    },
  },
  sled: {
    moves: 'drag',
    y: [0.1, 0.3],
    say: 'on runners',
    make(b, g) {
      const r = 0.035;
      for (const s of [-1, 1]) {
        b.pole([-g.W / 2 - 0.1, r * 0.9, s * g.z], [g.W / 2 + 0.12, r * 0.9, s * g.z], r, 'runner');
        b.pole([g.W / 2 + 0.1, r * 0.9, s * g.z], [g.W / 2 + 0.38, r * 0.9 + 0.2, s * g.z], r, 'runner');
        if (g.y - g.rr * 2 > r * 2 + 0.02)
          for (const x of [-1, 1])
            b.pole(
              [x * (g.W / 2 - 0.08), r, s * g.z],
              [x * (g.W / 2 - 0.08), g.y - g.rr * 1.6, s * g.z],
              0.026,
              'leg',
            );
        b.cord([g.W / 2 + 0.37, r + 0.19, s * g.z], [g.W / 2 + 1.0, 0.45, s * 0.05], 'handle', {
          slack: 0.05,
        });
      }
      b.pole([g.W / 2 + 0.36, r + 0.17, -g.z - 0.04], [g.W / 2 + 0.36, r + 0.17, g.z + 0.04], 0.018, 'brace');
      return {};
    },
  },
  litter: {
    moves: 'two',
    y: [0.16, 0.3],
    say: 'between two long poles',
    make(b, g) {
      g.rails = [-g.W / 2 - 0.62, g.W / 2 + 0.62];
      g.railjob = 'handle';
      for (const x of [-1, 1])
        for (const z of [-1, 1]) b.pole([x * (g.W / 2 - 0.05), 0, z * (g.z - g.rr - 0.018)], [x * (g.W / 2 - 0.05), g.y - 0.01, z * (g.z - g.rr - 0.018)], 0.02, 'leg'); // prettier-ignore
      return {};
    },
  },
  backpack: {
    moves: 'back',
    y: [0.1, 0.16],
    say: 'on a frame for the back',
    fits: g => g.W < 0.8,
    make(b, g) {
      const z = g.D / 2 + 0.024,
        h = max(0.85, g.top + 0.05);
      for (const x of [-1, 1]) {
        b.pole([x * 0.16, 0, z], [x * 0.13, h, z], 0.02, 'frame');
        b.cord([x * 0.14, h - 0.12, z + 0.02], [x * 0.16, 0.24, z + 0.02], 'strap', {
          slack: 0,
          r: 0.014,
          of: 'hide',
        });
      }
      for (const y of [0.3, h - 0.1]) b.pole([-0.2, y, z + 0.034], [0.2, y, z + 0.034], 0.014, 'brace');
      return {};
    },
  },
  hand: { moves: 'hand', y: [0, 0.14], say: 'with a handle', make: () => ({}) },
};

// ------------------------------------------------------------------ the whole
// plan: { base, vessels: [], cover, ...sizes }. Draws it with a Bench and says what else has to be there for it to stand (a wall, a bough).
function build(q, plan, o, r) {
  const b = new Bench({ ...o, thick: plan.thick }, r),
    H = HOLDUPS[plan.base],
    rr = b.thick('rail', 0.03),
    rp = b.thick('post', 0.034),
    k = plan.size,
    B = q.bays.map((v, i) => sizeOf(v, plan.vessels[i], plan, k));
  if (q.tool) return tool(q.tool, plan, b);
  let W = max(...B.map(v => v.w)) + 2 * T,
    D = max(...B.map(v => v.d)) + 2 * T;
  // what lies low goes below, what has to be high above it
  const L = B.map((v, i) => ({ ...v, i, bay: q.bays[i], as: plan.vessels[i] })).sort(
      (x, y) => x.low - y.low || y.h - x.h,
    ),
    g = { W, D, rr, rp, z: D / 2 - rr, o: plan };
  let y = H.y[0],
    at = 0;
  for (const v of L) {
    const want =
      max(v.low + 0.02, at ? at + 0.14 : H.y[0]) +
      (at ? 0 : plan.lift * max(0, min(H.y[1], v.high) - max(H.y[0], v.low)));
    v.y = v.as === 'lines' ? want : max(want, v.low + 0.02);
    at = v.y + v.h + (v.bay.people ? 0.95 : v.as === 'level' ? 0.7 : 0);
  }
  y = L[0].y;
  if (y > H.y[1] + 0.05 && L[0].as !== 'lines') return null;
  const roof = plan.cover !== 'none' && plan.cover !== 'lid' && plan.cover !== 'hat' ? plan.cover : null,
    top = L.at(-1).y + L.at(-1).h,
    lone = L.length === 1 && !roof && ['drum', 'basket', 'log'].includes(L[0].as);
  Object.assign(g, { top, roof });
  if (H.fits && !H.fits(g)) return null;
  const fixed = [];
  if (H.back) fixed.push({ c: [0, 1.4, D / 2 + 0.13], a: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], h: [2.4, 1.6, 0.1], i: -1 }); // prettier-ignore
  if (H.over) fixed.push({ c: [0, H.over, 0], a: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], h: [2, 0.05, 0.07], i: -1 }); // prettier-ignore
  const hot = q.bays.some(v => v.hot),
    onGround = plan.base === 'ground' || plan.base === 'hand',
    F = 0.024; // floor
  if (hot) return fire(b, L[0], plan, fixed);
  // rails, unless it simply stands there
  const flatDown = onGround && (lone || (L[0].y < 0.05 && L[0].as === 'box')),
    first = L[0];
  let info = {};
  if (first.as === 'lines' && !['dug', 'posts', 'wall'].includes(plan.base)) return null;
  if (!flatDown && first.as !== 'lines') {
    g.y = max(
      first.y - (first.as === 'log' || first.as === 'drum' || first.as === 'sling' ? 0 : F),
      rr * 1.8,
    );
    if (onGround) g.y = rr * 1.8;
    info = H.make(b, g) ?? {};
    const [x0, x1] = g.rails ?? [-W / 2 - rp * 2 - 0.03, W / 2 + rp * 2 + 0.03];
    for (const s of [-1, 1])
      b.pole([x0, g.y - rr * 0.9, s * g.z], [x1, g.y - rr * 0.9, s * g.z], 0.03, g.railjob ?? 'rail');
    first.y = g.y;
  } else {
    g.y = 0;
    if (first.as === 'lines') {
      g.y = 0.3;
      info = H.make(b, { ...g, y: plan.base === 'posts' ? 0.9 : g.y }) ?? {};
      if (plan.base === 'wall') b.pieces.length = 0;
    } else first.y = 0;
  }
  // uprights: to nail walls to, to carry what is higher up, and the roof
  const need =
      L.some(v => v.as === 'box' || v.as === 'lines') || L.length > 1 || roof || info.posts !== undefined,
    // the roof slopes to the front or to the back
    rise = roof === 'shed' ? 0.3 * D + 0.1 : 0,
    bare = L.at(-1).as === 'level' && !roof && L.length === 1,
    tall = v =>
      v.bay.people ? 0.95 : v.as === 'level' ? 0.82 : v.as === 'lines' ? 0.07 : v.bay.shut ? 0.03 : 0.3,
    head = roof
      ? top + max(0.12, tall(L.at(-1)))
      : bare
        ? first.y - 0.005
        : top + (L.at(-1).as === 'lines' ? 0.08 : 0.01),
    foot = info.posts ?? (flatDown ? 0 : g.y ? g.y - rr * 1.8 : 0),
    front = head + (plan.steep < 0 ? 0 : rise),
    back = head + (plan.steep < 0 ? rise : 0);
  if (need && !(bare && info.posts === undefined))
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        b.pole([x * (W / 2 + rp * 0.95), foot, z * (D / 2 + rp * 0.95)], [x * (W / 2 + rp * 0.95), z < 0 ? front : back, z * (D / 2 + rp * 0.95)], 0.034, 'post'); // prettier-ignore
  for (const v of L) {
    if (v !== first && v.as !== 'lines') {
      // another pair of rails on the same uprights
      for (const s of [-1, 1])
        b.pole(
          [-W / 2 - rp * 2, v.y - rr * 0.9, s * g.z],
          [W / 2 + rp * 2, v.y - rr * 0.9, s * g.z],
          0.03,
          'rail',
        );
    }
    VESSELS[v.as](b, {
      ...v,
      W,
      D,
      F,
      g,
      rp,
      flat: flatDown && v === first,
      roof,
      plan,
      lid: v === L.at(-1) && !roof,
    });
  }
  if (roof) COVERS[roof](b, { W, D, rp, front, back, y: head, plan });
  const last = L.at(-1),
    cap = last.as === 'drum' || last.as === 'basket' ? last.cap : null;
  if (plan.cover === 'hat' && cap) {
    const R = cap.R * 1.45 + 0.08;
    b.drum([0, cap.y - 0.1, 0], cap.R * 0.9 + 0.2, R, 'roof', {
      of: 'straw',
      r: R,
      R: 0.05,
      t: 0.07,
      open: true,
    });
    // it rests on a cross laid over the mouth
    for (const a of [0, 1]) b.pole(a ? [-cap.R, cap.y + 0.012, 0] : [0, cap.y + 0.012, -cap.R], a ? [cap.R, cap.y + 0.012, 0] : [0, cap.y + 0.012, cap.R], 0.014, 'brace'); // prettier-ignore
  }
  if (plan.base === 'hand') {
    // something to hold it by, over the middle
    const t = cap && last.as !== 'box' ? { ...cap, R: cap.R - 0.008 } : { R: W / 2, y: top },
      h = t.y + min(0.3, 0.14 + t.R * 0.4),
      X = t.R + 0.004,
      Y = t.y - 0.06;
    b.pole([-X, Y, 0], [-X * 0.55, h, 0], 0.011, 'handle', { of: 'hazel' });
    b.pole([-X * 0.55, h, 0], [X * 0.55, h, 0], 0.013, 'handle', { of: 'hazel' });
    b.pole([X * 0.55, h, 0], [X, Y, 0], 0.011, 'handle', { of: 'hazel' });
  }
  if (q.press) lever(b, q.press, { top: last.cap?.y ?? top, R: last.cap?.R ?? 0.2 }, plan);
  return {
    pieces: b.pieces,
    cost: b.cost,
    used: b.used,
    fixed,
    at: H.back ? 'wall' : H.over ? 'bough' : null,
  };
}

// How large a bay has to be. low, high: where its floor may be.
function sizeOf(v, as, plan, k) {
  const low = v.y0 ?? (Array.isArray(v.y) ? v.y[0] + 0.02 : 0),
    high = Array.isArray(v.y)
      ? v.y[1] - 0.04
      : max(low + 0.05, v.kind === 'hang' ? low + 0.4 : min(low + 0.5, 1.4));
  if (v.kind === 'flat') return { w: (v.w + 0.04) * k, d: (v.d + 0.04) * k, h: 0.02, low, high };
  if (v.kind === 'hang') {
    const n = plan.rows;
    return {
      w: max(0.4, (v.m / n) * 1.02 * k + 0.12),
      d: max(0.3, (n - 1) * 0.3 + 0.12),
      h: v.drop + 0.04,
      low,
      high,
      n,
    };
  }
  const m3 = (v.litres / 1000) * k * 1.12;
  if (as === 'drum' || as === 'basket') {
    const R = max(0.09, (m3 / (PI * plan.slim)) ** (1 / 3)) + 0.02,
      h = m3 / (PI * (R - 0.02) ** 2) + 0.03;
    return { w: R * 1.7, d: R * 1.7, h, R, low, high };
  }
  if (as === 'log') {
    const R = max(0.12, (m3 / (1.3 * plan.slim * 2.2)) ** (1 / 3)) + 0.02,
      w = m3 / (0.5 * PI * (R - 0.025) ** 2) / 0.92 + 0.06;
    return { w, d: R * 1.5, h: R, R, low, high };
  }
  if (as === 'sling') {
    const w = (m3 / (plan.slim * 0.32)) ** (1 / 3) + 0.1;
    return { w, d: w * 0.8, h: 0.06, sag: min(w * 0.75, (m3 / (w * w * 0.8 * 0.33)) * 1.05), low, high };
  }
  if (v.area) {
    const w = sqrt(v.area * 1.12 * k * plan.long);
    return { w, d: (v.area * 1.12 * k) / w, h: v.h * (1.12 + 0.3 * (k - 1)), low, high };
  }
  const h = min(0.75, (m3 / plan.long) ** (1 / 3) * plan.slim * 1.1),
    w = max((m3 / h) * plan.long, (v.long ?? 0) ** 2) ** 0.5;
  return { w, d: m3 / h / w, h, low, high };
}

const VESSELS = {
  // Something level, and for sitting on perhaps a back to lean against.
  level(b, v) {
    const { W, D, F, y } = v,
      gap = v.bay.close ? 0 : 0.02;
    b.skin([-W / 2, y, -D / 2], [0, 0, D], [W, 0, 0], [0, 1, 0], 'floor', { gap, over: 0.12, kinds: v.bay.people || v.bay.close ? ['board'] : ['board', 'pole'] }); // prettier-ignore
    v.h = F;
  },
  // A floor and four sides, each of whatever there was.
  box(b, v) {
    const { W, D, F, y, h, bay } = v,
      gap = bay.g < 0.012 ? 0 : min(bay.g * 1.55, 0.09),
      f = v.flat && bay.what !== 'grain' && bay.what !== 'salt',
      y0 = y + (v.flat ? 0 : F);
    if (v.flat) {
      // it stands right on the ground, on two sleepers if the ground may not touch what is in it
      for (const s of [-1, 1])
        b.pole([-W / 2, 0.025, s * (D / 2 - 0.03)], [W / 2, 0.025, s * (D / 2 - 0.03)], 0.028, 'rail');
    }
    const Y = v.flat ? 0.05 : y;
    b.skin([-W / 2, Y, -D / 2], [0, 0, D], [W, 0, 0], [0, 1, 0], 'floor', { gap: bay.gentle ? 0.01 : gap * 0.8, kinds: gap < 0.02 ? ['board'] : ['board', 'pole', 'board'] }); // prettier-ignore
    const kinds =
        gap < 0.01 ? ['board', 'hide'] : ['board', 'pole', 'woven', 'hide', ...(bay.g > 0.04 ? ['net'] : [])],
      t = Y + 0.02,
      up = [0, h + (f ? 0 : 0.0), 0],
      o = { gap, kinds };
    b.skin([-W / 2 - v.rp, t, -D / 2], [W + 2 * v.rp, 0, 0], up, [0, 0, 1], 'wall', o);
    b.skin([-W / 2 - v.rp, t, D / 2], [W + 2 * v.rp, 0, 0], up, [0, 0, -1], 'wall', o);
    b.skin([-W / 2, t, -D / 2], [0, 0, D], up, [1, 0, 0], 'wall', o);
    b.skin([W / 2, t, -D / 2], [0, 0, D], up, [-1, 0, 0], 'wall', o);
    if (bay.shut || (v.lid && v.plan.cover === 'lid')) {
      const rain = v.plan.cover === 'lid' && bay.rain;
      b.skin([-W / 2, t + h, -D / 2], [0, 0, D], [W, 0, 0], [0, 1, 0], 'lid', { gap: rain ? 0 : gap, over: rain ? 0.08 : 0.03, kinds: rain ? ['board', 'thatch', 'hide'] : kinds }); // prettier-ignore
      // nothing falls through a lid that lies on something in the middle too
    }
    v.cap = { y: t + h, R: W / 2 };
  },
  drum(b, v) {
    const clay = v.R < 0.22 && b.taste('clay') < 0.55;
    const d = b.drum([0, v.y, 0], v.h, v.R, 'vessel', { of: clay ? 'clay' : undefined, r: clay ? v.R * 0.8 : v.R * (0.9 + 0.1 * b.r()), tight: true, t: clay ? 0.018 : 0.022 }); // prettier-ignore
    capped(b, v, d);
  },
  basket(b, v) {
    const d = b.drum([0, v.y, 0], v.h, v.R, 'vessel', { of: 'wicker', gap: 0.008, r: v.R * 0.85, t: 0.018 });
    capped(b, v, d);
  },
  log(b, v) {
    const g = v.g,
      f = b.find(k => (k.form === 'half' && k.R >= v.R * 0.85 && k.L >= v.w * 0.8 ? 1 : 0)),
      R = f ? kindOf(f).R : v.R,
      L = f ? kindOf(f).L : v.w,
      // it lies in between the two rails
      y = v.flat ? R : g.y - g.rr + sqrt(max(0.0004, (R + g.rr) ** 2 - g.z ** 2));
    if (!f) b.cost += b.place.drum * 0.8;
    b.add({
      form: 'half',
      of: f ? kindOf(f).of : b.wood,
      tight: true,
      a: [-L / 2, y, 0],
      b: [L / 2, y, 0],
      r: R,
      R,
      t: 0.028,
      up: [0, 1, 0],
      job: 'vessel',
      from: f,
    });
    if (v.flat)
      for (const s of [-1, 1]) b.stone([0.2 * s * L, 0.05, s * R * 0.72], [0.2, 0.13, 0.14], 'chock');
    v.cap = { y: y, R: R * 0.8 };
  },
  // A hide hung by its edges from the two rails and two more across them.
  sling(b, v) {
    const { W, g } = v,
      x = W / 2 - 0.03;
    for (const s of [-1, 1])
      b.pole([s * x, g.y + 0.018, -g.z - 0.05], [s * x, g.y + 0.018, g.z + 0.05], 0.022, 'rail');
    b.cost += b.place.hide;
    b.add({ form: 'sheet', of: 'hide', tight: true, p: [[-x, g.y + 0.04, -g.z], [x, g.y + 0.04, -g.z], [x, g.y + 0.04, g.z], [-x, g.y + 0.04, g.z]], sag: v.sag, job: 'vessel' }); // prettier-ignore
    v.cap = { y: g.y + 0.05, R: g.z };
  },
  // Bars or lines to hang things from.
  lines(b, v) {
    const { W, D, y, h, n } = v,
      H = y + h,
      thin = v.bay.kg / v.bay.m < 3 && b.taste('cord') < 0.6;
    for (const s of [-1, 1])
      b.pole([s * (W / 2 - 0.02), H, -D / 2 - 0.05], [s * (W / 2 - 0.02), H, D / 2 + 0.05], 0.022, 'arm');
    for (let i = 0; i < n; i++) {
      const z = n > 1 ? -D / 2 + 0.05 + ((D - 0.1) * i) / (n - 1) : 0;
      if (thin) b.cord([-W / 2 + 0.02, H + 0.028, z], [W / 2 - 0.02, H + 0.028, z], 'line', { slack: 0.02 });
      else b.pole([-W / 2 - 0.05, H + 0.034, z], [W / 2 + 0.05, H + 0.034, z], 0.016, 'line');
    }
  },
};
function capped(b, v, d) {
  v.cap = { y: d.b[1], R: d.R };
  if (!(v.bay.shut || v.plan.cover === 'lid')) return;
  const w = d.R * 1.9;
  b.skin([-w / 2, v.cap.y, -w / 2], [0, 0, w], [w, 0, 0], [0, 1, 0], 'lid', {
    gap: v.bay.rain ? 0 : 0.03,
    over: 0.1,
    kinds: ['board'],
  });
}

const COVERS = {
  // One slope, on two rafters that lie on the uprights.
  shed(b, { W, D, rp, front, back, plan }) {
    const e = 0.16 + (plan.eaves ?? 0),
      z = D / 2 + rp,
      s = (back - front) / (2 * z),
      r = 0.028,
      lift = r * 0.9;
    for (const x of [-1, 1])
      b.pole(
        [x * (W / 2 + rp), front - s * e + lift, -z - e],
        [x * (W / 2 + rp), back + s * e + lift, z + e],
        r,
        'rafter',
      );
    const n = unit([0, 1, -s]),
      X = W / 2 + rp * 2 + e * 0.7,
      o = add([-X, front - s * e + lift, -z - e], n, r * 0.9),
      V = [0, s * 2 * (z + e), 2 * (z + e)];
    if (W > 1.25) b.pole([0, front - s * e + lift, -z - e], [0, back + s * e + lift, z + e], r, 'rafter');
    if (W > 1.25) for (const [q, y] of [[-1, front], [1, back]]) b.pole([-W / 2 - rp * 2, y - 0.012, q * (z - rp * 0.4)], [W / 2 + rp * 2, y - 0.012, q * (z - rp * 0.4)], 0.024, 'plate'); // prettier-ignore
    b.skin(o, [2 * X, 0, 0], V, n, 'roof', {
      gap: 0,
      over: 0.2,
      kinds: ['board', 'thatch', 'hide', 'thatch'],
    });
  },
  // Bent rods with something drawn over them, like the tilt of a wagon.
  hoops(b, { W, D, rp, y, plan }) {
    const z = D / 2 + rp,
      n = max(2, round(W / 0.55) + 1),
      R = z,
      h = min(0.55, R) + 0.1,
      A = [0, 1, 2, 3, 4].map(i => [-Math.cos((i / 4) * PI) * R, y - 0.02 + Math.sin((i / 4) * PI) * h]),
      X = W / 2 + rp + (plan.eaves ?? 0);
    for (const s of [-1, 1])
      b.pole([-X - 0.05, y - 0.02, s * (z - 0.012)], [X + 0.05, y - 0.02, s * (z - 0.012)], 0.02, 'plate');
    for (let i = 0; i < n; i++) {
      const x = -X + (2 * X * i) / (n - 1);
      for (let j = 0; j < 4; j++)
        b.pole([x, A[j][1], A[j][0]], [x, A[j + 1][1], A[j + 1][0]], 0.012, 'hoop', { of: 'hazel' });
    }
    b.cost += b.place.hide * 1.6;
    const of = b.taste('hide') < 0.6 ? 'hide' : 'straw';
    for (let j = 0; j < 4; j++) {
      const m = mix([0, A[j][1], A[j][0]], [0, A[j + 1][1], A[j + 1][0]], 0.5),
        d = [0, A[j + 1][1] - A[j][1], A[j + 1][0] - A[j][0]],
        N = unit(cross(d, [-1, 0, 0])),
        s = N[1] < 0 ? -1 : 1,
        c = add(m, N, s * 0.016);
      b.add({ form: 'board', of, a: add(c, [-X - 0.05, 0, 0]), b: add(c, [X + 0.05, 0, 0]), w: len(d) + 0.02, t: of === 'hide' ? 0.012 : 0.035, n: N.map(v => v * s), job: 'roof' }); // prettier-ignore
    }
  },
};
// Around a fire nothing may burn: stones, clay or iron, low down or on a pier.
function fire(b, v, plan, fixed) {
  const h = plan.base === 'ground' ? 0.08 : 0.2 + plan.lift * 0.5,
    s = 0.5 + 0.12 * b.r();
  if (plan.vessels[0] === 'drum') {
    // a pot or an iron basket on legs
    const iron = b.taste('iron') < 0.5,
      R = 0.2 * plan.size,
      y = plan.base === 'ground' ? 0.16 : h + 0.1;
    b.drum(
      [0, y, 0],
      0.24,
      R,
      'vessel',
      iron ? { of: 'iron', gap: 0.03, r: R * 0.7, t: 0.012 } : { of: 'clay', r: R * 0.7, t: 0.025 },
    );
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 2 * PI + 0.5,
        c = [Math.cos(a), Math.sin(a)];
      if (iron)
        b.pole(
          [c[0] * R * 1.35, 0, c[1] * R * 1.35],
          [c[0] * R * 0.84, y + 0.1, c[1] * R * 0.84],
          0.011,
          'leg',
          { of: 'iron' },
        );
      else b.stone([c[0] * R * 0.62, y / 2, c[1] * R * 0.62], [0.17, y + 0.008, 0.15], 'foot', { yaw: -a });
    }
    b.cost += iron ? 6 : 0;
  } else {
    const n = max(1, round(h / 0.14));
    for (let i = 0; i < n; i++)
      b.stone([0, (h * (i + 0.5)) / n, 0], [s * (1 + 0.1 * (i === n - 1)), h / n + 0.006, s * 0.95], 'foot', {
        yaw: 0.25 * (b.r() - 0.5),
      });
    const m = 9,
      R = s * 0.42;
    for (let i = 0; i < m; i++) {
      const a = (i / m) * 2 * PI,
        w = ((2 * PI * R) / m) * 1.08;
      b.stone([Math.cos(a) * R, h + 0.075, Math.sin(a) * R], [0.09 + 0.03 * b.r(), 0.16, w], 'wall', {
        yaw: -a,
      });
    }
  }
  return { pieces: b.pieces, cost: b.cost, used: b.used, fixed, at: null };
}
// A long beam held down at one end, a stone at the other: what is under it near the held end is pressed many times over.
function lever(b, kg, { top, R }, plan) {
  const p = -max(0.45, R + 0.22),
    L = 1.5 + plan.lift * 1.1,
    y = top + 0.1,
    w = min(0.075, 0.04 + kg * 0.00004),
    need = (kg * 1.12 * -p) / L,
    s = (need / 2300) ** (1 / 3),
    r = b.thick('beam', w);
  b.stone([0, top + 0.05, 0], [R * 1.25, 0.1, R * 1.25], 'plunger');
  const beam = b.pole([p - 0.2, y + r * 0.9, 0], [L + 0.12, y + r * 0.9, 0], w, 'beam');
  beam.pivot = [p, y, 0];
  for (const z of [-1, 1])
    b.pole([p, -0.5, z * (r + 0.045)], [p, y + r * 1.8 + 0.16, z * (r + 0.045)], 0.045, 'post');
  b.pole([p, y + r * 1.8 + 0.03, -r - 0.14], [p, y + r * 1.8 + 0.03, r + 0.14], 0.032, 'pin');
  const n = s > 0.42 ? 2 : 1,
    e = n > 1 ? (need / 2 / 2300) ** (1 / 3) : s;
  for (let i = 0; i < n; i++) {
    const x = L - i * (e + 0.12),
      Y = max(e * 0.6 + 0.1, y - 0.35 - e);
    b.stone([x, Y, 0], [e, e * 1.0, e], 'weight', { yaw: 0.3 * i });
    for (const q of [-1, 1])
      b.cord([x + q * 0.03, y + r * 0.9, r * 0.9 * q], [x, Y + e / 2 - 0.02, q * 0.04], 'cord', { r: 0.013 });
  }
}
// Something on the end of a pole. It is drawn standing on its foot.
function tool(t, plan, b) {
  const L = t.up ? t.far * 0.62 : t.far * 1.04,
    r = 0.0165,
    one = 2.7;
  if (L <= one) b.pole([0, 0, 0], [0, L, 0], r, 'shaft');
  else {
    // no pole is long enough: two, bound together where they lie side by side
    b.pole([0, 0, 0], [0, L * 0.6, 0], r + 0.003, 'shaft');
    b.pole([0.031, L * 0.45, 0], [0.031, L, 0], r, 'shaft');
    for (const y of [0.47, 0.525, 0.58]) b.add({ form: 'drum', of: 'cord', a: [0.015, L * y, 0], b: [0.015, L * y + 0.03, 0], r: 0.036, R: 0.036, t: 0.006, open: true, job: 'lash' }); // prettier-ignore
  }
  const x = L <= one ? 0 : 0.031;
  if (t.holds) {
    const R = max(0.06, ((t.holds * 1.35 * plan.size) / 1000 / PI / plan.slim) ** (1 / 3)) + 0.012,
      h = (t.holds * 1.35 * plan.size) / 1000 / PI / (R - 0.012) ** 2 + 0.02,
      side = -(R + r * 0.95);
    if (t.hot) b.drum([x, L - h * 0.5, side], h, R, 'vessel', { of: b.taste('iron') < 0.6 ? 'iron' : 'clay', r: R * 0.85, R, t: 0.012, small: true });
    else if (t.stuff === 'dye') b.drum([x, L - h * 0.5, side], h, R, 'vessel', { of: b.taste('clay') < 0.5 ? 'clay' : b.wood, tight: true, r: R * 0.95, t: 0.012, small: true }); // prettier-ignore
    else b.drum([x, L - h * 0.7, side], h, R, 'vessel', { of: b.taste('net') < 0.5 ? 'cord' : 'wicker', gap: 0.016, r: R * 0.7, t: 0.01, small: true }); // prettier-ignore
    if (t.up) {
      const n = 4;
      for (let i = 0; i < n; i++) {
        const a = PI * (1.15 + (0.7 * i) / (n - 1)); // a few teeth on the far side, to part the apple from the twig
        b.pole([x + Math.cos(a) * R * 0.97, L + h * 0.2, side + Math.sin(a) * R * 0.97], [x + Math.cos(a) * R * 0.8, L + h * 0.3 + 0.07, side + Math.sin(a) * R * 0.8], 0.006, 'tooth', { of: 'hazel' }); // prettier-ignore
      }
    }
    if (t.hot) b.pole([x, L - h * 0.5 - 0.25, 0.022], [x, L - 0.0, -0.004], 0.008, 'socket', { of: 'iron' });
  } else if (t.hook) {
    const iron = b.taste('iron') < 0.6 ? 'iron' : 'oak',
      e = iron === 'iron' ? 0.008 : 0.015;
    if (iron === 'iron') b.cost += 2;
    for (let i = 0; i < 1 + floor(plan.slim * 2.4); i++) {
      const a = i * 2.1,
        c = [Math.sin(a), Math.cos(a)];
      b.pole([x + c[0] * r, L - 0.03, c[1] * r], [x + c[0] * 0.13, L - 0.09, c[1] * 0.13], e, 'tooth', {
        of: iron,
      });
      b.pole([x + c[0] * 0.13, L - 0.09, c[1] * 0.13], [x + c[0] * 0.15, L - 0.22, c[1] * 0.15], e, 'tooth', {
        of: iron,
      });
    }
  } else if (t.comb) {
    const w = 0.4 + 0.3 * plan.slim,
      n = 5 + floor(5 * b.r());
    b.pole([x - w / 2, L - 0.02, -r * 1.6], [x + w / 2, L - 0.02, -r * 1.6], 0.018, 'head');
    for (let i = 0; i < n; i++) b.pole([x - w / 2 + 0.03 + ((w - 0.06) * i) / (n - 1), L - 0.02, -r * 1.8], [x - w / 2 + 0.03 + ((w - 0.06) * i) / (n - 1), L - 0.07, -r * 1.8 - 0.15], 0.008, 'tooth', { of: 'hazel' }); // prettier-ignore
  } else {
    b.skin([x - 0.24, L - 0.14, -r * 0.95], [0.48, 0, 0], [0, 0.2, 0], [0, 0, -1], 'blade', {
      kinds: ['board'],
    });
    for (const s of [-1, 1])
      b.pole([x, L - 0.36, -r * 0.5], [x + s * 0.18, L - 0.1, -r * 0.6], 0.01, 'strut');
  }
  return { pieces: b.pieces, cost: b.cost, used: b.used, fixed: [], at: null };
}

// ------------------------------------------------------------------ thinking it up
function idea(q, o, r) {
  const w = k => 0.25 + (1 - (o.ways?.[k] ?? 0.5)) * 1.2, // what one is used to comes to mind first
    vessels = q.bays.map(v => {
      if (v.kind === 'flat') return 'level';
      if (v.kind === 'hang') return 'lines';
      if (v.hot) return pick(r, [['stones', 1], ['drum', 1]]); // prettier-ignore
      if (v.tight) return pick(r, [['drum', w('drum')], ['log', w('log')], ['sling', w('sling') * (v.litres > 60 ? 0.2 : 0.8)]]); // prettier-ignore
      if (v.alive) return v.area < 0.3 && r() < 0.35 ? 'basket' : 'box';
      return pick(r, [['box', w('box') * 1.3], ['basket', v.g > 0.012 && v.litres < 140 ? w('basket') : 0], ['drum', v.litres < 200 ? w('drum') * 0.7 : 0]]); // prettier-ignore
    }),
    low = max(...q.bays.map(v => v.y0 ?? (Array.isArray(v.y) ? v.y[0] : 0)).slice(0, 1), 0),
    rain = q.bays.some(v => v.rain),
    lines = vessels.includes('lines'),
    round = vessels.length === 1 && (vessels[0] === 'drum' || vessels[0] === 'basket'),
    bases = Object.entries(HOLDUPS)
      .filter(([k, h]) => {
        if (q.press) return ['piles', 'stump', 'ground', 'dug'].includes(k);
        if (q.way) return h.moves === q.way || (q.way === 'push' && h.moves === 'push');
        if (h.moves) return false;
        if (q.bays[0]?.hot) return k === 'ground' || k === 'piles';
        if (lines && q.bays.length === 1) return ['dug', 'posts'].includes(k);
        if (k === 'stump' && !(o.has?.stump ?? true)) return false;
        if (k === 'wall' && !(o.has?.wall ?? true)) return false;
        if (k === 'hung' && (!(o.has?.bough ?? true) || q.demands.some(d => d.k === 'steady'))) return false;
        return h.y[1] >= low;
      })
      .map(([k]) => [k, w(k) * ((k === 'dug' || k === 'posts') && !lines ? 0.6 : 1)]);
  return {
    vessels,
    base: pick(r, bases),
    cover: rain ? pick(r, [['shed', w('shed')], ['hoops', w('hoops') * 0.8], ['lid', vessels.length === 1 && !q.bays[0].gentle && !lines && vessels[0] !== 'level' && vessels[0] !== 'log' && vessels[0] !== 'sling' ? w('lid') * 0.9 : 0], ['hat', round ? 1.2 * w('hat') : 0]]) : 'none', // prettier-ignore
    size: 1,
    slim: 0.55 + 1.3 * r() ** 1.4,
    long: 1 + 1.1 * r(),
    lift: r(),
    rows: 1 + floor(r() * 3.6),
    steep: r() < 0.5 ? -1 : 1,
    three: r() < 0.3,
    thick: {},
    splay: 0.12 + 0.12 * r(),
  };
}
// Puts right what the judge found wrong; false if there is nothing to be done about it.
function mend(plan, bad, m) {
  let any = false;
  for (const s of bad) {
    if (s.k === 'strong') {
      const j = m.pieces[s.i]?.job;
      plan.thick[j] = (plan.thick[j] ?? 1) * 1.28;
      any = plan.thick[j] < 3.2;
    } else if (s.k === 'hold' || s.k === 'hang') {
      plan.size *= min(1.5, max(1.06, 1.02 / max(0.3, s.how)));
      any = plan.size < 3;
    } else if (s.k === 'stands') {
      plan.splay += 0.12;
      if (plan.base === 'posts') plan.base = 'dug';
      plan.three = false;
      any = plan.splay < 0.7;
    } else if (s.k === 'dry') {
      plan.eaves = (plan.eaves ?? 0) + 0.1;
      any = plan.eaves < 0.6;
    } else if (s.k === 'above' || s.k === 'reach') {
      plan.lift = min(1.2, plan.lift + 0.2);
      any = plan.lift < 1.2;
    } else if (s.k === 'flat') {
      plan.size *= 1.12;
      any = plan.size < 1.6;
    } else return false;
  }
  return any;
}

// need: see needs.js. who: { seed, place, heap: what lies about [{ what, id, past }], thrift 0..1: how gladly old things are taken, means 0..1,
// ways: { box: 0 loves it .. 1 never thinks of it } }. Gives the thing, or null:
//   { need, pieces, plan, cost, works, list: what the judge says, tried, worked, kilos, at: 'wall' | 'bough' | null, used: [...], turns: how often it was put right }
export function invent(need, who, { tries = 14 } = {}) {
  const q = ask(need),
    r = rng(who.seed ?? 0.5),
    o = { place: 'forest', thrift: 0.6, means: 0.4, ...who },
    all = [];
  let tried = 0;
  const L = [];
  // somebody who has found nothing yet goes on thinking
  for (let i = 0; i < (all.length ? tries : tries * 3); i++) {
    const plan = idea(q, o, r),
      s = r();
    let turns = 0;
    for (; turns < 6; turns++) {
      const t = build(q, plan, o, rng(s));
      if (!t) break;
      if (!turns) tried++;
      const m = new Measured(t.pieces, t.fixed),
        j = meets(q, m),
        bad = j.list.filter(v => !v.ok);
      if (!bad.length) {
        all.push({ ...t, plan: { ...plan }, ...j, kilos: m.kilos, turns, s });
        break;
      }
      if (turns === 5 || !mend(plan, bad, m)) {
        L.push({ base: plan.base, vessels: plan.vessels, cover: plan.cover, bad: bad.map(v => v.say) });
        break;
      }
    }
  }
  if (!all.length) return { need, works: false, tried, worked: 0, failed: L, pieces: [], list: [] };
  // the poor count hours, the well off look at what they like
  for (const t of all)
    t.love = -t.cost * (1.1 - o.means) * 0.6 + (4 + 5 * o.means) * r() - 5 * (o.ways?.[t.plan.base] ?? 0.5);
  all.sort((a, b) => b.love - a.love);
  const t = all[0];
  if (o.means < 0.75) spare(t, q);
  return { need, ...t, used: [...t.used], tried, worked: all.length, failed: L, others: all.slice(1) };
}
// Leaves out whatever it can do without.
function spare(t, q) {
  const JOBS = ['brace', 'strut', 'leg', 'prop', 'post'];
  let left = 9;
  for (const job of JOBS)
    for (let i = t.pieces.length - 1; i >= 0 && left > 0; i--) {
      if (t.pieces[i].job !== job) continue;
      left--;
      const p = t.pieces.filter((_, k) => k !== i),
        m = new Measured(p, t.fixed),
        j = meets(q, m);
      if (j.works && j.bear.tip > 11 && j.bear.worst.use < 0.75)
        Object.assign(t, { pieces: p, ...j, kilos: m.kilos, spared: (t.spared ?? 0) + 1 });
    }
}

// ------------------------------------------------------------------ what it is called
export const short = t => {
  const v = title(t, true).replace(/^./, c => c.toLowerCase());
  return v;
};
export const a = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
const AS = {
  box: 'box',
  drum: 'vessel',
  basket: 'basket',
  log: 'trough',
  sling: 'hide',
  level: 'table',
  lines: 'rack',
  stones: 'hearth',
};
export function title(t, brief = false) {
  if (!t.works) return 'Nothing';
  const q = t.need,
    s = STUFF[q.what],
    v = t.plan.vessels[0];
  if (q.do === 'reach') return brief ? 'Long pole' : `Pole to ${tell(q)}`;
  if (s?.hot) return v === 'drum' ? 'Fire basket' : 'Hearth';
  const one = { sit: 'Seat', sit_two: 'Bench', lie: 'Bed', climb: 'Step', eat: 'Table', chop: 'Chopping table', knead: 'Kneading table', gut: 'Gutting table', sell: 'Stall table' }[q.what], // prettier-ignore
    word = { apples: 'Apple', turnips: 'Turnip', eggs: 'Egg', hens: 'Hen', geese: 'Goose', rabbits: 'Rabbit', piglets: 'Piglet', lamb: 'Lamb', live_fish: 'Fish', herbs: 'Herb', skins: 'Skin', tools: 'Tool', nets: 'Net', washing: 'Washing', stones: 'Stone' }[q.what] ?? (s && s.say[0].toUpperCase() + s.say.slice(1)), // prettier-ignore
    what = q.what === 'baby' ? 'Cradle' : (one ?? `${word} ${q.do === 'press' ? 'press' : AS[v]}`),
    top = {
      shed: 'with a roof',
      hoops: 'under hoops',
      lid: 'with a lid',
      hat: 'under a straw hat',
      none: '',
    }[t.plan.cover],
    also = q.also
      ? `, also ${tell(q.also)
          .split(',')[0]
          .replace(/^have |^/, m => (m ? '' : 'to '))}`
      : '';
  if (brief) return what;
  return `${what} ${HOLDUPS[t.plan.base].say}${top ? ' ' + top : ''}${also}`.replace(
    'on the ground with a lid',
    'with a lid',
  );
}
export { HOLDUPS, WAYS, MATTER, long };
