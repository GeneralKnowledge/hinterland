// Looking on: somebody's life, or a moment of the world, without playing it. A list on the title and in the pause menu, one tap to begin, one to the
// next and one to the one before. The camera goes by itself, and a line or two says who this is and what is going on.
// What there is to see is data: watch/scenes.js (kinds of life and moments) and watch/found.js (stories that tools/seek-stories.mjs found in worlds of
// their own, with their seeds and days). Nothing here makes anything happen: it goes to a place at an hour and looks.
//
// A scene: { id, part (the heading it is under), title, about (a line for the list),
//   seed: 5,                       the world it is in; left out, whichever world there is
//   ahead: 40,                     so many days go by first, as if somebody had been away
//   sky: 'clear',                  a kind of weather, else the world's own
//   if(g):                         left out of the list if this says no
//   set(g, w):                     gets everything ready. Gives what the beats need, as w.it; null: there is nothing of the kind in this world
//   beats: [{ T, secs, say, who, at, far, high, side, each }]      one after the other, with a cut between; after the last it begins again
//   over(g, w): true once there is nothing more to see, and the next scene comes
//   own: true: its world is begun anew each time; once: true: after the last beat comes the next scene
//   end(g, w) }
// In a beat: T: the hour, as a share of the day from sunrise, or (g, w) => hour; left out, time goes on. say: words, or (g, w) => words, asked again and again.
//   who(g, w): { x, y, z, yaw } of whoever is followed, now, or null while they can't be seen; then the camera looks at `at(g, w)`, a place.
//   far: metres from them. high: how far above their eyes, in degrees. side: from where, 0 in front of them. secs: how long, 24 if left out.
//   each(g, w, dt): anything else, each frame. day: it is on that day of the world. card: words between it and the one before.
//   sky: 'sun' or 'moon', to look up at it from `at` instead.
import { Leaf } from 'base/leaf.js';
import { heavens } from 'base/moon.js';
import { sample, water } from './map.js';
import { SCENES } from './watch/scenes.js';
import { FOUND } from './watch/found.js';

const $ = id => document.getElementById(id),
  RAD = Math.PI / 180,
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  ORDER = ['Lives', 'Stories that happened', 'Moments'],
  STYLE = `#watch{position:fixed;inset:0;z-index:25;touch-action:none;color:#fff4e2}#watch[hidden]{display:none}
#watch .dark{position:absolute;inset:0;background:#1b1210;opacity:0;transition:opacity .5s;pointer-events:none;display:flex;flex-direction:column;justify-content:center;gap:8px;padding:0 max(24px,calc(50vw - 300px))}
#watch .dark b{font-size:30px;font-weight:normal}#watch .dark span{opacity:.8}
#watch .foot{position:absolute;left:0;right:0;bottom:0;padding:44px max(16px,calc(50vw - 340px)) calc(14px + env(safe-area-inset-bottom));background:linear-gradient(0deg,#1b1210e6 45%,#1b121000);pointer-events:none}
#watch h2{margin:0 0 2px;font-size:20px;font-weight:normal;color:#e3b27c}#watch p{margin:0 0 10px;min-height:2.9em;text-shadow:0 1px 3px #000}
#watch .hush{position:absolute;z-index:1;top:calc(10px + env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));min-height:44px;padding:6px 14px;font-size:15px;background:#1b121066}
#watch .row{display:flex;gap:8px;pointer-events:auto}#watch .row button{flex:1 1 0;min-width:0;min-height:48px;padding:6px 4px;font-size:16px}
@media (max-height:480px){#watch p{min-height:1.5em;margin-bottom:6px}#watch h2{font-size:17px}#watch .foot{padding-top:24px}}`;

