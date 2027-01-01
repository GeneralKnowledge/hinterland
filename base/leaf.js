// A page to read, laid over a paused game: headings, lines and small print. Open it with shell.aside(leaf).
//   new Leaf({ title, lines: () => [{ head } | { text, small, mark: -1..1 } | { act: [label, f], quiet, icon } | { pick } | { slide } | { have } | { key, text } | { el: an element of its own }], onShut })
// pick: [label, [[words, value], ...], get, set], one of a few; slide: [label, from, to, get, set].
// have: [what, how many], a line in a list of what there is; key: what is pressed (or a list), and text what it does.
// chips: [[words, f], ...], several small ones in a row, on: the one that is chosen. says: words that somebody speaks. n: the number of an act, for its key.
// An act followed by { text: '', small } has that as its own small print, and can be pressed there too. low: leaves the world above it in sight, for a look that can.
// title may be a function too. mark draws a bar for how good or bad something is. lines() is asked each time it is opened, so it is always up to date.
const $ = (tag, o = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), o);
  e.append(...kids);
  return e;
};
if (globalThis.document && !document.getElementById('leaf-style'))
  document.head.append(
    $('style', {
      id: 'leaf-style',
      textContent: `.leaf{position:fixed;inset:0;z-index:30;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;background:rgba(18,16,14,.93);color:#e9e2d3;padding:calc(18px + env(safe-area-inset-top)) max(20px,calc(50vw - 330px)) calc(40px + env(safe-area-inset-bottom));font:16px/1.5 Georgia,serif}.leaf[hidden]{display:none}.leaf h2{font-size:22px;font-weight:normal;margin:0 90px 14px 0}.leaf h3{font-size:16px;font-weight:normal;color:#d8b77a;margin:22px 0 4px}.leaf p{margin:3px 0}.leaf small{display:block;color:#b3a994;font-size:14px;margin:0 0 6px}.leaf .shut{position:fixed;top:calc(14px + env(safe-area-inset-top));right:max(18px,calc(50vw - 330px));min-height:44px;min-width:70px}.leaf div>button{display:block;margin:10px 0;min-height:44px;max-width:100%;text-align:left}.leaf .pick{display:flex;width:auto;flex-wrap:wrap;gap:8px;align-items:center;margin:14px 0 6px}.leaf .pick span{flex:1 1 150px}.leaf .pick input{flex:2 1 180px;min-height:44px;accent-color:#e3b27c}.leaf .pick.many span{flex-basis:100%}.leaf .pick>button{margin:0;padding:6px 18px}.leaf .bar{position:relative;height:6px;background:#3a342b;border-radius:3px;margin:5px 0 3px}.leaf .bar i{position:absolute;top:0;bottom:0;border-radius:3px}.leaf .have{display:flex;align-items:baseline;gap:8px;margin:6px 0}.leaf .have i{flex:1;border-bottom:2px dotted;opacity:.4}.leaf .does{display:grid;grid-template-columns:118px 1fr;gap:4px 14px;align-items:baseline;margin:9px 0}.leaf .does p{margin:0}.leaf .chips{display:flex;flex-wrap:wrap;gap:8px}.leaf kbd{display:inline-block;font:inherit;padding:1px 9px;margin:0 4px 3px 0;border:1px solid;border-radius:5px}`,
    }),
  );
