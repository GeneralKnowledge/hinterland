// One person's own way through a store of key poses (medleys.js). Every part of the body has a course of its own: which pose comes next, how long it takes, how
// long it stays, and whether they get there at all or turn to another half-way. All of it follows from who they are, so they always do the same again, and no
// two do the same at once. What it gives is where hips, hands and feet should be; acting.js makes a body of that.
import { MEDLEYS } from './medleys.js';
import { hash } from './random.js';

const { sin, cos, min, max, PI, hypot } = Math,
  smooth = u => ((u = max(0, min(1, u))), u * u * (3 - 2 * u)),
  mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k),
  unit = v => {
    const l = hypot(...v) || 1;
    return v.map(e => e / l);
  };
// How far the ground goes by in one round of crawling, for somebody 1.8 m tall; DRAGS in moves.js is the same.
export const ROUND = 0.42;

// One part of the body on its way through its poses. choose(n): the nth, as a list of numbers or a name.
class Course {
  constructor(id, salt, choose, [short, long], quick = false) {
    this.quick = quick; // its numbers are metres
    this.r = n => hash(id, n, salt);
    this.choose = choose;
    this.short = short;
    this.long = long;
    this.n = 0;
    // everybody is somewhere in the middle of it when it begins
    this.b = choose(this.n++, null);
    this.#next(-this.r(3) * long);
  }
  #next(t) {
    const { r, short, long } = this,
      n = this.n++,
      k = n * 5;
    this.a = this.b;
    const to = this.choose(n, this.a);
    // often they do not get all the way: something hurts, and they turn to something else
    const far = r(k + 11) < 0.45 ? 0.45 + 0.5 * r(k + 12) : 1;
    this.b = Array.isArray(to) && Array.isArray(this.a) ? mix(this.a, to, far) : to;
    this.t0 = t;
    // a long way takes longer
    const way = !this.quick ? 0 : Array.isArray(this.b) && Array.isArray(this.a) ? hypot(...this.b.map((v, i) => v - this.a[i])) : 0.9; // prettier-ignore
    this.t1 = t + max(way * 0.42, short + (long - short) * r(k + 13) ** 2);
    this.t2 = this.t1 + (r(k + 14) < 0.4 ? 0 : (long - short) * 1.3 * r(k + 14) ** 3);
  }
  // [from, to, how far between]
  at(t) {
    while (t > this.t2) this.#next(this.t2);
    return [this.a, this.b, smooth((t - this.t0) / (this.t1 - this.t0))];
  }
  numbers(t) {
    const [a, b, k] = this.at(t);
    return mix(a, b, k);
  }
}

