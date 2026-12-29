// A book of drawings (pen.js), laid over a paused game: one page at a time, on which the lines appear as they are drawn, and on which one can draw oneself with a
// finger, a pen or the mouse. Open it with shell.aside(folio).
//   new Folio({ title, pages: () => [{ d, line, small, own }], acts: i => [[label, f, quiet] ...], onShut, onStroke?(page), onLine?(page, words) })
// d: the drawing, or a function that makes it; pic: a picture of it as drawn.js makes them (or a promise of one), shown in its place, with a: how high it is for 1 across;
// share: what the button is called that hands it to whoever plays, as a file; own: one may draw on it, and write under it; page.hand: how many of its last lines were drawn by hand.
import { ink, simpler } from './pen.js';

const $ = (tag, o = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), o);
    e.append(...kids);
    return e;
  },
  LONG = 5.5; // seconds until a drawing of the usual size stands
const CSS = `.folio .paper{position:relative;width:100%}
.folio canvas,.vellum .sketch.folio canvas{display:block;aspect-ratio:auto;width:100%;max-width:min(100%,calc((100dvh - 330px)/var(--a,.66)));height:auto;margin:0 auto;touch-action:none;background:#efe2c0;box-shadow:0 0 0 1px #5d463055,0 3px 14px #24170e55;border-radius:3px 6px 4px 7px;cursor:crosshair}
.folio.read canvas{cursor:default}
.folio .words{width:100%;margin:2px 0 0}
.folio .words input{width:100%;box-sizing:border-box;font:inherit;font-size:21px;border:0;background:none;color:inherit}
.folio .words p{font-size:21px;margin:4px 0 0}
.folio .words small{display:block}
.folio .given{position:fixed;inset:0;z-index:9;display:grid;place-content:center;gap:10px;justify-items:center;background:#1d140ee0;padding:16px}
.folio .given img{max-width:min(94vw,1000px);max-height:78dvh;border-radius:3px;-webkit-touch-callout:default;user-select:auto}
.folio .given p{color:#efe2c3}`;
export class Folio {
  constructor(o) {
    Object.assign(this, { at: 0, upto: 1, stroke: null }, o);
    if (!document.getElementById('folio-style'))
      document.head.append($('style', { id: 'folio-style', textContent: CSS }));
    this.el = $('section', { className: 'sketch folio', hidden: true });
    this.el.setAttribute('role', 'dialog');
    this.paper = $('canvas');
    this.line = $('input', { type: 'text', maxLength: 80 });
    this.line.setAttribute('aria-label', 'What it says under it');
    this.told = $('p');
    this.small = $('small');
    this.row = $('div', { className: 'row' });
    this.head = $('h2');
    this.el.append(
      $('div', { className: 'top' }, this.head, $('button', { className: 'shut quiet', textContent: 'Close', onclick: () => this.onShut() })),
      this.paper,
      $('div', { className: 'words' }, this.line, this.told, this.small),
      this.row,
    ); // prettier-ignore
    document.body.append(this.el);
    addEventListener(
      'keydown',
      e => {
        if (this.el.hidden) return;
        if (e.code === 'Escape')
          (e.stopImmediatePropagation(), this.el.querySelector('.given')?.remove() ?? this.onShut());
        else if (e.target === this.line) e.stopImmediatePropagation();
        else if (e.code === 'ArrowLeft') this.turn(-1);
        else if (e.code === 'ArrowRight') this.turn(1);
      },
      true,
    );
    for (const n of ['touchstart', 'wheel'])
      this.el.addEventListener(n, e => e.stopPropagation(), { passive: true });
    this.el.addEventListener('pointerdown', e => e.stopPropagation());
    this.line.oninput = () => this.onLine?.(this.page, this.line.value);
    const c = this.paper,
      at = e => {
        const r = c.getBoundingClientRect();
        return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width];
      };
    c.onpointerdown = e => {
      if (!this.page?.own || this.stroke) return;
      c.setPointerCapture(e.pointerId);
      this.upto = 1;
      this.stroke = { id: e.pointerId, l: [at(e)] };
    };
    c.onpointermove = e => {
      const s = this.stroke;
      if (s?.id !== e.pointerId) return;
      const more = e.getCoalescedEvents?.() ?? [];
      for (const q of more.length ? more : [e]) if (s.l.length < 700) s.l.push(at(q));
      this.draw();
    };
    c.onpointerup = c.onpointercancel = e => {
      const s = this.stroke,
        { page } = this;
      if (s?.id !== e.pointerId) return;
      this.stroke = null;
      if (s.l.length === 1) s.l.push([s.l[0][0] + 0.002, s.l[0][1] + 0.001]);
      this.d.lines.push({ p: simpler(s.l, 0.0012).flat(), w: 1.3 });
      page.hand = (page.hand ?? 0) + 1;
      this.onStroke?.(page, this.d);
      this.show();
    };
    addEventListener('resize', () => !this.el.hidden && this.show());
  }
  start() {
    this.head.textContent = typeof this.title === 'function' ? this.title() : this.title;
    this.el.setAttribute('aria-label', this.head.textContent);
    this.show();
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.stroke = null;
    this.upto = 1;
  }
  get page() {
    return this.pages()[this.at];
  }
  turn(by) {
    const n = this.pages().length;
    this.open(Math.max(0, Math.min(n - 1, this.at + by)));
  }
  // To a page; slowly: it is being drawn just now.
  open(i, slowly = false) {
    cancelAnimationFrame(this.raf);
    this.at = i;
    this.upto = slowly ? 0 : 1;
    this.show();
    if (!slowly) return;
    let was = performance.now();
    const long = LONG * (this.pic ? 0.75 : Math.min(1, 0.3 + this.d.lines.length / 500)),
      go = now => {
        // the first lines are looked for, the last ones only put down
        this.upto = Math.min(1, this.upto + Math.min(0.1, (now - was) / 1000) * (0.45 + 1.3 * this.upto) * (1.02 / long)); // prettier-ignore
        was = now;
        this.draw();
        if (this.upto < 1) this.raf = requestAnimationFrame(go);
      };
    this.raf = requestAnimationFrame(go);
  }
  // Takes away the last line that was drawn by hand.
  rub() {
    const { page } = this;
    if (!page?.hand) return;
    page.hand--;
    this.d.lines.pop();
    this.onStroke?.(page, this.d);
    this.show();
  }
  show() {
    const n = this.pages().length;
    this.at = Math.max(0, Math.min(n - 1, this.at));
    const { page } = this,
      own = !!page?.own;
    this.d = page ? (typeof page.d === 'function' ? page.d() : page.d) : { a: 0.66, lines: [], wash: null };
    this.el.classList.toggle('read', !own);
    this.#pic(page);
    if (this.pic) this.d.a = page.a ?? this.d.a;
    this.paper.style.setProperty('--a', this.d.a);
    this.el.style.setProperty('--a', this.d.a);
    const wide = this.paper.getBoundingClientRect().width || 560;
    this.paper.width = Math.round(Math.min(1400, wide * Math.min(2, devicePixelRatio || 1)));
    this.paper.height = Math.round(this.paper.width * this.d.a);
    this.line.hidden = !own;
    this.told.hidden = own;
    this.line.value = page?.line ?? '';
    this.told.textContent = page?.line ?? this.empty ?? '';
    this.small.textContent = [page?.small, n > 1 && `Page ${this.at + 1} of ${n}.`].filter(Boolean).join(' ');
    // the same button keeps being the one a controller stands on
    const here = [...this.row.children].find(b => b === document.activeElement)?.textContent,
      l = [
        ...(this.acts?.(this.at) ?? []),
        ...(page && this.share && this.pic ? [[this.share, () => this.gives(), true]] : []),
        ...(own && page.hand ? [['Rub out the last line', () => this.rub(), true]] : []),
        ...(this.at + 1 < n ? [['The next page', () => this.turn(1), true]] : []),
        ...(this.at > 0 ? [['The page before', () => this.turn(-1), true]] : []),
      ];
    this.row.replaceChildren(...l.map(([textContent, onclick, quiet]) => $('button', { textContent, onclick, className: quiet ? 'quiet' : '' }))); // prettier-ignore
    if (here) ([...this.row.children].find(b => b.textContent === here) ?? this.row.firstChild)?.focus();
    this.draw();
  }
  // The picture of this page, now or as soon as it has been fetched.
  #pic(page) {
    const p = page?.pic;
    this.pic = p && !p.then ? p : null;
    if (p?.then)
      p.then(q => {
        page.pic = q;
        if (q && !this.el.hidden && this.page?.of === page.of) this.show();
      });
  }
  // As much of it as has been drawn: a hand goes to and fro over the sheet, from the top down.
  #shows(g, w, h) {
    const { pic, upto } = this;
    if (upto >= 1) return g.drawImage(pic, 0, 0, w, h);
    const c = (this.veil ??= document.createElement('canvas')),
      q = c.getContext('2d'),
      rows = 11,
      gap = h / (rows - 2);
    c.width = w;
    c.height = h;
    q.lineWidth = gap * 1.9;
    q.lineCap = q.lineJoin = 'round';
    q.beginPath();
    for (let i = 0, n = upto * rows; i < n; i++) {
      const u = Math.min(1, n - i),
        y = (i - 0.6) * gap,
        [a, b] = i % 2 ? [1.02, -0.02] : [-0.02, 1.02];
      if (!i) q.moveTo(a * w, y);
      for (let k = 1; k <= 24 * u; k++)
        q.lineTo((a + ((b - a) * k) / 24) * w, y + gap * (k / 24 + 0.55 * Math.sin(k * 1.9 + i)));
    }
    q.stroke();
    q.globalCompositeOperation = 'source-in';
    q.drawImage(pic, 0, 0, w, h);
    q.globalCompositeOperation = 'source-over';
    g.drawImage(c, 0, 0);
  }
  // The page as a picture, with what is written under it: into the hands of whatever the device shares with, or as a file, and to be held and saved where neither works.
  async gives() {
    const { page, d } = this,
      w = 1400,
      h = Math.round(w * d.a),
      foot = page.line ? 96 : 0,
      c = Object.assign(document.createElement('canvas'), { width: w, height: h + foot }),
      g = c.getContext('2d');
    g.fillStyle = '#efe2c3';
    g.fillRect(0, 0, w, h + foot);
    const { upto } = this;
    this.upto = 1;
    this.#shows(g, w, h);
    this.upto = upto;
    if (page.hand) ink(g, { a: d.a, lines: d.lines.slice(-page.hand) }, { x: 0, y: 0, w });
    if (foot) {
      g.fillStyle = '#2e2015';
      g.textAlign = 'center';
      g.font = `italic 40px ${getComputedStyle(this.told).fontFamily}`;
      g.fillText(page.line, w / 2, h + 48, w - 120);
    }
    const b = await new Promise(f => c.toBlob(f, 'image/png')),
      file = new File([b], 'drawing.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        return await navigator.share({ files: [file] });
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(b),
      a = $('a', { href: url, download: 'drawing.png' }),
      im = $('img', { src: url, alt: page.line ?? '' }),
      over = $(
        'div',
        { className: 'given' },
        im,
        $('p', { textContent: this.hold ?? 'Hold the picture to save it.' }),
      );
    a.click();
    // it lies on top until it is touched beside the picture
    over.onclick = e => e.target !== im && (over.remove(), URL.revokeObjectURL(url));
    im.onclick = e => e.stopPropagation();
    this.el.append(over);
  }
  draw() {
    const g = this.paper.getContext('2d'),
      w = this.paper.width;
    g.clearRect(0, 0, w, this.paper.height);
    if (this.pic) {
      this.#shows(g, w, this.paper.height);
      if (this.upto >= 1 && this.page?.hand) ink(g, { a: this.d.a, lines: this.d.lines.slice(-this.page.hand) }, { x: 0, y: 0, w }); // prettier-ignore
    } else ink(g, this.d, { x: 0, y: 0, w }, this.upto);
    if (this.stroke) ink(g, { a: this.d.a, lines: [{ p: this.stroke.l.flat(), w: 1.3 }] }, { x: 0, y: 0, w });
  }
}
