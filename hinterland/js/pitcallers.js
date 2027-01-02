// Those who come up to whoever plays in the yard behind a fighting pit (base/pitcalls.js says who has a reason to, and what becomes of it): how they walk there, what they
// call out, what they say when they are heard out, and what one can answer. One at a time, and not while anything else is going on.
import { LACKS } from './pitwords.js';
import { behind } from './game/behind.js';

const { hypot, atan2 } = Math,
  QUIET = 26, // seconds between two of them, so that one can look about
  WAITS = 40, // and for so long they stand there, or come after
  NEAR = 1.0;
// What somebody is like in the ring, in the words of somebody who has stood there with them: and what is to be done about it. n: their name
export const SO = {
  hurt: n => `${n} is not right since the last one. You can see it when they turn. Hit there.`,
  kicks: n => `${n} kicks. Everybody steps back from a foot, and that is where it is made for. Step in.`,
  elbows: n => `${n} wants to be close, because of the elbows. Do not let them. Hit, and be gone.`,
  wild: n => `${n} swings as if there were a tree in the way. Wait until it has gone past you. Then there is nobody at home.`, // prettier-ignore
  left: n => `${n} leads with the right. Everything comes from the side where you are not looking.`,
  faint: n => `${n} does not like being hit. I know, nobody does. But with ${n} you can see it. Begin early.`,
  soft: n => `${n} cannot take much. It need not be a good one. It has to be there.`,
  slow: n => `${n} is slow. You will see it coming, if you look and do not hope.`,
  quick: n => `${n} is quicker than you. Do not chase. Let them come, and keep your hands up until they have.`, // prettier-ignore
  strong: n => `${n} hits like a door in the wind. On the arms, all of it, and never with your back to the rope.`, // prettier-ignore
  green: n => `${n} has hardly done this either. Whoever keeps some breath for the third round will have it.`,
  good: n => `${n} is good. I will not lie to you. Make it long. Nobody is good when they are tired.`,
};
// { hail: what they call out when they are there, says: [...], ways: [[an answer, () => what they say to that, or nothing]], off: what they say if nobody listens }
function words(c, { calls, name, bag, spars }) {
  const n = name(c.id),
    foe = c.foe && name(c.foe);
  return {
    shows: () => ({
      hail: '“Up. Come on. The others have done half a day already.”',
      says: [
        `${n} has kept you some bread, and looks you over while you eat it. “You are on tonight. They have written it down. Have you ever done it?”`,
        '“I thought so. Come on to the sand. It is not hard to hit somebody. It is hard to do it twice.”',
      ],
      ways: [
        ['Go on to the sand with them', () => (calls.had('shows'), spars(c.id, 'shows'))],
        ['You know how it is done', () => (calls.had('shows'), '“Good,” they say, and do not believe a word. “The sack is over there. So is the priest, if you want one.”')], // prettier-ignore
      ],
      off: '“Later, then. It will not get easier.”',
    }),
    again: () => ({
      hail: c.n > 6 ? '“Well?”' : c.n > 3 ? '“The sand is free. Come on.”' : '“The same again as yesterday?”',
      says: [
        { spars: `${n} has wound the rags round both hands already, and holds out two for you. ${c.n > 4 ? 'They have stopped asking whether you want to. They ask whether you are ready.' : '“Not hard. I want to try something.”'}`, hard: `“Nobody pays either of us tonight,” says ${n}. “So let us do it properly for once. I will not be offended.”`, feet: `“${LACKS.feet}” ${n} says it kindly. “Nobody hits. Only the feet. Come.”`, drill: `“${c.lacks === c.what ? LACKS[c.what] : 'You are not as bad as you were.'}” ${n} has thought about it. “I will show you something. The same thing, until you hate it.”` }[c.how], // prettier-ignore
      ],
      ways: [
        ['Go with them', () => (calls.had('again'), spars(c.id, c.how, c.what))],
        ...(c.how === 'hard' ? [['“Not so hard.”', () => (calls.had('again'), spars(c.id, 'spars'))]] : []),
        ['“Not today.”', () => (calls.had('again'), calls.back.puts(c.id), c.n > 4 ? `${n} unwinds the rags again, slowly, so that you can see it.` : `“Then I shall hit the sack,” says ${n}. “It talks less.”`)], // prettier-ignore
      ],
      off: '“Tomorrow, then.”',
    }),
    turn: () => ({
      hail: { water: '“The butt is empty. It is your turn.”', sand: '“You have the broom today.”', ring: '“The ring. It is your turn, and it was not a tidy night.”', pot: '“You are at the pot today. Before noon, if you please.”' }[c.what], // prettier-ignore
      says: [
        `${n} says it as one says that it is raining. “Everybody does it. Nobody likes it. There is a coin in it for you, because you pay for your bread.”`,
      ],
      ways: [
        ['“I will.”', () => `“${{ water: 'The barrels are on the other side, by the bar. Do not run', sand: 'The broom is by the door', ring: 'The broom is by the door. Do it before it dries', pot: 'Stir it. If it smells of burning, it is' }[c.what]},” says ${n}.`], // prettier-ignore
        ['“Let somebody else do it.”', () => (calls.wont(c.what), `${n} looks at you for a moment, and then goes to tell whoever it will be.`)], // prettier-ignore
      ],
      off: '“You have heard me.”',
    }),
    did: () => ({
      hail: { water: '“I have carried your water.”', sand: '“I have swept your sand.”', ring: '“I have been in the ring for you this morning. With a broom.”', pot: '“I have stood at your pot.”' }[c.what], // prettier-ignore
      says: [`${n} does not say it loudly. It is only so that it has been said.`],
      ways: [
        ...(bag.coin >= 1 ? [['Give them the coin for it', () => (calls.owns(c.id, 'coin'), `${n} turns it over, and puts it away. “I would do it again,” they say. “Not every day.”`)]] : []), // prettier-ignore
        ['“I owe you one.”', () => (calls.owns(c.id, 'word'), '“Everybody here owes somebody,” they say.')],
        ['“Nobody asked you.”', () => (calls.owns(c.id), `“No,” says ${n}. “Nobody did.”`)],
      ],
      off: '“As you like.”',
    }),
    place: () => ({
      hail: '“You. That is my place.”',
      says: [
        `${n} stands so near that you can smell what there was to eat. It is not about the place. There are four others. Everybody has stopped talking, and nobody looks.`,
      ],
      ways: [
        ['Stay where you are', () => (calls.stays(c.id), `“I will remember that,” says ${n}, after a while. Somebody behind you breathes out.`)], // prettier-ignore
        ['Move over', () => (calls.moves(c.id), `${n} sits down, and takes up more room than they need. It was easily done. That is what is wrong with it.`)], // prettier-ignore
        ['“On the sand, then. Now.”', () => spars(c.id, 'meant')],
      ],
      off: `${n} spits, not quite at you.`,
    }),
    falls: () => ({
      hail: '“A word. Not so loud.”',
      says: [
        `${n} does not belong in here, and has a good coat on, and has paid somebody to look at the wall. “I have something on the other one tonight. Rather a lot. I do not like not knowing.”`,
        `“${c.n} coin. Half now. You go down, and stay there, and it looks as if it hurt. It will have. Nobody is ever going to ask you.”`,
      ],
      ways: [
        [`Take the ${c.n / 2} coin`, () => `It is counted into your hand: ${calls.falls(c, true)}. “You have never seen me,” says ${n}. “It is a pity. I have seen you.”`], // prettier-ignore
        ['“No.”', () => (calls.falls(c, false), `“No,” says ${n}, as if it were a word one had to look up. “Well. It was only a question. Mind the third round.”`)], // prettier-ignore
      ],
      off: '“Then I have not been here,” you hear. “You neither.”',
    }),
    knows: () => ({
      hail: `“It is ${foe} tonight, is it not? Listen.”`,
      says: c.of.length ? c.of.map(k => `“${SO[k](foe)}”`) : [`“I have stood there with ${foe}. There is nothing to say about it. I fell over.”`], // prettier-ignore
      ways: [
        ['“Why do you tell me?”', () => '“Because you will sleep over there tonight one way or the other, and I can hear you through the wall. Now lie down until they light the lamps, if you have nothing better to do.”'], // prettier-ignore
        ['Nod', () => ''],
      ],
      off: '“Or do not listen. They all do not listen.”',
    }),
    pays: () => ({
      hail: '“That was very well done.”',
      says: [`${n} has the rest of it ready in a closed hand. “I nearly believed it. Did it hurt? No, do not tell me.”`], // prettier-ignore
      ways: [['Hold out your hand', () => `${calls.pays()} coin. It weighs as much as any other.`]],
      off: '',
    }),
    back: () => ({
      hail: '“We had an understanding.”',
      says: [`${n} is quite calm. “You are still standing. I have lost more on that than you will ever see in one place. I want back what you had from me. Now.”`], // prettier-ignore
      ways: [
        ...(bag.coin >= c.n ? [[`Give back ${c.n} coin`, () => (calls.gives(true), '“I do not hold it against you,” says ' + n + '. “I shall just know it.”')]] : []), // prettier-ignore
        [bag.coin >= c.n ? '“What understanding?”' : '“I have not got it.”', () => (calls.gives(false), `“Ah,” says ${n}, and looks round at those who sleep here, one after the other, as one looks at tools. “Sleep well.”`)], // prettier-ignore
      ],
      off: '',
    }),
    after: () => ({
      hail: { hand: '“Hey. You.”', spits: '“Do not think that was it.”', laughs: '“Still in one piece?”' }[c.how], // prettier-ignore
      says: [
        {
          hand: `${n} can hardly see out of it. “I did not know that you had that in you,” they say. “Nor did you, I think.” A hand comes out. The knuckles are open.`, // prettier-ignore
          spits: `${n} says it quite quietly, because of the lip. “You were lucky. I know where you sleep. It is where I sleep.”`, // prettier-ignore
          laughs: `${n} lets down a mug in front of you, and it is full. “You kept getting up,” they say. “People paid for that. I was cursing you.”`, // prettier-ignore
        }[c.how],
      ],
      ways: [
        [c.how === 'laughs' ? 'Drink it' : 'Take the hand', () => (calls.hand(c.id, true), c.how === 'spits' ? 'There is no hand. You hold yours out anyway, and it stays there for some time. Then it is taken, for as long as one takes hold of a pot.' : '“Well then,” they say, and that seems to be all there is to it.')], // prettier-ignore
        ['Turn away', () => (calls.hand(c.id, false), 'You hear them stand there for a while.')],
      ],
      off: '',
    }),
  }[c.kind]();
}

