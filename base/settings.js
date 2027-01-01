// What somebody prefers on this device: sound, how it looks, how the look moves. Kept apart from the game, so it stays when that is begun again, and is
// the same for a game, a film and whatever is only watched. A game asks for it with `settings` in its Shell:
//   settings: { sound, rows: () => [...], begin(has) }
// sound: the game's Sound (sound.js), or anything with silence(off) and start(). rows: what the game adds, as Leaf takes it ({ head }, { pick }, { slide }); it keeps
// what is chosen with shell.settings.put(name, value). begin(has): the game is there, and what was put is in `has`.
// listen(on): the page was opened from the pause menu, or shut: a game may let itself be heard meanwhile, so that its loudness can be set by ear.
// Then there is a button for the sound and one for the page on the title and in the pause menu.
import { Leaf } from './leaf.js';

export class Settings {
  constructor(shell, { sound, rows = () => [], begin, listen }) {
    Object.assign(this, { shell, sound, rows, start: begin, listen });
    this.at = shell.id + ':settings';
    this.marks = []; // called whenever something has changed
    this.has = {};
    try {
      this.has = JSON.parse(localStorage.getItem(this.at)) ?? {};
    } catch {
      /* then as if there were nothing */
    }
    const { has } = this;
    this.leaf = new Leaf({ title: 'Settings', lines: () => this.#lines(), onShut: () => this.#shut() });
    sound?.silence(!!has.silent);
    this.#show();
  }
  get silent() {
    return !!this.has.silent;
  }
  // Pressed by a finger: a telephone lets sound begin only then. go: whether it is to be heard at once.
  silence(off, go = false) {
    this.put('silent', off);
    this.sound?.silence(off);
    if (go && !off) this.sound?.start();
    this.#show();
  }
  put(key, v) {
    this.has[key] = v;
    try {
      localStorage.setItem(this.at, JSON.stringify(this.has));
    } catch {
      /* it holds until the page is closed */
    }
  }
  // A button that says whether there is sound, and turns it on and off.
  button(go = false) {
    const b = document.createElement('button');
    b.className = 'quiet';
    b.onclick = () => this.silence(!this.silent, go);
    const say = () => (b.textContent = this.silent ? 'Sound: off' : 'Sound: on');
    this.marks.push(say);
    say();
    b.gone = () => this.marks.splice(this.marks.indexOf(say), 1);
    return b;
  }
  // The game is there: what was chosen for it last time.
  begin() {
    this.start?.(this.has);
  }
  open() {
    this.from = document.getElementById('title').hidden ? 'menu' : 'title';
    this.shell.aside(this.leaf);
    if (this.from === 'menu') this.listen?.(true);
  }
  #shut() {
    this.listen?.(false);
    this.shell[this.from]();
  }
  #lines() {
    const { shell, has } = this,
      yes = [
        ['On', true],
        ['Off', false],
      ];
    return [
      { pick: ['Sound', yes, () => !this.silent, v => this.silence(!v)] },
      { text: '', small: 'With the sound off, the game leaves whatever else you are listening to alone.' },
      { slide: ['Loudness', 0, 1, () => shell.prefs.vol, v => (this.put('vol', v), shell.setVol(v))] },
      {
        slide: ['Look speed', 0.3, 2.5, () => shell.prefs.look, v => (this.put('look', v), shell.setLook(v))],
      },
      { pick: ['Bigger text', yes, () => !!has.big, v => (this.put('big', v), this.#show())] },
      ...this.rows(),
      {
        pick: ['Show pictures a second', yes, () => !!has.frames, v => (this.put('frames', v), this.#show())],
      },
    ];
  }
  #show() {
    document.body.classList.toggle('big', !!this.has.big);
    if (this.has.frames) this.#count();
    for (const f of this.marks) f();
  }
  #count() {
    if (this.counting) return;
    this.counting = true;
    const el = document.createElement('div');
    el.id = 'frames';
    document.body.append(el);
    let n = 0,
      from = performance.now();
    const one = t => {
      if (!this.has.frames) {
        el.remove();
        this.counting = false;
        return;
      }
      n++;
      if (t - from > 500) {
        el.textContent = `${Math.round((n * 1000) / (t - from))} a second`;
        n = 0;
        from = t;
      }
      requestAnimationFrame(one);
    };
    requestAnimationFrame(one);
  }
}
