// Plays a film live, in the game: the shots of film/*.js, cut together as they are seen, with titles, music and credits, and nothing else on
// the screen. The game somebody was playing is set aside meanwhile, and nothing is saved; afterwards it goes on where it was.
//
// The sound leads. It runs by itself, and before each picture the film asks it what time it is; where the machine is slow, pictures are left out.
// Before it begins every shot is set up once behind a dark screen. That way the graphics card has met everything, the ground of each place is
// remembered (Clip.album in base/ground.js), and it is known how long a picture of each shot takes: heavy ones are drawn a little coarser.
//
// `cut` of a film: { in, out: seconds from black and to black, fade: { shot: seconds it fades out of the one before },
//   how: { shot: 'fadeblack' }: through black instead, words: [{ text, size and y: shares of the height, from, to, in, out: seconds }] }
import { Leaf } from 'base/leaf.js';
import { TOUCH } from 'base/stage.js';
import { Director } from './director.js';
import { FILMS } from './films.js';

const FPS = 24, // what the shots were counted in when their sound was made
  PACE = 1 / 30, // a steady thirty pictures a second look calmer than an unsteady sixty, and leave a telephone time for the lens
  WORLD = [5, 10], // the seed the films were made in, and of its valley
  THANKS = 5, // how long the credits stay
  LEAST = 0.75, // dots to a point: no coarser than this
  MOST = Math.min(devicePixelRatio || 1, TOUCH ? 2 : 1.75);
const clamp = v => Math.max(0, Math.min(1, v)),
  breath = () => new Promise(r => setTimeout(r, 20)),
  $ = (tag, o = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), o);
    e.append(...kids);
    return e;
  };
document.head.append(
  $('style', {
    textContent: `#cinema{position:fixed;inset:0;z-index:40;touch-action:none;color:#f4ead2;font-family:Georgia,'Liberation Serif',serif;cursor:none}
#cinema>canvas,#cinema>.dark{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#cinema>.dark{background:#000}
#cinema .word{position:absolute;left:0;right:0;max-width:none;text-align:center;line-height:1;letter-spacing:.3em;text-indent:.3em;text-transform:uppercase;text-shadow:0 1px 12px #0007;pointer-events:none}
#cinema .said{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:12px;padding:28px;text-align:center;font-size:15px;line-height:1.5;pointer-events:none}
#cinema .said b{font-weight:400;font-size:24px}#cinema button{position:absolute;right:max(18px,env(safe-area-inset-right));top:max(18px,env(safe-area-inset-top));transition:opacity .3s}#cinema .hush{right:calc(110px + max(18px,env(safe-area-inset-right)))}#cinema button.gone{opacity:0;pointer-events:none}#cinema.seen{cursor:auto}`,
  }),
);

// When each shot begins, and when all is over. Each one starts while the last is still fading, or in its last picture.
export function timeline({ shots, cut = {} }) {
  let end = 0;
  const list = shots.map((shot, i) => {
    const fade = i ? (cut.fade?.[shot.name] ?? 1 / FPS) : 0,
      at = end - fade,
      black = cut.how?.[shot.name] === 'fadeblack';
    end = at + Math.round(shot.seconds * FPS) / FPS;
    return { shot, at, fade, black, from: black ? at + fade / 2 : at, px: 0 };
  });
  return { list, end };
}

// What time it is in the film. The sound says so; where there is none, or it will not start, an ordinary clock does until it will.
class Clock {
  constructor(ctx, buffer, vol) {
    Object.assign(this, { t: 0, last: performance.now(), heard: 0, stuck: 0, on: true });
    if (ctx) this.give(ctx, buffer, vol);
  }
  give(ctx, buffer, vol) {
    Object.assign(this, { ctx, buffer });
    this.gain = ctx.createGain();
    this.gain.gain.value = vol;
    this.gain.connect(ctx.destination);
    this.#start(this.t);
  }
  #start(at) {
    this.src?.disconnect();
    this.src = null;
    if (!this.buffer || at >= this.buffer.duration) return;
    this.src = this.ctx.createBufferSource();
    this.src.buffer = this.buffer;
    this.src.connect(this.gain);
    this.zero = this.ctx.currentTime + 0.06 - at;
    this.src.start(this.ctx.currentTime + 0.06, at);
  }
  now() {
    const p = performance.now(),
      dt = Math.min(0.25, (p - this.last) / 1000), // a page that was left alone for a while goes on where it was
      { ctx } = this;
    this.last = p;
    if (!this.on) return this.t;
    this.t += dt;
    if (!this.src) return this.t;
    const c = ctx.currentTime;
    if (c === this.heard) {
      this.stuck += dt;
      return this.t;
    }
    this.heard = c;
    if (this.stuck > 0.5) this.#start(this.t); // it was silent, and the picture went on without it
    this.stuck = 0;
    const heard = c - this.zero - Math.min(0.4, ctx.outputLatency || ctx.baseLatency || 0),
      off = heard - this.t;
    this.t = Math.max(0, Math.abs(off) > 0.12 ? heard : this.t + off * 0.06); // its clock goes by small jerks: nobody should see them
    return this.t;
  }
  // still: the sound is off, and stays so
  pause(yes, still) {
    this.on = !yes;
    this.last = performance.now();
    if (this.ctx && !still) yes ? this.ctx.suspend() : this.ctx.resume();
  }
  end() {
    if (!this.ctx) return;
    this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    const { gain, src } = this;
    setTimeout(() => {
      src?.disconnect();
      gain.disconnect();
    }, 400);
  }
}

