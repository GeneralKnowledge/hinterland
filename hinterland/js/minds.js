// What people make of the traveller, each for themselves, out of the one book of what happened to whom (base/memory.js): whoever was struck, and whoever
// stood there and saw it, keeps out of the way from then on and says so. The same for a city, a homestead or somebody who lives alone.
import { hash } from 'base/random.js';

const HURT = ['Do not. Please. I have not said anything to anybody.', 'It still hurts when it rains. Is that what you came to hear?', 'Not again. What do you want from me?'], // prettier-ignore
  SAW = ['I was standing right there. I saw what you did.', 'I have children at home. Let me go by.', 'I dream of it. Did you know that?']; // prettier-ignore

// Under which name somebody who lives alone is in that book. Those of the harbour have one there already (base/ports.js).
export const book = p => (!p.seat ? null : p.sea ? p.seat : 'alone:' + p.seat);
export class Minds {
  // people: a People (base/people.js), world: whose, mind(p): under which name somebody is in the book, lives(): the book
  constructor(people, world, mind, lives) {
    Object.assign(this, { people, world, mind, lives });
  }
  // The traveller has struck p. to: null where the two of them have it from somewhere else, and this is for those who saw.
  struck(p, hurt, dead, place, to = this.mind(p)) {
    const saw = this.people.list
      .filter(o => !o.dead && o.world === this.world && o.p !== p && o.d < 25)
      .sort((a, b) => a.d - b.d)
      .map(o => this.mind(o.p))
      .filter(id => id !== null);
    this.lives()?.struck({ by: 'you', to, name: p.name, saw, hurt: Math.min(1, hurt), dead, place });
  }
  // What somebody feels about the traveller, or undefined.
  ofYou(p) {
    const id = this.mind(p);
    return id === null
      ? undefined
      : this.lives()
          ?.marks(id)
          .find(m => m.about === 'you');
  }
  afraid(p) {
    const m = this.ofYou(p);
    return m && m.fear > 0.3 && m.fear > m.pull ? m : null;
  }
  // Those who are afraid do not wait until the traveller is near. Looked at now and then, and only for those who are near enough to matter.
  shy(dt, stays = () => false) {
    if ((this.wait = (this.wait ?? 0) - dt) > 0) return;
    this.wait = 0.7;
    for (const o of this.people.list) {
      if (o.dead || o.world !== this.world || o.d > 7 || stays(o.p) || this.people.fray.has(o.id)) continue;
      const m = this.afraid(o.p);
      if (m) this.people.rouse(o, 'flee', { end: 3 + 6 * m.fear });
    }
  }
  // The order in which anybody anywhere says things, the n-th time they are spoken to: what the traveller did to them or before their eyes; what they
  // know of whoever is played (js/life.js); and only then what they would tell anybody. life, own: () => a line, or nothing.
  talk(p, n, life, own) {
    const me = this.says(p, n);
    return (!(n % 2) && me) || life?.() || me || own();
  }
  // What they say to the traveller's face, or null when it is about something else.
  says(p, n) {
    if (!this.afraid(p)) return null;
    const l = this.lives()
      .own(this.mind(p))
      .some(m => m.by === 'you' && m.what)
      ? HURT
      : SAW;
    return l[Math.floor(hash(p.id, n, 949) * l.length)];
  }
}
