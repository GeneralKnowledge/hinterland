// Fights without end: in the pit of a city one bout after another, only to be looked at. The camera goes round the two, finds a good side and stays with
// them, whoever wins holds an arm up, and then come the next two. Nothing of it counts: no coin, no names in anybody's book (watch.js has set the game aside).
// It is there so that the movements can be judged. Every fight has a number, and the same number is the same fight, blow for blow, in any world; the clock beside
// it says where in it one is. It can be stopped, slowed, gone back in and gone through a fifteenth of a second at a time.
//   card(n)    who fights in number n: { men: two sets of dials for boxing.js }
//   Tape       a bout as it happens and the last half minute of it, to go to and fro in. For js/pit.js it is a Bout like any other
//   Eye        the camera: where from, and how long the lens. In metres from the middle of the ring
//   Fights     all of it together, as watch.js wants a film
import { Bout, HALF, STEP, level } from 'base/boxing.js';
import { over } from 'base/acting.js';
import { OPEN, dials } from 'base/pit.js';
import { hash } from 'base/random.js';
import { Corner, LEVEL } from '../ringside.js';

const { sin, cos, abs, min, max, hypot, atan2, atan, asin, exp, floor, PI } = Math,
  RAD = PI / 180,
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  mix = (a, b, k) => a + (b - a) * k,
  clamp = (v, a, b) => max(a, min(b, v)),
  KEPT = 1500, // steps of a bout that can be gone back over: half a minute
  LIES = 3.4, // seconds after a fall; then comes the next round, for nobody wants to look at two stools
  PROUD = 9, // and after the end, before the next two
  SLOW = 0.2,
  BIT = 1 / 15,
  ROUNDS = 8;

// ---------------------------------------------------------------- who fights
const KINDS = [
  ['kicker', 'elbows'], ['boxer', 'brawler'], ['boxer', 'kicker'], ['elbows', 'brawler'], ['boxer', 'elbows'],
  ['brawler', 'kicker'], ['boxer', 'boxer'], ['elbows', 'elbows'], ['kicker', 'kicker'], ['brawler', 'brawler'],
]; // prettier-ignore
export function card(n) {
  const h = i => hash(n, i, 2361),
    kinds = KINDS[(n - 1) % KINDS.length],
    turn = h(1) < 0.5,
    good = 1 + 14 * h(2) ** 1.5, // how many fights they have behind them, both about as many: a bout that is over at once shows nothing
    odd = n % 5 ? null : +(h(5) < 0.5); // but every fifth is somebody who knows how, against somebody who does not
  // and now and then one of them has something hidden, or somebody up there has a knife
  const foul = n % 12 === 4 ? 'club' : n % 12 === 8 ? 'knuckles' : null,
    who = +(h(6) < 0.5);
  return {
    n,
    how: n % 12 ? {} : { knife: { who, round: 1 + (h(7) < 0.4), after: 6 + 12 * h(8) } },
    men: [0, 1].map(i => ({
      hides: who === i ? foul : null,
      ...dials(`${n} ${i ? 'b' : 'a'}`, odd === null ? good * (0.85 + 0.3 * h(3 + i)) : odd === i ? 14 : 0.5),
      style: kinds[+(turn !== !!i)],
    })),
  };
}
export const STYLE = { boxer: 'a boxer', kicker: 'a kicker', elbows: 'elbows and knees', brawler: 'a brawler', sticks: 'one with a stick' }; // prettier-ignore
// What each blow, and each way of not getting it, is called.
export const CALLED = {
  jab: 'jab', cross: 'cross', hook: 'hook', swing: 'wild swing', uppercut: 'uppercut', dig: 'hook to the body', bodyjab: 'jab to the body', bodycross: 'cross to the body',
  lungepunch: 'lunging punch', knifehand: 'edge of the hand', frontkick: 'front kick', sidekick: 'side kick', roundkick: 'round kick', legkick: 'kick to the thigh', lowkick: 'kick to the shin', kneepunch: 'fist to the knee', lowpunch: 'punch from the knee', club: 'the club', stick: 'stick to the head', lowstick: 'stick to the ribs', poke: 'poke with the stick',
  knee: 'knee', elbow: 'elbow', elbowup: 'rising elbow', elbowdown: 'falling elbow', spinelbow: 'spinning elbow', headbutt: 'head butt',
}; // prettier-ignore
export const WARDS = {
  block: 'arm up', shell: 'covers up', slip: 'slips aside', weave: 'weaves under', duck: 'ducks', pull: 'leans back', low: 'covers the body',
  risingblock: 'rising block', highblock: 'high block', midblock: 'middle block', lowblock: 'low block', sweepblock: 'sweeping block',
}; // prettier-ignore