export class Cinema {
  constructor(g) {
    this.g = g;
    this.leaf = new Leaf({
      title: 'Films',
      lines: () => [
        { text: 'Made in this land, and played live in it. Your own game waits where you left it.' },
        ...FILMS.flatMap(f => [
          { act: [`Play ${f.title}`, () => this.play(f)] },
          { text: f.line, small: f.long },
        ]),
      ],
      onShut: () => this.#back(),
    });
  }
  // For another page that wants to show them: [{ id, title, about, play(back) }].
  get list() {
    return FILMS.map(f => ({
      id: f.id,
      title: f.title,
      about: `${f.line} ${f.long}.`,
      play: back => this.play(f, back),
    }));
  }
  choose() {
    this.home = !document.getElementById('title').hidden; // from the title, or from the pause menu
    this.g.shell.aside(this.leaf);
  }
  // To where one chose from.
  #back() {
    const { shell } = this.g,
      { ready } = shell;
    shell.ready = false; // there is nothing new to keep
    shell.playing = true;
    if (this.home) shell.title();
    else {
      this.leaf.el.hidden = true;
      shell.sheet = null;
      shell.pause();
    }
    shell.ready = ready;
  }

  // ---------------------------------------------------------------- the screen
  #screen(title) {
    const stop = $('button', { className: 'gone', textContent: 'Stop' }),
      still = $('canvas'),
      dark = $('div', { className: 'dark' }),
      said = $('div', { className: 'said' }),
      hush = this.g.shell.settings?.button(),
      el = $('div', { id: 'cinema' }, still, dark, said, stop, hush ?? '');
    if (hush) {
      const { onclick } = hush;
      hush.className = 'hush gone';
      hush.onclick = () => (onclick(), this.turned?.());
    }
    let hide;
    const show = () => {
      stop.classList.remove('gone');
      hush?.classList.remove('gone');
      el.classList.add('seen');
      clearTimeout(hide);
      hide = setTimeout(() => {
        stop.classList.add('gone');
        hush?.classList.add('gone');
        el.classList.remove('seen');
      }, 4000);
    };
    el.setAttribute('aria-label', `The film ${title}`);
    el.onpointerdown = e => {
      this.wake?.();
      if (e.target === stop || e.target === hush) return;
      const seen = !stop.classList.contains('gone');
      seen ? (stop.classList.add('gone'), hush?.classList.add('gone')) : show();
    };
    stop.onclick = () => (this.stopped = true);
    still.style.opacity = 0;
    document.body.append(el);
    return {
      el,
      stop,
      still,
      dark,
      said,
      words: [],
      end: () => (clearTimeout(hide), hush?.gone(), el.remove()),
    };
  }
  #say(...lines) {
    this.s.said.replaceChildren(
      ...lines.map((l, i) => $(i || lines.length === 1 ? 'span' : 'b', { textContent: l })),
    );
  }

  // ---------------------------------------------------------------- from pressing play to the end
  // back(): where to go when it is over, in place of the title or the pause menu. The game is as it was by then, and stands still; nothing
  // that back() does is saved.
  async play(which, back) {
    if (this.on) return;
    this.on = true;
    this.stopped = false;
    const { g } = this,
      { shell, stage, sound, flight, st, U } = g;
    shell.save(); // as it is now, in case the page is shut during the film
    sound.start(); // now, while a finger is on the button: a telephone allows it at no other time
    this.#loud();
    const s = (this.s = this.#screen(which.title)),
      { ready } = shell,
      up = flight.on && { x: st.x, y: st.y, z: st.z, yaw: st.yaw, pitch: st.pitch, h: flight.lift },
      cover = U.uCover.value.clone(),
      { random } = Math,
      key = e => {
        if (e.code === 'Escape') this.stopped = true;
        e.stopImmediatePropagation();
      };
    addEventListener('keydown', key, true);
    this.#say(which.title, 'One moment');
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
    let awake = null;
    navigator.wakeLock?.request('screen').then(
      w => (this.on ? (awake = w) : w.release()),
      () => {},
    );
    shell.busy = true;
    shell.play();
    shell.hands.stop();
    sound.setVolume(0); // the film has its own
    stage.hold = () => {};
    const restore = g.keep();
    let trouble = null;
    try {
      const [film, buffer] = await Promise.all([
        which.load().then(async f => (await breath(), f)),
        which.load().then(f => this.#hear(f)),
      ]);
      g.afresh(...WORLD);
      await breath();
      await this.#show(film, buffer, which);
    } catch (e) {
      console.error('The film broke off.', e);
      trouble = e;
    } finally {
      this.clock?.end();
      s.dark.style.opacity = 1;
      s.still.style.opacity = 0;
      for (const w of s.words) w.remove();
      this.#say('');
      await breath();
      stage.hold = () => {}; // nothing moves while the game is put back
      try {
        this.director?.close();
      } catch (e) {
        console.error(e);
      }
      Math.random = random;
      stage.fixed = null;
      U.uCover.value.copy(cover);
      restore();
      if (up) {
        const k = up.h / Math.tan(0.5); // soar() stands back from what it is to look at
        g.soar(up.x - Math.sin(up.yaw) * k, up.z - Math.cos(up.yaw) * k, up.h, up.yaw, -0.5);
        const { h: _, ...at } = up;
        Object.assign(st, at);
      }
      stage.hold = null;
      this.clock = this.director = this.wake = this.turned = null;
      removeEventListener('keydown', key, true);
      awake?.release().catch(() => {});
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      sound.silence(!!sound.off); // as a game sounds, or not at all
      sound.setVolume(shell.prefs.vol);
      shell.busy = false;
      back ? back() : this.#back();
      sound.mute(true);
      shell.ready = ready;
      s.end();
      this.on = false;
      this.trouble = trouble;
    }
  }
  // An iPhone that is set to silent is silent for games, not for films. With the sound off, whatever else it plays is left alone.
  #loud() {
    try {
      if (navigator.audioSession && !this.g.sound.off) navigator.audioSession.type = 'playback';
    } catch {
      /* then not */
    }
  }
  // The sound was turned on or off during the film.
  async #hush(film) {
    const { sound, shell } = this.g;
    if (sound.off) return;
    this.#loud();
    sound.start();
    sound.setVolume(0);
    const { clock } = this;
    if (!clock || clock.buffer) return;
    const buffer = await this.#hear(film);
    if (buffer && this.clock === clock && sound.ctx) clock.give(sound.ctx, buffer, shell.prefs.vol / 0.8);
  }
  async #hear(film) {
    const { ctx } = this.g.sound;
    if (!film.sound || !ctx) return null;
    try {
      const all = atob((await film.sound()).default),
        raw = Uint8Array.from(all, c => c.charCodeAt(0));
      return await new Promise((yes, no) => ctx.decodeAudioData(raw.buffer, yes, no));
    } catch (e) {
      console.error('No sound for the film.', e);
      return null;
    }
  }
  // Chance falls the same way each time, so that a shot looks as it did when it was made.
  #fair() {
    let a = 12345;
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  #size(px) {
    this.g.stage.fixed = {
      w: innerWidth,
      h: innerHeight,
      px: Math.max(LEAST, Math.min(MOST, px * this.ease)),
    };
  }

  async #show(film, buffer, which) {
    const { g, s } = this,
      { stage, shell, sound } = g,
      { list, end } = timeline(film),
      cut = { in: 1, out: 1.5, words: [], ...film.cut };
    this.ease = 1;
    this.#size(Math.min(1.5, MOST));
    const d = (this.director = new Director(g, { live: true }));
    await this.#rehearse(d, list, which);
    if (this.stopped) return;
    s.words = cut.words.map(q => {
      const e = $('div', { className: 'word', textContent: q.text });
      e.style.opacity = 0;
      s.el.append(e);
      return e;
    });
    this.#say('');
    // the first picture is there before the sound begins
    this.#take(d, list[0]);
    const clock = (this.clock = new Clock(sound.ctx, buffer, shell.prefs.vol / 0.8)),
      hidden = () => clock.pause(document.hidden, sound.off);
    this.wake = () => clock.on && sound.ctx?.resume();
    this.turned = () => this.#hush(film);
    document.addEventListener('visibilitychange', hidden);
    const log = (this.log = []); // [{ shot, late: seconds, pictures, px }], for tools/films.mjs
    log.push({ shot: list[0].shot.name, late: 0, pictures: 0, px: stage.fixed.px });
    let k = 0,
      drawn = -1,
      slow = 0;
    try {
      await new Promise((done, broke) => {
        stage.hold = raw => {
          try {
            const now = clock.now();
            if (this.stopped || now >= end + THANKS) return done();
            if (now - drawn < PACE - 0.005) return;
            const gap = now - drawn;
            drawn = now;
            // ---- which shot
            let n = k;
            while (n + 1 < list.length && list[n + 1].from <= now) n++;
            if (n !== k) {
              const q = list[n];
              if (q.fade > 0.1 && !q.black) this.#freeze(d);
              k = n;
              slow = 0;
              this.#take(d, q);
              log.push({ shot: q.shot.name, late: now - q.from, pictures: 0, px: stage.fixed.px });
            } else if (now < end) {
              // ---- on to where the sound is
              const e = list[k],
                on = Math.min(now - e.at, e.shot.seconds) - d.t;
              if (on > 0) {
                const jump = Math.max(0, on - 0.3), // too much to be made up for step by step
                  steps = Math.ceil((on - jump) / 0.1);
                d.t += jump;
                for (let i = 0; i < steps; i++) d.step((on - jump) / steps);
              }
              // A telephone that gets hot gets slower: coarser at once, for the rest of the film.
              slow = gap > PACE * 1.35 ? slow + gap : Math.max(0, slow - gap * 0.5);
              if (slow > 0.6) {
                slow = 0;
                this.ease = Math.max(0.55, this.ease * 0.85);
                if (stage.fixed.px <= LEAST) stage.glass = 0;
              }
              this.#size(e.px);
              d.draw(false);
              log.at(-1).pictures++;
            }
            this.#veil(now, list, k, end, cut, film);
          } catch (e) {
            broke(e);
          }
        };
      });
    } finally {
      stage.hold = () => {};
      document.removeEventListener('visibilitychange', hidden);
    }
  }
  // Every shot once, a moment of its beginning, its middle and its end.
  async #rehearse(d, list, which) {
    const { g } = this,
      done = () => g.bench.finish();
    for (const [i, e] of list.entries()) {
      if (this.stopped) return;
      this.#say(which.title, `Setting up, ${i + 1} of ${list.length}`);
      await breath();
      this.#fair();
      d.begin(e.shot);
      const { seconds } = e.shot,
        cost = [];
      let own = 0;
      for (const u of [0.45, 0.47, 0.49, 0.93]) {
        d.t = u * seconds;
        const a = performance.now();
        d.step(1 / 30);
        own = performance.now() - a;
        d.draw(false);
        done();
        cost.push(performance.now() - a);
      }
      d.finish();
      // How finely it can be drawn in 25 of the 33 ms there are. The first pictures do not count: things are still being made ready.
      const one = Math.min(cost[1], cost[2]),
        px = g.stage.fixed.px;
      e.cost = one;
      e.px = Math.min(MOST, px * Math.sqrt(Math.max(2, 25 - own) / Math.max(1, one - own)));
    }
  }
  #take(d, e) {
    d.finish();
    this.#fair();
    this.#size(e.px);
    d.begin(e.shot);
  }
  // The picture as it stands, laid over the next one while that comes up.
  #freeze(d) {
    const { still } = this.s,
      view = this.g.stage.renderer.domElement;
    d.draw(false);
    still.width = view.width;
    still.height = view.height;
    still.getContext('2d').drawImage(view, 0, 0);
  }
  // What lies over the picture at this moment: the last shot while it fades, the dark, the words.
  #veil(now, list, k, end, cut, film) {
    const { s } = this,
      e = list[k],
      next = list[k + 1];
    s.still.style.opacity = !e.black && e.fade > 0.1 ? clamp(1 - (now - e.at) / e.fade) : 0;
    const black = q => (q?.black ? clamp(1 - Math.abs(now - q.from) / (q.fade / 2)) : 0);
    s.dark.style.opacity = Math.max(
      1 - clamp(now / cut.in),
      clamp((now - end + cut.out) / cut.out),
      black(e),
      black(next),
    );
    cut.words.forEach((q, i) => {
      const w = s.words[i],
        o = Math.min(clamp((now - q.from) / (q.in ?? 1.2)), clamp((q.to - now) / (q.out ?? 0.9)));
      w.style.opacity = o;
      if (!o) return;
      w.style.top = q.y * 100 + '%';
      // a letter takes about as much as it is high, with the room after it
      w.style.fontSize = Math.min(q.size * innerHeight, (0.88 * innerWidth) / q.text.length) + 'px';
    });
    if (now >= end && !this.thanked) {
      this.thanked = true;
      this.#say(film.title ?? '', 'Played live in Hinterland', ...(film.credits ?? []));
    }
    if (now < end) this.thanked = false;
    s.said.style.opacity =
      now < end ? 1 : Math.min(clamp((now - end) / 0.6), clamp((end + THANKS - now) / 0.6));
  }
}
