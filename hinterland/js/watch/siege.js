// Two things one looks on at from where it is best seen: the Order's march on a hedge of spears with a trebuchet at its side, and a gate that is stormed (sieges.js, arena.js). The
// camera has places of its own here and goes from one to the next when the thing it waited for has happened, not by the clock: nothing that is seen was told to happen then.
//   new Reel(g, kind, shots)     as watch.js asks a film; kind: one of arena.js BOUTS
//   a shot: { eye, look: (S, t, B) → [x, y over the ground, z], t: seconds since it began; till: (S, t, B) → true once it is over;  say;  wide: of the lens, in degrees;
//     slow: so fast does everything go by meanwhile;  cut: true, it is begun at once; left out, the camera goes over from where it was }
//     when: (S, B) → false: nothing of it is to be seen now, and it is passed over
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
    const E = g.arena.battle.engines ?? {},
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
    do this.i++;
    while (this.shots[this.i]?.when?.(this.S, this.g.arena.battle) === false);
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
    const slow = typeof q.slow === 'function' ? q.slow(this.S, this.t, arena.battle) : q.slow;
    this.pace += ((slow ?? 1) - this.pace) * (1 - exp(-dt * 7));
    const secs = dt * this.pace,
      n = max(1, ceil(secs / 0.05 - 0.01));
    for (let i = 0; i < n; i++) {
      const on = arena.scene?.aside ?? { x: this.at[0], z: this.at[1] }; // nobody runs through whoever is playing, even unseen
      Object.assign(st, { x: on.x, z: on.z, hp: 1, pitch: 0 });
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
    eye: (S, t) => P(S, -13 + t * 0.5, -19.2 + t * 0.1, 1.5),
    look: (S, t) => P(S, -2 + t * 0.9, -23 + 0.6 * t, 1.25),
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
    look: S => P(S, 1, front(S), 1.6),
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
    // the stone, from the other end of their front, as it comes in over the far end of it
    eye: S => P(S, S.side * -6, front(S) - 5.5, 2.4),
    look: S => P(S, S.side * 7, front(S) + 1.2, 3.1),
    wide: 54,
    till: (S, t, B) => (S.hit ? B.t > S.hit + 0.04 : t > 6),
    say: '',
  },
  {
    // and from close by, slowly
    slow: 0.28,
    eye: (S, t) => P(S, S.side * (1.5 - 0.3 * t), (S.low ??= front(S)) - 7 + 0.2 * t, 2.5 - 0.15 * t),
    look: (S, t) => P(S, S.side * (4.5 - 1.1 * t), (S.low ??= front(S)) + 1.5, 0.9),
    wide: 50,
    till: (S, t) => t > 4.2,
    say: '',
  },
  {
    // what it has left behind
    eye: (S, t) => P(S, S.side * (13 - 0.5 * t), S.low + 7, 2.5),
    look: S => P(S, 0, S.low + 0.5, 0.6),
    wide: 46,
    till: (S, t, B) => t > 5.5,
    say: (S, t, B) =>
      `One stone, and ${B.engines.count.struck + B.engines.count.bowled} of them were thrown off their feet.`,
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

// ---------------------------------------------------------------- a gate that is stormed
// Along a piece of the wall, out from it, and how high over whatever is there.
const W = (S, i, along, out, high) => {
    const R = S.runs[i],
      p = S.F.at(R, along, out);
    return [p.x, high, p.z];
  },
  // the ladder on which there is most to see now, and which piece of wall it is at
  busy = (S, t) => {
    if (!S.sees || (t < 0.1 && S.seesAt !== S.F.t)) {
      S.sees = [...S.F.ladders].sort((a, b) => b.on.length + (b.state === 'stands') - a.on.length - (a.state === 'stands'))[0]; // prettier-ignore
      S.seesAt = S.F.t;
    }
    return S.sees;
  },
  // as W, but from the foot of a ladder; high counts from the ground before the wall, wherever it is
  L = (S, l, along, out, high) => {
    const p = S.F.at(l.run, l.u + along, out);
    return [p.x, S.F.ground(...Object.values(S.F.at(l.run, l.u, 5))) + high - S.F.up(p.x, p.z), p.z];
  },
  // those who have come over the top, and where most of them are: on which piece of wall, and how far along it
  tops = B => B.men.filter(m => m.top && m.side === 0 && m.mode === 'fight'),
  crest = (S, B) => {
    const l = tops(B),
      c = S.crest,
      most = R => l.filter(m => m.top === R).length,
      R = [...S.runs].sort((a, b) => most(b) - most(a))[0];
    if (!l.length || (c && c.at === S.F.t)) return c;
    const on = l.filter(m => m.top === (c?.cut === S.cut && most(c.R) ? c.R : R)),
      q = on[0].top,
      u = on.reduce((n, m) => n + (m.x - q.x) * q.ux + (m.z - q.z) * q.uz, 0) / on.length;
    // (it goes over to where they are now slowly, and stays on the side from which it began)
    return (S.crest = c?.R === q && c.cut === S.cut ? Object.assign(c, { u: c.u + (u - c.u) * 0.02, at: S.F.t }) : { R: q, u, from: u > q.L / 2 ? -1 : 1, cut: S.cut, at: S.F.t }); // prettier-ignore
  },
  C = (S, B, along, out, high) => {
    const { R, u, from } = crest(S, B),
      p = S.F.at(R, max(0.5, min(R.L - 0.5, u + from * along)), out);
    return [p.x, high, p.z];
  },
  standing = B => `${B.men.filter(m => m.side === 0 && m.mode === 'fight' && !B.engines.list.includes(m.serves)).length} brothers are on their feet, and ${B.count(1)} people hold the city against them.`; // prettier-ignore
export const STORM = [
  {
    // from above the gate, down upon those who come
    eye: (S, t) => P(S, S.place.before[0] * (1 - 0.02 * t), S.place.before[1] - 0.4 * t, 9),
    look: S => P(S, 0, 16, 4),
    wide: 52,
    till: (S, t) => t > 7,
    say: 'The Holy Order is before the gate. They have brought ladders, and a tree to knock with.',
  },
  {
    // beside the small engine as it lets go
    eye: (S, t) => P(S, -25 + 0.3 * t, 62, 2.2),
    look: S => P(S, -12, 46, 3.5),
    wide: 50,
    till: (S, t, B) => t > 7,
    say: 'Two small engines throw over their heads: one burning pitch, the other a basket of stones.',
  },
  {
    // the ladders go up
    eye: (S, t) => W(S, 0, 3, 19 - 0.4 * t, 3),
    look: (S, t) => W(S, 0, S.runs[0].L * 0.5, 4, 3.4),
    wide: 56,
    till: (S, t) => S.F.ladders.filter(l => l.run === S.runs[0]).every(l => l.state !== 'carried') ? t > 5 : t > 16, // prettier-ignore
    say: 'Six carry each ladder. Two hold its foot, and the others go up.',
  },
  {
    // from under it, up along those who climb
    eye: (S, t) => L(S, busy(S, t), 3.4, 7.2, 1.3),
    look: (S, t) => L(S, busy(S, t), 0, 2.2, 6.2),
    wide: 58,
    till: (S, t) => t > 9,
    say: 'Whoever is up there has a fork to push it off with, and it takes two or three of them.',
  },
  {
    // the ram
    eye: (S, t) => P(S, -8.5, 15 - 0.15 * t, 2.1),
    look: S => P(S, 0, 4.5, 2),
    wide: 54,
    till: (S, t) => (S.F.count.blows >= 2 && t > 8) || t > 22,
    say: 'Twelve of them swing the ram.',
  },
  {
    // from up there, as the oil goes over
    eye: (S, t) => P(S, -3.5, 17, 7.5),
    look: S => P(S, 0.5, 5, 2.5),
    wide: 58,
    till: (S, t) => (S.F.pots.some(p => p.t > 2.4) ? t > 6 : false) || t > 20,
    say: 'Over the gate they have been heating oil since the morning.',
  },
  {
    // on the top of the wall
    eye: (S, t) => L(S, busy(S, t), 7, 0.2, busy(S, t).run.high + 2.1),
    look: (S, t) => L(S, busy(S, t), 0, 0.3, busy(S, t).run.high + 0.9),
    wide: 58,
    till: (S, t) => t > 8,
    say: (S, t, B) => standing(B),
  },
  {
    eye: (S, t) => L(S, busy(S, t), -7, 15, 4.5),
    look: (S, t) => L(S, busy(S, t), 0, 2, 5),
    wide: 54,
    till: (S, t, B) => t > 14 || (t > 5 && tops(B).length > 0),
    say: (S, t, B) => `${S.F.count.fell} have fallen so far, and ${B.engines.fires.caught} have burned.`,
  },
  {
    // the first of them over the top, alone among those who hold it
    when: (S, B) => tops(B).length > 0,
    eye: (S, t, B) => ((S.cut = 1), C(S, B, 5.5, -1, 2.2)),
    look: (S, t, B) => C(S, B, 0, 0, 0.9),
    wide: 56,
    till: (S, t, B) => t > 12 || (t > 3 && !tops(B).length),
    say: (S, t, B) => `${S.F.count.over} of them have come over the top.`,
  },
  {
    // the gate, until it gives way
    eye: (S, t) => P(S, 7.5, 18, 3),
    look: S => P(S, 0, 2, 2.6),
    wide: 52,
    till: (S, t, B) => (S.F.open ? S.F.t > S.F.broken + 6 : t > 50) || B.over !== null,
    say: S => (S.F.open ? 'The gate is down.' : 'The gate gives a little more with every blow.'),
  },
  {
    // behind it, where they are waited for
    eye: (S, t) => P(S, S.place.behind[0], S.place.behind[1] - 0.05 * t, 2.9),
    look: S => P(S, 0.5, -5, 1.4),
    wide: 58,
    till: (S, t, B) => t > 24 || B.over !== null,
    say: (S, t, B) => standing(B),
  },
  {
    // and from higher up, for as long as it goes on there
    cut: false,
    over: 5,
    eye: (S, t) => P(S, S.place.behind[0] * (1 - 0.012 * min(t, 60)), S.place.behind[1], 8.5),
    look: S => P(S, 0, -8, 0.6),
    wide: 56,
    till: (S, t, B) => t > 90 || (B.over !== null ? t > 16 : t > 6 && tops(B).length > 9),
    say: (S, t, B) => (B.over === null ? standing(B) : S.says()),
  },
  {
    // through the towers and up: the last of it is fought along the top of the wall
    when: (S, B) => B.over === null && tops(B).length > 0,
    eye: (S, t, B) => ((S.cut = 2), C(S, B, 9 + 0.03 * t, -1, 2.7)),
    look: (S, t, B) => C(S, B, 0, 0, 0.8),
    wide: 58,
    till: (S, t, B) => t > 80 || (B.over !== null && t > 14),
    say: (S, t, B) => (B.over === null ? standing(B) : S.says()),
  },
];
