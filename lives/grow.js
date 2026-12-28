// Grows a world out of sight, so that the page stays awake. Asked for a number, it answers with a world in which there are sixty to be found.
import { Years } from '../history/years.js';
import { plain } from '../history/keep.js';
import { fromYears } from '../record/from-years.js';
import { Book } from '../record/book.js';
import { lay } from './ways.js';
import { choose } from './choose.js';

export function grow(seed, said = () => {}) {
  for (; ; seed++) {
    const y = new Years({ seed });
    while (y.y < 150) {
      y.step();
      if (y.y % 10 === 0) said({ seed, year: y.y });
    }
    const o = plain(y);
    const { land } = o;
    o.land = null; // too large to carry about; lay() keeps the little of it that is needed
    const world = lay(fromYears(o), { ...o, land });
    if (choose(new Book(world))) return { seed, world };
  }
}
if (typeof WorkerGlobalScope !== 'undefined')
  self.onmessage = ({ data }) => self.postMessage({ done: grow(data, x => self.postMessage(x)) });
