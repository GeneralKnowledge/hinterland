// Two things one looks on at from where it is best seen: the Order's march on a hedge of spears with a trebuchet at its side, and a gate that is stormed (sieges.js, arena.js). The
// camera has places of its own here and goes from one to the next when the thing it waited for has happened, not by the clock: nothing that is seen was told to happen then.
//   new Reel(g, kind, shots)     as watch.js asks a film; kind: one of arena.js BOUTS
//   a shot: { eye, look: (S, t, B) → [x, y over the ground, z], t: seconds since it began; till: (S, t, B) → true once it is over;  say;  wide: of the lens, in degrees;
//     slow: so fast does everything go by meanwhile;  cut: true, it is begun at once; left out, the camera goes over from where it was }
//   S: what sieges.js gave, B: the battle
import { Lens, RAYS, GRADES, blurOf } from 'base/lens.js';

const { hypot, atan2, max, min, exp, ceil } = Math,
  GRADE = { ...GRADES.plain, warm: 0.14, hard: 0.16, glow: 0.06, grain: 0.007, edge: 0.16 };
const soft = u => ((u = max(0, min(1, u))), u * u * (3 - 2 * u)),
  mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export class Reel {
  constructor(g, kind, shots) {
    Object.assign(this, { g, shots, i: -1, t: 0, since: 0, pace: 1, shakes: 0, words: '' });
    this.was = { wide: [...g.stage.wide], patience: g.stage.patience };
    if (g.stage.renderer) {
      this.lens = new Lens(g.stage, { rays: RAYS.live });
      this.lens.on(true);
    }
    g.arena.start(kind);
    this.at = [...g.arena.at];
    // where a stone comes down the ground shakes for whoever stands near
    const E = g.arena.battle.engines,
      was = E.onLands;
    E.onLands = (o, down) => {
      was?.(o, down);
      const e = g.stage.eye;
      if (o.r > 0.2)
        this.shakes = max(this.shakes, (min(1, down / 16) * 1.6) / (1 + hypot(o.x - e.x, o.z - e.z) / 9));
    };
    this.#next();
    this.#eye(0);
    this.lens?.cut();
  }
  get S() {
    return this.g.arena.scene;
  }
  #next() {
    this.from = this.pose;
    this.i++;
    this.t = 0;
    const q = this.shots[this.i];
    if (!q) return void (this.over = true);
    this.shot = q;
    if (q.cut !== false) ((this.from = null), this.lens?.cut());
  }
  step(dt) {
    const { g, shot: q } = this,
      { arena, st } = g;
    if (dt) this.lens?.note();
    if (!arena.battle || this.over) return ((this.over = true), this.words);
    this.pace += ((q.slow ?? 1) - this.pace) * (1 - exp(-dt * 7));
    const secs = dt * this.pace,
      n = max(1, ceil(secs / 0.05 - 0.01));
    for (let i = 0; i < n; i++) {
      Object.assign(st, { x: this.at[0], z: this.at[1], hp: 1, pitch: 0 });
      g.update(secs / n);
    }
    this.t += dt;
    this.since += dt;
    this.shakes *= exp(-dt * 3.2);
    if (q.till(this.S, this.t, arena.battle)) this.#next();
    this.#eye(dt);
    const say =
      typeof this.shot.say === 'function' ? this.shot.say(this.S, this.t, arena.battle) : this.shot.say;
    return (this.words = say ?? '');
  }
  #eye(dt) {
    const { g, shot: q, S, t } = this,
      B = g.arena.battle,
      up = ([x, y, z]) => [x, B.up(x, z) + y, z],
      now = { eye: up(q.eye(S, t, B)), look: up(q.look(S, t, B)), wide: q.wide ?? 46 };
    // what it looks at it follows a little late, as a hand does
    if (this.pose && !(this.t === 0 && !this.from))
      now.look = mix(this.pose.look, now.look, 1 - exp(-dt * 6));
    const u = this.from ? soft(t / (q.over ?? 2.5)) : 1;
    this.pose = now;
    const e = this.from ? mix(this.from.eye, now.eye, u) : now.eye,
      l = this.from ? mix(this.from.look, now.look, u) : now.look,
      { eye } = g.stage,
      k = this.shakes * 0.03,
      w = f => Math.sin(this.since * f) * k;
    e[1] = max(e[1], B.up(e[0], e[2]) + 0.35);
    Object.assign(eye, { x: e[0], y: e[1] + w(47), z: e[2], yaw: atan2(e[0] - l[0], e[2] - l[2]) + w(39), pitch: atan2(l[1] - e[1], hypot(e[0] - l[0], e[2] - l[2])) + w(53), roll: w(31) * 0.6 }); // prettier-ignore
    const wide = now.wide * (innerHeight > innerWidth ? 1.4 : 1),
      far = max(0.5, hypot(...e.map((v, i) => v - l[i])));
    g.stage.wide = [wide, wide];
    g.stage.cam.fov = wide;
    g.stage.cam.updateProjectionMatrix();
    this.lens?.set({ focus: far, stop: blurOf(wide, 1, far) / (q.soft ?? 0.002), shutter: 0.35 * min(1, 1 / 30 / max(dt, 1e-3)), grade: GRADE }); // prettier-ignore
  }
  // On to the next place from which there is something to see.
  skip() {
    const { arena } = this.g,
      q = this.shot;
    if (this.i >= this.shots.length - 1) return false;
    for (let i = 0; i < 1500 && !this.over && this.shot === q; i++) {
      this.t += 1 / 30;
      arena.update(1 / 30, { day: this.g.date(), playing: true });
      if (q.till(this.S, this.t, arena.battle)) this.#next();
    }
    this.pose = this.from = null;
    this.#eye(0);
    return true;
  }
  draw(full) {
    this.lens?.open();
    this.g.draw(full);
    this.lens?.develop();
  }
  end() {
    this.lens?.on(false);
    Object.assign(this.g.stage, this.was);
    this.g.arena.stop();
  }
}

