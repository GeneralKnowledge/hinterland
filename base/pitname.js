// What is said of those who box behind a fighting pit: rules only. Nobody is written down as good or bad. What they did before everybody is remembered for a while, by those who shout,
// by those who bet, and by those who sleep beside them; and it goes again, slowly, or is covered by what they do next. It holds for everybody there, and for whoever plays.
//   of(id)             { fair: -1 to 1, heart: whether they stay on their feet and come when they are called, sold: 0 to 1, how many think that they have gone down for coin }
//   loved(id, won)     -1 to 1: how the house takes it when they come in. says(id): 'cheat', 'sold', 'loved', 'heart', 'soft' or null, when there is nothing to say
//   after(b, e, W, L)  a bout is over (pit.js). whispers(id): somebody knows that they lay down. shook(id), refused(id): a hand, before others
//   dares              what is chalked up beside the slate: [{ by, to, day, yes }]. writes(to): whoever plays puts a name under their own, and hears whether they come, or null if it is
//                      not possible. answers(by, yes)
//   saw(id, n), seen(id)   whoever plays has looked on: 0 nothing, 1 one thing, up to 4 (pitcalls.js, sees)
//   gift, patron       somebody had coin on them and has won by it; somebody pays for their bread as long as they win
//   dawn(day)          it fades; who is sick of hearing their name; who no longer pays
// In back.s.name, plain data.
import { hash } from './random.js';

const { min, max, floor, round } = Math,
  clamp = (v, a = -1, b = 1) => max(a, min(b, v)),
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  NONE = { fair: 0, heart: 0, sold: 0 },
  FADES = 0.975; // of it is left the next day

