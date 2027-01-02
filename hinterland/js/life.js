// Whose life one is living. A kind of life (js/life/*.js) is a class: static id, title, about (for the page where one chooses), score(set) (how
// good a story a world holds for it) and begin(g) (what is kept of it, one plain object in st.life). Made from that object it has
//   kind, name, home { x, z }, side     who one is, for anybody who wants to know
//   start(), opening()                  where one begins, and what one knows by then
//   update(dt, how), hands(st), strike(), word    each frame; what is in reach; the big button, and what is on it, or nothing
//   says(p, n), notes(), marks(), loads()         what others say of it; the page about oneself; the map; what one carries
//   circle()                            who feels what about them, as lines for the page about people
//   light                               they carry no pack
//   end()                               somebody else's life begins
// All but the first line may be left out. Nobody in particular is a life too: then st.life is null and everything is as it always was.
import { Leaf } from 'base/leaf.js';
import { ARMS } from 'base/arms.js';
import { Fisher } from './life/fisher.js';
import { King } from './life/king.js';
import { Keeper } from './life/keeper.js';
import { Bandit } from './life/bandit.js';
import { Boxer } from './life/boxer.js';
import { Hunter } from './life/hunter.js';
import { Farmer } from './life/farmer.js';
import { Guard } from './life/guard.js';
import { Innkeeper } from './life/innkeeper.js';
import { Baker } from './life/baker.js';
import { Weaver } from './life/weaver.js';
import { Smith } from './life/smith.js';
import { Carpenter } from './life/carpenter.js';
import { Cobbler } from './life/cobbler.js';
import { Cooper } from './life/cooper.js';
import { Potter } from './life/potter.js';
import { Butcher } from './life/butcher.js';
import { Cook } from './life/cook.js';
import { Fletcher } from './life/fletcher.js';
import { Mason } from './life/mason.js';
import { Spinner } from './life/spinner.js';
import { Mercer } from './life/mercer.js';
import { Maker } from './life/maker.js';
import { Merchant } from './life/merchant.js';
import { Villager, best, free, called, about } from './life/villager.js';
import { seek, Ahead } from './life/seek.js';
import { First, ERA } from './life/first.js';
import { Village } from './village.js';
import { WORLDS, kept, fitting } from './worlds.js';
import { VERSION } from './game/state.js';

export const CRAFTS = [
    Baker,
    Weaver,
    Smith,
    Carpenter,
    Cobbler,
    Cooper,
    Potter,
    Butcher,
    Cook,
    Fletcher,
    Mason,
    Spinner,
    Mercer,
  ],
  KINDS = [Farmer, Hunter, Guard, Innkeeper, ...CRAFTS, Fisher, Merchant, Keeper, Bandit, Boxer, King], // each begins in the best of many worlds
  CRAFT = 'Somebody with a craft',
  ALL = [Villager, ...KINDS];
