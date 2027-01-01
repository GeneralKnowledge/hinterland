// What is said of the roads of a land, place by place (trade.js). Nobody knows how dangerous a road is: a place knows what happened to its own carts, what was found
// beside the road that leads past it, and what the carts that come in tell of other roads, which is always a little less than it was. So one town goes round by the
// mill for weeks, and the next drives straight into it because nobody from there has come by yet.
//   s.nodes[id].bad = { way: [how bad it is thought to be, 0 to 1.5, the id of the deed it is mostly put down to] }, less every day.
//   p.word: the same, as it goes along with a cart.
// Whoever drives goes by what is said at home, by how brave they are, and by how often they have come home (`trader.trips`). perils.js is the same for the people of one wood.
const { min, max, hypot, round } = Math,
  MOST = 1.5,
  LESS = 0.7; // of what somebody else tells, this much is believed
export const SURE = 0.02, // every journey a driver has come home from counts against what people say, up to
  USED = 0.5;

export class Roadword {
  constructor(trade) {
    this.trade = trade;
  }
  at(id) {
    return this.trade.s.nodes[id]?.bad ?? null;
  }
  // How bad they think it is there, and because of what.
  bad(id, way) {
    return this.at(id)?.[way]?.[0] ?? 0;
  }
  why(id, way) {
    return this.at(id)?.[way]?.[1];
  }
  // What a driver makes of a whole journey: what is said at home, less for who has driven for years.
  fears(id, legs, T) {
    const said = legs.reduce((v, [i]) => v + this.bad(id, i), 0);
    return { said, own: max(0, said - min(USED, SURE * (T?.trips ?? 0))) };
  }
  #learns(N, way, v, e) {
    const was = N.bad?.[way];
    if (was && was[0] >= v) return false;
    (N.bad ??= {})[way] = [round(min(MOST, v) * 1000) / 1000, e ?? was?.[1] ?? 0];
    return true;
  }
  // Something happened there. Whoever lives nearest finds what is left of it. Where somebody got away they take it home (p), and it is only known there when they are.
  happened(way, at, e, p) {
    const { s, set } = this.trade;
    let n = null,
      d = 1e9;
    for (const o of set.nodes) {
      const k = s.nodes[o.id].folk > 0 ? hypot(o.x - at.x, o.z - at.z) : 1e9;
      if (k < d) ((d = k), (n = o.id));
    }
    if (n) this.#learns(s.nodes[n], way, this.bad(n, way) + 0.35, e?.id);
    if (p) (p.word ??= {})[way] = [min(MOST, (p.word?.[way]?.[0] ?? 0) + 0.35), e?.id ?? 0];
    if (n) this.#changed(n);
  }
  sets(p) {
    const l = Object.entries(this.at(p.from) ?? {}).filter(([, v]) => v[0] > 0.2);
    if (l.length) p.word = { ...Object.fromEntries(l.map(([i, v]) => [i, [...v]])), ...p.word };
  }
  // A cart comes in somewhere. Its own people are believed as they stand there.
  arrives(p, id) {
    const N = this.trade.s.nodes[id];
    if (!N) return;
    let n = 0;
    for (const i in p.word ?? {}) n += this.#learns(N, i, p.word[i][0] * (id === p.from ? 1 : LESS), p.word[i][1]);
    for (const i in N.bad ?? {}) if (N.bad[i][0] > 0.2 && !(p.word?.[i]?.[0] >= N.bad[i][0] * LESS)) (p.word ??= {})[i] = [round(N.bad[i][0] * LESS * 1000) / 1000, N.bad[i][1]]; // prettier-ignore
    if (n) this.#changed(id);
  }
  // They go other ways from there now (trade.route).
  #changed(id) {
    const { known } = this.trade;
    for (const k of known.keys()) if (k.startsWith(id + '>')) known.delete(k);
  }
  dawn() {
    for (const N of Object.values(this.trade.s.nodes)) {
      if (!N.bad) continue;
      for (const i in N.bad) if ((N.bad[i][0] = round(N.bad[i][0] * 975) / 1000) < 0.1) delete N.bad[i];
      if (!Object.keys(N.bad).length) delete N.bad;
    }
  }
}
