// What whoever plays can do before the house with the red lantern (street/bawdy.js): be called to, talk, stand somebody a cup of wine, and go in. The door shuts
// behind them, and the next thing there is, is an hour later. Nobody who is played and is younger than ADULT is offered any of it, or so much as spoken to.
import { Leaf } from 'base/leaf.js';
import { ADULT, FEE } from './street/bawdy.js';
import { PENCE } from './street/rules.js';

const PRICE = Math.ceil((2 * FEE) / PENCE), // coin: what somebody from outside pays
  LONG = 0.045; // of a day

export class Lantern {
  constructor(g) {
    this.g = g;
    this.life = null; // the street (street/street.js) one is on
    this.id = null; // and whom one is talking to
    this.leaf = new Leaf({
      title: () => this.#who?.name ?? 'The red lantern',
      lines: () => this.#lines(),
      onShut: () => this.g.shell.play(),
    });
  }
  // Somebody from the villages may be played who is not that old yet; everybody else one can be is well past it.
  get grown() {
    const L = this.g.village?.L;
    return !L?.played || L.age(L.played) >= ADULT;
  }
  get #who() {
    return this.life?.street.s.people[this.id];
  }
  hands(life, st) {
    const { bawdy } = life.street;
    if (!bawdy.open || !this.grown) return [];
    return life.walk
      .filter(({ m, o }) => m && !o.hid && !o.go && o.more?.calls && bawdy.works(m.id))
      .map(({ m, o }) => ({ d: Math.hypot(o.x - st.x, o.z - st.z), m }))
      .filter(e => e.d < 2.6)
      .map(({ d, m }) => ({ d: d * 0.8, label: `Talk to ${m.p.name}, under the red lantern`, act: () => this.#talks(life, m.id) })); // prettier-ignore
  }
  #talks(life, id) {
    Object.assign(this, { life, id, n: 0, wine: 0 });
    this.line = ['Cold out here. It is not cold in there.', 'You have walked a long way. One sees it by the boots.', 'Do not stand in the gutter. Nobody stands in the gutter who has a choice.', 'Yes, you. There is nobody behind you.'][(id + life.street.s.d) % 4]; // prettier-ignore
    this.g.shell.aside(this.leaf);
  }
  #lines() {
    const { life, id, g } = this,
      { bawdy } = life.street,
      { bag } = g.st,
      p = this.#who,
      again = f => () => (f(), this.leaf.start());
    if (!p || !bawdy.open || !bawdy.works(id) || !this.grown) return [{ text: 'The door is shut.' }];
    const cold = (life.street.of(p).likes.you ?? 0) < -0.25,
      l = [{ text: `“${this.line}”` }, { text: `You have ${bag.coin} in coin.` }];
    l.push({ act: ['Talk', again(() => (this.line = bawdy.calls(p, this.n++)))] });
    if (bag.coin >= 1 && this.wine < 3)
      l.push({ act: ['Two cups of wine, 1 coin', again(() => {
        bag.coin -= 1;
        bawdy.wine(PENCE);
        this.line = ['To your boots.', 'This is the good one. There is another one, for people who shout.', 'One more and I will tell you who taught me to lace this. No, I will not.'][this.wine++]; // prettier-ignore
      })] }); // prettier-ignore
    if (cold) l.push({ text: `${p.name} looks past you. It is no, and it will be no tomorrow.` });
    else if (bag.coin >= PRICE) l.push({ act: [`Go in with ${p.name}, ${PRICE} coin`, () => this.#in(p)] });
    else l.push({ text: `It is ${PRICE} coin to go in. They can see that you have not got it.` });
    // whoever walks with the traveller: nobody who is not grown is ever spoken of here
    for (const m of g.along.here(life.city)) {
      const n = g.along.brought.grown(m) ? bawdy.pays(g.along.brought.age(m)) : 0;
      if (n > 3) l.push({ act: [`Say that ${m.n} is for the house, ${n} coin`, () => this.#sells(m, n)], quiet: true }); // prettier-ignore
    }
    l.push({ act: ['Good night', () => g.shell.play()], quiet: true });
    return l;
  }
  #sells(m, n) {
    const { g, life } = this,
      keeper = life.street.bawdy.keeper?.name;
    g.shell.play();
    if (!this.grown || !g.along.sells(life.city, m)) return g.hint('The door stays shut.');
    g.st.bag.coin += n;
    g.hint(`${keeper} counts out ${n} coin and takes ${m.n} in to show them the bed. It does not take long. ${m.n} comes out again, walks past you without a word, and sits down by the wall. “Nobody is kept here,” says ${keeper}. “You might have told me that they did not know.”`, 14); // prettier-ignore
  }
  #in(p) {
    const { g, life } = this,
      { st } = g;
    g.shell.play();
    if (!this.grown || !life.street.bawdy.takes(p.id, PRICE * PENCE)) return g.hint('The door stays shut.');
    st.bag.coin -= PRICE;
    g.shell.blink(() => {
      st.hp = Math.min(1, st.hp + 0.15);
      if (!g.friends) st.T += LONG;
      for (const o of g.folk()) o.advance();
      g.jumped();
      g.hint([`The door shuts. Later the candle has burned down a good way, and ${p.name} is asleep with most of the cover.`, `The door shuts. Somebody downstairs sings, badly. When you wake, ${p.name} is counting something in the dark, quite quietly.`, `The door shuts. You talked more than you had meant to. ${p.name} says that they all do.`][(p.id + life.street.s.d) % 3], 9); // prettier-ignore
    });
  }
}
