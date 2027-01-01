// A game controller: which one is held, what its buttons do once when they are pressed, and finding the way through menus with it.
// Walking and looking with its sticks is in hands.js. Nothing here runs until a controller has been touched.
//   new Pad({ press: { 0: f }, hold: { 1: on => {} }, playing: () => bool, box: () => the element open now, back: f, pause: f })
// turn(-1 or 1): the shoulders, while something is open that has other pages beside it.
// stick(x, y): the right stick while something is open, for a page that has a use for it (it then says true); else it scrolls.
// Buttons are numbered as browsers number them: 0 to 3 are A B X Y, 4 to 7 the shoulders and triggers, 8 and 9 the small ones in the middle, 10 and 11
// the sticks pressed in, 12 to 15 the cross.
let barred = false;
// The controller, or undefined. A page that is shown inside another may not be allowed to ask.
export function padNow() {
  if (barred) return;
  try {
    return [...(navigator.getGamepads?.() ?? [])].find(p => p?.connected && p.axes.length >= 2);
  } catch {
    barred = true;
  }
}
// A short shake, on controllers and browsers that have it. k: how hard, 0 to 1.
export function shake(k, ms = 90) {
  try {
    padNow()
      ?.vibrationActuator?.playEffect?.('dual-rumble', {
        duration: ms,
        strongMagnitude: k,
        weakMagnitude: k * 0.6,
      })
      ?.catch?.(() => {});
  } catch {
    /* nothing is lost */
  }
}

const START = 9;
export class Pad {
  constructor({ press = {}, hold = {}, playing, box, back, pause, onFirst, stick, turn }) {
    Object.assign(this, { press, hold, playing, box, back, pause, onFirst, stick, turn, was: [], wait: 0 });
    const go = () => {
      if (this.running) return;
      this.running = true;
      const loop = t => {
        if (!padNow()) {
          this.#use(false);
          for (const i in this.hold) if (this.was[i]) this.hold[i](false);
          this.was = [];
          return (this.running = false);
        }
        requestAnimationFrame(loop);
        this.step(t);
      };
      requestAnimationFrame(loop);
    };
    addEventListener('gamepadconnected', go);
    addEventListener('pointerdown', e => e.pointerType !== 'mouse' && this.#use(false), true);
    if (padNow()) go();
  }
  // Whether it is the controller that is being used, and not the screen: what is drawn for thumbs is then put away.
  #use(on) {
    if (this.used === on) return;
    this.used = on;
    document.body.classList.toggle('pad', on);
    if (on && !this.told) {
      this.told = true;
      this.onFirst?.();
    }
  }
  step(t) {
    const p = padNow(),
      now = p.buttons.map(b => b.pressed || b.value > 0.5),
      { was } = this,
      hit = i => now[i] && !was[i];
    this.was = now;
    if (now.some(Boolean) || p.axes.some(a => Math.abs(a) > 0.4)) this.#use(true);
    if (this.playing()) {
      for (const i in this.hold) if (now[i] !== !!was[i]) this.hold[i](!!now[i]);
      if (hit(START)) return this.pause();
      for (const i in this.press) if (hit(i)) this.press[i]();
      return;
    }
    const box = this.box();
    if (!box) return;
    if (hit(START) || hit(1)) return this.back();
    for (const [i, way] of [[4, -1], [5, 1]]) if (hit(i)) return this.turn?.(way); // prettier-ignore
    if (hit(0)) {
      const e = this.#here(box);
      return e ? e.click() : this.#first(box);
    }
    const over = [p.axes[2] ?? 0, p.axes[3] ?? 0].map(a => (Math.abs(a) > 0.2 ? a : 0));
    if (this.stick?.(...over)) {
      // whatever is open moves by itself
    } else if (over[1]) box.scrollTop += over[1] * 14;
    const x =
        (now[15] ? 1 : 0) - (now[14] ? 1 : 0) || (Math.abs(p.axes[0]) > 0.55 ? Math.sign(p.axes[0]) : 0),
      y = (now[13] ? 1 : 0) - (now[12] ? 1 : 0) || (Math.abs(p.axes[1]) > 0.55 ? Math.sign(p.axes[1]) : 0);
    if (!x && !y) this.wait = 0;
    else if (t > this.wait) {
      this.wait = t + (this.wait ? 130 : 380);
      this.#move(box, y ? 0 : x, y);
    }
  }
  #all(box) {
    return [...box.querySelectorAll('button,summary,input,a[href]')].filter(
      e =>
        !e.disabled &&
        e.getClientRects().length &&
        getComputedStyle(e).visibility !== 'hidden' &&
        (e.checkVisibility?.() ?? true), // not what is folded away
    );
  }
  #here(box) {
    const e = document.activeElement;
    return e && e !== document.body && box.contains(e) && e.getClientRects().length ? e : null;
  }
  #first(box) {
    this.#to(this.#all(box)[0]);
  }
  #to(e) {
    e?.focus({ focusVisible: true });
    e?.scrollIntoView({ block: 'nearest' });
  }
  // To the nearest thing that can be pressed, that way. A slider is moved by left and right.
  #move(box, x, y) {
    const e = this.#here(box);
    if (!e) return this.#first(box);
    if (x && e.type === 'range') {
      e.value = +e.value + (x * (e.max - e.min)) / 20;
      e.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const a = e.getBoundingClientRect();
    let best = null,
      least = 1e9,
      aside = null, // nothing straight beside it: then whatever stands wholly on that side
      nearest = 1e9;
    for (const o of this.#all(box)) {
      if (o === e) continue;
      const b = o.getBoundingClientRect(),
        gap = (p0, p1, q0, q1) => Math.max(0, q0 - p1, p0 - q1),
        dx = (b.left + b.right - a.left - a.right) / 2,
        dy = (b.top + b.bottom - a.top - a.bottom) / 2,
        along = x ? dx * x : dy * y,
        across = x ? gap(a.top, a.bottom, b.top, b.bottom) : gap(a.left, a.right, b.left, b.right);
      if (along < 5) continue;
      if (x && across > 8) {
        const d = along + across;
        if (gap(a.left, a.right, b.left, b.right) > 0 && d < nearest) [aside, nearest] = [o, d];
        continue;
      }
      const far = along + across * 0.4 + Math.abs(x ? dy : dx) * 0.05;
      if (far < least) {
        least = far;
        best = o;
      }
    }
    if (!best && !aside && y) box.scrollTop += y * 160; // only words from here on
    this.#to(best ?? aside);
  }
}
