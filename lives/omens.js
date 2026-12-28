// What is going to happen. Anybody may say that they know, and set a time for it. Nothing here makes it happen: when the time is up, what is in the book
// is looked at, and whoever had heard it draws their own conclusions. How much they make of it follows from how often such a thing happens there
// anyway: to say that two people will quarrel within the season impresses nobody. Whoever helped it along had better not have been seen.
// It is for anything at all, so that a prophet need not live from the rain alone. Only after begin().
const YEAR = 96;
const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  part = v => Math.round(v * 100) / 100;

// says: as somebody would say it. kinds: the events that make it true. dark: people wonder about whoever knew of such a thing. awe: everybody sees it, and nobody could have helped it along (signs.js). not: it is that nothing comes.
export const OMENS = {
  rain: { says: 'it will rain', kinds: [] },
  dry: { says: 'no rain will fall', kinds: [], not: true },
  illness: { says: 'somebody here will fall ill', kinds: ['ill'], dark: true },
  death: { says: 'somebody here will die', kinds: ['died'], dark: true },
  birth: { says: 'a child will be born', kinds: ['born'] },
  beast: { says: 'an animal will be lost', kinds: ['fox', 'strayed', 'lostcow'], dark: true },
  quarrel: { says: 'two people here will fall out', kinds: ['quarrel'] },
  theft: { says: 'something will be stolen', kinds: ['theft'], dark: true },
  comer: { says: 'somebody will come along the road', kinds: ['arrived', 'camebegging'] },
  wedding: { says: 'two people here will marry', kinds: ['wed'] },
  leader: { says: 'another will speak for this place', kinds: ['leader'] },
  sun: { says: 'the sun will go dark', kinds: ['darksun'], dark: true, awe: true },
  moon: { says: 'the moon will turn red', kinds: ['redmoon'], dark: true, awe: true },
  plenty: { says: 'the next harvest will be good', harvest: 'good' },
  want: { says: 'the next harvest will be poor', harvest: 'poor', dark: true },
};
export const SPANS = [3, 9, 24];

export class Omens {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get s() {
    return this.L.rest.omens;
  }
  get on() {
    return !!this.L.rest?.omens;
  }
  begin() {
    // seer: 'p7 s1': how often p7 has been right about something nobody expected in front of the people of s1. dark: the same, about something bad.
    this.L.rest.omens ??= { list: [], seer: {}, dark: {}, seen: this.b.w.events.length };
  }
  chance(of = 'omens') {
    return this.L.chance(of);
  }
  seer(p, place) {
    return (this.on && this.s.seer[p + ' ' + place]) || 0;
  }
  dark(p, place) {
    return (this.on && this.s.dark[p + ' ' + place]) || 0;
  }
  open(p) {
    return this.on ? (this.s.list.find(o => o.by === p) ?? null) : null;
  }
  // How likely it is without anybody having said so, from 0 to 1: from what has happened there in the last two years.
  odds(what, days, place) {
    const { b, L } = this,
      { harvest, kinds, not } = OMENS[what],
      { sky } = L.faith.s;
    if (harvest) return 0.33;
    const dry = sky.why && sky.until !== null,
      r = kinds.length
        ? cap(b.w.events.filter(e => kinds.includes(e.kind) && e.place === place && e.day > b.day - 2 * YEAR && e.day > 0).length / Math.min(2 * YEAR, Math.max(24, b.day)), 0.003, 0.9) // prettier-ignore
        : dry ? 0.04 : 0.36; // prettier-ignore
    let no = 1;
    for (let i = 0; i < days; i++) no *= 1 - r;
    return part(not ? no : 1 - no);
  }

  // Somebody says it aloud. Says how many heard them, or null: they have something open already, or said something only just now.
  says(p, what, days, place = this.b.place(p)) {
    const { b, L, s } = this;
    if (!this.on || this.open(p) || !OMENS[what]) return null;
    if (OMENS[what].harvest) days = YEAR - ((b.day - 1) % YEAR);
    const e = b.tell('foretold', { by: p, place, w: 1, more: { omen: what, days } }),
      l = L.grown().filter(
        q => q !== p && b.place(q) === place && L.feel(q, p) > -0.5 && this.chance() < 0.35,
      );
    if (p !== L.rest.you) L.hear(p, e);
    for (const q of l.slice(0, 12)) L.hear(q, e);
    s.list.push({ by: p, what, days, day: b.day, until: b.day + days, place, odds: this.odds(what, days, place), e, harvest: L.rest.harvest ?? null }); // prettier-ignore
    return Math.min(12, l.length);
  }