export class Watch {
  constructor(g) {
    this.g = g;
    this.on = false;
    this.now = null; // the scene
    this.was = null; // the game that was set aside
    document.head.append(Object.assign(document.createElement('style'), { textContent: STYLE }));
    const el = (this.el = document.createElement('section'));
    this.sheet = { el };
    el.id = 'watch';
    el.hidden = true;
    el.innerHTML =
      '<div class="dark"><b></b><span></span></div><div class="foot"><h2></h2><p role="status"></p><div class="row"><button data-k="before" aria-label="The one before">Previous</button><button class="quiet" data-k="on">Skip ahead</button><button class="quiet" data-k="list">List</button><button data-k="next">Next</button></div></div>';
    document.body.append(el);
    [this.dark, this.head, this.text] = ['.dark', 'h2', '.foot p'].map(q => el.querySelector(q));
    const does = { before: () => this.step(-1), next: () => this.step(1), on: () => this.skip(), list: () => this.choose() }; // prettier-ignore
    for (const b of el.querySelectorAll('button')) b.onclick = () => does[b.dataset.k]();
    if (g.shell.settings)
      el.append(Object.assign(g.shell.settings.button(true), { className: 'quiet hush' }));
    this.#fingers(el);
    this.leaf = new Leaf({ title: 'Watch', lines: () => this.#lines(), onShut: () => this.leave() });
    // Whatever means to go on playing goes back to the game that was set aside.
    const { shell } = g,
      play = shell.play.bind(shell);
    shell.play = () => (this.was ? this.leave() : play());
    addEventListener('keydown', e => {
      if (!this.on || shell.sheet !== this.sheet) return;
      const f = { ArrowRight: does.next, ArrowLeft: does.before, Space: does.on, Escape: does.list }[e.code];
      if (!f) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      f();
    }, true); // prettier-ignore
  }
  get list() {
    return (this.all ??= [...SCENES, ...FOUND])
      .filter(s => !s.if || s.if(this.g))
      .sort((a, b) => ORDER.indexOf(a.part) - ORDER.indexOf(b.part));
  }
  #lines() {
    const l = [];
    let part;
    for (const s of this.list) {
      if (s.part !== part) l.push({ head: (part = s.part) });
      l.push({ act: [s.title, () => this.start(s)] }, { text: '', small: s.about });
    }
    const films = this.g.films?.list;
    if (films?.length) l.push({ head: 'Films' }, ...films.flatMap(f => [{ act: [f.title, () => this.#film(f)] }, { text: '', small: f.about }])); // prettier-ignore
    return l;
  }
  #film(f) {
    this.leave();
    const { from } = this;
    f.play(() => {
      this.choose();
      this.from = from; // while a film ends, neither the title nor the menu is there to tell
    });
  }
  choose() {
    const { shell } = this.g;
    if (!this.was && !shell.sheet) this.from = $('title').hidden ? 'menu' : 'title';
    this.on = false;
    this.g.sound.mute(true);
    shell.aside(this.leaf);
  }

  // ---------------------------------------------------------------- one game set aside for another
  #aside() {
    if (this.was) return;
    const { g } = this,
      { shell, st, quality } = g;
    this.was = { game: structuredClone({ ...g.saved(), worlds: g.worlds() }), first: st.first, ready: shell.ready, seed: st.seed, auto: quality.auto }; // prettier-ignore
    shell.ready = false; // nothing that happens here is kept
    this.fresh = null;
    st.first = false;
    st.sword = 0;
    if (g.flight.on) g.land();
  }
  leave() {
    const { g, was } = this,
      { shell } = g;
    this.on = false;
    this.#over();
    if (was) {
      this.was = null;
      g.recall(was.game);
      g.view(was.first);
      const { st } = g;
      g.visit({ x: st.x, y: st.y, z: st.z, yaw: st.yaw, pitch: st.pitch });
      shell.ready = was.ready;
    }
    this.cam = null;
    g.sound.mute(true);
    shell.title();
    if (this.from === 'menu') {
      $('title').hidden = true;
      $('menu').hidden = false;
    }
  }
  #over() {
    this.now?.end?.(this.g, this);
    this.now = null;
  }

  // ---------------------------------------------------------------- playing one
  step(by) {
    const l = this.list,
      i = l.indexOf(this.now ?? this.last);
    this.way = by;
    return this.start(l[(i + by + l.length) % l.length]);
  }
  async start(s) {
    const turn = (this.turn = (this.turn ?? 0) + 1),
      { g } = this,
      { shell, st, skies, sound } = g;
    if (shell.sheet !== this.sheet) shell.aside(this.sheet);
    sound.vol = shell.prefs.vol;
    sound.start(); // a telephone only allows it straight from the tap
    this.on = false;
    this.last = s;
    this.head.textContent = s.title;
    this.text.textContent = '';
    this.dark.children[0].textContent = s.title;
    this.dark.children[1].textContent = s.about;
    this.dark.style.opacity = 1;
    await new Promise(r => setTimeout(r, 550));
    if (turn !== this.turn) return; // tapped on already
    this.#aside();
    this.#over();
    // The same world for all that name none, and a new one wherever the last has moved on or was somebody else's.
    const key = `${s.seed ?? this.was.seed}+${s.ahead ?? 0}`;
    if (this.fresh !== key || s.own) {
      g.afresh(s.seed ?? this.was.seed);
      if (s.ahead) st.T += s.ahead;
      this.fresh = key;
    } else st.T++; // time only goes forward, so in the same world it is the morning after
    this.day = Math.floor(st.T);
    st.first = false;
    st.sword = 0;
    st.hp = 1;
    skies.set(s.sky ?? 'fair');
    skies.jump();
    this.now = s;
    this.i = -1;
    let it = null;
    try {
      it = await s.set?.(g, this);
      if (turn !== this.turn) return;
      if (it !== null) {
        this.it = it;
        this.#beat(0);
      }
    } catch (e) {
      console.error(`"${s.title}" could not be shown.`, e);
      it = null;
    }
    if (it === null) return void (await this.step(this.way ?? 1));
    this.on = true;
    this.dark.style.opacity = 0;
  }
  // Puts the traveller, whom nobody sees, somewhere at an hour; the country there is made.
  go(p, T) {
    const { g } = this;
    if (T !== undefined) this.hour(T);
    g.visit({ pitch: 0, yaw: 0, ...p });
    g.update(0);
  }
  hour(T) {
    const { st } = this.g;
    st.T = this.day + T;
    st.night = null;
    for (const p of this.g.folk()) p.advance();
  }
  // Lives through the days up to that one, wherever the traveller is. tools/seek-stories.mjs goes the same way, so that a story it finds is there again.
  until(day) {
    const { village } = this.g;
    while (this.day < day) {
      this.day++;
      this.hour(0.02);
      village.who();
    }
  }
  later(T) {
    this.hour(T);
    this.g.update(0);
    this.g.tend(0, true);
  }
  // The nearest of the people about who fits, followed by who they are from then on: gives them as they are now, or null.
  one(fits = () => true, to = this.g.st) {
    const { crowd } = this.g,
      o = crowd.list
        .filter(o => !o.dead && fits(o))
        .sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z))[0];
    if (!o) return null;
    let was = o;
    const f = () => {
      const q = crowd.list.find(q => q.id === o.id);
      if (q) was = q;
      return q ?? null;
    };
    f.p = o.p;
    f.last = () => was;
    return f;
  }
  skip() {
    if (this.now && this.on) this.#cut();
  }
  #cut() {
    const { beats, once } = this.now,
      next = beats[(this.i + 1) % beats.length];
    if (once && this.i === beats.length - 1) return void this.step(1);
    this.dark.children[0].textContent = next.card ?? '';
    this.dark.children[1].textContent = '';
    this.dark.style.transition = 'none';
    this.dark.style.opacity = 1;
    const turn = this.turn;
    this.on = false;
    setTimeout(
      () => {
        if (turn !== this.turn || !this.now) return;
        this.#beat(this.i + 1);
        this.on = this.g.shell.sheet === this.sheet;
        this.dark.style.transition = '';
        this.dark.style.opacity = 0;
      },
      next.card ? 1300 : 60,
    );
  }
  #beat(i) {
    const { g } = this,
      { beats } = this.now,
      n = i % beats.length;
    if (n < this.i && beats[n].T !== undefined) this.day++; // the next day of the same life
    this.i = n;
    const b = (this.beat = beats[n]);
    this.t = 0;
    this.said = -1;
    if (b.day !== undefined) this.until(b.day);
    const T = typeof b.T === 'function' ? b.T(g, this) : b.T;
    if (T !== undefined) this.hour(T);
    b.set?.(g, this);
    let p = this.#subject();
    if (p) this.go({ x: p.x, z: p.z });
    if (b.who && T !== undefined && !b.who(g, this)) {
      // indoors just now: a little later, if they come out before long
      for (let k = 1; k < 8 && !b.who(g, this); k++) this.later(T + 0.017 * k);
      if (!b.who(g, this)) this.later(T);
      if ((p = this.#subject())) this.go({ x: p.x, z: p.z });
    }
    if (T !== undefined) g.jumped();
    this.cam = null;
    this.#look(0);
    this.#picture(true);
  }
  #subject() {
    const { g, beat: b } = this,
      o = b.who?.(g, this);
    if (o) return (this.seen = { yaw: 0, ...o, y: o.y ?? sample(o.x, o.z), body: true });
    const a = b.at?.(g, this);
    if (a) return { yaw: 0, ...a, y: a.y ?? Math.max(sample(a.x, a.z), water(a.x, a.z)) };
    return this.seen ?? null;
  }

