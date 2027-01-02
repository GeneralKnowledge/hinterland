// Two armies that could fight and do not: one from each side settles it (base/lookon.js for the ranks, base/leap.js for how the two go about it). This sets it up on
// open ground for arena.js, and says where it is best seen from; watch/siege.js has the camera that goes by what happens.
// Who they are: on one side a levy of hill villages and Torek, who keeps sheep and has never lost; on the other a lord's spearmen and Hakon, a head taller than
// anybody. Nobody has told the two how it ends. Torek may be hit, Hakon may step back in time, and then it goes on as a fight with swords until one of them is down.
import { GEAR, WEAR } from 'base/crowd.js';
import { Lookers } from 'base/lookon.js';
import { from } from './sieges.js';

const { PI, hypot, max, min, sin, cos } = Math,
  FRONT = 24, // metres from the middle to the first rank
  OUT = -9; // and to where he waits
export function parley({ people, ground, seed, up, who, n = 120 }) {
  const at = from(ground),
    { yaw } = ground,
    P = new Lookers({ seed: seed * 7919, up }),
    NAMES = ['Torek', 'Hakon'];
  P.ranks(0, i => who(0, i + 1), { n, ...at(0, FRONT), yaw, ranks: 4, arms: i => [[GEAR.spear, GEAR.tool, GEAR.spear, GEAR.sword][i % 4], i % 4 === 1 ? 0 : i % 3 ? WEAR.shield : 0] }); // prettier-ignore
  P.ranks(1, i => who(1, i + 1), { n, ...at(0, -FRONT), yaw: yaw + PI, ranks: 4, arms: i => [GEAR.spear, WEAR.helmet + (i % 5 ? WEAR.shield : 0)] }); // prettier-ignore
  const a = who(0, 0, {
      name: NAMES[0],
      sex: 0,
      born: -27,
      skill: 0.98,
      kit: { gear: GEAR.sword, wear: WEAR.shield },
    }),
    b = who(1, 0, {
      name: NAMES[1],
      sex: 0,
      born: -38,
      skill: 0.74,
      kit: { gear: GEAR.sword, wear: WEAR.helmet },
    });
  P.sends(0, { ...a, ...at(0, FRONT - 1.6), yaw, tall: 0.97 });
  P.sends(1, { ...b, ...at(0, -FRONT + 1), yaw: yaw + PI, to: at(0, OUT), tall: 1.13, darts: 2 });
  Object.assign(P, { talk: 9, calls: 5 });
  P.matches = two => {
    two.forEach((q, i) => {
      const f = (q.f = { mode: 'fight', world: q.world, p: q.p, x: q.x, z: q.z, yaw: q.yaw, t: 0, next: 0.4, end: 1e9, reach: 99, foe: two[1 - i].id, champion: true, darts: q.darts }); // prettier-ignore
      people.fray.set(q.id, f);
    });
    people.brawls.leaps.count = { shed: 0, slipped: 0, leapt: 0, drawn: 0 };
  };
  P.scene = {
    at,
    P,
    two: P.two,
    front: FRONT,
    aside: at(-30, 0),
    n,
    // how one of the two is drawn while it is not the fight that says so
    shows(q) {
      const o = { x: q.x, z: q.z, yaw: q.yaw, tall: q.tall, sheathed: !q.darts && !q.f },
        { stage } = P;
      if (!q.f && q.darts) o.gear = GEAR.spear;
      if (!q.f && q.darts && q.ready && P.now > q.ready + 0.8)
        o.plays = { name: 'armraised', t: P.now - q.ready - 0.8 };
      if (P.won === q.i && (stage === 'leaves' || P.age > 6.2)) o.plays = { name: 'armraised', t: stage === 'leaves' ? 2 + (P.age % 3) : P.age - 6.2 }; // prettier-ignore
      return o;
    },
    says() {
      if (P.won === null) return 'Nobody has won yet.';
      return `${NAMES[P.won]} has won. ${2 * n + 1} people go home who might not have.`;
    },
  };
  return P;
}

// ---------------------------------------------------------------- where it is seen from
// A place beside one of the two, as they stand towards each other: to the right of the line from the first to the second, along it, and how high.
const by = (S, q, right, along, high) => {
    const { yaw } = S.P.rows[0];
    return [q.x + cos(yaw) * right - sin(yaw) * along, high, q.z - sin(yaw) * right - cos(yaw) * along];
  },
  P = (S, right, back, high) => {
    const p = S.at(right, back);
    return [p.x, high, p.z];
  },
  mid = (S, k = 0.5, high = 1.2) => [S.two[0].x + (S.two[1].x - S.two[0].x) * k, high, S.two[0].z + (S.two[1].z - S.two[0].z) * k], // prettier-ignore
  far = S => hypot(S.two[0].x - S.two[1].x, S.two[0].z - S.two[1].z),
  done = B => B.won !== null;