export class Name {
  constructor(back) {
    this.back = back;
    this.s = back.s.name ??= { of: {}, dares: [], seen: {}, patron: null, gift: null };
  }
  get pit() {
    return this.back.pit;
  }
  of(id) {
    return this.s.of[id] ?? NONE;
  }
  #turns(id, what, by) {
    if (!id) return;
    const o = (this.s.of[id] ??= { ...NONE });
    o[what] = round(1000 * clamp(o[what] + by, what === 'sold' ? 0 : -1)) / 1000;
  }
  #won(id) {
    return (id === 'you' ? this.pit.s.you.won : this.pit.man(id)?.won) ?? 0;
  }
  loved(id) {
    const o = this.of(id);
    return clamp(0.6 * o.fair + 0.7 * o.heart + min(0.4, 0.05 * this.#won(id)) - 1.1 * o.sold);
  }
  says(id) {
    const o = this.of(id);
    return o.fair < -0.3 ? 'cheat' : o.sold > 0.3 ? 'sold' : this.loved(id) > 0.45 ? 'loved' : o.heart > 0.25 ? 'heart' : o.heart < -0.2 ? 'soft' : null; // prettier-ignore
  }

  // ---------------------------------------------------------------- what they do before everybody
  after(b, e, W, L) {
    if (b.run || b.with || b.kind === 'order') return;
    const { s } = this;
    if (e.how === 'did not come') this.#turns(L, 'heart', -0.3);
    else if (e.how === 'cheated') this.#turns(L, 'fair', -0.7);
    else {
      this.#turns(W, 'heart', 0.06);
      // whoever goes down late has been worth looking at
      this.#turns(L, 'heart', e.how === 'given up' ? -0.1 : e.round > 2 ? 0.1 : -0.02);
      for (const id of [W, L]) this.#turns(id, 'fair', 0.03);
    }
    for (const D of s.dares) if ([b.a, b.b].includes(D.by) && [b.a, b.b].includes(D.to)) D.done = true;
    s.dares = s.dares.filter(D => !D.done);
    if (W !== 'you' && L !== 'you') return;
    const P = s.patron;
    if (P) P.lost = W === 'you' ? 0 : P.lost + 1;
    // somebody had something on them, and goes home with more than they came with
    const side = [b.a, b.b].indexOf('you'),
      luck = W === 'you' && b.bets.filter(o => o[1] === side && (this.pit.person(o[0])?.coin ?? 0) > 9).sort((x, y) => y[2] - x[2])[0]; // prettier-ignore
    s.gift = luck ? { id: luck[0], day: this.pit.s.night?.day ?? floor(this.pit.day), n: 1 + min(3, floor(luck[2] / 3)) } : null; // prettier-ignore
  }
  whispers(id) {
    this.#turns(id, 'sold', 0.5);
  }
  shook(id) {
    this.#turns(id, 'fair', 0.06);
  }
  refused(id) {
    this.#turns(id, 'fair', -0.05);
  }

  // ---------------------------------------------------------------- who wants whom
  get dares() {
    return this.s.dares;
  }
  // Whether somebody comes when they are called: not if they are afraid of it and it is not expected of them; and somebody who likes them would rather not.
  #comes(id) {
    const { back, pit } = this,
      d = pit.dials(id);
    return 0.5 * d.bold + 0.4 * (d.skill - back.you.skill) + 0.3 * this.of(id).heart - 0.45 * max(0, back.likes(id, 'you')) + 0.25 * max(0, -back.likes(id, 'you')) > 0.02; // prettier-ignore
  }
  writes(to) {
    const { pit, s } = this,
      m = pit.man(to);
    if (!m || !pit.fit(m) || s.dares.some(D => [D.by, D.to].includes('you'))) return null;
    const yes = this.#comes(to);
    if (yes && !pit.asks('one', to)) return null;
    s.dares.push({ by: 'you', to, day: floor(pit.day), yes });
    this.#turns('you', 'heart', 0.05);
    if (!yes) this.#turns(to, 'heart', -0.15);
    return yes;
  }
  answers(by, yes) {
    const { pit, s } = this;
    if (yes && !pit.asks('one', by)) return false;
    s.dares.push({ by, to: 'you', day: floor(pit.day), yes });
    this.#turns('you', 'heart', yes ? 0.08 : -0.18);
    this.#turns(by, 'heart', 0.04);
    return true;
  }
  // Somebody who has enough of them, or wants what they have: a name one gets by beating it.
  get challenger() {
    const { back, pit, s } = this,
      day = floor(pit.day);
    if (pit.s.wants || s.dares.some(D => [D.by, D.to].includes('you'))) return null;
    return back.lives.find(id => id !== 'you' && pit.fit(pit.man(id)) && back.likes(id, 'you') < 0.3 && pit.dials(id).bold > 0.45 && hash(num(id), day, 3371) < 0.06 + 0.3 * max(0, -back.likes(id, 'you')) + 0.25 * max(0, this.loved('you') - this.loved(id))) ?? null; // prettier-ignore
  }

  // ---------------------------------------------------------------- looking on
  saw(id, n = 1) {
    if (id && id !== 'you') this.s.seen[id] = min(4, (this.s.seen[id] ?? 0) + n);
  }
  seen(id) {
    return floor(this.s.seen[id] ?? 0);
  }

  // ---------------------------------------------------------------- coin that comes of a name
  get gift() {
    const { gift: G } = this.s;
    return G && floor(this.pit.day) - G.day < 1 && !this.pit.person(G.id)?.gone ? G : null;
  }
  #gives(id, n) {
    const p = this.pit.person(id),
      k = min(n, floor(p?.coin ?? 0));
    if (k <= 0) return 0;
    p.coin -= k;
    this.back.purse.coin += k;
    return k;
  }
  takes() {
    const { gift: G } = this;
    this.s.gift = null;
    return G ? this.#gives(G.id, G.n) : 0;
  }
  // Somebody with a good coat, once people are glad to see them there.
  get offers() {
    const { pit, s, back } = this,
      day = floor(pit.day);
    if (s.patron || this.loved('you') < 0.3 || this.#won('you') < 3) return null;
    const q = [...back.s.takers.map(T => T.id), ...pit.s.regs.map(q => q.id)].find(id => !pit.man(id) && (pit.person(id)?.coin ?? 0) > 24 && hash(num(id), day, 3372) < 0.5); // prettier-ignore
    return q ?? null;
  }
  signs(id) {
    this.s.patron = { id, day: floor(this.pit.day), lost: 0, got: 0 };
  }

  // ---------------------------------------------------------------- the morning after
  dawn(day) {
    const { s, back, pit } = this,
      tells = (what, by, n) => back.s.news.push({ what, by, to: 'you', n });
    for (const id in s.of) {
      if (id !== 'you' && !pit.man(id)) {
        delete s.of[id];
        continue;
      }
      for (const k in s.of[id]) s.of[id][k] = round(1000 * FADES * s.of[id][k]) / 1000;
    }
    for (const id in s.seen) if (!pit.man(id)) delete s.seen[id];
    s.dares = s.dares.filter(D => day - D.day < (D.yes ? 2 : 5) && [D.by, D.to].every(id => id === 'you' || pit.man(id))); // prettier-ignore
    // two of them who have had enough of each other, and have said so where everybody can read it
    const l = back.lives.filter(id => id !== 'you' && pit.fit(pit.man(id)));
    for (const a of l) {
      const b = l.find(b => b !== a && back.likes(a, b) < -0.45 && hash(num(a), num(b) + day, 3373) < 0.25);
      if (b && pit.matches(a, b)) s.dares.push({ by: a, to: b, day, yes: true });
    }
    if (!pit.s.you.lives) return;
    // whoever came there to be shouted for hears somebody else's name through the wall
    const last = pit.calls?.s.last;
    if (last?.won && day - last.day === 1)
      for (const id of back.lives)
        if (id !== 'you' && /glory/.test(pit.man(id)?.why) && this.loved(id) < this.loved('you') && back.likes(id, 'you') < 0.5) back.turns(id, 'you', -0.06); // prettier-ignore
    const P = s.patron;
    if (!P) return;
    if (P.lost > 1 || this.of('you').fair < -0.3 || !pit.person(P.id) || !this.#gives(P.id, 1)) {
      tells('leaves', P.id, P.got);
      s.patron = null;
    } else P.got++;
  }
}