const TRIES = 4; // worlds that are looked at for somebody in the two villages: each means a year of theirs
// What is drawn on the big button, by what is in the hand (base/arms.js).
export const ICON = ARMS.map(
  a => ({ 'Long sword': 'sword', Claw: 'dagger' })[a.short] ?? a.short.toLowerCase(),
);
export class Life {
  constructor(g) {
    this.g = g;
    this.raw = null;
    this.one = null;
    this.lines = [];
    this.leaf = new Leaf({ title: () => this.title, lines: () => this.lines, onShut: () => this.shut() });
  }
  // The life there is now. A game that is taken up again, or set aside for a test, brings another object with it.
  get now() {
    const { life } = this.g.st;
    if (life !== this.raw) {
      this.one?.end?.();
      const K = life && ALL.find(k => k.id === life.kind);
      this.raw = life;
      this.one = K ? new K(this.g, life) : null;
    }
    return this.one;
  }
  // ---- choosing
  #page(title, lines, shut) {
    this.title = title;
    this.leaf.el.querySelector('.shut').hidden = !shut;
    this.shut = shut ?? (() => {});
    this.lines = lines;
    if (this.g.shell.sheet === this.leaf) this.leaf.start();
    else this.g.shell.aside(this.leaf);
  }
  // o: { nobody(): to begin as nobody in particular, back(): when it is shut again, done(): one is there }
  choose(o) {
    this.#look();
    this.#page(
      'Who will you be?',
      [
        { act: [Villager.title, () => this.people(o)], icon: 'nobody' },
        { text: '', small: Villager.about },
        ...KINDS.filter(K => !CRAFTS.includes(K)).flatMap(K => [
          { act: [K.title, () => this.begin(K, o)], icon: K.id },
          { text: '', small: K.about },
          ...(K === Innkeeper ? [{ act: [CRAFT, () => this.#crafts(CRAFTS, K => this.begin(K, o), () => this.choose(o))], icon: 'smith' }, { text: '', small: 'A bench, a shelf and a till in a city, and people who need what you make. There are thirteen of them, from baker to mercer.' }] : []),
        ]), // prettier-ignore
        { act: ['Nobody in particular', () => (this.#forget(), o.nobody())], quiet: true, icon: 'nobody' },
        { text: '', small: 'A cloak, an axe, and every road there is.' },
      ],
      () => (this.#forget(), o.back?.()),
    );
  }
  // Those who make something and sell it: too many for the first page.
  #crafts(l, begins, back) {
    this.#page(CRAFT, [
      ...l.flatMap(K => [{ act: [K.title, () => begins(K)], icon: K.id }, { text: '', small: K.about }]),
      { act: ['Somebody else', back], quiet: true, icon: 'nobody' },
    ]); // prettier-ignore
  }
  // Somebody waits, and is told so.
  moment(title, text) {
    this.#page(title, [{ text }]);
  }
  // Worlds are lived through as soon as somebody reads who they could be, so that they wait less when they have chosen.
  #look() {
    const { g } = this,
      { set, trade } = g.roads;
    this.#forget();
    this.ahead = new Ahead({
      set,
      date: g.era0 + 0.09,
      scores: Object.fromEntries(KINDS.map(K => [K.id, K.score(set, trade)])),
      seed: () => 1 + Math.random() * 1e6,
    });
  }
  #forget() {
    if (this.ahead) this.ahead.on = null;
    this.ahead = null;
  }
  // A first evening in the fighting pit, from the title: nobody is asked anything. o: { ready, done }
  pit(o) {
    return this.begin(Boxer, { long: 1, ...o }); // nearly any house will do, and nobody wants to wait for it
  }
  async begin(K, o = {}) {
    if (this.busy) return;
    this.busy = true;
    const { g } = this,
      wait = () => new Promise(r => setTimeout(r)),
      show = (text, small) => this.#page(K.title, [{ text, small }]);
    try {
      const { set, trade } = g.roads;
      show('Looking for a world where something is going on.');
      await wait();
      const had = o.seed ? null : await this.ahead?.for(K.id);
      this.ahead = null;
      const best = o.seed
        ? { seed: o.seed, seen: 1 }
        : await seek({
            set,
            date: g.era0 + 0.09,
            score: K.score(set, trade),
            seed: () => 1 + Math.random() * 1e6,
            wait,
            ...(o.long && { long: o.long }),
            ...had,
            on: n =>
              show(
                'Looking for a world where something is going on.',
                `${n} ${n === 1 ? 'world' : 'worlds'} lived through so far.`,
              ),
          });
      show('Found one.', `The best of ${best.seen}. A moment, while its people wake up.`);
      await new Promise(r => setTimeout(r, 60));
      await o.ready;
      g.afresh(best.seed);
      this.#is(K, o);
    } finally {
      this.busy = false;
    }
  }
  // Somebody of that kind, in the world as it stands.
  #is(K, o) {
    const { g } = this;
    g.st.life = K.begin(g);
    const { now } = this;
    if (!now)
      return this.#page(K.title, [{ text: 'There is no place for one in this world.' }, { act: ['Choose somebody else', () => this.choose(o)] }]); // prettier-ignore
    g.visit(now.start(), { unseen: true, all: 'near' });
    now.update?.(0, { day: g.date(), rain: 0, playing: false, rate: 1 });
    g.visit(now.start(), { again: true, all: 'near' }); // the house stands now, so its door can be found
    this.#page(now.name, [
      ...now.opening().map(text => ({ text })),
      { act: ['Begin', () => (o.done ? o.done() : g.shell.play())] },
    ]);
  }
  // ---- a world that has already lived for years (worlds.js): first which, then who one is in it. o as for choose(), and o.as: an id, to be there at once
  worlds(o = {}) {
    this.#forget();
    this.#page(
      'A world with a past',
      [
        {
          text: 'These have lived for years with nobody playing. Everything told of them happened there, and nobody wrote it.',
        },
        ...WORLDS.flatMap(w => [
          { act: [w.title, () => this.world(w.id, o)], icon: 'nobody' },
          { text: '', small: w.about },
        ]),
      ],
      () => o.back?.(),
    );
  }
  async world(id, o = {}) {
    if (this.busy) return;
    this.busy = true;
    const { g } = this,
      w = WORLDS.find(w => w.id === id);
    try {
      this.#page(w.title, [{ text: 'A moment, while its people wake up.' }]);
      const s = await kept(id);
      if (!fitting(s, VERSION)) throw new Error(`world ${id} is of form ${s.version}`);
      await o.ready;
      await new Promise(r => setTimeout(r, 60));
      g.recall(s);
      while (!g.village.lives(30)) await new Promise(r => setTimeout(r));
      this.#inhabit(w, o);
    } catch (e) {
      console.error(e);
      this.#page(w.title, [{ text: 'This world could not be opened here.' }, { act: ['Choose another', () => this.worlds(o)] }]); // prettier-ignore
    } finally {
      this.busy = false;
    }
  }
  #inhabit(w, o) {
    const { g } = this,
      back = () => this.#inhabit(w, o),
      can = KINDS.filter(K => !w.not?.includes(K.id) && (K.can?.(g) ?? true)),
      crafts = can.filter(K => CRAFTS.includes(K));
    this.#page(w.title, [
      ...w.tells.map(text => ({ text })),
      {
        act: ['Somebody of Birchholt or Ashcote', () => this.#cast(best(g.village.L), o, back)],
        icon: 'nobody',
      },
      ...can
        .filter(K => !CRAFTS.includes(K))
        .map(K => ({ act: [K.title, () => this.#is(K, o)], icon: K.id })),
      ...(crafts.length
        ? [{ act: [CRAFT, () => this.#crafts(crafts, K => this.#is(K, o), back)], icon: 'smith' }]
        : []),
      { act: ['Nobody in particular', () => this.#passes(w, o)], quiet: true, icon: 'nobody' },
      { text: '', small: 'A cloak, an axe, and every road there is.' },
    ]);
  }
  // Somebody who happens to come by, in sight of the place that is spoken of.
  #passes(w, o) {
    const { g } = this,
      n = g.roads.trade.node[w.at],
      q = g.foothold(n.x + n.r + 26, n.z + 12);
    g.visit({ ...q, yaw: Math.atan2(q.x - n.x, q.z - n.z), pitch: 0 }, { all: 'near' });
    o.done ? o.done() : g.shell.play();
  }
  // Somebody at once, and nothing to choose: whoever most is waiting for, on the morning of a feast (life/first.js). looks(): begin to search for them while the
  // title is still up, a little at a time.
  looks() {
    if (this.first) return;
    const st = { seed: 0, era: ERA, bag: {} },
      spare = (this.spare ??= new Village({ date: () => ERA + 0.09, st: {}, shell: {}, woods: { people: { list: [] } } }, { world: () => null, awake: () => false })); // prettier-ignore
    spare.g.st = st;
    this.first = new First({ village: spare, st });
  }
  async begins(o = {}) {
    if (this.busy) return;
    this.busy = true;
    this.#forget();
    const { g } = this;
    try {
      this.looks();
      const { first } = this,
        show = () => this.#page('One moment', [{ text: 'Two villages are living through the years before you come to them. Nobody has written what happens there. Just now:' }, ...first.news().map(t => ({ text: `${t[0].toUpperCase()}${t.slice(1)}.` }))]); // prettier-ignore
      show();
      const every = setInterval(show, 1100),
        { seed, kept, p } = o.as ?? (await first.done());
      clearInterval(every);
      first.stop();
      this.first = null;
      g.afresh(seed, undefined, ERA);
      g.village.load(kept); // as they stand: they have just lived through it
      while (!g.village.lives(30)) await new Promise(r => setTimeout(r));
      await this.#as(p, o, () => this.now.first());
    } finally {
      this.busy = false;
    }
  }
  // Somebody who already lives in Birchholt or Ashcote: a world where at least two of them have a good deal going on, and then whoever one likes.
  async people(o = {}) {
    if (this.busy) return;
    this.busy = true;
    this.#forget();
    const { g } = this,
      wait = () => new Promise(r => setTimeout(r)),
      lived = async seed => {
        g.afresh(seed);
        while (!g.village.lives(30)) await wait();
        return best(g.village.L);
      };
    try {
      let top = null;
      for (let k = 0; k < (o.seed ? 1 : TRIES); k++) {
        this.#page(Villager.title, [{ text: 'A year goes by in two villages.', small: k ? `Not much happened to anybody in the last one. This is the ${['second', 'third', 'fourth'][k - 1]}.` : 'Then you can see who lives there, and what has come of it.' }]); // prettier-ignore
        await wait();
        const seed = o.seed ?? 1 + Math.floor(Math.random() * 1e6),
          l = await lived(seed);
        if (!top || l.length >= top.l.length) top = { seed, l };
        if (l.length > 1) break;
      }
      if (g.st.seed !== top.seed) top.l = await lived(top.seed);
      this.#cast(top.l, o);
    } finally {
      this.busy = false;
    }
  }
  #cast(l, o, back) {
    const { L } = this.g.village,
      who = p => ({ act: [called(L, p), () => this.#as(p, o)] });
    this.#page(
      'Whose life?',
      [
        ...l.flatMap(({ p, l }) => [who(p), { text: about(L, p), small: l.slice(0, 3).map(x => x.text).join(' ') }]), // prettier-ignore
        { act: ['Anybody else who lives there', () => this.#page('Whose life?', free(L).flatMap(p => [who(p), { text: '', small: about(L, p) }]), back && (() => this.#cast(l, o, back)))], quiet: true }, // prettier-ignore
      ],
      back,
    );
  }
  async #as(p, o, then) {
    if (this.busy && !then) return;
    this.busy = true;
    const { g } = this;
    this.#page(called(g.village.L, p), [{ text: 'A moment, while the others get up.' }]);
    await o.ready;
    await new Promise(r => setTimeout(r, 60));
    g.st.life = Villager.begin(g, p);
    const { now } = this;
    g.visit(now.start(), { unseen: true, all: 'near' });
    // until the houses stand, and it is settled which of them is whose
    for (const end = Date.now() + 9000; g.village.door(now.h).rough && Date.now() < end;) {
      g.update(1 / 60);
      await new Promise(r => setTimeout(r));
    }
    g.visit(now.start(), { again: true, all: 'near' });
    this.busy = false;
    then?.();
    this.#page(now.name, [
      ...now.opening().map(text => ({ text })),
      { act: ['Begin', () => (o.done ? o.done() : g.shell.play())] },
    ]);
  }
  // Somebody takes up other work while the game goes on. s: what its kind of life has made of it, or null when it could not be.
  takes(s) {
    if (!s) return false;
    this.g.st.life = s;
    return !!this.now;
  }
  // Is there nothing that holds them, so that they could begin something?
  get free() {
    return !this.g.st.life || !!this.now?.landless;
  }
  // ---- what the rest of the game asks
  update(dt, how) {
    const { now, g } = this;
    now?.update?.(dt, how);
    const word = now?.word ?? g.angling.word;
    if (how.playing) g.shell.offer('strike', word ?? 'Strike', word ? 'hook' : ICON[g.st.sword]);
  }
  get aboard() {
    return this.now?.aboard ?? null;
  }
  row(dt, want) {
    this.now.water.row(dt, want);
  }
  // What one sits on, in the world, as base/seat.js has it.
  get chair() {
    return this.now?.chair ?? null;
  }
  // On a seat of one's own.
  get sits() {
    return !!this.aboard || !!this.now?.sits;
  }
  strike() {
    return !!this.now?.strike?.();
  }
  hands(st) {
    return [
      ...(this.now?.hands?.(st) ?? []),
      ...(this.free
        ? [...[Guard, Innkeeper].flatMap(K => K.joins(this.g, st)), ...Maker.joins(this.g, st, CRAFTS)]
        : []),
    ];
  }
  says(...of) {
    return this.now?.says?.(...of) ?? null;
  }
  notes() {
    return this.now?.notes?.() ?? [];
  }
  circle() {
    return this.now?.circle?.() ?? [];
  }
  marks() {
    return this.now?.marks?.() ?? [];
  }
  loads() {
    return this.now?.loads?.() ?? [];
  }
  // Is that gang one's own?
  pals(gang) {
    return !!this.now?.pals?.(gang);
  }
  lives(id, i) {
    return this.now?.lives?.(id, i);
  }
  boatAt(id) {
    return this.now?.boatAt?.(id);
  }
}
