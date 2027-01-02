// Two armies that stand and look on while one from each side settles it for all of them (what leads to that: champions.js; how the two fight: brawl.js and leap.js).
// Nobody in the ranks strikes a blow. What they do is what people do who have their lives on somebody else: they make a noise at first, go quiet when it begins,
// shout at what goes well, and when one of the two is down it takes a moment until they have understood it. Then one side cheers, from the front backwards, and
// the other one turns round and goes home.
//   beholds(id, mood, since, off)     what one of them does now, as an entry of people's list takes it: mood: of MOODS; since: seconds it has lasted; off: metres from what it is about
//   new Lookers(opts)                  the whole of it, in place of a Battle (battle.js) for Battlefield to draw: nobody of it fights, so its update() is only this
//     P.ranks(side, who, { n, ranks, x, z, yaw, gear, wear })      they stand there; who(i) gives { id, p, world }
//     P.sends(i, { p, world, gear, wear, ... })                      champion i, 0 or 1, in the gap before their own; the second one has spears to throw, or not
//     P.update(dt)                    P.stage: 'waits', 'steps', 'fight', 'over', 'leaves';  P.age: seconds of it;  P.won: 0 or 1;  P.two: the champions, each with x, z, yaw, f
import { Battle } from './battle.js';
import { GEAR, WEAR } from './crowd.js';
import { hash } from './random.js';

const { sin, cos, hypot, min, max, PI } = Math,
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  BOARDS = WEAR.shield | WEAR.tall,
  loops = (name, id, t) => ({
    plays: { name, t: t * (0.9 + 0.2 * hash(id, 3, 2741)) + 3 * hash(id, 4, 2741) },
  });
// loud: before it, and while theirs steps out; hushed: it has begun; stirs: something has just gone well; still: nobody has understood it yet; cheers; lost
export const MOODS = ['waits', 'loud', 'hushed', 'stirs', 'still', 'cheers', 'lost'];
export function beholds(id, mood, since, off = 0, { board = false } = {}) {
  const h = n => hash(id, n, 2740),
    // it goes through them from the front to the back, and each has to hear it first
    t = since - 0.15 - off / 40 - 0.9 * h(1) ** 2;
  if (mood === 'loud' && t > 0) {
    const k = h(2);
    // not all of them at once, and nobody for ever
    if ((t * 0.07 + h(5)) % 1 < 0.55) return k < 0.45 && board ? loops('bangs', id, t) : k < 0.8 ? loops('shakesfist', id, t) : { act: 'jeers' }; // prettier-ignore
  }
  if (mood === 'stirs' && t > 0 && t < 1.2 + 1.6 * h(6) && h(7) < 0.55) return h(2) < 0.6 ? loops('shakesfist', id, t) : { act: 'cheers' }; // prettier-ignore
  if (mood === 'cheers' && t > 0.5) return h(2) < 0.3 && board ? loops('bangs', id, t) : h(2) < 0.55 ? { plays: { name: 'armraised', t: t % 5.4 } } : { act: 'cheers' }; // prettier-ignore
  if (mood === 'lost' && t > 0.6 && h(8) < 0.35) return { act: 'hushed' };
  return {};
}

