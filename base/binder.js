// Pages that belong together, with bookmarks along the top to go from one to the other:
//   const book = binder(shell, [{ name, icon, page }, ...]);   page: a Leaf, a Chart or anything else with an `el` that shell.aside() opens
//   book.open()      where it was open last;  book.open(page)
// The shoulders of a controller and the keys Q and E turn them too. `icon` is the name of a drawing, for a look that has some (vellum.js).
if (!document.getElementById('binder-style'))
  document.head.append(
    Object.assign(document.createElement('style'), {
      id: 'binder-style',
      textContent: `.marks{display:flex;gap:6px;z-index:2}.marks button{min-height:44px;padding:4px 12px;font-size:16px}#chart>.marks{position:absolute;left:14px;top:max(14px,env(safe-area-inset-top))}`,
    }),
  );
export function binder(shell, of) {
  let last = of[0].page;
  const open = (page = last) => shell.aside(page);
  for (const [n, { page }] of of.entries()) {
    const nav = document.createElement('nav'),
      { start } = page;
    nav.className = 'marks';
    for (const o of of) {
      const b = document.createElement('button');
      b.className = 'quiet';
      b.textContent = o.name;
      if (o.icon) b.dataset.icon = o.icon;
      if (o.page === page) b.setAttribute('aria-current', 'page');
      b.onclick = () => o.page !== page && open(o.page);
      nav.append(b);
    }
    page.el.prepend(nav);
    page.el.classList.add('bound');
    page.turn = way => open(of[(n + way + of.length) % of.length].page);
    page.start = (...a) => {
      last = page;
      return start.apply(page, a);
    };
  }
  addEventListener('keydown', e => {
    const way = { KeyQ: -1, KeyE: 1 }[e.code];
    if (way && !e.repeat && e.target.tagName !== 'INPUT' && of.some(o => o.page === shell.sheet))
      shell.sheet.turn(way);
  });
  return { open };
}