export const SETTLED = [
  {
    eye: (S, t) => P(S, -27 + 0.5 * t, S.front + 9 - 0.5 * t, 4.6),
    look: S => P(S, 3, -6, 0.6),
    wide: 52,
    till: (S, t) => t > 6,
    say: S => `Two armies, ${2 * S.n} people. If they meet as they stand, half of them will not go home.`,
  },
  {
    eye: (S, t) => P(S, 3.4 - 0.2 * t, S.front + 5.2, 2.35),
    look: S => P(S, 0, -12, 1.2),
    wide: 38,
    till: (S, t, B) => t > 5 && B.stage !== 'waits',
    say: 'So they have agreed on something else: one from each side, and whoever loses it leaves the field.',
  },
  {
    eye: (S, t) => by(S, S.two[1], -1.5, -3.6, 0.95),
    look: S => by(S, S.two[1], 0.15, 0, 1.45),
    wide: 40,
    till: (S, t, B) => t > 7.5 || B.stage === 'fight',
    say: 'The spearmen send Hakon. In eleven years nobody has stood up to him twice.',
  },
  {
    eye: (S, t) => by(S, S.two[0], 1.35 - 0.05 * t, 2.5 - 0.06 * t, 1.5),
    look: S => by(S, S.two[0], -0.1, 0, 1.38),
    wide: 36,
    till: (S, t, B) => B.stage === 'fight' && B.age > 0.35,
    say: 'The hill villages send Torek, who keeps sheep. He has left his sword where it is.',
  },
  {
    // beside Torek in the run
    eye: S => by(S, S.two[0], -5.2, 2.2, 1.15),
    look: S => by(S, S.two[0], 0, 1.2, 1.15),
    wide: 46,
    till: (S, t, B) => t > 1.1 || !!S.two[1].f?.hurl || done(B),
    say: '',
  },
  {
    // over his shoulder, until it is in the shield and the shield is on the ground
    eye: S => by(S, S.two[1], -1.05, 2.5, 2.0),
    look: S => mid(S, 0.25, 1.15),
    wide: 34,
    till: (S, t, B) => !!S.two[1].f?.hurl?.gone || S.two[1].f?.darts < 2 || t > 6 || done(B),
    say: '',
  },
  {
    // from the front: it goes into the shield, and the shield goes
    slow: 0.5,
    eye: S => by(S, S.two[0], 1.5, -3.6, 1.25),
    look: S => by(S, S.two[0], 0.1, 0, 1.2),
    wide: 46,
    till: (S, t, B) => (S.two[0].f?.bare && ((S.shed ??= t) < t - 1.3 || far(S) < 10.5)) || t > 5 || done(B),
    say: '',
  },
  {
    // past the head
    slow: S => (S.two[0].f?.bare && S.two[1].f?.hurl ? 0.38 : 1),
    eye: S => by(S, S.two[0], 1.5, -2.1, 1.62),
    look: S => mid(S, 0.32, 1.45),
    wide: 42,
    till: (S, t, B) => !!S.two[0].f?.leap || t > 7 || done(B) || (!S.two[0].f?.sheathed && t > 1),
    say: '',
  },
  {
    // the leap, from the side
    slow: 0.32,
    eye: S => ((S.stand ??= by(S, S.two[1], -4.3, -1.5, 0.75)), S.stand),
    look: S => ((S.sees ??= by(S, S.two[1], 0, -0.9, 1.4)), S.sees),
    wide: 50,
    till: (S, t, B) => (S.two[0].f?.leap ? S.two[0].f.leap.t > 0.78 : t > 1.2) || (done(B) && B.age > 0.25),
    say: '',
  },
  {
    // if that was not the end of it
    when: (S, B) => !done(B),
    eye: (S, t) => [mid(S)[0] + 5.5 * sin(0.9 + t * 0.07), 1.7, mid(S)[2] + 5.5 * cos(0.9 + t * 0.07)],
    look: S => mid(S, 0.5, 1.05),
    wide: 44,
    till: (S, t, B) => done(B),
    say: 'He is still on his feet.',
  },
  {
    // from the front: whoever lost goes down, and behind them the other one walks on
    eye: S => (S.low ??= by(S, S.two[1 - S.P.won], -1.7, S.P.won ? 4.5 : -4.5, 1.7)),
    look: (S, t) => {
      const [x, , z] = (S.down ??= by(S, S.two[1 - S.P.won], 0, 0, 0));
      return [x, 1.15 - 0.75 * min(1, max(0, (t - 1.2) / 1.8)), z]; // and down with them
    },
    wide: 44,
    till: (S, t, B) => B.age > 5.2,
    say: (S, t) => (t > 3.4 ? 'That was all of it.' : ''),
  },
  {
    eye: (S, t) => P(S, -3 + 0.3 * t, S.P.won ? -S.front + 9 : S.front - 9, 1.5),
    look: S => P(S, 1, S.P.won ? -S.front : S.front, 1.4),
    wide: 50,
    till: (S, t, B) => t > 5,
    say: '',
  },
  {
    eye: (S, t) => P(S, 15 - 0.4 * t, S.P.won ? 6 : -6, 2.4 + 0.1 * t),
    look: S => P(S, -3, S.P.won ? S.front + 4 : -S.front - 4, 1),
    wide: 46,
    till: (S, t) => t > 11,
    say: S => S.says(),
  },
];
