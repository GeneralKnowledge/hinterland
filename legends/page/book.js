// Shows the books: a pile on a table, a book with its chapters, a card for whoever is named. It knows nothing of the world; `from` hands it plain data:
//   from.title, from.lines [text], from.shelf [{ id, kind, title, sub }], from.picks [{ book, chapter, title }], from.open(id) → { chapters }, from.person(id) → card or null
// legends/books.js makes these out of a living world, and page/index.html has them written down beforehand. Everything one can do is a real button, so that a
// finger, a mouse, the arrow keys and a controller that moves from button to button all work. show('name', chapter) opens a page, show() the pile.
const LEATHER = ['#5b2018', '#23402f', '#28365a', '#5a3b1c', '#6e4a12', '#3a2438', '#1f4247', '#44301f'],
  HAND = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 32"><path d="M1 8h7v18H1zM10 9c4-4 8-6 12-5 2 1 1 4-2 5h20c4 0 4 5 0 5H27c3 1 3 4 0 5 2 1 2 4-1 5 1 2 0 4-3 4H14l-4-2z"/></svg>')}")`; // prettier-ignore

export function books(root, from, { changed = null } = {}) {
  const at = { book: null, chapter: null };
  let back = null; // what had the focus before a card was opened
  root.classList.add('books');
  root.style.setProperty('--hand', HAND);

  const el = (tag, cls, ...kids) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      e.append(...kids.filter(k => k !== null && k !== undefined));
      return e;
    },
    press = (cls, does, ...kids) => {
      const b = el('button', cls, ...kids);
      b.type = 'button';
      b.onclick = does;
      return b;
    },
    words = (l, self = null) => l.map(x => (typeof x === 'string' ? x : x.id !== self && from.person(x.id) ? press('who', () => card(x.id), x.text) : x.text)),
    // How it really was: only when asked.
    asks = (truth, self) => {
      const p = el('p', 'truth', ...words(truth, self)),
        b = press('ask', () => ((p.hidden = !p.hidden), b.setAttribute('aria-expanded', !p.hidden)), 'What really happened');
      p.hidden = true;
      b.setAttribute('aria-expanded', false);
      return [b, p];
    };

  function pile() {
    const most = Math.max(...from.shelf.map(b => b.title.length));
    return el(
      'div', 'table',
      el('header', 'first', el('h1', '', from.title), ...from.lines.map(t => el('p', '', t))),
      el('nav', 'pile', ...from.shelf.map((b, i) => {
        const s = press('spine', () => show(b.id), el('b', '', b.title), b.sub.length < 20 ? el('i', '', b.sub) : null),
          big = (b.title.length / most + ((i * 7) % 5) / 5) / 2;
        s.style.cssText = `--c:${LEATHER[(i * 5) % LEATHER.length]};--w:${84 + 16 * big}%;--h:${i < 4 ? 58 : 48}px;--x:${((i * 37) % 7) - 3}%`;
        return s;
      })),
      el('section', 'next', el('h2', '', 'Open it at a story'), el('ul', 'stories', ...from.picks.map(p => el('li', '', press('', () => show(p.book, p.chapter), p.title))))),
    ); // prettier-ignore
  }

  const node = n =>
    el(
      'li', '',
      el('div', '',
        from.person(n.id) ? press(`who${n.dead ? ' gone' : ''}`, () => card(n.id), n.text) : n.text,
        n.nick ? el('em', '', ` ${n.nick}`) : null,
        el('small', '', ` ${n.years.replace(/^-(\d+)/, '$1 before')}`, ...(n.wed ? [' with ', ...words([n.wed])] : []), n.more ? ` and ${n.more} more ${n.more === 1 ? 'child' : 'children'}` : '')),
      n.kids.length ? el('ul', '', ...n.kids.map(node)) : null,
    ); // prettier-ignore
  const block = b => {
    if (b.t === 'tree') return [el('ul', 'tree', ...b.roots.map(node))];
    if (b.t === 'list') return [el('ul', '', ...b.items.map(x => el('li', '', ...words(x.say), ...(x.truth ? asks(x.truth) : []))))];
    return [b.head ? el('h3', '', b.head) : null, el('p', '', ...words(b.say)), b.by ? el('p', 'by', ...words(b.by)) : null, ...(b.truth ? asks(b.truth) : [])]; // prettier-ignore
  };

  function book(id, n) {
    const b = from.shelf.find(x => x.id === id),
      { chapters } = from.open(id),
      c = chapters[n ?? 0],
      go = (i, text) => press('', () => show(id, i), text);
    root.classList.toggle('reading', n !== null);
    return el(
      'div', 'open',
      el('div', 'bar', press('', () => show(), 'All the books'), n !== null ? press('list', () => show(id), b.title) : null),
      el('div', 'inside',
        el('nav', 'marks', el('h1', '', b.title), el('p', '', b.sub), el('ol', '', ...chapters.map((x, i) => {
          const m = go(i, x.title);
          if (i === (n ?? -1)) m.setAttribute('aria-current', 'page');
          return el('li', '', m);
        }))),
        n !== null || wide() ? el('article', 'folio', el('h2', '', c.title), ...c.blocks.flatMap(block), el('div', 'turn', (n ?? 0) > 0 ? go((n ?? 0) - 1, `Back to ${chapters[(n ?? 0) - 1].title}`) : null, chapters[(n ?? 0) + 1] ? go((n ?? 0) + 1, `Next: ${chapters[(n ?? 0) + 1].title}`) : press('', () => show(), 'Close the book'))) : null),
    ); // prettier-ignore
  }
  const wide = () => root.clientWidth >= 900;

  function show(id = null, n = null) {
    if (id && !from.shelf.some(b => b.id === id)) id = null;
    if (id && n !== null && !from.open(id).chapters[n]) n = null;
    Object.assign(at, { book: id, chapter: n });
    back = null;
    root.replaceChildren(id ? book(id, n) : pile());
    (root.scrollTo ?? (() => {})).call(root, 0, 0);
    root.ownerDocument.defaultView.scrollTo(0, 0);
    (root.querySelector('[aria-current]') ?? root.querySelector('.marks li button, .spine'))?.focus({ preventScroll: true, focusVisible: false }); // prettier-ignore
    changed?.(id, n);
  }

  function card(id) {
    const c = from.person(id),
      veil = root.querySelector('.veil'),
      line = (word, l) => (l.length ? el('p', '', `${word} `, ...words(l.flatMap((x, i) => [i ? (i === l.length - 1 ? ' and ' : ', ') : '', x])), '.') : null),
      year = y => (y < 1 ? `${1 - y} years before the first house` : `in the year ${y}`); // prettier-ignore
    if (!veil) back = root.ownerDocument.activeElement;
    veil?.remove();
    const shut = press('shut', close, 'Back to the book'),
      box = el(
        'section', 'card',
        el('h2', '', c.name),
        c.nicks.length ? el('p', 'soft', `Called ${c.nicks.join(' and ')}`) : null,
        el('p', '', `Born ${year(c.born)}, `, c.dead === null ? `${c.age} years old now.` : `died ${year(c.dead)}, ${c.age ? `${c.age} years old` : 'not yet a year old'}.`),
        c.words.length ? el('p', '', `By nature ${c.words.join(', ')}.`) : null,
        line('Child of', c.parents),
        line('Married', c.wed),
        line('Children:', c.kids),
        ...c.posts.map(p => el('p', '', p.from === null ? `${p.what}.` : `${p.what[0].toUpperCase() + p.what.slice(1)} from the year ${p.from}${p.until === null ? ' until today' : p.until === p.from ? '' : ` to ${p.until}`}.`)),
        c.life.length ? el('dl', '', ...c.life.flatMap(e => [el('dt', '', String(e.year)), el('dd', '', ...words(e.say, id), ...(e.truth ? asks(e.truth, id) : []))])) : null,
        shut,
      ), // prettier-ignore
      v = el('div', 'veil', box);
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', c.name);
    v.onclick = e => e.target === v && close();
    root.append(v);
    shut.focus({ preventScroll: true, focusVisible: false });
    box.scrollTop = 0;
  }
  function close() {
    root.querySelector('.veil')?.remove();
    back?.focus({ preventScroll: true });
  }

  // Up and down from button to button, left and right to turn the page. True: it was for the book.
  function key(k) {
    const box = root.querySelector('.card') ?? root,
      all = [...box.querySelectorAll('button')].filter(b => b.offsetParent !== null),
      i = all.indexOf(root.ownerDocument.activeElement);
    if (k === 'Escape') {
      if (box !== root) return (close(), true);
      if (!at.book) return false;
      return (show(at.chapter !== null && !wide() ? at.book : null), true);
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      const b = all[Math.max(0, Math.min(all.length - 1, i + (k === 'ArrowDown' ? 1 : -1)))];
      b?.focus();
      b?.scrollIntoView({ block: 'nearest' });
      return !!b;
    }
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && at.book && box === root) {
      const to = (at.chapter ?? 0) + (k === 'ArrowRight' ? 1 : -1);
      if (from.open(at.book).chapters[to]) show(at.book, to);
      return true;
    }
    return false;
  }
  return { show, key, card, at };
}
