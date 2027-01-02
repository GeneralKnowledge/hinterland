// What whoever lives behind a fighting pit does in the great room in the evening when it is not them in the ring: mugs to those who shout for one, and somebody's corner.
// Both are toils (pittoil.js), begun from js/pitback.js; what comes of them is base/pitkeep.js's, and what a corner is worth in a fight base/boxing.js's (helps).
import { TRAY } from 'base/pitkeep.js';
import { hash } from 'base/random.js';
import { Toil } from './pittoil.js';

const { hypot, max, min, abs, floor, atan2 } = Math,
  WANT = 3; // so many want one at the same time

class Mugs extends Toil {
  held = false;
  what = 'mugs';
  constructor(yard) {
    super(yard);
    this.full = TRAY;
    this.said = 0;
    this.hint(
      'Four of them, and they are fuller than they need be. Whoever wants one has an arm in the air.',
      6,
    );
  }
  get seats() {
    return this.house.now.seats ?? [];
  }
  #far(q) {
    const { st } = this.g,
      { at } = this;
    return abs(at.y + q.y - st.y) < 1.2 ? hypot(at.x + q.x - st.x, at.z + q.z - st.z) : 99;
  }
  get bar() {
    return min(...this.house.now.V.spots.bar.map(q => this.#far(q)));
  }
  get guest() {
    return this.seats.filter(e => e.thirsty && this.#far(e.q) < 1.9).sort((a, b) => this.#far(a.q) - this.#far(b.q))[0]; // prettier-ignore
  }
  get word() {
    return this.bar < 1.6 && this.full < TRAY ? 'Fill the tray' : 'Hand one over';
  }
  press() {
    if (this.fills) return;
    if (this.bar < 1.6 && this.full < TRAY) return void (this.fills = 1.6);
    const { guest: e } = this;
    if (!this.full) return this.hint('The tray is empty. The barrels are by the bar.', 3);
    if (!e) return this.hint('Nobody here has asked.', 2.5);
    const got = this.yard.back.keep.mug();
    if (!got) return this.ends(true);
    this.full--;
    e.thirsty = false;
    e.mug = this.g.stage.U.uTime.value + 14;
    this.any = true;
    this.g.sound.step?.('splash', 0.35);
    const k = floor(5 * hash(e.m.i, this.said++, 3391));
    this.hint(
      got.tip
        ? 'A coin more than it costs is pressed into your hand, and your hand is held a little too long.'
        : got.coin
          ? 'That was the fourth. Whoever stands at the barrels pushes a coin across to you with one finger.'
          : ['“At last.”', '“You were better with your fists,” somebody says, and laughs, and drinks.', 'It is taken from you without a look. There are two at it over there.', '“Half of it is gone!” Half of it is on your sleeve.', '“I had coin on you last time.” They do not say which way.'][k], // prettier-ignore
      3.5,
    );
  }
  walks(dt, want) {
    if (this.fills) return ((this.g.body.vx = this.g.body.vz = 0), true);
    want.x *= 0.85;
    want.z *= 0.85;
    return false;
  }
  step(dt) {
    const { body } = this.g;
    if (this.fills && (this.fills -= dt) <= 0) {
      this.fills = 0;
      this.full = TRAY;
      this.g.sound.step?.('splash', 0.8);
    }
    if (this.full && hypot(body.vx, body.vz) > 2.5 && (this.runs = (this.runs ?? 0) + dt) > 1.6) {
      this.runs = 0;
      this.full--;
      this.hint('One of them goes over the edge, and down somebody’s neck. Nobody can run with that.', 3.5);
    }
    // somebody has emptied theirs; those who can be reached with a tray
    if ((this.next = (this.next ?? 0) - dt) > 0) return;
    this.next = 2.5;
    const t = floor(this.g.stage.U.uTime.value),
      now = this.g.stage.U.uTime.value,
      l = this.seats.filter(e => !e.by && ['low', 'mid', 'high'].includes(e.as) && this.#far(e.q) < 99);
    for (let n = l.filter(e => e.thirsty).length, i = 0; n < WANT && i < 8 && l.length; i++) {
      const e = l[floor(hash(t, i, 3392) * l.length)];
      if (!e.thirsty && !(e.mug > now)) ((e.thirsty = true), n++);
    }
  }
  body() {
    return { act: this.fills ? 'interact' : 'tray' };
  }
  within(l) {
    l.push({ d: 1.4, label: 'Put the tray down', act: () => this.ends() });
  }
  left(done) {
    for (const e of this.seats) e.thirsty = false;
    const { served } = this.yard.back.keep;
    if (done) this.hint('They all have something in their hand now. “Enough,” says whoever stands at the barrels. “Or they will fall on the ones in the ring.”', 6); // prettier-ignore
    this.g.life.now?.told?.(`Carried mugs: ${served} this evening`);
  }
}

// Behind the ropes, where the stool is. While they box there is nothing to be done but to shout; then there is as long as it takes to breathe twenty times, and that is time for two or three things.
const DOES = {
    water: { long: 3.6, act: 'scoop', label: 'Hold the water for them' },
    wipes: { long: 4.2, act: 'rub', label: 'Wipe their eyes' },
    shuts: { long: 5, plays: 'holdsshut', label: 'Hold the cut shut' },
  },
  SAID = { waits: '“Wait. Let them come to you.”', goes: '“Go at them. Now.”' };
class Corner extends Toil {
  what = 'corner';
  look = [0.62, -0.06, 0.3];
  back = 1.5; // there is a wall of planks behind them, and then the people
  constructor(yard, id) {
    super(yard);
    this.id = id;
    const { now, rules: P } = this.house;
    this.name = P.name(id).replace(/,.*$/, '').replace(/^./, a => a.toUpperCase()); // prettier-ignore
    const b = now.b ?? P.s.night.bouts.find(b => b.won === undefined);
    this.b = b;
    this.i = [b.a, b.b].indexOf(id);
    const { V } = now,
      { ring } = V,
      // on a great night there is no bench for it, and one stands between the people
      e = this.i ? 1 : -1,
      q = V.spots.second[this.i] ?? { x: ring[0] + e * 1.9, y: V.spots.gate[3][1], z: ring[2] + e * 1.7 };
    this.stands(q, atan2(q.x - ring[0], q.z - ring[2]));
    yard.back.keep.stands(id);
    this.hint(now.bout ? `${this.name} sees you, and does not show it.` : `${this.name} will stand here. There is a bucket, a rag and a stool with three legs.`, 5); // prettier-ignore
  }
  get bout() {
    const { now } = this.house;
    return now.b === this.b ? now.bout : null;
  }
  get man() {
    return this.bout?.men[this.i];
  }
  get rests() {
    return this.bout?.stage === 'rests' && this.man?.mode === 'corner' && !this.bout.over;
  }
  get word() {
    return this.bout && !this.rests ? 'Shout' : null;
  }
  press() {
    if (!this.bout || this.rests || this.shouts > 0) return;
    this.shouts = 1.6;
    const { man: M } = this,
      O = M.other;
    // one sees more from there than in there
    const s = M.wind < 0.3 ? '“BREATHE!”' : O.wind < 0.25 ? '“They have nothing left! NOW!”' : M.hurt.eyeL > 0.5 || M.hurt.eyeR > 0.5 ? '“Turn your other eye to them!”' : Math.hypot(M.x, M.z) > 1.3 ? '“Off the ropes!”' : ['“Hands UP!”', '“Again! The same again!”', '“Yes! YES!”'][floor(this.t) % 3]; // prettier-ignore
    this.hint(s, 2);
  }
  step(dt) {
    const { bout, man: M } = this;
    if (this.shouts > 0) this.shouts -= dt;
    if (!bout) {
      // not yet, or it is over and they have been carried off
      if (this.was || this.b.won !== undefined) return this.ends(true);
      return;
    }
    this.was = true;
    if (this.does && (this.does.t += dt) > this.does.long) {
      const { what } = this.does;
      this.does = null;
      if (bout.helps(this.i, what)) this.hint({ water: `${this.name} takes a mouthful, and spits half of it into the bucket. The half is red.`, wipes: `There is an eye under it. It finds you.`, shuts: 'You press until your own hand is numb. When you take it away, it waits a moment before it begins again.' }[what], 3); // prettier-ignore
    }
    if (this.rests && this.round !== bout.round) {
      this.round = bout.round;
      this.told = false;
      this.hint(M.wind < 0.35 ? `${this.name} falls on to the stool, and hears nothing.` : `${this.name} sits down, and looks at you, and waits.`, 3); // prettier-ignore
    }
    if (!this.rests) this.does = null;
    if (bout.over && !this.ended) {
      this.ended = true;
      const won = bout.over.won === this.i,
        coin = this.yard.back.keep.over(this.id, won);
      this.hint(won ? `${this.name} looks for somebody in all those faces, and it is you.${coin ? ' Later there is a coin in your hand, and it is wet.' : ''}` : `You get ${this.name} under the arms. They are heavier than they look. “Was it close?” they ask. You say that it was.`, 8); // prettier-ignore
      this.g.life.now?.told?.(`In somebody’s corner: ${won ? 'won' : 'lost'}`);
    }
  }
  body() {
    const { does: D } = this;
    if (D) return { ...(D.plays ? { plays: { name: D.plays, t: D.t } } : { time: D.t }), act: D.act ?? 'idle-subtle' }; // prettier-ignore
    return { act: this.shouts > 0 ? 'cheers' : this.bout ? 'idle-listening' : 'idle-subtle' };
  }
  within(l) {
    const { man: M, bout } = this;
    if (this.rests && !this.does) {
      const H = M.hurt,
        does = what => () => (this.does = { what, t: 0, ...DOES[what] });
      let d = 0;
      const add = (label, act) => l.push({ d: (d += 0.1), label, act });
      if (M.wind < 0.9) add(DOES.water.label, does('water'));
      if (max(H.browL, H.browR) > 0.3) add(DOES.shuts.label, does('shuts'));
      if (max(H.eyeL, H.eyeR) > 0.15) add(DOES.wipes.label, does('wipes'));
      if (!this.told)
        for (const k in SAID)
          add(SAID[k], () => {
            this.told = bout.helps(this.i, k);
            this.hint(`${this.name} nods. It is not certain that they have understood.`, 3);
          });
      return;
    }
    if (!this.bout) l.push({ d: 0, label: 'Go back among the others', act: () => this.ends() });
  }
}

// What has been fetched from the market, on one shoulder, as far as the pot.
class Sack extends Toil {
  held = false;
  what = 'barley';
  word = 'Put it down';
  get near() {
    const { pot } = this.spots,
      { st } = this.g;
    return hypot(this.at.x + pot.x - st.x, this.at.z + pot.z - st.z) < 1.9;
  }
  press() {
    if (!this.near) return this.hint('It belongs beside the pot, in the yard behind.', 3);
    this.ends(true);
  }
  walks(dt, want) {
    want.x *= 0.8;
    want.z *= 0.8;
    want.jog = false;
    return false;
  }
  body() {
    return { act: 'sack' };
  }
  within(l) {
    if (this.near) l.push({ d: 0, label: 'Put the barley down', act: () => this.ends(true) });
  }
  left(done) {
    if (done) this.yard.delivers();
  }
}

// Two who have been at each other for an hour, and now have hold of each other's hand. It is the same movement for both (base/gestures.js), begun at the same moment.
const APART = 0.95,
  LONG = 2.9;
class Shakes extends Toil {
  what = 'shakes';
  look = [1.25, -0.06, 0];
  constructor(yard, id) {
    super(yard);
    const o = yard.is.get(id),
      { st } = this.g,
      x = st.x - this.at.x,
      z = st.z - this.at.z,
      yaw = atan2(x - o.x, z - o.z);
    this.id = id;
    this.stands({ x, z }, yaw);
    this.other = { x: x - Math.sin(yaw) * APART, z: z - Math.cos(yaw) * APART, yaw: yaw + Math.PI, does: 'shakes' }; // prettier-ignore
    this.from = null;
  }
  step() {
    // not before the other one stands there
    const o = this.yard.is.get(this.id),
      here = o && hypot(o.x - this.other.x, o.z - this.other.z) < 0.06;
    if (here) this.from ??= this.t + 0.25;
    if (this.t > (this.from ?? 3) + LONG) this.ends(true);
  }
  get secs() {
    return this.from === null ? -1 : this.t - this.from;
  }
  body() {
    return { act: 'idle-subtle', ...(this.secs > 0 && { plays: { name: 'shakeshands', t: this.secs } }) };
  }
}
export const EVENING = { mugs: Mugs, corner: Corner, sack: Sack, shakes: Shakes };
