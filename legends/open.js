// The books inside the game: shell.aside(legends(book, shut)). book: the record of a living world (record/book.js, g.village.b); shut: what to do when they are closed.
// They are written when they are opened, so they are always up to date, and nothing of the world is changed by reading them.
import { Library } from './books.js';
import { books } from './page/book.js';

export function legends(book, shut) {
  const el = Object.assign(document.createElement('section'), { hidden: true }),
    page = Object.assign(document.createElement('div'), { tabIndex: -1 });
  if (!document.getElementById('books-style'))
    document.head.append(Object.assign(document.createElement('link'), { id: 'books-style', rel: 'stylesheet', href: new URL('./page/book.css', import.meta.url).href })); // prettier-ignore
  el.style.cssText = 'position:fixed;inset:0;z-index:30;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;background:#24170f';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'The books of legends');
  const close = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Close', onclick: shut });
  close.style.cssText = 'position:fixed;z-index:4;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));min-height:48px;padding:0 20px;background:var(--ink);color:var(--paper)';
  el.append(page);
  document.body.append(el);
  for (const n of ['pointerdown', 'touchstart', 'wheel']) el.addEventListener(n, e => e.stopPropagation(), { passive: true });
  let shown = null;
  const key = e => {
    if (el.hidden || !shown) return;
    if (shown.key(e.key)) e.preventDefault();
    else if (e.key === 'Escape') shut();
    else return;
    e.stopImmediatePropagation();
  };
  return {
    el,
    start() {
      const L = new Library(book.w),
        open = new Map(),
        cards = new Map(),
        once = (m, k, f) => (m.has(k) || m.set(k, f(k)), m.get(k)),
        at = L.S.at;
      shown = books(page, {
        title: `The books of ${L.S.get(at.town).name}`,
        lines: ['What the families tell of themselves, and what the neighbours say. Where they are wrong, you can ask what really happened.'],
        shelf: L.shelf,
        picks: L.picks(),
        open: id => once(open, id, k => L.open(k)),
        person: id => once(cards, id, k => L.person(k)),
      }, { changed: () => page.append(close) }); // prettier-ignore
      shown.show();
      addEventListener('keydown', key, true);
    },
    stop() {
      removeEventListener('keydown', key, true);
      shown = null;
      page.replaceChildren();
    },
  };
}