// ---------------------------------------------------------------- what there is to see
// Where things are, seen along the way the Order goes: to its right, back, and how high over the ground.
const P = (S, right, back, high) => {
    const p = S.at(right, back);
    return [p.x, high, p.z];
  },
  // the middle of its front, in the same way of counting
  front = S => (S.front = ((S.wall.x - S.at(0, 0).x) * (S.at(0, 1).x - S.at(0, 0).x) + (S.wall.z - S.at(0, 0).z) * (S.at(0, 1).z - S.at(0, 0).z)) || S.front), // prettier-ignore
  stone = B => B.engines.flying.find(o => o.r > 0.2),
  ups = (B, side) => B.men.filter(m => m.side === side && m.mode === 'fight' && !m.serves),
  // in the middle of those who still fight, or where it was
  fray = (S, B) => {
    const l = ups(B, 0).concat(ups(B, 1)).filter((m, _, a) => a.some(q => q.side !== m.side && hypot(q.x - m.x, q.z - m.z) < 5)); // prettier-ignore
    if (l.length > 3) S.mid = { x: l.reduce((n, m) => n + m.x, 0) / l.length, z: l.reduce((n, m) => n + m.z, 0) / l.length }; // prettier-ignore
    return (S.mid ??= S.at(0, -18));
  };