  step() {
    if (!this.on || !this.L.faith.on) return;
    const { b, L, s } = this,
      news = b.w.events.slice(s.seen);
    s.seen = b.w.events.length;
    s.list = s.list.filter(o => {
      if (o.day === b.day || (o.by !== L.rest.you && (!b.is(o.by) || !L.home(o.by)))) return o.day === b.day;
      const { kinds, harvest, not } = OMENS[o.what];
      let e = null,
        is = null;
      if (harvest) {
        if (L.rest.harvest !== o.harvest) is = b.get((e = L.rest.harvest)).what === harvest;
      } else if (kinds.length) {
        e = news.find(x => kinds.includes(x.kind) && x.place === o.place && x.id !== o.e && x.day > o.day)?.id ?? null; // prettier-ignore
        if (e) is = true;
      } else if (L.faith.s.sky.rain) is = !not;
      if (is === null && b.day >= o.until) is = !!not;
      if (is === null) return true;
      this.#judged(o, is, e);
      return false;
    });
    if (b.day % 24 === 0)
      for (const m of [s.seer, s.dark])
        for (const k in m) {
          m[k] = part(m[k] * 0.85);
          if (m[k] < 0.05 && m[k] > -0.05) delete m[k];
        }
    // Those who have something to say about one thing soon have something to say about others.
    for (const x of L.faith.beliefs) {
      const p = L.faith.head(x),
        place = b.place(p);
      if (!b.is(p) || !L.home(p) || L.apart(p) || this.open(p) || b.get(p).ill) continue;
      if (this.chance() > 0.006 * (L.temper(p).bold + L.temper(p).open) * (L.faith.mind(x, p) + 0.2))
        continue;
      const l = Object.keys(OMENS),
        what = L.faith.drought > 4 && this.chance() < 0.4 ? 'rain' : l[Math.floor(this.chance() * l.length)];
      this.says(p, what, SPANS[Math.floor(this.chance() * 3)], place);
    }
  }
  #judged(o, is, why) {
    const { b, L, s } = this,
      { faith } = L,
      key = o.by + ' ' + o.place,
      size = is ? (1 - o.odds) * (1 - o.odds) : 0.4 + 0.6 * o.odds, // what was likely, and did not even come
      awe = is && OMENS[o.what].awe, // then even those who had not heard it are told that somebody had known
      heard = L.grown().filter(
        q => q !== o.by && b.place(q) === o.place && (b.knows(q, o.e) || (awe && this.chance() < 0.5)),
      ),
      e = b.tell(is ? 'cametrue' : 'notcome', { by: o.by, place: o.place, n: heard.length, why: [o.e, why].filter(Boolean), w: size > 0.6 && is ? 2 : 1, more: { omen: o.what, days: o.days } }), // prettier-ignore
      x =
        faith.beliefs.filter(y => faith.head(y) === o.by).sort((y, z) => z.hits - y.hits)[0] ??
        (awe && !faith.yours(o.by) ? faith.moved(o.by, why) : null),
      { dark } = OMENS[o.what];
    s.seer[key] = part(cap((s.seer[key] ?? 0) + (is ? size : -0.7 * size), -2, 4));
    if (is && dark) s.dark[key] = part((s.dark[key] ?? 0) + size);
    o.is = is;
    if (o.by !== L.rest.you) L.hear(o.by, e);
    for (const q of heard) {
      const k = why && b.knows(q, why);
      L.hear(q, e);
      if (is && k && L.believed(k).by === o.by && b.get(why).kind !== 'arrived') {
        L.shift(q, o.by, -0.15, e, -0.2); // no wonder that they knew
        continue;
      }
      const prone = faith.prone(q);
      if (is)
        L.shift(
          q,
          o.by,
          (dark && prone < 0.45 ? -0.08 : awe ? 0.12 : 0.06) * size,
          e,
          (awe ? 0.3 : 0.17) * size * (0.4 + prone),
        );
      else L.shift(q, o.by, -0.01, null, -0.09 * size);
      if (!x) continue;
      const c = faith.mind(x, q);
      if (c)
        x.minds[q] = part(
          is ? c + (awe ? 0.5 : 0.3) * size * prone * (1 - c) : Math.max(0.09, c - 0.05 * size),
        );
      else if (is && !(dark && prone < 0.45)) faith.hears(q, o.by, x, part((awe ? 0.5 : 0.25) * size));
    }
  }
}
