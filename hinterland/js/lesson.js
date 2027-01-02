// Two on the sand behind the fighting pit, and one of them is whoever plays: a friend who shows them how it is done, somebody who boxes a little with them for practice, or
// somebody with whom it is meant. The boxing is base/boxing.js; nothing is drawn here (pitback.js and pit.js do that), and nothing of it is on any bill.
//   const L = new Lesson({ seed, you, other, from: [{ x, z, yaw }, { ... }], kind: 'shows' | 'spars' | 'hard' | 'feet' | 'drill' | 'meant', what, holds: 'touch' | 'keys' | 'pad', does })
//   L.bout, L.step(dt); L.news: what there is to say, [{ text, secs }], until it is taken; L.over: { how: 'shown' | 'done' | 'left' | 'down', won } once it is
// spars: lightly, for a minute. hard: as if it were evening, longer, and it is felt tomorrow. feet: nobody hits, and it is only about being where one wants to be. drill: one thing
// again and again (what: one of KNOWS in base/practice.js). L.well: how good it was, 1 as for most; L.did: what has been done in it, for practice.js.
// Whoever shows it does nothing that they have not said they would do. Each thing is done until it has been done well a few times, or often enough.
import { Bout } from 'base/boxing.js';

const { min, max, sign } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  PLAY = 55, // seconds of boxing for practice
  CALM = 0.28, // nobody gets worse than this on the sand
  HARD = 85,
  FELT = 0.5, // and this is as bad as it gets when it is hard
  FEET = 48,
  STAYS = [0.92, 1.55]; // as far apart as somebody wants to be who can hit and is not hit
// How each of them is called on what somebody holds.
const WAYS = {
  touch: { hit: 'Tap the big button', cover: 'Hold Cover up', aside: 'push the stick to one side and tap Cover up', push: 'Swing', kick: 'tap Swing' }, // prettier-ignore
  keys: { hit: 'Click, or press E', cover: 'Hold the right mouse button, or Q', aside: 'hold A or D and tap the right mouse button, or Q', push: 'C', kick: 'press C' }, // prettier-ignore
  pad: { hit: 'Press X', cover: 'Hold the left shoulder', aside: 'push the left stick to one side and tap the left shoulder', push: 'The right shoulder', kick: 'press the right shoulder' }, // prettier-ignore
};
// What is shown, one after the other: [what is said, how often it has to come off, after how many tries it is enough, what is said then].
const STEPS = [
  { id: 'hit', say: w => `“Hit me. Go on. Everybody here would like to be asked that.” ${w.hit}.`, good: 4, most: 9, then: '“So you have got arms.”' }, // prettier-ignore
  { id: 'cover', say: w => `“Now I hit you. Hands up, and stay behind them.” ${w.cover}.`, good: 3, most: 6, then: '“It hurts less on the arms. Not nothing. Less.”' }, // prettier-ignore
  { id: 'aside', say: w => `“Now do not be there. Watch my shoulder, and when it comes, ${w.aside}.”`, good: 2, most: 6, then: '“There. I have hit nothing, and it has cost me as much.”' }, // prettier-ignore
  { id: 'answer', say: () => '“When somebody has missed, they stand open. Let me miss, or catch it on your arms. Then hit.”', good: 2, most: 6, then: '“That is all there is to it. The rest is being tired.”' }, // prettier-ignore
  { id: 'breath', say: () => '“Look at the bars. That is your breath. Every blow costs some. Now stand there and do nothing, until it has come back.”', good: 1, most: 1, then: '“Good. Hardly anybody ever learns that one.”' }, // prettier-ignore
  { id: 'free', say: w => `“And now as it is. I will not hurt you much.” ${w.push} is a wide swing: slow, and it costs, but they feel it.`, good: 1, most: 1 }, // prettier-ignore
];

// One thing, again and again: [what is asked for, how often it has to be there, what they say in between]
const DRILLS = {
  hooks: { say: w => `“Come in until you can smell me, and then round the corner of my arms. From the hip.” Go near. ${w.hit}.`, good: 15, then: ['“From the HIP.”', '“That one I have felt in my teeth.”'] }, // prettier-ignore
  reach: { say: w => `“As far off as your arm is long, and not nearer. Straight, and back again.” ${w.hit}, and stay away from them.`, good: 16, then: ['“Too near. Back. Again.”', '“There. And I could not have reached you.”'] }, // prettier-ignore
  kicks: { say: w => `“You have legs as well.” With the stick back, ${w.kick}: the foot, into the belly. With the stick to one side: into the thigh.`, good: 10, then: ['“Not so near. It needs room.”', '“That leg is mine, and I do not want it any more.”'] }, // prettier-ignore
  sets: { say: w => `“One is nothing. Three. Before I have understood the first.” ${w.hit}, three times and quickly, then breathe.`, good: 11, then: ['“That was one, and one, and one.”', '“THERE. That was three.”'] }, // prettier-ignore
  tired: { say: w => `“Anybody can hit when they are fresh. Now go on when you cannot.” ${w.hit}, and do not wait for your breath.`, good: 20, then: ['“I did not say stop.”', '“Good. In the fifth round you will think of me.”'] }, // prettier-ignore
};