export class Medley {
  // kind: of MEDLEYS. sore: { part, side: -1 left, 1 right, cut, lost }, where they are hurt, or nothing.
  // lost: arms and legs they had lost long before, as frail.js has them: no weight on them, and no use of them.
  constructor(kind, id, sore = {}) {
    this.M = MEDLEYS[kind];
    this.kind = kind;
    this.id = id;
    this.part = sore.part ?? 'none';
    // whoever is hurt on one side lies and leans so that it is not in the way
    const own = hash(id, 1, 977) < 0.5 ? -1 : 1;
    this.sore = sore.side || own;
    this.cut = sore.cut ? this.sore : 0;
    const gone = (what, x) => !!sore.lost?.some(l => l.what === what && l.side === x);
    this.armless = [-1, 1].map(x => x === this.cut || gone('arm', x));
    this.legless = [-1, 1].map(x => gone('leg', x));
    this.out = {};
    this.weak = 0;
    const M = this.M;
    this.pace = 0.8 + 0.55 * hash(id, 2, 977);
    // how they are made: a little crooked, this way or that
    this.slant = M.stands ? 0 : 0.3 * (hash(id, 4, 977) - 0.5);
    this.tall = M.crawl === 'fours' || M.kneels ? 0.9 + 0.2 * hash(id, 6, 977) : 1;
    this.reach = /fours|elbow/.test(M.crawl) ? 0.26 : 0.05;
    this.own = Array.from({ length: 8 }, (_, i) =>
      M.stands || M.narrow || !(M.kneels || this.reach > 0.1) ? 0 : hash(id, i, 996) - 0.5,
    );
    this.size = 0.88 + 0.24 * hash(id, 3, 977);
    const { part } = this,
      limb = part === 'arm' || part === 'leg',
      course = (salt, list, make, slow = 1) =>
        new Course(id, 1000 + salt, (n, was) => make(this.#pick(list, n, salt), n, was), M.pace.map(v => v * slow), salt > 2); // prettier-ignore
    // which side is up for somebody on their side: not the one that hurts
    this.side = limb ? -this.sore : own;
    const turned = n => (M.sided ? this.side : hash(id, n, 981) < 0.5 ? -1 : 1);
    this.trunk = course(
      1,
      M.trunk,
      (p, n) => {
        let s = turned(n);
        // no weight on an arm that is hurt
        const spared = part === 'arm' ? this.sore : this.armless[0] ? -1 : this.armless[1] ? 1 : 0;
        if (spared && p.prop && p.prop !== 'both') s = p.prop === 'L' ? spared : -spared;
        const X = (v, k = 0) => [v[0] * s + k, v[1], v[2]],
          on = p.on ?? (kind === 'belly' ? [-0.3, 0, 0.6] : [-0.36, 0, -0.35]),
          left = p.prop === 'both' || p.prop === (s > 0 ? 'L' : 'R'),
          right = p.prop === 'both' || p.prop === (s > 0 ? 'R' : 'L'),
          x =
            Math.abs(on[0]) *
            (this.reach > 0.1 ? 0.8 + 0.55 * hash(id, n, 995) : 1) *
            (p.prop === 'R' && M.sided ? -1 : 1);
        return [
          p.hips * this.tall, ...X(p.up, this.slant), ...X(p.front, -0.6 * this.slant), p.bend[0], p.bend[1] * s, p.bend[2] * s,
          left && spared >= 0 && !this.armless[0] ? 1 : 0, -x, 0, on[2] + this.reach * (hash(id, n, 982) - 0.5),
          right && spared <= 0 && !this.armless[1] ? 1 : 0, x, 0, on[2] + this.reach * (hash(id, n, 983) - 0.5),
        ]; // prettier-ignore
      },
      1.25,
    );
    this.head = course(2, M.head, (p, n) => {
      const s = hash(id, n, 984) < 0.5 ? -1 : 1;
      return [p.v[0], p.v[1] * s, p.v[2] * s];
    });
    this.hands = [-1, 1].map((x, i) => {
      // an arm that hurts is held; the other one holds it, most of the time
      const bad = part === 'arm' && this.sore === x;
      if (bad && this.cut) return course(5, M.hand, (_, n) => this.#raised(x, n), 0.8);
      return course(3 + i, M.hand, (p, n) => {
        if (bad) p = M.hand[(n * 7 + 1) % M.hand.length].v === 'wound' ? { v: 'belly' } : typeof p.v === 'string' ? { v: 'belly' } : p; // prettier-ignore
        return typeof p.v === 'string' ? p.v : this.#spot(p.v, x, n, 0.1);
      });
    });
    this.feet = [-1, 1].map((x, i) => {
      const bad = part === 'leg' && this.sore === x;
      if (!bad) return course(6 + i, M.foot, (p, n) => this.#spot(p.v, x, n, 0.07), M.stands ? 1 / (M.steps ?? 1) : 1.1); // prettier-ignore
      // a leg that hurts is hardly moved: stretched out, or a little bent
      const f = M.foot.map(p => p.v).sort((a, b) => Math.abs(b[2]) - Math.abs(a[2]))[0];
      return course(8, M.foot, (_, n) => this.#spot([f[0] + 0.05, f[1], f[2] * (0.86 + 0.14 * hash(id, n, 985))], x, n, 0.05), 2); // prettier-ignore
    });
    // how they get along: arms one after the other or nearly together, wide or close, the back up or down, one leg pushing, the other, both or none
    this.style = new Course(id, 1009, n => {
      const h = k => hash(id, n * 8 + k, 986);
      return [0.35 + 0.3 * h(0), h(1), h(2), h(3), h(4)];
    }, [3, 9]); // prettier-ignore
    this.push = [-1, 1].map(x =>
      (part === 'leg' && this.sore === x) || this.legless[x < 0 ? 0 : 1]
        ? 0
        : hash(id, 5 + x, 987) < 0.7
          ? 1
          : 0.15,
    );
  }
  #pick(list, n, salt) {
    const { part, weak, id } = this,
      w = p => {
        const w = p[part] ?? p.any ?? 1;
        return p.weak !== undefined ? w + (p.weak - w) * weak : w;
      };
    let sum = 0;
    for (const p of list) sum += w(p);
    let k = hash(id, n * 3 + 1, salt * 31 + 988) * sum;
    for (const p of list) if ((k -= w(p)) <= 0) return p;
    return list[0];
  }
  // A place of a pose for this side of this person, this time.
  #spot(v, x, n, loose) {
    const h = k => (hash(this.id, n * 4 + k, 989 + x) - 0.5) * 2 * loose,
      across = this.M.sided ? this.side : x;
    return [
      v[0] * across * this.size + h(0),
      max(0, v[1] + (v[1] > 0.1 ? h(1) : 0)),
      v[2] * this.size + h(2),
    ];
  }
  // What is left of an arm is held up, and looked at, and held up again.
  #raised(x, n) {
    const h = k => hash(this.id, n * 4 + k, 990),
      ahead =
        { back: -0.55, belly: 0.75, curled: 0.55, sits: 0.25, fours: 0.5, elbow: 0.6, folded: 0.5 }[
          this.kind
        ] ?? 0.1,
      high = this.M.stands || this.kind === 'sits' ? 1.35 : 0.85;
    return h(0) < 0.75
      ? [x * (0.12 + 0.3 * h(1)), high - 0.2 * h(2), ahead + 0.3 * (h(3) - 0.5)]
      : [x * 0.4, 0.2, ahead * 0.6];
  }
  // Where everything should be, t seconds of their own time in. how: { weak: 0 to 1, how little life there is left; limp: 0 to 1, how far it has gone out of
  // them; round: how many rounds they have crawled, moves: 0 to 1, whether they do; asks: 0 to 1, a hand up to somebody; behind: whoever lies curled with the head
  // that way; clock: their own time, for whom it does not go by evenly (plight.js); pang: 0 to 1, how much it hurts just now; still: they hold their breath }.
  now(t, { weak = 0, limp = 0, round = 0, moves = 0, asks = 0, clock, pang = 0, still: hush = 0 } = {}) {
    this.weak = weak;
    const { M, out, id, kind } = this,
      T = clock === undefined ? t * this.pace * (1 - 0.45 * weak) : clock * this.pace,
      lively = (1 - limp) * (1 - 0.9 * hush),
      drift = (n, k) => (sin(t * (0.7 + 0.5 * hash(id, n, 991)) * 2 + n * 2.1 + id) + sin(t * (1.9 + hash(id, n, 992)) + n)) * 0.5 * k * lively * (1 + 0.8 * pang), // prettier-ignore
      q = this.trunk.numbers(T),
      still = 1 - 0.9 * limp;
    const own = this.own;
    let bend = [q[7] + 20 * own[0], q[8] + 14 * own[1], q[9] + 24 * own[2]],
      up = unit([q[1], q[2], q[3]]),
      high = q[0];
    const props = [q[10], q[14]].map(v => smooth(v) * (1 - limp) * (1 - moves)),
      on = [
        [q[11], q[12], q[13]],
        [q[15], q[16], q[17]],
      ],
      breath = sin(t * (2.6 + 1.6 * hash(id, 7, 993)) * (1 + 0.4 * (1 - weak)) + id);
    let front = unit([q[4], q[5], q[6]]);
    bend[0] += (M.stands ? 0.8 : 2.4 - 1.8 * hush + 2 * pang) * breath * (1 - limp) + drift(1, 2);
    bend[2] += drift(2, 3);
    const head = this.head.numbers(T);
    head[0] += drift(3, 5) + 24 * own[3];
    head[2] += drift(4, 6) + 40 * own[4];
    // it comes over them: round whatever hurts, or, for somebody on their back or their knees, away from it; the teeth together and the head back, or down
    if (pang > 0.01) {
      const away = (kind === 'back' && this.part !== 'belly') || kind === 'kneels' || kind === 'fours';
      const jerk = sin(t * (9 + 3 * hash(id, 8, 994))) * sin(t * 1.7 + id);
      bend[0] += pang * ((away ? (kind === 'fours' ? 16 : -15) : 17) + 3 * jerk);
      bend[2] += pang * 9 * (hash(id, 9, 994) - 0.5 + 0.5 * jerk);
      head[0] += pang * ((hash(id, 10, 994) < 0.5 ? -24 : 16) - head[0] * 0.5 + 4 * jerk);
      if (kind === 'back' && this.part !== 'leg' && this.part !== 'belly') high += 0.05 * pang;
    }
    if (limp) {
      // the strength goes out of them: what was up comes down, wherever it was
      if (kind !== 'sits') up = unit([up[0], up[1] * (1 - limp) + 0.02 * limp, up[2]]);
      bend = bend.map((v, i) => v * (1 - 0.6 * limp * (i ? 0.5 : 1)));
      high += ((kind === 'curled' ? 0.15 : 0.13) - high) * limp;
      head[0] *= still;
    }
    const hands = this.hands.map((c, i) => {
        const x = i ? 1 : -1,
          [a, b, k] = c.at(T),
          loose = v => (Array.isArray(v) ? [v[0] + drift(5 + i, 0.02), v[1] * (1 - limp) + (v[1] > 0.1 ? drift(7 + i, 0.03) : 0), v[2] + drift(9 + i, 0.02)] : v); // prettier-ignore
        const h = { x, from: loose(a), to: loose(b), far: k };
        // on their way to that instead, by w
        h.go = (v, w) => {
          if (w <= 0.001) return;
          if (Array.isArray(h.from) && Array.isArray(h.to)) h.from = mix(h.from, h.to, h.far);
          else if (h.far > 0.5) h.from = h.to;
          h.to = v;
          h.far = w;
        };
        return h;
      }),
      feet = this.feet.map((c, i) => {
        const [f, g, k] = c.at(T),
          v = mix(f, g, k);
        if (M.stands) v[1] += min(0.08, 0.6 * hypot(f[0] - g[0], f[2] - g[2])) * 4 * k * (1 - k);
        // a good leg digs its heel in, or kicks out
        if (pang > 0.01 && this.push[i] > 0 && /back|curled|belly|elbow/.test(kind)) {
          const kick = pang * (0.5 + 0.5 * sin(t * (3.1 + hash(id, 11 + i, 994) * 2) + i * 2.4));
          v[2] *= 1 - 0.32 * kick;
          if (kind === 'curled') v[1] += 0.05 * kick;
        }
        return [v[0] + 0.26 * own[5 + i] + drift(11 + i, M.stands ? 0 : 0.015), v[1] * (1 - limp), v[2] + 0.26 * own[7 - i] + drift(13 + i, M.stands ? 0 : 0.02) + 0.06 * limp * Math.sign(v[2])]; // prettier-ignore
      });
    // ---- on their way: from the ground they have covered, so that nothing slides
    let crawl = null;
    if (moves > 0.01 && M.crawl) {
      const [apart, wide, lift, sway, bent] = this.style.numbers(T),
        ph = i => (((round + (i ? apart : 0)) % 1) + 1) % 1,
        held = 0.62; // for how much of a round it is on the ground
      const go = p =>
        p < held ? [p / held, 0] : [1 - (p - held) / (1 - held), sin((PI * (p - held)) / (1 - held))];
      const seat = M.crawl === 'seat',
        knees = M.crawl === 'fours',
        hip = M.crawl === 'elbow',
        arms = M.crawl === 'arms' || knees || hip, // the head in front
        s = sin(2 * PI * round),
        long = ROUND * held;
      crawl = [0, 1].map(i => {
        const x = i ? 1 : -1,
          [u, air] = go(ph(i)),
          [v, lifted] = go(ph(1 - i)),
          push = this.push[i],
          along = knees ? 0.72 - long * u : arms ? 0.98 - 0.12 * bent - long * u : -0.44 - (seat ? 0.12 : 0) + long * u, // prettier-ignore
          side = (knees ? 0.14 : arms ? 0.2 : 0.36) + 0.16 * wide * (knees ? 0.4 : 1);
        // knee after hand, the feet behind them on the ground all the time
        if (knees) return { hand: [x * side, 0.09 * air, along], foot: [x * (0.1 + 0.06 * wide), 0.03 + 0.03 * lifted, -0.3 - long * v] }; // prettier-ignore
        // on one side: the arm below reaches and pulls, the leg below pushes, what is above comes along
        if (hip)
          return x === -this.side || this.armless[1 - i]
            ? { hand: [x * 0.12, 0.05 * air, 0.92 - long * u], foot: [x * 0.1, 0.08, -0.5 - this.push[i] * long * v] }
            : { hand: [x * 0.06, 0.16 + 0.1 * air, 0.5 - 0.5 * long * u], foot: [x * 0.12, 0.1, -0.62 - 0.12 * v], held: true }; // prettier-ignore
        return {
          hand: [x * side, 0.12 * air, along],
          foot: arms
            ? [x * (0.12 + 0.3 * push * (1 - v)), 0.05, -0.84 + push * 0.4 * (1 - v)]
            : push > 0.5
              ? [x * (0.13 + 0.08 * wide), 0.1 * lifted, 0.44 + long * v * 1.05]
              : [x * 0.2, 0.02, 0.86],
        };
      });
      const k = smooth(moves);
      const rise = seat ? 0.8 + 0.25 * lift : arms ? 0.1 + 0.12 * lift : 0.18 + 0.3 * lift;
      // on hands and knees and on one hip they stay up as they are, and only sway
      if (knees || hip) {
        up = unit([up[0] + 0.09 * s * (0.4 + sway) * k, up[1], up[2]]);
        bend[2] += 8 * s * k;
        bend[1] += 6 * s * sway * k;
        high += 0.015 * sin(4 * PI * round) * k;
      } else {
        up = unit(mix(up, [0.07 * s * (0.4 + sway), arms ? 0.03 : rise, arms ? 1 : seat ? -0.55 : -1], k));
        front = unit(
          mix(front, arms ? [0.22 * s * sway, -1, 0.03] : [0.15 * s * sway, seat ? 0.55 : 1, rise], k),
        );
        bend = mix(bend, [arms ? -10 - 20 * lift : 14 + 10 * lift, 10 * s * sway, 8 * s], k);
        high += (0.13 - high) * k;
      }
      // the head up to see where, and down again from the effort
      const looks = (0.5 + 0.5 * sin(4 * PI * round * (0.4 + 0.3 * bent) + id)) * (1 - weak);
      for (let i = 0; i < 3; i++) head[i] += ([arms ? 14 - 44 * looks : 20 - 34 * looks, 0, 16 * sin(t * 0.5 + id)][i] - head[i]) * k; // prettier-ignore
    }
    hands.forEach((h, i) => {
      // whoever is cut open drags themselves along with one arm and keeps the other hand on it
      const open = this.part === 'belly' && this.sore === h.x && !this.armless[1 - i],
        hurt = (this.part === 'arm' && this.sore === h.x) || this.armless[i] || open;
      if (props[i] > 0.001) h.go(on[i], props[i]);
      // in the worst of it a free hand goes to where it hurts
      if (pang > 0.15 && props[i] < 0.5 && !crawl && this.part !== 'none' && !(this.part === 'arm' && this.sore === h.x) && !this.armless[i]) h.go('wound', smooth(pang * 1.6 - 0.2)); // prettier-ignore
      if (crawl?.[i].held && !this.armless[i]) h.go('wound', smooth(moves));
      else if (crawl && !hurt) h.go(crawl[i].hand, smooth(moves));
      else if (crawl && !this.armless[i]) h.go('belly', smooth(moves));
      if (asks > 0.01 && !hurt && (h.x === this.side || (this.part === 'arm' && this.sore !== h.x)))
        h.go([h.x * 0.24 + drift(15, 0.05), kind === 'sits' ? 1.15 : 0.86 + drift(16, 0.04), kind === 'back' ? -0.4 : 0.45], asks); // prettier-ignore
    });
    if (crawl) feet.forEach((f, i) => (feet[i] = mix(f, crawl[i].foot, smooth(moves))));
    return Object.assign(out, {
      hips: [M.stands ? drift(17, 0.02) : 0, high, M.at],
      up,
      front,
      bend,
      head,
      hands,
      feet: feet.map(f => [f[0], f[1], f[2] + M.at]),
      at: M.at,
      narrow: M.narrow, // no elbow to the side
      cut: this.cut,
      sore: this.sore,
      part: this.part,
    });
  }
}
