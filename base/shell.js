// Title, pause menu, hints and saving, the same in every game. A game adds its own words and buttons.
import { Hands } from './hands.js';
import { Keep, WORDS } from './keep.js';
import { Pad } from './pad.js';
import { Settings } from './settings.js';
import { Leaf } from './leaf.js';
const $ = id => document.getElementById(id);

export class Shell {
  // test: gives the game's Tour (tour.js). A button for it is then on the title and in the pause menu.
  // doors: [[words, f]], quiet buttons on the title and in the pause menu alike, for a page of its own.
  // ways: { touch, keys, pad }, each a list of { head } and { key, text } as Leaf takes them: how it is played, on a page of its own instead of in one piece.
  // settings: { sound, rows, begin }, for a page of settings and a button for the sound (settings.js). Sound and look speed are then there and not in the pause menu.
  // rest: whether there is a button to sit down. id: where the save is kept. how: the controls in words. play/pause: called when the game starts and stops.
  // buttons: [[name, words]] for the right thumb, lowest first; ask hands.held(name). They only show on a touchscreen.
  // pages: [[words, f, small]], for the pause menu only, right under Keep going. aside: the words of a page of its own for `extras`, so that the pause menu stays
  // short; shell.more() opens it.
  // version, steps, sound: how what is kept is written down, how older games are brought up to it, and whether one can be gone on with (keep.js).
  // acts: [{ id, label, press, key, click: also the mouse's button, hidden }] for something done once, such as Talk; offer(id, label) shows one, or hides it.
  // release: called when an act's button, key or mouse button is let go of. alt: also the mouse's other button. round: on a touchscreen with `fixed`, a small round button beside
  // the big one; elsewhere it has only its key and its button on a controller.
  // fixed: on a touchscreen the walking stick stays in the left corner, the rest of the screen looks, and the first of acts is a big round button in the right corner.
  // pad: what a game controller does while playing: { hurry: [buttons], toggle: a button that hurries until one stands still, rest: a button to hold, press: { button: f } }; an act may
  // have `pad: [buttons]` too. Pausing and menus work with a controller in every game (pad.js). padHow: the controls in words for it.
  constructor({
    id,
    title,
    line,
    touchHow,
    keysHow,
    look,
    onPlay,
    onPause,
    report,
    rest = true,
    buttons = [],
    extras = [],
    acts = [],
    test,
    doors = [],
    pages = [],
    aside,
    version,
    steps,
    since,
    sound,
    fixed = false,
    pad = {},
    padHow,
    ways,
    settings,
  }) {
    this.id = id;
    this.keep = new Keep({ id, version, steps, since, sound });
    this.marks = []; // buttons that show whether they are on. A button whose function returns 'stay' does not start the game again
    this.prefs = { vol: 0.8, look: 1 };
    this.playing = false;
    this.said = []; // what is being said on the screen now
    this.told = null; // called with what was said and is worth reading again: a game may keep it
    this.report = report;
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div id="fade"></div><div id="hint" role="status"></div><div id="stick"><i></i></div>
<button class="hud" id="pause">Pause</button><button class="hud" id="rest">Rest</button>
<main id="title"><h1></h1><p></p><div class="row"><button id="go" disabled>One moment</button><button class="quiet" id="again" hidden>Begin again</button></div><p id="kept" hidden></p><p id="testing" hidden></p><p id="made" hidden></p></main>
<section id="menu" hidden><h2>Paused</h2><div class="row"><button id="back">Keep going</button><button class="quiet" id="home"></button><button class="quiet" id="test" hidden></button></div><p id="unkept" role="status" hidden></p><p id="keys"></p><div id="extras"></div>
<label for="vol">Sound<input type="range" id="vol" min="0" max="1" step="0.01"></label><label for="look">Look speed<input type="range" id="look" min="0.3" max="2.5" step="0.05"></label>
<p id="report"></p></section>`,
    );
    $('title').querySelector('h1').textContent = title;
    for (const e of $('still')?.querySelectorAll('h1,p') ?? []) e.remove(); // the title says it from here on
    if ($('still')) $('fade').style.opacity = 0;
    $('title').querySelector('p').textContent = line;
    // A telephone may show an old copy of a page: the title says when this one was made (tools/pack.mjs).
    const made = new Date(document.querySelector('meta[name=made]')?.content ?? NaN);
    if (+made) {
      this.made = made.toLocaleString('en-GB', {
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      });
      $('made').textContent = `Version of ${this.made}`;
      $('made').hidden = false;
    }
    if (test) {
      const b = $('test'),
        c = b.cloneNode();
      c.id = 'test0';
      $('again').after(c);
      for (const x of [b, c]) {
        x.hidden = false;
        x.textContent = 'Run the automatic test';
        x.onclick = () => test().choose();
      }
      c.disabled = true;
      this.test = test;
    }
    this.doors = doors.flatMap(([words, f]) =>
      [$('again'), $('home')].map((after, i) => {
        const b = document.createElement('button');
        b.className = 'quiet';
        b.textContent = words;
        b.disabled = !i;
        b.onclick = f;
        after.after(b);
        return b;
      }),
    );
    $('rest').hidden = !rest;
    for (const [words, f, small] of [...pages].reverse()) {
      const b = document.createElement('button');
      b.className = 'quiet';
      b.append(words);
      if (small) b.append(Object.assign(document.createElement('small'), { textContent: small }));
      b.onclick = f;
      $('back').after(b);
    }
    this.onPlay = onPlay;
    this.onPause = onPause;
    this.hands = new Hands($('view'), {
      stick: $('stick'),
      rest: $('rest'),
      look,
      fixed: fixed && matchMedia('(pointer:coarse)').matches,
      onPause: () => this.pause(),
      onResume: () => !$('menu').hidden && this.play(),
    });
    document.body.classList.toggle('thumbs', this.hands.fixed);
    if (pad.hurry) this.hands.hurry = pad.hurry;
    const held = document.createElement('div');
    held.id = 'acts';
    this.acts = {};
    this.ups = []; // lets go of everything that is held down
    this.hands.gone = () => this.ups.forEach(f => f());
    for (const [name, words] of buttons) {
      const b = (this.acts[name] = document.createElement('button'));
      b.className = 'hud act';
      b.textContent = words;
      this.hands.button(name, b);
      held.append(b);
    }
    if (buttons.length && this.hands.touch) document.body.append(held);
    Object.assign(
      this.acts,
      Object.fromEntries(
        acts.map((a, n) => {
          const b = document.createElement('button'),
            i = acts.slice(0, n).filter(o => !o.round).length;
          b.className = a.round ? 'hud offer round' : fixed && !i ? 'hud offer main' : 'hud offer';
          b.id = 'act-' + a.id;
          b.textContent = a.label;
          if (a.icon) b.dataset.icon = a.icon;
          b.hidden = !!a.hidden;
          if (a.round) b.style.setProperty('--n', acts.slice(0, n).filter(o => o.round).length);
          else
            b.style.bottom = this.hands.fixed
              ? `calc(${i ? `var(--over, 70px) + ${64 * i}px` : '0px'} + max(30px, env(safe-area-inset-bottom, 0px)))`
              : 88 + 66 * i + (this.hands.touch ? 98 * buttons.length : 0) + 'px';
          let down = false;
          const go = () => {
              down = true;
              a.press();
            },
            up = () => {
              if (down) a.release?.();
              down = false;
            };
          this.ups.push(up);
          b.addEventListener('pointerdown', e => {
            e.preventDefault();
            if (!this.playing) return;
            if (this.hands.fixed) this.hands.lookWith(e); // the thumb that strikes can go on to turn the view
            const { pointerId: id } = e,
              end = e => {
                if (e.pointerId !== id) return;
                for (const t of ['pointerup', 'pointercancel']) removeEventListener(t, end, true);
                up();
              };
            if (a.release) for (const t of ['pointerup', 'pointercancel']) addEventListener(t, end, true);
            go();
          });
          // a long press is the game's, not the phone's
          for (const t of ['touchstart', 'contextmenu'])
            b.addEventListener(t, e => e.preventDefault(), { passive: false });
          $('rest').after(b);
          if (a.pad) b.dataset.pad = 'ABXY'[a.pad[0]] ?? { 10: 'L3', 11: 'R3' }[a.pad[0]] ?? '';
          if (a.key) {
            b.dataset.key = a.key.replace('Key', '');
            addEventListener('keydown', e => {
              if (e.code === a.key && !e.repeat && this.playing) go();
            });
            addEventListener('keyup', e => e.code === a.key && up());
          }
          if (a.click || a.alt) {
            const button = a.click ? 0 : 2;
            // the second of two buttons pressed at once comes as a move, but always as mousedown
            $('view').addEventListener('mousedown', e => {
              if (e.button === button && this.playing && document.pointerLockElement && !this.hands.touch)
                go();
            });
            addEventListener('mouseup', e => e.button === button && up());
          }
          return [a.id, b];
        }),
      ),
    );
    const press = { ...pad.press },
      hold = pad.rest === undefined ? {} : { [pad.rest]: on => (this.hands.resting = on) };
    for (const a of acts)
      for (const i of a.pad ?? []) {
        press[i] = () =>
          !this.acts[a.id].hidden && !document.body.classList.contains('flying') && (a.press(), true); // not by whether it is seen: beside a held mouse no button is
        if (a.release) hold[i] = on => on || a.release();
      }
    document.body.style.setProperty('--rounds', acts.filter(a => a.round).length);
    if (pad.toggle !== undefined) {
      // something to do there comes first, for as long as it is offered
      const does = press[pad.toggle];
      press[pad.toggle] = () => does?.() || (this.hands.quick = !this.hands.quick);
    }
    this.pads = new Pad({
      press,
      hold,
      playing: () => this.playing && !this.busy,
      box: () => {
        if (this.busy) return null;
        if (this.sheet) return this.sheet.el;
        return [$('menu'), $('title')].find(e => !e.hidden);
      },
      pause: () => this.pause(),
      back: () => {
        const s = this.sheet;
        if (s?.back ?? s?.onShut) (s.back ?? s.onShut).call(s);
        else if (this.sheet || !$('menu').hidden) this.play();
      },
      turn: way => this.sheet?.turn?.(way),
      stick: (x, y) => !!this.sheet?.stick && (this.sheet.stick(x, y), true),
      onFirst: () => {
        if (!padHow) return;
        $('keys').textContent = this.how = padHow;
        this.holds = 'pad';
        if (this.playing)
          this.hint(
            ways ? 'A controller. Menu pauses, and there every button is explained.' : padHow,
            ways ? 7 : 12,
            false,
          );
      },
    });
    this.how = this.hands.touch ? touchHow : keysHow;
    $('keys').textContent = this.how;
    this.holds = this.hands.touch ? 'touch' : 'keys';
    if (ways) this.#explains(ways);
    for (const g of extras) {
      // groups of buttons in the pause menu
      const d = document.createElement(g.fold ? 'details' : 'div'),
        p = document.createElement(g.fold ? 'summary' : 'p');
      p.textContent = g.label;
      d.append(p); // fold: a long list, shut until asked for
      const r = document.createElement('div');
      r.className = 'row small';
      d.append(r);
      for (const [name, act, on] of g.buttons ?? []) {
        const b = document.createElement('button');
        b.className = 'quiet';
        b.textContent = name;
        b.onclick = () => {
          if (act() !== 'stay') this.play();
        };
        if (on) this.marks.push(() => b.setAttribute('aria-pressed', on()));
        r.append(b);
      }
      for (const [name, min, max, get, set] of g.sliders ?? []) {
        const l = document.createElement('label'),
          i = document.createElement('input');
        l.textContent = name;
        Object.assign(i, { type: 'range', min, max, step: (max - min) / 100 });
        i.oninput = () => set(+i.value);
        this.marks.push(() => (i.value = get()));
        l.append(i);
        d.append(l);
      }
      $('extras').append(d);
    }
    if (aside) this.#apart(aside);
    $('pause').onclick = () => this.pause();
    $('back').onclick = () => this.play();
    $('vol').oninput = e => this.setVol(+e.target.value);
    $('look').oninput = e => this.setLook(+e.target.value);
    if (settings) {
      const s = (this.settings = new Settings(this, settings));
      for (const id of ['vol', 'look']) $(id).parentElement.hidden = true;
      for (const page of ['title', 'menu']) {
        const b = document.createElement('button');
        b.className = 'quiet';
        b.textContent = 'Settings';
        b.onclick = () => s.open();
        if (page === 'title') this.doors.push(b);
        b.disabled = page === 'title'; // until the game is there
        const q = s.button();
        b.dataset.free = q.dataset.free = 1; // these need no world
        $(page).querySelector('.row').append(b, q);
      }
    }
    if (aside) {
      const b = document.createElement('button');
      b.className = 'quiet';
      b.textContent = aside;
      b.onclick = () => this.more();
      $('menu').querySelector('.row').append(b);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.playing) this.pause();
    });
    addEventListener('pagehide', () => this.save());
    let next = 0;
    setInterval(() => {
      const t = performance.now();
      if (!this.playing || t < next) return;
      this.save();
      next = performance.now() + 1500 * (performance.now() - t);
    }, 15000); // a big game saves less often: it holds a frame up
  }
  load() {
    const s = this.keep.read();
    Object.assign(this.prefs, s?.prefs);
    for (const k of ['vol', 'look']) this.prefs[k] = this.settings?.has[k] ?? this.prefs[k];
    $('vol').value = this.prefs.vol;
    $('look').value = this.hands.speed = this.prefs.look;
    return s;
  }
  setVol(v) {
    this.prefs.vol = v;
    this.onVolume?.(v);
  }
  setLook(v) {
    this.prefs.look = this.hands.speed = v;
  }
  // What load() gave turned out to be no good after all: it is put aside, and the title will say so.
  unread() {
    this.keep.aside();
  }
  save() {
    if (!this.ready || !this.state) return;
    const was = this.unkept,
      p = $('unkept');
    this.keep.write(() => ({ ...this.state(), prefs: this.prefs }));
    this.unkept = this.keep.trouble;
    p.hidden = !this.unkept;
    p.textContent = WORDS[this.unkept] ?? '';
    if (this.unkept && this.unkept !== was && this.playing) this.hint(p.textContent, 12, false);
  }
  // told: a line under Keep going, about the game that is kept.
  // world: the title is up before there is a world. A function that makes it and gives a promise; whatever is touched that needs one waits for it, and says so.
  // now: false if the big button needs no world, for something is chosen first. touched: called at once, while the finger still counts for the browser.
  open({ saved, told, go, home, onGo, onAgain, onHome, others = [], world, now = true, touched }) {
    // the title is up and the world is ready behind it
    this.ready = true;
    this.settings?.begin();
    const g = $('go');
    g.disabled = false;
    for (const b of this.doors) b.disabled = false;
    g.textContent = saved ? 'Keep going' : go;
    if (saved && told) g.append(Object.assign(document.createElement('small'), { textContent: told }));
    $('again').hidden = !saved;
    // others: [[words, f]], smaller ways in that need no world yet
    for (const [words, f] of others.toReversed()) {
      const b = Object.assign(document.createElement('button'), { className: 'quiet', textContent: words, onclick: f }); // prettier-ignore
      b.dataset.free = true;
      $('again').after(b);
    }
    $('kept').hidden = !this.keep.trouble;
    $('kept').textContent = WORDS[this.keep.trouble] ?? '';
    if (this.test) {
      $('test0').disabled = false;
      const cut = this.test().unfinished(),
        p = $('testing');
      if (cut) {
        p.textContent = `The page closed during the last automatic test, at ${cut.n} of ${cut.of}: ${cut.doing}. ${cut.result ? 'The test button can take it up from there.' : 'Claude can see how far it got.'}`;
        p.hidden = false;
      }
    }
    $('fade').style.opacity = 0;
    g.onclick = () => {
      if (onGo?.() !== false) this.play();
    };
    $('again').onclick = () => {
      if (onAgain() !== false) this.play();
    };
    $('home').textContent = home;
    $('home').onclick = () => {
      if (onHome() !== false) this.play();
    }; // any of the three that returns false has gone somewhere of its own, such as the title or a page to choose from
    if (world) this.#waits(world, now ? [] : [g], touched);
  }
  // Every button of the title that is not one of `free` waits until the world is there, and then does what it does.
  #waits(world, free, touched) {
    const page = $('title');
    let there = false,
      waiting = false;
    const f = async e => {
      const b = e.target.closest?.('button');
      if (!b || free.includes(b) || b.dataset.free) return;
      if (there) return void page.removeEventListener('click', f, true);
      e.stopImmediatePropagation();
      e.preventDefault();
      if (waiting) return;
      waiting = true;
      touched?.();
      const words = [...b.childNodes];
      b.textContent = 'One moment';
      try {
        await world();
      } finally {
        there = true;
        waiting = false;
        b.replaceChildren(...words);
      }
      this.live();
      b.click();
    };
    page.addEventListener('click', f, true);
  }
  // The extras on a page of their own.
  #apart(words) {
    const el = document.createElement('section'),
      h = document.createElement('h2'),
      shut = document.createElement('button');
    el.className = 'leaf';
    el.id = 'more';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', (h.textContent = words));
    shut.className = 'shut quiet';
    shut.textContent = 'Close';
    shut.onclick = () => this.menu();
    el.append(h, shut, $('extras'));
    document.body.append(el);
    addEventListener('keydown', e => {
      if (el.hidden || e.code !== 'Escape') return;
      e.stopImmediatePropagation();
      this.menu();
    }, true); // prettier-ignore
    this.apart = { el, start: () => this.marks.forEach(f => f()), back: () => this.menu() };
  }
  more() {
    this.aside(this.apart);
  }
  // How it is played: what is held in the hands comes first, and the others can be looked up.
  #explains(ways) {
    const names = { touch: 'Thumbs', keys: 'Keys', pad: 'Controller' },
      page = (this.explained = new Leaf({
        title: 'How it is played',
        onShut: () => this.menu(),
        lines: () => [
          { pick: ['', Object.keys(ways).map(k => [names[k], k]), () => this.holds, k => ((this.holds = k), page.start(true))] }, // prettier-ignore
          ...ways[this.holds],
        ],
      }));
    page.el.id = 'how';
    $('keys').hidden = true;
    const b = Object.assign(document.createElement('button'), { className: 'quiet', textContent: 'How it is played', onclick: () => this.aside(page) }); // prettier-ignore
    $('home').before(b);
  }
  #shut() {
    this.sheet?.stop?.();
    if (this.sheet) this.sheet.el.hidden = true;
    this.sheet = null;
  }
  play() {
    this.#shut();
    $('title').hidden = $('menu').hidden = true;
    this.live();
    const from = !this.playing;
    this.playing = true;
    document.body.classList.add('play');
    if (from) for (const l of this.said) this.#says(l);
    this.hands.start();
    this.onPlay?.();
  }
  // The picture from before the game goes, and the game is seen.
  live() {
    const s = $('still');
    if (!s) return;
    s.id = '';
    s.remove();
  }
  pause() {
    if (!this.playing || this.busy) return; // busy: a test is playing and must not be stopped by the page being left for a moment
    this.playing = false;
    // what was being said goes on afterwards, if it had only just begun
    for (const l of [...this.said]) {
      clearTimeout(l.timer);
      l.left -= performance.now() - (l.from ?? performance.now());
      if (l.left < 1500) this.#unsay(l, true);
    }
    this.hands.stop();
    for (const f of this.ups) f();
    document.body.classList.remove('play');
    $('menu').hidden = false;
    for (const f of this.marks) f();
    $('report').textContent = [
      this.report?.(),
      this.made && `Version of ${this.made}`,
      document.querySelector('meta[name=base]') &&
        'Template ' + document.querySelector('meta[name=base]').content,
    ]
      .map(s => s && s.trim().replace(/\.$/, ''))
      .filter(Boolean)
      .join('. ');
    this.onPause?.();
    this.save();
  }
  // Back to the title, with the game stopped behind it.
  title() {
    if (this.playing) this.pause();
    this.#shut();
    $('menu').hidden = true;
    $('title').hidden = false;
  }
  // Back to the pause menu, from a page that was opened there.
  menu() {
    this.#shut();
    $('title').hidden = true;
    $('menu').hidden = false;
    for (const f of this.marks) f();
  }
  get paused() {
    return !this.playing && (!$('menu').hidden || !!this.sheet);
  }
  // Something that takes the whole screen for a while, such as a map, with the game stopped behind it. play() takes it away again. It may have start() and stop().
  aside(o) {
    this.pause();
    this.#shut();
    $('menu').hidden = $('title').hidden = true;
    this.sheet = o;
    o.el.hidden = false;
    o.start?.();
  }
  // Goes dark, does it, and comes back: for jumping somewhere else.
  blink(act) {
    const f = $('fade');
    f.style.transition = 'none';
    f.style.opacity = 1;
    setTimeout(() => {
      act();
      requestAnimationFrame(() => {
        f.style.transition = '';
        f.style.opacity = 0;
      });
    }, 60);
  }
  // A button that is only there sometimes. label: what it says, or null for not now.
  // icon: the name of a drawing for it, for a look that has some (vellum.js).
  offer(id, label, icon) {
    const b = this.acts[id];
    if (icon && b.dataset.icon !== icon) b.dataset.icon = icon;
    if (b.hidden === !label && (!label || b.textContent === label)) return;
    b.hidden = !label;
    if (label) b.textContent = label;
  }
  // What is said stands under what was said just before, and each stays for as long as it takes to read: s seconds at least. What only answers a button (three
  // seconds or less) takes the place of the last answer. kept: whether it can be read again later (told); by itself that is whatever is more than an answer.
  hint(t, s = 7, kept = s > 4) {
    if (!t) return;
    const quick = s <= 3,
      long = Math.max(s, 1.5 + t.length / 17),
      same = this.said.find(l => l.t === t) ?? (quick && this.said.find(l => l.quick));
    this.onHint?.(t, long);
    if (kept && !this.said.some(l => l.t === t)) this.told?.(t);
    if (same) this.#unsay(same, true);
    const l = {
      t,
      quick,
      left: long * 1000,
      el: Object.assign(document.createElement('p'), { textContent: t }),
    };
    this.said.push(l);
    for (
      let n = 0;
      this.said.length > 3 ||
      (this.said.length > 1 && n < 9 && this.said.reduce((a, o) => a + o.t.length, 0) > 300);
      n++
    )
      this.#unsay(this.said[0], true); // no more than can be taken in at once
    $('hint').style.opacity = 1;
    $('hint').append(l.el);
    if (this.playing) this.#says(l);
  }
  #says(l) {
    l.from = performance.now();
    l.timer = setTimeout(() => this.#unsay(l), l.left);
  }
  #unsay(l, now) {
    clearTimeout(l.timer);
    const i = this.said.indexOf(l);
    if (i >= 0) this.said.splice(i, 1);
    if (now) return l.el.remove();
    l.el.classList.add('gone');
    setTimeout(() => l.el.remove(), 900);
  }
}