// ---------------------------------------------------------------- the bout, to and fro
export class Tape {
  constructor(n, how = {}) {
    this.card = card(n);
    this.bout = new Bout(n, ...this.card.men, { rounds: ROUNDS, ...this.card.how, ...how });
    this.frames = [];
    this.from = 0; // which step the first of them is
    this.head = 0; // where one is, in steps
    this.news = [];
    this.last = [null, null];
    this.was = [{}, {}];
    this.#more();
  }
  get #end() {
    return this.from + this.frames.length - 1;
  }
  // The last thing each of them did, and what came of it.
  #notes() {
    const b = this.bout;
    this.bout.men.forEach((m, i) => {
      const { punch: p, def: d } = m,
        was = this.was[i];
      if (p && p !== was.p)
        this.last[i] = {
          does: (p.answer ? 'answers: ' : '') + (CALLED[p.name] ?? p.name),
          how: '',
          blow: p.name,
        };
      else if (d && d !== was.d) this.last[i] = { does: WARDS[d.act] ?? WARDS[d.kind] ?? d.kind, how: '' };
      const mine = this.last[i],
        q = p ?? was.p;
      if (mine?.blow && q && !mine.how)
        if (q.done) mine.how = q.missed ? 'misses' : q.caught ? 'is blocked' : 'lands';
        else if (!p) mine.how = 'is broken off';
      if (m.mode === 'down' && was.mode !== 'down') this.last[i] = { does: 'goes down', how: '' };
      if (m.mode === 'won' && was.mode !== 'won') this.last[i] = { does: 'wins', how: '' };
      if (m.mode === 'beaten' && was.mode !== 'beaten') this.last[i] = { does: 'has had enough', how: '' };
      if (m.knife && !was.knife) this.last[i] = { does: 'has a knife in the side', how: '' };
      if (b.over?.how === 'cheated' && b.over.won !== i && m.mode !== was.mode) this.last[i] = { does: m.hides === 'club' ? 'was seen with the club' : 'has brass in the rag, and it was seen', how: '' }; // prettier-ignore
      if (m.clinch && !was.clinch) this.last[i] = { does: 'holds on', how: '' };
      this.was[i] = { p, d, knife: m.knife, mode: m.mode, clinch: m.clinch };
    });
  }
  #more() {
    const { bout: b, frames } = this;
    let cut = false;
    if (frames.length) {
      b.step(STEP);
      // on to the next round
      if (b.stage === 'rests' && b.since > LIES) {
        cut = true;
        while (b.stage === 'rests') b.step(STEP);
      }
    }
    this.#notes();
    const { t, stage, round } = b;
    if (b.over) this.ended ??= t;
    frames.push({
      t, stage, round, cut, over: b.over, blade: b.blade && { ...b.blade }, news: cut ? [] : b.news.slice(),
      men: b.men.map((m, i) => {
        const { plays, ...l } = m.look,
          { made } = plays ?? {};
        return { look: { ...l, ...(plays && { plays: { ...plays, ...(made && { made: Float64Array.from(made) }) } }) }, mode: m.mode, bars: m.bars, hurt: { ...m.hurt }, wounds: m.wounds, knife: m.knife, last: this.last[i] && { ...this.last[i] } }; // prettier-ignore
      }),
    }); // prettier-ignore
    b.news.length = 0;
    if (frames.length > KEPT + 200) this.from += frames.splice(0, 200).length;
  }
  frame(i) {
    while (i > this.#end) this.#more();
    return this.frames[max(0, i - this.from)];
  }
  get now() {
    return this.frame(floor(this.head));
  }
  // In place of a Bout's own.
  step(dt) {
    const was = floor(this.head);
    this.head += dt / STEP;
    for (let i = was + 1; i <= floor(this.head); i++) {
      const { news, cut } = this.frame(i);
      this.news.push(...news);
      this.jumps ||= cut; // both are somewhere else now: whoever films it begins anew
    }
  }
  // Back by so many seconds, as far as it is kept; less than 0: on.
  back(secs) {
    if (secs < 0) this.step(-secs);
    else this.head = max(this.from, this.head - secs / STEP);
    this.news.length = 0;
  }
  // Slowed down there are more pictures than steps: what lies between two of them is worked out.
  get men() {
    const { head } = this,
      k = head - floor(head),
      a = this.now;
    if (this.seen?.head === head) return this.seen.men;
    const b = this.frame(floor(head) + 1),
      men = a.men.map((m, i) => {
        const n = b.men[i],
          [l, o] = [m.look, n.look];
        if (k < 0.02 || b.cut) return m;
        const look = { ...l, x: mix(l.x, o.x, k), z: mix(l.z, o.z, k), yaw: l.yaw + wrap(o.yaw - l.yaw) * k },
          [p, q] = [l.plays, o.plays];
        if (p?.made && q?.made) look.plays = { ...p, made: over(Float64Array.from(p.made), q.made, k) };
        else if (p && q && p.name === q.name && p.n === q.n && p.t <= q.t) look.plays = { ...p, t: mix(p.t, q.t, k), ...(p.root && q.root && { root: p.root.map((v, c) => mix(v, q.root[c], k)) }) }; // prettier-ignore
        return { ...m, look };
      });
    this.seen = { head, men };
    return men;
  }
  get t() {
    return this.now.t;
  }
  get blade() {
    return this.now.blade;
  }
  get stage() {
    return this.now.stage;
  }
  get round() {
    return this.now.round;
  }
  get over() {
    return this.now.over;
  }
  // How long it has been over, or 0.
  get since() {
    return this.over ? max(0, this.t - this.ended) : 0;
  }
}