  // ---------------------------------------------------------------- each frame
  frame(dt) {
    const { g, beat: b } = this,
      { st } = g;
    this.t += dt;
    if (this.now.over?.(g, this)) return void this.step(1);
    if (this.t > (b.secs ?? 24)) return this.#cut();
    const p = this.#subject();
    if (p) Object.assign(st, { x: p.x, z: p.z, y: p.y, yaw: this.cam?.a ?? 0, pitch: 0 });
    st.hp = 1;
    g.update(dt);
    b.each?.(g, this, dt);
    this.#look(dt);
    this.#picture(false);
    if ((this.said -= dt) < 0) {
      this.said = 1;
      let t = b.say;
      try {
        if (typeof t === 'function') t = t(g, this);
      } catch (e) {
        console.error(`Nothing could be said about "${this.now.title}".`, e);
        t = null;
        this.said = 1e9;
      }
      if (t && t !== this.text.textContent) this.text.textContent = t;
    }
  }
  #picture(full) {
    const { g } = this,
      { stage, one } = g;
    one.mesh.visible = stage.bodySeen = false;
    stage.U.uMan.value.w = 0;
    g.draw(full);
  }
  // How far a line from the head of whoever it is goes, at this angle, before something is in the way: 0 to 1.
  #free(p, a, rise, d, near) {
    const { g } = this,
      s = Math.sin(a) * Math.cos(rise),
      c = Math.cos(a) * Math.cos(rise),
      m0 = p.body ? 0 : 0.5, // a house is looked at from outside: only what stands before it is in the way
      from = [p.x + s * d * m0, p.y + 1.5 + Math.sin(rise) * d * m0, p.z + c * d * m0],
      to = [p.x + s * d, p.y + 1.5 + Math.sin(rise) * d, p.z + c * d];
    let k =
      m0 +
      (1 - m0) *
        g.camera.clear(
          from,
          to,
          near.filter(e => !e.tree),
        );
    if (!p.body && g.solidAt(...to)) k = 0.5;
    for (const e of near)
      if (e.tree) {
        const x = e.d.x - p.x,
          z = e.d.z - p.z,
          m = (x * s + z * c) / (d * Math.cos(rise)),
          off = Math.abs(x * Math.cos(a) - z * Math.sin(a));
        if (m > (p.body ? 0.12 : 0.5) && m < k && off < 0.55) k = m;
      }
    for (let i = 1; i <= 6; i++) {
      const u = i / 6;
      if (u > m0 && u < k && Math.max(sample(p.x + s * d * u, p.z + c * d * u), water(p.x + s * d * u, p.z + c * d * u)) > p.y + 1.25 + Math.sin(rise) * d * u) k = Math.max(0.1, u - 1 / 6); // prettier-ignore
    }
    return k;
  }
  #look(dt) {
    const { g, beat: b } = this,
      { eye } = g.stage,
      p = this.#subject();
    if (!p) return;
    if (b.sky) {
      // looking up at the sun or the moon, with the ground still in the picture
      const [x, y, z] = heavens(g.st.T)[b.sky];
      Object.assign(eye, { x: p.x, z: p.z, y: Math.max(sample(p.x, p.z), water(p.x, p.z)) + 1.7, yaw: Math.atan2(-x, -z), pitch: Math.asin(y) - 0.28, roll: 0 }); // prettier-ignore
      return;
    }
    const far = (b.far ?? (p.body ? 5.5 : 13)) * (this.nearer ?? 1),
      rise = (b.high ?? 9) * RAD,
      near = g.walls(p.x, p.z, far + 1);
    let { cam: c } = this;
    if (!c) {
      // from the side it was asked for, or the nearest to it that is open
      const want = p.yaw + Math.PI + (b.side ?? 40) * RAD;
      let best = -9,
        a = want;
      for (let i = 0; i < 24; i++) {
        const q = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.262,
          v = Math.min(0.96, this.#free(p, q, rise, far, near)) - 0.012 * i;
        if (v > best) {
          best = v;
          a = q;
        }
      }
      c = this.cam = { a, x: p.x, y: p.y, z: p.z, k: this.#free(p, a, rise, far, near), shut: 0, turn: b.turn ?? 1 }; // prettier-ignore
    }
    const ease = k => 1 - Math.exp(-dt * k);
    c.x += (p.x - c.x) * ease(5);
    c.z += (p.z - c.z) * ease(5);
    c.y += (p.y - c.y) * ease(3);
    if ((this.hand = Math.max(0, (this.hand ?? 0) - dt)) === 0) c.a += dt * 0.035 * c.turn;
    const k = this.#free(p, c.a, rise + (this.lift ?? 0), far, near);
    c.k += (k - c.k) * (k < c.k ? ease(9) : ease(1.2));
    c.shut = k < 0.45 && !this.hand ? c.shut + dt : 0;
    if (c.shut > 1.5) return ((this.cam = null), this.#look(0)); // a better place, with a cut
    const d = Math.max(0.9, far * c.k * 0.97),
      e = rise + (this.lift ?? 0),
      top = c.y + (p.body ? 1.35 : 1.2);
    eye.x = c.x + Math.sin(c.a) * Math.cos(e) * d;
    eye.z = c.z + Math.cos(c.a) * Math.cos(e) * d;
    eye.y = Math.max(top + Math.sin(e) * d, Math.max(sample(eye.x, eye.z), water(eye.x, eye.z)) + 0.4);
    eye.yaw = c.a;
    eye.pitch =
      Math.atan2(top - eye.y, Math.hypot(eye.x - c.x, eye.z - c.z)) - (innerHeight > innerWidth ? 0.1 : 0.05); // above the words
    eye.roll = 0;
  }
  // A finger, or the mouse, turns the view about them; two, or the wheel, bring it nearer.
  #fingers(el) {
    const on = new Map();
    let wide = 0;
    const gap = () => {
      const [a, b] = [...on.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      on.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (on.size === 2) wide = gap();
    });
    addEventListener('pointermove', e => {
      const p = on.get(e.pointerId);
      if (!p || !this.cam) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      this.hand = 8;
      if (on.size > 1) {
        const w = gap();
        if (wide) this.#nearer(wide / w);
        wide = w;
      } else {
        this.cam.a = wrap(this.cam.a - dx * 0.006);
        this.lift = Math.max(-0.2, Math.min(1.1, (this.lift ?? 0) + dy * 0.004));
      }
    });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => on.delete(e.pointerId));
    el.addEventListener('wheel', e => this.#nearer(e.deltaY > 0 ? 1.1 : 0.91), { passive: true });
  }
  #nearer(k) {
    this.nearer = Math.max(0.4, Math.min(3, (this.nearer ?? 1) * k));
  }
}
