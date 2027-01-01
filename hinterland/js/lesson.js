// Two on the sand behind the fighting pit, and one of them is whoever plays: a friend who shows them how it is done, somebody who boxes a little with them for practice, or
// somebody with whom it is meant. The boxing is base/boxing.js; nothing is drawn here (pitback.js and pit.js do that), and nothing of it is on any bill.
//   const L = new Lesson({ seed, you, other, from: [{ x, z, yaw }, { ... }], kind: 'shows' | 'spars' | 'meant', holds: 'touch' | 'keys' | 'pad', does })
//   L.bout, L.step(dt); L.news: what there is to say, [{ text, secs }], until it is taken; L.over: { how: 'shown' | 'done' | 'left' | 'down', won } once it is
// Whoever shows it does nothing that they have not said they would do. Each thing is done until it has been done well a few times, or often enough.
import { Bout } from 'base/boxing.js';

const { min, max, sign } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  PLAY = 55, // seconds of boxing for practice
  CALM = 0.28; // nobody gets worse than this on the sand
// How each of them is called on what somebody holds.
const WAYS = {
  touch: { hit: 'Tap the big button', cover: 'Hold Cover up', aside: 'push the stick to one side and tap Cover up', push: 'Swing' }, // prettier-ignore
  keys: { hit: 'Click, or press E', cover: 'Hold the right mouse button, or Q', aside: 'hold A or D and tap the right mouse button, or Q', push: 'C' }, // prettier-ignore
  pad: { hit: 'Press X', cover: 'Hold the left shoulder', aside: 'push the left stick to one side and tap the left shoulder', push: 'The right shoulder' }, // prettier-ignore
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

export class Lesson {
  constructor({ seed = 1, you, other, from, kind = 'spars', holds = 'keys', does, short = false }) {
    const meant = kind === 'meant';
    Object.assign(this, { kind, does, ways: WAYS[holds] ?? WAYS.keys, t: 0, news: [], over: null });
    this.bout = new Bout(
      seed,
      { ...you, hides: null },
      meant ? other : { ...other, style: undefined, tough: 0.9, heart: 1, strong: min(0.35, other.strong) },
      { rounds: 1, once: true },
    );
    const { men } = this.bout;
    men.forEach((m, i) => {
      if (from?.[i]) Object.assign(m, { x: clamp(from[i].x, -2.1, 2.1), z: clamp(from[i].z, -2.1, 2.1), yaw: from[i].yaw }); // prettier-ignore
    });
    men[0].you = does;
    this.steps = kind === 'shows' ? STEPS.filter(s => !short || s.id === 'free') : [];
    this.at = -1;
    if (kind === 'shows') men[1].you = this.hands = { on: 0, by: 0, next: null, guard: false };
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
    if (this.hands && !this.over) this.#shows(dt, me, they);
    const n = bout.news.length;
    bout.step(dt);
    for (const e of bout.news.slice(n)) this.#sees(e, me);
    if (this.kind !== 'meant') {
      // it is practice: nobody is worn out by it, and nobody falls
      for (const m of bout.men) ((m.worn = min(m.worn, CALM)), (m.daze = min(m.daze, 0.35)));
      if (this.kind === 'spars' && bout.stage === 'boxes' && bout.since > PLAY) this.ends('done');
    }
    if (bout.over) this.ends('down', bout.over.won === 0);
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