// Once round where they fight, a good way off.
const about = (S, B, t, far, high, turn) => {
  const m = fray(S, B),
    q = (S.seen ??= { ...m });
  q.x += (m.x - q.x) * 0.02;
  q.z += (m.z - q.z) * 0.02;
  const a = turn + t * 0.035;
  return [q.x + Math.sin(a) * far, high, q.z + Math.cos(a) * far];
};
export const MARCH = [
  {
    // low before the spears, and out along them to those who come
    eye: (S, t) => P(S, -9 + t * 0.5, -20.6 + t * 0.12, 1.25),
    look: (S, t) => P(S, 2 + t * 0.9, -24 + 0.5 * t, 1.5),
    wide: 44,
    till: (S, t) => t > 7,
    say: 'A village has been told that the Order is coming. They have cut long spears, and stand.',
  },
  {
    eye: (S, t) => P(S, 7.5 - 0.35 * t, front(S) - 11, 1.15),
    look: S => P(S, -1, front(S) + 3, 1.25),
    wide: 34,
    till: (S, t) => t > 8,
    say: 'The Holy Order comes on at a walk, four ranks deep. They are in no hurry.',
  },
  {
    // from behind them, over their heads
    eye: (S, t) => P(S, -5 + 0.3 * t, front(S) + 13 - 0.2 * t, 3.9),
    look: S => P(S, 1, -24, 0.9),
    wide: 40,
    till: (S, t, B) => S.e.t >= 0 || t > 60,
    say: 'Eighty of them, against sixty-four who have never fought.',
  },
  {
    // the engine, from behind it, as its weight comes down
    eye: S => P(S, S.side * 107, 14, 2.1),
    look: (S, t) => P(S, S.side * 86, 6.5, 6.5 + 2.5 * soft(t / 2)),
    wide: 58,
    till: (S, t, B) => !!stone(B) && t > 2.2,
    say: 'And nobody in the ranks has looked to the side.',
  },
  {
    // the stone, from before the ranks, as it comes in upon them along their front
    eye: S => P(S, -S.side * 15, front(S) - 7.5, 1.7),
    look: (S, t, B) => {
      const o = stone(B),
        p = P(S, S.side * 7, front(S) + 1.2, 1.5);
      return o && o.y - B.up(o.x, o.z) > 5 && t < 1.6 ? mix([o.x, o.y - B.up(o.x, o.z), o.z], p, 0.6) : p;
    },
    wide: 42,
    till: (S, t, B) => (S.hit ? B.t > S.hit + 0.04 : t > 6),
    say: '',
  },
  {
    cut: false,
    over: 0.8,
    slow: 0.28,
    eye: (S, t) => P(S, -S.side * (14.6 - 0.25 * t), (S.low ??= front(S)) - 7.2, 1.6),
    look: (S, t) => P(S, S.side * (4.5 - 1.2 * t), (S.low ??= front(S)) + 1.5, 1.2),
    wide: 40,
    till: (S, t) => t > 4.2,
    say: '',
  },
  {
    // what it has left behind
    eye: (S, t) => P(S, S.side * (13 - 0.5 * t), S.low + 7, 2.5),
    look: S => P(S, 0, S.low + 0.5, 0.6),
    wide: 46,
    till: (S, t, B) => t > 5.5,
    say: (S, t, B) => `${B.engines.count.struck + B.engines.count.bowled} of them went down with one stone.`,
  },
  {
    // and then they run
    eye: (S, t) => P(S, 17, -17, 2.3),
    look: (S, t, B) => {
      const l = ups(B, 0),
        m = l.length ? { x: l.reduce((n, q) => n + q.x, 0) / l.length, z: l.reduce((n, q) => n + q.z, 0) / l.length } : S.at(0, 0); // prettier-ignore
      return mix([m.x, 1.2, m.z], P(S, 0, -22, 1.2), 0.45);
    },
    wide: 50,
    till: (S, t, B) => t > 7 || B.engines.list[0].met,
    say: 'Those who still stand do not wait for a second one.',
  },
  {
    eye: (S, t, B) => about(S, B, t, 10.5, 2.3, 1.2),
    look: (S, t, B) => ((m = fray(S, B)) => [m.x, 1, m.z])(),
    wide: 50,
    till: (S, t, B) => t > 26 || B.over !== null,
    say: (S, t, B) =>
      `${ups(B, 0).length} brothers and ${ups(B, 1).length} villagers are still on their feet.`,
  },
  {
    cut: false,
    over: 6,
    eye: (S, t, B) => about(S, B, t, 19, 8, 2.1),
    look: (S, t, B) => ((m = fray(S, B)) => [m.x, 0.5, m.z])(),
    wide: 48,
    till: (S, t, B) => t > 70 || (B.over !== null && t > 22),
    say: (S, t, B) => B.over === null ? `${ups(B, 0).length} brothers and ${ups(B, 1).length} villagers are still on their feet.` : S.says(), // prettier-ignore
  },
];
