// What is on the screen besides the city: the line of the years, what happened in them, the same trade from a doorstep to the ruler's court, and the
// fingers that move whoever looks down from above.
import { Leaf } from 'base/leaf.js';
import { padNow } from 'base/pad.js';
import { TRADES, RANKS } from './trades.js';
import { alive } from './past.js';
import { ANGLES } from './film.js';
import { rites } from './rites.js';
import { named } from './burial.js';

const { hypot, atan2, max, min, floor, exp, cos, sin, PI } = Math,
  $ = (tag, o = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), o);
    e.append(...kids);
    return e;
  },
  GREAT = ['met', 'union', 'walled', 'wall'],
  LOUD = {
    king: 4,
    pact: 7,
    martyr: 8,
    revenge: 8,
    mourning: 5,
    law: 4,
    talk: 4,
    preacher: 3,
 union: 9, met: 9, wall: 6, walled: 6, cathedral: 6, siege: 5, sickness: 5, fire: 4, cut: 5, exchange: 5, founded: 9, seat: 4, reuse: 3, market: 3, planned: 3, bridge: 3 }; // prettier-ignore

export class Years {
  constructor(o) {
    Object.assign(this, o, { playing: false, speed: 9 });
    const { past } = this,
      cap = s => s[0].toUpperCase() + s.slice(1);
    this.line = $('input', { type: 'range', min: 0, max: past.years, step: 1, value: 0 });
    this.line.setAttribute('aria-label', 'The year');
    this.year = $('output');
    this.homes = $('small');
    this.said = $('p', { className: 'said' });
    this.run = $('button', {
      className: 'quiet',
      textContent: 'Let the years pass',
      onclick: () => this.play(!this.playing),
    });
    this.go = $('button', { className: 'quiet', onclick: () => (this.st.air ? this.walk() : this.rise()) });
    const marks = $('div', { className: 'marks' });
    for (const e of past.tale)
      if (GREAT.includes(e.kind)) {
        const i = $('i', { className: e.kind === 'met' || e.kind === 'union' ? 'great' : '' });
        i.style.left = `${(100 * e.year) / past.years}%`;
        marks.append(i);
      }
    this.el = $('section', { id: 'years' },
      $('div', { className: 'top' }, this.year, this.homes),
      this.said,
      $('div', { className: 'line' }, marks, this.line),
      $('div', { className: 'row' }, this.run, this.go, $('button', { className: 'quiet', textContent: 'Films', onclick: () => this.open('films') }), $('button', { className: 'quiet', textContent: 'What happened', onclick: () => this.open('tale') }), $('button', { className: 'quiet', textContent: 'Trades', onclick: () => this.open('trades') }))); // prettier-ignore
    // under a film: the year, what is happening, and how to leave
    this.words = $('p');
    this.when = $('output');
    this.stay = $('button', { className: 'quiet', textContent: 'Hold', onclick: () => this.hold() });
    this.reel = $('section', { id: 'reel', hidden: true }, $('div', { className: 'told' }, this.when, this.words),
      $('div', { className: 'row' }, this.stay, (this.other = $('button', { className: 'quiet', onclick: () => (this.rite ? this.along() : this.open('films')) })), $('button', { className: 'quiet', textContent: 'Stop', onclick: () => this.cut() }))); // prettier-ignore
    this.night = $('div', { id: 'dark', hidden: true });
    this.rites = rites(past).filter(r => past.places.some(p => p.kind === 'market' && alive(p, r.year) && p.town === r.town)); // prettier-ignore
    document.body.append(this.night, this.el, this.reel);
    this.reel.addEventListener('pointerdown', e => e.stopPropagation());
    for (const n of ['pointerdown', 'touchstart', 'wheel']) this.el.addEventListener(n, e => e.stopPropagation(), { passive: true }); // prettier-ignore
    this.line.oninput = () => {
      this.play(false);
      this.show_(+this.line.value);
    };
    this.show_ = this.show;
    this.show = y => this.#say(y);
    const back = () => this.shell.menu();
    this.pages = {
      films: new Leaf({
        title: 'Films',
        onShut: () => (this.rollingNow ? this.shell.play() : back()),
        lines: () => [
          {
            text: 'All 440 years, played live: the city really grows while the camera flies. Nothing is a recording.',
          },
          ...Object.entries(ANGLES).map(([k, [name]]) => ({
            act: [name, () => (this.shell.play(), this.roll(k))],
          })),
          { head: 'Funerals' },
          { text: 'In the streets of their year, with those who came. One can watch, or walk along.' },
          ...this.best().map(r => ({ act: [`Year ${r.e.year}: ${named(r)}`, () => this.#sees(r)] })),
        ],
      }),
      tale: new Leaf({
        title: 'What happened',
        onShut: back,
        lines: () =>
          past.tale
            .filter(e => (LOUD[e.kind] ?? 2) > 2 || e.kind === 'trade' || e.kind === 'church')
            .flatMap(e => [{ act: [`Year ${e.year}`, () => this.#to(e.year + (e.kind === 'siege' || e.kind === 'fire' ? 0 : 1), e.at)], quiet: true }, { text: e.text }, ...this.rites.filter(r => r.e === e).map(r => ({ act: ['See the funeral', () => this.#sees(r)] }))]), // prettier-ignore
      }),
      trades: new Leaf({
        title: () => `The same trade in year ${floor(this.st.year)}`,
        onShut: back,
        lines: () => {
          const y = floor(this.st.year),
            l = [
              {
                text: 'Each has its own ground and its own house, because of how many come to it and who pays.',
              },
            ];
          for (const [t, T] of Object.entries(TRADES)) {
            const has = past.places.filter(p => p.trade === t && alive(p, y));
            l.push({ head: cap({ smith: 'smiths', baker: 'bakers', weaver: 'weavers', ale: 'ale', healer: 'healers', joiner: 'joiners' }[t]) }); // prettier-ignore
            if (!has.length) l.push({ text: 'Nobody yet.' });
            RANKS.forEach((_, r) => {
              const a = has.filter(p => p.rank === r);
              if (!a.length) return;
              const p = a[floor(a.length / 2)];
              l.push({
                act: [
                  `${T.called[r]}${a.length > 1 ? `, one of ${a.length}` : ''}`,
                  () => this.#to(y, [p.x, p.z], p),
                ],
              });
              l.push({ text: '', small: `${p.who}, ${past.called(p.town, y)}. The family began in year ${p.first}. ${Math.round(p.wide * p.deep)} square metres.` }); // prettier-ignore
            });
          }
          return l;
        },
      }),
    };
    this.#fingers();
  }
  #sees(r) {
    this.shell.play();
    this.bury(r);
  }
  // The few that one should have seen: whoever was murdered, a queen who fed people, a child, the best loved of those who ruled, and the last.
  best() {
    const l = this.rites,
      kings = l.filter(r => r.king && r.year > 140);
    return [
      l.find(r => r.kind === 'martyr' && r.e.hall) ?? l.find(r => r.kind === 'martyr'),
      ...l.filter(r => r.e.riot),
      l.find(r => r.kind === 'mourning' && !r.e.fed && r.year > 150),
      [...kings].sort((a, b) => b.king.just - a.king.just)[0],
      kings.at(-1),
    ]
      .filter((r, i, a) => r && a.indexOf(r) === i)
      .sort((a, b) => a.year - b.year);
  }
  burying(b) {
    this.rite = b;
    this.rolling(b);
    this.other.textContent = b ? (b.films ? 'Walk along' : 'Watch it') : 'Another angle';
    this.stay.hidden = !!b && !b.films;
    document.body.classList.toggle('along', !!b && !b.films);
    if (!b) this.night.hidden = true;
  }
  // How dark the picture is, 0..1, and before it begins whose day it is.
  dark(k, b) {
    this.night.hidden = k < 0.01;
    this.night.style.opacity = k;
    const s = b.ready || !b.films ? '' : `${named(b.r)}, year ${b.r.e.year}`;
    if (this.night.textContent !== s) this.night.textContent = s;
  }
  open(n) {
    this.play(false);
    this.shell.aside(this.pages[n]);
  }
  // Goes to a place in a year and looks at it from the street; from above, if it is too large for that.
  #to(year, at, p) {
    this.show_(year, true);
    if (!at) return this.shell.play();
    this.shell.play();
    if (p) {
      const d = p.deep / 2 + 3.5;
      this.walk(p.x + sin(p.yaw) * d, p.z + cos(p.yaw) * d, [p.x, p.z]);
    } else {
      this.rise();
      Object.assign(this.st, { ax: at[0], az: at[1], dist: 330, tilt: -0.75 });
    }
  }
  play(on) {
    if (on && this.st.year >= this.past.years) this.show_(0);
    this.playing = on;
    this.run.textContent = on ? 'Stop the years' : 'Let the years pass';
  }
  rolling(on) {
    this.rollingNow = !!on;
    this.held = false;
    this.other.textContent = 'Another angle';
    this.stay.hidden = false;
    this.stay.textContent = 'Hold';
    this.play(false);
    this.reel.hidden = !on;
    document.body.classList.toggle('film', !!on);
    this.words.textContent = this.when.textContent = '';
  }
  hold() {
    this.held = !this.held;
    this.stay.textContent = this.held ? 'Go on' : 'Hold';
  }
  caption(w, left) {
    const y = `Year ${this.rite?.r.e.year ?? floor(this.st.year)}`,
      s = w ? w[2].replace(/^Year \d+\. /, '') : '';
    if (this.when.textContent !== y) this.when.textContent = y;
    if (this.words.textContent !== s) this.words.textContent = s;
    this.reel.style.opacity = left < 1 ? max(0, left) : 1;
  }
  mode() {
    this.go.textContent = this.st.air ? 'Walk here' : 'From above';
  }
  #say(y) {
    const { past } = this,
      n = floor(y);
    this.line.value = n;
    this.year.textContent = `Year ${n}`;
    const c = past.count[max(0, n - 1)] ?? [0, 0, 0],
      one = past.union !== null && n >= past.union;
    this.homes.textContent = one ? `${past.name}: ${c[0] + c[1]} homes` : past.towns.map((t, i) => `${t.name} ${c[i]}`).join(', ') + ' homes'; // prettier-ignore
    let b = past.tale[0],
      v = -1e9;
    for (const e of past.tale) {
      if (e.year > n) break;
      const k = (LOUD[e.kind] ?? 1) * 2.2 - (n - e.year);
      if (k >= v) ((v = k), (b = e));
    }
    const s = `Year ${b.year}. ${b.text}.`;
    if (this.said.textContent !== s) this.said.textContent = s;
  }
  // ------------------------------------------------------------------ from above
  #fingers() {
    const { canvas, st } = this,
      down = new Map();
    let moved = 0;
    canvas.addEventListener('pointerdown', e => {
      if (!st.air || !this.on() || this.rollingNow) return;
      canvas.setPointerCapture?.(e.pointerId);
      down.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button });
      if (down.size === 1) moved = 0;
      else moved = 99;
    });
    addEventListener('pointermove', e => {
      const p = down.get(e.pointerId);
      if (!p || !st.air) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y,
        k = (st.dist * 1.25) / innerHeight;
      moved += hypot(dx, dy);
      if (down.size === 1 && p.b !== 2) {
        const c = cos(st.turn),
          s = sin(st.turn),
          v = dy / max(0.45, -sin(st.tilt));
        st.ax -= (dx * c + v * s) * k;
        st.az -= (-dx * s + v * c) * k;
      } else if (p.b === 2) {
        st.turn -= dx * 0.005;
        st.tilt = max(-1.5, min(-0.25, st.tilt - dy * 0.004));
      } else {
        const [o] = [...down].filter(([i]) => i !== e.pointerId).map(([, q]) => q);
        const was = [p.x - o.x, p.y - o.y],
          is = [e.clientX - o.x, e.clientY - o.y];
        st.dist *= hypot(...was) / max(20, hypot(...is));
        let a = atan2(is[1], is[0]) - atan2(was[1], was[0]);
        if (a > PI) a -= 2 * PI;
        if (a < -PI) a += 2 * PI;
        st.turn += a;
        st.tilt = max(-1.5, min(-0.25, st.tilt - dy * 0.0016));
      }
      p.x = e.clientX;
      p.y = e.clientY;
    });
    const up = e => {
      const p = down.get(e.pointerId);
      if (!p) return;
      down.delete(e.pointerId);
      if (st.air && moved < 8 && p.b === 0 && e.type === 'pointerup') {
        const at = this.#under(e.clientX, e.clientY);
        if (at) setTimeout(() => this.walk(...at), 0);
      }
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { if (st.air && this.on() && !this.rollingNow) st.dist *= exp(e.deltaY * 0.0011); }, { passive: true }); // prettier-ignore
  }
  on() {
    return this.shell?.playing;
  }
  // The ground under a point of the screen.
  #under(px, py) {
    const { cam, eye } = this.stage,
      t = Math.tan((cam.fov * PI) / 360),
      x = ((px / innerWidth) * 2 - 1) * t * cam.aspect,
      y = (1 - (py / innerHeight) * 2) * t,
      c = cos(eye.pitch),
      s = sin(eye.pitch),
      Y = y * c + s,
      Z = -c + y * s,
      dx = x * cos(eye.yaw) + Z * sin(eye.yaw),
      dz = -x * sin(eye.yaw) + Z * cos(eye.yaw);
    if (Y > -0.02) return null;
    for (let d = 5; d < 6000; d += 3) {
      const X = eye.x + dx * d,
        W = eye.z + dz * d;
      if (eye.y + Y * d < this.past.y(X, W)) return [X, W];
    }
    return null;
  }
  // Keys and a controller, from above.
  fly(dt) {
    const { st } = this,
      p = padNow(),
      a = i => (Math.abs(p?.axes[i] ?? 0) > 0.16 ? p.axes[i] : 0),
      u = a(0) + (this.keys.has('KeyD') || this.keys.has('ArrowRight')) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft')), // prettier-ignore
      v = a(1) + (this.keys.has('KeyS') || this.keys.has('ArrowDown')) - (this.keys.has('KeyW') || this.keys.has('ArrowUp')), // prettier-ignore
      k = st.dist * 0.8 * dt;
    st.ax += (u * cos(st.turn) + v * sin(st.turn)) * k;
    st.az += (-u * sin(st.turn) + v * cos(st.turn)) * k;
    st.turn -= a(2) * dt * 1.4;
    st.dist *= exp(a(3) * dt);
  }
  keys = (() => {
    const s = new Set();
    addEventListener('keydown', e => s.add(e.code));
    addEventListener('keyup', e => s.delete(e.code));
    addEventListener('blur', () => s.clear());
    return s;
  })();
}
