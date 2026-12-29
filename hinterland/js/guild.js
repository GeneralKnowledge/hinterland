// The thieves of a city, as whoever is playing gets to know them. Who they are, what they do and whether there are any at all is street/guild.js, which goes on
// without anybody looking. Here is only how one of them comes up to somebody who has taken things and was not caught, what is said, and what one can do about it.
// Nothing they ask for is made up for the asking: somebody really is to be judged, somebody really is blamed, and the book is the one the street is in.
import { Leaf } from 'base/leaf.js';
import { dress } from './wares.js';
import { PENCE } from './street/rules.js';

const { hypot, floor, min } = Math,
  SUIT = 180, // coins
  TRUST = 3, // pieces of work, before they speak of it
  CLOSE = 2.7,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  coins = n => `${n} ${n === 1 ? 'coin' : 'coins'}`,
  many = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`;

export class Company {
  constructor(g) {
    this.g = g;
    this.wait = 0;
    this.lines = [];
    this.leaf = new Leaf({ title: () => this.title, lines: () => this.lines, onShut: () => g.shell.play() });
  }
  get T() {
    return this.g.thieving;
  }
  // The purse one of them has taken: { city, by, n, day }. It is theirs until it is asked for.
  get purse() {
    return this.T.kept.purse ?? null;
  }
  set purse(v) {
    this.T.kept.purse = v;
  }
  #page(title, ...lines) {
    this.title = title;
    this.lines = lines.flat().filter(Boolean);
    if (this.g.shell.sheet === this.leaf) this.leaf.start();
    else this.g.shell.aside(this.leaf);
  }
  get #away() {
    return () => this.g.shell.play();
  }
  // Those of the street who can be spoken to: [{ id, p, o, d }], the nearest first.
  #about(c, far = CLOSE) {
    const { street, walk } = c.street,
      { st } = this.g;
    return walk
      .filter(
        e => e.m && !e.o.hid && Math.abs(e.o.y - st.y) < 2 && D(e.o, st) < far && !c.street.sleeps(e.m.id),
      ) // prettier-ignore
      .map(e => ({ id: e.m.id, p: street.s.people[e.m.id], o: e.o, d: D(e.o, st) }))
      .filter(e => e.p)
      .sort((a, b) => a.d - b.d);
  }

  // ------------------------------------------------------------------ one of them has been watching
  update(dt, playing) {
    if (!playing || (this.wait -= dt) > 0) return;
    this.wait = 0.4;
    const { g } = this,
      { st } = g,
      day = floor(g.date());
    if (this.purse && day - this.purse.day > 1) {
      // nobody asked for it: then it is in the box, and they try somebody quicker for a while
      const G = g.cities.find(c => c.name === this.purse.city)?.street?.street?.guild;
      G?.puts(this.purse.n);
      if (G?.s && !G.you.in) Object.assign(G.you, { met: undefined, no: G.street.s.d - 36 });
      this.purse = null;
    }
    const c = this.T.city,
      G = c?.street.street.guild;
    if (!G?.notices() || g.shell.sheet || g.crowd.hunted || g.law.asked || g.indoors.inside || g.life.now?.kind === 'king') return; // prettier-ignore
    const e = this.#about(c, 2.4).find(e => G.has(e.id));
    if (!e) return;
    const n = min(6, st.bag.coin);
    st.bag.coin -= n;
    G.meets(e.id);
    this.purse = { city: c.name, by: e.id, n, day };
    this.T.told.set(e.o.id, this.T.clock);
    g.hint(n ? `Somebody brushes past you. “Pardon.” A moment later you are ${coins(n)} short.` : 'Somebody brushes past you, and stops. There is a hand in your pocket. There is nothing in it. “Oh dear,” says somebody.', 8); // prettier-ignore
  }

  // ------------------------------------------------------------------ what can be done
  hands(st) {
    const l = [],
      { g, T } = this,
      c = T.city;
    if (!c || g.crowd.hunted || g.life.now?.kind === 'king') return l;
    const { street } = c.street,
      G = street.guild,
      { you } = G,
      add = (d, label, act) => l.push({ d, label, act, stay: true });
    for (const { id, p, d } of this.#about(c)) {
      if (this.purse?.city === c.name && this.purse.by === id && !you.in)
        add(0.1, `Take hold of ${p.name}’s sleeve`, () => this.#asks(c, id)); // prettier-ignore
      else if (you.in && G.s.head === id) add(d * 0.25, `A quiet word with ${p.name}`, () => this.#head(c));
      this.#cases(c, id, p, d, add);
      const book = T.kept.hot.find(o => o.book === street.of(p).id && o.city === c.name);
      if (book && street.head(street.of(p)).id === id) add(d * 0.3, `Give ${p.name} the book back`, () => this.#returns(c, p, book)); // prettier-ignore
    }
    this.#room(c, add);
    // a guard, and something to tell
    if (you.met !== undefined && you.told === undefined && G.on && !g.law.asked) {
      const o = c.people.list.find(o => o.p.job === 'guard' && !o.dead && !o.fray && D(o, st) < 2.4 && Math.abs(o.y - st.y) < 2); // prettier-ignore
      if (o) add(1.5, 'Tell the guard about the thieves', () => this.#tells(c, o));
    }
    return l;
  }
  // Somebody has been to the judge, and might be talked out of it.
  #cases(c, id, p, d, add) {
    const { g } = this,
      { street } = c.street,
      G = street.guild,
      { cases } = street.thefts,
      { st } = g;
    for (const k of cases.s.open) {
      if (k.brought === undefined || G.local(k.to) !== id) continue;
      const mine = k.thinks === 'you',
        ours = !mine && G.you.in && G.has(G.local(k.thinks));
      if (!mine && !ours) continue;
      const n = Math.ceil(G.price(k) / PENCE),
        who = mine ? 'you' : street.s.people[G.local(k.thinks)]?.name;
      if (st.bag.coin < n) {
        add(d * 0.3, `${p.name} would want ${coins(n)}`, () => g.hint(`“${n}, and I was mistaken about ${who}. Less, and I was not.”`, 5)); // prettier-ignore
        continue;
      }
      add(d * 0.3, `Give ${p.name} ${coins(n)} to let it rest`, () => {
        st.bag.coin -= n;
        G.quiets(k.id, n);
        if (mine) g.law.dropped(c.side, k.id);
        g.law.asked = null;
        g.hint(`${p.name} counts it twice. “It was dark. It could have been anybody.”`, 6);
      });
      return;
    }
  }
  // In a room from which something was taken for which somebody else is blamed.
  #room(c, add) {
    const { g } = this,
      { now, inside } = g.indoors,
      [name, i] = (inside && now?.h.id.split(':')) || [],
      { street } = c.street,
      G = street.guild,
      h = name === c.name ? c.street.owner(+i)?.house : null,
      { job } = G.you,
      k = h && street.thefts.cases.s.open.find(k => (k.by === 'you' || (job?.c === k.id && job.kind === 'back')) && k.thinks !== 'you' && h.folk.includes(G.local(k.to))); // prettier-ignore
    if (!k) return;
    const n = Math.max(1, Math.ceil(k.worth)),
      who = k.thinks && k.thinks !== k.by && street.s.people[G.local(k.thinks)]?.name;
    if (g.st.bag.coin < n) return;
    add(0.9, `Put ${coins(n)} back`, () => {
      g.st.bag.coin -= n;
      G.quiets(k.id, n);
      g.hint(`Behind the jug, where one might have overlooked it. ${who ? `${who} will never know why everybody is so friendly tomorrow.` : 'Tomorrow somebody will apologise to the cat.'}`, 7); // prettier-ignore
    });
  }
  #returns(c, p, book) {
    const { g } = this,
      { street } = c.street,
      h = street.of(p),
      n = min(3, floor(h.coin / PENCE));
    this.T.drops(book);
    h.coin -= n * PENCE;
    g.st.bag.coin += n;
    h.likes.you = min(1, (h.likes.you ?? 0) + 0.6);
    for (const k of street.thefts.cases.s.open.filter(
      k => k.what === 'a book' && k.by === 'you' && k.to === street.mind(p.id),
    )) {
      // prettier-ignore
      street.thefts.cases.rests(k.id, street.date);
      g.law.dropped(c.side, k.id);
    }
    g.hint(`${p.name} leafs to the last page before saying anything. “It was in the street, was it. Of course it was. Here.”${n ? ` ${coins(n)}.` : ''}`, 7); // prettier-ignore
  }

  // ------------------------------------------------------------------ what is said
  #asks(c, id) {
    const { g } = this,
      { street } = c.street,
      G = street.guild,
      { name } = street.s.people[id],
      { n } = this.purse,
      back = () => {
        g.st.bag.coin += n;
        this.purse = null;
      },
      no = () => {
        back();
        G.answers(false);
        g.shell.play();
        g.hint(`“Then we have never met,” says ${name}. “Mind your purse. There are people about.”`, 6);
      };
    if (!G.on) {
      back();
      return g.hint(`“Yours? It was on the ground,” says ${name}, and gives it back.`, 5);
    }
    this.#page(
      name,
      { text: `“There it is.” ${n ? `${name} puts ${n === 1 ? 'the coin' : `all ${n}`} back into your hand, one after the other.` : `${name} takes the hand back and looks at it.`} “You took ${G.did.you?.[0] > 1 ? 'something, and then you took something again' : 'something'} on this street, and nobody came for you. We noticed. It is our street, you see. In a manner of speaking.”` }, // prettier-ignore
      { text: `“There are ${G.s.folk.length} of us. We take from those who will not go hungry for it. There is a box, and whoever needs bread more than you do gets some of it, and does not know from whom. Nobody is hurt. Nobody talks.”`, small: 'If the watch asks, you are the cousin from the country.' }, // prettier-ignore
      { act: ['“What would I have to do?”', () => {
        back();
        G.answers(true);
        this.#page(name, { text: `“For now? Not get caught.” ${id === G.s.head ? 'A look up and down the street.' : `“The one you want is ${G.head.name}. ${this.#where(c, G.head)} Say it quietly.”`}`, small: 'What you take from those who can spare it, they will buy. What is asked of you, you can leave.' }, id === G.s.head && { act: ['“Is there anything now?”', () => this.#head(c)] }, { act: ['Walk on', this.#away] }); // prettier-ignore
      }] }, // prettier-ignore
      { act: ['“I work alone.”', no] },
      { act: ['Take your purse and say nothing', no] },
    );
  }
  #where(c, p) {
    const { street, said } = c.street,
      h = street.of(p);
    return h.home === null ? 'By the gate, most nights, among those who have no door.' : `That is ${said.call(h) ?? 'somebody on this street'}. The door is no secret.`; // prettier-ignore
  }
  #name(c, id) {
    return c.street.street.s.people[id]?.name ?? 'somebody';
  }
  // What the work is, in the words of whoever asks for it.
  #says(c, j, given = null) {
    const who = this.#name(c, j.who),
      to = this.#name(c, j.to);
    const more = given === null ? '' : given >= j.n ? ` ${coins(given)} out of the box, for you to carry.` : given ? ` There were ${coins(given)} in the box. The rest would have to be yours.` : ' The box is empty. It would have to be your own coin.'; // prettier-ignore
    return {
      free: () => ({ text: `“They have ${who}. It goes before the judge as soon as the judge sits. ${to} says it was ${who}, and it was ${who}. But ${to} would say something else, for ${coins(j.n)}.”`, small: `Find ${to} and pay. If nobody does, the judge decides.${more}` }), // prettier-ignore
      back: () => ({ text: `“${to} thinks it was ${who}. It was not ${who}. ${who} has never so much as picked an apple. We do not let other people stand there for us.”`, small: `Put ${coins(j.n)} back in ${to}’s house, somewhere it might have been overlooked.${more}` }), // prettier-ignore
      book: () => ({ text: `“${to} keeps a book. ${many(j.n, 'family is', 'families are')} in it, and each of them owes a little more every week. I would like to see how well it burns.”`, small: `It is in ${to}’s house, wherever people keep what they do not want to lose.` }), // prettier-ignore
      mark: () => ({ text: `“${to} has had a very good year. ${to} tells everybody. I think somebody should listen.”`, small: `Take something from ${to}, or from ${to}’s house, and do not be seen.` }), // prettier-ignore
    }[j.kind]();
  }
  #head(c, said) {
    const { g, T } = this,
      { st } = g,
      { street } = c.street,
      G = street.guild,
      p = G.head;
    if (!p || !G.you.in) return g.shell.play();
    const l = [],
      again = f => () => this.#head(c, f()),
      hot = T.kept.hot.filter(o => o.city === c.name),
      book = hot.find(o => o.book),
      how = G.stands(),
      { job, trust = 0 } = G.you;
    if (said) l.push({ text: said });
    // what one was asked to do
    if (how === 'done') {
      const { n, first } = G.thanks();
      l.push({ text: `“I heard.” ${n ? `${p.name} gives you ${coins(n)}. “Your part.”` : `${p.name} shows you the box. There is a spider in it. “You are owed.”`}`, small: first ? 'Two people across the street, who never greeted you before, nod.' : '' }); // prettier-ignore
      st.bag.coin += n;
    } else if (how === 'gone') {
      const n = min(G.lets(), st.bag.coin);
      st.bag.coin -= n;
      G.puts(n);
      l.push({ text: `“That is over. It went as it went, without us.”${n ? ` You put the ${coins(n)} back into the box.` : ''}` }); // prettier-ignore
    } else if (job) l.push({ text: '“Well?”' }, this.#says(c, job));
    else if (!said) l.push({ text: trust ? '“Sit down. No, not there, that one is broken.”' : '“So you are the one. I thought you would be taller.”', small: `${many(G.s.folk.length, 'person belongs', 'people belong')} to it at the moment, and you.` }); // prettier-ignore
    if (book) l.push({ act: [`Burn ${book.what}`, again(() => {
      const n = G.burns(book.book);
      T.drops(book);
      return `It takes longer than one would think. ${n ? `${many(n, 'house', 'houses')} on this street ${n === 1 ? 'owes' : 'owe'} nothing any more, and will hear of it tomorrow, when somebody comes to collect and cannot say what.` : 'There was nobody left in it.'}`; // prettier-ignore
    })] }); // prettier-ignore
    for (const o of hot.filter(o => !o.book)) {
      const n = G.offers(o.worth);
      l.push(n > 0 ? { act: [`Sell ${o.what}, for ${coins(n)}`, again(() => {
        if (G.offers(o.worth) < n) return '“Not today. The box is empty.”';
        G.puts(-n);
        st.bag.coin += n;
        T.drops(o);
        return `${p.name} wraps it in a sock. “By next week it will be somewhere else, and have always been there.”`; // prettier-ignore
      })] } : { text: `“I would take ${o.what}, if there were anything in the box.”` }); // prettier-ignore
    }
    if (!G.you.job) {
      const w = how !== 'done' && G.work();
      if (w)
        l.push(this.#says(c, w), { act: ['“I will see to it.”', again(() => {
        const n = G.takes(w);
        st.bag.coin += n;
        return `“Good.”${n ? ` ${p.name} counts ${coins(n)} into your hand.` : ''}${n < (w.kind === 'free' || w.kind === 'back' ? w.n : 0) ? ' “That is all there is. The rest would have to come from you.”' : ''}`; // prettier-ignore
      })] }); // prettier-ignore
      else if (how !== 'done' && !said)
        l.push({ text: '“There is nothing just now. That is a good sign. Go and be seen somewhere.”' });
    }
    if (trust >= TRUST && !st.closet.tunic.includes('soft')) {
      l.push({ text: '“There is one more thing. We have it made for those who stay.” Dark leather, soft as a glove, with no buckle on it anywhere. “One treads a little quieter in it. A tenth, perhaps. It is absurdly dear.”', small: `${coins(SUIT)}. You have ${st.bag.coin}.` }); // prettier-ignore
      if (st.bag.coin >= SUIT) l.push({ act: [`Buy it, for ${coins(SUIT)}`, again(() => {
        st.bag.coin -= SUIT;
        // half of it to whoever sews it, if there is one on the street
        const h = street.houses.find(h => h.trade === 'cobbler');
        if (h) h.coin += (SUIT / 2) * PENCE;
        G.puts(h ? SUIT / 2 : SUIT);
        dress(st, 'tunic', 'soft');
        return `It fits. ${p.name} walks round you once. “I can still hear you,” says ${p.name}. “A little.”`;
      })] }); // prettier-ignore
    }
    l.push({ act: ['Walk on', this.#away] });
    this.#page(p.name, l);
  }
  // It cannot be taken back, so it is asked twice.
  #tells(c, o) {
    const { g } = this,
      { street } = c.street,
      G = street.guild,
      name = o.p.name ?? 'The guard';
    this.#page(
      name,
      { text: '“Yes? What is it?”', small: `You know that there are thieves on this street, and that ${G.head.name} has the say among them. Whoever you tell this to will not forget who said it, and neither will they.` }, // prettier-ignore
      { act: ['Say what you know', () => {
        const { heard, name: who } = G.told();
        this.purse = null;
        if (!heard) return this.#page(name, { text: `“${who}? No. No, I do not think so.” ${name} looks over your shoulder the whole time. “I would not repeat that, if I were you. I have already forgotten it. I am very good at that.”` }, { act: ['Walk on', this.#away] }); // prettier-ignore
        const { purses } = g.roads.trade,
          pays = min(6, floor(purses.of(c.name)));
        purses.take(c.name, pays);
              g.st.bag.coin += pays;
        this.#page(name, { text: `They lift a board in ${who}’s room, and there is a box under it. By noon the whole street has seen the box. ${pays ? `You are given ${coins(pays)}, out of the city’s purse, and asked to sign for it.` : 'You are thanked. There is no coin for it this year.'}`, small: `${who} will stand before the judge. The others look at nobody, and nobody looks at them.` }, { act: ['Walk on', this.#away] }); // prettier-ignore
      }] }, // prettier-ignore
      { act: ['“Nothing. Good evening.”', this.#away] },
    );
  }
}