const numbered = (b, n) => (n && n < 10 && b.setAttribute('data-n', n), b);
export class Leaf {
  constructor({ title, lines, onShut, low }) {
    this.lines = lines;
    this.title = title;
    this.el = $('section', { className: low ? 'leaf low' : 'leaf', hidden: true });
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', typeof title === 'string' ? title : '');
    this.body = $('div');
    this.onShut = onShut;
    this.el.append(
      (this.top = $('h2', { textContent: typeof title === 'string' ? title : '' })),
      $('button', { className: 'shut quiet', textContent: 'Close', onclick: onShut }),
      this.body,
    );
    document.body.append(this.el);
    addEventListener(
      'keydown',
      e => {
        if (!this.el.hidden && e.code === 'Escape') {
          e.stopImmediatePropagation();
          onShut();
        }
      },
      true,
    );
    for (const n of ['pointerdown', 'touchstart', 'wheel'])
      this.el.addEventListener(n, e => e.stopPropagation(), { passive: true });
  }
  // For a button that changes what is on the page: it stays where it was, and so does a controller's choice. act: [label, leaf.again(f)]
  again(f) {
    return () => {
      const { el } = this,
        all = () => [...el.querySelectorAll('button')],
        i = all().indexOf(document.activeElement),
        y = el.scrollTop;
      f();
      this.start();
      el.scrollTop = y;
      const l = all();
      if (i >= 0) l[Math.min(i, l.length - 1)].focus({ preventScroll: true });
    };
  }
  // still: only to show what has changed, without going back to the top
  start(still) {
    if (typeof this.title === 'function') this.top.textContent = this.title();
    const all = this.lines(),
      row = (icon, ...kids) => {
        const e = $('div', { className: 'way' }, ...kids);
        if (icon) e.dataset.icon = icon; // a drawing beside it, for a look that has them (vellum.js)
        return e;
      };
    this.body.replaceChildren(
      ...all.flatMap((l, n) => {
        if (n && all[n - 1].act && l.text === '' && l.small && l.mark === undefined) return [];
        if (l.el) return [l.el];
        if (l.head) return [$('h3', { textContent: l.head })];
        if (l.have)
          return [$('p', { className: 'have' }, l.have[0], $('i'), $('b', { textContent: l.have[1] }))];
        if (l.key) return [$('div', { className: 'does' }, $('span', {}, ...[l.key].flat().map(k => $('kbd', { textContent: k }))), $('p', { textContent: l.text }))]; // prettier-ignore
        if (l.chips) {
          const e = $('div', { className: 'chips' });
          for (const [words, f] of l.chips) {
            const b = $('button', { className: 'quiet', textContent: words, onclick: f });
            b.setAttribute('aria-pressed', words === l.on);
            e.append(b);
          }
          return [e];
        }
        if (l.act)
          return [
            row(
              l.icon,
              numbered(
                $('button', { className: l.quiet ? 'quiet' : '', textContent: l.act[0], onclick: l.act[1] }),
                l.n,
              ),
              $('small', { textContent: all[n + 1]?.text === '' ? (all[n + 1].small ?? '') : '' }),
            ),
          ];
        if (l.pick) {
          const [label, of, get, set] = l.pick,
            all = of.map(([words, v]) => {
              const b = $('button', { className: 'quiet', textContent: words });
              b.onclick = () => (set(v), show());
              return [b, v];
            }),
            show = () => all.forEach(([b, v]) => b.setAttribute('aria-pressed', get() === v)),
            row = $(
              'div',
              { className: of.length > 2 ? 'pick many' : 'pick' },
              $('span', { textContent: label }),
              ...all.map(([b]) => b),
            );
          row.setAttribute('role', 'group');
          row.setAttribute('aria-label', label);
          show();
          return [row];
        }
        if (l.slide) {
          const [label, min, max, get, set] = l.slide,
            i = $('input', { type: 'range', min, max, step: (max - min) / 100 });
          i.value = get();
          i.oninput = () => set(+i.value);
          return [$('label', { className: 'pick' }, $('span', { textContent: label }), i)];
        }
        const o = [$('p', { textContent: l.text, className: l.says ? 'says' : '' })];
        if (l.mark !== undefined) {
          const i = $('i'),
            m = Math.max(-1, Math.min(1, l.mark));
          i.style.cssText = `left:${50 + Math.min(0, m) * 50}%;width:${Math.max(1, Math.abs(m) * 50)}%;background:${m < -0.15 ? '#b5533c' : m > 0.15 ? '#7f9c56' : '#8d8371'}`;
          o.push($('div', { className: 'bar' }, i));
        }
        if (l.small) o.push($('small', { textContent: l.small }));
        return o;
      }),
    );
    if (still !== true) this.el.scrollTop = 0;
  }
  stop() {}
}