export class Lookers extends Battle {
  constructor(o) {
    super(o);
    Object.assign(this, { stage: 'waits', at0: 0, now: 0, won: null, two: [], moods: ['loud', 'loud'], since: [0, 0], marches: [0, 0], rows: [], people: null }); // prettier-ignore
  }
  ranks(
    side,
    who,
    {
      n = 120,
      ranks = 4,
      x,
      z,
      yaw,
      arms = i => [GEAR.spear, i % 3 ? WEAR.shield : 0],
      gap = 3.2,
      apart = 0.95,
    },
  ) {
    const row = Math.ceil(n / ranks),
      c = cos(yaw),
      s = sin(yaw);
    this.rows[side] = { x, z, yaw };
    for (let i = 0; i < n; i++) {
      const w = who(i),
        h = k => hash(w.id, k, 2742) - 0.5,
        r = Math.floor(i / row),
        k = (i % row) - (row - 1) / 2,
        // a gap in the middle that whoever fights for them has come out of
        u = k * apart + Math.sign(k || 1) * (gap / 2) + 0.28 * h(1),
        v = r * 1.15 + 0.4 * h(2) + 0.012 * u * u,
        [gear, wear] = arms(i, r),
        m = this.add({
          ...w,
          side,
          gear,
          wear,
          x: x + c * u + s * v,
          z: z - s * u + c * v,
          yaw: yaw + 0.3 * h(3),
        });
      m.beholds = () => this.#does(m);
      m.stood = m.yaw;
    }
  }
  sends(i, { x, z, yaw, ...o }) {
    return (this.two[i] = { i, side: i, x, z, yaw, from: { x, z }, ...o });
  }
  get age() {
    return this.now - this.at0;
  }
  #to(stage) {
    this.stage = stage;
    this.at0 = this.now;
  }
  feels(side, mood) {
    if (this.moods[side] === mood && mood !== 'stirs') return;
    this.moods[side] = mood;
    this.since[side] = this.now;
  }
  #does(m) {
    if (m.v > 0.2) return {};
    const mid = this.fell ?? this.two[1 - m.side] ?? this.rows[m.side];
    return beholds(m.id, this.moods[m.side], this.now - this.since[m.side], hypot(m.x - mid.x, m.z - mid.z) - 15, { board: !!(m.wear & BOARDS) }); // prettier-ignore
  }
  // matches: gives the two to People's fighting, and what is then known of them (arena.js)
  starts() {
    if (this.stage !== 'waits' && this.stage !== 'steps') return;
    this.#to('fight');
    this.feels(0, 'hushed');
    this.feels(1, 'hushed');
    this.matches?.(this.two);
  }
  update(dt) {
    this.now += dt;
    this.t += dt;
    const { two, stage } = this;
    if (stage === 'waits' && this.age > (this.talk ?? 6)) this.#to('steps');
    if (stage === 'steps') {
      // theirs walks out to where they will wait, and shows what they have
      const q = two[1],
        to = q.to,
        d = hypot(to.x - q.x, to.z - q.z);
      q.v = d > 0.15 ? min(1.45, 0.4 + this.age) : 0;
      if (q.v)
        ((q.x += ((to.x - q.x) / d) * min(d, q.v * dt)), (q.z += ((to.z - q.z) / d) * min(d, q.v * dt)));
      else q.ready ??= this.now;
      if (q.ready && this.now - q.ready > (this.calls ?? 3.5)) this.starts();
    }
    if (stage === 'fight') {
      for (const q of two) if (q.f) Object.assign(q, { x: q.f.x, z: q.f.z, yaw: q.f.yaw });
      const down = two.find(q => q.p.dead || q.f?.mode === 'down');
      if (down) {
        this.won = 1 - down.i;
        this.fell = { x: down.x, z: down.z };
        this.#to('over');
        this.feels(0, 'still');
        this.feels(1, 'still');
      }
    }
    if (stage === 'over') {
      const w = two[this.won];
      if (w.f) Object.assign(w, { x: w.f.x, z: w.f.z, yaw: w.f.yaw });
      if (this.age > 3.9) this.feels(this.won, 'cheers'); // they have to see it fall first
      if (this.age > 4.6) this.feels(1 - this.won, 'lost');
      if (this.age > 9) ((this.leaves = 1 - this.won), this.#to('leaves'));
    }
    if (this.leaves !== undefined) this.#goes(this.leaves, dt);
    this.over = this.stage === 'leaves' && this.age > 30 ? this.won : null;
    for (const m of this.men) m.t += dt;
  }
  // One side turns round and goes home, those at the back first, for they are in the way of the others.
  #goes(side, dt) {
    const { yaw } = this.rows[side],
      away = yaw + PI;
    for (const m of this.men) {
      if (m.side !== side) continue;
      const back = (m.x - this.rows[side].x) * sin(yaw) + (m.z - this.rows[side].z) * cos(yaw),
        late = max(0, 5 - back) * 0.7 + 2.5 * m.hand,
        t = this.age - late;
      if (t < 0) continue;
      const k = wrap(away - m.yaw) * (1 - Math.exp(-dt * 2.2));
      m.yaw += k;
      m.v = min(1.1 + 0.25 * m.hand, max(0, t - 0.5) * 0.8);
      m.vx = -sin(m.yaw) * m.v;
      m.vz = -cos(m.yaw) * m.v;
      m.x += m.vx * dt;
      m.z += m.vz * dt;
    }
  }
}
