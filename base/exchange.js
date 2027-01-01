// A page where things change hands: theirs on one side and yours on the other, what one has to pay with always in sight. For a shop, a cart or a chest.
//   const page = new Exchange({ onShut, page: () => ({ title, say, small, purse: [words, n], halves: [theirs, yours], foot: [lines of a Leaf] }) })
//   half: { head, short: its name on a narrow screen, empty: what stands there if there is nothing, items: [item] }
//   item: { id, icon, name, n: how many, price, note: a word beside it, small: what it is good for, why: why not, acts: [[words, f], ...] }
// What costs something is opened first and then says what can be done with it, so that nothing is bought by a slip of the thumb. An item with `at: true` (out of
// a chest, into a chest) is moved at once by its first act, and has no more of them. page.say(words): what is said from now on.
// On a wide screen both halves are there, on a narrow one the first or the second.
import { Leaf } from './leaf.js';
const $ = (tag, o = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), o);
  e.append(...kids.filter(k => k !== null && k !== ''));
  return e;
};
const coin = n => {
  const b = $('b', { textContent: n });
  b.dataset.icon = 'coin';
  return b;
};
if (globalThis.document && !document.getElementById('exchange-style'))
  document.head.append(
    $('style', {
      id: 'exchange-style',
      textContent: `.purse{display:flex;justify-content:space-between;gap:12px;position:sticky;top:0;z-index:1;padding:8px 0;margin:0 0 6px}.sides{display:flex;gap:8px;margin:0 0 8px}.sides button{flex:1}.halves{display:grid;grid-template-columns:1fr;gap:0 44px;align-items:start}.half>h3{display:none}.half[data-off]{display:none}.ware{width:100%;display:flex;align-items:center;gap:10px;text-align:left}.ware b{font-weight:inherit;flex:1;min-width:0}.ware i{font-style:normal;opacity:.75}.offer-of{padding:0 0 10px 40px}@media(min-width:760px){.leaf.exchange{max-width:960px}.sides{display:none}.halves{grid-template-columns:1fr 1fr}.half[data-off]{display:block}.half>h3{display:block}}`,
    }),
  );
export class Exchange extends Leaf {
  constructor({ onShut, page }) {
    super({ title: () => this.now.title, onShut, lines: () => this.#lines() });
    this.page = page;
    this.el.className += ' exchange';
    this.side = 0;
    this.open = this.said = null;
  }
  say(words) {
    this.said = words;
  }
  start(still) {
    if (this.fresh !== false) ((this.side = 0), (this.open = this.said = null));
    this.fresh = false;
    this.now = this.page();
    super.start(still);
  }
  stop() {
    this.fresh = true; // whoever opens it the next time begins at the beginning
  }
  #lines() {
    const { say, small, purse, halves, foot = [] } = this.now,
      l = [];
    if (this.said ?? say) l.push({ text: this.said ?? say, small, says: true });
    const box = $('div', { className: 'halves' });
    halves.forEach((h, i) => {
      const e = $('section', { className: 'half' }, $('h3', { textContent: h.head }));
      if (i !== this.side) e.dataset.off = 1;
      for (const o of h.items) e.append(...this.#item(o, i));
      if (!h.items.length) e.append($('small', { textContent: h.empty ?? 'Nothing.' }));
      box.append(e);
    });
    if (purse) l.push({ el: $('p', { className: 'purse' }, $('span', { textContent: purse[0] }), coin(purse[1])) }); // prettier-ignore
    const sides = $('div', { className: 'sides' });
    halves.forEach((h, i) => {
      const b = $('button', { className: 'quiet', textContent: `${h.short ?? h.head} (${h.items.length})` });
      b.setAttribute('aria-pressed', i === this.side);
      b.onclick = this.again(() => ((this.side = i), (this.open = null)));
      sides.append(b);
    });
    l.push({ el: sides }, { el: box }, ...foot);
    return l;
  }
  #item(o, side) {
    const key = side + o.id,
      does = f => this.again(f),
      b = $(
        'button',
        { className: 'ware' + (o.why ? ' not' : '') },
        $('b', { textContent: o.name + (o.n === undefined ? '' : ` × ${o.n}`) }),
        o.note ? $('i', { textContent: o.note }) : '',
        o.price === undefined ? '' : $('span', { textContent: o.price }),
      );
    if (o.icon) b.dataset.icon = o.icon;
    if (o.at) {
      if (o.why) b.disabled = true;
      b.onclick = does(o.acts[0]?.[1] ?? (() => {}));
      return [b];
    }
    const open = this.open === key;
    b.setAttribute('aria-expanded', open);
    b.onclick = this.again(() => (this.open = open ? null : key));
    if (!open) return [b];
    const more = $('div', { className: 'offer-of' });
    if (o.small) more.append($('small', { textContent: o.small }));
    if (o.why) more.append($('p', { textContent: o.why }));
    else for (const [words, f] of o.acts) more.append($('button', { textContent: words, onclick: does(f) }));
    return [b, more];
  }
  // The shoulders of a controller, and Q and E: the other half, where only one is seen.
  turn() {
    this.again(() => (this.side = 1 - this.side))();
  }
}
