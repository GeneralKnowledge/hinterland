// Keys, mouse, thumbs and a game controller, the same in every game.
import { padNow } from './pad.js';
export class Hands {
  // fixed: the walking stick stays in the corner where it is drawn, and the whole rest of the screen looks round. Without it, a stick appears wherever
  // the left thumb lands.
  constructor(canvas, { stick, rest, onPause, onResume, look, fixed = false }) {
    Object.assign(this, {
      canvas,
      keys: new Set(),
      on: false,
      auto: false,
      resting: false,
      speed: 1,
      runAt: 1,
      wheel: null,
      grab: true,
      down: new Set(),
      gone: null, // called when no finger is on the screen any more
      fixed,
      hurry: [0, 6, 7], // the controller's buttons that hurry while they are held
      touch: matchMedia('(pointer:coarse)').matches,
    });
    const s = (this.stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 }),
      l = (this.lookT = { id: null, x: 0, y: 0 });
    this.stickEl = stick;
    const turn = (dx, dy, k) => look(dx * k * this.speed, dy * k * this.speed);
    let dragging = false,
      tapped = 0;
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.on) onPause();
        else if (e.code === 'KeyP') onResume();
        return;
      }
      if (!this.on) return;
      this.keys.add(e.code);
      if (e.code === 'KeyF' && !e.repeat) this.auto = !this.auto;
      if (/Arrow|Space/.test(e.code)) e.preventDefault();
      if (e.code === 'KeyR') this.resting = true;
      if (e.code === 'KeyW' || e.code === 'KeyS') this.auto = false;
    });
    addEventListener('keyup', e => {
      this.keys.delete(e.code);
      if (e.code === 'KeyR') this.resting = false;
    });
    addEventListener('blur', () => {
      this.keys.clear();
      this.resting = false;
    });
    canvas.addEventListener('pointerdown', e => {
      if (!this.on) return;
      if (e.pointerType === 'mouse') {
        dragging = true;
        this.down.add('mouse');
        this.hold();
        return;
      }
      canvas.setPointerCapture(e.pointerId);
      const c = fixed && this.#corner(),
        mine = c ? Math.hypot(e.clientX - c.x, e.clientY - c.y) < c.r * 1.75 : e.clientX < innerWidth * 0.45;
      // on the fixed stick the newest finger walks: the one before may have been lifted without the phone saying so
      if (mine && (c || s.id === null)) {
        const t = performance.now();
        this.auto = t - tapped < 320;
        tapped = t;
        Object.assign(s, { id: e.pointerId, ox: c?.x ?? e.clientX, oy: c?.y ?? e.clientY, x: 0, y: 0 });
        if (c) push(e);
        else {
          stick.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`;
          stick.firstElementChild.style.transform = '';
        }
      } else this.lookWith(e);
    });
    const push = e => {
      let x = (e.clientX - s.ox) / 52,
        y = (e.clientY - s.oy) / 52;
      const m = (this.pushed = Math.hypot(x, y));
      if (m > 1) {
        x /= m;
        y /= m;
      }
      s.x = m < 0.12 ? 0 : x;
      s.y = m < 0.12 ? 0 : y;
      stick.firstElementChild.style.transform = `translate(${x * 36}px,${y * 36}px)`;
      stick.classList.toggle('fast', m > 0.97 * this.runAt);
    };
    addEventListener('pointermove', e => {
      if (!this.on) return;
      if (e.pointerType === 'mouse') {
        if (document.pointerLockElement === canvas) turn(e.movementX, e.movementY, 0.0021);
        else if (dragging) turn(e.movementX, e.movementY, 0.0042);
        return;
      }
      if (e.pointerId === s.id) {
        push(e);
      } else if (e.pointerId === l.id) {
        turn(e.clientX - l.x, e.clientY - l.y, 0.0052);
        l.x = e.clientX;
        l.y = e.clientY;
      }
    });
    const lift = e => {
      if (e.pointerType === 'mouse') {
        dragging = false;
        this.down.delete('mouse');
      }
      if (e.pointerId === s.id) {
        s.id = null;
        s.x = s.y = 0;
        this.pushed = 0;
        this.#centre();
      }
      if (e.pointerId === l.id) l.id = null;
    };
    // Phones sometimes never say that a finger was lifted, when a gesture of their own took it. The first finger down, or the last one up, shows
    // that no other is there, and whatever is still held is let go of.
    const none = () => {
      if (s.id !== null) lift({ pointerId: s.id });
      l.id = null;
      this.gone?.();
    };
    addEventListener('pointerdown', e => e.pointerType === 'touch' && e.isPrimary && none(), true);
    for (const t of ['touchend', 'touchcancel']) addEventListener(t, e => e.touches.length || none());
    addEventListener('pointerup', lift);
    addEventListener('pointercancel', lift);
    canvas.addEventListener(
      'wheel',
      e => {
        if (this.on) this.wheel?.(Math.sign(e.deltaY));
      },
      { passive: true },
    );
    this.turn = turn;
    document.addEventListener('pointerlockchange', () => {
      // the browser tells of a change some time after it was asked for, when the game may have moved on
      const held = !!document.pointerLockElement;
      document.body.classList.toggle('held', held);
      if (held) {
        if (!this.on) this.#free();
        return;
      }
      if (!this.on || this.touch) return;
      if (performance.now() - this.freed < 600) this.hold();
      else onPause();
    });
    for (const t of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart'])
      canvas.addEventListener(t, e => e.preventDefault(), { passive: false });
    if (rest) {
      rest.addEventListener('pointerdown', e => {
        e.preventDefault();
        this.resting = true;
        rest.setPointerCapture(e.pointerId);
      });
      for (const t of ['pointerup', 'pointercancel']) rest.addEventListener(t, () => (this.resting = false));
      rest.addEventListener('contextmenu', e => e.preventDefault());
    }
  }
  // Where the fixed stick stands, and how wide it is.
  #corner() {
    const b = this.stickEl.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 };
  }
  #centre() {
    this.stickEl.classList.remove('fast');
    if (this.fixed) this.stickEl.firstElementChild.style.transform = '';
    else this.stickEl.style.display = 'none';
  }
  // This finger turns the view from now on, wherever it is put down: also one that has just pressed a button.
  lookWith(e) {
    if (e.pointerType !== 'mouse' && this.lookT.id === null)
      Object.assign(this.lookT, { id: e.pointerId, x: e.clientX, y: e.clientY });
  }
  // A game controller, if one is connected: left stick walks, right stick looks, the buttons in `hurry` hurry. What its buttons do once, when they
  // are pressed, is in pad.js.
  poll(dt) {
    const p = this.on && padNow(),
      dead = (x = 0, y = 0) => {
        const m = Math.hypot(x, y);
        return m < 0.16
          ? [0, 0]
          : [(x / m) * Math.min(1, (m - 0.16) / 0.8), (y / m) * Math.min(1, (m - 0.16) / 0.8)];
      };
    if (!p) {
      this.pad = null;
      return;
    }
    const [lx, ly] = dead(p.axes[0], p.axes[1]),
      [rx, ry] = dead(p.axes[2], p.axes[3]);
    this.pad = { x: lx, y: ly, jog: this.quick || this.hurry.some(i => p.buttons[i]?.pressed) };
    if (rx || ry) this.turn(rx * Math.abs(rx) * dt, ry * Math.abs(ry) * dt, 2.4);
    if (this.pad.x || this.pad.y) this.auto = false;
    else this.quick = false;
  }
  // grab: whether the mouse is taken to look round with. A game that is not looked round in turns it off.
  hold() {
    if (!this.touch && this.grab)
      try {
        this.canvas.requestPointerLock?.()?.catch?.(() => {});
      } catch {
        /* dragging still turns the view */
      }
  }
  start() {
    this.on = true;
    this.pushed = 0;
    this.hold();
  }
  stop() {
    this.on = this.resting = this.auto = this.quick = false;
    this.keys.clear();
    this.down.clear();
    this.stick.x = this.stick.y = 0;
    this.stick.id = this.lookT.id = null;
    this.#centre();
    this.#free();
  }
  #free() {
    if (document.pointerLockElement) {
      this.freed = performance.now();
      document.exitPointerLock();
    }
  }
  // A round button for the thumb. While it is held, down has its name, as it has 'mouse' while the mouse is pressed.
  button(name, el) {
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* it still counts */
      }
      this.down.add(name);
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])
      el.addEventListener(t, () => this.down.delete(name));
    for (const t of ['touchstart', 'contextmenu'])
      el.addEventListener(t, e => e.preventDefault(), { passive: false });
  }
  // Whether any of these is held: keys by their code, buttons by name, pad buttons as pad0, pad1.
  held(...names) {
    const pad = this.on && padNow();
    return (
      this.on &&
      names.some(
        n =>
          this.keys.has(n) ||
          this.down.has(n) ||
          (pad && n.startsWith('pad') && pad.buttons[+n.slice(3)]?.pressed),
      )
    );
  }
  // Which way the walker wants to go: right and back are positive. jog when hurrying.
  want() {
    const k = c => (this.keys.has(c) ? 1 : 0);
    let x =
        Math.min(1, k('KeyD') + k('ArrowRight')) -
        Math.min(1, k('KeyA') + k('ArrowLeft')) +
        this.stick.x +
        (this.pad?.x ?? 0),
      z =
        Math.min(1, k('KeyS') + k('ArrowDown')) -
        Math.min(1, k('KeyW') + k('ArrowUp')) +
        this.stick.y +
        (this.pad?.y ?? 0);
    if (this.auto && !z) z = -1;
    const m = Math.hypot(x, z);
    if (m > 1) {
      x /= m;
      z /= m;
    }
    return {
      x,
      z,
      jog: !!(
        k('ShiftLeft') ||
        k('ShiftRight') ||
        (this.pushed ?? 0) > 0.97 * this.runAt ||
        this.pad?.jog ||
        (this.auto && this.touch)
      ),
    };
  }
}