export class Callers {
  constructor(yard) {
    this.yard = yard;
    this.now = null; // { c, w: their words, id, x, z: where they want to stand, here, t }
    this.rest = 1.5;
  }
  get house() {
    return this.yard.house;
  }
  // Somebody has come in who does not sleep there.
  get guest() {
    return this.now && !this.yard.back.lives.includes(this.now.id) ? this.now.id : null;
  }
  clear(rest = 4) {
    this.now = this.goes = null;
    this.rest = rest;
  }
  #free() {
    const { house } = this,
      { shell } = house.g;
    return shell.playing && !shell.sheet && !house.boxing && !house.mat && !house.toil && this.yard.z > 0.4;
  }
  update(dt) {
    const { house, yard } = this,
      { g, rules: P } = house;
    if (!P || !yard.lives || !(dt > 0)) return;
    if (this.goes && (this.goes.t -= dt) < 0) this.goes = null;
    if (this.saw && g.shell.playing && !g.shell.sheet) this.#sees();
    const { at } = g.vale.rooms.now,
      x = g.st.x - at.x,
      z = g.st.z - at.z,
      N = this.now;
    if (!N) {
      if (!this.#free() || (this.rest -= dt) > 0) return;
      this.rest = 2;
      const c = P.calls.next(house.hour);
      if (!c || (this.sent?.[c.kind] ?? -9) > g.date() - 0.05) return;
      const name = id => P.name(id).replace(/,.*$/, '').replace(/^./, a => a.toUpperCase()); // prettier-ignore
      this.now = { c, id: c.id, t: 0, x, z, w: words(c, { calls: P.calls, name, bag: g.st.bag, spars: (id, kind, what) => void this.#sand(id, kind, what) }) }; // prettier-ignore
      return;
    }
    if (!this.#free()) return;
    N.t += dt;
    // to an arm's length, from where they are
    const o = yard.is.get(N.id);
    if (!o) return;
    const d = hypot(o.x - x, o.z - z);
    if (!N.here || d > 1.9) {
      const k = NEAR / (d || 1);
      if (!(hypot((N.px ?? 99) - x, (N.pz ?? 99) - z) < 0.5)) Object.assign(N, { px: x, pz: z, x: x + (o.x - x) * k, z: z + (o.z - z) * k }); // prettier-ignore
      N.here = d < 1.5;
      if (N.here && !N.hailed) {
        N.hailed = true;
        g.hint(N.w.hail, 5);
      }
    }
    if (N.t > WAITS) {
      if (N.w.off) g.hint(N.w.off, 4);
      (this.sent ??= {})[N.c.kind] = g.date();
      if (!['shows', 'pays', 'back'].includes(N.c.kind)) P.calls.had(N.c.kind);
      this.#leaves();
    }
  }
  #leaves(rest = QUIET) {
    if (this.guest) this.goes = { id: this.guest, t: 14 };
    this.now = null;
    this.rest = rest;
  }
  // Where whoever is on their way to whoever plays, or away again, wants to be.
  wants(out) {
    const { yard, now: N, goes } = this;
    if (N) {
      const { g } = this.house,
        { at } = g.vale.rooms.now;
      if (!yard.is.has(N.id)) yard.is.set(N.id, { x: yard.plan.door[0], z: yard.plan.door[1] + 0.9, yaw: 0 });
      const o = yard.is.get(N.id);
      out.set(N.id, { x: N.x, z: N.z, yaw: atan2(o.x - (g.st.x - at.x), o.z - (g.st.z - at.z)), does: N.here ? 'says' : 'waits' }); // prettier-ignore
    }
    if (goes) {
      const [x, z] = yard.plan.door;
      const o = yard.is.get(goes.id);
      if (o && hypot(o.x - x, o.z - z) < 1.1) this.goes = null;
      else out.set(goes.id, { x, z: z + 0.8, yaw: 0, does: 'waits' });
    }
  }
  // What is offered to whoever plays: to hear them out.
  within(l) {
    const { now: N, house } = this;
    if (!N?.here) return;
    const n = house.rules.name(N.id).replace(/,.*$/, '').replace(/^./, a => a.toUpperCase()); // prettier-ignore
    l.push({ d: -1, label: `Listen to ${n}`, act: () => this.hears() });
  }
  hears() {
    const { now: N, house, yard } = this;
    if (!N) return;
    const { calls } = house.rules;
    if (!['shows', 'pays', 'back'].includes(N.c.kind)) calls.had(N.c.kind);
    const { g } = house,
      name = house.rules.name(N.id).replace(/,$/, ''),
      w = { ...N.w, ways: N.w.ways.map(([label, f]) => [label, () => (g.life.now?.told?.(`${name}: ${label}`), f())]) }; // prettier-ignore
    // one looks at whoever speaks, and they are beside the page and not behind it
    const o = yard.is.get(N.id),
      { at } = g.vale.rooms.now,
      { st } = g;
    this.faces(atan2(st.x - at.x - o.x, st.z - at.z - o.z));
    behind(g, yard).hears(name, w, () => this.#leaves());
  }
  // To look that way, out of one's own eyes, while there is a page beside it, or under it.
  faces(yaw) {
    const { g } = this.house,
      { st } = g,
      wide = innerWidth > innerHeight;
    this.saw ??= { first: !!st.first };
    g.view(true);
    Object.assign(st, { yaw: yaw - (wide ? 0.42 : 0), pitch: wide ? -0.05 : -0.34 });
    g.one.yaw = st.yaw;
    g.camera.snap?.();
  }
  // As they see the world otherwise.
  #sees() {
    const { saw } = this,
      { g } = this.house;
    this.saw = null;
    if (saw && saw.first !== !!g.st.first) g.view(saw.first);
  }
  // On to the sand with them, and what is said when it is over.
  #sand(id, kind, what) {
    const { house, yard } = this,
      { g, rules: P } = house,
      n = P.name(id).replace(/,.*$/, '');
    this.now = null;
    this.rest = QUIET * 0.7;
    g.shell.play();
    this.#sees();
    yard.onSand(id, kind, n, what);
  }
}