// ---------------------------------------------------------------- the camera
// far: metres from between them; rise: how steeply it looks down, in degrees; on: how high what it looks at is; tall, more: how much is to be in the picture,
// upwards, and beside the two; side: it keeps to where both are seen from the side; still: how slowly it goes round.
export const VIEWS = [
  { name: 'Circling', far: 3.1, rise: 9, on: 0.98, tall: 2.15, more: 1.3 },
  { name: 'Side on', far: 3.3, rise: 4, on: 0.95, tall: 2.15, more: 1.3, side: true },
  { name: 'Close', far: 2.2, rise: 5, on: 1.35, tall: 1.05, more: 0.7 },
  { name: 'Feet', far: 2.6, rise: 7, on: 0.42, tall: 0.95, more: 0.9, side: true },
  { name: 'Above', far: 4.6, rise: 62, on: 0.6, tall: 2.4, more: 1.2 },
];
export class Eye {
  // wall: how far from the middle of the ring it may go, low down; past that a rope would be right before the lens, or people
  constructor(wall = HALF - 0.15) {
    Object.assign(this, { wall, view: 0, a: 0.6, way: 1, hand: 0, lift: 0, near: 1, at: null, look: 0 });
  }
  cut() {
    this.at = null;
  }
  // By hand: round, up, nearer.
  turn(round, up) {
    this.hand = 7;
    this.a = wrap(this.a + round);
    this.lift = clamp(this.lift + up, -0.15, 1.1);
  }
  nearer(k) {
    this.near = clamp(this.near * k, 0.4, 1.6);
  }
  // How far it can go that way before it is at the wall.
  #room(m, a) {
    const s = sin(a),
      c = cos(a),
      to = (p, d) => (abs(d) < 1e-6 ? 99 : ((d > 0 ? this.wall : -this.wall) - p) / d);
    return max(0.5, min(to(m.x, s), to(m.z, c)));
  }
  // Which way round is the best now, of all there are: both of them from the side, room enough, and not far from where it is.
  #best(m, line, view, far, aspect) {
    let best = -1e9,
      to = this.a;
    for (let i = 0; i < 36; i++) {
      const a = (i * PI) / 18,
        by = abs(wrap(a - this.a)),
        k =
          1.5 * abs(sin(a - line)) ** 0.7 * min(1, aspect + 0.2) + // upright there is no room for two side by side
          (aspect < 1 ? 2.4 : 1.2) * min(1, this.#room(m, a) / far) -
          0.42 * by +
          (view.side ? 0 : 0.5 * cos(wrap(a - this.a - this.way * 0.8)));
      if (k > best) [best, to] = [k, a];
    }
    return to;
  }
  // two: what is looked at, one or two { x, z, yaw }; won: only the first of them, from in front; aspect: of the picture; under: how much of it, from below, has
  // words over it. Gives { x, y, z, yaw, pitch, fov }.
  step(dt, two, { aspect = 1.6, won = false, under = 0 } = {}) {
    const view = won ? { far: 2.7, rise: 3, on: 1.3, tall: 2.2, more: 1.3 } : VIEWS[this.view],
      [p, q = p] = two,
      m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 },
      apart = hypot(p.x - q.x, p.z - q.z),
      line = atan2(p.x - q.x, p.z - q.z),
      fresh = !this.at,
      ease = k => (fresh ? 1 : 1 - exp(-dt * k)),
      // on an upright telephone from further off, or the lens would have to be wider than anybody's eye
      far = max(view.far, ((this.at?.apart ?? apart) + view.more) / aspect / 1.6) * this.near;
    this.at ??= { ...m, apart, d: far, rise: view.rise * RAD, on: view.on, tall: view.tall, more: view.more, low: under }; // prettier-ignore
    const o = this.at;
    this.hand = max(0, this.hand - dt);
    if (!this.hand) {
      this.lift *= exp(-dt * 0.8);
      if ((this.look -= dt) < 0 || fresh) {
        this.look = 0.35;
        this.goal = won ? p.yaw + PI + 0.35 : this.#best(m, line, view, far, aspect);
        if (hash(floor(this.a * 40), 3, 2362) < 0.02) this.way *= -1;
      }
      const by = wrap(this.goal - this.a),
        most = (won ? 1.8 : view.side ? 1.0 : 0.42) * dt;
      this.a = fresh && won ? this.goal : wrap(this.a + clamp(by * ease(1.6), -most, most));
    }
    o.x += (m.x - o.x) * ease(4.5);
    o.z += (m.z - o.z) * ease(4.5);
    o.apart += (max(apart, 0.6) - o.apart) * ease(apart > o.apart ? 6 : 1.5);
    for (const k of ['on', 'tall', 'more']) o[k] += (view[k] - o[k]) * ease(2.4);
    o.low += (under - o.low) * ease(3);
    o.rise += (view.rise * RAD + this.lift - o.rise) * ease(3);
    // higher up it may go over the heads of whoever stands round
    const flat = min(far * cos(o.rise), o.rise > 0.62 ? 9 : this.#room(o, this.a));
    o.d += (flat - o.d) * ease(flat < o.d ? 8 : 2);
    const d = max(0.8, o.rise > 0.62 ? o.d : min(o.d, this.#room(o, this.a))),
      up = o.on + max(d * Math.tan(o.rise), far * sin(o.rise) * 0.9),
      long = hypot(d, up - o.on),
      wide = (o.apart * max(0.25, abs(sin(this.a - line))) + o.more) * this.near ** 0.5,
      tall = o.tall * this.near ** 0.5,
      free = 1 - o.low, // of the height of the picture
      fov = clamp((2 * atan(max(tall / free, wide / aspect) / 2 / long)) / RAD, 16, aspect < 1 ? 94 : 80);
    return {
      x: o.x + sin(this.a) * d,
      z: o.z + cos(this.a) * d,
      y: up,
      yaw: this.a,
      // what is looked at is in the middle of what is free
      pitch: -asin(clamp((up - o.on) / long, -1, 1)) - atan(o.low * Math.tan((fov * RAD) / 2)),
      fov,
    };
  }
}

// ---------------------------------------------------------------- all of it
const LOOK = `#watch .bout{pointer-events:none}#watch .bout .on{display:flex;justify-content:space-between;color:#e3b27c;font-size:16px;margin-bottom:4px;font-variant-numeric:tabular-nums;text-shadow:0 1px 3px #000}
#watch .bout .two{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:10px}
#watch.own .foot>:not(.bout){display:none}#watch.own .bout{transition:transform .8s}#watch.own.still .bout{transform:translateY(112px)}
@media (max-height:480px){#watch.own.still .bout{transform:translateY(56px)}#watch .bout .two{margin-bottom:6px}}`,
  HOSE = ['#8a3325', '#59626b'], // as js/pit.js dresses them
  el = (tag, more = {}, ...inside) => {
    const e = Object.assign(document.createElement(tag), more);
    e.append(...inside);
    return e;
  };
export class Fights {
  // great: on a night when people are the ring
  constructor(g, w, { great = false, city } = {}) {
    Object.assign(this, { g, w, great, slow: false, hold: false, turning: null });
    this.pit = (g.cities.find(c => c.id === city) ?? g.cities.find(c => c.pit.stops().length))?.pit;
    if (!this.#goes()) return;
    this.was = { wide: [...g.stage.wide], patience: g.stage.patience };
    this.eye = new Eye();
    this.#panel();
    this.show((g.shell.prefs.bout ?? 0) + 1);
    this.#picture(0);
  }
  // Into the pit, on an evening on which there is somebody in it.
  #goes() {
    const { g, great, pit } = this,
      { st } = g;
    if (!pit) return false;
    for (let i = 0; i < 30; i++) {
      st.T = floor(st.T) + (i || st.T % 1 > OPEN - 0.03 ? 1 : 0) + 0.5;
      g.living.advance(g.date());
      if (great) pit.rules?.makes();
      if (pit.rules?.s.night?.bouts.length && pit.great === great) break;
    }
    pit.show = this;
    const [, inside] = pit.stops()[great ? 2 : 1],
      p = inside();
    g.visit(p);
    this.T = st.T;
    const { now } = g.vale.rooms;
    if (now?.club !== pit) return !!(pit.show = null);
    // the traveller, whom nobody sees, hangs in the air over the ring: there they are in nobody's way, and hear it all
    const [x, y, z] = pit.now.V.ring;
    this.mid = { x: now.at.x + x, y: now.at.y + y, z: now.at.z + z };
    return (this.on = true);
  }
  // Number n, from its beginning.
  show(n) {
    const { g, pit } = this;
    this.n = n = max(1, n);
    this.ended = false;
    g.shell.prefs.bout = n;
    const tape = (this.tape = new Tape(n, { wall: this.great && 'people' })),
      sits = new Set((pit.now.seats ?? []).map(e => e.m)),
      can = pit.city.folk.filter(
        m => !m.p.dead && !sits.has(m) && pit.rules.fits(pit.city.thousand.mind(m.i)),
      ),
      a = can[floor(hash(n, 1, 2363) * can.length)],
      others = can.filter(m => m !== a && m.p.name !== a.p.name),
      men = [a, others[floor(hash(n, 2, 2363) * others.length)]];
    pit.shows(tape, men);
    this.names = men.map(m => m.p.name);
    this.names.forEach((name, i) => {
      this.sides[i].is(name, `${LEVEL[level(tape.card.men[i].skill)]}, ${STYLE[tape.card.men[i].style]}`);
    });
    this.eye.cut();
  }
  // The next, or the same again: dark for a moment, and who it is.
  to(n) {
    n = max(1, n);
    const { dark } = this.w,
      kinds = card(n).men.map(
        m => `${LEVEL[level(m.skill)].toLowerCase()} (${STYLE[m.style].replace(/^a /, '')})`,
      );
    dark.children[0].textContent = `Fight ${n}`;
    dark.children[1].textContent = `${kinds[0]} against ${kinds[1]}`.replace(/^./, c => c.toUpperCase());
    dark.style.opacity = 1;
    this.turning = { n, t: 0 };
    this.hold = false;
  }
  back(secs) {
    this.tape.back(secs);
  }
  // ---- what is to be pressed
  #panel() {
    if (!document.getElementById('bouts-look'))
      document.head.append(el('style', { id: 'bouts-look', textContent: LOOK }));
    const button = (textContent, onclick) => el('button', { className: 'quiet', textContent, onclick });
    this.sides = HOSE.map((c, i) => new Corner(c, !!i));
    this.said = el('span');
    this.clock = el('span');
    const B = (this.buttons = {
      hold: button('Pause', () => (this.hold = !this.hold)),
      slow: button('Slow', () => (this.hold ? this.back(-BIT) : (this.slow = !this.slow))),
      back: button('Back 5 seconds', () => this.back(this.hold ? BIT : 5)),
      view: button('', () => (this.eye.view = (this.eye.view + 1) % VIEWS.length)),
      before: button('Fight before', () => this.to(this.n - 1)),
      again: button('Same again', () => this.to(this.n)),
      next: button('Next fight', () => this.to(this.n + 1)),
      list: button(this.w.from === 'play' ? 'Leave' : 'List', () => (this.w.from === 'play' ? this.w.leave() : this.w.choose())), // prettier-ignore
    });
    this.panel = el(
      'div',
      { className: 'bout' },
      el('div', { className: 'on' }, this.said, this.clock),
      el('div', { className: 'two' }, ...this.sides.map(s => s.el)),
      el('div', { className: 'rows' }, el('div', { className: 'row' }, B.hold, B.back, B.slow, B.view), el('div', { className: 'row' }, B.before, B.again, B.next, B.list)), // prettier-ignore
    );
    this.keys = { Space: B.hold, KeyS: B.slow, KeyF: B.slow, ArrowLeft: B.back, KeyV: B.view, KeyR: B.again, ArrowRight: B.next, Escape: B.list }; // prettier-ignore
  }
  #words() {
    const { tape: a, buttons: B, hold, slow } = this,
      set = (e, t) => e.textContent !== t && (e.textContent = t),
      s = floor(a.t),
      { over: o } = a;
    set(this.said, o ? `${this.names[o.won]} wins: ${o.how}` : `Fight ${this.n}, round ${max(1, a.round)}`);
    set(this.clock, `${o ? `Fight ${this.n}, ` : ''}${floor(s / 60)}:${String(s % 60).padStart(2, '0')}${hold ? '.' + floor((a.t % 1) * 10) : ''}`); // prettier-ignore
    a.now.men.forEach((m, i) => this.sides[i].now(m, m.last ? `${m.last.does}${m.last.how && ' '}${m.last.how}` : '')); // prettier-ignore
    set(B.hold, hold ? 'Go on' : 'Pause');
    set(B.back, hold ? 'A bit back' : 'Back 5 seconds');
    set(B.slow, hold ? 'A bit on' : 'Slow');
    B.slow.setAttribute('aria-pressed', slow && !hold);
    set(B.view, VIEWS[this.eye.view].name);
  }
  // By finger, by mouse or by the right stick.
  turn(round, up) {
    this.eye.turn(round, up);
  }
  nearer(k) {
    this.eye.nearer(k);
  }
  // ---- each frame, as watch.js asks for it
  get holds() {
    return this.hold;
  }
  step(dt) {
    const { g, tape, mid } = this,
      { st } = g,
      secs = this.hold ? 1e-5 : dt * (this.slow ? SLOW : 1);
    if (this.turning) {
      const T = this.turning;
      T.t += dt;
      if (T.t > 0.55 && T.n) {
        this.show(T.n);
        T.n = 0;
      }
      if (T.t > 1.9) {
        this.w.dark.style.opacity = 0;
        this.turning = null;
      }
    } else if (tape.since > PROUD) this.to(this.n + 1);
    // it stays the same evening for as long as anybody wants to look
    Object.assign(st, { T: this.T, x: mid.x, y: mid.y + 2.6, z: mid.z, hp: 1, first: true });
    if (!this.turning?.n) g.update(this.turning ? 1e-5 : secs);
    st.T = this.T;
    this.#picture(dt);
    this.#words();
    return '';
  }
  #picture(dt) {
    const { g, tape, mid, eye } = this,
      { stage } = g,
      { over: o } = tape,
      men = tape.men.map(m => m.look),
      won = !!o && tape.since > 0.6,
      down = tape.stage === 'boxes' ? null : tape.men.find(m => m.mode === 'down')?.look, // the other one goes to their corner, and may
      still = this.w.sheet.el.classList.contains('still');
    if (won !== this.wins || tape.jumps) {
      if (!won || o.how) eye.cut();
      tape.jumps = false;
    }
    this.wins = won;
    const box = this.panel.offsetHeight / innerHeight,
      p = eye.step(dt, won ? [men[o.won]] : down ? [down] : men, {
        aspect: innerWidth / innerHeight,
        won,
        under: clamp(still ? box - 112 / innerHeight : box, 0, 0.5) * 0.8,
      });
    stage.looks = { x: mid.x + p.x, y: mid.y + p.y, z: mid.z + p.z, yaw: p.yaw, pitch: p.pitch, roll: 0 };
    Object.assign(stage.eye, stage.looks);
    stage.wide = [p.fov, p.fov];
    stage.cam.fov = p.fov;
    stage.cam.updateProjectionMatrix();
  }
  draw(full) {
    this.g.draw(full);
  }
  skip() {
    this.to(this.n + 1);
    return true;
  }
  end() {
    const { g, was, pit } = this;
    pit.shows(null);
    this.w.dark.style.opacity = 0;
    g.stage.looks = null;
    g.stage.wide = was.wide;
    g.stage.cam.fov = was.wide[innerWidth > innerHeight ? 0 : 1];
    g.stage.cam.updateProjectionMatrix();
    g.vale.rooms.empty();
  }
}
const scene = (id, title, about, how) => ({
  id,
  part: 'Fights without end',
  title,
  about,
  if: g => g.cities.some(c => c.pit?.stops().length),
  flow(g, w) {
    const f = new Fights(g, w, { ...how, city: this.city });
    return f.on ? f : null;
  },
});
export const BOUTS = [
  scene('fights', 'Fights in the pit', 'One after another, with nothing at stake.', {}),
  scene('great fights', 'Fights on a great night', 'The same without ropes, among everybody who could get in.', { great: true }), // prettier-ignore
];