export class Lesson {
  constructor({ seed = 1, you, other, from, kind = 'spars', holds = 'keys', does, short = false, what }) {
    const meant = kind === 'meant',
      hard = kind === 'hard';
    Object.assign(this, {
      kind,
      what,
      does,
      good: 0,
      in_: 0,
      ways: WAYS[holds] ?? WAYS.keys,
      t: 0,
      news: [],
      over: null,
    });
    this.bout = new Bout(
      seed,
      { ...you, hides: null },
      meant
        ? other
        : { ...other, style: undefined, tough: 0.9, heart: 1, strong: min(hard ? 0.6 : 0.35, other.strong) },
      { rounds: 1, once: true, soft: meant ? 0 : hard ? 0.25 : 0.5 },
    );
    const { men } = this.bout;
    men.forEach((m, i) => {
      if (from?.[i]) Object.assign(m, { x: clamp(from[i].x, -2.1, 2.1), z: clamp(from[i].z, -2.1, 2.1), yaw: from[i].yaw }); // prettier-ignore
    });
    men[0].you = does;
    this.steps = kind === 'shows' ? STEPS.filter(s => !short || s.id === 'free') : [];
    this.at = -1;
    if (/shows|feet|drill/.test(kind)) men[1].you = this.hands = { on: 0, by: 0, next: null, guard: false };
  }
  get did() {
    const { did } = this.bout.men[0];
    return this.kind === 'feet' ? { feet: 18 * this.well, breath: 25 * this.well } : did;
  }
  get well() {
    const { kind, t } = this;
    if (kind === 'feet') return clamp((1.35 * this.in_) / FEET, 0, 1.3);
    if (kind === 'drill') return clamp(this.good / DRILLS[this.what].good, 0, 1.3);
    return clamp(t / (kind === 'hard' ? HARD : PLAY), 0, 1);
  }
  says(text, secs = 7) {
    this.news.push({ text, secs });
  }
  get step_() {
    return this.steps[this.at];
  }
  #next() {
    const was = this.step_;
    if (was?.then) this.says(was.then, 4);
    this.at++;
    Object.assign(this, { good: 0, tries: 0, since: 0, wait: was ? 2.6 : 0.4, told: false, open: 0 });
    if (!this.step_) this.ends('shown');
  }
  ends(how, won = null) {
    this.over ??= { how, won };
  }
  // dt: seconds. What the bout has to tell is left in bout.news for whoever shows it, and has been looked at here before.
  step(dt) {
    const { bout } = this,
      [me, they] = bout.men;
    if (this.over) return;
    this.t += dt;
    if (this.kind === 'shows' && bout.stage === 'boxes' && this.at < 0) this.#next();
    if (this.kind === 'feet') this.#feet(dt, me, they);
    else if (this.kind === 'drill') this.#drill(dt, me, they);
    else if (this.hands && !this.over) this.#shows(dt, me, they);
    const n = bout.news.length;
    bout.step(dt);
    for (const e of bout.news.slice(n)) this.#sees(e, me);
    if (this.kind !== 'meant') {
      // it is practice: nobody is worn out by it, and nobody falls
      const hard = this.kind === 'hard';
      for (const m of bout.men) ((m.worn = min(m.worn, hard ? FELT : CALM)), (m.daze = min(m.daze, hard ? 0.6 : 0.35))); // prettier-ignore
      const long = { spars: PLAY, hard: HARD, feet: FEET, drill: 70 }[this.kind];
      if (bout.stage === 'boxes' && bout.since > long) this.ends('done');
    }
    if (bout.over) this.ends('down', bout.over.won === 0);
  }
  // Nobody hits. They come, and go, and come from the side, and whoever plays is to be just out of reach all the time, and not in a corner.
  #feet(dt, me, they) {
    const H = this.hands,
      D = they.D ?? 2;
    if (this.bout.stage !== 'boxes') return;
    if (!this.told) ((this.told = true), this.says('“Only the feet. I come, and you are not there; I go, and you are there again. As far as an arm, and a hand more.”', 9)); // prettier-ignore
    const beat = (this.t * 0.9) % 9.5,
      comes = beat < 5.5;
    H.on = comes ? clamp((D - 0.55) * 2.4, 0, 0.62) : beat < 8 ? -0.55 : 0;
    H.by = 0.45 * sign(Math.sin(this.t * 0.37 + 1)) * (comes ? 1 : 0.4);
    H.next = null;
    const good = D > STAYS[0] && D < STAYS[1];
    if (good) this.in_ += dt;
    this.near = D < STAYS[0] - 0.08 ? (this.near ?? 0) + dt : 0;
    this.far = D > STAYS[1] + 0.25 ? (this.far ?? 0) + dt : 0;
    this.quiet = (this.quiet ?? 4) - dt;
    if (this.quiet > 0) return;
    const edge = max(Math.abs(me.x), Math.abs(me.z)) > 2;
    const s = this.near > 0.3 ? (edge ? '“And now you have a rope in your back. Round me, not away from me.”' : '“I have my hand on your face. You see?”') : this.far > 1.2 ? '“I am over here. From there you can write me a letter.”' : this.in_ > 20 && !this.praised ? ((this.praised = true), '“Yes. Like that. I would have to guess now.”') : null; // prettier-ignore
    if (s) (this.says(s, 3), (this.quiet = 5));
  }
  // They stand there with their arms up, and want one thing of them until it is right.
  #drill(dt, me, they) {
    const H = this.hands,
      S = DRILLS[this.what],
      D = they.D ?? 2;
    if (this.bout.stage !== 'boxes') return;
    if (!this.told) {
      this.told = true;
      this.had = { ...me.did };
      this.says(S.say(this.ways), 10);
    }
    // where it can be done: near for some, farther off for others
    const want = { hooks: 0.74, reach: 1.02, kicks: 1.14, sets: 0.92, tired: 0.9 }[this.what];
    H.on = clamp((D - want) * 2.6, -0.5, 0.6);
    H.by = 0.12 * sign(Math.sin(this.t * 0.5));
    H.guard = this.what !== 'kicks' && this.t % 7 < 2.6;
    they.wind = max(they.wind, 0.6);
    if (this.what === 'tired') me.wind = min(me.wind, 0.42);
    const now = this.what === 'tired' ? me.count.landed + me.count.blocked : this.what === 'sets' ? 2 * me.did.sets : me.did[this.what], // prettier-ignore
      more = now - (this.was ?? 0);
    this.was = now;
    if (more > 0) ((this.good += more), (this.idle = 0));
    this.idle = (this.idle ?? 0) + dt;
    if (this.good > S.good / 2 && !this.praised) ((this.praised = true), this.says(S.then[1], 4));
    else if (this.idle > 7 + 5 * (this.nags ?? 0)) (this.says(S.then[0], 3.5), (this.idle = 0), (this.nags = (this.nags ?? 0) + 1)); // prettier-ignore
    if (this.good >= S.good * 1.25) this.ends('done');
  }
  // What came of it, as far as it matters for what is being shown.
  #sees({ what, who }, me) {
    const s = this.step_?.id,
      mine = who === me.i;
    if (!this.told) return;
    // all of these are told of whoever has struck
    const hit = what === 'hit',
      met = what === 'blocked',
      missed = what === 'missed';
    if (s === 'hit' && mine) hit || met ? this.good++ : missed && this.tries++;
    if (s === 'answer' && mine && (hit || met) && this.open > 0) ((this.open = 0), this.good++);
    if (mine || !(hit || met || missed)) return;
    if (s === 'cover' || s === 'aside') {
      this.tries++;
      if (s === 'cover' ? met : missed) this.good++;
    }
    if (s === 'answer') hit ? this.tries++ : (this.open = 1.6);
  }
  #shows(dt, me, they) {
    const H = this.hands,
      S = this.step_,
      D = they.D ?? 2;
    this.since += dt;
    this.open -= dt;
    H.by = 0;
    H.guard = false;
    if (!S) return;
    if (!this.told) {
      H.on = clamp((D - 1.25) * 2, -0.5, 0.5);
      if (this.since < this.wait) return;
      this.told = true;
      this.since = 0;
      if (S.id === 'breath') me.wind = min(me.wind, 0.35);
      if (S.id === 'free') they.you = null; // and now they do as they do
      return this.says(S.say(this.ways), 9);
    }
    if (S.id === 'free') return void (this.since > PLAY && this.ends('shown'));
    if (S.id === 'breath') {
      H.on = clamp((D - 1.5) * 2, -0.6, 0.5);
      if (me.bars > 7.5 || this.since > 22) this.#next();
      return;
    }
    if (S.id === 'hit') {
      // they stand there, and take it on the arms now and then
      H.on = clamp((D - 0.97) * 3, -0.6, 0.8);
    } else {
      // a wide one, one at a time, that one can see coming
      H.on = clamp((D - (they.punch ? 0.85 : 1.05)) * 3, -0.7, 1);
      H.by = 0.15 * sign(Math.sin(this.t * 0.6));
      this.beat = (this.beat ?? 1.2) - dt;
      if (this.since > 2.5 && this.beat < 0 && D < 1.2 && !they.punch && this.open <= 0) {
        H.next = S.id === 'aside' ? 'swing' : this.tries % 2 ? 'cross' : 'swing';
        this.beat = S.id === 'answer' ? 2.9 : 2.1;
      }
    }
    they.wind = max(they.wind, 0.6);
    if (this.good >= S.good || this.tries >= S.most || this.since > 45) this.#next();
  }
}
