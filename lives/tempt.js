// Temptation. Food stands unwatched and somebody hungry comes by; a key lies in the lane, and whoever picks it up knows that it opens something.
// What they do follows from their need, from what they are like, and from what they feel for whoever it belongs to. Every theft goes the same way
// (L.takes in days.js): who saw it knows, the others guess, and what comes of it is the neighbours' business.
// Only where rest.tempt is set (begin): the sixty of lives/ were measured without it.
const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1),
  part = v => Math.round(v * 100) / 100,
  FOOD = ['bread', 'cheese', 'meat', 'eggs', 'grain'];

export class Tempt {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  begin() {
    this.L.rest.tempt ??= { keys: [], n: 0 };
  }
  get on() {
    return !!this.L.rest?.tempt;
  }
  // The keys that somebody misses. by: who has it, if anybody.
  get keys() {
    return this.L.rest.tempt?.keys ?? [];
  }
  #chance() {
    return this.L.chance('tempt');
  }
  need(p) {
    const { L } = this,
      h = L.home(p);
    return cap(1 - L.lasts(h) / 4, 0, 1) * 0.8 + Math.min(0.4, 0.1 * (L.rest.hungry[h] ?? 0));
  }

  step() {
    const { L, b } = this;
    if (!this.on) return;
    for (const place of [L.at.town, L.at.village]) {
      const homes = L.rest.homes.filter(h => b.is(h) && b.place(h) === place && b.members(h).length);
      if (homes.length < 3) continue;
      if (this.#chance() < 0.07) this.#unwatched(homes);
      if (this.#chance() < 0.012) this.#loses(homes);
    }
    for (const k of [...this.keys]) this.#key(k);
  }
  // Who comes by, of those who don't live there.
  #passes(homes, h) {
    const { L, b } = this,
      l = homes.filter(x => x !== h).flatMap(x => b.members(x)).filter(p => L.age(p) >= 9 && L.age(p) < 75 && !b.get(p).ill).sort(id); // prettier-ignore
    return l[Math.floor(this.#chance() * l.length)];
  }

  // ---- food
  #unwatched(homes) {
    const { L, b } = this,
      full = homes.filter(h => L.lasts(h) > 8 && FOOD.some(k => L.has(h, k) >= 6)),
      h = full[Math.floor(this.#chance() * full.length)],
      p = h && this.#passes(homes, h);
    if (!p) return;
    const t = L.temper(p),
      owner = L.head(h),
      f = L.feel(p, owner),
      need = this.need(p),
      // some went without breakfast, and children think less about it
      pull = need + 0.3 * this.#chance() + 0.3 * t.greedy + (L.age(p) < 15 ? 0.12 : 0),
      hold = 0.35 + 0.35 * t.dutiful + 0.35 * Math.max(0, f) - 0.25 * Math.max(0, -f) + 0.25 * Math.min(1, L.burnt(p)); // prettier-ignore
    if (pull < hold) return;
    const what = FOOD.find(k => L.has(h, k) >= 6),
      e = L.takes(p, h, { what, n: 2 + Math.round(3 * cap(need, 0, 1)), why: need > 0.3 ? L.hungerOf(L.home(p)) : null, w: 2, seen: 0.35, more: { unwatched: true, because: { need: part(need), greed: t.greedy, duty: t.dutiful, tie: part(f) } } }); // prettier-ignore
    if (!e || this.#chance() > 0.3) return;
    // Somebody comes out of the door. Whoever is kind sees that they are hungry, and lets it be.
    L.hear(owner, e, { how: 'saw', sure: 1 });
    if (L.temper(owner).kind * 0.7 + need + 0.6 * L.feel(owner, p) < 0.85) return;
    const x = b.tell('forgave', { by: owner, to: p, place: b.place(h), why: [e], w: 1 });
    L.rest.settled[owner + ' ' + L.root(e)] = b.day;
    L.hear(owner, x);
    L.hear(p, x);
  }

  // ---- keys
  #loses(homes) {
    const { L, b } = this,
      l = homes.filter(h => L.has(h, 'coin') >= 50);
    if (this.keys.some(k => b.place(k.of) === b.place(homes[0])) || !l.length) return;
    const h = l[Math.floor(this.#chance() * l.length)],
      p = L.head(h),
      e = b.tell('lostkey', { by: p, to: h, place: b.place(h), w: 1 });
    for (const q of L.grown()) if (b.place(q) === b.place(h) && (L.home(q) === h || this.#chance() < 0.4)) L.hear(q, e); // prettier-ignore
    L.rest.tempt.keys.push({ id: ++L.rest.tempt.n, of: h, day: b.day, why: e, by: null, from: null });
  }
  #ends(k) {
    const { tempt } = this.L.rest;
    tempt.keys = tempt.keys.filter(x => x !== k);
  }
  #key(k) {
    const { L, b } = this;
    if (!b.is(k.of) || !b.members(k.of).length) return this.#ends(k);
    if (k.by === L.rest.you && k.by) return b.day - k.day > 40 ? this.#ends(k) : null; // the traveller has it, and may do as they like
    if (k.by && (!b.is(k.by) || !L.home(k.by) || L.home(k.by) === k.of)) return this.#ends(k);
    if (k.by) return b.day - k.from >= 2 && this.#chance() < 0.4 ? this.#opens(k) : null;
    if (b.day - k.day > 20) return this.#ends(k); // a new lock
    if (b.day - k.day < 2 || this.#chance() > 0.09) return;
    const homes = L.rest.homes.filter(h => b.is(h) && b.place(h) === b.place(k.of) && b.members(h).length),
      p = this.#passes(homes, k.of);
    if (!p) return;
    const t = L.temper(p),
      owner = L.head(k.of),
      f = L.feel(p, owner),
      need = this.need(p),
      poor = L.has(L.home(p), 'coin') < 25 ? 0.15 : 0,
      pull = 0.5 * t.greedy + 0.2 * t.bold + 0.5 * need + poor + 0.3 * this.#chance(),
      hold = 0.3 + 0.45 * t.dutiful + 0.5 * Math.max(0, f) - 0.3 * Math.max(0, -f) + 0.3 * Math.min(1, L.burnt(p)); // prettier-ignore
    if (L.age(p) < 14 || pull < hold) return this.returns(k, p);
    k.by = p;
    k.from = b.day;
    k.kept = b.tell('keptkey', { by: p, to: owner, place: b.place(k.of), why: [k.why], w: 1, more: { because: { greed: t.greedy, need: part(need), duty: t.dutiful, tie: part(f) } } }); // prettier-ignore
    L.hear(p, k.kept);
    L.sees(k.kept, [p, ...b.members(k.of)], 0.3);
  }
  // They look behind the door.
  #opens(k) {
    const { L, b } = this,
      owner = L.head(k.of),
      coin = L.has(k.of, 'coin');
    // Who had heard that the key was with them needs no long guessing.
    const knew = b.members(k.of).some(q => b.knows(q, k.kept));
    if (coin >= 10)
      L.takes(k.by, k.of, { what: 'coin', n: Math.min(60, Math.floor(coin * 0.3)), why: k.kept, w: 3, seen: 0.25, clue: knew, more: { key: true, because: b.get(k.kept).more.because } }); // prettier-ignore
    else L.shift(k.by, owner, -0.02);
    this.#ends(k);
  }
  // Brought back, by one of them or by the traveller. Says what they give for it.
  returns(k, p) {
    const { L, b } = this,
      owner = L.head(k.of),
      t = L.temper(owner),
      n = Math.min(L.has(k.of, 'coin'), Math.round(1 + 6 * t.kind * (1.2 - t.greedy))),
      e = b.tell('foundkey', { by: p, to: owner, place: b.place(k.of), n, why: [k.why], w: 1 });
    if (p !== L.rest.you) {
      if (n) b.take(k.of, L.home(p), 'coin', n);
      L.hear(p, e);
      L.trips.push({ who: p, to: k.of });
    } else if (n) L.leaves(k.of, 'coin', n);
    for (const q of b.members(k.of)) if (L.age(q) > 5) L.hear(q, e);
    this.#ends(k);
    return n;
  }
}
