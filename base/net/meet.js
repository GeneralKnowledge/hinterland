// Where a television and a game find each other, on the server: the television is given six numbers, the game says them, and from then on what the
// two say is passed across until they have a line of their own (screen.js, tv.html). No picture or sound comes through here, and nothing is kept.
//   host({ ..., doors: { [LINE]: new Meet({ game: 'Hinterland' }) } })
// Only the television's own numbers, or the long secret it gave a game that has shown on it before, lead to it. There is no way to ask for a game's
// picture: a game sends it to the television it named, and to nothing else.
import { randomInt } from 'crypto';
export const LINE = '/screens',
  LONGEST = 32768; // letters in one message: what a browser says about the picture it can send is long
const TRIES = 10, // wrong numbers from one address
  FORGET = 600; // seconds until they are forgotten
const secret = k => typeof k === 'string' && /^[\w-]{32,64}$/.test(k);

export class Meet {
  constructor({ game = '', most = 200, now = () => Date.now() / 1000, pick = () => randomInt(1e6) } = {}) {
    Object.assign(this, {
      longest: LONGEST,
      game,
      most,
      now,
      pick,
      n: 0,
      codes: new Map(),
      keys: new Map(),
      wrong: new Map(),
    });
  }
  full() {
    return this.n >= this.most * 2;
  }
  status() {
    return { screens: this.keys.size };
  }
  join(send, { from = '' } = {}) {
    const p = { send: m => send(JSON.stringify(m)), from, other: null, code: null, key: null };
    this.n++;
    let gone = false;
    return {
      hear: m => !gone && this.#hear(p, m),
      leave: () => {
        if (gone) return;
        gone = true;
        this.n--;
        this.#part(p);
        this.#hide(p);
      },
    };
  }
  #hear(p, m) {
    if (m.t === 'pass') return p.other?.send({ t: 'pass', d: m.d });
    if (m.t === 'screen' && !p.key && !p.other && secret(m.key)) {
      if (this.keys.size >= this.most) return p.send({ t: 'no', why: 'full' });
      const was = this.keys.get(m.key); // the same television again, whose old line has not been noticed to be dead
      if (was) {
        this.#hide(was);
        was.key = null;
      }
      p.key = m.key;
      this.#show(p);
    } else if (m.t === 'call' && !p.key && !p.other) {
      const q = m.key ? this.keys.get(m.key) : this.#ask(p, m.code);
      if (q === null) return p.send({ t: 'no', why: 'often' });
      if (!q) return p.send({ t: 'no', why: m.key ? 'away' : 'wrong' });
      this.#hide(q);
      p.other = q;
      q.other = p;
      q.send({ t: 'met' });
      p.send({ t: 'met' });
    }
  }
  // Whose numbers these are; null for somebody who has guessed too often.
  #ask(p, code) {
    const t = this.now(),
      w = this.wrong.get(p.from);
    if (w && t - w.t < FORGET && w.n >= TRIES) return null;
    const q = this.codes.get(code);
    if (q) return q;
    if (this.wrong.size > 5000) for (const [k, o] of this.wrong) if (t - o.t >= FORGET) this.wrong.delete(k);
    if (w && t - w.t < FORGET) w.n++;
    else this.wrong.set(p.from, { n: 1, t });
  }
  // Each set of numbers is good for one meeting.
  #show(q) {
    do q.code = String(this.pick()).padStart(6, '0');
    while (this.codes.has(q.code));
    this.codes.set(q.code, q);
    this.keys.set(q.key, q);
    q.send({ t: 'code', code: q.code, game: this.game });
  }
  #hide(q) {
    if (this.codes.get(q.code) === q) this.codes.delete(q.code);
    if (this.keys.get(q.key) === q) this.keys.delete(q.key);
  }
  #part(p) {
    const q = p.other;
    if (!q) return;
    p.other = q.other = null;
    q.send({ t: 'left' });
    if (q.key) this.#show(q);
  }
}
