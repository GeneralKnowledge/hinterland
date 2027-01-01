// Talking to somebody: a Leaf that leaves the world in sight (`low`). First what they say, then what one can do or answer at once, and last what else there is
// with them: each part of the page that has a { head } is only named there, and opens in place of the rest when it is chosen. So the page stays short.
//   new Parley({ title, lines, onShut })   as a Leaf. { head, asked: f }: f is called when that part is opened for the first time on this page.
//   { head, open: true }                   a part that is there from the beginning
//   feels(v)   how somebody feels about one, in words; a `mark` in the first line is said so, and not drawn as a bar
// The keys 1 to 9 choose an answer.
import { Leaf } from './leaf.js';

export const feels = v =>
  v > 0.6
    ? 'Glad to see you'
    : v > 0.2
      ? 'Likes you'
      : v > -0.15
        ? 'Has not made up their mind about you'
        : v > -0.45
          ? 'Is wary of you'
          : 'Cannot stand you';
// Takes a page apart: { says: what comes first, does: what can be done at once, more: [{ head, asked, lines }], everything else by its name }.
export function parted(all) {
  const parts = [{ lines: [] }];
  for (const l of all)
    if (l.head && !l.open) parts.push({ head: l.head, asked: l.asked, lines: [] });
    else parts.at(-1).lines.push(l);
  const [{ lines }, ...rest] = parts,
    n = lines.findIndex(l => l.text === undefined),
    says = n < 0 ? lines : lines.slice(0, n);
  return { says, does: lines.slice(says.length), more: rest.filter(p => p.lines.length) };
}
export class Parley extends Leaf {
  constructor(o) {
    super({ low: true, ...o, lines: () => this.#talk(o.lines()) });
    this.el.className += ' talk';
    this.whole = o.lines; // all of it, as it was given
    this.topic = null;
    this.heard = new Set();
    addEventListener('keydown', e => {
      const n = /^Digit([1-9])$/.exec(e.code)?.[1];
      if (!n || e.repeat || this.el.hidden || e.target.tagName === 'INPUT') return;
      this.el.querySelector(`button[data-n="${n}"]`)?.click();
    });
  }
  stop() {
    this.topic = null;
    this.heard.clear();
  }
  #asks(head, i) {
    this.topic = this.topic === head ? null : head;
    this.start();
    this.el.querySelectorAll('.chips button')[i]?.focus({ preventScroll: true });
  }
  #talk(all) {
    const { says, does, more } = parted(all),
      now = more.find(p => p.head === this.topic),
      l = [];
    if (!now) this.topic = null;
    const { mark, small, ...first } = says[0] ?? {},
      who = mark === undefined ? small : [small, feels(mark) + '.'].filter(Boolean).join(' ');
    if (now) {
      if (who) l.push({ text: '', small: who });
      l.push({ head: now.head });
      if (!this.heard.has(now.head)) {
        this.heard.add(now.head);
        now.asked?.();
      }
    } else if (says.length) l.push({ ...first, small: who, says: true }, ...says.slice(1));
    let n = 0;
    for (const x of now ? now.lines : does)
      l.push(x.act ? { ...x, n: ++n, act: [x.act[0], () => ((this.topic = null), x.act[1]())] } : x);
    if (more.length)
      l.push({ head: 'What else' }, { chips: more.map(({ head }, i) => [head, () => this.#asks(head, i)]), on: this.topic }); // prettier-ignore
    return l;
  }
}
